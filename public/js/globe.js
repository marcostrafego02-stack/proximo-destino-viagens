/*
 * Globo terrestre 3D interativo — WebGL puro (sem dependências).
 * - Esfera real com textura equiretangular 2:1 (lat/lon reais).
 * - Atmosfera, rotação suave, arraste, zoom (botões, Ctrl+rolagem, pinça).
 * - Marcadores, rótulos, arco geodésico, seta e avião em camada 2D independente,
 *   projetados a partir de coordenadas reais (nunca pixels fixos).
 * - Fallback 2D acessível (SVG equiretangular) quando não há WebGL ou por escolha.
 * API: window.PDGlobe.create(options) → { showRoute, clearRoute, reset, zoomBy, set2D, setMarkers }
 */
(function () {
  "use strict";
  var DEG = Math.PI / 180;
  var PLANE_PATH = "M32 3c2.2 0 3.6 2.6 3.6 6.2V24l22.4 13v5.2L35.6 35v13.2l6.6 5v4.2L32 54.6 21.8 57.4v-4.2l6.6-5V35L6 42.2V37l22.4-13V9.2C28.4 5.6 29.8 3 32 3z";

  function vec(lat, lon) {
    var la = lat * DEG, lo = lon * DEG;
    return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function slerp(a, b, t, ang) {
    if (ang < 1e-6) return a.slice();
    var s = Math.sin(ang), k1 = Math.sin((1 - t) * ang) / s, k2 = Math.sin(t * ang) / s;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function haversineKm(a, b) {
    var R = 6371.0088, dLa = (b.lat - a.lat) * DEG, dLo = (b.lon - a.lon) * DEG;
    var h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // Rotação: M = Rx(lat) * Ry(-lon)  → leva o ponto (lat,lon) para (0,0,1), de frente para a câmera.
  function rotMat(lat, lon) {
    var a = lat * DEG, b = -lon * DEG, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    // Ry(b) = [[cb,0,sb],[0,1,0],[-sb,0,cb]]; Rx(a) = [[1,0,0],[0,ca,-sa],[0,sa,ca]]
    return [cb, 0, sb, sa * sb, ca, -sa * cb, -ca * sb, sa, ca * cb]; // linha a linha
  }
  function apply(m, v) {
    return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  }

  var VS = "attribute vec3 aPos;attribute vec2 aUv;uniform mat3 uRot;uniform mediump float uDist;uniform float uF,uAspect,uScale;varying vec2 vUv;varying vec3 vP;" +
    "void main(){vec3 p=uRot*(aPos*uScale);vP=p;vUv=aUv;float zv=p.z-uDist;float n=.05,f=20.;" +
    "gl_Position=vec4(p.x*uF/uAspect,p.y*uF,zv*(f+n)/(n-f)+2.*f*n/(n-f),-zv);}";
  var FS_EARTH = "precision mediump float;uniform sampler2D uTex;uniform float uDist;varying vec2 vUv;varying vec3 vP;" +
    "void main(){vec3 n=normalize(vP);vec3 v=normalize(vec3(0.,0.,uDist)-vP);vec3 L=normalize(vec3(-.45,.4,.8));" +
    "vec3 c=texture2D(uTex,vUv).rgb;c=pow(c,vec3(.82))*1.12;float d=max(dot(n,L),0.);c=c*(.6+.62*d);" +
    "float rim=pow(1.-max(dot(n,v),0.),2.6);c+=vec3(.22,.48,1.)*rim*.75;gl_FragColor=vec4(c,1.);}";
  var FS_ATM = "precision mediump float;uniform float uDist;varying vec2 vUv;varying vec3 vP;" +
    "void main(){vec3 n=normalize(vP);vec3 v=normalize(vec3(0.,0.,uDist)-vP);float k=clamp(-dot(n,v)/.47,0.,1.);" +
    "float i=pow(k,1.6)*.95;gl_FragColor=vec4(vec3(.32,.62,1.)*i,1.);}";

  function sphere(latSeg, lonSeg) {
    var pos = [], uv = [], idx = [];
    for (var i = 0; i <= latSeg; i++) {
      var lat = 90 - 180 * i / latSeg;
      for (var j = 0; j <= lonSeg; j++) {
        var lon = -180 + 360 * j / lonSeg, p = vec(lat, lon);
        pos.push(p[0], p[1], p[2]); uv.push(j / lonSeg, i / latSeg);
      }
    }
    for (i = 0; i < latSeg; i++) for (j = 0; j < lonSeg; j++) {
      var a = i * (lonSeg + 1) + j, b = a + lonSeg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    return { pos: new Float32Array(pos), uv: new Float32Array(uv), idx: new Uint16Array(idx) };
  }

  function create(o) {
    var box = o.box, glc = o.glCanvas, fx = o.fxCanvas, ctx = fx.getContext("2d");
    var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    var small = Math.min(window.innerWidth, window.innerHeight) < 700;
    var view = { lat: 8, lon: -42, dist: 3.15 }, home = { lat: 8, lon: -42, dist: 3.15 };
    var auto = !reduced, anim = null, route = null, markers = o.markers || [], hover = null;
    var W = 0, H = 0, dpr = 1, F = 1 / Math.tan(22.5 * DEG), running = false, visible = false, last = 0, active = false;
    var gl = null, prog = {}, buf = {}, tex = null, nIdx = 0, glOk = false, is2D = false;
    var planePath = typeof Path2D !== "undefined" ? new Path2D(PLANE_PATH) : null;

    // ---------- WebGL ----------
    function initGL() {
      try {
        gl = glc.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: small ? "low-power" : "default" });
      } catch (e) { gl = null; }
      if (!gl) return false;
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
      function pr(fs) {
        var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
        gl.bindAttribLocation(p, 0, "aPos"); gl.bindAttribLocation(p, 1, "aUv"); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        var u = {}; ["uRot", "uDist", "uF", "uAspect", "uScale", "uTex"].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
        return { p: p, u: u };
      }
      try { prog.earth = pr(FS_EARTH); prog.atm = pr(FS_ATM); } catch (e) { console.warn("Globo: shader", e); return false; }
      var g = small ? sphere(48, 96) : sphere(64, 128); nIdx = g.idx.length;
      buf.pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.STATIC_DRAW);
      buf.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf.uv); gl.bufferData(gl.ARRAY_BUFFER, g.uv, gl.STATIC_DRAW);
      buf.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 47, 87, 255]));
      glc.addEventListener("webglcontextlost", function (e) { e.preventDefault(); glOk = false; set2D(true, true); });
      return true;
    }
    function loadTex(src, cb) {
      var img = new Image(); img.decoding = "async";
      img.onload = function () {
        if (!gl) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        var pot = (img.width & (img.width - 1)) === 0 && (img.height & (img.height - 1)) === 0;
        if (pot) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        cb && cb(true);
      };
      img.onerror = function () { cb && cb(false); };
      img.src = src;
    }
    function drawGL(m) {
      gl.viewport(0, 0, glc.width, glc.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      var mt = [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; // coluna-major
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.uv); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
      [["earth", 1, gl.BACK], ["atm", 1.13, gl.FRONT]].forEach(function (s) {
        var P = prog[s[0]]; gl.useProgram(P.p);
        gl.uniformMatrix3fv(P.u.uRot, false, mt); gl.uniform1f(P.u.uDist, view.dist); gl.uniform1f(P.u.uF, F);
        gl.uniform1f(P.u.uAspect, W / H); gl.uniform1f(P.u.uScale, s[1]);
        if (s[0] === "earth") { gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.uTex, 0); }
        else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); }
        gl.cullFace(s[2]); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
      });
      gl.depthMask(true);
    }

    // ---------- Projeção para a camada 2D ----------
    function project(p) { // p já rotacionado (coords de mundo da câmera)
      var w = view.dist - p[2];
      return { x: (p[0] * F / (W / H) / w * .5 + .5) * W, y: (1 - (p[1] * F / w * .5 + .5)) * H, w: w };
    }
    function surfVisible(p) { return p[2] > 1 / view.dist + 0.004; }
    function occluded(P) {
      var C = [0, 0, view.dist], d = [P[0] - C[0], P[1] - C[1], P[2] - C[2]];
      var a = dot(d, d), b = 2 * dot(C, d), c = dot(C, C) - 1, disc = b * b - 4 * a * c;
      if (disc < 0) return false;
      var t1 = (-b - Math.sqrt(disc)) / (2 * a);
      return t1 > 0 && t1 < 0.999;
    }

    function resize() {
      var r = box.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      [glc, fx].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    }

    // ---------- Rota ----------
    function buildRoute(a, b) {
      var A = vec(a.lat, a.lon), B = vec(b.lat, b.lon), ang = Math.acos(Math.max(-1, Math.min(1, dot(A, B))));
      var N = 120, pts = [], amp = 0.06 + 0.3 * ang / Math.PI;
      for (var i = 0; i <= N; i++) {
        var t = i / N, s = slerp(A, B, t, ang), h = 1 + amp * Math.sin(Math.PI * t), n = norm(s);
        pts.push([n[0] * h, n[1] * h, n[2] * h]);
      }
      return { a: a, b: b, A: A, B: B, ang: ang, pts: pts, t0: 0, km: haversineKm(a, b) };
    }
    function fitView(r) {
      var c = r.ang > 3.1 ? r.A : norm([r.A[0] + r.B[0], r.A[1] + r.B[1], r.A[2] + r.B[2]]);
      var lat = Math.asin(Math.max(-1, Math.min(1, c[1]))) / DEG, lon = Math.atan2(c[0], c[2]) / DEG;
      var dist = Math.max(2.3, Math.min(4.4, 2.1 + r.ang * 1.2));
      if (W / H < .9) dist += .25;
      return { lat: Math.max(-70, Math.min(70, lat)), lon: lon, dist: dist };
    }
    function flyTo(t, dur) {
      var dl = ((t.lon - view.lon + 540) % 360) - 180;
      anim = { from: { lat: view.lat, lon: view.lon, dist: view.dist }, to: { lat: t.lat, lon: view.lon + dl, dist: t.dist }, t0: performance.now(), dur: reduced ? 1 : dur };
      wake();
    }

    // ---------- Desenho da camada 2D ----------
    function drawFX(m, now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // marcadores do catálogo
      var mk = [];
      for (var i = 0; i < markers.length; i++) {
        var M = markers[i], p = apply(m, vec(M.lat, M.lon));
        if (!surfVisible(p)) continue;
        var s = project(p); mk.push({ m: M, x: s.x, y: s.y });
        var isEnd = route && (M.placeId === route.a.placeId || M.placeId === route.b.placeId);
        if (isEnd) continue;
        ctx.beginPath(); ctx.arc(s.x, s.y, hover === M ? 12 : 9, 0, 7); ctx.fillStyle = "rgba(239,195,107,.22)"; ctx.fill();
        ctx.beginPath(); ctx.arc(s.x, s.y, hover === M ? 7 : 4.5, 0, 7); ctx.fillStyle = "#EFC36B"; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(5,35,67,.9)"; ctx.stroke();
      }
      fxState.markers = mk;
      if (route) drawRoute(m, now);
    }
    function label(x, y, code, city, align) {
      ctx.font = "800 15px Manrope, system-ui, sans-serif";
      var w1 = ctx.measureText(code).width; ctx.font = (code ? "600 12px" : "800 14px") + " Manrope, system-ui, sans-serif";
      var w2 = ctx.measureText(city).width, w = Math.max(w1, w2) + 20, h = 42;
      var bx = align === "left" ? x - w - 14 : x + 14, by = y - h / 2;
      bx = Math.max(4, Math.min(W - w - 4, bx)); by = Math.max(4, Math.min(H - h - 4, by));
      ctx.fillStyle = "rgba(3,23,45,.86)"; ctx.strokeStyle = "rgba(239,195,107,.7)"; ctx.lineWidth = 1;
      roundRect(bx, by, w, h, 9); ctx.fill(); ctx.stroke();
      if (code) { ctx.fillStyle = "#EFC36B"; ctx.font = "800 15px Manrope, system-ui, sans-serif"; ctx.fillText(code, bx + 10, by + 18);
        ctx.fillStyle = "#fff"; ctx.font = "600 12px Manrope, system-ui, sans-serif"; ctx.fillText(city, bx + 10, by + 34); }
      else { ctx.fillStyle = "#EFC36B"; ctx.font = "800 14px Manrope, system-ui, sans-serif"; ctx.fillText(city, bx + 10, by + 26); }
    }
    function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function drawRoute(m, now) {
      var r = route, el = now - r.t0, drawP = reduced ? 1 : Math.min(1, Math.max(0, el / 1700));
      var pts = r.pts, n = pts.length - 1, lim = Math.round(drawP * n), sp = [];
      for (var i = 0; i <= n; i++) { var p = apply(m, pts[i]); sp.push({ s: project(p), vis: !occluded(p) }); }
      // brilho + linha
      for (var pass = 0; pass < 2; pass++) {
        ctx.beginPath(); var pen = false;
        for (i = 0; i <= lim; i++) {
          if (!sp[i].vis) { pen = false; continue; }
          if (!pen) { ctx.moveTo(sp[i].s.x, sp[i].s.y); pen = true; } else ctx.lineTo(sp[i].s.x, sp[i].s.y);
        }
        if (pass === 0) { ctx.strokeStyle = "rgba(239,195,107,.28)"; ctx.lineWidth = 9; }
        else { ctx.strokeStyle = "#EFC36B"; ctx.lineWidth = 2.6; }
        ctx.stroke();
      }
      // seta no sentido origem → destino (junto ao destino)
      if (drawP >= 1) {
        var k2 = n - 2, k1 = n - 9;
        if (sp[k2].vis && sp[k1].vis) arrow(sp[k1].s, sp[k2].s);
        // seta no meio do arco
        var mid = Math.round(n * .5);
        if (sp[mid].vis && sp[mid - 4].vis) arrow(sp[mid - 4].s, sp[mid].s, 8);
      }
      // pontos de origem/destino
      [[r.A, r.a, "left"], [r.B, r.b, "right"]].forEach(function (e, idx) {
        var p = apply(m, e[0]); if (!surfVisible(p)) return;
        var s = project(p);
        ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, 7); ctx.fillStyle = "rgba(239,195,107,.22)"; ctx.fill();
        ctx.beginPath(); ctx.arc(s.x, s.y, 6.5, 0, 7); ctx.fillStyle = idx ? "#EFC36B" : "#fff"; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = "#052343"; ctx.stroke();
        var other = project(apply(m, idx ? r.A : r.B));
        label(s.x, s.y, e[1].code || "", e[1].short || e[1].label, other.x > s.x ? "left" : "right");
      });
      // avião percorrendo o arco
      if (drawP >= 1 && planePath) {
        var cyc = reduced ? .5 : ((el - 1700) % 4200) / 3600;
        if (cyc >= 0 && cyc <= 1) {
          var f = cyc * n, i0 = Math.max(0, Math.min(n - 1, Math.floor(f))), q = sp[i0], q2 = sp[i0 + 1];
          if (q.vis && q2.vis) {
            var x = q.s.x + (q2.s.x - q.s.x) * (f - i0), y = q.s.y + (q2.s.y - q.s.y) * (f - i0);
            var a = Math.atan2(q2.s.y - q.s.y, q2.s.x - q.s.x) + Math.PI / 2;
            ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(.42, .42); ctx.translate(-32, -30);
            ctx.lineWidth = 7; ctx.strokeStyle = "rgba(3,23,45,.45)"; ctx.stroke(planePath); ctx.fillStyle = "#fff"; ctx.fill(planePath);
            ctx.lineWidth = 2.5; ctx.strokeStyle = "#EFC36B"; ctx.stroke(planePath); ctx.restore();
          }
        }
      }
    }
    function arrow(a, b, size) {
      size = size || 11; var ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(size * .6, 0); ctx.lineTo(-size * .6, -size * .55); ctx.lineTo(-size * .3, 0); ctx.lineTo(-size * .6, size * .55); ctx.closePath();
      ctx.fillStyle = "#EFC36B"; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#052343"; ctx.stroke(); ctx.restore();
    }
    var fxState = { markers: [] };

    // ---------- Loop ----------
    function frame(now) {
      running = false;
      if (!visible || document.hidden || is2D) return;
      var dt = Math.min(64, now - (last || now)); last = now;
      if (anim) {
        var t = Math.min(1, (now - anim.t0) / anim.dur), e = ease(t);
        view.lat = anim.from.lat + (anim.to.lat - anim.from.lat) * e;
        view.lon = anim.from.lon + (anim.to.lon - anim.from.lon) * e;
        view.dist = anim.from.dist + (anim.to.dist - anim.from.dist) * e;
        if (t >= 1) { anim = null; if (route && route.t0 === 0) route.t0 = now; }
      } else if (auto && !drag) view.lon += dt * 0.004;
      if (route && route.t0 === 0 && !anim) route.t0 = now;
      var m = rotMat(view.lat, view.lon);
      if (glOk) drawGL(m);
      drawFX(m, now);
      var routeAnimating = route && !reduced; // avião percorre o arco
      var routeDrawing = route && reduced && route.t0 && now - route.t0 < 50;
      if (auto || anim || drag || routeAnimating || routeDrawing || (route && !route.t0)) wake();
    }
    function wake() { if (!running && visible && !is2D) { running = true; requestAnimationFrame(frame); } }

    // ---------- Interação ----------
    var drag = null, pointers = new Map(), pinch0 = 0, dist0 = 0, moved = 0;
    function onDown(e) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) { var v = Array.from(pointers.values()); pinch0 = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); dist0 = view.dist; }
      drag = { x: e.clientX, y: e.clientY, type: e.pointerType }; moved = 0; active = true; anim = null;
      try { fx.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function onMove(e) {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch0) {
        var v = Array.from(pointers.values()), d = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y);
        setDist(dist0 * pinch0 / d); return;
      }
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy);
        var k = 0.28 * (view.dist - 1) / 2.15;
        view.lon -= dx * k; if (drag.type !== "touch") view.lat = Math.max(-75, Math.min(75, view.lat + dy * k));
        drag.x = e.clientX; drag.y = e.clientY; wake();
      } else { hoverTest(e); wake(); }
    }
    function onUp(e) {
      pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0;
      if (drag && moved < 6) { var h = hit(e); if (h && o.onMarkerClick) o.onMarkerClick(h.m); }
      drag = null;
    }
    function hit(e) {
      var r = fx.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 18;
      fxState.markers.forEach(function (k) { var d = Math.hypot(k.x - x, k.y - y); if (d < bd) { bd = d; best = k; } });
      return best;
    }
    function hoverTest(e) {
      var h = hit(e), tip = o.tip;
      hover = h ? h.m : null; fx.style.cursor = h ? "pointer" : "";
      if (tip) { if (h) { tip.hidden = false; tip.textContent = h.m.label; tip.style.left = h.x + "px"; tip.style.top = h.y + "px"; } else tip.hidden = true; }
    }
    function setDist(d) { view.dist = Math.max(1.55, Math.min(4.6, d)); wake(); }
    fx.addEventListener("pointerdown", onDown);
    fx.addEventListener("pointermove", onMove);
    fx.addEventListener("pointerup", onUp);
    fx.addEventListener("pointercancel", onUp);
    fx.addEventListener("pointerleave", function () { active = false; hover = null; if (o.tip) o.tip.hidden = true; wake(); });
    fx.addEventListener("wheel", function (e) {
      if (!(e.ctrlKey || e.metaKey || active)) return; // não sequestra a rolagem da página
      e.preventDefault(); anim = null; setDist(view.dist * (e.deltaY > 0 ? 1.08 : 0.93));
    }, { passive: false });

    // ---------- Mapa 2D (fallback acessível) ----------
    var svg = o.map2dSvg, NS = "http://www.w3.org/2000/svg";
    function xy(lat, lon) { return [(lon + 180) / 360 * 1000, (90 - lat) / 180 * 500]; }
    function el(tag, attrs, parent) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); (parent || svg).appendChild(n); return n; }
    function draw2D() {
      if (!svg) return;
      while (svg.lastChild && svg.lastChild.tagName !== "desc") svg.removeChild(svg.lastChild);
      el("image", { href: o.textureSmall || o.texture, x: 0, y: 0, width: 1000, height: 500, preserveAspectRatio: "none" });
      var g = el("g", {});
      markers.forEach(function (M) {
        var p = xy(M.lat, M.lon), c = el("circle", { cx: p[0], cy: p[1], r: 5, fill: "#EFC36B", stroke: "#052343", "stroke-width": 1.5 }, g);
        var t = document.createElementNS(NS, "title"); t.textContent = M.label; c.appendChild(t);
      });
      if (route) {
        var segs = [[]], prev = null;
        for (var i = 0; i <= 120; i++) {
          var s = norm(slerp(route.A, route.B, i / 120, route.ang)), lat = Math.asin(s[1]) / DEG, lon = Math.atan2(s[0], s[2]) / DEG;
          if (prev !== null && Math.abs(lon - prev) > 180) segs.push([]);
          segs[segs.length - 1].push(xy(lat, lon)); prev = lon;
        }
        segs.forEach(function (sg) { if (sg.length > 1) el("polyline", { points: sg.map(function (p) { return p.join(","); }).join(" "), fill: "none", stroke: "#EFC36B", "stroke-width": 3, "stroke-linecap": "round" }); });
        [route.a, route.b].forEach(function (e, i) {
          var p = xy(e.lat, e.lon);
          el("circle", { cx: p[0], cy: p[1], r: 7, fill: i ? "#EFC36B" : "#fff", stroke: "#052343", "stroke-width": 2 });
          var t = el("text", { x: p[0] + 10, y: p[1] - 10, fill: "#fff", "font-size": 16, "font-weight": 800, stroke: "#052343", "stroke-width": 3, "paint-order": "stroke" });
          t.textContent = e.code || e.short || "";
        });
      }
    }
    function set2D(on, forced) {
      is2D = !!on;
      box.hidden = is2D; if (o.map2d) o.map2d.hidden = !is2D;
      if (o.onMode) o.onMode(is2D, !!forced);
      if (is2D) draw2D(); else { resize(); wake(); }
    }

    // ---------- Inicialização ----------
    glOk = initGL();
    resize();
    if ("ResizeObserver" in window) { var ro = new ResizeObserver(function () { resize(); wake(); }); ro.observe(box); }
    else window.addEventListener("resize", function () { resize(); wake(); });
    var io = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) { last = 0; wake(); } }, { rootMargin: "120px" });
    io.observe(o.observeEl || box);
    document.addEventListener("visibilitychange", wake);
    if (glOk) {
      loadTex(o.textureSmall || o.texture, function (ok) {
        if (!ok) { glOk = false; set2D(true, true); o.onReady && o.onReady(false); return; }
        o.onReady && o.onReady(true);
        if (o.textureSmall && !small) loadTex(o.texture);
        wake();
      });
    } else { set2D(true, true); o.onReady && o.onReady(false); }

    return {
      showRoute: function (a, b) {
        route = buildRoute(a, b); auto = false; flyTo(fitView(route), 1500);
        if (is2D) draw2D();
        return { km: route.km };
      },
      clearRoute: function () { route = null; if (is2D) draw2D(); wake(); },
      focus: function (p) { auto = false; flyTo({ lat: p.lat, lon: p.lon, dist: 2.3 }, 1200); },
      reset: function () { route = null; auto = !reduced; flyTo(home, 1200); if (is2D) draw2D(); },
      zoomBy: function (f) { anim = null; setDist(view.dist * f); },
      set2D: set2D,
      is2D: function () { return is2D; },
      hasWebGL: function () { return glOk; },
      setMarkers: function (list) { markers = list; if (is2D) draw2D(); wake(); },
      distanceKm: haversineKm
    };
  }

  window.PDGlobe = { create: create, distanceKm: haversineKm };
})();

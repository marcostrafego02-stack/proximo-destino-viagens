/* =========================================================================
   Rota de voo (pista lateral) + cursor de aviãozinho
   - Pista à esquerda: cada trecho é uma seção da página. Ao rolar, o avião
     segue a rota, vai descendo (fica menor, a sombra se aproxima) e pousa
     no fim da página. Clicar num trecho leva até a seção.
   - Cursor: um aviãozinho que segue o mouse, vira na direção do movimento,
     inclina nas curvas e deixa um rastro dourado.
   Só aparece em telas largas (pista) e em mouse/trackpad (cursor).
   Respeita "reduzir movimento".
   ========================================================================= */
(function () {
  "use strict";

  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var NS = "http://www.w3.org/2000/svg";
  var PLANE_D = "M32 3c2.2 0 3.6 2.6 3.6 6.2V24l22.4 13v5.2L35.6 35v13.2l6.6 5v4.2L32 54.6 21.8 57.4v-4.2l6.6-5V35L6 42.2V37l22.4-13V9.2C28.4 5.6 29.8 3 32 3z";

  var NAMES = {
    hero: "Início",
    planejar: "Planejar viagem",
    explorar: "Explore o mundo",
    resultados: "Seu planejamento",
    janela: "Vista da janela",
    promocoes: "Promoções",
    "destinos-home": "Destinos",
    "hospedagens-home": "Hospedagens",
    "pacotes-home": "Pacotes",
    institucional: "Sobre nós",
    depoimentos: "Depoimentos",
    encerramento: "Pouso: contato"
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angDiff(a, b) { return ((b - a + 540) % 360) - 180; }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function sectionName(s) {
    if (NAMES[s.id]) return NAMES[s.id];
    var h = s.querySelector("h1,h2");
    var t = h ? h.textContent.trim() : "Seção";
    return t.length > 26 ? t.slice(0, 25) + "…" : t;
  }

  /* ---------- Agendador único de animação ---------- */
  var raf = 0, steps = [];
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    var more = false;
    for (var i = 0; i < steps.length; i++) if (steps[i](now)) more = true;
    if (more) kick();
  }

  /* =======================================================================
     PISTA / ROTA
     ======================================================================= */
  (function runway() {
    var nav = document.createElement("nav");
    nav.className = "fr";
    nav.setAttribute("aria-label", "Rota da página");
    nav.innerHTML =
      '<div class="fr-strip" aria-hidden="true"></div>' +
      '<ol class="fr-list"></ol>' +
      '<div class="fr-tip" aria-hidden="true"><small></small><span></span></div>';
    var svg = el("svg", { class: "fr-svg", "aria-hidden": "true", focusable: "false" });
    nav.insertBefore(svg, nav.querySelector(".fr-list"));
    var defs = el("defs", {}, svg);
    var g = el("linearGradient", { id: "frGold", x1: "0", y1: "0", x2: "0", y2: "64", gradientUnits: "userSpaceOnUse" }, defs);
    el("stop", { offset: "0", "stop-color": "#FBE3A4" }, g);
    el("stop", { offset: "1", "stop-color": "#D9A845" }, g);

    var gMarks = el("g", { class: "fr-marks" }, svg);
    var route = el("path", { class: "fr-route" }, svg);
    var done = el("path", { class: "fr-done" }, svg);
    var gNodes = el("g", { class: "fr-nodes" }, svg);
    var shadow = el("path", { class: "fr-shadow", d: PLANE_D }, svg);
    var plane = el("path", { class: "fr-plane", d: PLANE_D }, svg);

    var list = nav.querySelector(".fr-list");
    var tip = nav.querySelector(".fr-tip");
    var tipNum = tip.querySelector("small"), tipTxt = tip.querySelector("span");
    document.body.appendChild(nav);

    var secs = [], names = [], anchors = [], segGroups = [], nodes = [], btns = [];
    var pts = [], N = 240, Y0 = 0, Y1 = 0, n = 0, on = false;
    var ct = 0, tt = 0, ang = 180, dir = 1, active = -1, hoverI = -1, tipTimer = 0;

    function measure() {
      var maxS = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      anchors = secs.map(function (s, i) {
        if (i === 0) return 0;
        var top = s.getBoundingClientRect().top + scrollY;
        return clamp(top - innerHeight * 0.45, 0, maxS);
      });
      anchors.push(maxS);
      for (var i = 1; i < anchors.length; i++) if (anchors[i] < anchors[i - 1]) anchors[i] = anchors[i - 1];
    }

    function target() {
      if (!n) return 0;
      var s = scrollY;
      if (s >= anchors[n] - 1) return 1;
      for (var i = 0; i < n; i++) {
        if (s < anchors[i + 1] || i === n - 1) {
          var span = anchors[i + 1] - anchors[i];
          return (i + (span > 0 ? clamp((s - anchors[i]) / span, 0, 1) : 1)) / n;
        }
      }
      return 1;
    }

    function pointAt(t) {
      var f = clamp(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), r = f - i;
      var a = pts[i], b = pts[i + 1];
      return { x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r, dx: b.x - a.x, dy: b.y - a.y };
    }

    function pathD(upTo) {
      var last = Math.round(clamp(upTo, 0, 1) * N), d = "";
      for (var i = 0; i <= last; i++) d += (i ? "L" : "M") + pts[i].x.toFixed(1) + " " + pts[i].y.toFixed(1);
      return d;
    }

    function build() {
      var view = document.querySelector("main [data-view]:not([hidden])");
      secs = view ? [].filter.call(view.children, function (s) {
        return s.tagName === "SECTION" && !s.hidden && s.offsetHeight > 40;
      }) : [];
      n = secs.length;
      on = innerWidth >= 1024 && n >= 3;
      nav.classList.toggle("on", on);
      if (!on) return;

      names = secs.map(sectionName);
      var W = nav.clientWidth, H = nav.clientHeight;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("width", W); svg.setAttribute("height", H);
      Y0 = 20; Y1 = H - 26;
      var cx = W / 2, A = W * 0.2, segH = (Y1 - Y0) / n;

      // Rota: meia onda por trecho (cruza o centro em cada divisa); reta no último trecho (aproximação final)
      pts = [];
      for (var k = 0; k <= N; k++) {
        var t = k / N, amp = t * n >= n - 1 ? 0 : A;
        pts.push({ x: cx + amp * Math.sin(t * n * Math.PI), y: Y0 + (Y1 - Y0) * t });
      }
      route.setAttribute("d", pathD(1));

      // Luzes de borda por trecho + barras de divisa + marcas de toque no último trecho
      gMarks.textContent = ""; gNodes.textContent = ""; list.textContent = "";
      segGroups = []; nodes = []; btns = [];
      for (var i = 0; i < n; i++) {
        var sg = el("g", { class: "fr-seg" }, gMarks), ya = Y0 + segH * i, yb = ya + segH;
        for (var y = ya + 7; y < yb - 3; y += 11) {
          el("circle", { class: "fr-light", cx: 6, cy: y.toFixed(1), r: 1.3 }, sg);
          el("circle", { class: "fr-light", cx: W - 6, cy: y.toFixed(1), r: 1.3 }, sg);
        }
        if (i === n - 1) {
          for (var p = 0; p < 4; p++) {
            el("rect", { class: "fr-key", x: cx - 13 + p * 3.2, y: Y1 - 4, width: 1.6, height: 12, rx: 0.8 }, sg);
            el("rect", { class: "fr-key", x: cx + 13 - p * 3.2 - 1.6, y: Y1 - 4, width: 1.6, height: 12, rx: 0.8 }, sg);
          }
        }
        segGroups.push(sg);
        nodes.push(el("circle", { class: "fr-node", cx: cx, cy: ya.toFixed(1), r: 3.4 }, gNodes));

        var li = document.createElement("li"), b = document.createElement("button");
        b.type = "button";
        b.style.top = ya + "px"; b.style.height = segH + "px";
        b.setAttribute("aria-label", "Ir para " + names[i] + " (" + (i + 1) + " de " + n + ")");
        b.dataset.i = i;
        li.appendChild(b); list.appendChild(li); btns.push(b);
      }
      el("circle", { class: "fr-node fr-end", cx: cx, cy: Y1.toFixed(1), r: 3.4 }, gNodes);

      measure();
      tt = target();
      if (active < 0) ct = tt;
      active = -1;
      kick();
    }

    function setActive(i) {
      if (i === active) return;
      var first = active < 0;
      active = i;
      for (var k = 0; k < n; k++) {
        segGroups[k].setAttribute("class", "fr-seg" + (k < i ? " lit" : k === i ? " cur" : ""));
        nodes[k].setAttribute("class", "fr-node" + (k <= i ? " on" : ""));
        if (k === i) btns[k].setAttribute("aria-current", "location"); else btns[k].removeAttribute("aria-current");
      }
      if (!first && hoverI < 0) flashTip(i);
    }

    function showTip(i, y) {
      tipNum.textContent = String(i + 1).padStart(2, "0") + "/" + String(n).padStart(2, "0");
      tipTxt.textContent = names[i];
      tip.style.top = y + "px";
      tip.classList.add("show");
    }
    function hideTip() { tip.classList.remove("show"); }
    function flashTip(i) {
      clearTimeout(tipTimer);
      showTip(i, pointAt(ct).y);
      tipTimer = setTimeout(function () { if (hoverI < 0) hideTip(); }, 1400);
    }

    list.addEventListener("pointerover", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      hoverI = +b.dataset.i; clearTimeout(tipTimer);
      showTip(hoverI, parseFloat(b.style.top) + parseFloat(b.style.height) / 2);
    });
    list.addEventListener("pointerleave", function () { hoverI = -1; hideTip(); });
    list.addEventListener("focusin", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      hoverI = +b.dataset.i;
      showTip(hoverI, parseFloat(b.style.top) + parseFloat(b.style.height) / 2);
    });
    list.addEventListener("focusout", function () { hoverI = -1; hideTip(); });
    list.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var s = secs[+b.dataset.i];
      var top = +b.dataset.i === 0 ? 0 : s.getBoundingClientRect().top + scrollY;
      window.scrollTo({ top: top, behavior: reduced ? "auto" : "smooth" });
    });

    steps.push(function () {
      if (!on) return false;
      var prev = ct;
      ct += (tt - ct) * (reduced ? 1 : 0.14);
      if (Math.abs(tt - ct) < 0.00005) ct = tt;
      if (ct > prev + 1e-5) dir = 1; else if (ct < prev - 1e-5) dir = -1;

      var p = pointAt(ct);
      var want = Math.atan2(p.dy * dir, p.dx * dir) * 180 / Math.PI + 90;
      var d = angDiff(ang, want);
      ang += d * (reduced ? 1 : 0.18);

      // Altitude: quanto mais perto do fim, mais baixo (menor e com a sombra colada)
      var alt = 1 - ct;
      var s = (22 / 64) * (1 + 0.42 * alt);
      var off = 2 + 9 * alt;
      plane.setAttribute("transform", "translate(" + p.x.toFixed(2) + " " + p.y.toFixed(2) + ") rotate(" + ang.toFixed(2) + ") scale(" + s.toFixed(3) + ") translate(-32 -32)");
      shadow.setAttribute("transform", "translate(" + (p.x + off).toFixed(2) + " " + (p.y + off * 0.8).toFixed(2) + ") rotate(" + ang.toFixed(2) + ") scale(" + (s * 0.92).toFixed(3) + ") translate(-32 -32)");
      shadow.style.opacity = (0.5 - 0.25 * alt).toFixed(2);
      done.setAttribute("d", pathD(ct));
      setActive(Math.min(n - 1, Math.floor(tt * n + 1e-6)));
      if (tip.classList.contains("show") && hoverI < 0) tip.style.top = p.y + "px";

      return ct !== tt || Math.abs(d) > 0.3;
    });

    var buildT = 0;
    function rebuild() { clearTimeout(buildT); buildT = setTimeout(build, 120); }
    addEventListener("scroll", function () { if (on) { tt = target(); kick(); } }, { passive: true });
    addEventListener("resize", rebuild);
    addEventListener("hashchange", function () { setTimeout(build, 60); });
    addEventListener("load", rebuild);
    if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(document.querySelector("main") || document.body);
    new MutationObserver(rebuild).observe(document.querySelector("main") || document.body, { attributes: true, attributeFilter: ["hidden"], subtree: true });
    build();
  })();

  /* =======================================================================
     CURSOR DE AVIÃOZINHO
     ======================================================================= */
  (function cursor() {
    if (!finePointer || reduced) return;

    var TEXTLIKE = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=reset]):not([type=color]):not([type=file]),textarea,[contenteditable=""],[contenteditable="true"]';
    var HOT = 'a,button,[role=button],label,summary,select,[data-car],.tile,input[type=checkbox],input[type=radio]';
    var SIZE = 28, K = SIZE / 64, OX = 32 * K, OY = 3 * K; // nariz do avião = ponta do cursor
    var WING = [{ x: (6 - 32) * K, y: (40 - 3) * K }, { x: (58 - 32) * K, y: (40 - 3) * K }];

    document.documentElement.classList.add("pcur");
    var wrap = document.createElement("div");
    wrap.className = "pc"; wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = '<svg viewBox="0 0 64 64" width="' + SIZE + '" height="' + SIZE + '"><defs><linearGradient id="pcGold" x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FBE3A4"/><stop offset="1" stop-color="#D9A845"/></linearGradient></defs><path d="' + PLANE_D + '" fill="url(#pcGold)" stroke="#052343" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 8.5c1 0 1.6 1.3 1.6 3v4.5h-3.2v-4.5c0-1.7.6-3 1.6-3z" fill="#052343" opacity=".55"/></svg>';
    var cvs = document.createElement("canvas");
    cvs.className = "pc-trail"; cvs.setAttribute("aria-hidden", "true");
    document.body.appendChild(cvs); document.body.appendChild(wrap);
    var ctx = cvs.getContext("2d"), dpr = 1;
    function size() { dpr = Math.min(2, devicePixelRatio || 1); cvs.width = innerWidth * dpr; cvs.height = innerHeight * dpr; }
    size(); addEventListener("resize", size);

    var mx = -100, my = -100, lx = 0, ly = 0, ang = -35, want = -35, roll = 1, lastMove = 0, visible = false;
    var trails = [[], []], LIFE = 420;

    addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mx = e.clientX; my = e.clientY;
      var dx = mx - lx, dy = my - ly;
      if (dx * dx + dy * dy > 9) { want = Math.atan2(dy, dx) * 180 / Math.PI + 90; lx = mx; ly = my; }
      lastMove = performance.now();
      var t = e.target instanceof Element ? e.target : null;
      var off = !!(t && t.closest(TEXTLIKE));
      wrap.classList.toggle("hot", !off && !!(t && t.closest(HOT)));
      setVisible(!off);
      kick();
    }, { passive: true });
    addEventListener("pointerdown", function () { wrap.classList.add("press"); });
    addEventListener("pointerup", function () { wrap.classList.remove("press"); });
    document.addEventListener("mouseleave", function () { setVisible(false); });
    addEventListener("blur", function () { setVisible(false); });
    function setVisible(v) {
      if (v === visible) return;
      visible = v; wrap.classList.toggle("vis", v);
      if (!v) { trails = [[], []]; kick(); } else { lx = mx; ly = my; }
    }

    steps.push(function (now) {
      var moving = now - lastMove < 120;
      if (!moving) want = -35; // parado: aponta como uma seta de mouse
      var d = angDiff(ang, want);
      ang += d * (moving ? 0.22 : 0.08);
      var bank = clamp(Math.abs(d) / 90, 0, 1);
      roll += ((1 - 0.45 * bank) - roll) * 0.2; // inclina (asas encurtam) nas curvas

      wrap.style.transform = "translate3d(" + (mx - OX).toFixed(1) + "px," + (my - OY).toFixed(1) + "px,0) rotate(" + ang.toFixed(1) + "deg) scaleX(" + roll.toFixed(3) + ")";

      // Rastro saindo das pontas das asas
      var rad = ang * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
      if (visible && moving) {
        for (var w = 0; w < 2; w++) {
          var x = WING[w].x * roll, y = WING[w].y;
          trails[w].push({ x: mx + x * c - y * s, y: my + x * s + y * c, t: now });
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      var any = false;
      for (var k = 0; k < 2; k++) {
        var tr = trails[k];
        while (tr.length && now - tr[0].t > LIFE) tr.shift();
        if (tr.length > 1) any = true;
        for (var i = 1; i < tr.length; i++) {
          var a = 1 - (now - tr[i].t) / LIFE;
          ctx.strokeStyle = "rgba(217,168,69," + (a * 0.55).toFixed(3) + ")";
          ctx.lineWidth = 0.6 + a * 1.6; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
        }
      }
      return any || moving || Math.abs(d) > 0.5 || Math.abs(roll - (1 - 0.45 * bank)) > 0.005;
    });
  })();
})();

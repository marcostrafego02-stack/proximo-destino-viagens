/*
 * Janela do avião + "voo" pelos destinos (sem dependências).
 *
 * Computador (seção presa enquanto se rola):
 *   1) a persiana sobe e a luz entra;
 *   2) a câmera atravessa a janela até a paisagem ocupar a tela;
 *   3) "voo" em tela cheia: cada destino aparece com a foto em movimento, nuvens
 *      passando o tempo todo e o nome surgindo letra por letra; entre um destino e
 *      outro, uma cortina de nuvens atravessa a tela;
 *   4) a última nuvem revela o céu dourado e a frase final.
 * Celular: a persiana sobe e, abaixo da janela, o mesmo "voo" roda sozinho (por tempo).
 * Movimento reduzido: sem animação, os destinos trocam devagar.
 */
(function () {
  "use strict";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  // Nuvens feitas de "bolhas" desfocadas (sem imagens extras)
  function makeClouds(box, count, opts) {
    var r = rnd(opts.seed || 7), html = "";
    for (var i = 0; i < count; i++) {
      var w = opts.min + r() * (opts.max - opts.min);
      var drift = opts.drift ? "animation-duration:" + (opts.drift * (0.7 + r() * 0.6)).toFixed(1) + "s;animation-delay:-" + (r() * opts.drift).toFixed(1) + "s;" : "";
      html += '<i style="' + drift + "left:" + (opts.drift ? 0 : r() * 100).toFixed(1) + "%;top:" + (opts.top + r() * opts.spread).toFixed(1) + "%;width:" + w.toFixed(0) +
        "vmax;height:" + (w * (0.45 + r() * 0.3)).toFixed(0) + "vmax;opacity:" + (opts.alpha * (0.6 + r() * 0.4)).toFixed(2) + '"></i>';
    }
    box.innerHTML = html;
  }

  function init(o) {
    var band = o.band, win = o.win, shade = o.shade, full = o.full, title = o.title, fly = o.fly;
    var light = band.querySelector(".cabin-light"), glow = win.querySelector(".win-glow"), cabin = band.querySelector(".cabin");
    var viewImg = win.querySelector(".win-view img");
    var stops = (o.stops || []).slice(), n = stops.length;
    var mqReduce = matchMedia("(prefers-reduced-motion: reduce)"), mqSmall = matchMedia("(max-width: 700px)");
    var pinned = true, reduced = false, ticking = false, lastP = -1, io = null, inView = false, raf = 0, t0 = 0, fT = 0, slow = 0;

    /* ---------- monta o "voo" ---------- */
    var slidesBox = fly.querySelector(".fly-slides"), textsBox = fly.querySelector(".fly-texts");
    var curtain = fly.querySelector(".fly-curtain"), wisps = fly.querySelector(".fly-wisps"), bar = fly.querySelector(".fly-bar");
    var slides = [], texts = [], letters = [], parts = [], fills = [];
    stops.forEach(function (st, i) {
      var im = document.createElement("img");
      im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.sizes = "100vw";
      im.srcset = "img/" + st.img + "-sm.webp 760w, img/" + st.img + "-lg.webp 1600w"; im.src = "img/" + st.img + "-lg.webp";
      slidesBox.appendChild(im); slides.push(im);

      var t = document.createElement("div");
      t.className = "fly-text";
      var name = [].map.call(st.name, function (ch) { return ch === " " ? '<span class="sp"> </span>' : "<span>" + esc(ch) + "</span>"; }).join("");
      t.innerHTML =
        '<p class="fly-kick">Próxima parada <b>' + String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0") + "</b></p>" +
        '<h3 class="fly-name" aria-label="' + esc(st.name) + '"><span class="fly-line" aria-hidden="true">' + name + "</span></h3>" +
        '<p class="fly-where">' + esc(st.where) + (st.text ? '<span class="fly-sum">' + esc(st.text) + "</span>" : "") + "</p>" +
        '<div class="fly-act"><a class="btn btn-gold" href="#planejar" data-plan-dest="' + esc(st.placeId) + '">Quero ir pra lá</a>' +
        (st.slug ? '<a class="fly-more" href="#destino-' + esc(st.slug) + '">Conhecer destino</a>' : "") + "</div>";
      textsBox.appendChild(t); texts.push(t);
      letters.push([].slice.call(t.querySelectorAll(".fly-line > span")));
      parts.push([].slice.call(t.querySelectorAll(".fly-kick,.fly-where,.fly-act")));
      var b = document.createElement("span"); b.innerHTML = "<i></i>"; bar.appendChild(b); fills.push(b.firstChild);
    });
    makeClouds(curtain, 26, { min: 26, max: 52, top: -10, spread: 95, alpha: 1, seed: 11 });
    makeClouds(wisps, 10, { min: 16, max: 38, top: -5, spread: 95, alpha: 0.32, seed: 5, drift: 34 });
    // a janela já mostra o primeiro destino, para a câmera "entrar" nele sem corte
    if (n && viewImg) { viewImg.srcset = slides[0].srcset; viewImg.sizes = "420px"; viewImg.src = slides[0].src; }

    /* ---------- desenha um instante do voo (f de 0 a n; no modo "wrap" volta ao início) ---------- */
    function renderFly(f, wrap) {
      if (!n) return false;
      var active = Math.floor(f + 0.1);                        // a troca acontece no meio da nuvem
      var finalSky = !wrap && active >= n;
      var shown = wrap ? active % n : Math.min(active, n - 1);
      slides.forEach(function (im, i) {
        var on = i === shown;
        im.style.opacity = on ? 1 : 0;
        if (on && !reduced) {
          var l = f - i; if (wrap && i === 0 && f >= n - 0.1) l = f - n;
          l = clamp(l, -0.2, 1.1);
          im.style.transform = "translate3d(" + (3.5 - 7 * l).toFixed(2) + "%," + (1 - 2 * l).toFixed(2) + "%,0) scale(" + (1.2 - 0.08 * l).toFixed(3) + ")";
        }
      });
      // cortina de nuvens entre um destino e outro
      var local = f - Math.floor(f), c = reduced ? 0 : seg(local, 0.8, 1);
      var crossing = c > 0 && c < 1 && (wrap || Math.floor(f) < n);
      curtain.style.transform = "translate3d(" + (crossing ? 180 - 360 * c : 180).toFixed(1) + "vw,0,0)";
      curtain.style.visibility = crossing ? "visible" : "hidden";
      // textos: nome letra por letra, depois o resto
      texts.forEach(function (t, i) {
        var li = f - i; if (wrap && i === 0 && f >= n - 0.2) li = f - n;
        var inn = reduced ? (i === shown ? 1 : 0) : seg(li, 0.04, 0.3);
        var out = reduced ? 0 : seg(li, 0.74, 0.86);
        t.style.visibility = Math.min(inn, 1 - out) < 0.02 ? "hidden" : "visible";
        t.style.opacity = (1 - out).toFixed(3);
        t.style.transform = "translate3d(0," + (-out * 40).toFixed(1) + "px,0)";
        var L = letters[i], k = L.length;
        for (var j = 0; j < k; j++) {
          var d = (j / Math.max(1, k - 1)) * 0.55, lp = ease(seg(inn, d, d + 0.45));
          L[j].style.transform = "translate3d(0," + ((1 - lp) * 110).toFixed(1) + "%,0) rotate(" + ((1 - lp) * 8).toFixed(1) + "deg)";
          L[j].style.opacity = lp.toFixed(3);
        }
        parts[i].forEach(function (e, q) {
          var r2 = ease(seg(inn, 0.3 + q * 0.12, 0.75 + q * 0.12));
          e.style.opacity = r2.toFixed(3);
          e.style.transform = "translate3d(0," + ((1 - r2) * 18).toFixed(1) + "px,0)";
        });
      });
      var g = wrap ? f % n : f;
      fills.forEach(function (b, i) { b.style.transform = "scaleX(" + clamp(g - i, 0, 1).toFixed(3) + ")"; });
      return finalSky;
    }

    /* ---------- computador: tudo guiado pela rolagem ---------- */
    function update() {
      ticking = false;
      if (!pinned) return;
      var r = band.getBoundingClientRect(), vh = window.innerHeight;
      var total = r.height - vh; if (total <= 0) return;
      var p = clamp(-r.top / total, 0, 1);
      if (Math.abs(p - lastP) < 0.0002) return; lastP = p;

      // 1) persiana sobe (.01 → .09)
      var s = smooth(seg(p, 0.01, 0.09));
      shade.style.transform = "translateY(" + (-s * 102) + "%)";
      light.style.opacity = (s * 0.95).toFixed(3);
      glow.style.opacity = (s * 0.8 * (1 - seg(p, 0.12, 0.2))).toFixed(3);
      viewImg.style.transform = "scale(" + (1.15 - s * 0.1).toFixed(3) + ")";
      // 2) câmera atravessa a janela (.09 → .2)
      var z = smooth(seg(p, 0.09, 0.2));
      var need = Math.max(window.innerWidth / (win.offsetWidth * 0.7), vh / (win.offsetHeight * 0.72)) * 1.15;
      win.style.transform = "scale(" + (1 + (need - 1) * z).toFixed(4) + ")";
      cabin.style.opacity = (1 - seg(p, 0.12, 0.19)).toFixed(3);
      fly.style.opacity = smooth(seg(p, 0.165, 0.2)).toFixed(3);
      fly.style.visibility = p < 0.16 ? "hidden" : "visible";
      // 3) voo pelos destinos (.2 → .92) e 4) céu final com a frase
      var sky = renderFly(seg(p, 0.2, 0.92) * n, false);
      full.style.opacity = sky ? 1 : 0;
      var tIn = seg(p, 0.93, 0.99);
      title.style.opacity = tIn.toFixed(3);
      title.style.transform = "translateY(" + ((1 - tIn) * 24).toFixed(1) + "px)";
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    /* ---------- celular: o voo roda sozinho ---------- */
    var STOP_MS = 5200;
    function loop(now) {
      raf = 0;
      if (pinned || reduced || !inView || document.hidden) return;
      if (!t0) t0 = now - fT * STOP_MS;
      fT = ((now - t0) / STOP_MS) % n;
      renderFly(fT, true);
      raf = requestAnimationFrame(loop);
    }
    function startLoop() { if (!raf && !pinned && !reduced && inView && !document.hidden) { t0 = 0; raf = requestAnimationFrame(loop); } }

    function setMode() {
      reduced = mqReduce.matches;
      pinned = !reduced && !mqSmall.matches;
      band.classList.toggle("simple", !pinned);
      band.classList.toggle("reduced", reduced);
      [win, shade, full, title, light, glow, cabin, viewImg, fly].forEach(function (x) { if (x) x.style.cssText = ""; });
      lastP = -1; clearInterval(slow);
      if (io) { io.disconnect(); io = null; }
      if (!pinned) {
        fT = 0.3; renderFly(fT, true);
        io = new IntersectionObserver(function (en) {
          inView = en[0].isIntersecting;
          if (inView) band.classList.add("opened");
          if (reduced) { // sem animação: troca simples a cada 6 s
            clearInterval(slow);
            if (inView) slow = setInterval(function () { fT = (Math.floor(fT) + 1) % n + 0.3; renderFly(fT, true); }, 6000);
          } else startLoop();
        }, { threshold: 0.25 });
        io.observe(band);
      } else update();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { lastP = -1; onScroll(); });
    document.addEventListener("visibilitychange", startLoop);
    (mqReduce.addEventListener ? mqReduce.addEventListener("change", setMode) : mqReduce.addListener(setMode));
    (mqSmall.addEventListener ? mqSmall.addEventListener("change", setMode) : mqSmall.addListener(setMode));
    setMode();

    return {
      // Quando a pessoa planeja uma viagem, o céu final mostra a paisagem do destino dela
      setLandscape: function (name) {
        var lg = "img/" + name + "-lg.webp", sm = "img/" + name + "-sm.webp", im = o.fullImg;
        if (im) { im.srcset = sm + " 760w, " + lg + " 1600w"; im.sizes = "100vw"; im.src = lg; }
      },
      refresh: function () { lastP = -1; update(); }
    };
  }
  window.PDWindow = { init: init };
})();

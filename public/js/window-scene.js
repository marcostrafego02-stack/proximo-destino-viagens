/*
 * Janela do avião controlada pelo scroll (sem dependências).
 * Camadas independentes: cabine (CSS), paisagem (img), persiana (CSS), vidro e moldura (CSS).
 * Progresso 0→1 derivado da posição da seção (scrub). Rolar para cima reverte a sequência.
 * Em telas pequenas: versão leve, sem prender a rolagem — a persiana sobe e a paisagem se expande
 * da janela até a largura toda conforme a seção passa pela tela (e volta ao rolar para cima).
 * Com movimento reduzido: versão simples e estática.
 */
(function () {
  "use strict";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function smooth(t) { return t * t * (3 - 2 * t); }

  function init(o) {
    var band = o.band, win = o.win, shade = o.shade, full = o.full, title = o.title;
    var light = band.querySelector(".cabin-light"), glow = win.querySelector(".win-glow"), cabin = band.querySelector(".cabin");
    var viewImg = win.querySelector(".win-view img"), sticky = band.querySelector(".win-sticky"), clip = win.querySelector(".win-clip");
    var mqReduce = matchMedia("(prefers-reduced-motion: reduce)"), mqSmall = matchMedia("(max-width: 700px)");
    var simple = false, expand = false, ready = false, ticking = false, lastP = -1, io = null;

    function setMode() {
      simple = mqReduce.matches || mqSmall.matches;
      expand = simple && !mqReduce.matches;
      band.classList.toggle("simple", simple);
      band.classList.toggle("expand", expand);
      band.classList.remove("expanded");
      [win, shade, full, title, light, glow, cabin, viewImg].forEach(function (n) { if (n) n.style.cssText = ""; });
      lastP = -1;
      if (io) { io.disconnect(); io = null; }
      if (simple) {
        io = new IntersectionObserver(function (en) {
          en.forEach(function (e) {
            if (!e.isIntersecting) return;
            band.classList.add("opened"); io.disconnect(); io = null;
            // a expansão só começa depois que a persiana terminou de subir
            setTimeout(function () { ready = true; lastP = -1; onScroll(); }, 900);
          });
        }, { threshold: .35 });
        io.observe(band);
      } else update();
    }

    // Celular: a paisagem sai do recorte da janela e cresce até cobrir a seção inteira.
    function updateExpand() {
      var r = band.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var p = ready ? clamp((vh * 0.62 - (r.top + r.height / 2)) / (vh * 0.42), 0, 1) : 0;
      if (Math.abs(p - lastP) < 0.0005) return; lastP = p;
      var e = smooth(p), s = sticky.getBoundingClientRect(), w = clip.getBoundingClientRect(), k = 1 - e;
      full.style.clipPath = "inset(" + ((w.top - s.top) * k).toFixed(1) + "px " + ((s.right - w.right) * k).toFixed(1) + "px " +
        ((s.bottom - w.bottom) * k).toFixed(1) + "px " + ((w.left - s.left) * k).toFixed(1) + "px round " +
        (w.width * 0.44 * k).toFixed(1) + "px / " + (w.height * 0.32 * k).toFixed(1) + "px)";
      full.style.visibility = e < 0.02 ? "hidden" : "visible";
      band.classList.toggle("expanded", e > 0.6);
    }

    function update() {
      ticking = false;
      if (expand) return updateExpand();
      if (simple) return;
      var r = band.getBoundingClientRect(), vh = window.innerHeight;
      var total = r.height - vh; if (total <= 0) return;
      var p = clamp(-r.top / total, 0, 1);
      if (Math.abs(p - lastP) < 0.0005) return; lastP = p;

      // 1) persiana sobe (0 → .42)
      var s = smooth(seg(p, 0.04, 0.42));
      shade.style.transform = "translateY(" + (-s * 102) + "%)";
      // 2) luz entra
      light.style.opacity = (s * 0.95).toFixed(3);
      glow.style.opacity = (s * 0.8 * (1 - seg(p, .6, .85))).toFixed(3);
      viewImg.style.transform = "scale(" + (1.15 - s * 0.1).toFixed(3) + ")";
      // 3) câmera aproxima (.45 → .9) até a paisagem ocupar a tela
      var z = smooth(seg(p, 0.45, 0.9));
      var wr = win.offsetWidth, hr = win.offsetHeight;
      var need = Math.max(window.innerWidth / (wr * 0.7), vh / (hr * 0.72)) * 1.15;
      var sc = 1 + (need - 1) * z;
      win.style.transform = "scale(" + sc.toFixed(4) + ")";
      cabin.style.opacity = (1 - seg(p, 0.55, 0.85)).toFixed(3);
      // 4) paisagem em tela cheia assume (crossfade alinhado ao zoom já completo)
      full.style.opacity = smooth(seg(p, 0.78, 0.92)).toFixed(3);
      // 5) frase
      var tIn = seg(p, 0.22, 0.4), tOut = 1 - seg(p, 0.92, 1);
      title.style.opacity = (Math.min(tIn, tOut)).toFixed(3);
      title.style.transform = "translateY(" + ((1 - tIn) * 24).toFixed(1) + "px)";
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { lastP = -1; onScroll(); });
    (mqReduce.addEventListener ? mqReduce.addEventListener("change", setMode) : mqReduce.addListener(setMode));
    (mqSmall.addEventListener ? mqSmall.addEventListener("change", setMode) : mqSmall.addListener(setMode));
    setMode();

    return {
      setLandscape: function (name) {
        var lg = "img/" + name + "-lg.webp", sm = "img/" + name + "-sm.webp";
        [viewImg, o.fullImg].forEach(function (im) { if (im) { im.srcset = sm + " 760w, " + lg + " 1600w"; im.sizes = im === viewImg ? "420px" : "100vw"; im.src = lg; } });
      },
      refresh: function () { lastP = -1; update(); }
    };
  }
  window.PDWindow = { init: init };
})();

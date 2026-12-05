/*
 * Janela do avião controlada pelo scroll (sem dependências).
 * Computador: a seção fica presa enquanto se rola.
 *   1) a persiana sobe e a luz entra na cabine (o aviso de cintos acende);
 *   2) pela janela passam vários destinos, um após o outro; ao lado, um cartão mostra
 *      o lugar e o botão "Quero ir pra lá" (preenche o planejador);
 *   3) a câmera aproxima até a janela ocupar a tela e surge a frase final.
 * Celular: versão leve, sem prender a rolagem — a persiana sobe, os destinos trocam
 * sozinhos e a paisagem se expande conforme a seção passa.
 * Com movimento reduzido: versão simples e estática (os destinos trocam pelos pontinhos).
 */
(function () {
  "use strict";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function init(o) {
    var band = o.band, win = o.win, shade = o.shade, full = o.full, title = o.title;
    var light = band.querySelector(".cabin-light"), beam = band.querySelector(".cabin-beam"), glow = win.querySelector(".win-glow"), cabin = band.querySelector(".cabin");
    var sign = band.querySelector(".cabin-sign");
    var viewImg = win.querySelector(".win-view > img"), sticky = band.querySelector(".win-sticky"), clip = win.querySelector(".win-clip");
    var stopsBox = band.querySelector(".win-stops"), card = band.querySelector(".win-card"), info = band.querySelector(".win-info");
    var countEl = band.querySelector("#winCount"), dotsBox = band.querySelector(".win-dots");
    var stops = o.stops || [], n = stops.length, imgs = [], dots = [], shown = -1;
    var mqReduce = matchMedia("(prefers-reduced-motion: reduce)"), mqSmall = matchMedia("(max-width: 700px)");
    var simple = false, expand = false, ready = false, ticking = false, lastP = -1, io = null, auto = 0, inView = false;

    // ----- destinos dentro da janela -----
    stops.forEach(function (st, i) {
      var im = document.createElement("img");
      im.alt = ""; im.decoding = "async"; im.loading = "lazy";
      im.srcset = "img/" + st.img + "-sm.webp 760w, img/" + st.img + "-lg.webp 1600w";
      im.sizes = "420px"; im.src = "img/" + st.img + "-lg.webp";
      stopsBox.appendChild(im); imgs.push(im);
      var d = document.createElement("button");
      d.type = "button"; d.tabIndex = -1; d.dataset.i = i;
      dotsBox.appendChild(d); dots.push(d);
    });
    if (!n) card.hidden = true;

    function showStop(i) {
      if (i === shown || !n) return;
      shown = i;
      var st = stops[i];
      countEl.textContent = String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0");
      info.classList.remove("in"); void info.offsetWidth;
      info.innerHTML =
        '<h3>' + esc(st.name) + '</h3>' +
        '<p class="win-where">' + esc(st.where) + '</p>' +
        (st.text ? '<p class="win-text">' + esc(st.text) + '</p>' : "") +
        '<div class="win-act">' +
          '<a class="btn btn-gold" href="#planejar" data-plan-dest="' + esc(st.placeId) + '">Quero ir pra lá</a>' +
          (st.slug ? '<a class="win-more" href="#destino-' + esc(st.slug) + '">Conhecer destino</a>' : "") +
        '</div>';
      info.classList.add("in");
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
      band.style.setProperty("--tint", st.tint || "255,214,140");
    }

    // Celular e movimento reduzido: troca por tempo (celular) ou pelos pontinhos
    function setStopStatic(i) {
      imgs.forEach(function (im, k) { im.style.opacity = k <= i ? (k === i ? 1 : 0) : 0; });
      showStop(i);
    }
    dotsBox.addEventListener("click", function (e) {
      var d = e.target.closest("button"); if (!d || !simple) return;
      setStopStatic(+d.dataset.i); restartAuto();
    });
    function restartAuto() {
      clearInterval(auto); auto = 0;
      if (!expand || !inView || !n) return;
      auto = setInterval(function () { setStopStatic((shown + 1) % n); }, 4500);
    }

    // ----- posição da janela (para as janelas vizinhas e o zoom centralizado) -----
    var baseCx = 0, baseCy = 0;
    function layout() {
      var t = win.style.transform; win.style.transform = "none";
      baseCx = win.offsetLeft + win.offsetWidth / 2; baseCy = win.offsetTop + win.offsetHeight / 2;
      win.style.transform = t;
      sticky.style.setProperty("--wx", baseCx + "px");
      sticky.style.setProperty("--wy", baseCy + "px");
      sticky.style.setProperty("--ww", win.offsetWidth + "px");
    }

    function setMode() {
      simple = mqReduce.matches || mqSmall.matches;
      expand = simple && !mqReduce.matches;
      band.classList.toggle("simple", simple);
      band.classList.toggle("expand", expand);
      band.classList.remove("expanded");
      [win, shade, full, title, light, beam, glow, cabin, viewImg, card, sign].forEach(function (x) { if (x) x.style.cssText = ""; });
      imgs.forEach(function (im) { im.style.opacity = ""; });
      lastP = -1; shown = -1;
      if (io) { io.disconnect(); io = null; }
      clearInterval(auto); auto = 0;
      layout();
      if (simple) {
        setStopStatic(0);
        io = new IntersectionObserver(function (en) {
          en.forEach(function (e) {
            inView = e.isIntersecting;
            if (inView && !band.classList.contains("opened")) {
              band.classList.add("opened");
              // a expansão só começa depois que a persiana terminou de subir
              setTimeout(function () { ready = true; lastP = -1; onScroll(); }, 900);
            }
            restartAuto();
          });
        }, { threshold: .35 });
        io.observe(band);
      } else update();
    }

    // Celular: a paisagem sai do recorte da janela e cresce até cobrir a seção inteira.
    function updateExpand() {
      var r = band.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var p = ready ? clamp((vh * 0.5 - (r.top + r.height * 0.62)) / (vh * 0.42), 0, 1) : 0;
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
      var r = band.getBoundingClientRect(), vh = window.innerHeight, vw = window.innerWidth;
      var total = r.height - vh; if (total <= 0) return;
      var p = clamp(-r.top / total, 0, 1);
      if (Math.abs(p - lastP) < 0.0003) return; lastP = p;

      // 1) persiana sobe (.02 → .14), luz e aviso de cintos
      var s = smooth(seg(p, 0.02, 0.14));
      shade.style.transform = "translateY(" + (-s * 102) + "%)";
      light.style.opacity = (s * 0.95).toFixed(3);
      beam.style.opacity = (s * 0.75 * (1 - seg(p, 0.8, 0.88))).toFixed(3);
      glow.style.opacity = (s * 0.7 * (1 - seg(p, .8, .9))).toFixed(3);
      sign.classList.toggle("on", s > 0.4 && p < 0.86);
      viewImg.style.transform = "scale(" + (1.15 - s * 0.1).toFixed(3) + ")";

      // 2) destinos pela janela (.16 → .80)
      var f = (p - 0.16) / 0.64 * n; // pode ser negativo antes do primeiro destino
      imgs.forEach(function (im, i) {
        var o = smooth(seg(f, i - 0.16, i + 0.04)); // a troca da foto termina junto com a troca do cartão
        im.style.opacity = o.toFixed(3);
        im.style.transform = "scale(" + (1.12 - 0.08 * seg(f, i, i + 1)).toFixed(3) + ")"; // leve aproximação durante cada destino
      });
      if (n) showStop(clamp(Math.floor(f + 0.04), 0, n - 1));
      var cIn = seg(p, 0.15, 0.19), cOut = 1 - seg(p, 0.79, 0.83);
      card.style.opacity = Math.min(cIn, cOut).toFixed(3);
      card.style.transform = "translateY(-50%) translateX(" + ((1 - cIn) * 24 + (1 - cOut) * -12).toFixed(1) + "px)";
      card.style.visibility = Math.min(cIn, cOut) < 0.02 ? "hidden" : "visible";

      // 3) câmera aproxima (.80 → .95) até a paisagem ocupar a tela, centralizando a janela
      var z = smooth(seg(p, 0.8, 0.95));
      var wr = win.offsetWidth, hr = win.offsetHeight;
      var need = Math.max(vw / (wr * 0.7), vh / (hr * 0.72)) * 1.15;
      var sc = 1 + (need - 1) * z;
      var dx = (sticky.clientWidth / 2 - baseCx) * z, dy = (sticky.clientHeight / 2 - baseCy) * z;
      win.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sc.toFixed(4) + ")";
      cabin.style.opacity = (1 - seg(p, 0.84, 0.93)).toFixed(3);
      // 4) paisagem em tela cheia assume e a frase aparece
      full.style.opacity = smooth(seg(p, 0.91, 0.97)).toFixed(3);
      var tIn = seg(p, 0.92, 0.98);
      title.style.opacity = tIn.toFixed(3);
      title.style.transform = "translateY(" + ((1 - tIn) * 24).toFixed(1) + "px)";
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () { layout(); lastP = -1; onScroll(); });
    (mqReduce.addEventListener ? mqReduce.addEventListener("change", setMode) : mqReduce.addListener(setMode));
    (mqSmall.addEventListener ? mqSmall.addEventListener("change", setMode) : mqSmall.addListener(setMode));
    setMode();

    return {
      // Quando a pessoa planeja uma viagem, a janela abre com a paisagem do destino dela
      setLandscape: function (name) {
        var lg = "img/" + name + "-lg.webp", sm = "img/" + name + "-sm.webp";
        [viewImg, o.fullImg].forEach(function (im) { if (im) { im.srcset = sm + " 760w, " + lg + " 1600w"; im.sizes = im === viewImg ? "420px" : "100vw"; im.src = lg; } });
      },
      refresh: function () { layout(); lastP = -1; update(); }
    };
  }
  window.PDWindow = { init: init };
})();

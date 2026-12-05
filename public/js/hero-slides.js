/* Hero com várias fotos de aviões: troca suave a cada poucos segundos e cada
   foto desliza devagar para a direita, no sentido do voo, dando ideia de movimento.
   Para pôr mais fotos, basta acrescentar <img class="hero-slide" data-src=...> no index.html. */
(function () {
  "use strict";
  var media = document.querySelector(".hero-media");
  var slides = media ? [].slice.call(media.querySelectorAll(".hero-slide")) : [];
  var dotsBox = document.querySelector(".hero-dots");
  if (slides.length < 2) return;

  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HOLD = 6500, cur = 0, timer = 0, visible = true;

  function load(img) {
    if (!img.dataset.src) return;
    if (img.dataset.srcset) img.srcset = img.dataset.srcset;
    img.src = img.dataset.src;
    delete img.dataset.src; delete img.dataset.srcset;
  }

  var dots = slides.map(function () {
    var d = document.createElement("span");
    d.innerHTML = "<i></i>";
    dotsBox.appendChild(d);
    return d;
  });

  function show(i) {
    var next = slides[i];
    load(next); load(slides[(i + 1) % slides.length]); // já deixa a seguinte pronta
    var go = function () {
      var prev = slides[cur];
      if (prev !== next) { prev.style.transform = getComputedStyle(prev).transform; prev.classList.remove("is-on"); } // sai parada onde estava, sem pulo
      // reinicia o deslize da foto que entra
      next.style.transform = ""; next.classList.remove("is-on"); void next.offsetWidth; next.classList.add("is-on");
      dots.forEach(function (d, k) {
        d.classList.toggle("on", k === i);
        var bar = d.firstChild; bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
      });
      cur = i;
    };
    if (next.complete && next.naturalWidth) go(); else next.addEventListener("load", go, { once: true });
  }

  function schedule() {
    clearTimeout(timer);
    if (reduced || !visible || document.hidden) return;
    timer = setTimeout(function () { show((cur + 1) % slides.length); schedule(); }, HOLD);
  }

  dotsBox.style.setProperty("--hold", HOLD + "ms");
  dots[0].classList.add("on");
  if (reduced) { dotsBox.hidden = true; return; } // sem troca automática para quem reduz movimento

  // começa depois que a página carregou, para não atrasar a primeira foto
  addEventListener("load", function () { load(slides[1]); schedule(); });
  document.addEventListener("visibilitychange", schedule);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      media.classList.toggle("paused", !visible);
      schedule();
    }).observe(media);
  }
})();

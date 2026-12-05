/* Hero com várias fotos de paisagens: troca suave a cada poucos segundos e cada
   foto desliza devagar, dando ideia de movimento. Mostra o nome do lugar no canto.
   Para pôr mais fotos, basta acrescentar <img class="hero-slide" data-src=...> no index.html. */
(function () {
  "use strict";
  var media = document.querySelector(".hero-media");
  var slides = media ? [].slice.call(media.querySelectorAll(".hero-slide")) : [];
  var dotsBox = document.querySelector(".hero-dots");
  var place = document.querySelector(".hero-place");
  function setPlace(img) {
    if (!place) return;
    place.classList.remove("on");
    setTimeout(function () { place.textContent = img.dataset.place || ""; place.classList.add("on"); }, 250);
  }
  if (slides.length < 2) return;

  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HOLD = 6000, cur = 0, timer = 0, visible = true;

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
      setPlace(next);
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
  if (place) { place.textContent = slides[0].dataset.place || ""; place.classList.add("on"); }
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

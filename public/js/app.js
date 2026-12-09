/*
 * Próximo Destino Viagens — aplicação principal (sem dependências).
 * Roteamento por hash (#destinos, #destino-paris…), planejador, globo, janela,
 * cartão de embarque, páginas internas e formulário de orçamento.
 */
(function () {
  "use strict";
  var CFG = window.PD_CONFIG, DATA = window.PD_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var METRO = { "sao-paulo": "SAO", "rio-de-janeiro": "RIO", "belo-horizonte": "BHZ", "paris": "PAR", "londres": "LON", "roma": "ROM", "nova-york": "NYC", "toquio": "TYO", "buenos-aires": "BUE", "dubai": "DXB" };
  var CAT = { praias: "Praias", montanhas: "Montanhas", cidades: "Cidades", natureza: "Natureza", familia: "Viagens em família", romanticas: "Viagens românticas" };
  // Regiões usadas para organizar a página de destinos
  var ZONES = [["nordeste", "Nordeste"], ["sudeste", "Sudeste"], ["sul", "Sul"], ["centro-oeste-norte", "Centro-Oeste e Norte"], ["america-do-sul", "América do Sul e Paraguai"], ["eua-caribe", "Estados Unidos, Caribe e México"], ["europa", "Europa"], ["africa", "África"], ["asia", "Ásia e Oriente Médio"]];
  var UF_ZONE = { nordeste: ["Alagoas", "Bahia", "Ceará", "Maranhão", "Paraíba", "Pernambuco", "Piauí", "Rio Grande do Norte", "Sergipe"], sudeste: ["Espírito Santo", "Minas Gerais", "Rio de Janeiro", "São Paulo"], sul: ["Paraná", "Rio Grande do Sul", "Santa Catarina"] };
  function zoneOf(d) {
    if (d.zone && ZONES.some(function (z) { return z[0] === d.zone; })) return d.zone;
    if (d.scope === "nacional") { for (var k in UF_ZONE) if (UF_ZONE[k].indexOf(d.region) > -1) return k; return "centro-oeste-norte"; }
    return "outros";
  }
  var PKT = { nacional: "Nacional", internacional: "Internacional", familia: "Família", "lua-de-mel": "Lua de mel", aventura: "Aventura", luxo: "Luxo", ferias: "Férias" };
  var STC = { hotel: "Hotel", resort: "Resort", pousada: "Pousada", apartamento: "Apartamento", hostel: "Hostel", luxo: "Luxo", chale: "Chalé", bangalo: "Bangalô" };
  var SET = { litoral: "Litoral", serra: "Serra", cidade: "Cidade", ilha: "Ilha" };
  var CLS = { economica: "Econômica", premium: "Premium Economy", executiva: "Executiva", primeira: "Primeira classe" };
  var MODE = { voo: "Passagens aéreas", hotel: "Hospedagem", combo: "Passagem + hospedagem", pacote: "Pacote" };

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || "null"); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pDate(s) { if (!s) return null; var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fDate(s) { var d = pDate(s); return d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "") : "—"; }
  function km(n) { return Math.round(n / 10) * 10; }
  function fmtKm(n) { return km(n).toLocaleString("pt-BR"); }
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3600); }
  var ICON_PLANE = '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#plane-top"/></svg>';

  // ---------- conteúdo ----------
  var C = { places: DATA.places, destinations: DATA.destinations, stays: DATA.stays, packages: DATA.packages, services: DATA.services, testimonials: DATA.testimonials, promotions: DATA.promotions };
  var placeById = {};
  function indexPlaces() { placeById = {}; C.places.forEach(function (p) { placeById[p.id] = p; }); }
  indexPlaces();
  function destBySlug(s) { return C.destinations.filter(function (d) { return d.slug === s; })[0]; }
  function destForPlace(pid) { return C.destinations.filter(function (d) { return d.placeId === pid || (d.alsoPlaces || []).indexOf(pid) > -1; })[0]; }

  function pic(name, alt, sizes, opts) {
    opts = opts || {};
    if (name && /^uploads\/[\w.-]+$/.test(name)) return '<img src="' + esc(name) + '" alt="' + esc(alt) + '"' + (opts.eager ? "" : ' loading="lazy"') + ' decoding="async">';
    if (!name) return '<div class="placeholder" role="img" aria-label="Foto a ser adicionada"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM6 17l4-5 3 4 2-2 3 3z" opacity=".9"/></svg><b>Foto a ser adicionada</b><small>Use imagem real licenciada antes de publicar</small></div>';
    var sm = "img/" + name + "-sm.webp", lg = "img/" + name + "-lg.webp";
    return '<img src="' + (opts.big ? lg : sm) + '" srcset="' + sm + ' 760w, ' + lg + ' 1600w" sizes="' + (sizes || "(max-width:700px) 92vw, 400px") + '" alt="' + esc(alt) + '"' + (opts.eager ? "" : ' loading="lazy"') + ' decoding="async">';
  }
  function placeLabel(p) { return p.city + (p.region ? ", " + p.region : "") + " · " + p.country; }
  function placeCode(p, iata) {
    if (iata) return iata;
    if (p.airports.length === 1) return p.airports[0].iata;
    if (METRO[p.id]) return METRO[p.id];
    return "";
  }

  // ---------- entrada do hero: as nuvens se abrem e o título cai no lugar ----------
  // Cada palavra do título ganha um <span> (o texto do h1 continua o mesmo para leitores de tela).
  // A animação começa quando o preloader sai; com movimento reduzido, a página aparece pronta.
  var heroEl = $("#hero");
  (function heroWords() {
    var h = $("#heroTitle"); if (!h) return;
    var words = h.textContent.trim().split(/\s+/);
    h.innerHTML = words.map(function (w, i) { return '<span class="hw"><span style="--i:' + i + '"' + (/^você/i.test(w) ? ' class="hu"' : "") + ">" + esc(w) + "</span></span>"; }).join(" ");
    if (heroEl) heroEl.classList.add(reduced ? "intro-done" : "intro-wait");
    setTimeout(playHeroIntro, 8000); // garantia: nunca deixa o hero escondido
  })();
  function playHeroIntro() {
    if (!heroEl || !heroEl.classList.contains("intro-wait")) return;
    heroEl.classList.remove("intro-wait"); heroEl.classList.add("intro");
    setTimeout(function () { heroEl.classList.remove("intro"); heroEl.classList.add("intro-done"); }, 3300);
  }

  // ---------- preloader ----------
  // Avião dourado com rastro (estático) e uma linha fina que se acende. O progresso segue o carregamento real
  // (imagem do hero, logo e fontes), suavizado no tempo para a linha não dar saltos.
  (function preloader() {
    var pl = $("#preloader"), bar = $(".pl-bar span"), pb = $(".pl-bar"), seen = store("pd_intro");
    var finished = false, t0 = performance.now(), real = 0, shown = 0, MIN = 2400;
    function place(p) {
      bar.style.transform = "scaleX(" + p.toFixed(3) + ")"; pb.setAttribute("aria-valuenow", Math.round(p * 100));
    }
    function finish(fast) {
      if (finished) return; finished = true; store("pd_intro", 1);
      var go = function () {
        pl.classList.add("done"); document.body.classList.remove("is-loading");
        playHeroIntro();
        setTimeout(function () { pl.classList.add("gone"); pl.setAttribute("aria-hidden", "true"); }, 700);
      };
      if (fast || reduced) { pl.style.transition = "opacity .3s"; go(); return; }
      place(1);
      setTimeout(go, 450);
    }
    if ($("#plSkip")) $("#plSkip").addEventListener("click", function () { finish(true); });
    if (seen || reduced) { place(1); setTimeout(function () { finish(true); }, 150); return; }
    var assets = [window.innerWidth < 760 ? "img/hero-sm.webp" : "img/hero-lg.webp", "img/logo.webp"], done = 0, total = assets.length + 1;
    function tick() { done++; real = done / total; }
    assets.forEach(function (src) { var i = new Image(); i.onload = i.onerror = tick; i.src = src; });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(tick, tick);
    (function loop(now) {
      if (finished) return;
      var time = Math.min(1, (now - t0) / MIN);
      shown += (Math.min(real, time) - shown) * 0.12;
      if (real >= 1 && time >= 1 && shown > 0.995) shown = 1;
      place(shown);
      if (shown >= 1) return finish(false);
      requestAnimationFrame(loop);
    })(t0);
    setTimeout(function () { finish(false); }, 6500); // limite de espera
  })();

  // ---------- cabeçalho e menu móvel ----------
  var hdr = $("#hdr"), burger = $("#burger"), mnav = $("#mnav");
  function hdrState() { hdr.classList.toggle("solid", window.scrollY > 40 || current.view !== "home"); hdrTone(); }
  // Cabeçalho transparente: texto escuro quando passa sobre uma seção clara, branco sobre as escuras
  function bgLight(node) {
    var c = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
    if (!c || (c.length > 3 && +c[3] < 0.5)) return null;
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.6;
  }
  function invisible(el) {
    if (getComputedStyle(el).visibility === "hidden") return true;
    for (var o = 1; el && el !== document.body; el = el.parentElement) { o *= +getComputedStyle(el).opacity; if (o < 0.1) return true; }
    return false;
  }
  function toneAt(x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      if (!stack[i].closest("main,footer")) continue; // ignora cabeçalho, pista, cursor e camadas soltas
      if (invisible(stack[i])) continue; // camadas invisíveis (ex.: paisagem da janela antes de aparecer)
      // primeiro fundo opaco e largo (≥ 1/4 da tela) a partir do ponto, subindo na árvore
      for (var m = stack[i]; m && m !== document.body; m = m.parentElement) {
        if (m.offsetWidth < window.innerWidth * 0.25) continue;
        var b = bgLight(m); if (b !== null) return b;
      }
      return false;
    }
    return false;
  }
  function hdrTone() {
    if (document.body.classList.contains("lock") || !document.elementsFromPoint) { hdr.classList.remove("on-light"); return; }
    var y = hdr.offsetHeight / 2, w = window.innerWidth, votes = 0;
    [0.1, 0.3, 0.5, 0.7, 0.9].forEach(function (f) { if (toneAt(w * f, y)) votes++; });
    hdr.classList.toggle("on-light", votes >= 3);
  }
  function closeMenu(focusBack) { burger.setAttribute("aria-expanded", "false"); burger.setAttribute("aria-label", "Abrir menu"); mnav.hidden = true; document.body.classList.remove("lock"); hdrState(); if (focusBack) burger.focus(); }
  burger.addEventListener("click", function () {
    var open = burger.getAttribute("aria-expanded") !== "true";
    if (!open) return closeMenu();
    burger.setAttribute("aria-expanded", "true"); burger.setAttribute("aria-label", "Fechar menu"); mnav.hidden = false; document.body.classList.add("lock"); hdr.classList.add("solid"); hdrTone();
    var f = $("a", mnav); f && f.focus();
  });
  mnav.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !mnav.hidden) closeMenu(true);
    if (e.key === "Tab" && !mnav.hidden) { // mantém o foco dentro do menu aberto
      var f = [burger].concat($$("a", mnav)), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  window.addEventListener("resize", function () { if (window.innerWidth > 1100 && !mnav.hidden) closeMenu(); });

  // ---------- parallax do hero ----------
  var heroMedia = $(".hero-media"), heroTick = false;
  window.addEventListener("scroll", function () {
    hdrState();
    if (reduced || heroTick || current.view !== "home") return; heroTick = true;
    requestAnimationFrame(function () { heroTick = false; var y = window.scrollY; if (y < window.innerHeight * 1.2) heroMedia.style.transform = "translate3d(0," + (y * 0.22).toFixed(1) + "px,0)"; });
  }, { passive: true });

  // ---------- composição editorial ----------
  // Mosaico de destinos: bloco de abertura (1 grande + 2), depois linhas de 3 e de 2. Linhas incompletas se redistribuem.
  function spans(n) {
    var out = [], i = 0, k = 0;
    if (n === 1) return [{ c: 12, r: 1, big: true }];
    while (i < n) {
      var m;
      if (k === 0) { m = Math.min(3, n - i); out = out.concat(m === 3 ? [{ c: 7, r: 2, big: true }, { c: 5, r: 1 }, { c: 5, r: 1 }] : m === 2 ? [{ c: 7, r: 2, big: true }, { c: 5, r: 2 }] : [{ c: 12, r: 1, big: true }]); }
      else if (k % 2 === 1) { m = Math.min(3, n - i); for (var j = 0; j < m; j++) out.push({ c: 12 / m, r: 1 }); }
      else { m = Math.min(2, n - i); for (j = 0; j < m; j++) out.push({ c: 12 / m, r: 1, wide: true }); }
      i += m; k++;
    }
    return out;
  }
  function destTile(d, sp) {
    var img = d.images && d.images[0], loc = d.region + " · " + d.country;
    var showSum = sp.big || sp.wide || sp.c >= 6;
    return '<article class="tile dcard' + (img ? "" : " noimg") + (sp.big ? " big" : "") + '" style="grid-column:span ' + sp.c + ";grid-row:span " + sp.r + '" data-cats="' + esc((d.categories || []).join(" ")) + '">' +
      (img ? '<div class="tile-media">' + pic(img, "" + d.name, sp.big ? "(max-width:700px) 92vw, 60vw" : "(max-width:700px) 92vw, 40vw") + '</div>' : "") +
      '<span class="tile-tag">' + esc(CAT[(d.categories || [])[0]] || "") + "</span>" +
      '<div class="tile-body"><p class="tile-loc">' + esc(loc) + "</p><h3>" + esc(d.name) + "</h3>" +
      (showSum ? '<p class="tile-sum">' + esc(d.summary) + "</p>" : "") +
      (img ? "" : '<p class="tile-note">Foto real a ser adicionada</p>') +
      '<a class="tile-cta" href="#destino-' + esc(d.slug) + '">Conhecer destino</a></div></article>';
  }
  function destTiles(list) {
    var withImg = list.filter(function (d) { return d.images && d.images[0]; }), noImg = list.filter(function (d) { return !(d.images && d.images[0]); });
    var l = withImg.concat(noImg);
    // destinos com foto usam o mosaico; os que ainda não têm foto ficam em cartões menores, 3 por linha
    var sp = spans(withImg.length).concat(noImg.map(function (d, i) { var left = noImg.length - (i - i % 3); return { c: left >= 3 ? 4 : 12 / left, r: 1 }; }));
    return l.map(function (d, i) { return destTile(d, sp[i]); }).join("");
  }
  function destCard(d) { return '<div class="mosaic">' + destTiles([d]) + "</div>"; }
  function amenText(a) { a = a || []; return a.slice(0, 3).join(" · ") + (a.length > 3 ? " · +" + (a.length - 3) : ""); }
  function stayCard(s) {
    return '<article class="stay">' +
      '<a class="stay-media" href="#hospedagem-' + esc(s.slug) + '" tabindex="-1" aria-hidden="true">' + pic(s.image, "", "(max-width:700px) 80vw, 320px") + "</a>" +
      '<p class="stay-cat">' + esc(STC[s.category] || s.category) + " · " + esc(SET[s.setting] || s.setting || "") + (s.location ? " · " + esc(s.location) : "") + "</p>" +
      "<h3>" + esc(s.name) + '</h3><p class="stay-desc">' + esc(s.description) + "</p>" +
      ((s.amenities || []).length ? '<p class="stay-amen">' + esc(amenText(s.amenities)) + "</p>" : "") +
      '<a class="link-arrow" href="#hospedagem-' + esc(s.slug) + '">Ver hospedagem</a></article>';
  }
  function inclList(inc) {
    var items = [["passagem", "Passagem aérea"], ["hospedagem", "Hospedagem"], ["passeios", "Passeios"], ["traslado", "Traslado"], ["seguro", "Seguro-viagem"]];
    if (!inc) return '<p class="note">Modelo de roteiro: os itens incluídos são definidos na sua cotação.</p>';
    return '<ul class="incl" aria-label="Itens do pacote">' + items.map(function (i) { var y = !!inc[i[0]]; return '<li><span class="' + (y ? "y" : "n") + '" aria-hidden="true">' + (y ? "✓" : "–") + '</span>' + i[1] + (y ? " incluída(o)" : " não incluída(o)") + "</li>"; }).join("") + "</ul>";
  }
  function packCard(p) {
    var ds = (p.destinations || []).map(destBySlug).filter(Boolean).map(function (d) { return d.name; });
    return '<article class="pk">' +
      '<div class="pk-media">' + pic(p.image, "" + p.name, "(max-width:700px) 92vw, 280px") + "</div>" +
      '<div class="pk-body"><p class="pk-type">' + esc(PKT[p.type] || p.type) + (ds.length ? " · " + esc(ds.join(", ")) : "") + "</p><h3>" + esc(p.name) + "</h3><p>" + esc(p.description) + "</p>" + inclList(p.included) + "</div>" +
      '<div class="pk-act"><a class="btn btn-navy" href="#pacote-' + esc(p.slug) + '">Solicitar orçamento personalizado</a></div></article>';
  }
  function filterChips(host, grid, list) {
    var cats = ["todos"].concat(Object.keys(CAT));
    host.innerHTML = cats.map(function (c) { return '<button type="button" class="chip" aria-pressed="' + (c === "todos") + '" data-cat="' + c + '">' + (c === "todos" ? "Todos" : CAT[c]) + "</button>"; }).join("");
    function apply(cat) {
      var items = list().filter(function (d) { return cat === "todos" || (d.categories || []).indexOf(cat) > -1; });
      grid.innerHTML = items.length ? destTiles(items) : '<p class="empty">' + (list().length ? "Nenhum destino nesta categoria por enquanto." : "Os destinos estão sendo cadastrados.") + ' <a href="#orcamento">Peça uma sugestão</a>.</p>';
    }
    host.addEventListener("click", function (e) { var b = e.target.closest("[data-cat]"); if (!b) return; $$("[data-cat]", host).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); apply(b.dataset.cat); });
    apply("todos");
  }

  // destinos em destaque na página inicial (ordem de exibição)
  var HOME_DEST = ["rio-de-janeiro", "fernando-de-noronha", "lencois-maranhenses", "gramado", "minas-gerais", "paris", "dubai", "maldivas"];
  function renderHome() {
    filterChips($('[data-filter-for="destGridHome"]'), $("#destGridHome"), function () { var f = HOME_DEST.map(destBySlug).filter(function (d) { return d && d.images && d.images[0]; }); return f.length >= 4 ? f : C.destinations.slice(0, 8); }); // na home, só os 8 destaques
    $("#stayCarousel").innerHTML = C.stays.map(stayCard).join("");
    $("#packGridHome").innerHTML = C.packages.slice(0, 4).map(packCard).join("");
    if ($("#svcList")) $("#svcList").innerHTML = C.services.map(function (s) { return "<li><h3>" + esc(s.title) + "</h3><p>" + esc(s.text) + "</p></li>"; }).join("");
    var t0 = today(), pr = (C.promotions || []).filter(function (p) { return !p.validUntil || p.validUntil >= t0; });
    $("#promocoes").hidden = !pr.length;
    $("#promoList").innerHTML = pr.map(function (p) { return '<article class="promo"><h3>' + esc(p.title) + "</h3><p>" + esc(p.text) + "</p>" + (p.validUntil ? '<p class="note">Válida até ' + esc(fDate(p.validUntil)) + "</p>" : "") + '<a class="btn btn-gold" href="' + (/^#[a-z0-9-]+$/.test(p.link || "") ? esc(p.link) : "#orcamento") + '">Quero saber mais</a></article>'; }).join("");
    var ts = C.testimonials || [];
    $("#depoimentos").hidden = !ts.length;
    $("#testiGrid").innerHTML = ts.map(function (t) { return '<figure class="tcard"><blockquote>' + esc(t.text) + '</blockquote><figcaption><cite>' + esc(t.name) + "</cite>" + (t.trip ? "<span>" + esc(t.trip) + "</span>" : "") + "</figcaption></figure>"; }).join("");
  }
  // carrossel
  $$("[data-car]").forEach(function (b) { b.addEventListener("click", function () { var c = $("#stayCarousel"), w = c.firstElementChild ? c.firstElementChild.offsetWidth + 20 : 300; c.scrollBy({ left: b.dataset.car === "next" ? w : -w, behavior: reduced ? "auto" : "smooth" }); }); });
  $("#stayCarousel").addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); $('[data-car="' + (e.key === "ArrowRight" ? "next" : "prev") + '"]').click(); } });

  // ---------- rodapé e contatos ----------
  function contactItems() {
    var c = CFG.contact || {}, out = [];
    if (c.whatsapp) out.push({ k: "WhatsApp", v: c.whatsappLabel || c.whatsapp, href: "https://wa.me/" + c.whatsapp.replace(/\D/g, "") });
    if (c.phone) out.push({ k: "Telefone", v: c.phone, href: "tel:" + c.phone.replace(/[^\d+]/g, "") });
    if (c.email) out.push({ k: "E-mail", v: c.email, href: "mailto:" + c.email });
    if (c.instagram) out.push({ k: "Instagram", v: "@" + c.instagram.replace(/^@/, ""), href: "https://instagram.com/" + c.instagram.replace(/^@/, "") });
    if (c.address) out.push({ k: "Endereço", v: c.address });
    if (c.cnpj) out.push({ k: "CNPJ", v: c.cnpj });
    if (c.cadastur) out.push({ k: "Cadastur", v: c.cadastur });
    return out;
  }
  function waLink(text) { var n = (CFG.contact && CFG.contact.whatsapp || "").replace(/\D/g, ""); return n ? "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "") : ""; }
  function renderFooter() {
    $("#year").textContent = new Date().getFullYear();
    $("#ftrDest").innerHTML = C.destinations.slice(0, 6).map(function (d) { return '<li><a href="#destino-' + esc(d.slug) + '">' + esc(d.name) + "</a></li>"; }).join("");
    var ci = contactItems();
    $("#ftrContact").innerHTML = ci.length ? ci.map(function (i) { return "<li>" + (i.href ? '<a href="' + esc(i.href) + '" rel="noopener">' + esc(i.k + ": " + i.v) + "</a>" : esc(i.k + ": " + i.v)) + "</li>"; }).join("") : '<li class="muted">Canais de contato em configuração.</li><li><a href="#orcamento">Solicitar orçamento</a></li>';
    var w = waLink("Olá! Quero falar com um especialista sobre uma viagem.");
    var ct = $("#closeTalk"); if (w) { ct.href = w; ct.target = "_blank"; ct.rel = "noopener"; }
  }

  // ---------- planejador ----------
  var form = $("#plForm"), mode = "voo";
  function fillSelect(sel, from, to, val) { sel.innerHTML = ""; for (var i = from; i <= to; i++) { var o = document.createElement("option"); o.value = i; o.textContent = i; if (i === val) o.selected = true; sel.appendChild(o); } }
  fillSelect($("#fAdultos"), 1, 9, 2); fillSelect($("#fCriancas"), 0, 8, 0); fillSelect($("#fQuartos"), 1, 5, 1);
  ["#fIda", "#fVolta", "#fIn", "#fOut"].forEach(function (s) { $(s).min = today(); });

  function applyMode(m) {
    mode = m;
    $$('[role="tab"]', $(".tabs")).forEach(function (t) { var on = t.dataset.mode === m; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; if (on) form.setAttribute("aria-labelledby", t.id); });
    var needHotel = $("#fPrecisaHotel").checked;
    $$("[data-show]", form).forEach(function (n) {
      var modes = n.dataset.show.split(" "), show = modes.indexOf(m) > -1;
      if (m === "voo" && needHotel && n.hasAttribute("data-need-hotel")) show = true;
      if (m === "voo" && needHotel && (n.querySelector("#fIn") || n.querySelector("#fOut") || n.querySelector("#fQuartos"))) show = true;
      n.toggleAttribute("data-hidden-by-mode", !show);
    });
    var oneWay = form.trip.value === "ida" && (m === "voo" || m === "combo");
    $("#wVolta").toggleAttribute("data-hidden-by-mode", oneWay || (m !== "voo" && m !== "combo" && m !== "pacote"));
    $("#fDestino").dataset.kind = m === "hotel" ? "city" : "any";
    $("#fDestino").placeholder = m === "hotel" ? "Cidade ou destino" : "Cidade, aeroporto ou destino";
    clearErrors();
  }
  $(".tabs").addEventListener("click", function (e) { var t = e.target.closest('[role="tab"]'); if (t) applyMode(t.dataset.mode); });
  $(".tabs").addEventListener("keydown", function (e) {
    var tabs = $$('[role="tab"]', $(".tabs")), i = tabs.indexOf(document.activeElement);
    if (i < 0) return; var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (n === null) return; e.preventDefault(); n = (n + tabs.length) % tabs.length; tabs[n].focus(); applyMode(tabs[n].dataset.mode);
  });
  $$('input[name="trip"]').forEach(function (r) { r.addEventListener("change", function () { applyMode(mode); }); });
  $("#fPrecisaHotel").addEventListener("change", function () { applyMode(mode); });
  $("#fSugestao").addEventListener("change", function () { var d = $("#fDestino"); d.disabled = this.checked; if (this.checked) { setSel(d, null); d.value = ""; } });
  // sincroniza datas de hospedagem com as de voo enquanto não forem editadas
  var hotelTouched = false;
  ["#fIn", "#fOut"].forEach(function (s) { $(s).addEventListener("input", function () { hotelTouched = true; }); });
  $("#fIda").addEventListener("change", function () { $("#fVolta").min = this.value || today(); if (!hotelTouched) $("#fIn").value = this.value; $("#fOut").min = this.value || today(); });
  $("#fVolta").addEventListener("change", function () { if (!hotelTouched) $("#fOut").value = this.value; });
  $("#fIn").addEventListener("change", function () { $("#fOut").min = this.value || today(); });

  // autocomplete com desambiguação
  function setSel(input, sel) { if (sel) input.dataset.sel = JSON.stringify(sel); else delete input.dataset.sel; }
  function getSel(input) { try { return input.dataset.sel ? JSON.parse(input.dataset.sel) : null; } catch (e) { return null; } }
  function selLabel(sel) {
    var p = placeById[sel.placeId]; if (!p) return "";
    if (sel.iata) { var a = p.airports.filter(function (x) { return x.iata === sel.iata; })[0]; return p.city + " (" + sel.iata + (a ? " · " + a.name.replace(/^Aeroporto (Internacional )?(de |do |da )?/, "") : "") + ")"; }
    if (p.airports.length > 1) return p.city + ", " + (p.region || p.country) + " (todos os aeroportos)";
    return p.city + (p.region ? ", " + p.region : "") + (p.airports[0] ? " (" + p.airports[0].iata + ")" : "");
  }
  function search(q, kind) {
    q = norm(q); if (!q) return [];
    var res = [];
    C.places.forEach(function (p) {
      var s = 0, city = norm(p.city), words = city.split(/[\s—-]+/);
      if (city.indexOf(q) === 0) s = 5; else if (words.some(function (w) { return w.indexOf(q) === 0; })) s = 4; else if (city.indexOf(q) > -1) s = 2;
      (p.aliases || []).forEach(function (a) { a = norm(a); if (a.indexOf(q) === 0) s = Math.max(s, 4); else if (a.indexOf(q) > -1) s = Math.max(s, 2); });
      if (norm(p.country).indexOf(q) === 0 || norm(p.region) === q) s = Math.max(s, 1);
      var airHit = [];
      p.airports.forEach(function (a) { if (norm(a.iata) === q) { s = Math.max(s, 6); airHit.push(a.iata); } else if (q.length > 3 && norm(a.name).indexOf(q) > -1) { s = Math.max(s, 3); airHit.push(a.iata); } });
      if (s) res.push({ p: p, s: s + (p.country === "Brasil" ? .1 : 0), airHit: airHit });
    });
    res.sort(function (a, b) { return b.s - a.s || a.p.city.localeCompare(b.p.city); });
    var out = [];
    res.slice(0, 8).forEach(function (r) {
      var p = r.p;
      out.push({ sel: { placeId: p.id, iata: null }, code: placeCode(p) || "—", main: p.city + (p.region ? ", " + p.region : ""), sub: p.country + (p.airports.length > 1 && kind !== "city" ? " · todos os aeroportos" : p.airports.length === 1 ? " · " + p.airports[0].name : p.access ? " · sem aeroporto na cidade" : ""), air: false });
      if (kind !== "city" && p.airports.length > 1) p.airports.forEach(function (a) { out.push({ sel: { placeId: p.id, iata: a.iata }, code: a.iata, main: a.name, sub: p.city + " · " + p.country, air: true }); });
    });
    return out.slice(0, 14);
  }
  function setupAC(input) {
    var list = document.getElementById(input.getAttribute("aria-controls")), items = [], active = -1;
    function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; }
    function render() {
      items = search(input.value, input.dataset.kind);
      if (!input.value.trim()) return close();
      list.innerHTML = items.length ? items.map(function (it, i) {
        return '<li role="option" id="' + list.id + "-o" + i + '" aria-selected="false" class="' + (it.air ? "ac-air" : "") + '" data-i="' + i + '"><span class="code">' + esc(it.code) + '</span><span><span class="main">' + esc(it.main) + '</span><span class="sub">' + esc(it.sub) + "</span></span></li>";
      }).join("") : '<li class="ac-empty" role="option" aria-disabled="true">Nenhum local encontrado. Tente o nome da cidade ou o código do aeroporto (ex.: FOR). Não achou? Descreva o destino no <a href="#orcamento">pedido de orçamento</a>.</li>';
      list.hidden = false; input.setAttribute("aria-expanded", "true"); active = -1;
    }
    function choose(i) {
      var it = items[i]; if (!it) return;
      setSel(input, it.sel); input.value = selLabel(it.sel); input.removeAttribute("aria-invalid");
      var e = document.getElementById("e" + input.id.slice(1)); if (e) e.textContent = "";
      close(); input.dispatchEvent(new CustomEvent("pd:select", { bubbles: true }));
    }
    function move(d) {
      if (list.hidden) render(); if (!items.length) return;
      active = (active + d + items.length) % items.length;
      $$("li", list).forEach(function (li, i) { li.setAttribute("aria-selected", i === active); });
      var li = document.getElementById(list.id + "-o" + active); input.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" });
    }
    input.addEventListener("input", function () { setSel(input, null); render(); });
    input.addEventListener("focus", function () { if (input.value && !getSel(input)) render(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && !list.hidden && active > -1) { e.preventDefault(); choose(active); }
      else if (e.key === "Escape") close();
    });
    list.addEventListener("mousedown", function (e) { var li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
    input.addEventListener("blur", function () {
      setTimeout(close, 120);
      if (!getSel(input) && input.value.trim()) { // seleção automática quando o texto é inequívoco
        var r = search(input.value, input.dataset.kind), q = norm(input.value);
        var exact = r.filter(function (it) { return norm(it.main.split(",")[0]) === q || norm(it.code) === q; });
        if (exact.length === 1 || (r.length && r.filter(function (it) { return !it.air; }).length === 1 && r[0].main && norm(r[0].main).indexOf(q) === 0)) { items = exact.length === 1 ? exact : r; choose(0); }
      }
    });
  }
  setupAC($("#fOrigem")); setupAC($("#fDestino"));
  function selectPlace(input, placeId, iata) { var s = { placeId: placeId, iata: iata || null }; setSel(input, s); input.value = selLabel(s); input.removeAttribute("aria-invalid"); }

  $("#swapBtn").addEventListener("click", function () {
    var o = $("#fOrigem"), d = $("#fDestino"), so = getSel(o), sd = getSel(d), vo = o.value, vd = d.value;
    if ($("#fSugestao").checked) return toast("Desmarque “quero sugestões” para inverter a rota.");
    setSel(o, sd); setSel(d, so); o.value = vd; d.value = vo;
    this.classList.toggle("spin");
    if (lastSearch && so && sd) { submit(true); }
  });
  $$("[data-example]").forEach(function (b) {
    b.addEventListener("click", function () {
      var p = b.dataset.example.split("|");
      if (mode === "hotel") applyMode("voo");
      selectPlace($("#fOrigem"), p[0]); selectPlace($("#fDestino"), p[1]);
      if (!$("#fIda").value) { var d = new Date(); d.setDate(d.getDate() + 45); var s = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); $("#fIda").value = s; d.setDate(d.getDate() + 7); $("#fVolta").value = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); $("#fIda").dispatchEvent(new Event("change")); $("#fVolta").dispatchEvent(new Event("change")); }
      toast("Exemplo preenchido. Ajuste as datas e clique em Buscar minha viagem.");
    });
  });

  // validação
  function clearErrors() { $$(".f-err", form).forEach(function (e) { e.textContent = ""; }); $$("[aria-invalid]", form).forEach(function (e) { e.removeAttribute("aria-invalid"); e.removeAttribute("aria-describedby"); }); $("#plErrors").hidden = true; }
  function visible(n) { return !n.closest("[data-hidden-by-mode]"); }
  function validate() {
    clearErrors();
    var errs = [], t = today();
    function err(inputSel, errId, msg) { var i = $(inputSel), e = $("#" + errId); if (e && !e.textContent) e.textContent = msg; if (i) { i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", errId); } errs.push({ msg: msg, id: inputSel }); }
    var o = $("#fOrigem"), d = $("#fDestino"), so = getSel(o), sd = getSel(d), sug = mode === "pacote" && $("#fSugestao").checked;
    var needOrigin = mode === "voo" || mode === "combo";
    if (needOrigin && !so) err("#fOrigem", "eOrigem", o.value.trim() ? "Selecione a origem na lista para confirmar cidade ou aeroporto." : "Informe a cidade ou o aeroporto de origem.");
    if (mode === "pacote" && o.value.trim() && !so) err("#fOrigem", "eOrigem", "Selecione a origem na lista ou deixe em branco.");
    if (!sug && !sd) err("#fDestino", "eDestino", d.value.trim() ? "Selecione o destino na lista para confirmar." : "Informe o destino.");
    if (so && sd && so.placeId === sd.placeId) err("#fDestino", "eDestino", "Origem e destino não podem ser a mesma cidade.");
    var ida = $("#fIda").value, volta = $("#fVolta").value, ci = $("#fIn").value, co = $("#fOut").value, oneWay = form.trip.value === "ida";
    if (visible($("#fIda"))) {
      if (!ida && mode !== "pacote") err("#fIda", "eIda", "Escolha a data de ida.");
      else if (ida && ida < t) err("#fIda", "eIda", "A data de ida não pode estar no passado.");
    }
    if (visible($("#fVolta")) && !(oneWay && mode !== "pacote")) {
      if (!volta && mode !== "pacote") err("#fVolta", "eVolta", "Escolha a data de volta ou marque Somente ida.");
      else if (volta && ida && volta < ida) err("#fVolta", "eVolta", "A volta deve ser no mesmo dia ou depois da ida.");
    }
    if (visible($("#fIn"))) {
      if (!ci) err("#fIn", "eIn", "Escolha a data de check-in.");
      else if (ci < t) err("#fIn", "eIn", "O check-in não pode estar no passado.");
      if (!co) err("#fOut", "eOut", "Escolha a data de check-out.");
      else if (ci && co <= ci) err("#fOut", "eOut", "O check-out deve ser depois do check-in.");
    }
    var ad = +$("#fAdultos").value, cr = +$("#fCriancas").value, q = +$("#fQuartos").value;
    if (ad + cr > 9) err("#fCriancas", "ePax", "Para grupos com mais de 9 pessoas, envie um pedido de orçamento descrevendo o grupo.");
    if (visible($("#fQuartos")) && q > ad) err("#fQuartos", "eQuartos", "O número de quartos não pode ser maior que o de adultos.");
    if (errs.length) {
      var box = $("#plErrors");
      box.innerHTML = "Revise " + (errs.length === 1 ? "o campo destacado" : "os " + errs.length + " campos destacados") + ":<ul>" + errs.map(function (e) { return "<li>" + esc(e.msg) + "</li>"; }).join("") + "</ul>";
      box.hidden = false; box.focus();
    }
    return !errs.length;
  }

  // envio do planejador
  var lastSearch = store("pd_search"), globe = null;
  function collect() {
    var so = getSel($("#fOrigem")), sd = getSel($("#fDestino"));
    return {
      mode: mode, trip: form.trip.value, origin: so, dest: sd, suggest: mode === "pacote" && $("#fSugestao").checked,
      ida: visible($("#fIda")) ? $("#fIda").value : "", volta: visible($("#fVolta")) && !(form.trip.value === "ida" && mode !== "pacote") ? $("#fVolta").value : "",
      checkin: visible($("#fIn")) ? $("#fIn").value : "", checkout: visible($("#fOut")) ? $("#fOut").value : "",
      adultos: +$("#fAdultos").value, criancas: +$("#fCriancas").value, quartos: visible($("#fQuartos")) ? +$("#fQuartos").value : null,
      classe: visible($("#fClasse")) ? $("#fClasse").value : "", tipoPacote: visible($("#fTipoPacote")) ? $("#fTipoPacote").value : "",
      hotel: mode === "hotel" || mode === "combo" || $("#fPrecisaHotel").checked, tipoHospedagem: visible($("#fTipoHosp")) ? $("#fTipoHosp").value : "",
      orcamento: $("#fOrcamento").value
    };
  }
  function submit(silent) {
    if (!validate()) return;
    var btn = $("#plSubmit"); btn.setAttribute("aria-busy", "true"); btn.disabled = true;
    var s = collect(); lastSearch = s; store("pd_search", s);
    setTimeout(function () {
      btn.removeAttribute("aria-busy"); btn.disabled = false;
      renderResults(s);
      updateGlobe(s);
      updateWindow(s);
      if (!silent) {
        var tgt = $("#explorar");
        tgt.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        history.replaceState(null, "", "#explorar"); current.hash = "explorar";
      }
    }, 450);
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); submit(false); });

  // ---------- globo ----------
  function endpoint(sel) {
    var p = placeById[sel.placeId]; if (!p) return null;
    return { placeId: p.id, lat: p.lat, lon: p.lon, code: placeCode(p, sel.iata) || "", short: p.city.split(" — ")[0], label: placeLabel(p) };
  }
  function initGlobe() {
    if (globe || !window.PDGlobe) return;
    var markers = C.destinations.map(function (d) { var p = placeById[d.placeId]; return p ? { id: d.slug, placeId: p.id, lat: p.lat, lon: p.lon, label: d.name + " — toque para planejar" } : null; }).filter(Boolean);
    globe = PDGlobe.create({
      box: $("#globeBox"), glCanvas: $("#globeGL"), fxCanvas: $("#globeFX"), tip: $("#globeTip"), observeEl: $("#explorar"),
      texture: CFG.globeTexture, textureSmall: CFG.globeTextureSmall, markers: markers,
      map2d: $("#map2d"), map2dSvg: $("#map2dSvg"),
      onReady: function (ok) { $("#globeLoading").hidden = true; if (!ok) { $("#gToggle2d").hidden = true; } },
      onMode: function (is2D, forced) { var b = $("#gToggle2d"); b.setAttribute("aria-pressed", is2D); b.textContent = is2D ? "Ver globo 3D" : "Ver mapa 2D"; $("#gZoomIn").hidden = $("#gZoomOut").hidden = is2D; if (forced) { b.hidden = true; $("#globeNote").textContent += " Seu navegador não suporta WebGL: exibindo mapa 2D."; } },
      onMarkerClick: function (m) { pickDestination(m.placeId); }
    });
    $("#map2dList").innerHTML = C.destinations.map(function (d) { return '<li><button type="button" data-pid="' + esc(d.placeId) + '">' + esc(d.name) + "</button></li>"; }).join("");
    if (lastSearch) updateGlobe(lastSearch);
  }
  $("#map2dList").addEventListener("click", function (e) { var b = e.target.closest("[data-pid]"); if (b) pickDestination(b.dataset.pid); });
  function pickDestination(pid) {
    selectPlace($("#fDestino"), pid);
    var so = getSel($("#fOrigem"));
    if (so && so.placeId !== pid) { var a = endpoint(so), b = endpoint({ placeId: pid }); var r = globe.showRoute(a, b); routePanel(a, b, r.km, pid); }
    else { var p = placeById[pid]; globe.focus(p); routePanel(null, endpoint({ placeId: pid }), 0, pid); }
  }
  function updateGlobe(s) {
    if (!globe) return;
    if (s.origin && s.dest) { var a = endpoint(s.origin), b = endpoint(s.dest), r = globe.showRoute(a, b); routePanel(a, b, r.km, s.dest.placeId); }
    else if (s.dest) { var p = placeById[s.dest.placeId]; globe.focus(p); routePanel(null, endpoint(s.dest), 0, s.dest.placeId); }
  }
  function codeSpan(e) { return e.code ? '<span class="code">' + esc(e.code) + "</span>" : '<span class="code name">' + esc(e.short) + "</span>"; }
  function routePanel(a, b, dist, pid) {
    var d = destForPlace(pid), img = d && d.images && d.images[0], p = placeById[pid];
    var h = '<div class="rp-route">' +
      (a ? "<div>" + codeSpan(a) + "<small>" + esc(a.label) + "</small></div>" + ICON_PLANE : "<div><small>Destino</small></div><span></span>") +
      '<div class="to">' + codeSpan(b) + "<small>" + esc(b.label) + "</small></div></div>";
    if (img) h += '<div class="rp-photo">' + pic(img, "" + d.name) + '</div>';
    if (a) h += '<p class="rp-dist">Distância geográfica aproximada: <b>≈ ' + fmtKm(dist) + " km</b></p>" +
      '<p class="rp-small">Medida em linha reta sobre a superfície da Terra. A distância efetiva do voo depende da rota aérea, de conexões e de escalas. A rota no globo é ilustrativa.</p>';
    else if (p && p.access) h += '<p class="rp-small">' + esc(p.access) + "</p>";
    if (d) h += '<p class="rp-small" style="color:#d6e1ef">' + esc(d.summary) + "</p>";
    h += '<div class="rp-actions">' + (d ? '<a class="btn btn-gold" href="#destino-' + esc(d.slug) + '">Explorar destino</a>' : "") +
      (a ? '<a class="btn btn-ghost" href="#orcamento">Solicitar cotação</a>' : '<a class="btn btn-ghost" href="#planejar">Planejar viagem para cá</a>') + "</div>";
    $("#routePanel").innerHTML = h;
  }
  $("#gZoomIn").addEventListener("click", function () { globe && globe.zoomBy(.85); });
  $("#gZoomOut").addEventListener("click", function () { globe && globe.zoomBy(1.18); });
  $("#gReset").addEventListener("click", function () { if (!globe) return; globe.reset(); $("#routePanel").innerHTML = '<p class="rp-empty">Vista reiniciada. Use o planejador ou toque em um destino dourado no globo.</p>'; });
  $("#gToggle2d").addEventListener("click", function () { if (globe) globe.set2D(!globe.is2D()); });
  // carregamento tardio do WebGL: só quando o globo se aproxima da tela
  (function () {
    var t = $("#explorar");
    if (!("IntersectionObserver" in window)) return initGlobe();
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); initGlobe(); } }, { rootMargin: "600px" });
    io.observe(t);
  })();

  // ---------- resultados e cartão de embarque ----------
  function summaryRows(s) {
    var o = s.origin && placeById[s.origin.placeId], d = s.dest && placeById[s.dest.placeId], rows = [];
    rows.push(["Tipo", MODE[s.mode]]);
    if (o) rows.push(["Origem", selLabel(s.origin)]);
    rows.push(["Destino", d ? selLabel(s.dest) : "Quero sugestões da agência"]);
    if (s.mode === "voo" || s.mode === "combo") rows.push(["Viagem", s.trip === "ida" ? "Somente ida" : "Ida e volta"]);
    if (s.ida) rows.push(["Ida", fDate(s.ida)]);
    if (s.volta) rows.push(["Volta", fDate(s.volta)]);
    if (s.checkin) rows.push(["Check-in", fDate(s.checkin)]);
    if (s.checkout) rows.push(["Check-out", fDate(s.checkout)]);
    rows.push(["Viajantes", s.adultos + (s.adultos > 1 ? " adultos" : " adulto") + (s.criancas ? ", " + s.criancas + (s.criancas > 1 ? " crianças" : " criança") : "")]);
    if (s.quartos) rows.push(["Quartos", s.quartos]);
    if (s.classe) rows.push(["Classe", CLS[s.classe]]);
    if (s.hotel) rows.push(["Hospedagem", s.tipoHospedagem ? STC[s.tipoHospedagem] : "Sem preferência de tipo"]);
    if (s.tipoPacote) rows.push(["Pacote", PKT[s.tipoPacote]]);
    if (s.orcamento) rows.push(["Orçamento", s.orcamento]);
    return rows;
  }
  function renderResults(s) {
    var sec = $("#resultados"); sec.hidden = false;
    var rows = summaryRows(s), d = s.dest && destForPlace(s.dest.placeId), o = s.origin && placeById[s.origin.placeId];
    var dist = (o && s.dest) ? PDGlobe.distanceKm(o, placeById[s.dest.placeId]) : 0;
    $("#resSummary").innerHTML = "<h3>Resumo</h3><dl>" + rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
      (dist ? '<p class="note">Distância geográfica aproximada em linha reta: ≈ ' + fmtKm(dist) + " km (não é a distância do voo).</p>" : "") +
      '<p class="note">Não exibimos preços, horários nem disponibilidade: esses dados dependem de fornecedores e são confirmados na cotação.</p>' +
      '<a class="btn btn-navy" href="#orcamento">Solicitar cotação desta viagem</a>';
    renderPass(s, true);
    var m = "";
    if (d) m += '<div class="matches"><h3>Sobre o destino</h3>' + destCard(d) + "</div>";
    if (s.hotel) {
      var st = C.stays.filter(function (x) { return !s.tipoHospedagem || x.category === s.tipoHospedagem; }).slice(0, 3);
      m += '<div class="matches"><h3>Estilos de hospedagem para sua cotação</h3>' + (st.length ? '<div class="stays">' + st.map(stayCard).join("") + "</div>" : '<p class="empty">Ainda não há exemplos desse tipo cadastrados. Informe sua preferência no pedido de orçamento.</p>') + "</div>";
    }
    var pk = C.packages.filter(function (p) { return (d && p.destinations.indexOf(d.slug) > -1) || (s.tipoPacote && p.type === s.tipoPacote); }).slice(0, 3);
    if (pk.length) m += '<div class="matches"><h3>Modelos de pacote relacionados</h3><div class="pk-list">' + pk.map(packCard).join("") + "</div></div>";
    $("#resMatches").innerHTML = m;
  }
  function renderPass(s, animate) {
    var bp = $("#boardingPass"), name = $("#bpName").value.trim() || "Viajante";
    var a = s.origin ? endpoint(s.origin) : null, b = s.dest ? endpoint(s.dest) : null;
    var pax = s.adultos + s.criancas, isIata = function (c) { return /^[A-Z]{3}$/.test(c || ""); };
    function codeHtml(e, fallback) { if (!e) return '<span class="code name">' + fallback + "</span>"; return isIata(e.code) ? '<span class="code">' + esc(e.code) + '</span><span class="city">' + esc(e.short) + "</span>" : '<span class="code name">' + esc(e.short) + '</span><span class="city">Sem aeroporto na cidade</span>'; }
    bp.innerHTML = '<div class="bp-main"><div class="bp-top"><span class="brand-s"><img src="img/logo.webp" alt="" width="30" height="30">Próximo Destino</span><em>' + (a ? "Cartão de embarque ilustrativo" : "Prévia da viagem") + "</em></div>" +
      '<div class="bp-route"><div>' + codeHtml(a, s.mode === "hotel" ? "Hospedagem" : "—") + '</div><div class="bp-path">' + ICON_PLANE + '</div><div class="to">' + codeHtml(b, "A definir") + "</div></div>" +
      '<div class="bp-fields"><div><small>Passageiro</small><b>' + esc(name) + "</b></div>" +
      "<div><small>" + (s.ida ? "Ida" : "Check-in") + "</small><b>" + esc(fDate(s.ida || s.checkin)) + "</b></div>" +
      "<div><small>" + (s.volta ? "Volta" : s.checkout ? "Check-out" : "Volta") + "</small><b>" + esc(s.volta ? fDate(s.volta) : s.checkout ? fDate(s.checkout) : "Somente ida") + "</b></div>" +
      "<div><small>Classe</small><b>" + esc(CLS[s.classe] || "—") + "</b></div><div><small>Viajantes</small><b>" + pax + "</b></div><div><small>Voo</small><b>A definir</b></div></div></div>" +
      '<div class="bp-stub"><div><small>Embarque</small><b>A confirmar</b></div><div><small>Assento</small><b>A definir</b></div><div><small>Destino</small><b>' + esc(b ? b.short : "A definir") + "</b></div></div>" +
      '<p class="bp-flag">Prévia de planejamento — não é passagem aérea válida</p>';
    bp.setAttribute("aria-label", "Prévia de planejamento, não é passagem aérea válida. " + (a ? "De " + a.label + " para " : "") + (b ? b.label : ""));
    if (animate && !reduced) { bp.classList.remove("issue"); void bp.offsetWidth; bp.classList.add("issue"); }
  }
  $("#bpName").addEventListener("input", function () { if (lastSearch) renderPass(lastSearch, false); });

  // ---------- janela ----------
  // destinos do "voo" depois da janela (ordem e foto)
  var WIN_STOPS = [["rio-de-janeiro", "d-rio-de-janeiro"], ["paris", "d-paris"], ["dubai", "d-dubai"], ["lencois-maranhenses", "d-lencois-maranhenses"], ["fernando-de-noronha", "d-fernando-de-noronha"]];
  var winStops = WIN_STOPS.map(function (w) {
    var d = C.destinations.filter(function (x) { return x.slug === w[0]; })[0]; if (!d) return null;
    return { name: d.name, where: d.country === "Brasil" ? d.region + " · Brasil" : d.country, text: d.summary, slug: d.slug, placeId: d.placeId, img: w[1] };
  }).filter(Boolean);
  var win = window.PDWindow ? PDWindow.init({ band: $("#janela"), win: $("#win"), shade: $("#winShade"), full: $("#winFull"), fullImg: $("#winFullImg"), title: $("#winTitle"), fly: $("#fly"), stops: winStops }) : null;
  // ---------- rotas pontilhadas com aviões (fundo dos postais e da vitrine) ----------
  var PLANE_PATH = "M-14 0 L11 -2.4 Q16 0 11 2.4 Z M-2 -1.5 L-8 -13 L-4 -13 L6 -1.5 Z M-2 1.5 L-8 13 L-4 13 L6 1.5 Z M-12 -1.2 L-15 -6.5 L-12.5 -6.5 L-9 -1.2 Z M-12 1.2 L-15 6.5 L-12.5 6.5 L-9 1.2 Z";
  var routesSeq = 0;
  function routesBg(paths) {
    var id = "rt" + (++routesSeq);
    return '<div class="routes-bg" aria-hidden="true"><svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">' +
      paths.map(function (p, i) { return '<path id="' + id + i + '" class="rt" d="' + p[0] + '"/>'; }).join("") +
      paths.map(function (p) { return '<circle class="rt-stop" cx="' + p[1] + '" cy="' + p[2] + '" r="5"/>'; }).join("") +
      (reduced ? "" : paths.map(function (p, i) { return '<path class="rt-plane" d="' + PLANE_PATH + '"><animateMotion dur="' + p[3] + 's" begin="-' + p[4] + 's" repeatCount="indefinite" rotate="auto"><mpath href="#' + id + i + '"/></animateMotion></path>'; }).join("")) +
      "</svg></div>";
  }
  var ROUTES_POST = [["M-60 660 C 250 430, 520 720, 800 420 S 1120 120, 1280 170", 800, 420, 18, 0], ["M1260 610 C 980 720, 760 500, 540 560 S 160 330, -60 240", 540, 560, 22, 7], ["M110 -40 C 210 240, 470 120, 640 280 S 980 520, 1060 840", 640, 280, 20, 12]];
  var ROUTES_SHOW = [["M-60 700 C 250 470, 520 760, 800 460 S 1120 160, 1280 210", 800, 460, 20, 0], ["M1260 120 C 980 60, 760 300, 540 220 S 160 80, -60 300", 540, 220, 24, 9]];

  // Informações rápidas tiradas do próprio cadastro do destino (nada inventado)
  function zoneName(d) { var z = zoneOf(d); var f = ZONES.filter(function (x) { return x[0] === z; })[0]; return f ? f[1] : d.country; }
  function factsHtml(d) {
    if (!d) return "";
    var cats = (d.categories || []).slice(0, 2).map(function (c) { return CAT[c]; }).filter(Boolean).join(" e ");
    var top = (d.attractions || [])[0];
    return '<div class="facts">' + (cats ? "<div><small>Estilo</small><b>" + esc(cats) + "</b></div>" : "") + "<div><small>Região</small><b>" + esc(zoneName(d)) + "</b></div>" +
      (top ? '<div class="wide"><small>Não perca</small><b>' + esc(top) + "</b></div>" : "") + "</div>";
  }

  // Pilha de postais reutilizável: vai direto ao postal escolhido, sem passar pelos do meio
  function postStack(box, items, onShow) {
    var ROT = [-2, 5, -7, 9, -11], order = items.map(function (_, i) { return i; }), busy = false;
    box.innerHTML = items.map(function (st) {
      return '<div class="post-card">' + (st.img ? '<img src="img/' + esc(st.img) + '-sm.webp" srcset="img/' + esc(st.img) + '-sm.webp 760w, img/' + esc(st.img) + '-lg.webp 1600w" sizes="330px" alt="" loading="lazy" decoding="async">' : pic("", "")) + "<span>" + esc(st.name) + "</span></div>";
    }).join("");
    var cards = [].slice.call(box.children);
    function lay() {
      order.forEach(function (ci, pos) { var c = cards[ci]; c.style.zIndex = 10 - Math.min(pos, 9); c.style.transform = "translate(" + Math.min(pos, 4) * 14 + "px," + Math.min(pos, 4) * 6 + "px) rotate(" + ROT[pos % ROT.length] + "deg)"; c.style.opacity = pos > 3 ? 0 : 1; c.style.visibility = pos > 4 ? "hidden" : ""; });
      onShow(order[0]);
    }
    function goTo(i) {
      if (busy || order[0] === i || i < 0 || i >= items.length) return;
      var rotate = function () { while (order[0] !== i) order.push(order.shift()); lay(); };
      if (reduced) { rotate(); return; }
      busy = true;
      var top = cards[order[0]]; top.style.transform = "translate(420px,-40px) rotate(22deg)"; top.style.opacity = 0;
      onShow(-1);
      setTimeout(function () { rotate(); busy = false; }, 450);
    }
    function step(dir) { goTo(order[(dir > 0 ? 1 : order.length - 1) % order.length]); }
    box.addEventListener("click", function () { step(1); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    });
    lay();
    return { goTo: goTo, step: step, current: function () { return order[0]; } };
  }

  // ---------- postais da home: 5 destinos em destaque ----------
  (function postcards() {
    var box = $("#postStack"), txt = $("#postText"), extra = $("#postExtra"), band = $("#postais"); if (!box || !txt || !winStops.length) return;
    if (band) band.insertAdjacentHTML("afterbegin", routesBg(ROUTES_POST));
    var n = winStops.length;
    if (extra) {
      extra.innerHTML = '<div class="post-facts"></div><p class="post-pick-l">Os ' + n + ' destinos desta parada</p><div class="post-pick" role="group" aria-label="Escolher destino">' +
        winStops.map(function (st, i) { return '<button type="button" class="pick" data-i="' + i + '" aria-pressed="false">' + esc(st.name) + "</button>"; }).join("") +
        '</div><a class="post-all" href="#destinos">Ver todos os ' + C.destinations.length + ' destinos <span aria-hidden="true">→</span></a>';
    }
    var stack = postStack(box, winStops, function (i) {
      if (i < 0) { txt.classList.add("sw"); return; }
      var st = winStops[i];
      txt.innerHTML = '<p class="post-n">' + String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0") + "</p><p class=\"post-where\">" + esc(st.where) + "</p><h3>" + esc(st.name) + "</h3><p>" + esc(st.text) + "</p>" +
        '<div class="post-act"><a class="btn btn-navy" href="#planejar" data-plan-dest="' + esc(st.placeId) + '">Quero ir pra lá</a><a class="post-more" href="#destino-' + esc(st.slug) + '">Conhecer destino →</a></div>';
      txt.classList.remove("sw");
      if (extra) {
        $(".post-facts", extra).innerHTML = factsHtml(destBySlug(st.slug));
        $$(".pick", extra).forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.i === i); });
      }
    });
    if (extra) extra.addEventListener("click", function (e) { var b = e.target.closest(".pick"); if (b) stack.goTo(+b.dataset.i); });
  })();

  // ---------- vitrine da página Destinos: todos os destinos, um de cada vez ----------
  function destShowcase() {
    var all = C.destinations.map(function (d) {
      return { d: d, name: d.name, img: (d.images || [])[0] || "", where: d.country === "Brasil" ? d.region + " · Brasil" : (d.region && d.region !== d.country ? d.region + " · " : "") + d.country, zone: zoneOf(d) };
    });
    var zones = ZONES.filter(function (z) { return all.some(function (x) { return x.zone === z[0]; }); });
    return '<section class="dshow" id="dShow" aria-labelledby="dsTitle">' + routesBg(ROUTES_SHOW) + '<div class="wrap">' +
      '<p class="post-kick">Destino por destino</p><h2 id="dsTitle">Escolha sua próxima parada</h2><p class="lead">Todos os ' + all.length + ' destinos que a gente atende, um de cada vez. Use as setas ou escolha pelo nome.</p>' +
      '<div class="ds-zones" role="group" aria-label="Filtrar por região"><button type="button" class="ds-zone" data-z="" aria-pressed="true">Todas</button>' + zones.map(function (z) { return '<button type="button" class="ds-zone" data-z="' + z[0] + '" aria-pressed="false">' + esc(z[1]) + "</button>"; }).join("") + "</div>" +
      '<div class="ds-grid"><div class="ds-text" id="dsText" aria-live="polite"></div><div class="ds-stage"><div class="post-stack ds-stack" id="dsStack" role="button" tabindex="0" aria-label="Ver o próximo destino"></div>' +
      '<div class="ds-arrows"><button type="button" class="ds-arrow" data-d="-1" aria-label="Destino anterior">←</button><button type="button" class="ds-arrow" data-d="1" aria-label="Próximo destino">→</button></div></div></div>' +
      '<div class="ds-picks" id="dsPicks" role="group" aria-label="Escolher destino"></div></div></section>';
  }
  function initShowcase() {
    var sec = $("#dShow"); if (!sec) return;
    var all = C.destinations.map(function (d) {
      return { d: d, name: d.name, slug: d.slug, img: (d.images || [])[0] || "", where: d.country === "Brasil" ? d.region + " · Brasil" : (d.region && d.region !== d.country ? d.region + " · " : "") + d.country, zone: zoneOf(d) };
    });
    var txt = $("#dsText", sec), box = $("#dsStack", sec), picks = $("#dsPicks", sec), list = all, stack;
    function build() {
      picks.innerHTML = list.map(function (x, i) { return '<button type="button" class="ds-pick" data-i="' + i + '" aria-pressed="false">' + (x.img ? '<img src="img/' + esc(x.img) + '-sm.webp" alt="" loading="lazy" decoding="async">' : '<span class="ds-dot"></span>') + esc(x.name) + "</button>"; }).join("");
      stack = postStack(box, list, function (i) {
        if (i < 0) { txt.classList.add("sw"); return; }
        var x = list[i], d = x.d;
        txt.innerHTML = '<p class="ds-n">' + String(i + 1).padStart(2, "0") + " / " + String(list.length).padStart(2, "0") + '<span class="ds-bar"><i style="width:' + ((i + 1) / list.length * 100).toFixed(1) + '%"></i></span></p>' +
          '<p class="post-where">' + esc(x.where) + "</p><h3>" + esc(x.name) + "</h3><p>" + esc(d.summary) + "</p>" +
          '<div class="post-act"><a class="btn btn-navy" href="#planejar" data-plan-dest="' + esc(d.placeId) + '">Quero ir pra lá</a><a class="post-more" href="#destino-' + esc(d.slug) + '">Conhecer destino →</a></div>' + factsHtml(d);
        txt.classList.remove("sw");
        $$(".ds-pick", picks).forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.i === i); });
        var a = picks.querySelector('[aria-pressed="true"]');
        if (a) picks.scrollTo({ left: a.offsetLeft - picks.clientWidth / 2 + a.offsetWidth / 2, behavior: reduced ? "auto" : "smooth" });
      });
    }
    var fresh = box.cloneNode(false); box.parentNode.replaceChild(fresh, box); box = fresh; // sem ouvintes duplicados
    build();
    picks.addEventListener("click", function (e) { var b = e.target.closest(".ds-pick"); if (b) stack.goTo(+b.dataset.i); });
    $$(".ds-arrow", sec).forEach(function (b) { b.addEventListener("click", function () { stack.step(+b.dataset.d); }); });
    $(".ds-zones", sec).addEventListener("click", function (e) {
      var b = e.target.closest(".ds-zone"); if (!b) return;
      $$(".ds-zone", sec).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      list = b.dataset.z ? all.filter(function (x) { return x.zone === b.dataset.z; }) : all;
      var nb = box.cloneNode(false); box.parentNode.replaceChild(nb, box); box = nb;
      build();
    });
  }

  // ---------- clique nos cards da home: a foto cresce e abre a página ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest("#destGridHome .tile, #stayCarousel .stay"); if (!t || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = t.querySelector(".tile-cta") || t.querySelector(".stay-media"), img = t.querySelector("img"); if (!a) return;
    e.preventDefault();
    var href = a.getAttribute("href");
    if (!img || reduced) { location.hash = href; return; }
    var r = t.getBoundingClientRect(), z = document.createElement("img");
    z.className = "card-zoom"; z.src = img.currentSrc || img.src; z.alt = "";
    z.style.cssText = "top:" + r.top + "px;left:" + r.left + "px;width:" + r.width + "px;height:" + r.height + "px";
    document.body.appendChild(z);
    requestAnimationFrame(function () { requestAnimationFrame(function () { z.classList.add("full"); }); });
    setTimeout(function () { location.hash = href; setTimeout(function () { z.classList.add("out"); setTimeout(function () { z.remove(); }, 450); }, 250); }, 600);
  });

  // "Quero ir pra lá": leva ao planejador com o destino já escolhido
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-plan-dest]"); if (!a) return;
    var pid = a.dataset.planDest;
    setTimeout(function () { if (placeById[pid]) { if (mode === "hotel") applyMode("voo"); selectPlace($("#fDestino"), pid); toast("Destino escolhido. Agora informe a origem e as datas."); var o = $("#fOrigem"); if (o && !o.value) o.focus({ preventScroll: true }); } }, 60);
  });
  function updateWindow(s) { if (!win || !s.dest) return; var d = destForPlace(s.dest.placeId); win.setLandscape(d && d.windowImage ? d.windowImage : "nuvens-douradas"); }

  // ---------- páginas internas ----------
  var page = $("#page");
  function crumbs(items) { return '<nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a>' + items.map(function (i) { return " / " + (i[1] ? '<a href="#' + i[1] + '">' + esc(i[0]) + "</a>" : esc(i[0])); }).join("") + "</nav>"; }
  function heroPage(title, sub, img, cr) {
    return '<header class="page-hero' + (img ? "" : " plain") + '">' + (img ? pic(img, "", "100vw", { big: true, eager: true }) : "") + '<div class="wrap">' + crumbs(cr || [[title]]) + "<h1 tabindex=\"-1\">" + esc(title) + "</h1>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div></header>";
  }
  var PAGES = {
    destinos: function () {
      setTimeout(function () {
        var zoneSel = $("#pgZone"), grid = $("#pgGrid"), host = $("#pgFilters"), cat = "todos";
        var cats = ["todos"].concat(Object.keys(CAT));
        host.innerHTML = cats.map(function (c) { return '<button type="button" class="chip" aria-pressed="' + (c === "todos") + '" data-cat="' + c + '">' + (c === "todos" ? "Todos" : CAT[c]) + "</button>"; }).join("");
        function apply() {
          var z = zoneSel.value;
          var items = C.destinations.filter(function (d) { return (cat === "todos" || (d.categories || []).indexOf(cat) > -1) && (!z || zoneOf(d) === z || (z === "brasil" && d.scope === "nacional") || (z === "mundo" && d.scope === "internacional")); });
          if (!items.length) { grid.innerHTML = '<p class="empty">Nenhum destino com esses filtros por enquanto. <a href="#orcamento">Peça uma sugestão</a>.</p>'; return; }
          var groups = ZONES.concat([["outros", "Outros destinos"]]).map(function (zz) { return [zz[1], items.filter(function (d) { return zoneOf(d) === zz[0]; })]; }).filter(function (g) { return g[1].length; });
          grid.innerHTML = groups.map(function (g) {
            return '<section class="zone"><h2 class="zone-h">' + esc(g[0]) + ' <small>' + g[1].length + (g[1].length > 1 ? " destinos" : " destino") + '</small></h2><div class="mosaic">' + destTiles(g[1]) + "</div></section>";
          }).join("");
        }
        host.addEventListener("click", function (e) { var b = e.target.closest("[data-cat]"); if (!b) return; $$("[data-cat]", host).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); cat = b.dataset.cat; apply(); });
        zoneSel.addEventListener("change", apply);
        apply();
        initShowcase();
      });
      var opts = '<option value="">Todas as regiões</option><option value="brasil">Todo o Brasil</option><option value="mundo">Todo o exterior</option>' + ZONES.map(function (z) { return '<option value="' + z[0] + '">' + esc(z[1]) + "</option>"; }).join("");
      return { title: "Destinos", html: heroPage("Destinos", "Os lugares que os brasileiros mais procuram, no Brasil e no mundo.", "praia-panorama", [["Destinos"]]) + destShowcase() +
        '<section class="page-body light"><div class="wrap"><div class="row" style="align-items:center"><div class="field" style="flex:0 1 300px"><label for="pgZone">Região</label><select id="pgZone">' + opts + '</select></div></div><div class="filters" id="pgFilters" role="group" aria-label="Filtrar por categoria"></div><div id="pgGrid" aria-live="polite"></div><p class="img-note">' + esc(DATA.imageNote) + " Destinos sem foto mostram um espaço reservado até a agência incluir imagens reais.</p></div></section>" };
    },
    hospedagens: function () {
      setTimeout(function () {
        var f = $("#stFilters");
        function apply() {
          var loc = $("#stLoc").value, cat = $("#stCat").value, am = $$('input[name="am"]:checked', f).map(function (x) { return x.value; });
          var list = C.stays.filter(function (s) { return (!loc || s.setting === loc) && (!cat || s.category === cat) && am.every(function (a) { return (s.amenities || []).indexOf(a) > -1; }); });
          $("#stGrid").innerHTML = list.length ? list.map(stayCard).join("") : '<p class="empty">Nenhuma hospedagem com esses filtros. <button type="button" class="chip" id="stClear">Limpar filtros</button></p>';
          var c = $("#stClear"); if (c) c.addEventListener("click", function () { f.reset(); apply(); });
          $("#stCount").textContent = list.length + (list.length === 1 ? " opção" : " opções");
        }
        f.addEventListener("change", apply); f.addEventListener("submit", function (e) { e.preventDefault(); }); apply();
      });
      var ams = []; C.stays.forEach(function (s) { (s.amenities || []).forEach(function (a) { if (ams.indexOf(a) < 0) ams.push(a); }); });
      return { title: "Hospedagens", html: heroPage("Hospedagens", "Hotéis, resorts, pousadas, apartamentos, chalés e bangalôs.", "resort-02", [["Hospedagens"]]) +
        '<section class="page-body light"><div class="wrap"><div class="info">Os cards abaixo são exemplos ilustrativos de estilos de hospedagem, não estabelecimentos reais. Hospedagens reais e preços são apresentados na cotação.</div>' +
        '<form id="stFilters" class="card" style="margin-bottom:24px"><div class="row"><div class="field"><label for="stLoc">Localização</label><select id="stLoc"><option value="">Todas</option>' + Object.keys(SET).map(function (k) { return '<option value="' + k + '">' + SET[k] + "</option>"; }).join("") + '</select></div><div class="field"><label for="stCat">Categoria</label><select id="stCat"><option value="">Todas</option>' + Object.keys(STC).map(function (k) { return '<option value="' + k + '">' + STC[k] + "</option>"; }).join("") + '</select></div></div><fieldset><legend class="field"><span>Comodidades</span></legend>' + ams.map(function (a, i) { return '<label class="pill"><input type="checkbox" name="am" value="' + esc(a) + '"> ' + esc(a) + "</label>"; }).join("") + '</fieldset><p class="note" style="margin:0">Filtro por preço disponível quando houver tarifas reais cadastradas. <span id="stCount" aria-live="polite"></span></p></form>' +
        '<div class="stays" id="stGrid"></div></div></section>' };
    },
    pacotes: function () {
      setTimeout(function () {
        var host = $("#pkFilters");
        host.innerHTML = '<button type="button" class="chip" aria-pressed="true" data-t="">Todos</button>' + Object.keys(PKT).map(function (k) { return '<button type="button" class="chip" aria-pressed="false" data-t="' + k + '">' + PKT[k] + "</button>"; }).join("");
        function apply(t) { var l = C.packages.filter(function (p) { return !t || p.type === t; }); $("#pkGrid").innerHTML = l.length ? l.map(packCard).join("") : '<p class="empty">Ainda não há pacotes deste tipo. <a href="#orcamento">Peça um roteiro personalizado</a>.</p>'; }
        host.addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (!b) return; $$("[data-t]", host).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); apply(b.dataset.t); });
        apply("");
      });
      return { title: "Pacotes", html: heroPage("Pacotes", "Nacionais, internacionais, família, lua de mel, aventura, luxo e férias.", "bangalo-01", [["Pacotes"]]) +
        '<section class="page-body light"><div class="wrap"><div class="info">Os pacotes abaixo são modelos para inspirar. Itens incluídos (passagem, hospedagem, passeios, traslado) aparecem marcados apenas quando confirmados; nos demais casos, são definidos na cotação.</div><div class="filters" id="pkFilters" role="group" aria-label="Filtrar pacotes"></div><div class="pk-list" id="pkGrid"></div></div></section>' };
    },
    sobre: function () {
      return { title: "Sobre nós", html: heroPage("Sobre nós", "Você escolhe o destino. Nós ajudamos a planejar o caminho.", "decolagem", [["Sobre nós"]]) +
        '<section class="page-body light"><div class="wrap detail"><div class="prose"><h2>A Próximo Destino Viagens</h2><p>Somos uma agência de viagens que organiza roteiros a partir do que você imagina: o destino, as datas, o estilo de hospedagem e o orçamento. Você conta o que deseja e recebe uma proposta para decidir com calma.</p>' +
        '<h2>Como funciona</h2><ol class="list"><li><b>Conte sua ideia</b> pelo planejador ou pelo formulário de orçamento.</li><li><b>Receba a cotação</b> com opções de passagens, hospedagens ou pacotes.</li><li><b>Ajuste e decida</b> com a ajuda da equipe.</li><li><b>Embarque</b> com tudo organizado.</li></ol>' +
        '<h2>O que fazemos</h2><ul class="list">' + C.services.map(function (s) { return "<li><b>" + esc(s.title) + ".</b> " + esc(s.text) + "</li>"; }).join("") + "</ul></div>" +
        '<aside class="side card"><h3>Pronto para começar?</h3><p class="note">Sem compromisso: a cotação não gera cobrança.</p><a class="btn btn-gold" href="#planejar">Planejar minha viagem</a><a class="btn btn-line" href="#orcamento">Solicitar orçamento</a></aside></div></section>' };
    },
    contato: function () {
      var ci = contactItems();
      return { title: "Contato", html: heroPage("Contato", "Fale com a equipe da Próximo Destino Viagens.", null, [["Contato"]]) +
        '<section class="page-body light"><div class="wrap detail"><div>' + (ci.length ? '<ul class="contact-list">' + ci.map(function (i) { return "<li><b>" + esc(i.k) + "</b>" + (i.href ? '<a href="' + esc(i.href) + '" rel="noopener" target="_blank">' + esc(i.v) + "</a>" : esc(i.v)) + "</li>"; }).join("") + "</ul>" :
          '<div class="info">Os canais de atendimento (WhatsApp, e-mail, telefone e redes sociais) estão em configuração e serão exibidos aqui assim que forem confirmados pela agência.</div><p>Enquanto isso, envie sua solicitação pelo formulário de orçamento.</p>') +
        '</div><aside class="side card"><h3>Prefere escrever?</h3><p class="note">Descreva sua viagem e a equipe responde pelo canal que você indicar.</p><a class="btn btn-gold" href="#orcamento">Solicitar orçamento</a></aside></div></section>' };
    },
    orcamento: function () { setTimeout(setupQuote); return { title: "Solicitar orçamento", html: heroPage("Solicitar orçamento", "Conte os detalhes da viagem. Sem compromisso e sem cobrança.", null, [["Orçamento"]]) + quoteHtml() }; },
    privacidade: function () { return { title: "Política de privacidade", html: heroPage("Política de privacidade", "", null, [["Privacidade"]]) + legal("privacidade") }; },
    termos: function () { return { title: "Termos de uso", html: heroPage("Termos de uso", "", null, [["Termos"]]) + legal("termos") }; }
  };
  function legal(kind) {
    var warn = CFG.legalReviewed ? "" : '<div class="warn">Modelo em elaboração, ainda não revisado juridicamente. Antes da publicação, este texto precisa ser adaptado à operação real da agência (razão social, CNPJ, encarregado de dados, fornecedores e prazos de retenção) e revisado por profissional habilitado.</div>';
    var body = kind === "privacidade" ?
      "<h2>1. Quais dados coletamos</h2><p>Coletamos apenas os dados necessários para responder à sua solicitação de orçamento: nome, e-mail e/ou WhatsApp, e as informações da viagem que você informar (origem, destino, datas, número de viajantes e preferências).</p>" +
      "<h2>2. Para que usamos</h2><p>Para elaborar e enviar a cotação solicitada e entrar em contato sobre ela. A base legal é o seu consentimento e os procedimentos preliminares a um contrato solicitados por você (LGPD, art. 7º, I e V).</p>" +
      "<h2>3. Compartilhamento</h2><p>Os dados só são compartilhados com fornecedores (companhias aéreas, hospedagens, operadoras) quando necessário para cotar ou contratar os serviços que você pedir. A lista de operadores e fornecedores deve ser detalhada aqui pela agência.</p>" +
      "<h2>4. Retenção</h2><p>Os dados são mantidos pelo período necessário ao atendimento e às obrigações legais. O prazo exato deve ser definido pela agência.</p>" +
      "<h2>5. Seus direitos</h2><p>Você pode pedir confirmação, acesso, correção, anonimização, portabilidade, eliminação e revogação do consentimento, conforme o art. 18 da LGPD, pelo canal de contato do encarregado, a ser informado aqui.</p>" +
      "<h2>6. Segurança</h2><p>Adotamos medidas técnicas para proteger as informações, como conexão criptografada (HTTPS) e acesso restrito ao painel administrativo.</p>" +
      "<h2>7. Cookies</h2><p>Este site usa apenas armazenamento local do navegador para lembrar preferências da sessão (como o último planejamento). Ferramentas de análise, se adotadas, devem ser descritas aqui.</p>"
      : "<h2>1. Sobre o site</h2><p>Este site apresenta destinos, estilos de hospedagem e modelos de pacotes para fins de planejamento e solicitação de cotação.</p>" +
      "<h2>2. Informações e imagens</h2><p>Preços, horários, voos e disponibilidade não são exibidos em tempo real e só são válidos quando confirmados na cotação. As imagens do site são ilustrativas e podem não corresponder à aparência real dos locais ou estabelecimentos.</p>" +
      "<h2>3. Cartão de embarque</h2><p>O cartão exibido no planejador é uma prévia ilustrativa e não é passagem aérea, bilhete ou documento de viagem.</p>" +
      "<h2>4. Contratação</h2><p>Nenhuma compra, reserva ou emissão é feita pelo site. As condições de contratação, pagamento, alteração e cancelamento são informadas na proposta e seguem as regras de cada fornecedor.</p>" +
      "<h2>5. Responsabilidades</h2><p>Esta seção deve ser redigida pela agência com apoio jurídico, conforme o Código de Defesa do Consumidor e a regulamentação do turismo.</p>";
    return '<section class="page-body light"><div class="wrap prose">' + warn + body + "</div></section>";
  }
  function detailDestino(slug) {
    var d = destBySlug(slug); if (!d) return null;
    var p = placeById[d.placeId], imgs = d.images || [];
    var rel = C.packages.filter(function (k) { return k.destinations.indexOf(d.slug) > -1; });
    return { title: d.name, desc: d.summary, html: heroPage(d.name, d.summary, imgs[0], [["Destinos", "destinos"], [d.name]]) +
      '<section class="page-body light"><div class="wrap detail"><div class="prose"><p class="loc note">' + esc(d.region + " · " + d.country) + " · " + (d.categories || []).map(function (c) { return CAT[c]; }).join(", ") + "</p><p class=\"lead-ink\">" + esc(d.description) + "</p>" +
      "<h2>Atrações</h2><ul class=\"list cols\">" + d.attractions.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" +
      "<h2>Informações úteis</h2><ul class=\"list\">" + (d.tips || []).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + (p && p.airports.length ? "<li>Aeroporto de referência: " + p.airports.map(function (a) { return esc(a.name) + " (" + a.iata + ")"; }).join(", ") + "</li>" : p && p.access ? "<li>" + esc(p.access) + "</li>" : "") + "</ul>" +
      (imgs.length ? '<div class="gallery">' + imgs.map(function (i) { return "<figure>" + pic(i, "" + d.name, "(max-width:700px) 92vw, 380px") + "</figure>"; }).join("") + '</div><p class="img-note">' + esc(DATA.imageNote) + "</p>" : '<div class="gallery"><figure>' + pic("", "") + "</figure></div>") +
      (rel.length ? '<h2>Modelos de pacote</h2><div class="pk-list">' + rel.map(packCard).join("") + "</div>" : "") + "</div>" +
      '<aside class="side card"><h3>Viajar para ' + esc(d.name) + '</h3><p class="note">Receba uma cotação com passagens, hospedagem e passeios.</p><a class="btn btn-gold" href="#orcamento" data-prefill-dest="' + esc(d.placeId) + '">Solicitar orçamento</a><button type="button" class="btn btn-line" data-globe-dest="' + esc(d.placeId) + '">Ver no globo</button></aside></div></section>' };
  }
  function detailStay(slug) {
    var s = C.stays.filter(function (x) { return x.slug === slug; })[0]; if (!s) return null;
    return { title: s.name, desc: s.description, html: heroPage(s.name, s.description, s.image, [["Hospedagens", "hospedagens"], [s.name]]) +
      '<section class="page-body light"><div class="wrap detail"><div class="prose"><div class="info">Exemplo ilustrativo de estilo de hospedagem, não um estabelecimento real. A cotação apresenta opções reais compatíveis com este estilo.</div><p><b>Categoria:</b> ' + esc(STC[s.category] || s.category) + " · <b>Ambiente:</b> " + esc(SET[s.setting] || s.setting) + "</p><h2>Comodidades típicas</h2><ul class=\"amen\">" + (s.amenities || []).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul></div>" +
      '<aside class="side card"><h3>Quero algo assim</h3><p class="note">Informe destino e datas para receber opções.</p><a class="btn btn-gold" href="#orcamento" data-prefill-stay="' + esc(s.category) + '">Solicitar orçamento</a></aside></div></section>' };
  }
  function detailPack(slug) {
    var p = C.packages.filter(function (x) { return x.slug === slug; })[0]; if (!p) return null;
    var ds = p.destinations.map(destBySlug).filter(Boolean);
    return { title: p.name, desc: p.description, html: heroPage(p.name, p.description, p.image, [["Pacotes", "pacotes"], [p.name]]) +
      '<section class="page-body light"><div class="wrap detail"><div class="prose"><p><b>Tipo:</b> ' + esc(PKT[p.type] || p.type) + "</p><h2>Itens</h2>" + inclList(p.included) +
      (ds.length ? '<h2>Destinos do roteiro</h2><div class="mosaic">' + destTiles(ds) + "</div>" : "") + "</div>" +
      '<aside class="side card"><h3>Montar este pacote</h3><p class="note">Ajustamos datas, hospedagem e passeios ao seu perfil.</p><a class="btn btn-gold" href="#orcamento" data-prefill-pack="' + esc(p.slug) + '">Solicitar orçamento personalizado</a></aside></div></section>' };
  }

  // ---------- orçamento ----------
  var prefill = {};
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-prefill-dest],[data-prefill-stay],[data-prefill-pack]");
    if (a) prefill = { dest: a.dataset.prefillDest, stay: a.dataset.prefillStay, pack: a.dataset.prefillPack };
    var g = e.target.closest("[data-globe-dest]");
    if (g) { location.hash = "explorar"; setTimeout(function () { initGlobe(); globe && pickDestination(g.dataset.globeDest); }, 400); }
  });
  function quoteHtml() {
    var s = lastSearch, d = s && s.dest ? placeById[s.dest.placeId] : null, o = s && s.origin ? placeById[s.origin.placeId] : null;
    if (prefill.dest && placeById[prefill.dest]) d = placeById[prefill.dest];
    var pk = prefill.pack && C.packages.filter(function (x) { return x.slug === prefill.pack; })[0];
    var svc = s ? s.mode : pk ? "pacote" : prefill.stay ? "hotel" : "";
    function opt(v, l) { return '<option value="' + v + '"' + (svc === v ? " selected" : "") + ">" + l + "</option>"; }
    var msg = pk ? "Tenho interesse no pacote: " + pk.name + "." : prefill.stay ? "Prefiro hospedagem do tipo: " + (STC[prefill.stay] || prefill.stay) + "." : "";
    return '<section class="page-body light"><div class="wrap detail"><form id="qForm" class="card" novalidate>' +
      '<div class="err-summary" id="qErrors" tabindex="-1" hidden></div><div id="qResult" aria-live="polite"></div>' +
      (s ? '<div class="info"><b>Planejamento anexado:</b> ' + esc(summaryRows(s).map(function (r) { return r[0] + ": " + r[1]; }).join(" · ")) + "</div>" : "") +
      '<div class="form-grid">' +
      '<div class="field full"><label for="qNome">Nome *</label><input id="qNome" name="nome" autocomplete="name" required maxlength="120"><p class="f-err" id="eqNome"></p></div>' +
      '<div class="field"><label for="qEmail">E-mail</label><input id="qEmail" name="email" type="email" autocomplete="email" maxlength="160"><p class="f-err" id="eqEmail"></p></div>' +
      '<div class="field"><label for="qWhats">WhatsApp</label><input id="qWhats" name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" placeholder="(DDD) número" maxlength="25"><p class="f-err" id="eqWhats"></p></div>' +
      '<p class="note full" style="margin-top:-8px">Informe pelo menos um contato: e-mail ou WhatsApp.</p>' +
      '<div class="field"><label for="qServico">O que você precisa? *</label><select id="qServico" name="servico" required><option value="">Selecione</option>' + opt("voo", "Passagens aéreas") + opt("hotel", "Hospedagem") + opt("combo", "Passagem + hospedagem") + opt("pacote", "Pacote") + opt("outro", "Outro / não sei ainda") + '</select><p class="f-err" id="eqServico"></p></div>' +
      '<div class="field"><label for="qOrc">Orçamento <span class="opt">(opcional)</span></label><input id="qOrc" name="orcamento" maxlength="80" value="' + esc(s && s.orcamento || "") + '"></div>' +
      '<div class="field"><label for="qOrigem">Origem</label><input id="qOrigem" name="origem" maxlength="120" value="' + esc(o ? selLabel(s.origin) : "") + '"></div>' +
      '<div class="field"><label for="qDestino">Destino</label><input id="qDestino" name="destino" maxlength="120" value="' + esc(d ? (s && s.dest && s.dest.placeId === d.id ? selLabel(s.dest) : d.city + (d.region ? ", " + d.region : "")) : pk ? pk.name : "") + '"></div>' +
      '<div class="field"><label for="qIda">Ida / check-in</label><input id="qIda" name="ida" type="date" min="' + today() + '" value="' + esc(s && (s.ida || s.checkin) || "") + '"><p class="f-err" id="eqIda"></p></div>' +
      '<div class="field"><label for="qVolta">Volta / check-out</label><input id="qVolta" name="volta" type="date" min="' + today() + '" value="' + esc(s && (s.volta || s.checkout) || "") + '"><p class="f-err" id="eqVolta"></p></div>' +
      '<div class="field"><label for="qAd">Adultos</label><input id="qAd" name="adultos" type="number" min="1" max="50" value="' + (s ? s.adultos : 2) + '"></div>' +
      '<div class="field"><label for="qCr">Crianças</label><input id="qCr" name="criancas" type="number" min="0" max="50" value="' + (s ? s.criancas : 0) + '"></div>' +
      '<div class="field full"><label for="qMsg">Conte mais sobre a viagem <span class="opt">(opcional)</span></label><textarea id="qMsg" name="mensagem" maxlength="2000">' + esc(msg) + "</textarea></div>" +
      '<div class="hp" aria-hidden="true"><label for="qSite">Não preencha</label><input id="qSite" name="website" tabindex="-1" autocomplete="off"></div>' +
      '<label class="check full"><input type="checkbox" id="qConsent" name="consentimento" required> <span>Concordo com o uso dos meus dados para contato sobre esta cotação, conforme a <a href="#privacidade">Política de privacidade</a>. *</span></label><p class="f-err full" id="eqConsent"></p>' +
      '</div><div class="planner-foot"><p class="note">Nenhum pagamento é solicitado pelo site. Você recebe a proposta antes de decidir.</p><button class="btn btn-gold btn-lg" id="qSubmit" type="submit"><span>Enviar solicitação</span></button></div></form>' +
      '<aside class="side card"><h3>Como respondemos</h3><p class="note">A equipe analisa o pedido e retorna pelo e-mail ou WhatsApp informado com as opções encontradas.</p>' + (waLink() ? '<a class="btn btn-line" id="qWa" target="_blank" rel="noopener" href="' + esc(waLink("Olá! Quero uma cotação de viagem.")) + '">Prefiro falar pelo WhatsApp</a>' : "") + '<button type="button" class="btn btn-line" id="qCopy">Copiar resumo do pedido</button></aside></div></section>';
  }
  function setupQuote() {
    var f = $("#qForm"); if (!f) return;
    prefill = {};
    function summary() {
      var v = function (n) { return (f.elements[n] && f.elements[n].value || "").trim(); };
      return ["Solicitação de orçamento — Próximo Destino Viagens", "Nome: " + v("nome"), "Serviço: " + (MODE[v("servico")] || v("servico") || "—"), "Origem: " + (v("origem") || "—"), "Destino: " + (v("destino") || "—"), "Ida/check-in: " + (v("ida") ? fDate(v("ida")) : "—"), "Volta/check-out: " + (v("volta") ? fDate(v("volta")) : "—"), "Viajantes: " + v("adultos") + " adulto(s), " + v("criancas") + " criança(s)", "Orçamento: " + (v("orcamento") || "—"), "Mensagem: " + (v("mensagem") || "—")].join("\n");
    }
    $("#qCopy").addEventListener("click", function () {
      var t = summary();
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Resumo copiado."); }, function () { toast("Não foi possível copiar automaticamente. Selecione e copie o texto do formulário."); });
    });
    var wa = $("#qWa"); if (wa) wa.addEventListener("click", function () { wa.href = waLink(summary()); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      $$(".f-err", f).forEach(function (x) { x.textContent = ""; }); $$("[aria-invalid]", f).forEach(function (x) { x.removeAttribute("aria-invalid"); });
      var errs = [];
      function bad(id, eid, msg) { var i = $("#" + id); i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", eid); $("#" + eid).textContent = msg; errs.push(msg); }
      var nome = $("#qNome").value.trim(), email = $("#qEmail").value.trim(), wh = $("#qWhats").value.replace(/\D/g, "");
      if (nome.length < 2) bad("qNome", "eqNome", "Informe seu nome.");
      if (!email && !wh) { bad("qEmail", "eqEmail", "Informe um e-mail ou WhatsApp para contato."); bad("qWhats", "eqWhats", "Informe um e-mail ou WhatsApp para contato."); }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) bad("qEmail", "eqEmail", "E-mail inválido.");
      if (wh && (wh.length < 10 || wh.length > 13)) bad("qWhats", "eqWhats", "Informe DDD e número (10 a 13 dígitos).");
      if (!$("#qServico").value) bad("qServico", "eqServico", "Selecione o tipo de serviço.");
      var ida = $("#qIda").value, vol = $("#qVolta").value;
      if (ida && ida < today()) bad("qIda", "eqIda", "A data não pode estar no passado.");
      if (ida && vol && vol < ida) bad("qVolta", "eqVolta", "A volta deve ser depois da ida.");
      if (!$("#qConsent").checked) bad("qConsent", "eqConsent", "É necessário concordar para enviarmos a cotação.");
      var box = $("#qErrors");
      if (errs.length) { box.innerHTML = "Revise os campos destacados:<ul>" + errs.filter(function (m, i) { return errs.indexOf(m) === i; }).map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>"; box.hidden = false; box.focus(); return; }
      box.hidden = true;
      var payload = {}; ["nome", "email", "whatsapp", "servico", "orcamento", "origem", "destino", "ida", "volta", "adultos", "criancas", "mensagem", "website"].forEach(function (n) { payload[n] = f.elements[n].value.trim(); });
      payload.consentimento = true; payload.planejamento = lastSearch || null;
      var btn = $("#qSubmit"), res = $("#qResult");
      if (!CFG.quoteEndpoint) { res.innerHTML = '<div class="warn">O envio on-line ainda não está configurado. Use “Copiar resumo do pedido”' + (waLink() ? " ou o WhatsApp" : "") + " para enviar sua solicitação.</div>"; res.scrollIntoView({ block: "center" }); return; }
      btn.setAttribute("aria-busy", "true"); btn.disabled = true;
      var ctrl = "AbortController" in window ? new AbortController() : null, to = setTimeout(function () { ctrl && ctrl.abort(); }, 15000);
      fetch(CFG.quoteEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: ctrl && ctrl.signal })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (r) {
          if (r.ok && r.j && r.j.ok) {
            f.querySelector(".form-grid").hidden = true; f.querySelector(".planner-foot").hidden = true;
            res.innerHTML = '<div class="ok-box" tabindex="-1"><h3>Solicitação enviada</h3><p>Recebemos seu pedido. Protocolo: <b>' + esc(r.j.protocolo) + "</b>.</p><p>A equipe vai responder pelo " + (email && wh ? "e-mail ou WhatsApp" : email ? "e-mail" : "WhatsApp") + ' informado.</p><a class="btn btn-navy" href="#inicio">Voltar ao início</a></div>';
            $(".ok-box", res).focus();
          } else {
            var m = r.status === 429 ? "Muitas solicitações em sequência. Aguarde alguns minutos e tente de novo." : (r.j && r.j.erro) || "O serviço de envio não respondeu como esperado (código " + r.status + ").";
            throw new Error(m);
          }
        })
        .catch(function (err) {
          var m = err && err.name === "AbortError" ? "O envio demorou demais." : (err && err.message && !/fetch|network|Failed/i.test(err.message) ? err.message : "Não foi possível conectar ao serviço de envio.");
          res.innerHTML = '<div class="warn" tabindex="-1">' + esc(m) + " Seu pedido não foi enviado. Tente novamente, use “Copiar resumo do pedido”" + (waLink() ? " ou fale pelo WhatsApp" : "") + ".</div>";
          $(".warn", res).focus();
        })
        .then(function () { clearTimeout(to); btn.removeAttribute("aria-busy"); btn.disabled = false; });
    });
  }

  // ---------- roteador ----------
  var current = { view: "home", hash: "" };
  var HOME_ANCHORS = { inicio: "hero", planejar: "planejar", passagens: "planejar", explorar: "explorar", resultados: "resultados", janela: "postais", postais: "postais" };
  var baseTitle = "Próximo Destino Viagens", baseDesc = $('meta[name="description"]').content;
  function setMeta(title, desc) { document.title = title ? title + " | " + baseTitle : baseTitle + " — O mundo é grande. Seu próximo destino começa aqui."; $('meta[name="description"]').content = desc || baseDesc; }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1)) || "inicio";
    if (h === "conteudo") { $("#conteudo").focus(); return; }
    var wasHome = current.view === "home";
    $$("[data-nav]").forEach(function (a) { var on = a.dataset.nav === h || (h.indexOf("destino-") === 0 && a.dataset.nav === "destinos") || (h.indexOf("hospedagem-") === 0 && a.dataset.nav === "hospedagens") || (h.indexOf("pacote-") === 0 && a.dataset.nav === "pacotes"); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (HOME_ANCHORS[h] || (document.getElementById(h) && $("#home").contains(document.getElementById(h)))) {
      current.view = "home"; page.hidden = true; page.innerHTML = ""; $("#home").hidden = false; setMeta(h === "inicio" ? "" : null);
      if (h === "passagens") applyMode("voo");
      if (h === "resultados" && $("#resultados").hidden) h = "planejar";
      var target = document.getElementById(HOME_ANCHORS[h] || h);
      var go = function () { if (h === "inicio") window.scrollTo(0, 0); else target.scrollIntoView({ behavior: wasHome && !reduced ? "smooth" : "auto" }); win && win.refresh(); };
      wasHome ? go() : requestAnimationFrame(go);
      if (h === "passagens") setTimeout(function () { $("#fOrigem").focus({ preventScroll: true }); }, 500);
      hdrState(); return;
    }
    var r = PAGES[h] ? PAGES[h]() : h.indexOf("destino-") === 0 ? detailDestino(h.slice(8)) : h.indexOf("hospedagem-") === 0 ? detailStay(h.slice(11)) : h.indexOf("pacote-") === 0 ? detailPack(h.slice(7)) : null;
    if (!r) r = { title: "Página não encontrada", html: '<section class="nf"><div class="wrap nf-grid"><div class="nf-art" aria-hidden="true"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="170" fill="#fff"/><path d="M70 290 C 120 200, 170 330, 220 240 S 300 150, 330 120" fill="none" stroke="#d9a845" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/><circle cx="70" cy="290" r="9" fill="#052343"/><circle cx="300" cy="250" r="34" fill="#f4ecdf"/><text x="300" y="264" text-anchor="middle" font-size="40" font-weight="800" fill="#b4612f">?</text><g transform="translate(318 104)"><g class="nf-plane"><path d="M-34 4 L30 -6 Q40 -7 40 0 Q40 7 30 6 L-34 -4 Z" fill="#052343"/><path d="M2 0 L-14 -30 L-4 -30 L18 0 L-4 30 L-14 30 Z" fill="#052343"/><path d="M-28 0 L-38 -14 L-32 -14 L-20 0 L-32 14 L-38 14 Z" fill="#052343"/></g></g><g fill="#f4ecdf"><ellipse cx="110" cy="130" rx="40" ry="14"/><ellipse cx="135" cy="120" rx="26" ry="16"/><ellipse cx="250" cy="330" rx="36" ry="12"/></g></svg></div>' +
      '<div><p class="nf-code">Erro 404</p><h1 tabindex="-1">Esse destino saiu da rota</h1><p class="nf-lead">A página que você procura não existe ou mudou de endereço. Mas não se preocupe: ainda há muitos lugares esperando por você.</p>' +
      '<div class="nf-act"><a class="btn btn-navy" href="#inicio">Voltar ao início</a><a class="btn btn-line" href="#planejar">Planejar minha viagem</a></div>' +
      '<nav aria-label="Sugestões"><p class="nf-sug">Ou vá direto para:</p><ul class="nf-chips"><li><a href="#destinos">Todos os destinos</a></li><li><a href="#pacotes">Pacotes</a></li><li><a href="#hospedagens">Hospedagens</a></li><li><a href="#contato">Contato</a></li></ul></nav></div></div></section>' };
    current.view = "page"; $("#home").hidden = true; page.hidden = false; page.innerHTML = r.html;
    setMeta(r.title, r.desc); window.scrollTo(0, 0); hdrState();
    var h1 = $("h1", page); if (h1) h1.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);
  document.addEventListener("click", function (e) { var a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute("href") === location.hash && a.getAttribute("href").length > 1) { e.preventDefault(); route(); } });

  // ---------- conteúdo do servidor (quando existir) ----------
  function loadRemote() {
    if (!CFG.contentEndpoint || !/^https?:/.test(location.protocol)) return Promise.resolve();
    var ctrl = "AbortController" in window ? new AbortController() : null; setTimeout(function () { ctrl && ctrl.abort(); }, 2500);
    return fetch(CFG.contentEndpoint, { signal: ctrl && ctrl.signal, headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        ["destinations", "stays", "packages", "services", "testimonials", "promotions", "places"].forEach(function (k) { if (Array.isArray(j[k])) C[k] = j[k]; });
        if (j.contact) CFG.contact = Object.assign({}, CFG.contact, j.contact);
        if (typeof j.legalReviewed === "boolean") CFG.legalReviewed = j.legalReviewed;
        indexPlaces();
      }).catch(function () { /* sem servidor: usa conteúdo estático */ });
  }

  // ---------- boot ----------
  applyMode("voo");
  renderHome(); renderFooter();
  if (lastSearch) { renderResults(lastSearch); updateWindow(lastSearch); }
  route();
  loadRemote().then(function () { renderHome(); renderFooter(); if (current.view !== "home") route(); if (globe) globe.setMarkers(C.destinations.map(function (d) { var p = placeById[d.placeId]; return p ? { id: d.slug, placeId: p.id, lat: p.lat, lon: p.lon, label: d.name + " — toque para planejar" } : null; }).filter(Boolean)); });
  window.PD = { route: route, get globe() { return globe; }, search: search };
})();

/* Painel administrativo — Próximo Destino Viagens. Toda autorização é verificada no servidor. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(m) { var t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3000); }
  var META = null;
  function api(method, url, body) {
    return fetch(url, { method: method, credentials: "same-origin", headers: Object.assign({ "X-PD-Admin": "1" }, body !== undefined ? { "Content-Type": "application/json" } : {}), body: body !== undefined ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401 && url !== "/api/admin/login") { show(false); } if (!r.ok) throw new Error(j.erro || "Erro " + r.status); return j; }); });
  }
  function show(logged) { $("#login").hidden = logged; $("#panel").hidden = !logged; $("#logout").hidden = !logged; if (!logged) $("#who").textContent = ""; }

  // ---------- login ----------
  $("#loginForm").addEventListener("submit", function (e) {
    e.preventDefault(); $("#loginErr").textContent = "";
    api("POST", "/api/admin/login", { user: this.user.value, password: this.password.value }).then(boot).catch(function (er) { $("#loginErr").textContent = er.message; });
  });
  $("#logout").addEventListener("click", function () { api("POST", "/api/admin/logout", {}).finally(function () { show(false); }); });
  function boot() {
    return api("GET", "/api/admin/me").then(function (m) {
      META = m; $("#who").textContent = m.user; show(true);
      $("#qFilter").innerHTML = '<option value="">Todos</option>' + m.enums.status.map(function (s) { return '<option value="' + s + '">' + STATUS[s] + "</option>"; }).join("");
      loadQuotes(); loadCol(); loadSettings();
    }).catch(function () { show(false); });
  }

  // ---------- abas ----------
  $(".tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]"); if (!b) return;
    $$("[data-tab]").forEach(function (x) { x.setAttribute("aria-selected", x === b); });
    $$("[data-pane]").forEach(function (p) { p.hidden = p.dataset.pane !== b.dataset.tab; });
    if (b.dataset.tab === "stats") loadStats();
  });

  // ---------- solicitações ----------
  var STATUS = { novo: "Novo", "em-atendimento": "Em atendimento", "cotacao-enviada": "Cotação enviada", fechado: "Fechado", perdido: "Perdido" };
  var SERV = { voo: "Passagens", hotel: "Hospedagem", combo: "Passagem + hospedagem", pacote: "Pacote", outro: "Outro" };
  var quotes = [];
  function loadQuotes() { api("GET", "/api/admin/quotes").then(function (q) { quotes = q; renderQuotes(); }).catch(function (e) { $("#qList").textContent = e.message; }); }
  $("#qFilter").addEventListener("change", renderQuotes);
  function renderQuotes() {
    var f = $("#qFilter").value, l = quotes.filter(function (q) { return !f || q.status === f; });
    $("#qList").innerHTML = l.length ? l.map(function (q) {
      var rows = [["Protocolo", q.protocolo], ["Recebido", new Date(q.createdAt).toLocaleString("pt-BR")], ["E-mail", q.email], ["WhatsApp", q.whatsapp], ["Serviço", SERV[q.servico]], ["Origem", q.origem], ["Destino", q.destino], ["Datas", (q.ida || "—") + " → " + (q.volta || "—")], ["Viajantes", q.adultos + " adulto(s), " + q.criancas + " criança(s)"], ["Orçamento", q.orcamento], ["Mensagem", q.mensagem], ["Consentimento", q.consentimentoEm ? new Date(q.consentimentoEm).toLocaleString("pt-BR") : "—"]];
      return '<details class="item q" data-id="' + esc(q.id) + '"><summary>' + esc(q.nome) + ' <span class="badge">' + esc(STATUS[q.status]) + "</span> <small>" + esc(q.destino || "") + " · " + esc(q.protocolo) + "</small></summary><div class=\"body\"><dl>" +
        rows.filter(function (r) { return r[1]; }).map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + '</dl><div class="grid2"><label>Status<select data-f="status">' +
        Object.keys(STATUS).map(function (s) { return '<option value="' + s + '"' + (s === q.status ? " selected" : "") + ">" + STATUS[s] + "</option>"; }).join("") + '</select></label><label>Nota interna<textarea data-f="nota">' + esc(q.nota) + '</textarea></label></div><div class="acts"><button class="btn sm" data-act="save">Salvar</button>' +
        (q.whatsapp ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(q.whatsapp.replace(/\D/g, "").replace(/^(?!55)/, "55")) + '">Abrir WhatsApp</a>' : "") + (q.email ? '<a class="btn sm ghost" href="mailto:' + esc(q.email) + '">Enviar e-mail</a>' : "") +
        '<button class="btn sm danger" data-act="del">Excluir (LGPD)</button></div></div></details>';
    }).join("") : '<p class="card hint">Nenhuma solicitação' + (f ? " com este status" : " recebida ainda") + ".</p>";
  }
  $("#qList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var it = b.closest("[data-id]"), id = it.dataset.id;
    if (b.dataset.act === "save") api("PATCH", "/api/admin/quotes/" + id, { status: $('[data-f="status"]', it).value, nota: $('[data-f="nota"]', it).value }).then(function (q) { quotes = quotes.map(function (x) { return x.id === id ? q : x; }); renderQuotes(); toast("Solicitação atualizada."); }).catch(function (er) { toast(er.message); });
    if (b.dataset.act === "del" && confirm("Excluir definitivamente esta solicitação e os dados pessoais dela?")) api("DELETE", "/api/admin/quotes/" + id).then(function () { quotes = quotes.filter(function (x) { return x.id !== id; }); renderQuotes(); toast("Excluída."); }).catch(function (er) { toast(er.message); });
  });
  $("#qCsv").addEventListener("click", function () {
    var cols = ["protocolo", "createdAt", "status", "nome", "email", "whatsapp", "servico", "origem", "destino", "ida", "volta", "adultos", "criancas", "orcamento", "mensagem", "nota"];
    var csv = [cols.join(";")].concat(quotes.map(function (q) { return cols.map(function (c) { var v = String(q[c] == null ? "" : q[c]).replace(/"/g, '""'); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v + '"'; }).join(";"); })).join("\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "solicitacoes.csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });

  // ---------- conteúdo (editor guiado por esquema) ----------
  var F = function (k, l, t, x) { return { k: k, l: l, t: t || "text", x: x }; };
  var SCHEMA = {
    destinations: { title: "name", hint: "Destinos exibidos no site e no globo. O lugar (coordenadas reais) define a posição no globo.", fields: [F("slug", "Slug (endereço)"), F("name", "Nome"), F("region", "Estado/região"), F("country", "País"), F("placeId", "Lugar no globo", "place"), F("scope", "Abrangência", "enum", "scope"), F("zone", "Região no site", "enum", "zone"), F("categories", "Categorias", "multi", "categories"), F("images", "Imagens (uma por linha)", "images"), F("windowImage", "Paisagem da janela (nome da imagem)"), F("summary", "Resumo", "textarea"), F("description", "Descrição", "textarea"), F("attractions", "Atrações (uma por linha)", "list"), F("tips", "Informações úteis (uma por linha)", "list"), F("alsoPlaces", "Outros lugares associados (ids, um por linha)", "list")] },
    stays: { title: "name", hint: "Não associe imagens ilustrativas a estabelecimentos reais sem verificação.", fields: [F("slug", "Slug"), F("name", "Nome"), F("category", "Categoria", "enum", "stayCat"), F("setting", "Ambiente", "enum", "setting"), F("location", "Localização (opcional)"), F("image", "Imagem", "image"), F("description", "Descrição", "textarea"), F("amenities", "Comodidades (uma por linha)", "list")] },
    packages: { title: "name", hint: "Marque “Itens confirmados” somente quando o pacote tiver composição real definida.", fields: [F("slug", "Slug"), F("name", "Nome"), F("type", "Tipo", "enum", "packType"), F("image", "Imagem", "image"), F("destinations", "Destinos (slugs, um por linha)", "list"), F("description", "Descrição", "textarea"), F("included", "Itens", "included")] },
    promotions: { title: "title", hint: "Promoções reais. Ficam ocultas após a data de validade.", fields: [F("title", "Título"), F("text", "Texto", "textarea"), F("validUntil", "Válida até", "date"), F("link", "Link interno (ex.: #pacote-ferias-rio)")] },
    testimonials: { title: "name", hint: "Somente depoimentos reais, com autorização registrada do cliente. A seção fica oculta enquanto estiver vazia.", fields: [F("name", "Nome do cliente"), F("trip", "Viagem"), F("text", "Depoimento", "textarea"), F("date", "Data", "date"), F("consent", "Cliente autorizou a publicação", "bool")] },
    services: { title: "title", hint: "Serviços apresentados na seção institucional. Inclua apenas serviços confirmados.", fields: [F("title", "Título"), F("text", "Texto", "textarea")] }
  };
  var data = [];
  function curCol() { return $("#col").value; }
  function loadCol() { $("#colErr").textContent = ""; $("#colHint").textContent = SCHEMA[curCol()].hint; api("GET", "/api/admin/content/" + curCol()).then(function (l) { data = l; renderItems(); }).catch(function (e) { $("#colErr").textContent = e.message; }); }
  $("#col").addEventListener("change", loadCol);
  function input(f, v, i) {
    var id = "f" + i + "_" + f.k, name = 'data-k="' + f.k + '"';
    if (f.t === "textarea") return '<label for="' + id + '">' + esc(f.l) + '<textarea id="' + id + '" ' + name + ">" + esc(v) + "</textarea></label>";
    if (f.t === "list" || f.t === "images") return '<label for="' + id + '">' + esc(f.l) + '<textarea id="' + id + '" ' + name + ' data-list="1">' + esc((v || []).join("\n")) + "</textarea></label>" + (f.t === "images" ? '<label>Enviar nova imagem<input type="file" accept="image/webp,image/jpeg,image/png" data-up="' + f.k + '"></label>' : "");
    if (f.t === "enum") return '<label for="' + id + '">' + esc(f.l) + '<select id="' + id + '" ' + name + ">" + META.enums[f.x].map(function (o) { return '<option value="' + o + '"' + (o === v ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></label>";
    if (f.t === "place") return '<label for="' + id + '">' + esc(f.l) + '<select id="' + id + '" ' + name + ">" + META.places.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === v ? " selected" : "") + ">" + esc(p.city + (p.region ? ", " + p.region : "") + " — " + p.country) + "</option>"; }).join("") + "</select></label>";
    if (f.t === "multi") return '<span class="hint">' + esc(f.l) + '</span><div class="checks" ' + name + ' data-multi="1">' + META.enums[f.x].map(function (o) { return '<label><input type="checkbox" value="' + o + '"' + ((v || []).indexOf(o) > -1 ? " checked" : "") + "> " + o + "</label>"; }).join("") + "</div>";
    if (f.t === "bool") return '<label class="inline"><input type="checkbox" ' + name + ' data-bool="1"' + (v ? " checked" : "") + "> " + esc(f.l) + "</label>";
    if (f.t === "included") {
      var on = !!v, ks = ["passagem", "hospedagem", "passeios", "traslado", "seguro"];
      return '<label class="inline"><input type="checkbox" data-inc-on="1"' + (on ? " checked" : "") + "> Itens confirmados (senão: “definidos na cotação”)</label><div class=\"checks\" " + name + ' data-inc="1">' + ks.map(function (k) { return '<label><input type="checkbox" value="' + k + '"' + (on && v[k] ? " checked" : "") + "> " + k + "</label>"; }).join("") + "</div>";
    }
    if (f.t === "image") return '<label for="' + id + '">' + esc(f.l) + '<input id="' + id + '" ' + name + ' value="' + esc(v) + '"></label><label>Enviar nova imagem<input type="file" accept="image/webp,image/jpeg,image/png" data-up="' + f.k + '"></label>';
    return '<label for="' + id + '">' + esc(f.l) + '<input id="' + id + '" ' + name + (f.t === "date" ? ' type="date"' : "") + ' value="' + esc(v) + '"></label>';
  }
  function renderItems() {
    var s = SCHEMA[curCol()];
    $("#items").innerHTML = data.length ? data.map(function (it, i) {
      return '<details class="item" data-i="' + i + '"' + (it.__new ? " open" : "") + "><summary>" + esc(it[s.title] || "(novo item)") + "</summary><div class=\"body\"><div class=\"grid2\">" + s.fields.map(function (f) { return "<div>" + input(f, it[f.k], i) + "</div>"; }).join("") +
        '</div><div class="acts"><button class="btn sm ghost" data-mv="-1">↑ Subir</button><button class="btn sm ghost" data-mv="1">↓ Descer</button><button class="btn sm danger" data-rm="1">Remover</button></div></div></details>';
    }).join("") : '<p class="card hint">Nenhum item. Use “+ Novo item”.</p>';
  }
  function readItems() {
    var s = SCHEMA[curCol()];
    return $$("#items [data-i]").map(function (el) {
      var o = {};
      s.fields.forEach(function (f) {
        var n = $('[data-k="' + f.k + '"]', el); if (!n) return;
        if (n.dataset.list) o[f.k] = n.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        else if (n.dataset.multi) o[f.k] = $$("input:checked", n).map(function (c) { return c.value; });
        else if (n.dataset.bool) o[f.k] = n.checked;
        else if (n.dataset.inc) { var on = $("[data-inc-on]", el).checked; o[f.k] = on ? $$("input", n).reduce(function (a, c) { a[c.value] = c.checked; return a; }, {}) : null; }
        else o[f.k] = n.value.trim();
      });
      return o;
    });
  }
  $("#add").addEventListener("click", function () { data = readItems(); data.push({ __new: true }); renderItems(); var l = $$("#items [data-i]"); l[l.length - 1].scrollIntoView({ block: "center" }); });
  $("#items").addEventListener("click", function (e) {
    var b = e.target.closest("[data-mv],[data-rm]"); if (!b) return;
    data = readItems(); var i = +b.closest("[data-i]").dataset.i;
    if (b.dataset.rm) { if (!confirm("Remover este item? (Só é aplicado ao salvar.)")) return; data.splice(i, 1); }
    else { var j = i + +b.dataset.mv; if (j < 0 || j >= data.length) return; var t = data[i]; data[i] = data[j]; data[j] = t; }
    renderItems();
  });
  $("#items").addEventListener("change", function (e) {
    var up = e.target.closest("[data-up]"); if (!up || !up.files[0]) return;
    var file = up.files[0]; if (file.size > 3 * 1024 * 1024) { toast("Imagem acima de 3 MB."); return; }
    var rd = new FileReader();
    rd.onload = function () {
      api("POST", "/api/admin/upload", { dataUrl: rd.result }).then(function (r) {
        var el = up.closest("[data-i]"), n = $('[data-k="' + up.dataset.up + '"]', el);
        n.value = n.dataset.list ? (n.value.trim() ? n.value.trim() + "\n" : "") + r.path : r.path; toast("Imagem enviada. Salve a coleção para aplicar.");
      }).catch(function (er) { toast(er.message); });
    };
    rd.readAsDataURL(file);
  });
  $("#save").addEventListener("click", function () {
    $("#colErr").textContent = "";
    var items = readItems();
    api("PUT", "/api/admin/content/" + curCol(), items).then(function (l) { data = l; renderItems(); toast("Coleção salva e publicada."); }).catch(function (e) { $("#colErr").textContent = e.message; });
  });

  // ---------- configurações ----------
  function loadSettings() {
    api("GET", "/api/admin/settings").then(function (s) { var f = $("#setForm"); Object.keys(s.contact || {}).forEach(function (k) { if (f.elements[k]) f.elements[k].value = s.contact[k] || ""; }); f.elements.legalReviewed.checked = !!s.legalReviewed; });
  }
  $("#setForm").addEventListener("submit", function (e) {
    e.preventDefault(); var f = this, c = {};
    ["whatsapp", "whatsappLabel", "email", "phone", "instagram", "address", "cnpj", "cadastur"].forEach(function (k) { c[k] = f.elements[k].value; });
    $("#setErr").textContent = "";
    api("PUT", "/api/admin/settings", { contact: c, legalReviewed: f.elements.legalReviewed.checked }).then(function () { toast("Configurações salvas."); }).catch(function (er) { $("#setErr").textContent = er.message; });
  });

  // ---------- indicadores ----------
  function loadStats() {
    api("GET", "/api/admin/stats").then(function (s) {
      $("#statsBox").innerHTML = '<div class="stat"><b>' + s.pageViews + '</b>acessos à página inicial</div><div class="stat"><b>' + s.quotes + '</b>solicitações</div><div class="stat"><b>' + (s.conversion == null ? "—" : (s.conversion * 100).toFixed(1) + "%") + "</b>conversão (solicitações ÷ acessos)</div>" +
        "<p>" + Object.keys(s.byStatus).map(function (k) { return '<span class="badge">' + esc(STATUS[k] || k) + ": " + s.byStatus[k] + "</span>"; }).join(" ") + '</p><p class="hint">Contagem simples no servidor desde ' + new Date(s.since).toLocaleDateString("pt-BR") + ". Para métricas completas, integre uma ferramenta de análise com consentimento (ver README).</p>";
    });
  }

  boot();
})();

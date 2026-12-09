#!/usr/bin/env node
/*
 * Próximo Destino Viagens — servidor sem dependências (Node.js 18+).
 *  - Serve o site estático (public/) com cabeçalhos de segurança.
 *  - API pública: GET /api/content, POST /api/orcamento.
 *  - Painel /admin com autenticação e autorização no servidor (sessão HttpOnly).
 *  - CRUD de destinos, hospedagens, pacotes, serviços, depoimentos, promoções, contatos e solicitações.
 *  - Persistência em arquivo JSON com escrita atômica (troque por Supabase/Postgres em produção — ver README).
 */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("vm");
const { URL } = require("url");

const ROOT = path.resolve(__dirname, "..");
loadEnv(path.join(ROOT, ".env"));
const ENV = process.env;
const PORT = +(ENV.PORT || 3000);
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = path.resolve(ROOT, ENV.DATA_DIR || "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
// Fotos enviadas pelo painel. Em hospedagem com disco persistente, aponte UPLOADS_DIR para o mesmo disco de DATA_DIR.
const UPLOADS = ENV.UPLOADS_DIR ? path.resolve(ROOT, ENV.UPLOADS_DIR) : path.join(PUBLIC, "uploads");
const SITE_URL = (ENV.SITE_URL || "").replace(/\/$/, "");
const IS_PROD = ENV.NODE_ENV === "production";
const RETENTION_DAYS = +(ENV.QUOTE_RETENTION_DAYS || 365);
const SESSION_HOURS = 8;

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// ---------------- Senhas (scrypt) ----------------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return "scrypt$" + salt.toString("base64") + "$" + key.toString("base64");
}
function verifyPassword(pw, stored) {
  if (!stored || !stored.startsWith("scrypt$")) return false;
  const [, s, k] = stored.split("$");
  const key = crypto.scryptSync(String(pw), Buffer.from(s, "base64"), 64, { N: 16384, r: 8, p: 1 });
  const ref = Buffer.from(k, "base64");
  return ref.length === key.length && crypto.timingSafeEqual(ref, key);
}
if (process.argv[2] === "--hash-password") {
  const pw = process.argv[3];
  if (!pw || pw.length < 10) { console.error("Uso: node server/server.js --hash-password 'senha-com-10+-caracteres'"); process.exit(1); }
  console.log(hashPassword(pw)); process.exit(0);
}

// ---------------- Banco (JSON) ----------------
function seed() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(PUBLIC, "js/config.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(PUBLIC, "js/data.js"), "utf8"), ctx);
  const d = JSON.parse(JSON.stringify(ctx.window.PD_DATA)), c = JSON.parse(JSON.stringify(ctx.window.PD_CONFIG));
  return {
    version: 1,
    content: { destinations: d.destinations, stays: d.stays, packages: d.packages, services: d.services, testimonials: [], promotions: [], places: d.places, contact: c.contact, legalReviewed: false },
    quotes: [],
    stats: { pageViews: 0, contentViews: 0, since: new Date().toISOString() }
  };
}
let db;
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) { db = seed(); saveDbNow(); console.log("Banco criado a partir do seed:", DB_FILE); }
  else db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}
let saveTimer = null;
function saveDb() { clearTimeout(saveTimer); saveTimer = setTimeout(saveDbNow, 150); }
function saveDbNow() {
  const tmp = DB_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}
function purgeOld() {
  const lim = Date.now() - RETENTION_DAYS * 864e5, n = db.quotes.length;
  db.quotes = db.quotes.filter(q => new Date(q.createdAt).getTime() >= lim);
  if (db.quotes.length !== n) { console.log(`Retenção: ${n - db.quotes.length} solicitação(ões) antigas removidas.`); saveDb(); }
}

// ---------------- Validação ----------------
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const slugOk = v => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);
const imgOk = v => v === "" || /^[a-z0-9-]+$/.test(v) || /^uploads\/[\w.-]+$/.test(v);
function lines(v, maxItems, max) { return (Array.isArray(v) ? v : []).map(x => str(x, max)).filter(Boolean).slice(0, maxItems); }

const ENUMS = {
  categories: ["praias", "montanhas", "cidades", "natureza", "familia", "romanticas"],
  scope: ["nacional", "internacional"],
  zone: ["nordeste", "sudeste", "sul", "centro-oeste-norte", "america-do-sul", "eua-caribe", "europa", "africa", "asia"],
  stayCat: ["hotel", "resort", "pousada", "apartamento", "hostel", "luxo", "chale", "bangalo"],
  setting: ["litoral", "serra", "cidade", "ilha"],
  packType: ["nacional", "internacional", "familia", "lua-de-mel", "aventura", "luxo", "ferias"],
  service: ["voo", "hotel", "combo", "pacote", "outro"],
  status: ["novo", "em-atendimento", "cotacao-enviada", "fechado", "perdido"]
};
const VALIDATORS = {
  destinations(it) {
    const o = { slug: str(it.slug, 60), name: str(it.name, 80), region: str(it.region, 80), country: str(it.country, 80), placeId: str(it.placeId, 60), scope: str(it.scope, 20), zone: str(it.zone, 30),
      categories: lines(it.categories, 6, 20).filter(c => ENUMS.categories.includes(c)), images: lines(it.images, 8, 80).filter(imgOk), windowImage: str(it.windowImage, 80),
      summary: str(it.summary, 220), description: str(it.description, 2000), attractions: lines(it.attractions, 20, 160), tips: lines(it.tips, 12, 240), alsoPlaces: lines(it.alsoPlaces, 5, 60) };
    if (!slugOk(o.slug)) return "slug inválido (use letras minúsculas, números e hífens)";
    if (!o.name || !o.summary) return "nome e resumo são obrigatórios";
    if (!db.content.places.some(p => p.id === o.placeId)) return "placeId deve existir na lista de lugares (coordenadas reais)";
    if (!ENUMS.scope.includes(o.scope)) return "abrangência inválida";
    if (o.zone && !ENUMS.zone.includes(o.zone)) return "região inválida";
    if (!imgOk(o.windowImage)) return "imagem da janela inválida";
    return o;
  },
  stays(it) {
    const o = { slug: str(it.slug, 60), name: str(it.name, 100), category: str(it.category, 20), setting: str(it.setting, 20), location: str(it.location, 100), image: str(it.image, 80), description: str(it.description, 600), amenities: lines(it.amenities, 12, 40) };
    if (!slugOk(o.slug) || !o.name) return "slug e nome são obrigatórios";
    if (!ENUMS.stayCat.includes(o.category) || !ENUMS.setting.includes(o.setting)) return "categoria ou ambiente inválido";
    if (!imgOk(o.image)) return "imagem inválida";
    return o;
  },
  packages(it) {
    const inc = it.included && typeof it.included === "object" ? ["passagem", "hospedagem", "passeios", "traslado", "seguro"].reduce((a, k) => (a[k] = !!it.included[k], a), {}) : null;
    const o = { slug: str(it.slug, 60), name: str(it.name, 100), type: str(it.type, 20), image: str(it.image, 80), destinations: lines(it.destinations, 10, 60), description: str(it.description, 800), included: inc };
    if (!slugOk(o.slug) || !o.name) return "slug e nome são obrigatórios";
    if (!ENUMS.packType.includes(o.type)) return "tipo inválido";
    if (!imgOk(o.image)) return "imagem inválida";
    return o;
  },
  services(it) { const o = { title: str(it.title, 80), text: str(it.text, 300) }; return o.title && o.text ? o : "título e texto são obrigatórios"; },
  testimonials(it) {
    const o = { name: str(it.name, 80), trip: str(it.trip, 100), text: str(it.text, 800), date: str(it.date, 10), consent: !!it.consent };
    if (!o.name || !o.text) return "nome e texto são obrigatórios";
    if (!o.consent) return "depoimento exige autorização registrada do cliente (consent)";
    return o;
  },
  promotions(it) {
    const o = { title: str(it.title, 100), text: str(it.text, 400), validUntil: str(it.validUntil, 10), link: str(it.link, 80) };
    if (!o.title || !o.text) return "título e texto são obrigatórios";
    if (o.validUntil && !isDate(o.validUntil)) return "data de validade inválida";
    if (o.link && !/^#[a-z0-9-]+$/.test(o.link)) return "link deve ser uma página do site (ex.: #pacote-ferias-rio)";
    return o;
  }
};
function validateQuote(b) {
  const q = {
    nome: str(b.nome, 120), email: str(b.email, 160).toLowerCase(), whatsapp: str(b.whatsapp, 25).replace(/[^\d+]/g, ""), servico: str(b.servico, 20),
    orcamento: str(b.orcamento, 80), origem: str(b.origem, 120), destino: str(b.destino, 120), ida: str(b.ida, 10), volta: str(b.volta, 10),
    adultos: Math.max(1, Math.min(50, parseInt(b.adultos, 10) || 1)), criancas: Math.max(0, Math.min(50, parseInt(b.criancas, 10) || 0)), mensagem: str(b.mensagem, 2000)
  };
  if (q.nome.length < 2) return "Informe seu nome.";
  if (!q.email && !q.whatsapp) return "Informe um e-mail ou WhatsApp.";
  if (q.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q.email)) return "E-mail inválido.";
  if (q.whatsapp && (q.whatsapp.replace(/\D/g, "").length < 10 || q.whatsapp.replace(/\D/g, "").length > 13)) return "WhatsApp inválido.";
  if (!ENUMS.service.includes(q.servico)) return "Selecione o tipo de serviço.";
  if (q.ida && !isDate(q.ida)) return "Data de ida inválida.";
  if (q.volta && !isDate(q.volta)) return "Data de volta inválida.";
  if (q.ida && q.volta && q.volta < q.ida) return "A volta deve ser depois da ida.";
  if (b.consentimento !== true) return "É necessário o consentimento para o contato.";
  // planejamento: guarda só campos conhecidos
  const p = b.planejamento && typeof b.planejamento === "object" ? b.planejamento : null;
  q.planejamento = p ? { mode: str(p.mode, 10), origem: p.origin && str(p.origin.placeId, 60), origemIata: p.origin && str(p.origin.iata || "", 3), destino: p.dest && str(p.dest.placeId, 60), destinoIata: p.dest && str(p.dest.iata || "", 3), classe: str(p.classe, 12), quartos: +p.quartos || null, tipoHospedagem: str(p.tipoHospedagem, 20), tipoPacote: str(p.tipoPacote, 20) } : null;
  return q;
}

// ---------------- Proteção contra abuso ----------------
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(), b = buckets.get(key) || { n: 0, t: now };
  if (now - b.t > windowMs) { b.n = 0; b.t = now; }
  b.n++; buckets.set(key, b);
  return b.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now - b.t > 36e5) buckets.delete(k); }, 6e5).unref();
function ipOf(req) { return (ENV.TRUST_PROXY === "1" && (req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?"; }

// ---------------- Sessões ----------------
const sessions = new Map();
function newSession(user) { const id = crypto.randomBytes(32).toString("base64url"); sessions.set(id, { user, exp: Date.now() + SESSION_HOURS * 36e5 }); return id; }
function getSession(req) {
  const m = (req.headers.cookie || "").match(/(?:^|;\s*)pd_sess=([\w-]+)/); if (!m) return null;
  const s = sessions.get(m[1]); if (!s || s.exp < Date.now()) { sessions.delete(m && m[1]); return null; }
  return { id: m[1], ...s };
}
function cookie(res, req, val, maxAge) {
  const secure = IS_PROD || req.headers["x-forwarded-proto"] === "https";
  res.setHeader("Set-Cookie", `pd_sess=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`);
}

// ---------------- HTTP helpers ----------------
const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'"
};
function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store" }, SEC_HEADERS, extra || {}));
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(Object.assign(new Error("Corpo muito grande."), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch (e) { reject(Object.assign(new Error("JSON inválido."), { code: 400 })); } });
    req.on("error", reject);
  });
}
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/" || rel === "") rel = "/index.html";
  if (rel === "/admin/") rel = "/admin/index.html";
  const inUploads = rel.startsWith("/uploads/");
  const base = inUploads ? UPLOADS : PUBLIC;
  const file = path.normalize(path.join(base, inUploads ? rel.slice("/uploads".length) : rel));
  if (!file.startsWith(base + path.sep)) return send(res, 403, { erro: "Proibido" });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // página de erro da marca (public/404.html); se faltar, um aviso simples
      return fs.readFile(path.join(PUBLIC, "404.html"), (e2, buf) => send(res, 404, e2 ? "<!doctype html><meta charset=utf-8><title>404</title><p>Página não encontrada. <a href='/'>Início</a></p>" : buf.toString("utf8").replace(/<script>[\s\S]*?<\/script>/, '<base href="/">'), "text/html; charset=utf-8"));
    }
    const ext = path.extname(file).toLowerCase();
    const cache = /\.(webp|png|jpe?g|svg|ico)$/.test(ext) ? "public, max-age=2592000" : ext === ".html" ? "no-cache" : "public, max-age=3600";
    if (rel === "/index.html") { db.stats.pageViews++; saveDb(); }
    const etag = `"${st.size}-${st.mtimeMs | 0}"`;
    if (req.headers["if-none-match"] === etag) { res.writeHead(304, { ETag: etag }); return res.end(); }
    res.writeHead(200, Object.assign({ "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": cache, ETag: etag, "Content-Length": st.size }, SEC_HEADERS));
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

// ---------------- Rotas ----------------
const COLLECTIONS = ["destinations", "stays", "packages", "services", "testimonials", "promotions"];
function publicContent() {
  const c = db.content;
  return { destinations: c.destinations, stays: c.stays, packages: c.packages, services: c.services, testimonials: c.testimonials.filter(t => t.consent).map(({ consent, ...t }) => t), promotions: c.promotions, places: c.places, contact: c.contact, legalReviewed: !!c.legalReviewed };
}
function protocol() { const d = new Date(); return "PD-" + d.toISOString().slice(0, 10).replace(/-/g, "") + "-" + crypto.randomBytes(3).toString("hex").toUpperCase(); }

async function notify(q) {
  // Integração opcional: webhook (ex.: n8n, Zapier, serviço de e-mail). Não envia dados se não configurado.
  if (!ENV.NOTIFY_WEBHOOK_URL || typeof fetch !== "function") return;
  try {
    await fetch(ENV.NOTIFY_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json", ...(ENV.NOTIFY_WEBHOOK_TOKEN ? { Authorization: "Bearer " + ENV.NOTIFY_WEBHOOK_TOKEN } : {}) }, body: JSON.stringify({ tipo: "nova_solicitacao", protocolo: q.protocolo, nome: q.nome, servico: q.servico, destino: q.destino }), signal: AbortSignal.timeout(5000) });
  } catch (e) { console.warn("Webhook de notificação falhou:", e.message); }
}

async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  if (p === "/api/content" && m === "GET") { db.stats.contentViews++; return send(res, 200, publicContent(), null, { "Cache-Control": "public, max-age=60" }); }

  if (p === "/api/orcamento" && m === "POST") {
    if (limited("q:" + ipOf(req), 5, 10 * 60e3)) return send(res, 429, { erro: "Muitas solicitações. Tente novamente em alguns minutos." });
    const body = await readJson(req, 20e3);
    if (body.website) return send(res, 200, { ok: true, protocolo: protocol() }); // honeypot: descarta em silêncio
    const q = validateQuote(body);
    if (typeof q === "string") return send(res, 422, { erro: q });
    Object.assign(q, { id: crypto.randomUUID(), protocolo: protocol(), status: "novo", nota: "", createdAt: new Date().toISOString(), consentimentoEm: new Date().toISOString() });
    db.quotes.unshift(q); saveDb(); notify(q);
    return send(res, 201, { ok: true, protocolo: q.protocolo });
  }

  // ----- admin -----
  if (p === "/api/admin/login" && m === "POST") {
    if (limited("l:" + ipOf(req), 8, 15 * 60e3)) return send(res, 429, { erro: "Muitas tentativas. Aguarde 15 minutos." });
    const b = await readJson(req, 2e3);
    const okUser = typeof b.user === "string" && ENV.ADMIN_USER && crypto.timingSafeEqual(Buffer.from(crypto.createHash("sha256").update(b.user).digest()), Buffer.from(crypto.createHash("sha256").update(ENV.ADMIN_USER).digest()));
    const okPw = verifyPassword(b.password || "", ENV.ADMIN_PASSWORD_HASH);
    if (!(okUser && okPw)) { await new Promise(r => setTimeout(r, 400)); return send(res, 401, { erro: "Usuário ou senha inválidos." }); }
    cookie(res, req, newSession(ENV.ADMIN_USER), SESSION_HOURS * 3600);
    return send(res, 200, { ok: true, user: ENV.ADMIN_USER });
  }
  if (!p.startsWith("/api/admin/")) return send(res, 404, { erro: "Rota não encontrada." });
  const s = getSession(req);
  if (!s) return send(res, 401, { erro: "Sessão expirada. Entre novamente." });
  if (m !== "GET" && req.headers["x-pd-admin"] !== "1") return send(res, 403, { erro: "Requisição recusada (CSRF)." });

  if (p === "/api/admin/logout" && m === "POST") { sessions.delete(s.id); cookie(res, req, "", 0); return send(res, 200, { ok: true }); }
  if (p === "/api/admin/me" && m === "GET") return send(res, 200, { user: s.user, enums: ENUMS, places: db.content.places.map(x => ({ id: x.id, city: x.city, region: x.region, country: x.country })) });
  if (p === "/api/admin/stats" && m === "GET") {
    const by = {}; ENUMS.status.forEach(k => by[k] = 0); db.quotes.forEach(q => by[q.status] = (by[q.status] || 0) + 1);
    const views = db.stats.pageViews;
    return send(res, 200, { pageViews: views, since: db.stats.since, quotes: db.quotes.length, byStatus: by, conversion: views ? db.quotes.length / views : null });
  }
  if (p === "/api/admin/quotes" && m === "GET") return send(res, 200, db.quotes);
  let mm = p.match(/^\/api\/admin\/quotes\/([\w-]+)$/);
  if (mm) {
    const i = db.quotes.findIndex(q => q.id === mm[1]); if (i < 0) return send(res, 404, { erro: "Solicitação não encontrada." });
    if (m === "PATCH") { const b = await readJson(req, 5e3); if (b.status && !ENUMS.status.includes(b.status)) return send(res, 422, { erro: "Status inválido." }); if (b.status) db.quotes[i].status = b.status; if (typeof b.nota === "string") db.quotes[i].nota = b.nota.slice(0, 2000); db.quotes[i].updatedAt = new Date().toISOString(); saveDb(); return send(res, 200, db.quotes[i]); }
    if (m === "DELETE") { db.quotes.splice(i, 1); saveDb(); return send(res, 200, { ok: true }); }
  }
  mm = p.match(/^\/api\/admin\/content\/(\w+)$/);
  if (mm && COLLECTIONS.includes(mm[1])) {
    const col = mm[1];
    if (m === "GET") return send(res, 200, db.content[col]);
    if (m === "PUT") {
      const b = await readJson(req, 2e6); if (!Array.isArray(b)) return send(res, 422, { erro: "Envie uma lista." });
      const out = [], seen = new Set();
      for (let i = 0; i < b.length; i++) {
        const r = VALIDATORS[col](b[i] || {});
        if (typeof r === "string") return send(res, 422, { erro: `Item ${i + 1}: ${r}` });
        if (r.slug) { if (seen.has(r.slug)) return send(res, 422, { erro: `Item ${i + 1}: slug repetido (${r.slug})` }); seen.add(r.slug); }
        out.push(r);
      }
      db.content[col] = out; saveDb(); return send(res, 200, out);
    }
  }
  if (p === "/api/admin/settings") {
    if (m === "GET") return send(res, 200, { contact: db.content.contact, legalReviewed: !!db.content.legalReviewed });
    if (m === "PUT") {
      const b = await readJson(req, 1e4), c = b.contact || {};
      const contact = { whatsapp: str(c.whatsapp, 20).replace(/\D/g, ""), whatsappLabel: str(c.whatsappLabel, 40), email: str(c.email, 160), phone: str(c.phone, 30), instagram: str(c.instagram, 60).replace(/^@/, ""), address: str(c.address, 200), cnpj: str(c.cnpj, 20), cadastur: str(c.cadastur, 40) };
      if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) return send(res, 422, { erro: "E-mail inválido." });
      if (contact.instagram && !/^[\w.]{1,30}$/.test(contact.instagram)) return send(res, 422, { erro: "Usuário do Instagram inválido." });
      db.content.contact = contact; db.content.legalReviewed = b.legalReviewed === true; saveDb();
      return send(res, 200, { contact, legalReviewed: db.content.legalReviewed });
    }
  }
  if (p === "/api/admin/upload" && m === "POST") {
    const b = await readJson(req, 6e6);
    const mt = /^data:(image\/(webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(b.dataUrl || "");
    if (!mt) return send(res, 422, { erro: "Envie WebP, JPEG ou PNG." });
    const buf = Buffer.from(mt[3], "base64");
    if (buf.length > 3 * 1024 * 1024) return send(res, 413, { erro: "Imagem acima de 3 MB. Otimize antes de enviar." });
    const sig = buf.subarray(0, 12).toString("hex");
    const real = sig.startsWith("89504e47") ? "png" : sig.startsWith("ffd8ff") ? "jpeg" : (sig.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP") ? "webp" : null;
    if (!real) return send(res, 422, { erro: "Arquivo não é uma imagem válida." });
    fs.mkdirSync(UPLOADS, { recursive: true });
    const name = crypto.randomBytes(8).toString("hex") + "." + (real === "jpeg" ? "jpg" : real);
    fs.writeFileSync(path.join(UPLOADS, name), buf);
    return send(res, 201, { path: "uploads/" + name });
  }
  return send(res, 404, { erro: "Rota não encontrada." });
}

function sitemap() {
  const base = SITE_URL || "https://SEU-DOMINIO";
  const urls = ["/"].concat(["destinos", "hospedagens", "pacotes", "sobre", "contato", "orcamento"].map(x => "/#" + x), db.content.destinations.map(d => "/#destino-" + d.slug));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${base}${u}</loc></url>`).join("\n")}\n</urlset>\n`;
}

function start() {
  loadDb(); purgeOld(); setInterval(purgeOld, 864e5).unref();
  if (!ENV.ADMIN_USER || !ENV.ADMIN_PASSWORD_HASH) console.warn("Aviso: ADMIN_USER/ADMIN_PASSWORD_HASH não definidos — o painel /admin ficará inacessível. Veja .env.example.");
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/api/")) return await api(req, res, url);
      if (url.pathname === "/sitemap.xml") return send(res, 200, sitemap(), "application/xml; charset=utf-8", { "Cache-Control": "public, max-age=3600" });
      if (url.pathname === "/robots.txt") return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /api/\n${SITE_URL ? "Sitemap: " + SITE_URL + "/sitemap.xml\n" : ""}`, "text/plain; charset=utf-8");
      if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { erro: "Método não permitido." });
      if (url.pathname === "/admin") { res.writeHead(301, { Location: "/admin/" }); return res.end(); }
      serveStatic(req, res, url.pathname);
    } catch (e) {
      const code = e.code === 413 ? 413 : e.code === 400 ? 400 : 500;
      if (code === 500) console.error(e);
      if (!res.headersSent) send(res, code, { erro: code === 500 ? "Erro interno. Tente novamente." : e.message });
    }
  });
  server.requestTimeout = 20000; server.headersTimeout = 15000;
  server.listen(PORT, () => console.log(`Próximo Destino Viagens em http://localhost:${PORT}  (painel: /admin)`));
  const stop = () => { saveDbNow(); process.exit(0); };
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
  return server;
}
if (require.main === module) start();
module.exports = { start, hashPassword, verifyPassword, validateQuote };

// Testes da API (node --test). Sobe o servidor numa porta livre com banco temporário.
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pd-"));
process.env.DATA_DIR = tmp; process.env.PORT = "0"; process.env.ADMIN_USER = "admin";
const srv = require("../server/server.js");
process.env.ADMIN_PASSWORD_HASH = srv.hashPassword("senha-de-teste-123");
let server, base, cookie = "";
before(() => new Promise(r => { server = srv.start(); server.on("listening", () => { base = "http://127.0.0.1:" + server.address().port; r(); }); }));
after(() => new Promise(r => setTimeout(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); r(); }, 400)));
const j = (p, o = {}) => fetch(base + p, { ...o, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...(o.headers || {}) } }).then(async r => ({ s: r.status, b: await r.json().catch(() => null), h: r.headers }));
const quote = { nome: "Maria Teste", email: "maria@exemplo.com", servico: "voo", origem: "Fortaleza", destino: "Belo Horizonte", ida: "2027-03-10", volta: "2027-03-17", adultos: 2, criancas: 0, consentimento: true };

test("conteúdo público vem do seed com coordenadas reais", async () => {
  const r = await j("/api/content");
  assert.equal(r.s, 200);
  const fortal = r.b.places.find(p => p.id === "fortaleza");
  assert.ok(Math.abs(fortal.lat + 3.73) < 0.05 && Math.abs(fortal.lon + 38.53) < 0.05);
  assert.equal(r.b.destinations.length, 52);
  assert.deepEqual(r.b.testimonials, []);
});
test("orçamento válido gera protocolo", async () => {
  const r = await j("/api/orcamento", { method: "POST", body: JSON.stringify(quote) });
  assert.equal(r.s, 201); assert.match(r.b.protocolo, /^PD-\d{8}-[0-9A-F]{6}$/);
});
test("orçamento sem consentimento ou contato é recusado", async () => {
  let r = await j("/api/orcamento", { method: "POST", body: JSON.stringify({ ...quote, consentimento: false }) });
  assert.equal(r.s, 422);
  r = await j("/api/orcamento", { method: "POST", body: JSON.stringify({ ...quote, email: "", whatsapp: "" }) });
  assert.equal(r.s, 422);
  r = await j("/api/orcamento", { method: "POST", body: JSON.stringify({ ...quote, volta: "2027-03-01" }) });
  assert.equal(r.s, 422);
});
test("JSON inválido retorna 400", async () => {
  const r = await fetch(base + "/api/orcamento", { method: "POST", body: "{x", headers: { "Content-Type": "application/json" } });
  assert.equal(r.status, 400);
});
test("limite de envio por IP (429)", async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await j("/api/orcamento", { method: "POST", body: JSON.stringify(quote) });
  assert.equal(last.s, 429);
});
test("admin exige autenticação", async () => {
  assert.equal((await j("/api/admin/quotes")).s, 401);
  assert.equal((await j("/api/admin/login", { method: "POST", body: JSON.stringify({ user: "admin", password: "errada" }) })).s, 401);
});
test("login, listagem, atualização e CSRF", async () => {
  const r = await j("/api/admin/login", { method: "POST", body: JSON.stringify({ user: "admin", password: "senha-de-teste-123" }) });
  assert.equal(r.s, 200);
  const sc = r.h.get("set-cookie"); assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/);
  cookie = sc.split(";")[0];
  const l = await j("/api/admin/quotes"); assert.equal(l.s, 200); assert.ok(l.b.length >= 1);
  const id = l.b[0].id;
  assert.equal((await j("/api/admin/quotes/" + id, { method: "PATCH", body: JSON.stringify({ status: "fechado" }) })).s, 403, "sem cabeçalho CSRF");
  const u = await j("/api/admin/quotes/" + id, { method: "PATCH", headers: { "X-PD-Admin": "1" }, body: JSON.stringify({ status: "em-atendimento", nota: "ligar amanhã" }) });
  assert.equal(u.s, 200); assert.equal(u.b.status, "em-atendimento");
});
test("CRUD de conteúdo valida e publica", async () => {
  const H = { "X-PD-Admin": "1" };
  let r = await j("/api/admin/content/testimonials", { method: "PUT", headers: H, body: JSON.stringify([{ name: "Ana", text: "Ótimo atendimento" }]) });
  assert.equal(r.s, 422, "depoimento sem autorização é recusado");
  r = await j("/api/admin/content/testimonials", { method: "PUT", headers: H, body: JSON.stringify([{ name: "Ana", text: "Ótimo atendimento", consent: true }]) });
  assert.equal(r.s, 200);
  const pub = await j("/api/content"); assert.equal(pub.b.testimonials.length, 1); assert.equal(pub.b.testimonials[0].consent, undefined);
  r = await j("/api/admin/content/destinations", { method: "PUT", headers: H, body: JSON.stringify([{ slug: "X Y", name: "x", summary: "y", placeId: "paris", scope: "internacional" }]) });
  assert.equal(r.s, 422);
});
test("arquivos estáticos e proteção de caminho", async () => {
  const r = await fetch(base + "/"); assert.equal(r.status, 200); assert.match(r.headers.get("content-security-policy"), /default-src 'self'/);
  const t = await fetch(base + "/..%2f..%2fserver/server.js"); assert.ok([403, 404].includes(t.status));
  const s = await fetch(base + "/sitemap.xml"); assert.equal(s.status, 200);
});

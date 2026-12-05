// Teste ponta a ponta com Playwright (opcional: npm i -D playwright && npx playwright install chromium).
// Uso: BASE_URL=http://localhost:3000 node tests/e2e.js
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.error("Playwright não instalado."); process.exit(1); } }
const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
const results = []; const ok = (name, cond, info) => { results.push([cond ? "PASS" : "FAIL", name, info || ""]); };
const iso = d => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
(async () => {
  const browser = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  ok("preloader visível no primeiro acesso", await page.isVisible("#preloader .pl-text"));
  await page.waitForSelector("#preloader.gone", { timeout: 9000, state: "attached" });
  ok("preloader some dentro do limite", true);
  if (SHOTS) await page.screenshot({ path: SHOTS + "/01-hero.png" });

  // planejador: erros
  await page.click('a.hdr-cta'); await page.waitForTimeout(600);
  await page.click("#plSubmit"); await page.waitForTimeout(200);
  ok("validação exibe resumo de erros", await page.isVisible("#plErrors"));
  ok("erro de origem", (await page.textContent("#eOrigem")).length > 0);
  // autocomplete com desambiguação
  await page.fill("#fOrigem", "rio"); await page.waitForTimeout(150);
  const opts = await page.$$eval("#lbOrigem li", l => l.map(x => x.textContent));
  ok("desambiguação Rio de Janeiro / Rio Branco", opts.some(t => /Rio de Janeiro/.test(t)) && opts.some(t => /Rio Branco/.test(t)), opts.slice(0, 4).join(" | "));
  ok("aeroportos listados (GIG/SDU)", opts.some(t => /GIG/.test(t)) && opts.some(t => /SDU/.test(t)));
  await page.fill("#fOrigem", "Fortal"); await page.waitForTimeout(100); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  ok("origem selecionada", /Fortaleza/.test(await page.inputValue("#fOrigem")), await page.inputValue("#fOrigem"));
  await page.fill("#fDestino", "belo"); await page.waitForTimeout(100); await page.click("#lbDestino li[data-i='0']");
  ok("destino BH (todos os aeroportos)", /Belo Horizonte/.test(await page.inputValue("#fDestino")), await page.inputValue("#fDestino"));
  await page.fill("#fIda", iso(-3)); await page.fill("#fVolta", iso(20)); await page.click("#plSubmit"); await page.waitForTimeout(200);
  ok("data passada recusada", /passado/.test(await page.textContent("#eIda")));
  await page.fill("#fIda", iso(30)); await page.fill("#fVolta", iso(25)); await page.click("#plSubmit"); await page.waitForTimeout(200);
  ok("volta antes da ida recusada", /depois/.test(await page.textContent("#eVolta")));
  await page.fill("#fVolta", iso(37)); await page.click("#plSubmit");
  await page.waitForSelector("#routePanel .rp-dist", { timeout: 6000 });
  const dist = await page.textContent("#routePanel .rp-dist");
  const km = +dist.replace(/\D/g, "");
  ok("rota FOR→BH com distância real (~1.890 km)", km > 1800 && km < 1980, dist.trim());
  ok("painel indica rota ilustrativa", /ilustrativa/.test(await page.textContent("#routePanel")));
  ok("resultados exibidos", await page.isVisible("#resultados"));
  ok("cartão com aviso legal", /não é passagem aérea válida/.test(await page.textContent("#boardingPass")));
  ok("cartão sem QR/código de barras", (await page.$$("#boardingPass img[src*=qr], #boardingPass canvas")).length === 0);
  await page.waitForTimeout(3600);
  if (SHOTS) { await page.locator("#explorar").screenshot({ path: SHOTS + "/02-globo-for-bh.png" }); }
  const gl = await page.evaluate(() => window.PD.globe && window.PD.globe.hasWebGL());
  ok("globo WebGL ativo (ou fallback 2D)", gl === true || !(await page.isHidden("#map2d")), "webgl=" + gl);
  // inversão
  await page.click("#swapBtn"); await page.waitForTimeout(800);
  ok("inversão: origem vira BH", /Belo Horizonte/.test(await page.inputValue("#fOrigem")));
  ok("inversão atualiza painel (BHZ → FOR)", /BHZ[\s\S]*FOR/.test(await page.textContent("#routePanel")), (await page.textContent("#routePanel .rp-route")).replace(/\s+/g, " "));
  // troca de destino
  await page.fill("#fDestino", "paris"); await page.waitForTimeout(100); await page.click("#lbDestino li[data-i='0']");
  await page.click("#plSubmit"); await page.waitForTimeout(3800);
  const d2 = +((await page.textContent("#routePanel .rp-dist")).replace(/\D/g, ""));
  ok("mudança de destino BH→Paris (~8.900 km)", d2 > 8500 && d2 < 9300, d2 + " km");
  ok("Explorar destino aponta para Paris", (await page.getAttribute("#routePanel a.btn-gold", "href")) === "#destino-paris");
  if (SHOTS) await page.locator("#explorar").screenshot({ path: SHOTS + "/03-globo-paris.png" });
  if (SHOTS) await page.locator("#resultados").screenshot({ path: SHOTS + "/04-resultados.png" });
  // 2D
  await page.click("#gToggle2d"); await page.waitForTimeout(300);
  ok("fallback 2D com rota", await page.isVisible("#map2d") && (await page.$$("#map2dSvg polyline")).length > 0);
  if (SHOTS) await page.locator("#explorar").screenshot({ path: SHOTS + "/05-mapa2d.png" });
  await page.click("#gToggle2d");

  // janela controlada pelo scroll (ida e volta)
  const top = await page.evaluate(() => document.getElementById("janela").getBoundingClientRect().top + scrollY);
  const span = await page.evaluate(() => document.getElementById("janela").offsetHeight - innerHeight);
  const shadeAt = async f => { await page.evaluate(y => scrollTo(0, y), top + span * f); await page.waitForTimeout(250); return page.evaluate(() => getComputedStyle(document.getElementById("winShade")).transform); };
  const s0 = await shadeAt(0.0), s1 = await shadeAt(0.3);
  if (SHOTS) await page.screenshot({ path: SHOTS + "/06-janela-30.png" });
  const s2 = await shadeAt(0.6);
  if (SHOTS) await page.screenshot({ path: SHOTS + "/07-janela-60.png" });
  await shadeAt(0.97); if (SHOTS) await page.screenshot({ path: SHOTS + "/08-janela-fim.png" });
  const back = await shadeAt(0.3);
  const ty = m => { const v = /matrix\(([^)]+)\)/.exec(m); return v ? +v[1].split(",")[5] : 0; };
  ok("persiana sobe com o scroll", ty(s1) < ty(s0) && ty(s2) <= ty(s1), [ty(s0), ty(s1), ty(s2)].join(" → "));
  ok("scroll reverso reverte a persiana", Math.abs(ty(back) - ty(s1)) < 2, ty(back) + " ≈ " + ty(s1));
  const fullOp = await page.evaluate(() => getComputedStyle(document.getElementById("winFull")).opacity);
  ok("paisagem some ao voltar", +fullOp < 0.05, fullOp);

  // páginas
  await page.goto(BASE + "/#destinos"); await page.waitForTimeout(400);
  ok("página de destinos com 11 cards", (await page.$$("#pgGrid .dcard")).length === 11);
  await page.click('#pgFilters [data-cat="praias"]'); await page.waitForTimeout(100);
  const praias = (await page.$$("#pgGrid .dcard")).length; ok("filtro praias", praias > 0 && praias < 11, praias + "");
  await page.goto(BASE + "/#destino-jericoacoara"); await page.waitForTimeout(300);
  ok("placeholder identificado quando falta foto", /Foto a ser adicionada/.test(await page.textContent("#page")));
  if (SHOTS) await page.screenshot({ path: SHOTS + "/09-destino.png" });
  await page.goto(BASE + "/#hospedagens"); await page.waitForTimeout(300);
  await page.selectOption("#stCat", "hostel"); await page.check('input[name="am"][value="piscina"]'); await page.waitForTimeout(150);
  ok("estado vazio nos filtros de hospedagem", /Nenhuma hospedagem/.test(await page.textContent("#stGrid")));
  await page.goto(BASE + "/#pagina-inexistente"); await page.waitForTimeout(200);
  ok("404 amigável", /não encontrada/.test(await page.textContent("#page h1")));

  // orçamento
  await page.goto(BASE + "/#orcamento"); await page.waitForTimeout(300);
  ok("orçamento pré-preenchido pelo planejamento", /Planejamento anexado/.test(await page.textContent("#page")));
  await page.click("#qSubmit"); await page.waitForTimeout(150);
  ok("orçamento valida campos", await page.isVisible("#qErrors"));
  await page.fill("#qNome", "Teste E2E"); await page.fill("#qEmail", "e2e@exemplo.com"); await page.check("#qConsent");
  await page.click("#qSubmit"); await page.waitForSelector(".ok-box, #qResult .warn", { timeout: 6000 });
  const okBox = await page.$(".ok-box");
  ok("envio real retorna protocolo", !!okBox && /PD-\d{8}/.test(await okBox.textContent()), okBox ? (await okBox.textContent()).slice(0, 60) : await page.textContent("#qResult"));
  if (SHOTS) await page.screenshot({ path: SHOTS + "/10-orcamento-ok.png" });

  // mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await m.newPage(); mp.on("pageerror", e => errors.push("mobile: " + e.message));
  await mp.goto(BASE + "/"); await mp.click("#plSkip"); await mp.waitForTimeout(1200);
  if (SHOTS) await mp.screenshot({ path: SHOTS + "/11-mobile-hero.png" });
  await mp.click("#burger"); await mp.waitForTimeout(200);
  ok("menu móvel abre", await mp.isVisible("#mnav") && (await mp.getAttribute("#burger", "aria-expanded")) === "true");
  if (SHOTS) await mp.screenshot({ path: SHOTS + "/12-mobile-menu.png" });
  await mp.keyboard.press("Escape"); await mp.waitForTimeout(150);
  ok("menu móvel fecha com Esc", await mp.isHidden("#mnav"));
  ok("janela em modo simples no celular", await mp.evaluate(() => document.getElementById("janela").classList.contains("simple")));
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok("sem rolagem horizontal no celular", !overflow);
  await mp.evaluate(() => document.getElementById("planejar").scrollIntoView()); await mp.waitForTimeout(300);
  if (SHOTS) await mp.screenshot({ path: SHOTS + "/13-mobile-planner.png" });

  // movimento reduzido
  const r = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const rp = await r.newPage(); await rp.goto(BASE + "/"); await rp.waitForTimeout(700);
  ok("movimento reduzido: preloader curto", await rp.evaluate(() => document.getElementById("preloader").classList.contains("done")));
  ok("movimento reduzido: janela sem pin", await rp.evaluate(() => document.getElementById("janela").classList.contains("simple")));

  // acessibilidade básica
  const a11y = await page.evaluate(() => ({
    imgNoAlt: [...document.querySelectorAll("img")].filter(i => !i.hasAttribute("alt")).length,
    btnNoName: [...document.querySelectorAll("button")].filter(b => !(b.textContent.trim() || b.getAttribute("aria-label"))).length,
    inputsNoLabel: [...document.querySelectorAll("input:not([type=hidden]):not([tabindex='-1']), select, textarea")].filter(i => !(i.labels && i.labels.length) && !i.getAttribute("aria-label")).length
  }));
  ok("imagens com alt, botões e campos rotulados", !a11y.imgNoAlt && !a11y.btnNoName && !a11y.inputsNoLabel, JSON.stringify(a11y));
  ok("sem erros de JavaScript", errors.length === 0, errors.join(" | ").slice(0, 400));
  await browser.close();
  results.forEach(r => console.log(r[0], "-", r[1], r[2] ? "(" + r[2] + ")" : ""));
  const f = results.filter(r => r[0] === "FAIL").length; console.log(`\n${results.length - f}/${results.length} verificações passaram.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

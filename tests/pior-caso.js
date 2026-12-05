// Uso: node tests/pior-caso.js http://localhost:3000 pasta-de-saida
// break-ui: troca os dados na fronteira (data.js/config.js), nunca o componente.
const pw=require("playwright"); const fs=require("fs");
const BASE=process.argv[2]||"http://localhost:3100", OUT=process.argv[3]||".";
const data=fs.readFileSync(require("path").join(__dirname,"../public/js/data.js"),"utf8");
const patch=`
;(function(D){
 var long="Parque Nacional dos Lençóis Maranhenses e Delta das Américas";
 D.destinations[0]=Object.assign({},D.destinations[0],{name:long,region:"Maranhão e Piauí",summary:"Dunas, lagoas de água doce, manguezais e o único delta em mar aberto das Américas, em um roteiro que cruza dois estados e combina passeios de barco, 4x4 e voos panorâmicos sobre a costa.".slice(0,220),images:[]});
 D.destinations[1]=Object.assign({},D.destinations[1],{name:"Jo"});
 D.stays[0]=Object.assign({},D.stays[0],{name:"Pousada Recanto das Águas Claras e Spa Boutique Pé na Areia",amenities:["piscina aquecida com hidromassagem","café da manhã regional incluso","vista para o mar","estacionamento","wi-fi","pet friendly"]});
 D.packages[0]=Object.assign({},D.packages[0],{name:"Réveillon em Fernando de Noronha com Mergulho de Batismo",included:{passagem:true,hospedagem:true,passeios:false,traslado:true,seguro:false}});
 D.testimonials=[{name:"Aleksandra Wiśniewska-Kowalczyk",trip:"Lua de mel nas Maldivas e parada em Dubai",text:"Tudo foi organizado com antecedência e cada detalhe do roteiro foi explicado. ".repeat(6)},{name:"J",trip:"",text:"Ótimo."}];
 D.promotions=[{title:"Baixa temporada no Nordeste",text:"Condições especiais para viagens entre março e junho, sujeitas à disponibilidade dos fornecedores.",validUntil:"2027-06-30",link:"#pacotes"}];
})(window.PD_DATA);`;
(async()=>{
 const b=await pw.chromium.launch({args:["--use-gl=swiftshader","--ignore-gpu-blocklist"]});
 for (const [w,h] of [[320,700],[1366,860]]) {
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.route("**/js/data.js",r=>r.fulfill({contentType:"text/javascript",body:data+patch}));
  await ctx.route("**/js/config.js",async r=>{const res=await r.fetch();let t=await res.text();t=t.replace('email: ""','email: "atendimento.reservas.internacionais@proximodestinoviagens.example.com"').replace('instagram: ""','instagram: "proximodestino.viagens.oficial"').replace('whatsapp: ""','whatsapp: "5585999990000"').replace('whatsappLabel: ""','whatsappLabel: "(85) 99999-0000"').replace('contentEndpoint: "/api/content"','contentEndpoint: ""');r.fulfill({contentType:"text/javascript",body:t});});
  const p=await ctx.newPage(); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
  await p.goto(BASE+"/"); await p.click("#plSkip"); await p.waitForTimeout(600);
  await p.evaluate(()=>document.querySelectorAll('.rv').forEach(e=>e.classList.add('in')));
  // planner: nome longo, cidade sem aeroporto
  await p.fill("#fOrigem","Fortaleza"); await p.waitForTimeout(80); await p.click("#lbOrigem li[data-i='0']");
  await p.fill("#fDestino","lencois"); await p.waitForTimeout(80); await p.click("#lbDestino li[data-i='0']");
  const d=new Date();d.setDate(d.getDate()+40);const s=d.toISOString().slice(0,10);d.setDate(d.getDate()+9);const v=d.toISOString().slice(0,10);
  await p.fill("#fIda",s); await p.fill("#fVolta",v); await p.selectOption("#fAdultos","9"); await p.click("#plSubmit"); await p.waitForTimeout(3500);
  await p.fill("#bpName","Maria-Eduarda Albuquerque-Vasconcellos"); await p.waitForTimeout(200);
  for (const id of ["explorar","resultados","destinos-home","hospedagens-home","pacotes-home","depoimentos","promocoes"]) { const el=await p.$("#"+id); if (el && await el.isVisible()) await el.screenshot({path:`${OUT}/${w}-${id}.png`}); }
  await (await p.$("footer")).screenshot({path:`${OUT}/${w}-footer.png`});
  await p.goto(BASE+"/#contato"); await p.waitForTimeout(300); await p.screenshot({path:`${OUT}/${w}-contato.png`,fullPage:true});
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  console.log(w,"overflow-x:",over,"errors:",errs);
  await ctx.close();
 }
 await b.close();
})();

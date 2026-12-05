# Próximo Destino Viagens — site (MVP)

Site completo da agência, contado como uma viagem: **decolagem** (preloader com um avião que decola sobre a barra de progresso) → **hero** → **planejador** → **globo 3D com rota** → **cartão de embarque ilustrativo** → **janela do avião controlada pelo scroll** → **destinos, hospedagens e pacotes** → **institucional** → **encerramento**. Inclui páginas internas, formulário de orçamento com envio real e painel administrativo protegido.

> O mundo é grande. Seu próximo destino começa aqui.

## Como rodar

Requisito: **Node.js 18 ou superior**. Não há dependências para instalar.

```bash
cp .env.example .env
npm run hash-password -- 'uma-senha-forte-com-10+-caracteres'   # cole o resultado em ADMIN_PASSWORD_HASH
npm start                                                         # http://localhost:3000  ·  painel: /admin
```

Testes:

```bash
npm test            # API: orçamento, validação, limite de envio, login, CSRF, CRUD, caminhos
npm run test:e2e    # ponta a ponta (requer Playwright: npm i -D playwright && npx playwright install chromium)
```

O teste ponta a ponta cobre: preloader, validação do planejador, autocomplete com desambiguação (Rio de Janeiro × Rio Branco; GIG/SDU), **rota Fortaleza → Belo Horizonte** (≈ 1.890 km), **inversão**, **mudança de destino** (BH → Paris ≈ 8.910 km), fallback 2D, **janela reversível no scroll**, filtros e estados vazios, 404, **orçamento com protocolo**, **menu móvel** (abre/fecha com Esc), modo simples no celular, movimento reduzido, rótulos de acessibilidade e ausência de erros de JavaScript. Última execução: 40/40.

## Estrutura

```
public/                 site estático (pode ser servido por qualquer CDN)
  index.html            página única com roteamento por hash (#destinos, #destino-paris…)
  css/styles.css        identidade visual (navy #052343, dourado #EFC36B, azul #2463A0, Manrope)
  js/config.js          contatos e endpoints públicos (sem segredos)
  js/data.js            conteúdo inicial e lugares com coordenadas reais (também é o seed do banco)
  js/globe.js           globo WebGL puro + camada 2D de marcadores/arco/seta/avião + mapa 2D acessível
  js/window-scene.js    janela do avião em camadas, controlada pelo scroll (com reversão)
  js/app.js             preloader, menu, planejador, resultados, cartão, páginas, orçamento
  admin/                painel administrativo (servido apenas pelo servidor)
  img/                  imagens do kit convertidas para WebP (760 px e 1600 px)
server/server.js        servidor HTTP + API + autenticação + persistência JSON
tests/                  testes de API e ponta a ponta
docs/supabase-schema.sql  esquema com políticas RLS para migrar o banco para Supabase
```

## Decisões técnicas

- **Sem dependências.** A sugestão do briefing era Next.js + GSAP + Three.js + Supabase. O MVP foi feito em HTML/CSS/JS e Node puro para rodar em qualquer hospedagem, sem build e sem pacotes desatualizando. O globo usa **WebGL direto** (uma esfera real com textura equiretangular, não uma imagem), e a janela usa um controlador de scroll próprio com o mesmo comportamento de `ScrollTrigger` com `scrub`/`pin` (via `position: sticky`). Os módulos são isolados e podem ser trocados por Three.js/Globe.gl e GSAP sem mexer no restante.
- **Roteamento por hash.** Funciona em hospedagem estática. Para SEO avançado (uma URL indexável por destino), a evolução natural é migrar para Next.js com páginas geradas — o conteúdo já está estruturado para isso.
- **Banco em arquivo JSON** com escrita atômica, retenção automática (LGPD) e backup simples. Para escala ou várias instâncias, use `docs/supabase-schema.sql`.

## Globo — o que precisa saber

- Marcadores, rótulos, arco geodésico, seta e avião ficam numa **camada independente** e são projetados a partir de **latitude/longitude reais** (WGS84). Nada é desenhado em pixels fixos.
- A distância exibida é a **distância geográfica aproximada** (fórmula de haversine), não a distância do voo. A rota é sempre marcada como ilustrativa.
- **Textura:** **NASA Blue Marble** (Visible Earth, `world.topo.bathy.200408`, agosto/2004, com relevo e batimetria), imagem de domínio público com crédito à NASA exibido abaixo do globo. Alinhamento conferido com coordenadas reais (Fortaleza, BH, Rio, Lima, Paris, Dubai, Sydney…). A textura ilustrativa de IA do kit **não é mais usada**; `tools/reprojetar-textura.py` mostra como ela havia sido corrigida, só como registro.
  - Para mais nitidez ao aproximar, use a versão 5400×2700 do mesmo arquivo e gere `public/img/terra-textura.webp` em 4096×2048 (o arquivo recebido tinha 2000×1000 e foi convertido para 2048×1024).
- Sem WebGL (ou se o visitante preferir), há um **mapa 2D em SVG** com a mesma rota e uma lista de destinos navegável por teclado.

## Conteúdo e honestidade

- **Nenhum preço, voo, disponibilidade, avaliação ou depoimento foi inventado.** O planejador deixa claro que é planejamento e cotação.
- As imagens do kit são **ilustrações geradas por IA** e aparecem marcadas como “Ilustrativa”. Destinos sem foto compatível (Jericoacoara, Roma, Nova York) mostram um **placeholder identificado** — adicione fotos reais licenciadas pelo painel.
- Hospedagens são **exemplos de estilo**, não estabelecimentos reais. Pacotes são **modelos**: itens incluídos só aparecem marcados quando cadastrados como confirmados.
- Depoimentos e promoções ficam **ocultos** enquanto não houver conteúdo real; depoimentos exigem registro de autorização do cliente.
- Contatos (WhatsApp, e-mail, Instagram, endereço, CNPJ, Cadastur) ficam **vazios e ocultos** até serem preenchidos no painel.
- O cartão de embarque traz **“Prévia de planejamento — não é passagem aérea válida”** e não tem QR, código de barras ou número de voo.
- Política de privacidade e termos são **modelos com aviso visível** até a revisão jurídica (marque “revisados” no painel depois).
- A **logomarca original** foi preservada (apenas recortada em círculo, sem o fundo cinza). A versão alternativa e a imagem “água azul” **não foram usadas**.

## Painel administrativo (`/admin`)

- Autenticação no servidor (scrypt), sessão em cookie `HttpOnly` + `SameSite=Strict` (+ `Secure` em produção), expiração de 8 h, limite de tentativas, proteção CSRF por cabeçalho.
- **Solicitações:** lista, status, nota interna, exportação CSV, exclusão (atende pedidos LGPD).
- **Conteúdo:** destinos, hospedagens, pacotes, promoções, depoimentos e serviços, com validação no servidor e envio de imagens (WebP/JPEG/PNG até 3 MB, com checagem de assinatura do arquivo).
- **Contatos e configurações:** dados públicos de contato e marcação de revisão jurídica.
- **Indicadores:** acessos à página inicial, solicitações e conversão (contagem simples no servidor).

## Segurança e LGPD

- Segredos só em variáveis de ambiente no servidor (`.env`, fora do Git). `config.js` é público e não contém segredos.
- Cabeçalhos: CSP restritiva, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.
- Formulário: coleta mínima, consentimento obrigatório com data registrada, honeypot contra robôs, limite de 5 envios por IP a cada 10 min, limite de tamanho, validação no cliente e no servidor.
- Retenção: solicitações com mais de `QUOTE_RETENTION_DAYS` dias são apagadas automaticamente.

## Publicação

### GitHub Pages (versão estática, gratuita)

O arquivo `.github/workflows/pages.yml` publica a pasta `public/` a cada push na `main`. Em **Settings → Pages**, escolha **Source: GitHub Actions**. Para usar domínio próprio, configure-o em Settings → Pages e crie no seu DNS um registro `CNAME` (subdomínio `www`) apontando para `SEU-USUARIO.github.io`.

No Pages não há servidor: o formulário de orçamento avisa que o envio on-line não está configurado e oferece copiar o resumo ou falar pelo WhatsApp, e o painel `/admin` não existe. Para ter envio real e painel, hospede `server/server.js` (Render, Railway, VPS) e crie a variável de repositório `API_BASE_URL` com o endereço desse servidor; o Pages passa a enviar os pedidos para ele. Nesse caso, libere o domínio do Pages em CORS no servidor (pendência listada em `INTEGRACOES_PENDENTES.md`).

### Servidor completo (envio real e painel)

1. Configure `.env` (`NODE_ENV=production`, `SITE_URL`, credenciais do painel).
2. Rode atrás de HTTPS (Nginx, Caddy ou plataforma como Render/Railway/Fly). Defina `TRUST_PROXY=1` se houver proxy reverso.
3. Faça backup regular da pasta `data/` e de `public/uploads/`.
4. Revise a lista em `INTEGRACOES_PENDENTES.md` antes de anunciar o site.

## Performance e acessibilidade

Imagens WebP em dois tamanhos com `srcset`, `loading="lazy"` abaixo da dobra, pré-carregamento só da imagem do hero, WebGL carregado só quando o globo se aproxima da tela e pausado fora dela, resolução reduzida em telas pequenas. Navegação por teclado (abas com setas, autocomplete com setas/Enter/Esc, foco preso no menu móvel), rótulos em todos os campos, mensagens de erro associadas aos campos, `prefers-reduced-motion` (preloader curto, janela sem pin, sem rotação automática), link “Pular para o conteúdo”.

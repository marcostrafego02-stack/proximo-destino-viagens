# Integrações e pendências antes da publicação

## Bloqueiam a publicação

| Item | O que fazer | Onde |
|---|---|---|
| Contatos reais | Preencher WhatsApp, e-mail, Instagram, endereço, CNPJ e Cadastur confirmados | Painel → Contatos |
| Textos legais | Adaptar privacidade e termos à operação real e obter revisão jurídica; depois marcar “revisados” | `app.js` (função `legal`) e painel |
| Serviços institucionais | Confirmar que os 4 serviços listados correspondem ao que a agência oferece | Painel → Conteúdo → Serviços |
| Fotos reais | Trocar ilustrações de IA por fotos licenciadas, sobretudo Jericoacoara, Roma e Nova York (hoje com placeholder) e Gramado (a imagem é de “cidade em estilo serrano”) | Painel → Conteúdo |
| Credenciais do painel | Gerar `ADMIN_PASSWORD_HASH` forte; servir só via HTTPS | `.env` |
| Domínio | Definir `SITE_URL` (sitemap e robots) e trocar `og:image` para URL absoluta | `.env`, `index.html` |

## Se usar GitHub Pages + servidor separado

- Adicionar cabeçalhos CORS em `server/server.js` liberando apenas o domínio do site para `/api/orcamento` e `/api/content`.

## Integrações opcionais (exigem fornecedor e contrato válidos)

| Integração | Situação | Observação |
|---|---|---|
| Aviso de nova solicitação (e-mail/WhatsApp/CRM) | Pronto para conectar via `NOTIFY_WEBHOOK_URL` | Ex.: n8n, Make, Zapier, Resend, SendGrid |
| Banco gerenciado (Supabase/Postgres) | Esquema com RLS em `docs/supabase-schema.sql` | Trocar as funções de leitura/gravação em `server/server.js` |
| Busca de voos | Não implementada | Ex.: Amadeus, Duffel, consolidadora. Exibir preço só com dados do fornecedor |
| Busca de hotéis | Não implementada | Ex.: Booking/Expedia Partner, HBX, consolidadora |
| Geocodificação ampla | Base local de 45 cidades/aeroportos com coordenadas reais | Para ampliar, usar Nominatim/Mapbox/Google com chave no servidor |
| Pagamento e emissão | Não implementados por decisão | Só após integração autorizada e contrato |
| Métricas | Contagem simples no servidor | Para GA4/Plausible, adicionar banner de consentimento |
| Vídeo no hero | Não há vídeo no kit; hero usa imagem estática | Adicionar `<video>` com o pôster atual como fallback quando houver arquivo |

## Melhorias recomendadas (fase 2)

- Globo mais nítido no zoom: usar a NASA Blue Marble em 5400×2700 (gerar textura 4096×2048).

- Migrar para Next.js com páginas estáticas por destino (SEO por URL) mantendo os módulos do globo e da janela.
- Recortes alinhados de moldura/persiana em alta resolução, se quiser a janela fotográfica em vez da reconstrução em CSS.
- Mais pontos de partida no planejador e aeroportos regionais.

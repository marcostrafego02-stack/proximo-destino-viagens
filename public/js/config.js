/*
 * Configuração pública do site — Próximo Destino Viagens.
 * Tudo aqui é visível no navegador: NUNCA coloque segredos neste arquivo.
 * Campos vazios ficam ocultos no site (nada é inventado).
 * Quando o site roda com o servidor (server/server.js), estes valores podem
 * ser sobrescritos pelo painel administrativo (/admin) via /api/content.
 */
window.PD_CONFIG = {
  agencyName: "Próximo Destino Viagens",
  slogan: "O mundo é grande. Seu próximo destino começa aqui.",

  // Contatos — preencha somente com dados reais e confirmados.
  contact: {
    whatsapp: "",        // apenas dígitos com DDI, ex.: "5585999999999"
    whatsappLabel: "",   // como exibir, ex.: "(85) 99999-9999"
    email: "",           // ex.: "contato@seudominio.com.br"
    phone: "",
    instagram: "",       // usuário sem @, ex.: "proximodestinoviagens"
    address: "",
    cnpj: "",
    cadastur: ""         // número de registro no Cadastur, se houver
  },

  // Endpoint que recebe solicitações de orçamento.
  // Com o servidor incluído: "/api/orcamento". Vazio = envio desativado
  // (o site informa isso ao visitante e oferece copiar o resumo/WhatsApp).
  quoteEndpoint: "/api/orcamento",

  // Conteúdo dinâmico (destinos, hospedagens, pacotes, depoimentos) do servidor.
  contentEndpoint: "/api/content",

  // Textura do globo: NASA Blue Marble (Visible Earth, world.topo.bathy.200408), domínio público.
  globeTexture: "img/terra-textura.webp",
  globeTextureSmall: "img/terra-textura-sm.webp",
  globeTextureIsIllustrative: false,

  // Documentos legais: só marque true depois de revisão jurídica real.
  legalReviewed: false
};

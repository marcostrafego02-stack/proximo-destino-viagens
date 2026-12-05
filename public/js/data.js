/*
 * Conteúdo inicial (seed) — Próximo Destino Viagens.
 * Quando o servidor está ativo, este conteúdo é substituído pelo que estiver
 * cadastrado no painel (/admin). Este arquivo também é o seed do banco do servidor.
 *
 * Regras de honestidade aplicadas:
 *  - Nenhum preço, voo, disponibilidade, avaliação ou depoimento inventado.
 *  - Imagens do kit são ilustrações geradas por IA: sempre marcadas como ilustrativas.
 *  - Hospedagens são EXEMPLOS de categoria, não estabelecimentos reais.
 *  - Pacotes são MODELOS: itens incluídos só aparecem quando cadastrados (included).
 */
window.PD_DATA = (function () {
  // Lugares com coordenadas reais (centro aproximado da cidade, WGS84).
  // airports: [] = sem aeroporto comercial regular na cidade (acesso indicado em "access").
  const places = [
    { id: "fortaleza", city: "Fortaleza", region: "CE", country: "Brasil", lat: -3.7319, lon: -38.5267, airports: [{ iata: "FOR", name: "Aeroporto Internacional Pinto Martins" }] },
    { id: "belo-horizonte", city: "Belo Horizonte", region: "MG", country: "Brasil", lat: -19.9167, lon: -43.9345, airports: [{ iata: "CNF", name: "Aeroporto Internacional de Confins (Tancredo Neves)" }, { iata: "PLU", name: "Aeroporto da Pampulha" }], aliases: ["bh", "beaga"] },
    { id: "sao-paulo", city: "São Paulo", region: "SP", country: "Brasil", lat: -23.5505, lon: -46.6333, airports: [{ iata: "GRU", name: "Aeroporto Internacional de Guarulhos" }, { iata: "CGH", name: "Aeroporto de Congonhas" }], aliases: ["sampa"] },
    { id: "campinas", city: "Campinas", region: "SP", country: "Brasil", lat: -22.9099, lon: -47.0626, airports: [{ iata: "VCP", name: "Aeroporto Internacional de Viracopos" }] },
    { id: "rio-de-janeiro", city: "Rio de Janeiro", region: "RJ", country: "Brasil", lat: -22.9068, lon: -43.1729, airports: [{ iata: "GIG", name: "Aeroporto Internacional do Galeão" }, { iata: "SDU", name: "Aeroporto Santos Dumont" }], aliases: ["rio"] },
    { id: "rio-branco", city: "Rio Branco", region: "AC", country: "Brasil", lat: -9.9754, lon: -67.8249, airports: [{ iata: "RBR", name: "Aeroporto Internacional Plácido de Castro" }] },
    { id: "brasilia", city: "Brasília", region: "DF", country: "Brasil", lat: -15.7939, lon: -47.8828, airports: [{ iata: "BSB", name: "Aeroporto Internacional de Brasília" }] },
    { id: "salvador", city: "Salvador", region: "BA", country: "Brasil", lat: -12.9777, lon: -38.5016, airports: [{ iata: "SSA", name: "Aeroporto Internacional de Salvador" }] },
    { id: "recife", city: "Recife", region: "PE", country: "Brasil", lat: -8.0476, lon: -34.877, airports: [{ iata: "REC", name: "Aeroporto Internacional do Recife (Guararapes)" }] },
    { id: "natal", city: "Natal", region: "RN", country: "Brasil", lat: -5.7945, lon: -35.211, airports: [{ iata: "NAT", name: "Aeroporto Internacional de Natal (São Gonçalo do Amarante)" }] },
    { id: "joao-pessoa", city: "João Pessoa", region: "PB", country: "Brasil", lat: -7.1195, lon: -34.845, airports: [{ iata: "JPA", name: "Aeroporto Internacional Presidente Castro Pinto" }] },
    { id: "maceio", city: "Maceió", region: "AL", country: "Brasil", lat: -9.6658, lon: -35.735, airports: [{ iata: "MCZ", name: "Aeroporto Internacional Zumbi dos Palmares" }] },
    { id: "aracaju", city: "Aracaju", region: "SE", country: "Brasil", lat: -10.9472, lon: -37.0731, airports: [{ iata: "AJU", name: "Aeroporto de Aracaju" }] },
    { id: "sao-luis", city: "São Luís", region: "MA", country: "Brasil", lat: -2.5307, lon: -44.3068, airports: [{ iata: "SLZ", name: "Aeroporto Internacional Marechal Cunha Machado" }] },
    { id: "teresina", city: "Teresina", region: "PI", country: "Brasil", lat: -5.0919, lon: -42.8034, airports: [{ iata: "THE", name: "Aeroporto de Teresina" }] },
    { id: "juazeiro-do-norte", city: "Juazeiro do Norte", region: "CE", country: "Brasil", lat: -7.2131, lon: -39.3151, airports: [{ iata: "JDO", name: "Aeroporto Regional do Cariri" }] },
    { id: "belem", city: "Belém", region: "PA", country: "Brasil", lat: -1.4558, lon: -48.4902, airports: [{ iata: "BEL", name: "Aeroporto Internacional de Belém" }] },
    { id: "manaus", city: "Manaus", region: "AM", country: "Brasil", lat: -3.119, lon: -60.0217, airports: [{ iata: "MAO", name: "Aeroporto Internacional Eduardo Gomes" }] },
    { id: "porto-alegre", city: "Porto Alegre", region: "RS", country: "Brasil", lat: -30.0346, lon: -51.2177, airports: [{ iata: "POA", name: "Aeroporto Internacional Salgado Filho" }] },
    { id: "curitiba", city: "Curitiba", region: "PR", country: "Brasil", lat: -25.4284, lon: -49.2733, airports: [{ iata: "CWB", name: "Aeroporto Internacional Afonso Pena" }] },
    { id: "florianopolis", city: "Florianópolis", region: "SC", country: "Brasil", lat: -27.5954, lon: -48.548, airports: [{ iata: "FLN", name: "Aeroporto Internacional Hercílio Luz" }], aliases: ["floripa"] },
    { id: "goiania", city: "Goiânia", region: "GO", country: "Brasil", lat: -16.6869, lon: -49.2648, airports: [{ iata: "GYN", name: "Aeroporto de Goiânia" }] },
    { id: "cuiaba", city: "Cuiabá", region: "MT", country: "Brasil", lat: -15.601, lon: -56.0974, airports: [{ iata: "CGB", name: "Aeroporto Internacional Marechal Rondon" }] },
    { id: "campo-grande", city: "Campo Grande", region: "MS", country: "Brasil", lat: -20.4697, lon: -54.6201, airports: [{ iata: "CGR", name: "Aeroporto Internacional de Campo Grande" }] },
    { id: "vitoria", city: "Vitória", region: "ES", country: "Brasil", lat: -20.3155, lon: -40.3128, airports: [{ iata: "VIX", name: "Aeroporto de Vitória" }] },
    { id: "porto-seguro", city: "Porto Seguro", region: "BA", country: "Brasil", lat: -16.4435, lon: -39.0643, airports: [{ iata: "BPS", name: "Aeroporto de Porto Seguro" }] },
    { id: "foz-do-iguacu", city: "Foz do Iguaçu", region: "PR", country: "Brasil", lat: -25.5163, lon: -54.5854, airports: [{ iata: "IGU", name: "Aeroporto Internacional de Foz do Iguaçu" }] },
    { id: "fernando-de-noronha", city: "Fernando de Noronha", region: "PE", country: "Brasil", lat: -3.8549, lon: -32.4245, airports: [{ iata: "FEN", name: "Aeroporto de Fernando de Noronha" }], aliases: ["noronha"] },
    { id: "jericoacoara", city: "Jericoacoara", region: "CE", country: "Brasil", lat: -2.7975, lon: -40.5137, airports: [{ iata: "JJD", name: "Aeroporto Regional de Jericoacoara (Cruz)" }], aliases: ["jeri"] },
    { id: "barreirinhas", city: "Barreirinhas — Lençóis Maranhenses", region: "MA", country: "Brasil", lat: -2.7469, lon: -42.8264, airports: [], access: "Acesso aéreo habitual por São Luís (SLZ), seguido de transporte terrestre.", aliases: ["lencois", "lençóis maranhenses"] },
    { id: "gramado", city: "Gramado", region: "RS", country: "Brasil", lat: -29.3788, lon: -50.874, airports: [], access: "Acesso aéreo habitual por Porto Alegre (POA) ou Caxias do Sul (CXJ), seguido de transporte terrestre.", aliases: ["serra gaucha"] },
    { id: "ouro-preto", city: "Ouro Preto", region: "MG", country: "Brasil", lat: -20.3856, lon: -43.5035, airports: [], access: "Acesso aéreo habitual por Belo Horizonte (CNF), seguido de transporte terrestre.", aliases: ["minas gerais", "minas"] },
    { id: "paris", city: "Paris", region: "Île-de-France", country: "França", lat: 48.8566, lon: 2.3522, airports: [{ iata: "CDG", name: "Aeroporto Charles de Gaulle" }, { iata: "ORY", name: "Aeroporto de Orly" }] },
    { id: "lisboa", city: "Lisboa", region: "", country: "Portugal", lat: 38.7223, lon: -9.1393, airports: [{ iata: "LIS", name: "Aeroporto Humberto Delgado" }] },
    { id: "madri", city: "Madri", region: "", country: "Espanha", lat: 40.4168, lon: -3.7038, airports: [{ iata: "MAD", name: "Aeroporto Adolfo Suárez Madrid-Barajas" }], aliases: ["madrid"] },
    { id: "londres", city: "Londres", region: "Inglaterra", country: "Reino Unido", lat: 51.5074, lon: -0.1278, airports: [{ iata: "LHR", name: "Aeroporto de Heathrow" }, { iata: "LGW", name: "Aeroporto de Gatwick" }], aliases: ["london"] },
    { id: "roma", city: "Roma", region: "Lácio", country: "Itália", lat: 41.9028, lon: 12.4964, airports: [{ iata: "FCO", name: "Aeroporto de Fiumicino (Leonardo da Vinci)" }, { iata: "CIA", name: "Aeroporto de Ciampino" }], aliases: ["rome"] },
    { id: "dubai", city: "Dubai", region: "", country: "Emirados Árabes Unidos", lat: 25.2048, lon: 55.2708, airports: [{ iata: "DXB", name: "Aeroporto Internacional de Dubai" }, { iata: "DWC", name: "Aeroporto Al Maktoum" }] },
    { id: "male", city: "Malé — Maldivas", region: "", country: "Maldivas", lat: 4.1755, lon: 73.5093, airports: [{ iata: "MLE", name: "Aeroporto Internacional Velana" }], aliases: ["maldivas", "maldives"] },
    { id: "nova-york", city: "Nova York", region: "NY", country: "Estados Unidos", lat: 40.7128, lon: -74.006, airports: [{ iata: "JFK", name: "Aeroporto John F. Kennedy" }, { iata: "LGA", name: "Aeroporto LaGuardia" }, { iata: "EWR", name: "Aeroporto de Newark (Nova Jersey)" }], aliases: ["new york", "nyc"] },
    { id: "miami", city: "Miami", region: "FL", country: "Estados Unidos", lat: 25.7617, lon: -80.1918, airports: [{ iata: "MIA", name: "Aeroporto Internacional de Miami" }] },
    { id: "orlando", city: "Orlando", region: "FL", country: "Estados Unidos", lat: 28.5383, lon: -81.3792, airports: [{ iata: "MCO", name: "Aeroporto Internacional de Orlando" }] },
    { id: "cancun", city: "Cancún", region: "Quintana Roo", country: "México", lat: 21.1619, lon: -86.8515, airports: [{ iata: "CUN", name: "Aeroporto Internacional de Cancún" }] },
    { id: "buenos-aires", city: "Buenos Aires", region: "", country: "Argentina", lat: -34.6037, lon: -58.3816, airports: [{ iata: "EZE", name: "Aeroporto Internacional de Ezeiza" }, { iata: "AEP", name: "Aeroparque Jorge Newbery" }] },
    { id: "santiago", city: "Santiago", region: "", country: "Chile", lat: -33.4489, lon: -70.6693, airports: [{ iata: "SCL", name: "Aeroporto Internacional Arturo Merino Benítez" }] },
    { id: "toquio", city: "Tóquio", region: "", country: "Japão", lat: 35.6762, lon: 139.6503, airports: [{ iata: "HND", name: "Aeroporto de Haneda" }, { iata: "NRT", name: "Aeroporto de Narita" }], aliases: ["tokyo"] }
  ];

  const IA = "Imagem ilustrativa gerada por IA — não comprova a aparência real do local.";

  const destinations = [
    { slug: "rio-de-janeiro", name: "Rio de Janeiro", region: "Rio de Janeiro", country: "Brasil", placeId: "rio-de-janeiro", scope: "nacional",
      categories: ["praias", "cidades", "familia"], images: ["rio-02", "rio-01"], windowImage: "rio-02",
      summary: "Montanhas encontrando o mar, praias urbanas famosas e uma vida cultural intensa.",
      description: "O Rio combina paisagens icônicas com praias dentro da cidade, mirantes, gastronomia e música. É um destino que funciona bem para casais, famílias e quem quer conhecer o Brasil pela primeira vez.",
      attractions: ["Cristo Redentor, no Corcovado", "Bondinho do Pão de Açúcar", "Praias de Copacabana e Ipanema", "Escadaria Selarón", "Jardim Botânico"],
      tips: ["Reserve com antecedência os ingressos dos pontos mais visitados.", "Inclua um dia livre para praia e outro para o centro histórico."] },
    { slug: "fernando-de-noronha", name: "Fernando de Noronha", region: "Pernambuco", country: "Brasil", placeId: "fernando-de-noronha", scope: "nacional",
      categories: ["praias", "natureza", "romanticas"], images: ["ilha-tropical"], windowImage: "ilha-tropical",
      summary: "Arquipélago protegido, águas transparentes e mergulho entre os mais procurados do país.",
      description: "Grande parte do arquipélago integra um Parque Nacional Marinho. O acesso é controlado, há taxas ambientais obrigatórias e a experiência gira em torno de praias, trilhas e vida marinha.",
      attractions: ["Baía do Sancho", "Baía dos Porcos e Morro Dois Irmãos", "Mergulho e snorkel", "Mirantes ao pôr do sol"],
      tips: ["Consulte as taxas de preservação e de acesso ao parque vigentes antes de fechar o roteiro.", "Voos costumam partir de Recife ou Natal."] },
    { slug: "lencois-maranhenses", name: "Lençóis Maranhenses", region: "Maranhão", country: "Brasil", placeId: "barreirinhas", scope: "nacional",
      categories: ["natureza", "praias"], images: ["dunas-01", "dunas-02"], windowImage: "dunas-02",
      summary: "Dunas brancas a perder de vista com lagoas de água da chuva entre elas.",
      description: "O Parque Nacional dos Lençóis Maranhenses é um cenário raro: as lagoas se formam com as chuvas do primeiro semestre. Barreirinhas e Santo Amaro são as bases mais comuns para os passeios.",
      attractions: ["Lagoa Azul e Lagoa Bonita", "Passeio de barco pelo Rio Preguiças", "Vassouras, Mandacaru e Caburé", "Sobrevoo panorâmico (conforme disponibilidade)"],
      tips: ["As lagoas variam conforme o volume de chuvas de cada ano.", "Acesso habitual por São Luís, com trecho terrestre."] },
    { slug: "gramado", name: "Gramado", region: "Rio Grande do Sul", country: "Brasil", placeId: "gramado", scope: "nacional",
      categories: ["montanhas", "romanticas", "familia"], images: ["serra-01", "serra-02"], windowImage: "chale",
      summary: "Serra Gaúcha com arquitetura de inspiração europeia, gastronomia e clima de montanha.",
      description: "Gramado e a vizinha Canela reúnem parques, cafés coloniais, chocolaterias e eventos de calendário, como o Natal Luz e o Festival de Cinema. Combina com viagens românticas e em família.",
      attractions: ["Lago Negro", "Rua Coberta", "Natal Luz (temporada)", "Catedral de Pedra e Cascata do Caracol, em Canela"],
      tips: ["As imagens mostram uma cidade em estilo serrano criada por IA, não Gramado.", "Acesso aéreo habitual por Porto Alegre ou Caxias do Sul."] },
    { slug: "minas-gerais", name: "Minas Gerais", region: "Minas Gerais", country: "Brasil", placeId: "ouro-preto", alsoPlaces: ["belo-horizonte"], scope: "nacional",
      categories: ["montanhas", "cidades", "natureza", "familia"], images: ["minas-historica", "minas-montanhas"], windowImage: "minas-montanhas",
      summary: "Cidades históricas, serras, cachoeiras e uma das cozinhas mais queridas do Brasil.",
      description: "De Belo Horizonte partem roteiros para cidades coloniais como Ouro Preto e Tiradentes, para o Instituto Inhotim e para serras com trilhas e cachoeiras.",
      attractions: ["Centro histórico de Ouro Preto", "Tiradentes e São João del-Rei", "Instituto Inhotim, em Brumadinho", "Serra do Cipó"],
      tips: ["Belo Horizonte (Confins) é a porta de entrada aérea mais comum.", "Roteiros rodoviários permitem combinar várias cidades."] },
    { slug: "jericoacoara", name: "Jericoacoara", region: "Ceará", country: "Brasil", placeId: "jericoacoara", scope: "nacional",
      categories: ["praias", "natureza", "romanticas"], images: [], windowImage: "praia-por-do-sol",
      summary: "Vila de areia, dunas, lagoas e pores do sol disputados no litoral oeste do Ceará.",
      description: "Jericoacoara fica dentro de um Parque Nacional. É conhecida pela Pedra Furada, pelas lagoas da região e pelas condições para kitesurf e windsurf.",
      attractions: ["Pedra Furada", "Duna do Pôr do Sol", "Lagoa do Paraíso e Lagoa Azul", "Kitesurf e windsurf"],
      tips: ["Há taxa de turismo sustentável cobrada pelo município; confira o valor vigente.", "Aeroporto regional em Cruz (JJD) ou acesso terrestre a partir de Fortaleza."] },
    { slug: "paris", name: "Paris", region: "Île-de-France", country: "França", placeId: "paris", scope: "internacional",
      categories: ["cidades", "romanticas"], images: ["paris-02", "paris-01"], windowImage: "paris-02",
      summary: "Museus, cafés, bulevares e a Torre Eiffel iluminada à noite.",
      description: "Paris reúne alguns dos museus mais visitados do mundo, bairros para explorar a pé e passeios clássicos pelo Sena. Combina bem com outras cidades europeias em um mesmo roteiro.",
      attractions: ["Torre Eiffel", "Museu do Louvre", "Montmartre e Sacré-Cœur", "Passeio de barco pelo Sena", "Palácio de Versalhes"],
      tips: ["Confira exigências de documentação e seguro-viagem vigentes para a Europa.", "Museus concorridos pedem reserva de horário."] },
    { slug: "dubai", name: "Dubai", region: "Dubai", country: "Emirados Árabes Unidos", placeId: "dubai", scope: "internacional",
      categories: ["cidades", "familia"], images: ["dubai"], windowImage: "dubai",
      summary: "Arranha-céus, compras, praias urbanas e passeios pelo deserto.",
      description: "Dubai mistura arquitetura contemporânea, grandes centros de compras e experiências no deserto. Também é um ponto de conexão frequente para viagens à Ásia e às Maldivas.",
      attractions: ["Burj Khalifa", "Dubai Mall e Dubai Fountain", "Safári no deserto", "Dubai Marina", "Museum of the Future"],
      tips: ["Confira exigências de entrada e vestimenta em locais religiosos.", "Verões são muito quentes; considere a época na cotação."] },
    { slug: "maldivas", name: "Maldivas", region: "Oceano Índico", country: "Maldivas", placeId: "male", scope: "internacional",
      categories: ["praias", "romanticas"], images: ["bangalo-02"], windowImage: "bangalo-02",
      summary: "Atóis de água turquesa e bangalôs sobre o mar, ideais para lua de mel.",
      description: "As Maldivas são formadas por atóis no Oceano Índico. A chegada é pelo aeroporto de Malé, e o trajeto até cada resort costuma ser feito de lancha ou hidroavião.",
      attractions: ["Snorkel e mergulho em recifes", "Bangalôs sobre a água", "Passeios de barco ao pôr do sol", "Bancos de areia isolados"],
      tips: ["A imagem mostra um bangalô genérico criado por IA, não um resort específico.", "O traslado até o resort influencia bastante o custo final."] },
    { slug: "roma", name: "Roma", region: "Lácio", country: "Itália", placeId: "roma", scope: "internacional",
      categories: ["cidades", "romanticas", "familia"], images: [], windowImage: "nuvens-douradas",
      summary: "Dois mil anos de história a céu aberto, praças e uma gastronomia inesquecível.",
      description: "Roma permite caminhar entre ruínas da Antiguidade, igrejas barrocas e praças movimentadas. O Vaticano, vizinho à cidade, costuma entrar no mesmo roteiro.",
      attractions: ["Coliseu e Fórum Romano", "Vaticano: Basílica de São Pedro e Museus Vaticanos", "Fontana di Trevi", "Panteão", "Trastevere"],
      tips: ["Reserve horários para o Coliseu e os Museus Vaticanos.", "Confira exigências de documentação vigentes para a Europa."] },
    { slug: "nova-york", name: "Nova York", region: "Nova York", country: "Estados Unidos", placeId: "nova-york", scope: "internacional",
      categories: ["cidades", "familia"], images: [], windowImage: "nuvens-douradas",
      summary: "Museus, musicais da Broadway, parques e bairros com personalidade própria.",
      description: "Nova York reúne Manhattan, Brooklyn e outros distritos com museus de referência, gastronomia variada, compras e espetáculos.",
      attractions: ["Central Park", "Times Square e Broadway", "Estátua da Liberdade", "Ponte do Brooklyn", "Metropolitan Museum of Art e MoMA"],
      tips: ["Brasileiros precisam verificar a exigência de visto e o prazo de validade do passaporte.", "Há três aeroportos principais na região: JFK, LGA e EWR."] }
  ];

  const stays = [
    { slug: "resort-beira-mar", name: "Resort à beira-mar", category: "resort", setting: "litoral", image: "resort-03",
      description: "Exemplo de resort com piscina de frente para o mar, áreas de descanso e acesso à praia.", amenities: ["piscina", "vista para o mar", "restaurante", "acesso à praia"] },
    { slug: "bangalo-sobre-agua", name: "Bangalô sobre a água", category: "bangalo", setting: "ilha", image: "bangalo-02",
      description: "Exemplo de bangalô com deque sobre o mar, comum em destinos como as Maldivas.", amenities: ["vista para o mar", "deque privativo", "acesso ao mar"] },
    { slug: "pousada-tropical", name: "Pousada tropical", category: "pousada", setting: "litoral", image: "pousada",
      description: "Exemplo de pousada charmosa com jardim, varanda e clima intimista.", amenities: ["café da manhã", "jardim", "piscina"] },
    { slug: "chale-serra", name: "Chalé na serra", category: "chale", setting: "serra", image: "chale",
      description: "Exemplo de chalé de montanha com vista para o vale, ideal para o frio.", amenities: ["lareira", "vista para a montanha", "café da manhã"] },
    { slug: "suite-urbana", name: "Suíte de hotel urbano", category: "hotel", setting: "cidade", image: "suite",
      description: "Exemplo de suíte de hotel com vista da cidade e estrutura para negócios e lazer.", amenities: ["wi-fi", "café da manhã", "academia"] },
    { slug: "hotel-luxo", name: "Hotel de luxo", category: "luxo", setting: "cidade", image: "lobby",
      description: "Exemplo de hotel de alto padrão com lobby amplo, concierge e serviços exclusivos.", amenities: ["concierge", "spa", "restaurante", "wi-fi"] },
    { slug: "resort-borda-infinita", name: "Resort com piscina de borda infinita", category: "resort", setting: "litoral", image: "resort-01",
      description: "Exemplo de resort com piscina de borda infinita voltada para o pôr do sol.", amenities: ["piscina", "vista para o mar", "bar", "spa"] },
    { slug: "bangalo-praia", name: "Bangalô pé na areia", category: "bangalo", setting: "litoral", image: "bangalo-01",
      description: "Exemplo de bangalô com acesso direto à areia e deque com espreguiçadeiras.", amenities: ["acesso à praia", "vista para o mar", "deque privativo"] },
    { slug: "apartamento", name: "Apartamento por temporada", category: "apartamento", setting: "cidade", image: "",
      description: "Exemplo de apartamento com cozinha e mais espaço, bom para famílias e estadias longas.", amenities: ["cozinha", "wi-fi", "lavanderia"] },
    { slug: "hostel", name: "Hostel", category: "hostel", setting: "cidade", image: "",
      description: "Exemplo de hospedagem econômica com quartos compartilhados ou privativos.", amenities: ["wi-fi", "cozinha compartilhada"] }
  ];

  // included: null = modelo sem itens confirmados (definidos na cotação).
  // Para pacotes reais, cadastre { passagem: true, hospedagem: true, passeios: false, traslado: true, seguro: false }.
  const packages = [
    { slug: "nacional-nordeste", name: "Nordeste de praias", type: "nacional", image: "praia", destinations: ["jericoacoara", "fernando-de-noronha"], included: null,
      description: "Modelo de roteiro pelo litoral nordestino, combinando praias, dunas e lagoas." },
    { slug: "internacional-europa", name: "Europa clássica", type: "internacional", image: "paris-01", destinations: ["paris", "roma"], included: null,
      description: "Modelo de roteiro por cidades europeias, com tempo para museus, gastronomia e passeios a pé." },
    { slug: "familia-serra", name: "Férias em família na serra", type: "familia", image: "serra-02", destinations: ["gramado"], included: null,
      description: "Modelo de viagem com atrações para todas as idades e clima de montanha." },
    { slug: "lua-de-mel-maldivas", name: "Lua de mel nas Maldivas", type: "lua-de-mel", image: "bangalo-01", destinations: ["maldivas", "dubai"], included: null,
      description: "Modelo de lua de mel combinando bangalô sobre a água com uma parada em Dubai." },
    { slug: "aventura-lencois", name: "Aventura nos Lençóis", type: "aventura", image: "dunas-01", destinations: ["lencois-maranhenses"], included: null,
      description: "Modelo de roteiro com passeios de 4x4, barco e trilhas entre dunas e lagoas." },
    { slug: "luxo-dubai", name: "Dubai de alto padrão", type: "luxo", image: "dubai", destinations: ["dubai"], included: null,
      description: "Modelo de viagem com hotelaria de luxo, experiências privativas e compras." },
    { slug: "ferias-rio", name: "Férias no Rio", type: "ferias", image: "rio-01", destinations: ["rio-de-janeiro"], included: null,
      description: "Modelo de férias com praia, mirantes e passeios culturais na cidade." },
    { slug: "minas-historica", name: "Minas histórica", type: "nacional", image: "minas-historica", destinations: ["minas-gerais"], included: null,
      description: "Modelo de roteiro por cidades coloniais mineiras, com gastronomia e cultura." }
  ];

  // Serviços apresentados na seção institucional. Confirme com a agência antes de publicar.
  const services = [
    { title: "Atendimento próximo", text: "Você conversa com a equipe da agência para contar o que imagina para a viagem." },
    { title: "Planejamento do roteiro", text: "Organizamos datas, trechos e hospedagens de acordo com o seu perfil e orçamento." },
    { title: "Cotação personalizada", text: "Você recebe opções de passagens, hospedagens e pacotes antes de decidir qualquer coisa." },
    { title: "Suporte na decisão", text: "Tiramos dúvidas sobre documentação, melhor época e logística antes da compra." }
  ];

  // Depoimentos REAIS cadastrados no painel. Seção fica oculta enquanto vazio.
  const testimonials = [];

  // Promoções reais cadastradas no painel (oculto enquanto vazio).
  const promotions = [];

  return { places, destinations, stays, packages, services, testimonials, promotions, imageNote: IA };
})();

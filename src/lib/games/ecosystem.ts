import { defaultTradable } from "./labels";
import type { ChainAsset, ChainInfo, CoverGlyph, GameManifest } from "./types";

/**
 * Juegos del ecosistema Stellar que se pueden jugar en el navegador hoy.
 *
 * Fuentes: resultados oficiales de Stellar Hacks: ZK Gaming (feb 2026) vía la
 * API de Stellar Light, el directorio de ecosistema de lumenloop y GitHub.
 * Cada URL se verificó (HTTP 200 y headers de iframe) el 2026-11-28.
 *
 * Entran los ganadores, los títulos del ecosistema y las entradas del
 * hackathon con licencia abierta. Corren desde su propio sitio: el hub no
 * copia su código. Casi todos usan contratos de testnet, que se borran si la
 * red se reinicia; si un juego deja de andar, revisar acá primero.
 */

const ZK_GAMING = "Stellar Hacks: ZK Gaming";

type Spec = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genres: string[];
  url: string;
  controls?: string;
  author: string;
  authorUrl?: string;
  repo?: string;
  license: string;
  source: string;
  network: ChainInfo["network"];
  wallet: ChainInfo["wallet"];
  /** Por defecto, no se gasta nada. */
  spend?: ChainInfo["spend"];
  /** Por defecto, "prueba-zk" si el juego es del género ZK. */
  assets?: ChainAsset[];
  /**
   * Por defecto, `defaultTradable`: en testnet nada se puede vender; fuera de
   * testnet (o sin confirmar), un NFT o un token cuenta como negociable.
   */
  tradable?: boolean;
  features: string[];
  cover: { from: string; to: string; glyph: CoverGlyph; image?: string };
  featured?: boolean;
  embeddable?: boolean;
  releasedAt?: string;
  /** Si el juego pide girar el celular. Por defecto, cualquier orientación. */
  orientation?: GameManifest["orientation"];
};

function ecosystemGame(s: Spec): GameManifest {
  const assets: ChainAsset[] = s.assets ?? (s.genres.includes("ZK") ? ["prueba-zk"] : []);
  return {
    id: s.id,
    title: s.title,
    tagline: s.tagline,
    description: s.description,
    genres: s.genres,
    entry: s.url,
    controls: s.controls ?? "Seguí las instrucciones del juego.",
    orientation: s.orientation ?? "any",
    author: { name: s.author, url: s.authorUrl ?? (s.repo ? s.repo.split("/").slice(0, 4).join("/") : undefined) },
    license: s.license,
    licenseUrl: s.repo && s.license !== "Sin licencia publicada" ? s.repo : undefined,
    repoUrl: s.repo,
    websiteUrl: s.url,
    origin: "third-party",
    source: s.source,
    chain: {
      name: "Stellar",
      network: s.network,
      wallet: s.wallet,
      spend: s.spend ?? "none",
      assets,
      tradable: s.tradable ?? defaultTradable(s.network, assets),
      features: s.features,
    },
    sdk: false,
    achievements: [],
    cover: s.cover,
    featured: s.featured,
    embeddable: s.embeddable,
    releasedAt: s.releasedAt,
  };
}

export const ecosystemGames: GameManifest[] = [
  // ---------------------------------------------------------- ganadores y ecosistema
  ecosystemGame({
    id: "chickenz",
    title: "Chickenz",
    tagline: "Plataformas competitivo en tiempo real, con resultados probados en ZK.",
    description:
      "Partidas de plataformas 2D en tiempo real contra otro jugador. El resultado de cada partida se prueba con RISC Zero y se liquida en un contrato de Soroban, así nadie puede inventarse una victoria. Primer puesto de Stellar Hacks: ZK Gaming.",
    genres: ["Plataformas", "Multijugador", "ZK"],
    url: "https://chickenz.io",
    author: "Ash Francis",
    repo: "https://github.com/ashfrancis/chickenz",
    license: "MIT",
    source: `${ZK_GAMING}, 1er puesto`,
    network: "testnet",
    wallet: "required",
    features: ["Pruebas RISC Zero", "Resultados en Soroban"],
    assets: ["prueba-zk", "estado-onchain"],
    cover: { from: "#ff6b00", to: "#ffd166", glyph: "dash" },
    featured: true,
    embeddable: false,
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "xray-games",
    title: "xray.games",
    tagline: "Arcade donde tu habilidad queda probada on-chain.",
    description:
      "Juegos arcade con replays deterministas: tu partida se vuelve a ejecutar, se prueba con ZK y el puntaje queda registrado en Stellar. La tabla de posiciones no admite trampas. Segundo puesto de Stellar Hacks: ZK Gaming.",
    genres: ["Arcade", "ZK"],
    url: "https://xray.games",
    author: "Frédéric Rezeau",
    repo: "https://github.com/fredericrezeau/xray-games",
    license: "MIT",
    source: `${ZK_GAMING}, 2do puesto`,
    // Los puntajes se pueden mandar por el servidor del juego o firmar desde la
    // wallet del jugador; su README no dice quién paga la comisión de la red.
    // El recuadro lo avisa con la fila de "En la cadena" (prueba-zk).
    network: "mainnet",
    wallet: "optional",
    features: ["Replays deterministas", "Puntajes probados en ZK"],
    assets: ["prueba-zk", "estado-onchain"],
    cover: { from: "#0f172a", to: "#38bdf8", glyph: "grid", image: "https://xray.games/banner.png" },
    featured: true,
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "stellar-poker",
    title: "Stellar Poker",
    tagline: "Texas Hold'em con cartas privadas de verdad.",
    description:
      "Las cartas se mezclan entre varias partes y cada mano se prueba con ZK: nadie, ni siquiera el servidor, ve tus cartas. Se juega con fichas de testnet. Tercer puesto de Stellar Hacks: ZK Gaming.",
    genres: ["Cartas", "Multijugador", "ZK"],
    url: "https://stellarpoker.mcgee.cat",
    author: "Cat McGee",
    repo: "https://github.com/catmcgee/stellar-poker-cosnarks",
    license: "Sin licencia publicada",
    source: `${ZK_GAMING}, 3er puesto`,
    network: "testnet",
    wallet: "required",
    features: ["Mezcla multiparte", "Manos probadas en ZK"],
    cover: { from: "#064e3b", to: "#10b981", glyph: "cards" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "cosmic-coder",
    title: "Cosmic Coder",
    tagline: "Shooter de supervivencia con ranking probado en Groth16.",
    description:
      "Sobreviví oleadas en un shooter arcade. Las partidas rankeadas se prueban con Groth16 y entran a una tabla de posiciones on-chain. Conectá tu wallet desde la pantalla de título. Cuarto puesto de Stellar Hacks: ZK Gaming.",
    genres: ["Arcade", "Shooter", "ZK"],
    url: "https://klorenn.github.io/Cosmic-Coder-/",
    author: "Klorenn",
    repo: "https://github.com/Klorenn/Cosmic-Coder-",
    license: "Sin licencia publicada",
    source: `${ZK_GAMING}, 4to puesto`,
    network: "testnet",
    wallet: "optional",
    features: ["Pruebas Groth16", "Ranking on-chain"],
    assets: ["prueba-zk", "estado-onchain"],
    cover: { from: "#1e1b4b", to: "#a855f7", glyph: "dash", image: "https://klorenn.github.io/Cosmic-Coder-/og-image.png" },
    // En vertical muestra un cartel de "girá el dispositivo".
    orientation: "landscape",
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zkarcade",
    title: "Oppia zkArcade",
    tagline: "Wordchain y Batalla naval con pruebas ZK.",
    description:
      "Un arcade con dos juegos: Wordchain, de encadenar palabras, y Batalla naval con tableros ocultos que se verifican con conocimiento cero. Quinto puesto de Stellar Hacks: ZK Gaming.",
    genres: ["Puzzle", "ZK"],
    url: "https://oppia-zkarcade.vercel.app",
    author: "Oppia Software Labs",
    repo: "https://github.com/Oppia-Software-Labs/zkArcade",
    license: "MIT",
    source: `${ZK_GAMING}, 5to puesto`,
    network: "testnet",
    wallet: "optional",
    features: ["Tableros ocultos con ZK"],
    cover: { from: "#7c2d12", to: "#fb923c", glyph: "grid" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "kalien",
    title: "Kalien",
    tagline: "Asteroids determinista que mintea KALIEN.",
    description:
      "Un Asteroids clásico con física determinista. Tu puntaje se prueba con RISC Zero y mintea tokens KALIEN on-chain. Entrás con una passkey, sin instalar ninguna extensión.",
    genres: ["Arcade", "Shooter"],
    url: "https://kalien.xyz",
    author: "kalepail",
    repo: "https://github.com/kalepail/kalien",
    license: "Sin licencia publicada",
    source: "Directorio del ecosistema Stellar",
    network: "testnet",
    wallet: "required",
    features: ["Passkey smart account", "Pruebas RISC Zero", "Token KALIEN"],
    assets: ["prueba-zk", "token"],
    cover: { from: "#14532d", to: "#84cc16", glyph: "ship" },
  }),
  ecosystemGame({
    id: "cyberbrawl",
    title: "Cyberbrawl",
    tagline: "El juego de cartas on-chain de Litemint.",
    description:
      "Juego de cartas coleccionables con duelos en tiempo real y torneos. Las cartas son activos en Stellar mainnet: son tuyas y las podés intercambiar.",
    genres: ["Cartas", "Multijugador"],
    url: "https://cyberbrawl.io",
    author: "Litemint",
    authorUrl: "https://litemint.com",
    license: "Propietaria",
    source: "Directorio del ecosistema Stellar",
    network: "mainnet",
    wallet: "required",
    features: ["Cartas como activos de Stellar", "Torneos"],
    // Las cartas son activos de mainnet: se compran y se intercambian.
    spend: "optional",
    assets: ["nft"],
    tradable: true,
    cover: { from: "#0b1026", to: "#e11d48", glyph: "cards", image: "https://static.cyberbrawl.io/banner-01.png" },
    featured: true,
  }),
  ecosystemGame({
    id: "splicers",
    title: "Splicers",
    tagline: "Creá monstruos NFT y hacelos pelear.",
    description:
      "Combiná ADN para crear monstruos NFT generados con aleatoriedad verificable on-chain y llevalos a pelear. Primer puesto del Scaffold Stellar Hackathon.",
    genres: ["Estrategia", "Coleccionables"],
    url: "https://splicers.net",
    author: "Ash Francis",
    repo: "https://github.com/AshFrancis/splicers",
    license: "Apache-2.0",
    source: "Scaffold Stellar Hackathon, 1er puesto",
    network: "testnet",
    wallet: "required",
    features: ["NFT en Soroban", "Aleatoriedad verificable"],
    assets: ["nft", "estado-onchain"],
    cover: { from: "#3b0764", to: "#22d3ee", glyph: "shield" },
    embeddable: false,
  }),
  ecosystemGame({
    id: "kale-grab-rush",
    title: "Kale Grab Rush",
    tagline: "Agarrá todo el KALE que puedas antes de que se acabe el tiempo.",
    description:
      "Un arcade contra reloj con la temática de KALE, el token de proof-of-teamwork de Stellar. Cuarto puesto de Stellar Hacks: KALE x Reflector.",
    genres: ["Arcade"],
    url: "https://jdewbey.github.io/KaleGrabRush/",
    author: "JDewbey",
    repo: "https://github.com/JDewbey/KaleGrabRush",
    license: "Licencia propia (ver repo)",
    source: "Stellar Hacks: KALE x Reflector, 4to puesto",
    // chain/game-chain.js en su repo apunta a testnet (Networks.TESTNET y
    // soroban-testnet) pero los contratos son marcadores sin desplegar, y el
    // sitio publicado no deja ver a qué red se conecta. KALE es un token de
    // mainnet que se negocia en el DEX de Stellar: hasta confirmar la red,
    // cuenta como negociable y la ficha pide 18+. Mandar el puntaje cobra 1 KALE.
    network: "sin confirmar",
    wallet: "required",
    spend: "optional",
    features: ["Token KALE"],
    assets: ["token"],
    tradable: true,
    cover: { from: "#365314", to: "#bef264", glyph: "dash" },
  }),
  ecosystemGame({
    id: "zk-mastermind",
    title: "ZK Mastermind",
    tagline: "Adiviná el código: cada respuesta se prueba con ZK.",
    description:
      "El clásico de adivinar el código secreto. Quien lo arma se compromete con un hash y prueba cada respuesta con ZK, así no puede cambiar el código a mitad de partida. Hecho con Stellar Game Studio.",
    genres: ["Puzzle", "ZK"],
    url: "https://stellar-hacks-zk-gaming.vercel.app",
    author: "proofoftofu",
    repo: "https://github.com/proofoftofu/stellar-hacks-zk-gaming",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "optional",
    features: ["Stellar Game Studio", "Respuestas probadas en ZK"],
    cover: { from: "#1e3a8a", to: "#f472b6", glyph: "memory" },
    releasedAt: "2026-02-23",
  }),

  // ---------------------------------------------------------- más de ZK Gaming
  ecosystemGame({
    id: "lantern-chess",
    title: "Lantern Chess",
    tagline: "Ajedrez con niebla de guerra.",
    description: "Ajedrez con niebla de guerra: no ves todo el tablero del rival. Hecho para Stellar Hacks: ZK Gaming, donde el conocimiento cero es parte de la mecánica.",
    genres: ["Estrategia", "ZK"],
    url: "https://lanternchess.vercel.app",
    author: "0xZyrick",
    repo: "https://github.com/0xZyrick/fog-of-chess",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Niebla de guerra con ZK"],
    cover: { from: "#292524", to: "#fbbf24", glyph: "shield" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zk-seep",
    title: "ZK Seep",
    tagline: "El juego de cartas indio Seep, con pruebas Noir.",
    description: "Seep, el clásico de cartas de la India, con las manos ocultas y cada jugada probada con Noir.",
    genres: ["Cartas", "ZK"],
    url: "https://zk-seep.vercel.app",
    author: "Shreshtthh",
    repo: "https://github.com/Shreshtthh/Zk-Seep",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Pruebas Noir"],
    cover: { from: "#7f1d1d", to: "#fcd34d", glyph: "cards" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zk-uno",
    title: "zk-UNO",
    tagline: "Cartas de colores con manos ocultas de verdad.",
    description: "El juego de descartar cartas por color y número, con las manos ocultas: cada jugada se prueba sin mostrar el resto de tus cartas.",
    genres: ["Cartas", "Multijugador", "ZK"],
    url: "https://zk-uno-omega.vercel.app",
    author: "Suganthan96",
    repo: "https://github.com/Suganthan96/zk-UNO",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Manos ocultas con ZK"],
    cover: { from: "#991b1b", to: "#facc15", glyph: "cards" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zk-scotland-yard",
    title: "ZK Scotland Yard",
    tagline: "Escondete o cazá: la posición del prófugo es secreta.",
    description: "Un juego de mesa de persecución: uno se esconde y el resto lo caza. La posición del prófugo queda oculta y cada movimiento se prueba con ZK.",
    genres: ["Estrategia", "Multijugador", "ZK"],
    url: "https://zk-scottland-yard.vercel.app",
    author: "Philotheephilix",
    repo: "https://github.com/Philotheephilix/zk-scottland-yard",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Posiciones ocultas con ZK"],
    cover: { from: "#111827", to: "#60a5fa", glyph: "grid" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "veilstar-brawl",
    title: "Veilstar Brawl",
    tagline: "Peleas donde tu plan de 10 movimientos es secreto.",
    description: "Juego de pelea donde armás un plan de 10 movimientos que el rival no ve, protegido con pruebas ZK. Entrás con wallet o con passkey.",
    genres: ["Peleas", "ZK"],
    url: "https://veilstar-brawl.vercel.app",
    author: "nickyunstoppable",
    repo: "https://github.com/nickyunstoppable/Veilstar-Brawl",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Planes ocultos con ZK", "Passkey o wallet"],
    cover: { from: "#4c1d95", to: "#f43f5e", glyph: "sword" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zkombat",
    title: "ZKombat",
    tagline: "Pelea 1 contra 1 con anti-trampas ZK.",
    description: "Un juego de pelea uno contra uno donde las pruebas de conocimiento cero detectan las partidas manipuladas.",
    genres: ["Peleas", "Multijugador", "ZK"],
    url: "https://z-kombat.vercel.app",
    author: "osas2211",
    repo: "https://github.com/osas2211/ZKombat",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Anti-trampas ZK"],
    cover: { from: "#18181b", to: "#ef4444", glyph: "sword" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "alpha-duel",
    title: "AlphaDuel",
    tagline: "Duelo de adivinar palabras.",
    description: "Un duelo multijugador de adivinar palabras, hecho para Stellar Hacks: ZK Gaming.",
    genres: ["Puzzle", "Multijugador", "ZK"],
    url: "https://alpha-duel.vercel.app",
    author: "ChielokaCode",
    repo: "https://github.com/ChielokaCode/AlphaDuel",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Pruebas ZK"],
    cover: { from: "#0c4a6e", to: "#a3e635", glyph: "memory" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "battle-zero",
    title: "BattleZero",
    tagline: "Batalla naval con tableros que nadie puede espiar.",
    description: "La batalla naval de siempre, con tu tablero oculto y cada disparo respondido con una prueba ZK.",
    genres: ["Estrategia", "ZK"],
    url: "https://battle-zero.vercel.app",
    author: "Marvy247",
    repo: "https://github.com/Marvy247/BattleZero",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Tableros ocultos con ZK"],
    cover: { from: "#082f49", to: "#0ea5e9", glyph: "ship" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zk-throne",
    title: "zk-THRONE",
    tagline: "Multijugador con anti-trampas ZK.",
    description: "Un juego multijugador con anti-trampas basado en pruebas de conocimiento cero, hecho para Stellar Hacks: ZK Gaming.",
    genres: ["Estrategia", "Multijugador", "ZK"],
    url: "https://zk--throne.vercel.app",
    author: "theyuvan",
    repo: "https://github.com/theyuvan/zk-THRONE",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Anti-trampas ZK"],
    cover: { from: "#422006", to: "#eab308", glyph: "shield" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "stellar-explorer",
    title: "Stellar Explorer",
    tagline: "Exploración espacial con conocimiento cero.",
    description: "Un juego de exploración espacial con pruebas de conocimiento cero, hecho para Stellar Hacks: ZK Gaming.",
    genres: ["Exploración", "ZK"],
    url: "https://towa-hi.github.io/zk/",
    author: "towa-hi",
    repo: "https://github.com/towa-hi/zk",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "optional",
    features: ["Pruebas ZK"],
    cover: { from: "#020617", to: "#6366f1", glyph: "ship" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "case-closed",
    title: "Case Closed",
    tagline: "Misterio detectivesco con conocimiento cero.",
    description: "Resolvé un caso policial en un misterio con pruebas de conocimiento cero. Hecho con Stellar Game Studio para Stellar Hacks: ZK Gaming.",
    genres: ["Puzzle", "ZK"],
    url: "https://zk-detective.pages.dev",
    author: "julianclatro",
    repo: "https://github.com/julianclatro/Stellar-Game-Studio",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "optional",
    features: ["Stellar Game Studio", "Pruebas ZK"],
    cover: { from: "#1c1917", to: "#d6d3d1", glyph: "memory" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zkpoker",
    title: "zkPoker",
    tagline: "Póker sin crupier de confianza.",
    description: "Póker entre jugadores sin un crupier central: la mezcla y las manos se verifican con pruebas ZK. Hecho con Stellar Game Studio.",
    genres: ["Cartas", "Multijugador", "ZK"],
    url: "https://zkpoker.shikhar.xyz",
    author: "0xshikhar",
    repo: "https://github.com/0xshikhar/zkpoker",
    license: "MIT",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "optional",
    features: ["Stellar Game Studio", "Mezcla verificable"],
    cover: { from: "#052e16", to: "#22c55e", glyph: "cards" },
    releasedAt: "2026-02-23",
  }),
  ecosystemGame({
    id: "zero-trust",
    title: "Zero Trust",
    tagline: "Ciberseguridad: atacá y defendé con bots.",
    description: "Un juego de ciberseguridad de atacar y defender con bots, hecho para Stellar Hacks: ZK Gaming.",
    genres: ["Estrategia", "ZK"],
    url: "https://zerotrust.blockchaingods.io",
    author: "Blockchain Gods",
    repo: "https://github.com/Blockchain-Gods/zero-trust",
    license: "CC0-1.0",
    source: ZK_GAMING,
    network: "testnet",
    wallet: "required",
    features: ["Pruebas ZK"],
    cover: { from: "#0f172a", to: "#14b8a6", glyph: "shield" },
    releasedAt: "2026-02-23",
  }),
];

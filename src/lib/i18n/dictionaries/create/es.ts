import type { ClientId } from "@/lib/agents/clients";

/** La página /crear: hacer un juego con un agente. */
export const create = {
  metaTitle: "Hacé un juego con tu agente",
  metaDescription: "Escribí tu idea, copiá el pedido y dáselo a Claude, Codex o Gemini. El hub le pasa la guía, los recursos gratis, un juego de ejemplo y un revisor.",
  title: "Contale tu idea a un agente",
  lead: "Escribí qué juego querés, copiá el pedido y pegalo en Claude, Codex, Gemini o el que uses. El hub le pasa la guía, los recursos y un juego entero para mirar por dentro.",

  ideaLabel: "¿De qué va tu juego?",
  ideaPlaceholder: "Un farero que apaga tormentas a soplidos. Cada noche hay más viento.",
  ideaHint: "Si todavía no tenés una, dejalo vacío: tu agente te propone tres.",
  promptLabel: "El pedido para tu agente",
  copyPrompt: "Copiar el pedido",
  copy: "Copiar",
  copied: "Copiado",
  copyFailed: "No se pudo copiar. Seleccioná el texto y copialo a mano.",

  connectTitle: "Conectale el hub",
  connectBody: "Así tu agente usa las herramientas del hub directamente. No pide cuenta ni clave, y no se instala nada. Si no lo conectás, el pedido funciona igual en un agente que pueda leer páginas.",
  clientLabel: "Qué agente usás",
  otherClient: "Otro",
  clients: {
    "claude-code": ["Pegá esto en la terminal, en la carpeta donde vas a hacer el juego.", "Abrí Claude Code y pegá el pedido."],
    claude: ["En claude.ai o en la app, andá a Personalizar, Conectores.", "Tocá Agregar, conector personalizado, y pegá esta dirección.", "Elegí que no pide inicio de sesión y agregalo. En un plan de equipo, eso lo hace quien lo administra."],
    codex: ["Pegá esto en la terminal.", "Abrí Codex en la carpeta del juego y pegá el pedido."],
    gemini: ["Pegá esto en la terminal.", "Abrí Gemini CLI en la carpeta del juego y pegá el pedido."],
    vscode: ["En la carpeta del juego, guardá esto en un archivo llamado .mcp.json.", "Abrí el chat en modo agente y pegá el pedido."],
    other: ["Buscá en su configuración cómo sumar un servidor MCP por dirección (HTTP) y poné esta."],
  } satisfies Record<ClientId, string[]>,

  getsTitle: "Lo que recibe tu agente",
  gets: {
    guide: { title: "La guía", body: "Qué puede hacer un juego adentro del hub, cuánto puede pesar y qué hace que uno sea bueno." },
    directory: { title: (count: number) => `${count} recursos`, body: "Pantallas de OpenGame, íconos, sonidos, fuentes y herramientas de Blender. Cada uno con su licencia.", link: "Ver el directorio" },
    models: { title: "Modelos 3D y sonidos", body: "Busca modelos en el catálogo gratis de Polyfork y genera efectos de sonido: saltos, monedas, golpes.", link: "Buscar modelos" },
    characters: { title: "Personajes 3D animados", body: "Le explica cómo conectarse a la base de OpenGame, con más de 2.300 personajes gratis para tu juego, y cuáles entran en el hub.", link: "Ver los personajes" },
    starter: { title: "Un juego entero", body: "Apagón: cinco archivos chicos, sin nada que compilar, para mirar cómo está hecho.", link: "Jugar a Apagón" },
    check: { title: "Un revisor", body: "Antes de publicar, le dice qué se rompería en el hub: archivos que faltan, cosas que cargan de otro sitio, tamaños." },
    stellar: { title: "Puntajes en Stellar", body: "Si tu juego se puede repetir jugada por jugada, cómo hacer que un contrato compruebe el puntaje.", link: "Ver uno funcionando" },
  },

  thenTitle: "Del agente al hub",
  then: [
    { title: "Jugalo vos", body: "Tu agente te dice cómo abrirlo. Probalo en la compu y en el celular, y pedile cambios hasta que te guste." },
    { title: "Subí la carpeta", body: "En Publicar, con el nombre, las capturas y tu firma. Ahí dice si hoy se están recibiendo juegos." },
    { title: "Lo jugamos nosotros", body: "Una persona del hub lo revisa. Aparece cuando lo aprueba." },
  ],
  publishLink: "Ir a Publicar",
};

import type { Locale } from "@/lib/i18n/config";

/**
 * Las reglas para publicar, en lenguaje llano. BORRADOR: las tiene que aprobar
 * el dueño del hub (ver RULES_DRAFT en rules-version.ts). Van fuera del
 * diccionario porque las lee una sola página del servidor: no hace falta que
 * viajen con toda la aplicación.
 *
 * Un cambio acá lleva una fecha nueva en RULES_VERSION: es la que firma el autor.
 */
export type Rules = { title: string; intro: string; sections: { title: string; items: string[] }[] };

export const RULES: Record<Locale, Rules> = {
  es: {
    title: "Reglas para publicar un juego",
    intro: "Son pocas y están escritas para que se entiendan. Cuando firmás tu juego, aceptás esta versión de las reglas, y la fecha queda anotada con tu firma.",
    sections: [
      {
        title: "Qué podés publicar",
        items: [
          "Un juego que hiciste vos, o uno que tenés permiso para publicar.",
          "Un juego que corre entero en el navegador, con todo lo que necesita adentro de la carpeta.",
          "Demos, juegos cortos y proyectos en desarrollo, si se pueden jugar y la ficha lo dice.",
        ],
      },
      {
        title: "Qué no",
        items: [
          "Virus, minería de criptomonedas, programas para descargar o cualquier cosa que haga algo distinto de lo que dice.",
          "Anuncios, rastreadores, pagos, apuestas, tokens o NFT. Los juegos con cadena van por otro camino, en la sección Web3.",
          "Pedir contraseñas, frases de recuperación, documentos, teléfonos u otros datos personales.",
          "Contenido sexual con menores, en ninguna forma. Tampoco lo que incite al odio, a la violencia contra alguien o a hacerse daño.",
          "Hacerte pasar por otra persona, otro estudio o el propio hub.",
          "Usar nombres, personajes, música, gráficos o código de otros sin permiso.",
        ],
      },
      {
        title: "De quién es el juego",
        items: [
          "Tuyo. Publicarlo acá no nos da la propiedad ni la exclusividad: podés publicarlo también en otros lados y venderlo donde quieras.",
          "Nos das permiso, gratis y sin exclusividad, para alojarlo, mostrarlo y usar sus imágenes para presentarlo, sólo mientras esté publicado.",
          "Si usaste cosas de otras personas, respetás sus licencias y las nombrás en la ficha.",
        ],
      },
      {
        title: "Qué pasa cuando lo mandás",
        items: [
          "Un chequeo automático revisa los archivos, y después lo prueba una persona del hub. Hasta que lo apruebe no aparece en la tienda.",
          "Podemos no publicarlo. Si pasa, te decimos el motivo en Mis juegos y podés mandar otra versión.",
          "Cada versión nueva pasa por lo mismo. La publicada sigue andando mientras tanto.",
          "Probarlo no quiere decir que respondamos por él: el responsable de lo que publica es cada autor.",
        ],
      },
      {
        title: "Cómo se saca",
        items: [
          "Vos, cuando quieras, desde Mis juegos: firmás, y en unos minutos ya no se puede jugar. Borramos sus archivos. Alguna copia puede quedar hasta un mes en la caché de la red que los reparte.",
          "Nosotros, si rompe estas reglas, si alguien muestra que usa algo suyo sin permiso o si la ley nos obliga. Si el caso es grave, primero lo sacamos y después lo hablamos.",
          "Si creés que lo sacamos por error, respondé por el canal de bajas y avisos. Lo volvemos a mirar.",
          "El registro en Stellar no se borra: queda la huella de lo que firmaste, el nombre y tu cuenta. Los archivos, no.",
        ],
      },
      {
        title: "Lo que se ve y lo que guardamos",
        items: [
          "Es público: el nombre que pongas como autor, tu cuenta de Stellar, la ficha y los archivos del juego.",
          "No pedimos tu correo, tu nombre real ni ningún documento.",
          "El hub no le da al juego ningún dato de quien juega: ni su nombre ni su cuenta.",
        ],
      },
      {
        title: "Lo que conviene saber",
        items: [
          "El hub corre en la red de prueba de Stellar. Si la red se reinicia, las firmas se pierden y habría que volver a hacerlas.",
          "Es un servicio gratuito y puede cortarse. Guardá siempre tu propia copia del juego.",
          "Si estas reglas cambian, lo que ya publicaste sigue con las que aceptaste hasta que mandes una versión nueva.",
        ],
      },
    ],
  },
  en: {
    title: "Rules for publishing a game",
    intro: "There aren't many, and they're written to be understood. When you sign your game you accept this version of the rules, and its date is recorded with your signature.",
    sections: [
      {
        title: "What you can publish",
        items: [
          "A game you made, or one you have permission to publish.",
          "A game that runs entirely in the browser, with everything it needs inside the folder.",
          "Demos, short games and work in progress, as long as they can be played and the page says so.",
        ],
      },
      {
        title: "What you can't",
        items: [
          "Malware, cryptocurrency mining, programs to download, or anything that does something other than what it says.",
          "Ads, trackers, payments, gambling, tokens or NFTs. Games that use a blockchain go through a different path, in the Web3 section.",
          "Asking for passwords, recovery phrases, documents, phone numbers or other personal data.",
          "Sexual content involving minors, in any form. Nor anything that calls for hatred, violence against someone or self-harm.",
          "Pretending to be another person, another studio or the hub itself.",
          "Using other people's names, characters, music, graphics or code without permission.",
        ],
      },
      {
        title: "Who owns the game",
        items: [
          "You do. Publishing it here gives us neither ownership nor exclusivity: you can also publish it elsewhere and sell it wherever you like.",
          "You give us permission, free and non-exclusive, to host it, show it and use its images to present it, only while it's published.",
          "If you used things made by other people, you respect their licenses and name them on the page.",
        ],
      },
      {
        title: "What happens when you send it",
        items: [
          "An automatic check goes through the files, and then someone at the hub plays it. Until they approve it, it isn't in the store.",
          "We may decide not to publish it. If so, we give you the reason in My games and you can send another version.",
          "Every new version goes through the same steps. The published one keeps running in the meantime.",
          "Playing it doesn't mean we vouch for it: each author is responsible for what they publish.",
        ],
      },
      {
        title: "How it's taken down",
        items: [
          "By you, whenever you want, from My games: you sign, and within minutes it can no longer be played. We delete its files. Some copies can stay for up to a month in the cache of the network that delivers them.",
          "By us, if it breaks these rules, if someone shows that it uses something of theirs without permission, or if the law requires it. In a serious case we take it down first and talk about it afterwards.",
          "If you think we took it down by mistake, reply through the takedowns and notices channel. We'll look again.",
          "The record on Stellar can't be erased: the fingerprint of what you signed, the name and your account stay there. The files don't.",
        ],
      },
      {
        title: "What is shown and what we keep",
        items: [
          "Public: the author name you choose, your Stellar account, the game's page and its files.",
          "We don't ask for your email, your real name or any document.",
          "The hub gives the game no data about who plays it: neither their name nor their account.",
        ],
      },
      {
        title: "Good to know",
        items: [
          "The hub runs on Stellar's test network. If the network is reset, the signatures are lost and would have to be made again.",
          "It's a free service and it can go down. Always keep your own copy of the game.",
          "If these rules change, what you've already published stays under the ones you accepted until you send a new version.",
        ],
      },
    ],
  },
};

# Stellar Game Hub

[English](README.md)

Un hub de juegos web que es, él mismo, una web app. Abre juegos web (HTML5,
canvas, WebGL) adentro de la tienda, sin instalar nada, y ata tu perfil, tus
récords y tus logros a una cuenta del hub. Stellar es la capa de identidad: la
cuenta vive en Stellar, pero los juegos no tienen por qué tocar una cadena.

- **Juegos**: Descubrir, Explorar, Biblioteca y Ranking. Destacados con
  capturas reales, "Seguir jugando" y filas que no se repiten entre sí.
  Explorar busca por nombre, género o autor (sin distinguir tildes) y filtra
  por género y por "con ranking". El filtro queda en la URL.
- **Web3**: aparte, los juegos que tocan una cadena: `/web3` (Stellar, con el
  podio de ZK Gaming y filtros de wallet, red y gasto) y `/web3/otras-cadenas`.
  Cada ficha dice qué pide antes de jugar (ver "Juegos y Web3").
- **Desafío diario** (`/desafio`): un tablero de 2048 por día y por cuenta. Al
  terminar, un contrato de Stellar vuelve a jugar la partida y calcula el
  puntaje (ver "Desafío diario").
- **Launcher**: cada juego corre en un iframe aislado, con HUD de puntaje,
  reinicio y pantalla completa.
- **Cuenta**: entrás con una passkey (smart account, sin extensiones), con la
  Cosmos Pay Wallet o con cualquier wallet de Stellar (Varial, xBull, LOBSTR,
  Albedo, Hana...). Podés vincular tu perfil de Stellar Passport.
- **Juegos del ecosistema Stellar**: Runa, el podio de Stellar Hacks: ZK
  Gaming y más, cada uno corriendo desde su propio sitio.
- **PWA**: se instala como app, con íconos propios y un service worker que
  deja la tienda y tu biblioteca a mano aunque se corte la red.
- **Español e inglés**: cada página existe en `/es/...` y `/en/...`. Una URL sin
  prefijo abre en español si el visitante está en un país de habla hispana y
  en inglés en el resto; el selector ES/EN lo cambia y lo recuerda.

Corre en **testnet**. Nada de lo que hace esta versión usa dinero real.

En vivo: **https://stellargame.vercel.app**. Cada push a `main` despliega a
producción en Vercel.

Stack: Next.js 16 (App Router, Cache Components), React 19, Tailwind 4 y
TypeScript. Usa la tipografía del sistema de cada dispositivo, así que no
carga fuentes y el build no depende de ningún servicio externo.

## Diseño

El hub se ve y se usa como un launcher, y tiene que sentirse como una app:
fondo negro plano, la tipografía del sistema de cada dispositivo, superficies
sólidas (sin degradados, transparencias ni blur) y controles rectangulares.

- **Celular**: pantalla "Descubrir" con el destacado y listas de filas (ícono,
  título, autor y el botón `JUGAR`); la ficha de un juego abre con la captura
  a todo el ancho, el ícono y el título, y el botón de jugar ocupando el ancho.
- **Escritorio**: barra lateral con acceso rápido a lo último que jugaste,
  destacados con la lista al costado y carriles de cards verticales.

Los controles se definen **una sola vez** en
[`src/app/globals.css`](src/app/globals.css) y se usan por nombre:

| Clase | Para qué |
|---|---|
| `btn` + `btn-primary` | La acción principal de la pantalla: sólido, color de acento. |
| `btn` + `btn-secondary` | Acciones al lado de la principal: gris sólido. |
| `btn` + `btn-get` | El botón chico de las filas: borde fino y mayúsculas. |
| `btn` + `btn-ghost` | Acciones de barra. Tamaños `btn-sm`, `btn-lg`; `btn-icon`, `btn-block`. |
| `input`, `input-search`, `field-label` | Campo de texto con borde, la búsqueda y la etiqueta de un campo. |
| `tag` | Etiquetas de filtro; `aria-pressed="true"` las marca. |
| `tab` | Pestañas de la barra superior; `aria-current="page"` la activa. |
| `link`, `panel`, `infobox` | Links dentro de texto, cajas sólidas y cajas de datos con borde. |
| `title`, `heading`, `score` | Título de pantalla, título de sección y números. |

Un botón nuevo es una de esas variantes, no clases sueltas.

## Idiomas

- Textos de la interfaz: [`src/lib/i18n/dictionaries/es.ts`](src/lib/i18n/dictionaries/es.ts)
  y `en.ts`. TypeScript y un test exigen que tengan las mismas claves.
- Textos de los juegos: el catálogo se escribe en español y su versión en
  inglés (bajada, descripción, controles, logros, licencias) va al lado: en la
  ficha del juego, como `en`, o en [`src/lib/games/i18n.ts`](src/lib/games/i18n.ts)
  si el juego corre desde su propio sitio. Ahí están también los géneros y lo
  que se repite entre juegos. Un test falla si falta la entrada de un juego.
- Dentro del juego: el hub le pasa el idioma de la página, `?lang=es` o
  `?lang=en`, a todo juego que sirve él (`/games/...`). A los de otros sitios
  les abre su URL tal cual.
- Qué idioma abre: [`src/proxy.ts`](src/proxy.ts) redirige las URLs sin prefijo
  con `pickLocale` ([`src/lib/i18n/config.ts`](src/lib/i18n/config.ts)): primero
  la elección del selector (cookie `sgh_lang`), después el país que informa
  Vercel (`x-vercel-ip-country`), y si no hay país, el idioma del navegador.
  Las URLs con prefijo nunca redirigen, así los buscadores indexan los dos
  idiomas (cada página declara su `hreflang`).
- Links internos: usá `Link` de `@/components/i18n/Link`, que antepone el
  idioma actual.

## Correrlo

```sh
pnpm install
pnpm dev            # http://localhost:3000
pnpm build && pnpm start
```

Node 20 o más nuevo. Las variables son opcionales: sin `.env` usa los valores
de testnet que están en `.env.example`.

```sh
pnpm test           # tests (Vitest): catálogo, progreso, SDK y protocolo
pnpm check          # lint + tipos + tests + build, lo mismo que corre el CI
```

El CI (`.github/workflows/ci.yml`) corre `lint`, `typecheck`, `test` y `build`
en cada push a `main` y en cada pull request.

## Cómo sumar un juego

La tienda es sólo de juegos reales, cada uno corriendo desde su propio sitio
o, si es open source, alojado por el hub (ver "Juegos open source alojados").

¿Estás empezando un juego? La guía
[`docs/recursos-para-crear-juegos.md`](docs/recursos-para-crear-juegos.md) junta
33 recursos gratis (arte, UI, accesibilidad, easing, audio, shaders y un
pipeline 3D de Blender a glTF/Three.js), cada uno con el cómo usarlo para un
juego del hub y un checklist por etapa. La versión navegable está en `/recursos`
([datos en `src/lib/gamedev/resources.ts`](src/lib/gamedev/resources.ts)).

1. Agregá su manifiesto en [`src/lib/games/catalog.ts`](src/lib/games/catalog.ts)
   a través de su ficha, o en [`src/lib/games/ecosystem.ts`](src/lib/games/ecosystem.ts)
   si corre desde su propio sitio (ver "Dónde va cada ficha"): URL, título,
   géneros, portada (imagen, o dos colores y un glifo), autor, licencia, repo
   y, si el juego toca una cadena, su campo `chain` (ver "Juegos y Web3").
   Sumá también sus textos en inglés.
2. Listo. Aparece en la tienda con su página y su ruta `/play/<id>`.
3. Sacale capturas (ver abajo). Sin capturas usa su `cover.image` o una
   portada generada con sus dos colores y su glifo.

### Dónde va cada ficha

Los juegos propios y los que aloja el hub tienen **un archivo cada uno**:
`src/lib/games/fichas/<id>.ts`. Ahí va todo lo del juego, así dos ramas que
tocan juegos distintos no chocan:

- `game`: el manifiesto, en español.
- `en`: sus textos en inglés.
- `capture` (opcional): los pasos para sacarle capturas.

Los archivos compartidos sólo importan las fichas y fijan el orden del
catálogo. Una ficha nueva se suma en uno de ellos, una vez:

| Juego | Dónde se lista | Además |
|---|---|---|
| Propio | [`hub-games.ts`](src/lib/games/hub-games.ts) | |
| Open source alojado | [`open-source.ts`](src/lib/games/open-source.ts) | Su receta, `ports/web-imports/recipes/<id>.py` |
| Port web no oficial | [`ports.ts`](src/lib/games/ports.ts) | Su carpeta, `ports/<id>/` |
| De otro sitio | [`ecosystem.ts`](src/lib/games/ecosystem.ts), con el manifiesto entero | Sus textos en inglés, en [`i18n.ts`](src/lib/games/i18n.ts) |

### Capturas de los juegos

Las imágenes de la tienda son capturas reales de cada juego, guardadas en
`public/screens/<id>/`: `wide-1.jpg`, `wide-2.jpg`... (1280x720, la primera es
la portada) y `tall.jpg` (vista de celular).

```sh
pnpm exec playwright install chromium   # una sola vez
pnpm capture:screens                    # todos los juegos
pnpm capture:screens runa kalien        # sólo esos
pnpm screens:manifest                   # regenera src/lib/games/screens.json
```

`scripts/capture-screens.ts` abre cada juego con Playwright y, si el juego
tiene una receta, sigue sus pasos (tocar "jugar", apretar una tecla) para
llegar a una pantalla de juego de verdad. La receta es el `capture` de su ficha
o, en los juegos de otros sitios, su entrada en `RECIPES`, dentro del script.
Nunca conecta wallets ni firma nada. También deja `screens-report.json` con el status HTTP y si el sitio
prohíbe iframes, que sirve para detectar juegos caídos.

Sin instalar nada: el workflow **Capturas de los juegos** corre lo mismo en
GitHub Actions. Se dispara a mano o empujando una rama `screens/<nombre>`, y
commitea las capturas en esa rama para revisarlas antes de llevarlas a `main`.
Después de sumar, borrar o reordenar capturas, corré `pnpm screens:manifest`.

### Tráilers de los juegos

Cada juego nuestro o alojado tiene un tráiler de 12 a 20 segundos, sin sonido,
en `public/trailers/<id>/`: `trailer.webm` (VP9), `trailer.mp4` (H.264) y
`poster.jpg`, que es el primer cuadro. Son partidas de verdad: un robot abre el
juego, lo juega y lo graba. Rehacer uno es un comando:

```sh
pnpm trailers 2048                 # graba, arma y anota ese
pnpm trailers                      # todos los que tienen planos
pnpm trailers 2048 --shot tape     # vuelve a grabar un solo plano y rearma
pnpm trailers 2048 --cut           # rearma con lo ya grabado
pnpm trailers 2048 --preview       # sólo una tira de cuadros para mirarlo, sin publicar
pnpm trailers space-tokens --sound # la versión larga, con el sonido del juego
```

Los planos de cada juego están en
[`scripts/trailers/<id>.mjs`](scripts/trailers): qué se juega en cada uno,
cuánto dura, de qué color es la placa del final y el texto alternativo en los
dos idiomas. Un plano se escribe como lo haría una persona (tocar, apretar una
tecla, esperar):

```js
export const plan = {
  alt: { es: "Qué se ve...", en: "What you see..." },
  open: (k) => k.click(/^play$/i),            // una vez, al abrir el juego
  shots: [
    {
      name: "chase",
      seconds: 4,                             // lo que dura en el tráiler
      speed: 1.5,                             // opcional: más rápido que lo real
      crop: [0.2, 0.2, 0.6],                  // opcional: de cerca, [x, y, ancho]
      ready: (k) => k.sleep(3000),            // sin grabar, para llegar al momento
      play: (k) => k.press("ArrowRight", 4000), // esto se graba
    },
  ],
};
```

Mientras graba, el reloj del juego lo mueve el guion: avanza un cuadro, saca la
foto y avanza otro. Por eso el video sale a 30 cuadros parejos aunque la máquina
esté ocupada, y con la misma semilla sale la misma toma. Nunca conecta una
wallet ni firma nada, y los juegos con otra gente se graban sin servidor, para
que no aparezca nadie.

Los nuestros tienen además una versión de 30 a 45 segundos con sonido
(`full.webm`, `full.mp4` y `full.jpg`), con sus planos en `plan.full`. Suena lo
que suena el juego y nada más. Como el tiempo lo mueve el guion, no se puede
grabar del parlante: [`sound.mjs`](scripts/trailers/sound.mjs) le da al juego un
`AudioContext` que avanza con el mismo reloj que las fotos, así cada golpe cae
con su cuadro. El montaje empareja el volumen a -16 LUFS y funde los cortes.

Hacen falta Node 22 o más nuevo, un Chrome o Chromium y `ffmpeg`. Se eligen con
variables de entorno; sin ellas usa el Chromium de Playwright y el `ffmpeg` del
sistema:

| Variable | Qué es |
|---|---|
| `TRAILER_CHROME` | El ejecutable de Chrome. Con placa de video real, los juegos 3D salen mucho mejor. |
| `TRAILER_FFMPEG` | El ejecutable de `ffmpeg`, con `libvpx-vp9` y `libx264`. |
| `TRAILER_NODE`, `TRAILER_PLAYWRIGHT` | Con qué Node corre la grabación y de dónde toma Playwright. En WSL, los de Windows, así usa la placa. |
| `TRAILER_WORK` | Dónde deja los cuadros. En WSL, una carpeta de `/mnt/c`. |

Para un juego de la comunidad, un borrador con gestos genéricos sale sin
escribir nada, y sirve para ver cómo se ve y anotar sus planos:

```sh
pnpm trailers mi-juego --draft --title "Mi juego" --url https://mi-juego.example
```

En la tienda se usan con
[`<Trailer id mode="hover | view | click" />`](src/components/games/Trailer.tsx).
No baja nada hasta que el video va a verse; con movimiento reducido o ahorro de
datos espera a que se lo pidan; se puede pausar; y si falla, o el juego no
tiene tráiler, queda su captura. Los juegos de otros equipos no llevan tráiler:
el hub sólo los enlaza.

### Juegos open source alojados

Los juegos open source que ya son web (2048, Panal, A Dark Room, Evolve,
Particle Clicker, Cuatro en línea, los rompecabezas de Simon Tatham y
Neverball) los sirve el hub desde `public/games/<id>/`. Cada uno tiene su
ficha (`src/lib/games/fichas/<id>.ts`) y su receta
(`ports/web-imports/recipes/<id>.py`). Los copia
[`ports/web-imports/import.py`](ports/web-imports/import.py) desde un clon del
original en un commit exacto, fuera del repo (`/root/hub-src/<carpeta>`):

```sh
python3 -I ports/web-imports/import.py all      # o un id
```

El script copia sólo lo que se sirve y las licencias, saca analytics,
anuncios y links a tiendas, aplica los cambios de nombre que pidió la
investigación (Hextris va como "Panal", c4 como "Cuatro en línea") y deja en
cada carpeta `UPSTREAM.txt` (repositorio, commit, licencias, cambios) y
`hub-changes.patch` (el diff exacto). Cada cambio tiene que coincidir una sola
vez con el original, o el script corta. Una receta nueva no se anota en ningún
lado: el script lee la carpeta. Lo que comparten está en
[`common.py`](ports/web-imports/common.py).

2048 es el que más cambió: el clásico sigue con las reglas originales, y la
pantalla, el Desafío diario y la repetición son archivos del hub que viven en
[`ports/web-imports/extra/2048/`](ports/web-imports/extra/2048). Se editan ahí
y se rehace el build; un test avisa si alguien los tocó en `public/`.

Todos cargan primero [`/sdk/hosted-shim.js`](public/sdk/hosted-shim.js). Sin
origen de juegos separado el iframe corre con origen opaco, y ahí
`localStorage`, las cookies, los `Worker` y los pedidos de jQuery fallan: el
shim pone el storage en memoria y arregla lo demás, así el juego anda aunque
la partida no quede guardada al recargar (la ficha lo dice en "Partidas"). Con
origen de juegos, como en producción, no toca nada.

Para capturarlos, un servidor local de `public/`:

```sh
python3 -m http.server 4441 --bind 127.0.0.1 --directory public &
CAPTURE_BASE_URL=http://127.0.0.1:4441 pnpm capture:screens 2048 panal
```

### Ports web no oficiales

Hex-a-hop, Passage y Pingus sólo salían para escritorio: los compilamos a web
con Emscripten, en un solo hilo (sin SharedArrayBuffer ni COOP/COEP). Los
builds están en `public/games/<id>/` y sus fichas, con `origin: "port"`, en
`src/lib/games/fichas/<id>.ts`. La página del juego y /creditos dicen "Port web
no oficial".

En [`ports/<id>/`](ports/README.md) va sólo lo que hace falta para rehacer
cada build: el script, los parches, el shell, el pre.js y `UPSTREAM.txt` con
el commit exacto del original. El código del original no se sube: la ficha
enlaza su commit exacto y la carpeta `ports/<id>/` fija en un commit del hub
(decisión del dueño, 2026-12-18). `ports/install-port.sh <id> <dist>` copia
un build nuevo al hub.

Guardan en IndexedDB, así que las partidas quedan entre visitas sólo con el
origen de juegos. Sin él se juegan igual, con origen opaco y sin guardar.
Los borradores de aviso a cada proyecto original están en
[`docs/ports-avisos.md`](docs/ports-avisos.md).

### Conectar un juego alojado (idioma, puntaje y logros)

El idioma ya le llega a todo juego alojado: es el `?lang=es|en` de su URL. Si
el juego no lo lee, no cambia nada.

El puntaje y los logros van por el [SDK del hub](#sdk-del-hub-opcional). Un
build de terceros (open source alojado o port) no puede usarlo hasta que su
ficha lo habilita, porque al abrirse el juego recibe el nombre y la dirección
pública del jugador. Para conectar uno, en un PR propio:

1. **El build.** Sumale `<script src="/sdk/hub-sdk.js"></script>` y las
   llamadas a `StellarHub` (`score`, `gameOver`, `submit`, `achievement`). No se
   edita a mano en `public/games/<id>/`: el cambio va en su receta
   (`ports/web-imports/recipes/<id>.py`) o en su carpeta `ports/<id>/`, y se
   rehace el build. Así queda en `hub-changes.patch` o en los parches.
2. **La ficha**, `src/lib/games/fichas/<id>.ts`:
   - `sdk: true` y `hostedSdk: true`. Van los dos: con `sdk` solo, el juego
     sigue sin recibir ni mandar nada, y un test lo marca.
   - `maxScore`: el puntaje más alto posible, o uno que nadie pueda pasar. El
     ranking rechaza los que lo superen.
   - `achievements`, con los mismos ids que manda el juego, y sus textos en
     inglés en `en.achievements`.
3. **El PR** dice qué datos del jugador recibe el juego y para qué los usa.

Los habilitados son las fichas con `hostedSdk`; no hay otra lista que tocar.
Las comprobaciones de los mensajes son las mismas para todos (ver
"Aislamiento"): sólo cuentan los de la ventana de ese iframe y desde el origen
esperado.

### Juegos de otros sitios

Los juegos del ecosistema viven en [`src/lib/games/ecosystem.ts`](src/lib/games/ecosystem.ts):
`entry` es la URL del juego y el hub lo abre desde su propio sitio, sin copiar
su código. Si el sitio prohíbe iframes (`X-Frame-Options` o CSP
`frame-ancestors`), se marca `embeddable: false` y el launcher ofrece abrirlo
en una pestaña nueva. Antes de sumar uno, chequeá esos headers.

Casi todos usan contratos de testnet: si la red se reinicia, un juego puede
cargar pero dejar de andar.

### Juegos y Web3: dos secciones

Cada juego va en una sola sección, según lo que hace el juego mismo:

- **Juegos** (Descubrir, Explorar, Biblioteca, Ranking): el juego no toca
  ninguna cadena. Puede usar el SDK del hub para puntajes y logros: el perfil y
  los rankings son una capa del hub, no del juego.
- **Web3** (`/web3` para Stellar, `/web3/otras-cadenas` para el resto): el
  juego conecta una wallet, usa tokens o NFTs, cobra en cripto, verifica
  pruebas on-chain o guarda estado on-chain.

Lo decide el campo `chain` del manifiesto (`section(g)` en
[`src/lib/games/labels.ts`](src/lib/games/labels.ts)): con `chain`, Web3; sin
`chain`, Juegos. `origin` dice sólo quién hizo el juego (`original`, `port`,
`third-party` o `community`). Los campos de `chain`:

- `name`: `"Stellar"` o el nombre de otra cadena.
- `network`: `testnet`, `mainnet` o `sin confirmar`.
- `wallet`: `required`, `optional` o `none`.
- `spend`: si se gasta cripto: `none`, `optional` o `required`.
- `assets`: `nft`, `token`, `pagos-cripto`, `prueba-zk`, `estado-onchain`.
- `tradable`: si los activos se pueden vender fuera del juego.
- `features`: qué hace on-chain. Los textos en inglés (`features` en la ficha
  o en `i18n.ts`) van en el mismo orden.
- `blockedRegions`: países (ISO 3166-1) donde no se ofrece, si hace falta.

Cada ficha Web3 muestra un recuadro fijo "Antes de jugar", armado desde
`chain`: cadena, red, wallet, gasto, NFTs o tokens, que las transacciones no se
revierten y que no hay promesas de ganancia. Antes de abrir un juego Web3 por
primera vez, el launcher muestra un aviso que se recuerda en el navegador; si
el juego no corre en testnet y tiene activos negociables o gasto
(`needsAgeGate`), pide confirmar 18+. Las cards de Juegos no hablan de cadenas.
En ningún texto se habla de ganar plata.

Los ports open source llevan además `port` (`upstreamUrl`, `codeLicense`,
`assetsLicense`, `sourceUrl`). Con licencia GPL o AGPL, `sourceUrl` (el código
exacto del build) es obligatorio, y un test lo exige.

Los juegos de otras cadenas (Ronin, Polygon, Starknet, Base, Hive, Solana)
viven en [`src/lib/games/other-ecosystems.ts`](src/lib/games/other-ecosystems.ts).
Siempre se abren en su sitio (`embeddable: false`), no usan el SDK y no
aparecen en Juegos, en la búsqueda general, en los rankings ni entre los
destacados. Antes de sumar uno, confirmá que el juego sigue en línea y en qué
cadena está: estos proyectos migran seguido.

`/web3/otras-cadenas` (antes `/otros-ecosistemas`, que redirige para siempre)
tiene dos partes:

- Los **elegidos a mano** de `other-ecosystems.ts`, con ficha y capturas.
- Un **directorio** que arma `scripts/scrape-web3-games.ts` a partir de datos
  que sus dueños publican para reutilizar: el directorio de Base, el registro
  de protocolos de Monad, los presets de Cartridge (Starknet) y la categoría
  Gaming de la API abierta de DefiLlama. No se raspa el HTML de ningún sitio.
  De cada proyecto se guarda sólo nombre, URL y cadena, se sacan los que ya
  están en el catálogo y los sitios que no responden, y el resultado queda en
  `src/lib/web3-directory/directory.json`. Para sumar una fuente: un lector en
  `src/lib/web3-directory/parse.ts` (con su test) y su entrada en `SOURCES`.

### Crear un juego propio (con referencias de interfaz)

Para hacer un juego nuevo con un agente, el repo trae dos cosas:

- [`.mcp.json`](.mcp.json) registra el servidor MCP de la
  [OpenGame Game UI Database](https://opengame.io/gui)
  (`https://gui.opengame.io/mcp`): más de 1.500 sets de interfaces de juego
  completas (título, HUD, pausa, inventario, resultados, ajustes...), cada uno
  en un solo estilo. Claude Code lo ofrece al abrir el repo; hay que aprobarlo
  una vez.
  También registra la [Game Character Database](https://opengame.io/gcd)
  (`https://characters.opengame.io/mcp`): personajes 3D con esqueleto y
  animaciones. Cómo usarla y qué no permite su licencia está en
  [`AGENTS.md`](AGENTS.md).
- La skill [`crear-juego`](.claude/skills/crear-juego/SKILL.md) guía el
  proceso: concepto, un set de OpenGame como dirección visual, el build en
  `public/games/<id>/` con el shim y el SDK, el manifiesto, las capturas y
  `pnpm check`.

Las pantallas de OpenGame son referencias generadas con IA, de uso libre
salvo revenderlas ([licencia](https://github.com/opengamehq/game-ui-database/blob/main/LICENSE.md)).
Cada set está inspirado en un juego real: no se copian sus nombres, logos ni
personajes.

Sin token se puede buscar y ver todo. El token de OpenGame sólo hace falta
para leer la biblioteca guardada en opengame.io, y nunca va en el repo. Se
configura en el scope local, con el mismo nombre para reemplazar al del
proyecto:

```sh
claude mcp add --transport http --scope local opengame-gui https://gui.opengame.io/mcp \
  --header "Authorization: Bearer <token>"
```

## SDK del hub (opcional)

Un juego que quiera reportar puntajes y logros incluye una línea:

```html
<script src="https://stellargame.vercel.app/sdk/hub-sdk.js"></script>
```

y usa `window.StellarHub`:

```js
StellarHub.onInit(({ player }) => {
  // player.name, player.address (null si juega como invitado)
});
StellarHub.score(120);               // puntaje en vivo, se ve en el HUD
StellarHub.gameOver(120);            // fin de partida: guarda el récord
StellarHub.submit(120);              // guarda el récord sin terminar la partida
StellarHub.achievement("score-500"); // id declarado en el manifiesto
```

Un juego con partidas verificadas ([`docs/verified-runs.md`](docs/verified-runs.md))
recibe además `daily` y `replay` en `onInit` (cada uno, o null) y manda la
partida entera al terminar. Si el tablero no estaba listo, `daily` llega null y
`onInit` se vuelve a llamar cuando está. Hoy lo usa 2048:

```js
StellarHub.onInit(({ daily, replay }) => {
  // daily: { day, seed, closesAt }, el tablero de hoy de este jugador
  // replay: { seed, moves, count, player }, una partida para volver a ver
});
StellarHub.submitRun({ day, moves, count, score }); // moves: los bytes, o su base64url
StellarHub.onVerified(({ day, score }) => {});       // el contrato confirmó esa partida
```

Si el juego se abre fuera del hub, todas las llamadas son no-ops: el mismo
build sirve suelto o embebido. Los logros que no estén en el manifiesto se
ignoran. Con `sdk: true` en el manifiesto, el launcher muestra el puntaje y el
récord, y el juego entra al [ranking](#rankings). Un build de terceros que
sirve el hub necesita además `hostedSdk: true` (ver "Conectar un juego
alojado").

El SDK es un envoltorio fino sobre `postMessage`. Un juego que prefiera no
cargar un script de otro dominio puede hablar el protocolo directo
(`src/lib/hub-protocol.ts`), mandándole a `window.parent`:

| Mensaje | Cuándo |
|---|---|
| `{ type: "sgh:ready" }` | Al arrancar. El hub contesta `{ type: "sgh:init", player, gameId }`. |
| `{ type: "sgh:score", value }` | Puntaje en vivo. |
| `{ type: "sgh:gameover", score }` | Fin de partida: guarda el récord. |
| `{ type: "sgh:record", score }` | Guarda el récord sin terminar (juegos sin "game over"). |
| `{ type: "sgh:achievement", id }` | Un logro declarado en el manifiesto. |
| `{ type: "sgh:run", day, moves, count, score }` | La partida del día terminada, para verificarla (ver `docs/verified-runs.md`). |

Así están conectados los tres juegos propios: Space Tokens (`src/hub.ts`),
Human vs Bots (`demo/human-vs-bots/hub-bridge.js`) y Katsociety (`js/hub.js`),
cada uno en su repo. Los tres mandan mensajes sólo si la página que los
embebe es el hub.

### Aislamiento

Los builds alojados que se cargan desde el propio hub (sin origen de juegos)
usan `sandbox="allow-scripts allow-pointer-lock"`, **sin** `allow-same-origin`:
corren con origen opaco aunque estén en el mismo dominio, así que no pueden leer el storage, la sesión ni la wallet del hub.
Por ese origen opaco, `/games/*` y `/sdk/*` se sirven con CORS abierto (son
assets estáticos y públicos). En producción se cargan desde el origen de
juegos (ver abajo), que es otro sitio.

Los juegos de otros dominios sí llevan `allow-same-origin`, que para ellos
significa su propio origen: conservan su storage, su login y sus wallets, y
siguen sin acceso al hub. También pueden abrir popups (wallets web) y usar
passkeys. En todos los casos el launcher acepta mensajes sólo de la ventana de
ese iframe.

### Origen de juegos (para que los builds alojados guarden)

Con origen opaco, un build alojado no puede usar `localStorage` ni
`IndexedDB`, que es donde guardan casi todos los ports (Godot, Emscripten,
love.js, pygbag). La salida es servir `public/games/` desde **otro sitio**, y
ahí sí darle `allow-same-origin`: ese permiso vale para el origen de los
juegos, no para el del hub, así que guarda sus partidas y sigue sin ver la
sesión del jugador.

**Producción ya lo usa:** los builds se cargan desde
`https://sgh-juegos.vercel.app`.

- `NEXT_PUBLIC_GAMES_ORIGIN=https://<otro-sitio>`: los builds alojados
  (`entry` en `/games/<id>/...`) se cargan desde ese origen, con el perfil
  `hosted-origin` (ver [`frame-policy.ts`](src/lib/games/frame-policy.ts)).
  El origen entra solo en el `frame-src` de la CSP del hub, y el
  `frame-ancestors` de `/games/` pasa a listar los orígenes del hub (las dos
  cosas en Report-Only).
- Sin la variable (desarrollo local, por ejemplo) los builds se cargan del
  hub, con origen opaco, y no guardan.
- `NEXT_PUBLIC_HUB_ORIGINS`: si el hub tiene un dominio propio además de
  `stellargame.vercel.app`, tiene que estar acá (separados por coma). Con esa
  lista se arma el `frame-ancestors` de `/games/` (quién puede embeber los
  builds) y se aceptan los puntajes. Un dominio del hub que falte queda
  bloqueado cuando la CSP deje de ser Report-Only.
- **Partidas compartidas entre juegos (pendiente de decisión del dueño):**
  todos los builds alojados comparten un solo origen de juegos, así que
  cualquiera de ellos puede leer y pisar el `localStorage` y el `IndexedDB`
  de los otros. No pueden ver nada del hub. Si hace falta aislarlos, la
  salida es un origen por juego (por ejemplo, un subdominio por juego en un
  dominio aparte del hub), y eso queda para más adelante.

Tiene que ser otro **sitio**, no sólo otro subdominio del mismo sitio.
`vercel.app` está en la Public Suffix List, así que cada `*.vercel.app` es un
sitio distinto: `sgh-juegos.vercel.app` y `stellargame.vercel.app` no
comparten nada. Dos formas de armarlo (`sgh-juegos.vercel.app` se comporta
como la primera: fuera de `/games/` y `/sdk/` redirige al hub):

1. **Un alias del mismo proyecto** (lo más simple). En Vercel, Settings ->
   Domains del proyecto del hub, sumar un dominio `*.vercel.app` libre (acá,
   `sgh-juegos.vercel.app`) y poner
   `NEXT_PUBLIC_GAMES_ORIGIN=https://sgh-juegos.vercel.app` en Production. Es
   el mismo deploy con otro nombre. En ese dominio se sirven sólo `/games/`
   y `/sdk/`: cualquier otra ruta, también `/api/*`, `/_next/*`, `sw.js`,
   `robots.txt` y el sitemap, redirige al hub con un 308. Lo hace
   `redirects()` de [`next.config.ts`](next.config.ts) con una regla por host
   (ver [`src/lib/routing.ts`](src/lib/routing.ts)), que corre antes del
   proxy y de los archivos estáticos; el proxy repite el chequeo para las
   páginas. Así ningún build alojado, que ahí corre con `allow-same-origin`,
   puede llamar a la API del hub como si fuera el hub ni registrar un service
   worker para todo el dominio. Además `POST /api/rankings` rechaza cualquier
   pedido al host de juegos o con `Origin` de juegos. Lo único del hub que
   sigue respondiendo en ese dominio son los archivos de `/_next/static/`:
   Next los sirve antes de cualquier redirección, y el matcher del proxy no
   puede depender del host. Son JavaScript y CSS públicos e inmutables, sin
   acceso a nada. Las bajas (ver abajo) valen en los dos dominios porque es
   el mismo proxy.
2. **Un proyecto aparte**, del mismo repo, para separar también los deploys.
   Tiene que servir `public/games/` con las mismas reglas: la misma lista de
   bajas (conectando el mismo store de Blob) y las mismas variables. La forma
   más corta es que sea este mismo código desplegado otra vez, con
   `NEXT_PUBLIC_GAMES_ORIGIN` apuntando a su propio dominio.

Ojo con los previews: `NEXT_PUBLIC_GAMES_ORIGIN` se fija en el build, así que
un preview que la tenga carga los builds desde el origen de producción. Para
probar un build nuevo en un preview, dejá la variable sólo en Production.

**Probarlo en local** (sin crear nada): el origen de juegos tiene que tener
otro nombre que el del hub, porque `localhost` y `127.0.0.1` cuentan como el
hub. Chrome resuelve cualquier `*.localhost` a la máquina local. Con un
origen de juegos local, el `frame-ancestors` de `/games/` suma
`http://localhost:*` y `http://127.0.0.1:*`:

```sh
python3 -m http.server 4431 --bind 127.0.0.1 --directory public &
NEXT_PUBLIC_GAMES_ORIGIN=http://juegos.localhost:4431 NEXT_PUBLIC_SGH_DEV_GAMES=1 pnpm build
pnpm start -H 127.0.0.1 -p 4430
# abrir http://127.0.0.1:4430/es/play/_savecheck
```

`NEXT_PUBLIC_SGH_DEV_GAMES=1` suma al catálogo "Prueba de guardado"
(`public/games/_savecheck/`), que escribe y lee un contador en
`localStorage` y en `IndexedDB` adentro del iframe: con el origen de juegos
dice "guarda"; sin la variable, "no puede guardar", y el resto del hub sigue
igual. Esa página nunca entra al catálogo de producción, y sin la variable
el proxy responde 404 a todo `/games/_*`: el archivo está en `public/`, pero
no se sirve en el origen del hub.

## Desafío diario

Un tablero de 2048 por día. Las reglas, los contratos y los mensajes entre el
juego y el hub están en [`docs/verified-runs.md`](docs/verified-runs.md); acá va
lo que hace el hub:

1. **Reparte el tablero.** `/desafio/jugar` lee del contrato la semilla de esa
   cuenta y ese día, y se la pasa al juego. Si nadie jugó todavía, el hub abre el
   día solo, apenas entra alguien con cuenta: no hace falta firmar, y mientras
   tanto se puede practicar. Un invitado también puede practicar, pero se le avisa
   antes que ese tablero no es de su cuenta y no se va a poder verificar.
2. **Vuelve a jugar la partida** con el motor compartido
   ([`engine-2048.js`](src/lib/replay/engine-2048.js)) antes de pedir nada. El
   puntaje que dice el juego no se usa, y la partida (`sgh:run`) se acepta sólo de
   un build alojado con `sdk` y `hostedSdk`, para el tablero que este mismo
   launcher repartió.
3. **La guarda en el dispositivo** ([`runs.ts`](src/lib/daily/runs.ts)) hasta que
   se verifica o vence su día, aunque se cancele la firma o se corte la red.
4. **La verifica con una sola firma.** Antes de pedirla compara, byte a byte,
   que la autorización sea sólo para `submit` con esa partida y sin llamadas
   adentro ([`arcade-auth.ts`](src/lib/stellar/arcade-auth.ts)).
5. **Muestra lo que dice el contrato**: el puntaje sale del evento que publicó la
   transacción, y la tabla, las repeticiones y el perfil se leen sin firmar.

Las direcciones van en
[`src/lib/stellar/arcade.testnet.json`](src/lib/stellar/arcade.testnet.json). Con
`null` la función está apagada: no aparece en la tienda ni en el menú, y
`/desafio` lo dice.

### Quién paga la comisión

- **Con wallet** (`G...`): el jugador firma la transacción y paga con sus monedas
  de testnet. Si la cuenta todavía no existe, se le ofrece activarla con
  Friendbot.
- **Con passkey** (`C...`): el jugador no paga. Firma `execute` de su propia
  cuenta, que llama a `submit`: es la única forma que acepta el relayer público.
  Su [código](https://github.com/stellar/smart-account-kit/tree/main/relayer-proxy)
  admite sólo llamadas a la smart account, hasta 0,1 XLM de recursos, 10 pedidos
  por minuto por IP, y sólo desde los sitios de su lista.
- **Si el relayer no la acepta**, paga una cuenta descartable: se crea en la
  memoria de la página, la fondea Friendbot y desaparece al cerrarla. No se guarda
  ninguna clave y no se vuelve a pedir la firma
  ([`payer.ts`](src/lib/stellar/payer.ts)). La misma salida vale para crear la
  cuenta con passkey.

Abrir el día no necesita la autorización de nadie, y el relayer público rechaza los
pedidos sin autorizaciones: lo paga siempre la cuenta descartable. Si Friendbot no
responde, a quien entró con una wallet se le ofrece pagarlo con una firma.

En mainnet no hay Friendbot: ahí hace falta un relayer propio, con
`NEXT_PUBLIC_SAK_RELAYER_URL`.

### Probarlo sin contratos

Un arcade falso, en memoria, muestra todos los estados sin red:

```sh
NEXT_PUBLIC_SGH_FAKE_ARCADE=1 NEXT_PUBLIC_SGH_DEV_GAMES=1 pnpm dev
# abrir http://localhost:3000/es/desafio
```

En la consola, `localStorage["sgh:arcade-falso"] = "cancelled"` (o cualquier otro
código de `ARCADE_ERRORS`, `"unopened"`, `"unopened-wallet"`, `"empty"` u
`"offline"`) elige qué sale
mal. Sólo existe en desarrollo: un build de producción no lo incluye, y
`pnpm check` termina revisándolo en los archivos ya compilados. Si 2048 no está
habilitado, se juega con una página de prueba que habla el mismo protocolo
(`public/games/_diario/`).

## Rankings

Cada juego con `sdk: true` tiene una tabla con el mejor puntaje de cada
jugador. `/ranking` muestra esa tabla por juego, una por categoría y una
general. Las dos últimas no se guardan: se calculan sumando los puntos que da
el puesto en cada juego (100 al primero, 80 al segundo, 65 al tercero…), que
es la forma de comparar puntajes de juegos distintos.

- **Quién aparece:** quien juega con una cuenta (wallet o passkey). Como
  invitado el récord queda sólo en el dispositivo.
- **Dónde se guarda:** un JSON por juego en un store privado de Vercel Blob
  (`BLOB_READ_WRITE_TOKEN`). Cada escritura es condicional (ETag), así dos
  partidas que terminan a la vez no se pisan. Sin la variable (desarrollo
  local, tests) las tablas viven en memoria.
- **API:** `GET /api/rankings?juego=<id>`, `?genero=<género>` o sin
  parámetros (general); `POST /api/rankings` con `{ gameId, score, address, name }`.
- **Límites:** los puntajes los reporta el navegador del jugador, así que
  esto es un ranking de testnet, sin premios. Se valida que el juego use el
  SDK, que el puntaje entre en el `maxScore` del manifiesto y que la dirección
  sea una cuenta de Stellar.
- **Verificados aparte:** `/ranking?verificado=1` muestra la tabla del
  [Desafío diario](#desafío-diario), que calcula un contrato. Cada tabla dice de
  qué tipo es, y los puntajes verificados no se suman con los informados.

## Créditos, licencias y bajas

### Créditos

[`/creditos`](https://stellargame.vercel.app/es/creditos) lista cada juego
que sirve el hub y, aparte, los que corren desde su propio sitio. Cada ficha
tiene además un panel **Licencia y código**. Un build alojado lleva en su
manifiesto un `openSource` completo
([`credits.ts`](src/lib/games/credits.ts) dice qué falta, y un test no deja
entrar uno incompleto):

- `holder` (titular), `codeLicense` y `licenseTextUrl` (el texto completo,
  copiado junto al build o en el original);
- `upstreamUrl` y `commit` (los 40 caracteres del commit exacto; no hace
  falta en los juegos propios);
- `assetsLicense` (y `assetsLicenseUrl` si es otra licencia);
- si la licencia pide ofrecer el código (GPL, LGPL, AGPL, MPL): `sourceUrl`
  (el código exacto de ese commit: la URL tiene que nombrar el commit) y
  `buildScriptsUrl` (los scripts, parches y UPSTREAM.txt de `ports/<id>/`).
  `buildScriptsUrl` tiene que quedar fija: un link a este repo en un commit
  exacto (`.../tree/<commit>/ports/<id>`, nunca `main`, que se mueve) o un
  archivo servido junto al build (`/games/<id>/...`).
- Un test revisa que la entrada de cada build alojado, su `licenseTextUrl` y
  su `buildScriptsUrl` locales existan en `public/`.

Un port lleva `origin: "port"` y se muestra como "port web no oficial".

### Bajas sin redeploy

La lista de bajas es un JSON privado en el mismo store de Vercel Blob que los
rankings (`takedowns/v1/denylist.json`). [`src/proxy.ts`](src/proxy.ts) la lee
en cada pedido a una ficha, un launcher o la entrada y los binarios grandes de
`/games/<id>/` (`.html`, `.wasm`, `.pck`, `.data`), con un minuto de cache por
instancia, y responde **410** si el juego está de baja, en el hub y en el
origen de juegos. El resto de los archivos de un build (imágenes, audio,
scripts chicos) no pasa por el proxy, para no gastar una función por archivo
en el plan Hobby: sin la entrada no hay juego, y la baja definitiva los saca
en el próximo deploy. El navegador pide `/api/takedowns` y
esconde esos juegos de la tienda, el catálogo y la búsqueda, y el sitemap se
arma en cada pedido sin ellos. Una baja llega a todo el sitio en uno o dos
minutos.

```sh
TAKEDOWN_BLOB_TOKEN=... pnpm takedown list
TAKEDOWN_BLOB_TOKEN=... pnpm takedown add hextris "aviso 2026-12-18 #3"
TAKEDOWN_BLOB_TOKEN=... pnpm takedown remove hextris "contranotificación #4"
TAKEDOWN_BLOB_TOKEN=... pnpm takedown note hextris "aviso #5: créditos corregidos"
TAKEDOWN_BLOB_TOKEN=... pnpm takedown note - "aviso #6: no es del hub, rechazado"
```

- `TAKEDOWN_BLOB_TOKEN` es el token de lectura y escritura del store de Blob
  del hub. El script no corre sin esa variable y no lee `.env`: el token se
  pasa a mano, cada vez.
- El archivo es el registro fechado de avisos y bajas, y sólo crece. Cada
  baja guarda la fecha y el motivo; `remove` no la borra, le anota cuándo y
  por qué se levantó. Los avisos que no terminan en una baja se anotan con
  `note` (`-` si no apuntan a un juego del hub). En los motivos y las notas
  va un número de aviso o una frase, nunca datos personales.
  `/api/takedowns` publica sólo los ids con una baja activa.
- El plan pedía la lista en Global Config (antes Edge Config). Está en Blob
  porque el hub ya usa ese store y no hace falta crear nada; leer Blob es más
  lento, por eso el corte a 1,5 segundos y la última lista conocida. Queda a
  confirmar por el dueño.
- Sin `BLOB_READ_WRITE_TOKEN` (local, tests) no hay bajas, salvo las de
  `SGH_TAKEDOWNS_EXTRA` (ids separados por coma), que sirven para probar el
  410 en local. Si Blob no responde, el hub sigue con la última lista que pudo
  leer.
- La baja definitiva (sacar el manifiesto y el build del repo) va en el
  próximo deploy; la lista sólo hace que no haya que esperarlo.

Cómo mandar un aviso: [`/legal/takedown`](https://stellargame.vercel.app/es/legal/takedown),
con el plazo de 72 horas. Los avisos llegan a `NEXT_PUBLIC_TAKEDOWN_EMAIL` si
está; si no, la página manda a abrir un issue en GitHub, que es público. La
ficha de cada juego y el launcher tienen el link "Reportar o pedir baja".

## Mantenimiento semanal

El workflow [`weekly.yml`](.github/workflows/weekly.yml) corre los lunes (y a
mano desde Actions):

- `pnpm check:games` pide la página de cada juego y falla si alguno cayó;
  avisa también si uno que se abre adentro del hub ahora prohíbe iframes.
- `pnpm check:ranking` prueba el ranking en producción de punta a punta, con
  una fila de monitoreo que nunca se muestra.
- `pnpm scrape:web3` regenera el directorio de otros ecosistemas y lo commitea.

## Cuentas en Stellar

| Forma | Qué es | Librería |
|---|---|---|
| Passkey | Smart account (contrato `C...`) firmada con huella, cara o PIN. El relayer de testnet paga el deploy. | `smart-account-kit` 0.10, cuentas stellar-accounts v0.8.0 |
| Wallet | Cuenta clásica `G...` de cualquier wallet compatible | `@creit.tech/stellar-wallets-kit` 2.x |
| Cosmos | Cuenta `G...` de la Cosmos Pay Wallet: usa la extensión si está, si no abre la wallet web (`cosmospay.lat/wallet`) en su propia ventana | `@cosmosapp/pay_sdk/web` |

En el perfil, las cuentas `G...` muestran su saldo de testnet y se pueden
fondear con Friendbot.

### Stellar Passport

Passport no ofrece "Sign in with Passport" para terceros: su API sólo lee
perfiles de builder con una key de organización. El hub la usa para
**vincular** el perfil: el jugador pone su usuario de GitHub y
`/api/passport/[username]` comprueba en el servidor que la `stellar_address`
del perfil sea la misma con la que entró. La dirección del perfil nunca llega
al navegador, y si no coincide no se devuelve nada del perfil.

Se habilita con `STELLAR_PASSPORT_API_KEY` (key `pk_...`, sólo servidor, se
crea en Admin, API Keys). Sin esa variable la tarjeta avisa que no está
habilitada.

## Qué falta (fase 2)

- Récords y logros **on-chain** para todos los juegos: hoy están en el contrato
  los del Desafío diario de 2048. Los demás viven en `localStorage` por cuenta, y
  su ranking confía en lo que reporta el navegador. Cada juego que se sume
  necesita su propio contrato de reglas.
- Conectar Runa al ranking (su sitio se publica a mano, fuera de Git).
- Jugar offline: el service worker guarda la tienda, pero los juegos corren
  desde sus propios sitios y necesitan conexión.
- Mainnet: requiere un relayer propio para el deploy de las smart accounts.

## Licencia

El código del hub es MIT. Cada juego de terceros conserva la suya.

### Emblema

El emblema 3D del pie de la tienda ([`public/brand/`](public/brand)) se generó
con [Tripo AI](https://www.tripo3d.ai) (modelo de texto a 3D) en una cuenta de
API paga; su uso se rige por los términos de servicio de Tripo. Se sirve como
imagen fija (AVIF y WebP a 128, 256 y 384 px, con un PNG de respaldo), recortada del render de
Tripo con fondo transparente, así que no suma JS ni una librería 3D.

# Stellar Game Hub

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
  inglés vive en [`src/lib/games/i18n.ts`](src/lib/games/i18n.ts) (bajada,
  descripción, controles, características, géneros, licencias). Al sumar un
  juego, sumá su entrada ahí: un test falla si falta.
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

La tienda es sólo de juegos reales, cada uno corriendo desde su propio sitio.

1. Agregá su manifiesto en [`src/lib/games/catalog.ts`](src/lib/games/catalog.ts)
   (juegos propios) o en [`src/lib/games/ecosystem.ts`](src/lib/games/ecosystem.ts):
   URL, título, géneros, portada (imagen, o dos colores y un glifo), autor,
   licencia, repo y, si el juego toca una cadena, su campo `chain` (ver
   "Juegos y Web3"). Sumá sus textos en inglés en
   [`src/lib/games/i18n.ts`](src/lib/games/i18n.ts).
2. Listo. Aparece en la tienda con su página y su ruta `/play/<id>`.
3. Sacale capturas (ver abajo). Sin capturas usa su `cover.image` o una
   portada generada con sus dos colores y su glifo.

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
tiene una receta en `RECIPES`, sigue sus pasos (tocar "jugar", apretar una
tecla) para llegar a una pantalla de juego de verdad. Nunca conecta wallets ni
firma nada. También deja `screens-report.json` con el status HTTP y si el sitio
prohíbe iframes, que sirve para detectar juegos caídos.

Sin instalar nada: el workflow **Capturas de los juegos** corre lo mismo en
GitHub Actions. Se dispara a mano o empujando una rama `screens/<nombre>`, y
commitea las capturas en esa rama para revisarlas antes de llevarlas a `main`.
Después de sumar, borrar o reordenar capturas, corré `pnpm screens:manifest`.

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
- `features`: qué hace on-chain. Los textos en inglés van en `i18n.ts`, en el
  mismo orden.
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

Si el juego se abre fuera del hub, todas las llamadas son no-ops: el mismo
build sirve suelto o embebido. Los logros que no estén en el manifiesto se
ignoran. Con `sdk: true` en el manifiesto, el launcher muestra el puntaje y el
récord, y el juego entra al [ranking](#rankings).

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

Así están conectados los tres juegos propios: Space Tokens (`src/hub.ts`),
Human vs Bots (`demo/human-vs-bots/hub-bridge.js`) y Katsociety (`js/hub.js`),
cada uno en su repo. Los tres mandan mensajes sólo si la página que los
embebe es el hub.

### Aislamiento

Los juegos servidos desde el hub usan `sandbox="allow-scripts allow-pointer-lock"`,
**sin** `allow-same-origin`: corren con origen opaco aunque estén en el mismo
dominio, así que no pueden leer el storage, la sesión ni la wallet del hub.
Por ese origen opaco, `/games/*` y `/sdk/*` se sirven con CORS abierto (son
assets estáticos y públicos).

Los juegos de otros dominios sí llevan `allow-same-origin`, que para ellos
significa su propio origen: conservan su storage, su login y sus wallets, y
siguen sin acceso al hub. También pueden abrir popups (wallets web) y usar
passkeys. En los dos casos el launcher acepta mensajes sólo de la ventana de
ese iframe.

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
  sea una cuenta de Stellar. La versión verificable es la de la fase 2.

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

- Récords y logros **on-chain**: hoy viven en `localStorage` por cuenta, con la
  misma forma de datos que va a tener el contrato de Soroban.
- Puntajes verificables: hoy el ranking confía en lo que reporta el navegador.
  Falta que el jugador firme cada marca, o que la escriba el contrato.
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

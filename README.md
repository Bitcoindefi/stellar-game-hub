# Stellar Game Hub

Un launcher de juegos que es, él mismo, una web app. Abre juegos web (HTML5,
canvas, WebGL) adentro de la tienda, sin instalar nada, y ata tu perfil, tus
récords y tus logros a una cuenta de Stellar.

- **Tienda**: destacados con capturas reales de cada juego, el podio de ZK
  Gaming, "Seguir jugando" y filas que no se repiten entre sí.
- **Explorar**: búsqueda por nombre, género o autor (sin distinguir tildes) y
  filtros por género y por "se juega sin wallet". El filtro queda en la URL.
- **Launcher**: cada juego corre en un iframe aislado, con HUD de puntaje,
  reinicio y pantalla completa.
- **Cuenta**: entrás con una passkey (smart account, sin extensiones), con la
  Cosmos Pay Wallet o con cualquier wallet de Stellar (Varial, xBull, LOBSTR,
  Albedo, Hana...). Podés vincular tu perfil de Stellar Passport.
- **Juegos del ecosistema**: Runa, el podio de Stellar Hacks: ZK Gaming y más
  juegos de Stellar, cada uno corriendo desde su propio sitio.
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
   licencia, repo y qué usa de Stellar. Sumá sus textos en inglés en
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

### Juegos de otros ecosistemas

Al final de la home hay una sección con juegos web3 de navegador de otras
cadenas (Ronin, Polygon, Starknet, Base, Hive, Solana), como ejemplos
de lo que se hace fuera de Stellar. Viven en
[`src/lib/games/other-ecosystems.ts`](src/lib/games/other-ecosystems.ts) y se
distinguen por el campo `web3` del manifiesto:

- `chain`: la cadena donde corre.
- `access`: `free` (se empieza gratis), `paid` (cuesta cripto desde el
  principio) o `nft` (hay que tener un NFT).
- `features`: qué hace on-chain. Los textos en inglés van en `i18n.ts`, en el
  mismo orden.

Siempre se abren en su sitio (`embeddable: false`), no usan el SDK y no
aparecen en las secciones de Stellar de la home ni entre los destacados. La
ficha avisa que corren en otra cadena, que usan activos reales y que el hub no
está afiliado. En Explorar se filtran con `?ecosistema=otros` (o
`?ecosistema=stellar` para dejarlos afuera). Antes de sumar uno, confirmá que
el juego sigue en línea y en qué cadena está: estos proyectos migran seguido.

## SDK del hub (opcional)

Un juego que quiera reportar puntajes y logros incluye una línea:

```html
<script src="/sdk/hub-sdk.js"></script>
```

y usa `window.StellarHub`:

```js
StellarHub.onInit(({ player }) => {
  // player.name, player.address (null si juega como invitado)
});
StellarHub.score(120);               // puntaje en vivo, se ve en el HUD
StellarHub.gameOver(120);            // fin de partida: guarda el récord
StellarHub.achievement("score-500"); // id declarado en el manifiesto
```

Si el juego se abre fuera del hub, todas las llamadas son no-ops: el mismo
build sirve suelto o embebido. Los logros que no estén en el manifiesto se
ignoran.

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
- Tablas de posiciones entre jugadores.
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

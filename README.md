# Stellar Game Hub

Un launcher de juegos que es, él mismo, una web app. Abre juegos web (HTML5,
canvas, WebGL) adentro de la tienda, sin instalar nada, y ata tu perfil, tus
récords y tus logros a una cuenta de Stellar.

- **Tienda**: destacados, filas por género y búsqueda.
- **Launcher**: cada juego corre en un iframe aislado, con HUD de puntaje,
  reinicio y pantalla completa.
- **Cuenta**: entrás con una passkey (smart account, sin extensiones), con la
  Cosmos Pay Wallet o con cualquier wallet de Stellar (Varial, xBull, LOBSTR,
  Albedo, Hana...). Podés vincular tu perfil de Stellar Passport.
- **Juegos del ecosistema**: Runa, el podio de Stellar Hacks: ZK Gaming y más
  juegos de Stellar, cada uno corriendo desde su propio sitio.
- **PWA**: se instala como app.

Corre en **testnet**. Nada de lo que hace esta versión usa dinero real.

En vivo: **https://stellargame.vercel.app**. Cada push a `main` despliega a
producción en Vercel.

## Correrlo

```sh
pnpm install
pnpm dev            # http://localhost:3000
pnpm build && pnpm start
```

Node 20 o más nuevo. Las variables son opcionales: sin `.env` usa los valores
de testnet que están en `.env.example`.

## Cómo sumar un juego

1. Poné el build web en `public/games/<id>/` (tiene que tener un `index.html`).
2. Agregá su manifiesto en [`src/lib/games/catalog.ts`](src/lib/games/catalog.ts):
   título, géneros, portada (dos colores y un glifo), autor, licencia y logros.
3. Listo. Aparece en la tienda con su página y su ruta `/play/<id>`.

### Juegos de otros sitios

Los juegos del ecosistema viven en [`src/lib/games/ecosystem.ts`](src/lib/games/ecosystem.ts):
`entry` es la URL del juego y el hub lo abre desde su propio sitio, sin copiar
su código. Si el sitio prohíbe iframes (`X-Frame-Options` o CSP
`frame-ancestors`), se marca `embeddable: false` y el launcher ofrece abrirlo
en una pestaña nueva. Antes de sumar uno, chequeá esos headers.

Casi todos usan contratos de testnet: si la red se reinicia, un juego puede
cargar pero dejar de andar.

Los juegos de terceros van **sin modificar**, con su `LICENSE` al lado y su
autor visible en la ficha (como 2048, en `public/games/2048/`).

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
- Service worker para jugar offline.
- Mainnet: requiere un relayer propio para el deploy de las smart accounts.

## Licencia

El código del hub es MIT. Cada juego de terceros conserva la suya.

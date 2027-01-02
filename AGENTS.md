<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## El servidor MCP del hub (`/mcp`)

Lo que recibe un agente de afuera está en `src/lib/agents` y `public/agents`. Es
público y de sólo lectura: una herramienta nueva no escribe, no pide cuenta y no
devuelve archivos de terceros, sólo links. Los textos van en inglés. Si cambiás un
tope de subida, un permiso del sandbox o un recurso, corregí también la guía
(`tests/agents.test.ts` compara los topes y los links).

## Oficio para crear juegos: la guía `craft`

La guía de oficio para agentes está en
[`public/agents/craft.md`](public/agents/craft.md) (en inglés, como el resto de
los textos para agentes): cómo dirigir al modelo en vez de pedir "mejor", los
playtests, y qué herramienta usar según el tipo de juego (web, 3D, pixel, HUD,
motion, sonido). El hub la sirve como herramienta `get_craft_guide` y en
`/agents/craft.md`. Está curada del artículo "How to Build Almost Anything with
AI" de @everyonebpup (el crédito y el link van adentro del archivo). No dupliques
el directorio de recursos (`search_resources`, `docs/recursos-para-crear-juegos.md`):
complementalo. Si sumás una herramienta nueva, acordate del test
(`tests/agents.test.ts` compara los nombres de herramientas y los links).

## Librerías listas para copiar

`get_web_libraries` entrega lo de
[`src/lib/gamedev/ready-libraries.ts`](src/lib/gamedev/ready-libraries.ts): versión
fija, archivos con su peso y un ejemplo por librería. Si sumás una o cambiás una
versión, corré `pnpm check:libraries`: baja cada archivo y corre el ejemplo en un
navegador con la CSP de los juegos subidos. No entra nada que ahí no ande.

`get_mcp_servers` sale solo de los datos del directorio: un recurso con `mcp` en
`resources.ts`, o con sus pasos en `setup.ts`.

## Prompts del servidor: armar reusando librerías

El prompt `build_from_libraries` (en `prompt.ts`, registrado en `tools.ts`) arma un
juego repartiendo cada tarea a una librería madura en vez de reescribirla, con el
juego de carreras 3D de mundo abierto como ejemplo. No repite la lista de librerías:
manda a buscarlas con `get_web_libraries` y `search_resources`, avisa la licencia no
comercial de LYGIA y que el sandbox deja un juego subido de a uno. Sale de un post de
[@Linwzot](https://x.com/Linwzot/status/2139100600415740043), que repite las mismas 20
librerías que ya había traído @JamesDa55049936 (`web-libraries.ts`): lo nuevo es la
forma de combinarlas y el ejemplo, así que no se duplican los recursos. Como los otros
prompts (`create_game`, `add_verified_scores`), lleva los dos idiomas en una sola
función para no tocar los diccionarios i18n.

## Jams y hackathons

`/jams`, la fila de la portada y la herramienta `list_jams` salen de
[`src/lib/jams/events.json`](src/lib/jams/events.json). Cada evento se carga a mano
desde su página oficial: fechas en UTC, premio y qué dicen sus reglas de la IA. Lo
que no está confirmado no se pone. `pnpm check:jams` compara las fechas con las
páginas; los que terminan dejan de mostrarse solos.

## Personajes 3D para juegos: OpenGame primero

Cuando un juego del hub necesite un personaje 3D o una animación, buscá primero
en la [Game Character Database](https://opengame.io/gcd) de OpenGame, antes de
generar uno pago o modelarlo de cero. Son más de 2.300 personajes en GLB, con
esqueleto y animaciones que sirven para cualquiera de ellos.

- Servidor MCP `opengame-characters`, registrado en `.mcp.json`:
  `search_characters`, `get_character`, `list_animations`, `get_animation`,
  `list_types`.
- Si el MCP no conecta, los mismos datos salen como JSON de
  `https://characters.opengame.io/v1` (`/characters?q=...`, `/characters/{id}`,
  `/animations`, `/types`).
- Para la web usá la versión `small` del modelo (necesita Draco y WebP) y medí
  el peso antes de sumarlo.

Límites de su [licencia](https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md):

- Se pueden usar y modificar adentro de un juego, gratis y sin crédito.
- **No se redistribuyen los archivos.** Este repo es público: no subas acá los
  GLB, FBX ni animaciones, ni los ofrezcas en `/modelos` ni en ninguna lista de
  descargas. Si un juego los necesita y su repo también es público, frená y
  preguntale al dueño cómo servirlos.
- Por eso el MCP del hub no busca personajes ni devuelve sus archivos: `get_3d_characters`
  le explica al agente cómo conectarse a OpenGame (`public/agents/characters.md`).
- Un juego con identidad propia no pierde su estilo por usar un personaje de la
  base: adaptá colores, materiales y ropa a ese juego.

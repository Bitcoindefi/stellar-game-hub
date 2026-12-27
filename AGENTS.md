<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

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
- Un juego con identidad propia no pierde su estilo por usar un personaje de la
  base: adaptá colores, materiales y ropa a ese juego.

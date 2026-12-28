---
name: crear-juego
description: Crear un juego web nuevo para el Stellar Game Hub, con dirección visual tomada de la base de UI de OpenGame (servidor MCP opengame-gui). Usar cuando pidan hacer, diseñar o prototipar un juego propio para el hub, o mejorar la interfaz de uno que ya está.
---

# Crear un juego para el hub

Un juego bueno para este hub es corto de entender, divertido en los primeros
30 segundos, se juega con teclado y con el dedo, y tiene una interfaz completa
y coherente: título, partida con HUD, pausa, resultados y ajustes. Esta skill
arma eso en cinco pasos. No saltees el 2: es lo que hace que el juego no se
vea como un prototipo.

## 1. El concepto, en cinco líneas

Antes de escribir código, dejá por escrito (en la respuesta o en un
`DESIGN.md` dentro de la carpeta del juego):

- **Bucle central**: qué hace el jugador cada pocos segundos y por qué quiere
  repetirlo.
- **Cómo se gana puntaje** y cómo termina una partida (el hub guarda récords
  con `gameOver`).
- **Curva de dificultad**: qué cambia a los 30 segundos, al minuto, a los 3.
- **Controles**: teclado y táctil desde el principio. `orientation` y `touch`
  del manifiesto salen de acá.
- **Logros**: 3 a 5, con ids cortos (`score-500`, `sin-danio`).

## 2. Referencias de interfaz con OpenGame

El repo registra el servidor MCP `opengame-gui` en `.mcp.json`
(https://gui.opengame.io/mcp): 1.500+ sets de interfaces de juego completas,
cada set de 5 a 15 pantallas en un mismo estilo, a 1920x1080. Si sus
herramientas no aparecen, pedile al usuario que apruebe el servidor del
proyecto (o, en claude.ai, que conecte "OpenGame Game UI Database").

1. `list_types` si no sabés qué filtros valen (tipos de pantalla, estilos,
   géneros, vista).
2. `search_sets` con el género y el estilo del concepto (y `query` con un
   juego parecido, si lo hay). Elegí **un** set como dirección visual: así
   todas las pantallas comparten estilo.
3. `get_set` para ver sus pantallas y `get_screen` para mirar de verdad las
   que vas a usar de guía (como mínimo: `title`, `hud` o `gameplay`, `pause`,
   `results`, `settings`). Mirá la imagen antes de recomendarla.
4. Si al set le falta un tipo, buscalo con `search_screens` filtrando por
   `type` y el mismo `style`.
5. `get_gameplay_video` da un clip de 6 segundos del set: sirve para el ritmo
   y la animación, no como asset.

Anotá en `DESIGN.md` qué set y qué pantallas usaste (con su `page`) y qué
tomaste de cada una: paleta, jerarquía del HUD, tipografía, dónde va cada
cosa. Después lo construís con HTML, CSS y canvas propios.

Reglas de uso:

- Son **referencias**. Las imágenes son generadas con IA y su licencia
  (https://github.com/opengamehq/game-ui-database/blob/main/LICENSE.md)
  permite usarlas salvo revenderlas, pero cada set está "inspirado en" un
  juego real cuyos derechos son de sus dueños: nunca copies nombres, logos,
  personajes ni textos de ese juego.
- Si igual metés una imagen de OpenGame en el build, decilo en
  `openSource.assetsLicense` con el link a esa licencia y anotalo en
  `DESIGN.md`.
- `get_my_library` necesita el token del usuario y es opcional. El token
  nunca va en el repo (es público): se configura en el scope local del
  usuario.

### La guía de oficio

Para dirigir mejor al modelo, armar playtests y tener una caja de herramientas
por tipo de juego, leé [`public/agents/craft.md`](../../../public/agents/craft.md)
(también servida como herramienta MCP `get_craft_guide`).

### Personajes 3D

Si el juego lleva personajes 3D, seguí la regla "Personajes 3D para juegos" de
[`AGENTS.md`](../../../AGENTS.md): primero la base de personajes de OpenGame
(MCP `opengame-characters`), y nunca subir sus archivos a este repo.

### Juegos en Godot, y FPS

Por defecto, un juego propio va en HTML, canvas o Three.js. Si piden Godot, o un
FPS con agente, leé antes "Godot: 3D y FPS para la web" en
[`docs/recursos-para-crear-juegos.md`](../../../docs/recursos-para-crear-juegos.md):
qué complementos sirven en la web, cuáles no, y cómo exportar. Lo que más
importa: renderer Compatibility, sin hilos, y el motor solo ya pesa 30 MB, así
que no entra en `/publicar`.

## 3. El build

Un juego propio alojado por el hub vive en `public/games/<id>/` y arranca en
`public/games/<id>/index.html` (el `entry` apunta al archivo, nunca a la
carpeta).

- Primera línea del `<head>`: `<script src="/sdk/hosted-shim.js"></script>`.
  Sin origen de juegos el iframe corre con origen opaco y el shim pone el
  storage en memoria. El juego tiene que andar aunque no guarde nada.
- Para puntajes y logros: `<script src="/sdk/hub-sdk.js"></script>` y
  `StellarHub.score`, `gameOver`, `submit`, `achievement` (ver "SDK del hub"
  en el README.es.md). Fuera del hub son no-ops.
- Sin dependencias de CDN ni pedidos a otros dominios: todo el juego está en
  su carpeta. Sin analytics ni anuncios.
- Idioma: leé `?lang=es|en` de la URL (cae en `navigator.language`), como
  hacen `public/games/passage` y `pingus`. Todos los textos en los dos
  idiomas.
- Calidad que se nota:
  - Respuesta inmediata a cada acción (sonido corto, partículas, sacudida
    leve). El audio arranca después del primer toque o tecla.
  - Pausa automática con `visibilitychange`.
  - Canvas escalado al tamaño del iframe con `devicePixelRatio`, sin
    deformar; `touch-action: none` en el área de juego.
  - Botones de al menos 44 px, contraste legible y foco visible con teclado.
  - 60 fps en un celular común: nada de trabajo pesado por cuadro.

## 4. Sumarlo al catálogo

1. Su ficha, `src/lib/games/fichas/<id>.ts`, que exporta `game` (el
   manifiesto) y `en` (sus textos en inglés: un test falla si faltan). El
   manifiesto lleva `origin: "original"`,
   `entry: "/games/<id>/index.html"`, `sdk: true` si usa el SDK, los
   `achievements` del paso 1 (mismos ids que el código), `orientation`,
   `touch` y `openSource` completo (`holder`, `upstreamUrl` y `sourceUrl`
   apuntando a la carpeta del juego en este repo, `codeLicense`,
   `licenseTextUrl`, `assetsLicense`). Usá `_savecheck` en
   `src/lib/games/dev-games.ts` como modelo de `openSource` para un juego
   propio.
2. Importala en `src/lib/games/hub-games.ts`, en el lugar del catálogo que le
   toque. Si las capturas necesitan pasos (tocar "jugar"), van en la ficha,
   como `capture`.
3. Sin `chain`, salvo que el juego mismo toque una cadena (ver "Juegos y
   Web3" en el README.es.md).

## 5. Probar y cerrar

```sh
pnpm dev                                   # abrir /es/play/<id> y /en/play/<id>
pnpm capture:screens <id> && pnpm screens:manifest
pnpm check                                 # lint, tipos, tests y build
```

Probalo de verdad antes de darlo por terminado: una partida entera con
teclado, otra en vista de celular con toque, que el HUD del hub muestre el
puntaje y que el récord quede guardado. Compará las capturas con las
pantallas de referencia del paso 2: si no se parecen en jerarquía y
coherencia, ajustá antes de cerrar.

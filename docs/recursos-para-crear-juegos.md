# Recursos para crear juegos del Hub

Una guía de 73 recursos, casi todos gratis, para hacer juegos web para **Stellar Game Hub**:
del arte y el audio al game feel, la accesibilidad, el pasaje de 3D a la web y
los motores y librerías para armar el juego en sí.
Cada uno dice **qué es** y **cómo usarlo** cuando armás un juego para la tienda
(web/2D/3D/terminal, HUD/UI, accesibilidad, audio procedural, pipeline de
Blender a glTF/Three.js, un FPS en Godot, trailers con FFmpeg, mercado y
métricas).

La versión navegable, con los links a mano, está en la página **Recursos** del
hub (`/recursos`, en Crear). Los datos viven en [`src/lib/gamedev`](../src/lib/gamedev), y
son los mismos que el hub le da a un agente por MCP (`search_resources`, ver
["Crear un juego con un agente"](../README.es.md#crear-un-juego-con-un-agente)).

**De dónde sale esta lista.** Tres recomendaciones públicas, cada una creditada a
su autor, y lo que fue sumando el hub. Acá se juntaron, se ordenaron por etapa y se
les agregó cómo usarlas
para un juego de la tienda:

- **Fuente 1: 20 sitios gratis**, recopilados por [@theozguratillay](https://x.com/theozguratillay/status/2134227253055684950).
- **Fuente 2: 13 repos open source** para el pipeline 3D, recopilados por
  [@0xKense1](https://x.com/0xKense1/status/2134300535754805653).
- **Fuente 3: 5 repos para hacer un 3D o un FPS en Godot** que después corra en
  la web, elegidos y revisados por el hub de una lista de 9 que no traía autor.
- **Fuente 4: 20 repos para armar el juego web en sí** (motores, calidad visual,
  mundos procedurales, controles y publicación), recopilados por
  [@JamesDa55049936](https://x.com/JamesDa55049936/status/2138417351460864376).
- **Lo que sumó el hub: 15** más, entre catálogos para conectar a un agente,
  herramientas de Blender, Bob (un modelador 3D por código que corre como
  servidor MCP), skills de agente para crear juegos 3D, con un code2video
  opcional para los trailers, y Ajian Motion para generar animación humana.

No alojamos ninguno de estos sitios ni su código: cada link apunta a su fuente.
Revisá siempre la licencia del archivo o del repo antes de meter algo en tu
juego, sobre todo si lo vas a publicar o vender.

---

## Fuente 1: 20 sitios gratis (@theozguratillay)

### Arte, íconos y tipografías

1. **Game-icons.net**: <https://game-icons.net>
   Más de 4.000 íconos de juegos vectoriales con licencia CC BY 3.0.
   *En el hub:* úsalos para el HUD, los botones de acción, los logros y la
   portada de la ficha. Son SVG, así que se tiñen con `currentColor` y pesan
   nada. **Dales crédito** (CC BY): una línea en los créditos del juego y en
   [`/creditos`](https://stellargame.vercel.app/es/creditos).

2. **Lospec**: <https://lospec.com>
   Paletas y herramientas de pixel art. El Palette List tiene cientos de paletas
   listas para copiar en hex.
   *En el hub:* fijá una paleta chica (de 8 a 16 colores) al empezar un juego 2D para
   que todo el arte y el HUD combinen. Recordá que el launcher es de fondo negro
   y superficies sólidas: elegí una paleta que se lea sobre oscuro.

3. **Google Fonts**: <https://fonts.google.com>
   Tipografías de licencia abierta, usables en juegos gratis o pagos.
   *En el hub:* para el juego adentro del iframe podés cargar la fuente que
   quieras. Ojo: **el hub en sí no carga fuentes** (usa la del sistema), así que
   subí la fuente con tu build, no dependas de una CDN que pueda caerse, y
   subsetéala para que el juego arranque rápido.

### UI, HUD y accesibilidad

4. **Game UI Database**: <https://gameuidatabase.com>
   Miles de pantallas reales de UI/HUD/menús/inventarios, filtrables por tipo.
   *En el hub:* antes de dibujar tu HUD, mirá cómo resuelven el puntaje, las
   vidas o el inventario juegos del mismo género. El hub ya te pone el marco
   (puntaje, reinicio, pantalla completa); tu HUD va adentro y no debería pelear
   con el del launcher.

5. **Game Accessibility Guidelines**: <https://gameaccessibilityguidelines.com>
   Guía punto por punto de accesibilidad, en tres niveles (básico, intermedio,
   avanzado).
   *En el hub:* apuntá por lo menos a todo el nivel **básico**: controles
   remapeables, no depender sólo del color, texto legible, subtítulos para el
   audio importante, pausa. El hub ya trae su parte (saltar al contenido,
   `focus-visible`, `prefers-reduced-motion`, navegación por teclado); que tu
   juego acompañe.

### Game feel, animación y shaders

6. **Easings.net**: <https://easings.net>
   Catálogo visual de curvas de easing con su fórmula y su `cubic-bezier`.
   *En el hub:* el "juice" de un juego está en cómo se mueven las cosas. Copiá
   una curva de acá para tus tweens. El hub ya define sus curvas como tokens en
   [`globals.css`](../src/app/globals.css) (`--ease-out`, `--ease-spring`,
   `--ease-in-out`): seguí ese mismo lenguaje. **Respetá `prefers-reduced-motion`**:
   si el usuario lo pide, cortá las animaciones.

7. **Shadertoy**: <https://shadertoy.com>
   Miles de shaders GLSL con el código fuente a la vista.
   *En el hub:* para fondos, transiciones o efectos (agua, fuego, glow) en un
   juego WebGL/Three.js. Adaptá el fragment shader a tu motor. Cuidá el costo en
   GPU: muchos juegos del hub se juegan en celular.

8. **The Book of Shaders**: <https://thebookofshaders.com>
   Libro gratis para aprender shaders desde cero (fragment shaders, ruido, SDF).
   *En el hub:* si Shadertoy te queda grande, empezá acá. Te da la base para
   escribir tus propios efectos en vez de copiar y pegar.

### Niveles, mundo y algoritmos

9. **Tiled (mapeditor.org)**: <https://mapeditor.org>
   Editor de niveles 2D open source; exporta a JSON/TMX.
   *En el hub:* diseñá tus mapas de tiles acá y cargalos en tu motor (Phaser,
   PixiJS, canvas propio). Mantené el tileset y el JSON dentro del build para que
   el juego cargue sin pedir nada afuera.

10. **Red Blob Games**: <https://redblobgames.com>
    Guías interactivas de pathfinding (A\*), hex grids y mapas procedurales.
    *En el hub:* la referencia para IA de movimiento, tableros hexagonales o
    generación de niveles. Las explicaciones son interactivas y van directo al
    código.

### Audio y música

11. **sfxr (jsfxr)**: <https://sfxr.me>
    Generador de efectos de sonido retro en un clic (salto, moneda, explosión).
    *En el hub:* la forma más rápida de tener SFX propios y libres. Exportá WAV,
    convertilos a un formato liviano (ver FFmpeg) y guardalos en el build.

12. **BeepBox**: <https://beepbox.co>
    Música chiptune en el navegador, sin instalar nada. Exporta WAV/MP3 y a
    archivo propio.
    *En el hub:* loops de fondo livianos. El audio tuyo es libre; cuidá no
    pasarte de peso para que el juego arranque rápido en el iframe.

13. **Freesound**: <https://freesound.org>
    Biblioteca enorme de efectos de sonido.
    *En el hub:* **la licencia es archivo por archivo** (CC0, CC BY, etc.).
    Revisala en cada descarga y, si pide crédito, anotalo en los créditos del
    juego. Preferí CC0 cuando puedas para no arrastrar atribuciones.

### Aprender y arquitectura

14. **Game Developer**: <https://gamedeveloper.com>
    Postmortems de desarrolladores sobre qué salió bien y qué no.
    *En el hub:* leé postmortems de juegos del tamaño del tuyo antes de arrancar,
    para no repetir errores conocidos de alcance y tiempo.

15. **GDC Vault (gratis)**: <https://gdcvault.com/free>
    Archivo gratuito de charlas de la Game Developers Conference.
    *En el hub:* charlas de diseño, código y producción. Buscá las de juegos web
    o de jam para ideas que entren en un alcance chico.

16. **Game Programming Patterns**: <https://gameprogrammingpatterns.com>
    Libro gratis online sobre patrones de arquitectura para juegos (game loop,
    component, state, object pool).
    *En el hub:* la referencia para ordenar el código de tu juego. Un **game
    loop** y un **state machine** limpios te ahorran bugs cuando sumás el
    [SDK del hub](../README.es.md#sdk-del-hub-opcional) (puntajes y logros).

### Practicar, mercado y marketing

17. **itch.io Game Jams**: <https://itch.io/jams>
    Game jams (muchas semanales) para practicar y, sobre todo, **terminar**
    juegos.
    *En el hub:* un juego de jam, acotado y completo, es un candidato ideal para
    la tienda. Si es web y open source, mirá cómo se aloja en
    ["Juegos open source alojados"](../README.es.md#juegos-open-source-alojados).

18. **SteamDB**: <https://steamdb.info>
    Historial de jugadores y precios en Steam.
    *En el hub:* para dimensionar un género antes de invertir meses. Dato de
    mercado, no una promesa.

19. **Gamalytic**: <https://gamalytic.com>
    Estimaciones de ventas en Steam.
    *En el hub:* complementa a SteamDB con estimaciones de ingresos. Tomalo como
    orden de magnitud.

20. **How To Market A Game**: <https://howtomarketagame.com>
    Referencia de marketing indie (lo que funciona y lo que no).
    *En el hub:* para pensar la página, el trailer y el lanzamiento. El trailer
    lo armás con FFmpeg (abajo); la captura de la ficha, con `pnpm capture:screens`.

---

## Fuente 2: 13 repos open source: pipeline 3D (@0xKense1)

Flujo de trabajo de **Blender a la web**: modelar → limpiar → riggear → animar
→ texturizar → simular → renderizar → **exportar a glTF/GLB** para Three.js.
Para un juego del hub, el destino casi siempre es un **GLB** liviano que carga
Three.js dentro del iframe; o un **MP4/trailer** para la ficha. Hacé el trabajo
pesado offline en Blender y mandá a la web sólo el resultado optimizado.

1. **Blender MCP**: <https://github.com/ahujasid/mcp-for-blender>
   Deja que Claude opere dentro de Blender para modelar, posar y renderizar.
   *En el hub:* automatizá tareas repetidas del pipeline (armar variantes, posar,
   preparar renders) con un agente, sin salir de Blender.

2. **PyMeshLab**: <https://github.com/cnr-isti-vclab/PyMeshLab>
   Une cientos de piezas sueltas en una malla limpia, con Python.
   *En el hub:* ideal para limpiar modelos bajados o generados antes de exportar.
   Menos vértices y una topología sana = GLB más liviano y mejor FPS.

3. **MeshLib**: <https://github.com/MeshInspector/MeshLib>
   Reparación rápida, booleanas y remeshing de modelos con agujeros o
   solapamientos.
   *En el hub:* arreglá mallas rotas (huecos, caras invertidas) que romperían el
   export a glTF o se verían mal en Three.js.

4. **UniRig**: <https://github.com/VAST-AI-Research/UniRig>
   Modelo de IA para rigging automático de esqueletos en personajes 3D.
   *En el hub:* ponele huesos a un personaje rápido para después animarlo y
   exportarlo con sus animaciones a GLB.

5. **MakeHuman**: <https://github.com/makehumancommunity/makehuman>
   Cuerpos humanos base, gratis, para personajes y equipamiento.
   *En el hub:* arrancá tus personajes de una base limpia y ya proporcionada, en
   vez de modelar desde cero.

6. **Spring Bones**: <https://github.com/artellblender/springbones>
   Huesos con inercia y rebote para capas, telas, pelo y accesorios.
   *En el hub:* dale movimiento secundario (pelo, capa) al personaje. Hornealo a
   la animación antes de exportar, porque Three.js no corre el addon.

7. **Ucupaint**: <https://github.com/ucupumar/ucupaint>
   Pintura y apilado de capas de texturas dentro de Blender.
   *En el hub:* manejá las texturas por capas y **horneá** el resultado a un
   atlas chico. Menos texturas y más chicas cargan antes en el navegador.

8. **Mantaflow**: <https://github.com/tum-pbs/mantaflow>
   Simulador de humo y fuego integrado en Blender.
   *En el hub:* para efectos de humo/fuego **renderizados** (sprites, texturas o
   video). En vivo en la web es muy caro: hornealo a un flipbook o un clip.

9. **OpenVDB**: <https://github.com/AcademySoftwareFoundation/openvdb>
   Formato volumétrico para humo/fuego, compatible con Blender, Houdini y Unreal.
   *En el hub:* el formato donde viven esas simulaciones de volumen antes de
   renderizarlas a algo que la web pueda mostrar.

10. **geonodes**: <https://github.com/al1brn/geonodes>
    Geometry Nodes de Blender escritos en Python (p. ej. rayos procedurales).
    *En el hub:* generá geometría procedural (rayos, vegetación, estructuras) por
    código y después exportá la malla resultante a GLB.

11. **Cycles**: <https://github.com/blender/cycles>
    El motor path tracer en GPU de Blender.
    *En el hub:* para renders de alta calidad: el ícono de la tienda, el arte de
    la ficha o los frames de un trailer. No corre en la web; es trabajo offline.

12. **FFmpeg**: <https://github.com/FFmpeg/FFmpeg>
    Convierte carpetas de frames renderizados en video 4K, trailers o previews.
    *En el hub:* juntá los frames de Cycles en un **trailer MP4**, convertí/comprimí
    el audio de sfxr/BeepBox/Freesound a un formato liviano, y generá previews.
    La herramienta de todos los días para audio y video del juego.

13. **glTF Blender IO**: <https://github.com/KhronosGroup/glTF-Blender-IO>
    Exporta modelos/personajes con rig y animaciones a glTF/GLB para Three.js,
    Godot y Unreal.
    *En el hub:* **el último paso** del pipeline. Exportá a **GLB** (todo en un
    archivo), activá Draco si tu loader lo soporta, y cargalo en Three.js dentro
    del iframe. Es el mismo formato que usa la página de
    [Modelos 3D](https://stellargame.vercel.app/es/modelos) del hub.

---

## Fuente 3: Godot: 3D y FPS para la web (revisado por el hub)

Sale de una lista de 9 repos para armar un FPS con un agente de IA que nos
llegó sin autor. Si es tuya, avisanos y te damos el crédito. El 2026-12-28 los
revisamos para una sola pregunta: **¿sirven para un juego que corre en el
navegador, dentro del hub?** Miramos el código, la documentación, la licencia y
las descargas de cada uno. No exportamos un juego con ellos: probá tu export
temprano.

Dos de los nueve ya estaban en esta guía: [Blender MCP](#fuente-2-13-repos-open-source-pipeline-3d-0xkense1)
(modelos 3D) y [sfxr](#audio-y-música) (efectos de sonido, su código es
[chr15m/jsfxr](https://github.com/chr15m/jsfxr)). Cinco se suman y dos quedan
afuera.

### Antes de elegir Godot: cuánto pesa y por dónde entra

El motor de Godot 4.8 para la web, sin hilos, es un `godot.wasm` de **30,5 MB**
sin comprimir, antes de sumar tu juego. Eso decide por dónde entra al hub:

| Camino | ¿Entra un juego de Godot 4? |
|---|---|
| Subirlo en `/publicar` | **No** con el motor estándar: el tope es 25 MB por juego y 9 MB por archivo. Habría que compilar una plantilla recortada ([guía de Godot](https://docs.godotengine.org/en/stable/engine_details/development/compiling/optimizing_for_size.html)), y no lo probamos |
| Alojarlo en tu sitio y sumarlo al catálogo | **Sí.** Es el camino recomendado: ver ["Cómo sumar un juego"](../README.es.md#cómo-sumar-un-juego). Tu sitio tiene que dejarse abrir en un iframe |

Si querés publicar directo desde el navegador, hacé el juego con Three.js y un
GLB liviano (Fuente 2). Para un FPS chico alcanza y carga mucho antes.

### Cómo exportar para que ande en el hub

- **Renderer Compatibility.** Es el único que Godot tiene en la web. Elegilo al
  crear el proyecto: lo que se ve bien en Forward+ puede no verse acá.
- **Thread Support apagado.** El hub no manda los headers de aislamiento
  (COOP/COEP), así que un juego con hilos no arranca.
- **Extensions Support** sólo si usás una extensión compilada, como LimboAI.
- **GDScript, no C#.** Godot 4 no exporta C# a la web.
- **"Clic para empezar".** El navegador no captura el mouse ni deja sonar nada
  hasta el primer clic.
- **Sonidos ya grabados.** Sin hilos, Godot no genera audio por código: exportá
  los efectos de [sfxr](https://sfxr.me) a WAV y sumalos al proyecto.
- **Versión.** Con **Godot 4.7** coinciden los cinco de abajo.

### Los que sumamos

1. **Godot MCP**: <https://github.com/tugcantopaloglu/godot-mcp>
   Deja que tu agente de IA maneje Godot: crear escenas, correr el juego, ver
   los errores y exportar. MIT, Godot 4.4 o más nuevo.
   *En el hub:* corre en tu máquina, no en el juego, así que no suma peso. En
   Claude Code:

   ```sh
   claude mcp add godot --env GODOT_PATH=/ruta/a/godot -- npx --yes @tugcantopaloglu/godot-mcp
   ```

   Le da al agente control sobre tu proyecto: usalo con el proyecto en git.

2. **Simple FPS Weapon System**: <https://github.com/Jeh3no/Godot-Simple-FPS-Weapon-System>
   Personaje en primera persona y cinco armas de ejemplo (pistola, rifle,
   escopeta, francotirador y lanzacohetes), con recarga, retroceso, explosión y
   polígono de tiro. Todo en GDScript. MIT, Godot 4.4 a 4.7.
   *En el hub:* la base más rápida para un FPS. Dos cuidados: los agujeros de
   bala usan `Decal`, que en la web no se ve (cambialo por un quad con textura),
   y algunos modelos piden crédito (CC BY): están en su README.

3. **LimboAI**: <https://github.com/limbonaut/limboai>
   Árboles de comportamiento y máquinas de estados para los enemigos, con editor
   y depurador visual. MIT. La 1.8 va con Godot 4.6 y 4.7; la 1.9, con 4.8.
   *En el hub:* bajá la versión **GDExtension**, que trae el binario web sin
   hilos (de 1 a 2 MB), y prendé Extensions Support. La documentación de Godot dice que
   esa opción pide los headers de aislamiento; en el código de la 4.8 el
   chequeo es sólo para los hilos. Probá el export antes de armar toda la IA.

4. **Sky3D**: <https://github.com/TokisanGames/Sky3D>
   Cielo con ciclo de día y noche, sol, luna, nubes y niebla, en GDScript. MIT,
   Godot 4.3 o más nuevo, con soporte para Compatibility.
   *En el hub:* su README trae dos ajustes para Compatibility. Las nubes y los
   reflejos son lo que más cuesta: bajalos para celular. La foto de la Vía
   Láctea es CC BY 4.0 (ESO/S. Brunier) y va en los créditos.

5. **GUT (Godot Unit Test)**: <https://github.com/bitwes/Gut>
   Tests en GDScript, desde el editor o la consola. MIT. La 9.7 va con Godot 4.7.
   *En el hub:* para que tu agente compruebe solo que el daño, la munición y el
   puntaje dan lo que tienen que dar. Dejá `addons/gut` y los tests fuera del
   export.

### Los que quedaron afuera, y qué usar

- **Terrain3D** ([repo](https://github.com/TokisanGames/Terrain3D)): terrenos
  grandes. Es muy bueno en escritorio, pero su propia documentación dice que el
  export web es muy experimental. *En su lugar:* modelá el mapa en Blender y
  exportalo a GLB.
- **maneki-vfx** ([repo](https://github.com/francosae/maneki-vfx)): explosiones
  y efectos escritos por tu agente. Sus autores todavía no lo probaron con
  Compatibility, el renderer de la web, y sólo hicieron pruebas de dibujo en
  macOS. *En su lugar:* la explosión que trae Simple FPS Weapon System.

---

## Fuente 4: 20 repos para armar el juego web (@JamesDa55049936)

Las otras fuentes son arte, audio y pipeline 3D. Esta es el otro lado: los
**motores y librerías** con los que un agente arma el juego en sí. La idea del
post es simple: antes de gastar miles de tokens haciendo a mano un sistema de
colisiones, un efecto de luz o un generador de mapas, **buscá la rueda ya hecha
en GitHub** y combiná piezas maduras.

Casi todos son permisivos (MIT, Apache 2.0, zlib). **La excepción es LYGIA**,
con licencia no comercial: leela antes de publicar o vender (ver
[Licencias y crédito](#licencias-y-crédito)).

### Motores y frameworks web

1. **Three.js**: <https://github.com/mrdoob/three.js>
   El motor 3D más usado en el navegador. MIT.
   *En el hub:* la base del camino recomendado para un 3D que subís como página:
   carga un GLB liviano (ver Fuente 2) y corre dentro del iframe, sin pedir nada
   afuera.

2. **Babylon.js**: <https://github.com/BabylonJS/Babylon.js>
   Motor 3D completo, con física, materiales y editor. Apache 2.0.
   *En el hub:* más pesado que Three.js; conviene si de verdad usás lo que trae.
   Medí cuánto suma al peso de Publicar antes de comprometerte.

3. **PlayCanvas**: <https://github.com/playcanvas/engine>
   Motor de juegos web pensado para cargar rápido en el celular. MIT.
   *En el hub:* buena opción para 3D que tiene que arrancar livianito en teléfono.

4. **LittleJS**: <https://github.com/KilledByAPixel/LittleJS>
   Motor 2D chico y rápido para pixel art y plataformas. MIT.
   *En el hub:* entra entero en el tope de Publicar (25 MB) sin pelear con el peso.

5. **Q1K3**: <https://github.com/phoboslab/q1k3>
   El código de un FPS minúsculo hecho para una jam de 13 KB. MIT.
   *En el hub:* referencia de cómo cabe un shooter entero en poquísimo. Léelo, no
   es una librería para importar.

### Calidad visual: posproceso, shaders y VFX

6. **Postprocessing**: <https://github.com/pmndrs/postprocessing>
   Glow, profundidad de campo y color de cine sobre Three.js. Licencia zlib.
   *En el hub:* sumá un efecto por vez y medí el FPS en celular; el posproceso es
   lo primero que baja los cuadros.

7. **LYGIA**: <https://github.com/patriciogonzalezvivo/lygia>
   Biblioteca enorme de shaders: agua, luz, materiales, ruido.
   **Licencia Prosperity: NO comercial** (prueba de 30 días).
   *En el hub:* para un juego gratis y sin fines de lucro, se puede. Para un juego
   **pago o comercial**, pedile una licencia al autor o usá otra cosa. No la trates
   como MIT.

8. **00GameDevs VFX**: <https://github.com/00vchannel/00GameDevs-VFX-Library>
   Biblioteca de efectos: explosiones, rayos, magia. MIT.
   *En el hub:* probá el peso y la licencia de cada efecto antes de meterlo.

9. **WebGL Fluid Simulation**: <https://github.com/PavelDoGreat/WebGL-Fluid-Simulation>
   Simulación de fluido en tiempo real para estelas, humo y agua. MIT.
   *En el hub:* es cara en GPU: bajá la resolución para el celular.

### Mundos y terreno procedural

10. **WaveFunctionCollapse**: <https://github.com/mxgmn/WaveFunctionCollapse>
    Genera mapas y niveles a partir de un ejemplo chico. **El código es MIT, pero
    las imágenes de muestra quedan fuera de la licencia.**
    *En el hub:* usá el algoritmo con tus propios tiles; no reuses las imágenes de
    ejemplo sin aclarar su origen.

11. **EZ-Tree**: <https://github.com/dgreenheck/ez-tree>
    Genera árboles y bosques en GLB para Three.js, con parámetros. MIT.
    *En el hub:* exportá y horneá; no generes miles de árboles en vivo en el celular.

12. **Procedural Terrains**: <https://github.com/ZyFou/ProceduralTerrains>
    Montañas y terreno procedural en Three.js. MIT.
    *En el hub:* buen punto de partida para un mundo abierto chico; cuidá los
    polígonos en teléfono.

13. **Spark**: <https://github.com/sparkjsdev/spark>
    Escenas reales con gaussian splatting en la web. MIT.
    *En el hub:* los archivos son pesados; medí cuánto tardan en cargar antes de
    apostar por esto, sobre todo con el tope de Publicar.

### Controles, física y feel

14. **Rapier**: <https://github.com/dimforge/rapier>
    Física de verdad: colisiones, gravedad y cuerpos rígidos, en WebAssembly.
    Apache 2.0.
    *En el hub:* sumala cuando el control ya se siente bien, no antes. Es el combo
    clásico con Three.js.

15. **Camera Controls**: <https://github.com/yomotsu/camera-controls>
    Cámara que sigue al jugador con suavidad, para Three.js. MIT.
    *En el hub:* apuntala a un objetivo estable que sigue al cuerpo, no al cuerpo
    que rebota con cada paso.

16. **ZzFX**: <https://github.com/KilledByAPixel/ZzFX>
    Genera efectos de disparo, salto y explosión en una línea, sin archivos. MIT.
    *En el hub:* suena recién después del primer toque o tecla, que es regla del
    navegador y del hub. Alternativa liviana a sfxr cuando no querés cargar WAV.

17. **Anime.js**: <https://github.com/juliangarnier/anime>
    Animación de menús, barras de vida y transiciones del HUD. MIT.
    *En el hub:* reusá las curvas de easing del hub (`globals.css`) y **respetá
    `prefers-reduced-motion`**.

18. **nipplejs**: <https://github.com/yoannmoinet/nipplejs>
    Joystick virtual para jugar en el celular con el pulgar. MIT.
    *En el hub:* súmalo temprano: muchos juegos del hub se juegan en teléfono.

### Multijugador y publicación

19. **Trystero**: <https://github.com/dmotz/trystero>
    Multijugador P2P sin servidor propio. MIT.
    *En el hub:* sólo si el juego vive en **tu** sitio. El sandbox del hub bloquea
    WebSockets y pedidos afuera, así que un juego subido es de a uno.

20. **vite-plugin-singlefile**: <https://github.com/richardtallent/vite-plugin-singlefile>
    Empaqueta todo el juego en un solo HTML. MIT.
    *En el hub:* encaja justo con lo que pide Publicar: archivos propios, sin pedidos
    afuera. El resultado se sube directo.

### Prompt para combinar (plantilla)

El post trae un ejemplo de cómo pedírselo a un agente. Es una plantilla:
cambiá el género y los efectos, y mantené las dos últimas frases (probar y
empaquetar).

> Usando **Three.js + Rapier + Postprocessing + ZzFX**, desarrollá un
> **\<género, p. ej. juego de carreras de motos de agua\>**.
> Que tenga **\<mecánicas, p. ej. olas dinámicas, derrape con salpicaduras,
> colisiones reales, nitro, cámara en tercera persona, rivales con IA y tabla de
> tiempos\>**.
> **Priorizá reusar librerías open source maduras** y que ande en computadora y
> celular. Cuando esté, abrí el navegador, jugalo solo, sacá capturas, revisá el
> FPS y los problemas de colisión, seguí optimizando, y al final empaquetalo como
> una página web lista para compartir.

Cuidados para el hub: cambiá LYGIA por otra cosa si el juego es comercial;
dejá el multijugador (Trystero) sólo para un juego alojado en tu sitio, no para
uno subido a Publicar.

---
## Lo que sumó el hub

### Para conectar a tu agente

Tienen servidor MCP: tu agente busca ahí solo.

1. **OpenGame: Game UI Database**: <https://opengame.io/gui> (`https://gui.opengame.io/mcp`)
   Pantallas de juego en sets completos: menú, HUD, pausa y resultados con un mismo
   estilo. Uso libre, salvo revenderlas.
   *En el hub:* referencia de orden y tamaños, no arte del juego.
2. **OpenGame: Game Character Database**: <https://opengame.io/gcd> (`https://characters.opengame.io/mcp`)
   Personajes 3D en GLB, con esqueleto y animaciones que se intercambian.
   *En el hub:* van adentro de un juego, gratis. Los archivos sueltos no se vuelven a
   publicar, tampoco en un repo público. La herramienta `get_3d_characters` del hub le
   explica a un agente cómo conectarla y qué archivos entran en el tope de Publicar.
3. **Polyfork**: <https://polyfork.dev> (`https://polyfork.dev/mcp`)
   Modelos low poly gratis en GLB.
   *En el hub:* también se buscan desde `/modelos`.
4. **Tripo**: <https://www.tripo3d.ai> (`https://msapi.tripo3d.ai/mcp`)
   Hace un modelo 3D a partir de una imagen, con esqueleto y texturas. Pide cuenta y
   gasta créditos.
   *En el hub:* buscá antes un modelo ya hecho.
5. **ElevenLabs**: <https://elevenlabs.io/sound-effects> (`https://api.elevenlabs.io/v1/mcp`)
   Efectos de sonido, música y voces. Pide cuenta y gasta créditos.
   *En el hub:* para sonidos simples alcanza con sfxr.

### Para Blender

6. **Procedural Animation Skill**: <https://github.com/remi-kailli/blender-procedural-animation-skill>
   Una skill para que un agente anime en Blender con código. Revisá la licencia.
7. **GameRig**: <https://github.com/Arminando/GameRig>
   Esqueletos para juegos, sobre Rigify.
8. **Expy Kit**: <https://github.com/pKrime/Expy-Kit>
   Pasa animaciones de un esqueleto a otro. Revisá la licencia.
9. **PyMeshFix**: <https://github.com/pyvista/pymeshfix>
   Cierra agujeros y arregla mallas rotas antes de exportar.
10. **Camera Shakify**: <https://github.com/EatTheFuture/camera_shakify>
    Temblor de cámara natural, para tráilers y escenas. Revisá la licencia.

### 3D por código (Bob)

11. **Bob**: <https://github.com/Bndrwe/bob>
    Modelador 3D por código, pensado para agentes y con licencia **MIT**. Es un
    solo binario estático de unos 1,3 MB, sin dependencias, para Linux, macOS y
    Windows (64 bits), y renderiza en la CPU: no hace falta GPU. El agente corre
    `bob spec` (unos 1.200 tokens para aprender el lenguaje), escribe un script corto y
    Bob modela, ilumina, renderiza y devuelve chequeos compactos (si la malla
    cierra, cuántas piezas, agujeros, volumen, caja). Exporta **GLB con clips de
    animación nombrados** para motores de juego (probado en three.js y Godot),
    además de STL, imágenes y GIF/video. Trae física (caídas, bisagras, soga,
    tela, soft body), pelaje, clima y esqueletos con ciclos de caminata. Corre
    desde la terminal o como **servidor MCP**.
    *En el hub:* úsalo para props, objetos, escenas y assets procedurales o con
    física de un juego 3D en la web (three.js y demás, cargando el GLB). No sirve
    para juegos 2D, y para personajes orgánicos suele convenir Tripo. El autor
    compara contra Blender y dice que es mucho más rápido, pero son **mediciones
    del propio autor**: tomalas con pinzas. Es **muy nuevo** (diciembre de 2026).
    Lo encontramos por un post de
    [@guyu_inst](https://x.com/guyu_inst/status/2138922326926201045); el autor es
    [@bndrw88](https://x.com/bndrw88) (el repo es de
    [Bndrwe](https://github.com/Bndrwe)). Complementa los catálogos 3D de
    esta guía (OpenGame y Polyfork para modelos ya hechos, Tripo para personajes).

### Skills de agente y video para crear juegos 3D

Dos paquetes de skills que un agente lee y sigue paso a paso, más un code2video
opcional para el tráiler. Los encontramos por un post de
[@mugen_drift](https://x.com/mugen_drift/status/2138866809675583619).

12. **MengTo Skills**: <https://github.com/MengTo/Skills>
    Biblioteca de skills de agente para quien diseña y construye con Codex, Claude
    o Cursor, con licencia **MIT**. Son cientos de skills ordenadas por categoría,
    con pasos, fragmentos de código y límites; cubren desarrollo de juegos,
    personajes 3D, animación, interacción y combate, entre otras.
    Algunas skills concretas para armar un juego, según su README:
    - Desarrollo de juegos: `build-game-camera-controls`, `image-to-rigged-character`,
      `build-3d-character-selector`, `build-game-inventory`, `optimize-threejs-games`,
      `test-playable-web-games` y `ship-web-games`.
    - Combate: `build-elemental-spells`, `game-dev-combat-animation` y
      `game-dev-combat-skill-polish`.
    - Render 3D e interacción: `rig-modular-characters`, `simulate-character-cloth`,
      `control-camera-lenses`, `hover-particle-dissolve` e `interactive-topography`.
    *En el hub:* es la recomendación principal para un agente que arma un juego.
    El agente abre la skill que necesita (un personaje riggeado, una animación
    procedural, un sistema de combate) y sigue sus pasos, en vez de improvisar.
13. **Blender Skills**: <https://github.com/EL4CTEO/blender-skills>
    Skills profesionales de Blender para un agente de IA, con licencia **MIT**,
    para **Blender 5.2 LTS y 5.3** (los splats gaussianos nativos piden la 5.3).
    Cubren modelado, materiales, rigging, física, cámara, iluminación, render, QA
    automático, optimización de assets y export a FBX/GLB/USD con verificación.
    *En el hub:* necesita Python 3.9+ y **Blender instalado**, y es un pipeline de
    assets **offline**, no un runtime web: generá el GLB con estas skills y
    cargalo en Three.js. Para un asset rápido suele convenir reusar un modelo ya
    hecho (OpenGame, Polyfork) o Tripo, o **Bob**
    (<https://github.com/Bndrwe/bob>), un motor 3D para agentes que viene en un
    binario liviano y sin dependencias: es más liviano para assets rápidos. Dejá
    estas skills de Blender para el trabajo fino.
14. **Nanolize**: <https://github.com/NVlabs/nanolize>
    Code2video con licencia **Apache 2.0**: convierte un brief escrito en un
    video, coordinando agentes para armar la escena en Blender, animar la cámara y
    sincronizar el audio. Dice gastar menos tokens, pero esas mediciones son del
    propio repo: tomalas con pinzas.
    Ojo con la escala: según su README, el harness multiagente corre sobre un
    cluster Linux con Slurm, no es una herramienta local simple. La skill suelta
    de Nano Code2Video sí le sirve a un solo agente para escribir el código que
    arma la escena 3D, anima la cámara y sincroniza el sonido.
    *En el hub:* **opcional**, y solo para el tráiler del juego, no para los
    assets que cargás en la web.

### Animación humana procedural

15. **Ajian Motion**: <https://github.com/Ajian-Motion/ajian-motion>
    Motor open source (**MIT**) de animación humana procedural, de TY
    ([@ycwdjb599-hub](https://github.com/ycwdjb599-hub)). Genera caminatas,
    carreras, giros firmados, saltos, parkour continuo y gestos con tiempos, y
    exporta el movimiento como **JSON o BVH** para pasarlo a cualquier esqueleto
    humanoide, incluidos los personajes de OpenGame. No dibuja un personaje:
    produce la animación como datos.
    *En el hub:* úsalo cuando el movimiento que necesitás no está en un set ya
    hecho. La herramienta `get_character_motion` del hub le explica a un agente
    cómo instalar el motor en un entorno aislado, generar y revisar una
    animación, exportarla y pasarla a un esqueleto, reusando los helpers de
    retargeting que ya están en esta guía (Expy-Kit, UniRig). El motor y el
    movimiento que generás con las entradas del propio proyecto son **MIT**. El
    personaje **Ajian AC02** que trae el kit tiene **términos aparte y no
    comerciales** ([AJIAN-CHARACTER.md](https://github.com/Ajian-Motion/ajian-motion/blob/main/licenses/AJIAN-CHARACTER.md)):
    no lo modifiques, redistribuyas ni vendas, y dejá el archivo del personaje,
    Start.html y el kit completo fuera de las subidas y del repo. El mapa de
    licencias del upstream está en
    [NOTICE.md](https://github.com/Ajian-Motion/ajian-motion/blob/main/NOTICE.md).

---

## Checklist de creación para juegos del Hub

Qué herramienta tocar en cada etapa. No hace falta usarlas todas: elegí según el
juego (2D, 3D, terminal).

1. **Idea y alcance.** Mirá postmortems (**Game Developer**) y charlas
   (**GDC Vault**); dimensioná el género con **SteamDB** / **Gamalytic**. Si
   querés terminar algo chico y completo, entrá a una **itch.io Game Jam**.
2. **Arquitectura.** Ordená el código con **Game Programming Patterns**
   (game loop, state machine) para que después encaje con el SDK del hub.
3. **Arte 2D.** Fijá una paleta en **Lospec**, sumá íconos de **Game-icons.net**
   (con crédito CC BY) y una tipografía de **Google Fonts** (subida con el build).
4. **Niveles y mundo.** Dibujá los mapas en **Tiled**; para pathfinding, hex
   grids o generación procedural, **Red Blob Games**.
5. **Arte 3D (pipeline).** Base con **MakeHuman** → riggeá con **UniRig** →
   movimiento secundario con **Spring Bones** → limpiá con **PyMeshLab** /
   **MeshLib** → texturas por capas con **Ucupaint** → geometría procedural con
   **geonodes** → automatizá con **Blender MCP**. Si el juego va en Godot, leé
   primero [cuánto pesa y por dónde entra](#antes-de-elegir-godot-cuánto-pesa-y-por-dónde-entra).
6. **Efectos.** Shaders de **Shadertoy** (aprendé con **The Book of Shaders**);
   humo/fuego con **Mantaflow** / **OpenVDB**, horneados; renders con **Cycles**.
7. **Exportar a la web.** Pasá el 3D a **GLB** con **glTF Blender IO**,
   optimizado y liviano para Three.js dentro del iframe.
8. **Audio.** SFX con **sfxr**, música con **BeepBox**, y lo que falte en
   **Freesound** (revisá la licencia archivo por archivo).
9. **Game feel.** Animá con curvas de **Easings.net**, reusando los tokens de
   [`globals.css`](../src/app/globals.css). Respetá `prefers-reduced-motion`.
10. **UI/HUD.** Inspirate en **Game UI Database** sin pelear con el marco del
    launcher (puntaje, reinicio, pantalla completa).
11. **Accesibilidad.** Pasá tu juego por **Game Accessibility Guidelines**
    (mínimo, el nivel básico).
12. **Integrar al hub.** Sumá el juego al catálogo y, si querés puntajes y
    logros, el [SDK del hub](../README.es.md#sdk-del-hub-opcional). Revisá
    ["Cómo sumar un juego"](../README.es.md#cómo-sumar-un-juego).
13. **Presentar.** Capturas de la ficha con `pnpm capture:screens`; trailer y
    previews con **FFmpeg**; la página y el lanzamiento con **How To Market A
    Game**.

---

## Licencias y crédito

- **Siempre** revisá la licencia antes de usar un asset en un juego que vas a
  publicar. Las más comunes acá: CC0 (sin atribución), CC BY (pide crédito),
  CC BY-SA (crédito + compartir igual). **Freesound** es archivo por archivo.
- Los 13 repos de la Fuente 2 y los 5 de la Fuente 3 son **open source**, cada uno con su licencia:
  leela antes de redistribuir o incluir su código.
- Los 20 repos de la **Fuente 4** son casi todos permisivos (MIT, Apache 2.0,
  zlib), con **dos salvedades** que verificamos leyendo su licencia:
  - **LYGIA** usa la **Prosperity Public License 3.0.0**, que es **no comercial**:
    permite uso sin fines de lucro y una prueba comercial de 30 días. Para un
    juego pago o comercial hay que pedirle una licencia al autor. No es open
    source en el sentido habitual; no la trates como MIT.
  - **WaveFunctionCollapse** tiene el código en **MIT**, pero sus imágenes y tiles
    de muestra quedan **fuera de la licencia**: usá tus propios assets.
- Si tu juego entra al hub, su licencia y sus créditos van en la ficha y en
  [`/creditos`](https://stellargame.vercel.app/es/creditos) (ver
  ["Créditos, licencias y bajas"](../README.es.md#créditos-licencias-y-bajas)).

Gracias a [@theozguratillay](https://x.com/theozguratillay/status/2134227253055684950),
a [@0xKense1](https://x.com/0xKense1/status/2134300535754805653) y a
[@JamesDa55049936](https://x.com/JamesDa55049936/status/2138417351460864376) por las
tres listas que arman esta guía.

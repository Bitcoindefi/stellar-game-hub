# Ports web

Juegos open source que sólo salían para escritorio y que compilamos a web
nosotros. Cada carpeta tiene lo justo para rehacer el build exacto que sirve
el hub en `public/games/<id>/`:

- `build.sh`: el script del build. Emscripten 7.0.5, un solo hilo: sin
  pthreads, sin SharedArrayBuffer y sin headers COOP/COEP.
- `patches/`: los cambios al original, para aplicar con `patch -p1`. El
  script `make_patch.py` o `make-patches.py`, si está, los regenera desde el
  original sin tocar.
- `shell.html` y `pre.js` (en Passage, dentro de `web/`): la página que
  envuelve al wasm y el código que monta el guardado en IndexedDB.
- `UPSTREAM.txt`: el repositorio y el commit exacto del original, las
  dependencias con su commit o sha256, la licencia y qué cambia el port.
- Los avisos de licencia que viajan con el build (`NOTICE.txt`,
  `LICENSES.txt`).

**Qué no hay acá** (decisión del dueño, 2026-12-18): ni tarballs de código ni
copias del árbol del original. El código del original se enlaza por su
commit exacto. Para las licencias GPL, el código fuente correspondiente es el
original en ese commit más esta carpeta; la ficha de cada juego enlaza las
dos cosas en "Licencia y código", y /creditos también.

| Juego | Original | Commit | Licencia del código |
|---|---|---|---|
| `hex-a-hop` | https://sourceforge.net/projects/hexahop/ | `f3fc6e3f4682d8b3dc811849daf420749a136a4a` | GPL-2.0-or-later |
| `passage` | https://github.com/jasonrohrer/passage (y minorGems) | `2f713f261dc907f6feda106ebbee0464eeab791d` | Dominio público |
| `pingus` | https://github.com/Pingus/pingus | `ef3a8ee41b6bd401efec2db95a0cb9e5be80008e` | GPL-3.0-or-later |

Los tres van en la sección Juegos, con `origin: "port"` y la etiqueta "Port
web no oficial" (src/lib/games/ports.ts).

## Rehacer un build

Los scripts escriben en `../dist`, así que cada uno corre desde una carpeta
`port/` propia, fuera del repo:

```sh
mkdir -p ~/ports-work/pingus
cp -r ports/pingus ~/ports-work/pingus/port
EMSDK=/ruta/al/emsdk bash ~/ports-work/pingus/port/build.sh
ports/install-port.sh pingus ~/ports-work/pingus/dist
```

Cada `build.sh` dice al principio qué variables usa (dónde está el emsdk y
dónde clona el original). `install-port.sh` copia el build a
`public/games/<id>/`, suma `/sdk/hosted-shim.js` como primer script y se
niega a copiar archivos comprimidos. Después, `pnpm capture:screens <id>` y
`pnpm screens:manifest` para las capturas.

## Cambios al integrarlos al hub

- Hex-a-hop: `build.sh` ya no arma el tarball del código (paso 7) y
  `NOTICE.txt` enlaza el commit del original. El build de
  `public/games/hex-a-hop/` se compiló antes de ese cambio: los binarios son
  los mismos, y su `NOTICE.txt` y su carpeta `port/` se copiaron de acá.
- Pingus: el link "Código fuente y licencias" de `shell.html` apunta a
  `source/index.html`, porque una carpeta en `/games/` redirige a una página
  del hub. El mismo cambio está en el `index.html` y en `source/` del build.
- Los tres: `hosted-shim.js` va primero en `index.html` (lo pone
  `install-port.sh`).

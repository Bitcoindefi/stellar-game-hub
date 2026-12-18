#!/usr/bin/env bash
# Copia el build de un port web al hub, en public/games/<id>/.
#
#   ports/install-port.sh <id> <carpeta dist del build>
#
# Reemplaza la carpeta entera, suma public/sdk/hosted-shim.js como primer
# script de index.html (como en todo build alojado), suma la copia de
# ports/<id>/ si el build no trae una y deja los archivos sin permiso de
# ejecución. Se niega a copiar tarballs: el código del original se
# enlaza por su commit, no se sube (ver ports/README.md).
set -euo pipefail

ID=${1:?id del juego}
DIST=${2:?carpeta dist del build}
HUB=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DEST="$HUB/public/games/$ID"

[ -f "$DIST/index.html" ] || { echo "no hay index.html en $DIST" >&2; exit 1; }
if find "$DIST" \( -name '*.tar' -o -name '*.tar.*' -o -name '*.tgz' -o -name '*.zip' \) | grep -q .; then
  echo "$DIST tiene un archivo comprimido: no va al repo (ver ports/README.md)" >&2
  exit 1
fi

rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$DIST/." "$DEST/"

# ports/<id>/ viaja con el build: "Cómo lo armamos" enlaza esa copia, que
# sirve el hub (ver portServedScripts en src/lib/games/ports.ts). Hex-a-hop
# la trae en port/ y Pingus en source/ (las arman sus build.sh); si no hay
# ninguna, va en port/.
if [ ! -d "$DEST/port" ] && [ ! -d "$DEST/source" ]; then
  cp -r "$HUB/ports/$ID" "$DEST/port"
fi

python3 - "$DEST/index.html" <<'PY'
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    html = f.read()
tag = '<script src="/sdk/hosted-shim.js"></script>'
if tag not in html:
    anchor = "<meta charset=utf-8>"
    if html.count(anchor) != 1:
        sys.exit("index.html: no encuentro <meta charset=utf-8> una sola vez")
    html = html.replace(anchor, anchor + tag, 1)
with open(path, "w", encoding="utf-8", newline="\n") as f:
    f.write(html)
PY

find "$DEST" -type f -exec chmod 644 {} +
echo "$ID instalado en public/games/$ID ($(du -sh "$DEST" | cut -f1))"

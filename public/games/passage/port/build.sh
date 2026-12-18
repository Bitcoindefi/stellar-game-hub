#!/bin/bash
# Passage (Jason Rohrer, public domain) web build for the hub.
#
# Reproduces dist/ from the pinned upstream sources plus the files in this
# folder (patches/, web/). Single-threaded wasm: no pthreads, no
# SharedArrayBuffer, no COOP/COEP headers needed.
#
# Requirements: git, patch, Emscripten (tested with emsdk 7.0.5).
# Usage: build.sh [output dir]   (default: ../dist next to this folder)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="${1:-$(dirname "$HERE")/dist}"
WORK="$(dirname "$HERE")/build"

PASSAGE_REPO="https://github.com/jasonrohrer/passage.git"
PASSAGE_COMMIT="2f713f261dc907f6feda106ebbee0464eeab791d"
MINORGEMS_REPO="https://github.com/jasonrohrer/minorGems.git"
MINORGEMS_COMMIT="2e89fd7d1ffc8bc65d545e0082b62c53799acdf2"

# Local clones (pinned); cloned if missing.
SRC_ROOT="${HUB_SRC:-/root/hub-src}"

if [ -f /root/emsdk/emsdk_env.sh ] && ! command -v emcc >/dev/null 2>&1; then
  # shellcheck disable=SC1091
  source /root/emsdk/emsdk_env.sh >/dev/null
fi
command -v emcc >/dev/null || { echo "emcc not found"; exit 1; }

fetch_pinned() { # repo commit dir
  local repo="$1" commit="$2" dir="$3"
  if [ ! -d "$dir/.git" ]; then
    mkdir -p "$dir"
    git -C "$dir" init -q
    git -C "$dir" remote add origin "$repo"
  fi
  if ! git -C "$dir" cat-file -e "$commit^{commit}" 2>/dev/null; then
    local i
    for i in 1 2 3; do
      timeout 300 git -C "$dir" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=30 \
        fetch --depth 1 origin "$commit" && break
      sleep 3
    done
  fi
  git -C "$dir" cat-file -e "$commit^{commit}"
}

fetch_pinned "$PASSAGE_REPO" "$PASSAGE_COMMIT" "$SRC_ROOT/passage"
fetch_pinned "$MINORGEMS_REPO" "$MINORGEMS_COMMIT" "$SRC_ROOT/minorGems"

# Fresh tree: <WORK>/src/passage and <WORK>/src/minorGems, as the upstream
# Makefile expects (ROOT_PATH = ../.. from passage/gameSource).
rm -rf "$WORK"
mkdir -p "$WORK/src/passage" "$WORK/src/minorGems"
git -C "$SRC_ROOT/passage" archive "$PASSAGE_COMMIT" | tar -x -C "$WORK/src/passage"
git -C "$SRC_ROOT/minorGems" archive "$MINORGEMS_COMMIT" | tar -x -C "$WORK/src/minorGems"

for p in "$HERE"/patches/*.patch; do
  echo "applying $(basename "$p")"
  patch -p1 -d "$WORK/src" --forward --batch < "$p"
done

G="$WORK/src/passage/gameSource"
MG="$WORK/src/minorGems"

# Same source lists as gameSource/Makefile.all (GnuLinux platform paths).
GAME_SOURCES="game.cpp landscape.cpp blowUp.cpp World.cpp map.cpp common.cpp
  score.cpp musicPlayer.cpp Timbre.cpp Envelope.cpp"
MG_SOURCES="io/file/linux/PathLinux.cpp util/stringUtils.cpp
  util/StringBufferOutputStream.cpp util/SettingsManager.cpp
  system/unix/TimeUnix.cpp system/linux/ThreadLinux.cpp
  crypto/hashes/sha1.cpp formats/encodingUtils.cpp"

CFLAGS="-O2 -I$WORK/src -Wall -Wno-unused-but-set-variable -Wno-unused-variable -Wno-format -Wno-sometimes-uninitialized"

mkdir -p "$WORK/obj"
OBJS=""
for f in $GAME_SOURCES; do
  o="$WORK/obj/game_${f%.cpp}.o"
  em++ $CFLAGS -c "$G/$f" -o "$o"
  OBJS="$OBJS $o"
done
for f in $MG_SOURCES; do
  o="$WORK/obj/mg_$(echo "${f%.cpp}" | tr '/' '_').o"
  em++ $CFLAGS -c "$MG/$f" -o "$o"
  OBJS="$OBJS $o"
done

# Game data exactly as build/source/runToBuild lays it out next to the
# binary: graphics/*.tga, music/*.tga and settings/*.ini (the committed
# TGA files, so ImageMagick is not needed).
DATA="$WORK/data"
mkdir -p "$DATA/graphics" "$DATA/music" "$DATA/defaults/settings"
cp "$G"/graphics/*.tga "$DATA/graphics/"
cp "$G"/music/*.tga "$DATA/music/"
cp "$G"/settings/*.ini "$DATA/defaults/settings/"

rm -rf "$OUT"
mkdir -p "$OUT"

# -sASYNCIFY lets the original blocking loops (title wait, frame sleep)
# yield to the browser through emscripten_sleep().
em++ -O2 $OBJS -o "$OUT/index.html" \
  --shell-file "$HERE/web/shell.html" \
  --pre-js "$HERE/web/pre.js" \
  --preload-file "$DATA/graphics@/graphics" \
  --preload-file "$DATA/music@/music" \
  --preload-file "$DATA/defaults@/defaults" \
  -lidbfs.js \
  -sASYNCIFY=1 -sASYNCIFY_STACK_SIZE=65536 \
  -sALLOW_MEMORY_GROWTH=1 -sENVIRONMENT=web -sEXIT_RUNTIME=0 \
  -sFORCE_FILESYSTEM=1 \
  -sDEFAULT_LIBRARY_FUNCS_TO_INCLUDE='$addRunDependency,$removeRunDependency'

# Licences and notices travel with the build.
cp "$HERE/LICENSES.txt" "$OUT/LICENSES.txt"
cp "$MG/no_copyright.txt" "$OUT/minorGems-no_copyright.txt"

echo "built into $OUT"
ls -la "$OUT"

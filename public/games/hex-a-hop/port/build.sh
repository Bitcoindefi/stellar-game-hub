#!/usr/bin/env bash
# Hex-a-hop web port: exact build script (GPL corresponding source).
#
# Builds a single-threaded WebAssembly version of Hex-a-hop (SDL2 + Emscripten)
# from the official upstream repository, pinned to one commit, plus the patches
# in ./patches. No SharedArrayBuffer, no COOP/COEP headers needed.
#
# Usage: bash build.sh            (output goes to ../dist)
# Env overrides: HAH_SRC (upstream clone), EMSDK_DIR, HAH_FONT, HAH_FONT_COPYRIGHT
set -euo pipefail

PORT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(dirname "$PORT_DIR")
UPSTREAM_REPO=https://git.code.sf.net/p/hexahop/code
UPSTREAM_COMMIT=f3fc6e3f4682d8b3dc811849daf420749a136a4a
SRC=${HAH_SRC:-/root/hub-src/hex-a-hop}
EMSDK_DIR=${EMSDK_DIR:-/root/emsdk}
# DejaVu Sans Bold is the font upstream recommends for its SDL_ttf build
# (configure.ac). Taken from the Ubuntu package fonts-dejavu-core.
FONT=${HAH_FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf}
FONT_COPYRIGHT=${HAH_FONT_COPYRIGHT:-/usr/share/doc/fonts-dejavu-core/copyright}
BUILD=$ROOT/build
DIST=$ROOT/dist

# shellcheck disable=SC1091
source "$EMSDK_DIR/emsdk_env.sh" >/dev/null 2>&1
echo "emcc: $(emcc --version | head -1)"

# 1. Upstream source at the pinned commit.
if [ ! -d "$SRC/.git" ]; then
  git clone "$UPSTREAM_REPO" "$SRC"
fi
if ! git -C "$SRC" cat-file -e "$UPSTREAM_COMMIT^{commit}" 2>/dev/null; then
  git -C "$SRC" fetch origin
fi
rm -rf "$BUILD"
mkdir -p "$BUILD/tree" "$BUILD/obj" "$BUILD/data"
git -C "$SRC" archive "$UPSTREAM_COMMIT" | tar -x -C "$BUILD/tree"

# 2. Patches.
for p in "$PORT_DIR"/patches/*.patch; do
  echo "applying $(basename "$p")"
  patch -d "$BUILD/tree" -p1 --forward --no-backup-if-mismatch < "$p"
done

# 3. Game data: only upstream's "freedata" list (data/Makefile.am). The
#    *-nonfree sound files are never shipped.
T=$BUILD/tree
mapfile -t FREEDATA < <(awk '
  /^freedata = /{f=1; next}
  f { cont = ($0 ~ /\\$/); gsub(/[\\ \t]/, ""); if ($0 != "") print; if (!cont) f=0 }
' "$T/data/Makefile.am")
[ "${#FREEDATA[@]}" -gt 10 ] || { echo "could not read freedata list" >&2; exit 1; }
for f in "${FREEDATA[@]}"; do
  case "$f" in *nonfree*) echo "refusing non-free file $f" >&2; exit 1;; esac
  cp "$T/data/$f" "$BUILD/data/"
done
cp "$FONT" "$BUILD/data/DejaVuSans-Bold.ttf"

# 3b. config.h, as upstream's CMake build would generate it from
#     src/config.h.cmake (no NLS, standard POSIX headers present).
mkdir -p "$BUILD/gen"
sed -e 's/#cmakedefine \(HAVE_\(INTTYPES_H\|MEMORY_H\|STDINT_H\|STDLIB_H\|STRINGS_H\|STRING_H\|SYS_STAT_H\|SYS_TYPES_H\|UNISTD_H\|LIBM\)\)$/#define \1 1/' \
    -e 's/#cmakedefine STDC_HEADERS$/#define STDC_HEADERS 1/' \
    -e 's|#cmakedefine \([A-Z_]*\)$|/* #undef \1 */|' \
    -e 's|@hah_EXENAME@|hex-a-hop|g; s|@hah_PACKAGENAME@|Hex-a-hop|g' \
    -e 's|@hah_VERSION@|1.1.0|g; s|@hah_HOMEPAGE@|https://hexahop.sourceforge.net|g' \
    "$T/src/config.h.cmake" > "$BUILD/gen/config.h"
if grep -q '@hah_\|#cmakedefine' "$BUILD/gen/config.h"; then echo "config.h not fully generated" >&2; exit 1; fi

# 4. Compile.
PORTS=(-sUSE_SDL=2 -sUSE_SDL_IMAGE=2 '-sSDL2_IMAGE_FORMATS=["png"]'
       -sUSE_SDL_TTF=2 -sUSE_SDL_MIXER=2 '-sSDL2_MIXER_FORMATS=["ogg"]')
DEFS=(-DNDEBUG -DHAVE_CONFIG_H "-I$BUILD/gen" '-DDATADIR="/data"'
      '-DLOCALEDIR="/locale"' '-DFONT_PATH="DejaVuSans-Bold.ttf"')
CFLAGS=(-O2 -Wall -Wno-unused-but-set-variable "${DEFS[@]}" "${PORTS[@]}")
OBJS=()
for f in gfx.cpp hex_puzzzle.cpp i18n.cpp sfx.cpp text.cpp; do
  em++ "${CFLAGS[@]}" -std=gnu++14 -c "$T/src/$f" -o "$BUILD/obj/${f%.*}.o"
  OBJS+=("$BUILD/obj/${f%.*}.o")
done
for f in system-directory.c system-relative.c; do
  emcc "${CFLAGS[@]}" -c "$T/src/$f" -o "$BUILD/obj/${f%.*}.o"
  OBJS+=("$BUILD/obj/${f%.*}.o")
done

# 5. Link: single-threaded wasm, data preloaded at /data, IDBFS for saves.
rm -rf "$DIST"
mkdir -p "$DIST"
em++ -O2 "${PORTS[@]}" "${OBJS[@]}" -o "$DIST/index.html" \
  -lidbfs.js \
  -sENVIRONMENT=web -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1048576 \
  --preload-file "$BUILD/data@/data" \
  --pre-js "$PORT_DIR/pre.js" \
  --shell-file "$PORT_DIR/shell.html"

# 6. Licenses and notices next to the binaries.
L=$DIST/licenses
mkdir -p "$L/hex-a-hop/assets" "$L/third-party"
cp "$T/COPYING" "$L/hex-a-hop/COPYING-GPL-2.0.txt"
# The hub distributes this build under GPLv3 ("version 2 or later"), so the
# GPLv3 text ships too (Debian/Ubuntu base-files has it).
GPL3_TEXT=${GPL3_TEXT:-/usr/share/common-licenses/GPL-3}
[ -f "$GPL3_TEXT" ] || { echo "no GPLv3 text at $GPL3_TEXT (set GPL3_TEXT)" >&2; exit 1; }
cp "$GPL3_TEXT" "$L/hex-a-hop/COPYING-GPL-3.0.txt"
cp "$T/AUTHORS" "$T/README" "$L/hex-a-hop/"
cp "$T/debian/copyright" "$L/hex-a-hop/copyright-debian.txt"
for f in "${FREEDATA[@]}"; do
  [ -f "$T/data/$f.xml" ] && cp "$T/data/$f.xml" "$L/hex-a-hop/assets/"
done
cp "$FONT_COPYRIGHT" "$L/third-party/DejaVu-fonts-copyright.txt"
CACHE=$(em-config CACHE)
copy_port_license() { # name, glob under ports dir
  local name=$1 pattern=$2 found
  found=$(find "$CACHE/ports" -maxdepth 4 -path "$pattern" -type f 2>/dev/null | head -1)
  if [ -n "$found" ]; then cp "$found" "$L/third-party/$name.txt"; else echo "no license file for $name ($pattern)" >&2; exit 1; fi
}
copy_port_license SDL2 '*/sdl2/SDL-release-*/LICENSE.txt'
copy_port_license SDL2_image '*/sdl2_image/SDL_image-release-*/LICENSE.txt'
copy_port_license SDL2_ttf '*/sdl2_ttf/SDL_ttf-release-*/LICENSE.txt'
copy_port_license SDL2_mixer '*/sdl2_mixer/SDL_mixer-release-*/LICENSE.txt'
copy_port_license libpng '*/libpng/libpng-*/LICENSE'
copy_port_license zlib '*/zlib/zlib-*/LICENSE'
copy_port_license freetype '*/freetype/freetype-*/docs/FTL.TXT'
copy_port_license freetype-LICENSE '*/freetype/freetype-*/LICENSE.TXT'
copy_port_license harfbuzz '*/harfbuzz/harfbuzz-*/COPYING'
copy_port_license libogg '*/ogg/libogg-*/COPYING'
copy_port_license libvorbis '*/vorbis/libvorbis-*/COPYING'
cp "$PORT_DIR/NOTICE.txt" "$DIST/NOTICE.txt"

# 7. Corresponding source. The port folder (this script, patches, shell,
#    pre-js, notices) ships inside dist/port. The upstream source is the
#    pinned commit above, linked from NOTICE.txt. No source tarball is made
#    (Stellar Game Hub owner decision, 2026-12-18: the hub publishes only the
#    port folder plus the link to the exact upstream commit).
mkdir -p "$DIST/port"
cp -r "$PORT_DIR/." "$DIST/port/"

echo "done: $(du -sh "$DIST" | cut -f1) in $DIST"
ls -la "$DIST"

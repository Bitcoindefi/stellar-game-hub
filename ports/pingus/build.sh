#!/usr/bin/env bash
# Builds the unofficial single-threaded web port of Pingus (GPL-3.0-or-later).
#
# This script, patches/ and shell.html are the complete corresponding
# source of the published build, together with the upstream sources
# pinned below. Every input is fetched from its official upstream at an
# exact commit (or a checksummed release tarball) and verified.
#
# Requirements: Emscripten SDK 7.0.5 (emsdk), cmake >= 3.21, make,
# python3, git, curl, patch. No Nix needed.
#
# Usage:
#   EMSDK=/root/emsdk ./build.sh
# Environment (all optional):
#   EMSDK    emsdk checkout to source (default /root/emsdk)
#   SRC_ROOT where upstream sources are cloned (default /root/hub-src)
#   WORK     build directory (default <port>/../build)
#   OUT      output directory (default <port>/../dist)
#   JOBS     parallel jobs (default nproc)
set -euo pipefail

PORT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EMSDK="${EMSDK:-/root/emsdk}"
SRC_ROOT="${SRC_ROOT:-/root/hub-src}"
WORK="${WORK:-$(dirname "$PORT_DIR")/build}"
OUT="${OUT:-$(dirname "$PORT_DIR")/dist}"
JOBS="${JOBS:-$(nproc)}"
export JOBS

EMSDK_VERSION=7.0.5

# ---- Pinned upstream inputs ------------------------------------------------
PINGUS_URL=https://github.com/Pingus/pingus.git
PINGUS_COMMIT=ef3a8ee41b6bd401efec2db95a0cb9e5be80008e
SDL_URL=https://github.com/libsdl-org/SDL.git
SDL_TAG=release-3.4.22
SDL_COMMIT=4efb4a0d95e8187a77f2574d197e6843e483c5bf
SDL_IMAGE_URL=https://github.com/libsdl-org/SDL_image.git
SDL_IMAGE_TAG=release-3.4.10
SDL_IMAGE_COMMIT=9c8724d8d375b5576571ab1da7dd4ae384406308
GLM_URL=https://github.com/g-truc/glm.git
GLM_TAG=1.0.3
GLM_COMMIT=8d1fd52e5ab5590e2c81768ace50c72bae28f2ed
ZLIB_URL=https://github.com/madler/zlib.git
ZLIB_TAG=v1.3.2
ZLIB_COMMIT=da607da739fa6047df13e66a2af6b8bec7c2a498
STB_URL=https://github.com/nothings/stb.git
STB_COMMIT=21866938dc8288aec83f31bb02e655a0d3847cd7
# Same tarball and checksum as upstream nix/wasm.nix (modplugWasm).
MODPLUG_URL=https://downloads.sourceforge.net/project/modplug-xmms/libmodplug/0.8.9.0/libmodplug-0.8.9.0.tar.gz
MODPLUG_SHA256=457ca5a6c179656d66c01505c0d95fafaead4329b9dbaa0f997d00a3508ad9de

DEPS="$SRC_ROOT/pingus-deps"

log() { printf '\n==> %s\n' "$*"; }

retry() {
  local n
  for n in 1 2 3 4; do
    if "$@"; then return 0; fi
    echo "attempt $n failed: $*" >&2
    sleep $((n * 5))
  done
  return 1
}

# fetch_git <dir> <url> <ref> <commit>
fetch_git() {
  local dir="$1" url="$2" ref="$3" commit="$4"
  if [ ! -d "$dir/.git" ]; then
    mkdir -p "$dir"
    git -C "$dir" init -q
    git -C "$dir" remote add origin "$url"
  fi
  if [ "$(git -C "$dir" rev-parse -q --verify HEAD 2>/dev/null || true)" != "$commit" ]; then
    retry timeout 900 git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 \
      -C "$dir" fetch -q --depth 1 origin "$ref"
    git -C "$dir" checkout -q --detach FETCH_HEAD
  fi
  local got
  got="$(git -C "$dir" rev-parse HEAD)"
  if [ "$got" != "$commit" ]; then
    echo "error: $dir is at $got, expected $commit" >&2
    exit 1
  fi
  echo "$dir @ $commit"
}

# ---- Toolchain -------------------------------------------------------------
log "Emscripten"
# shellcheck disable=SC1091
source "$EMSDK/emsdk_env.sh" >/dev/null 2>&1
emcc_version="$(emcc --version | head -1)"
echo "$emcc_version"
case "$emcc_version" in
  *" $EMSDK_VERSION "*) ;;
  *) echo "warning: expected emcc $EMSDK_VERSION" >&2 ;;
esac

# ---- Sources ---------------------------------------------------------------
log "Fetching pinned sources"
mkdir -p "$SRC_ROOT" "$DEPS"
fetch_git "$SRC_ROOT/pingus" "$PINGUS_URL" "$PINGUS_COMMIT" "$PINGUS_COMMIT"
fetch_git "$DEPS/SDL" "$SDL_URL" "refs/tags/$SDL_TAG" "$SDL_COMMIT"
fetch_git "$DEPS/SDL_image" "$SDL_IMAGE_URL" "refs/tags/$SDL_IMAGE_TAG" "$SDL_IMAGE_COMMIT"
fetch_git "$DEPS/glm" "$GLM_URL" "refs/tags/$GLM_TAG" "$GLM_COMMIT"
fetch_git "$DEPS/zlib" "$ZLIB_URL" "refs/tags/$ZLIB_TAG" "$ZLIB_COMMIT"
fetch_git "$DEPS/stb" "$STB_URL" "$STB_COMMIT" "$STB_COMMIT"
mkdir -p "$DEPS/libmodplug-dl"
MODPLUG_TGZ="$DEPS/libmodplug-dl/libmodplug-0.8.9.0.tar.gz"
if [ ! -f "$MODPLUG_TGZ" ]; then
  retry timeout 600 curl -fsSL -o "$MODPLUG_TGZ.part" "$MODPLUG_URL"
  mv "$MODPLUG_TGZ.part" "$MODPLUG_TGZ"
fi
echo "$MODPLUG_SHA256  $MODPLUG_TGZ" | sha256sum -c -

# ---- Work tree -------------------------------------------------------------
mkdir -p "$WORK"
export TMPDIR="$WORK/tmp"
export EM_CACHE="$TMPDIR/emcache"
mkdir -p "$TMPDIR"
if [ ! -d "$EM_CACHE" ]; then
  log "Seeding Emscripten cache"
  cp -a "$(dirname "$(command -v emcc)")/cache" "$EM_CACHE"
fi
PREFIX="$WORK/prefix"
mkdir -p "$PREFIX"

log "Pristine Pingus tree + port patches"
# The tree is rebuilt only when the commit or a patch changes, so an
# interrupted build resumes instead of compiling everything again.
# CLEAN=1 forces a fresh tree and a fresh app build.
SRC_STAMP="$(cat <(echo "$PINGUS_COMMIT") "$PORT_DIR"/patches/*.patch | sha256sum | cut -d' ' -f1)"
if [ "${CLEAN:-0}" = 1 ] || [ "$(cat "$WORK/pingus-src/.port-stamp" 2>/dev/null || true)" != "$SRC_STAMP" ]; then
  rm -rf "$WORK/pingus-src" "$WORK/app"
  mkdir -p "$WORK/pingus-src"
  git -C "$SRC_ROOT/pingus" archive "$PINGUS_COMMIT" | tar -x -C "$WORK/pingus-src"
  for p in "$PORT_DIR"/patches/*.patch; do
    echo "applying $(basename "$p")"
    patch -d "$WORK/pingus-src" -p1 --forward --no-backup-if-mismatch < "$p"
  done
  echo "$SRC_STAMP" > "$WORK/pingus-src/.port-stamp"
else
  echo "tree up to date ($SRC_STAMP)"
fi

# ---- zlib (static) ---------------------------------------------------------
if [ ! -f "$PREFIX/zlib/lib/libz.a" ]; then
  log "zlib"
  rm -rf "$WORK/zlib-build" && mkdir -p "$WORK/zlib-build"
  (cd "$WORK/zlib-build" && ZLIB_SRC="$DEPS/zlib" bash "$WORK/pingus-src/mk/wasm/scripts/build-zlib.sh")
  mkdir -p "$PREFIX/zlib" && cp -a "$WORK/zlib-build/prefix/." "$PREFIX/zlib/"
fi

# ---- SDL3 / SDL3_image (static) -------------------------------------------
if [ ! -f "$PREFIX/sdl3/lib/libSDL3.a" ]; then
  log "SDL3 $SDL_TAG"
  rm -rf "$WORK/sdl3-build" && mkdir -p "$WORK/sdl3-build"
  (cd "$WORK/sdl3-build" && SDL_SRC="$DEPS/SDL" SDL_REVISION="SDL-${SDL_TAG#release-}" \
     PREFIX="$PREFIX/sdl3" NIX_BUILD_CORES="$JOBS" bash "$WORK/pingus-src/mk/wasm/scripts/build-sdl3.sh")
fi
if [ ! -f "$PREFIX/sdl3-image/lib/libSDL3_image.a" ]; then
  log "SDL3_image $SDL_IMAGE_TAG"
  rm -rf "$WORK/sdl3-image-build" && mkdir -p "$WORK/sdl3-image-build"
  (cd "$WORK/sdl3-image-build" && SDL_IMAGE_SRC="$DEPS/SDL_image" SDL_PREFIX="$PREFIX/sdl3" \
     PREFIX="$PREFIX/sdl3-image" NIX_BUILD_CORES="$JOBS" bash "$WORK/pingus-src/mk/wasm/scripts/build-sdl3-image.sh")
fi

# ---- glm + stb headers (same layout as upstream nix/wasm.nix) -------------
log "glm + stb headers"
rm -rf "$PREFIX/glm" "$PREFIX/stb"
mkdir -p "$PREFIX/glm/include" "$PREFIX/glm/lib/cmake/glm" "$PREFIX/stb/include/stb"
cp -a "$DEPS/glm/glm" "$PREFIX/glm/include/"
cat > "$PREFIX/glm/lib/cmake/glm/glmConfig.cmake" <<'EOF'
set(_glm_inc "${CMAKE_CURRENT_LIST_DIR}/../../../include")
if(NOT TARGET glm::glm)
  add_library(glm::glm INTERFACE IMPORTED)
  set_target_properties(glm::glm PROPERTIES INTERFACE_INCLUDE_DIRECTORIES "${_glm_inc}")
endif()
set(glm_FOUND TRUE)
EOF
cp "$DEPS"/stb/*.h "$PREFIX/stb/include/stb/"

# ---- libmodplug (static, same flags as upstream nix/wasm.nix) -------------
if [ ! -f "$PREFIX/modplug/lib/libmodplug.a" ]; then
  log "libmodplug 0.8.9.0"
  rm -rf "$WORK/modplug-build" && mkdir -p "$WORK/modplug-build"
  tar -xzf "$MODPLUG_TGZ" -C "$WORK/modplug-build" --strip-components=1
  (
    cd "$WORK/modplug-build"
    export CXXFLAGS="-std=gnu++14 -Wno-register"
    export CFLAGS="-Wno-register"
    # No --host: the 2016 config.sub in this tarball does not know
    # "emscripten" (Nix only works because its stdenv swaps in a newer
    # config.sub). emconfigure already points CC/CXX/AR at the Emscripten
    # tools, which is the documented Emscripten way to run autotools.
    emconfigure ./configure --prefix="$PREFIX/modplug" \
      --disable-shared --enable-static --disable-dependency-tracking
    emmake make -j"$JOBS"
    emmake make install
  )
  mkdir -p "$PREFIX/modplug/lib/pkgconfig"
  cat > "$PREFIX/modplug/lib/pkgconfig/libmodplug.pc" <<EOF
prefix=$PREFIX/modplug
exec_prefix=\${prefix}
libdir=\${exec_prefix}/lib
includedir=\${prefix}/include

Name: libmodplug
Description: modplug module music decoder (wasm32-emscripten)
Version: 0.8.9.0
Libs: -L\${libdir} -lmodplug
Cflags: -I\${includedir}
EOF
fi

# ---- Pingus ---------------------------------------------------------------
log "Pingus (upstream mk/wasm/scripts/build-app.sh)"
mkdir -p "$WORK/app"
# Drop the old link outputs: CMake does not track shell.html or pre.js.
rm -f "$WORK/app"/pingus.{html,js,wasm,data} "$WORK/app/build"/pingus.{html,js,wasm,data}
(
  cd "$WORK/app"
  export APP_NAME=pingus
  export SRC_DIR="$WORK/pingus-src"
  export SDL3_WASM="$PREFIX/sdl3"
  export SDL3_IMAGE_WASM="$PREFIX/sdl3-image"
  export ZLIB_WASM_LIBS="$PREFIX/zlib"
  export MODPLUG_WASM_LIBS="$PREFIX/modplug"
  export EXTRA_PREFIX_PATH="$PREFIX/glm;$PREFIX/stb;$PREFIX/modplug"
  export CMAKE_PREFIX_PATH="$PREFIX/glm:$PREFIX/stb:$PREFIX/modplug"
  export PKG_CONFIG_PATH="$PREFIX/modplug/lib/pkgconfig"
  export EM_PKG_CONFIG_PATH="$PKG_CONFIG_PATH"
  export ENABLE_SOUND=1 ENABLE_GLES2=1 ENABLE_ASYNCIFY=0
  export PROJECT_VERSION_FULL="$(head -1 "$SRC_DIR/VERSION" | tr -d '\r\n')+g${PINGUS_COMMIT:0:7}-web"
  export DATA_DIR="$SRC_DIR/data"
  export WASM_SHELL="$PORT_DIR/shell.html"
  export NIX_BUILD_CORES="$JOBS"
  export EXTRA_LINK_FLAGS="SHELL:-sEXPORTED_RUNTIME_METHODS=ccall,cwrap,FS,addRunDependency,removeRunDependency SHELL:-sENVIRONMENT=web --pre-js $PORT_DIR/pre.js"
  bash "$SRC_DIR/mk/wasm/scripts/build-app.sh"
)

# ---- Single-threaded check -------------------------------------------------
log "Checking for threads"
if grep -q -E 'SharedArrayBuffer|new Worker\(' "$WORK/app/pingus.js"; then
  grep -o -E '.{60}(SharedArrayBuffer|new Worker\().{60}' "$WORK/app/pingus.js" | head -5
  echo "error: the build references SharedArrayBuffer or Workers" >&2
  exit 1
fi
echo "no SharedArrayBuffer or Worker references"

# ---- Output ----------------------------------------------------------------
log "Writing $OUT"
rm -rf "$OUT"
mkdir -p "$OUT/licenses" "$OUT/source"
cp "$WORK/app/pingus.html" "$OUT/index.html"
cp "$WORK/app/pingus.js" "$WORK/app/pingus.wasm" "$WORK/app/pingus.data" "$OUT/"

S="$WORK/pingus-src"
cp "$S/LICENSE.txt" "$OUT/licenses/Pingus-GPL-3.0.txt"
cp "$S/AUTHORS" "$OUT/licenses/Pingus-AUTHORS.txt"
cp "$S/data/fonts/OFL.txt" "$OUT/licenses/PingusFlipper-OFL-1.1.txt"
cp "$S/data/fonts/SourceSans3-LICENSE.md" "$OUT/licenses/SourceSans3-OFL-1.1.md"
cp "$S/data/credits/pingus.credits" "$OUT/licenses/Pingus-credits.txt"
cp "$S/data/images/textures/README" "$OUT/licenses/Pingus-textures-README.txt"
cp "$DEPS/SDL/LICENSE.txt" "$OUT/licenses/SDL3-Zlib.txt"
cp "$DEPS/SDL_image/LICENSE.txt" "$OUT/licenses/SDL3_image-Zlib.txt"
cp "$DEPS/glm/copying.txt" "$OUT/licenses/glm-MIT.txt"
cp "$DEPS/zlib/LICENSE" "$OUT/licenses/zlib-Zlib.txt"
tar -xzf "$MODPLUG_TGZ" -O libmodplug-0.8.9.0/COPYING > "$OUT/licenses/libmodplug-PublicDomain.txt"
sed -n '/^This software is available under 2 licenses/,$p' "$DEPS/stb/stb_truetype.h" | head -45 \
  > "$OUT/licenses/stb-MIT-or-PublicDomain.txt"
for f in "$(dirname "$(command -v emcc)")/LICENSE"; do
  [ -f "$f" ] && cp "$f" "$OUT/licenses/Emscripten-runtime-MIT-NCSA.txt"
done

cp -a "$PORT_DIR/." "$OUT/source/"
python3 - "$OUT/source" <<'PY'
import html, os, sys
root = sys.argv[1]
files = []
for d, _, names in os.walk(root):
    for n in sorted(names):
        rel = os.path.relpath(os.path.join(d, n), root)
        if rel != "index.html":
            files.append(rel)
files.sort()
items = "\n".join(f'<li><a href="{html.escape(f)}">{html.escape(f)}</a></li>' for f in files)
lic = sorted(os.listdir(os.path.join(root, "..", "licenses")))
lic_items = "\n".join(f'<li><a href="../licenses/{html.escape(f)}">{html.escape(f)}</a></li>' for f in lic)
with open(os.path.join(root, "UPSTREAM.txt"), encoding="utf-8") as fh:
    upstream = html.escape(fh.read())
page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pingus web port: source</title>
<style>body{{font-family:system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;line-height:1.5}}pre{{white-space:pre-wrap;background:#f3f3f3;padding:1rem}}</style>
</head><body>
<h1>Pingus web port: corresponding source</h1>
<p>Fuente correspondiente del port web no oficial de Pingus (GPL-3.0 o posterior). Corresponding source of the unofficial Pingus web port (GPL-3.0 or later).</p>
<pre>{upstream}</pre>
<h2>Port files</h2><ul>{items}</ul>
<h2>Licenses</h2><ul>{lic_items}</ul>
</body></html>
"""
with open(os.path.join(root, "index.html"), "w", encoding="utf-8") as fh:
    fh.write(page)
PY

log "Done"
ls -la "$OUT"
du -sh "$OUT"

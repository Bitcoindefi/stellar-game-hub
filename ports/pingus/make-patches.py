#!/usr/bin/env python3
"""Generate the port patches against a pristine upstream checkout.

Usage: make-patches.py <pristine-src> <patches-dir>
Each edit must match exactly once.
"""
import difflib
import os
import sys

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)


def edit(text, old, new):
    count = text.count(old)
    if count != 1:
        sys.exit(f"expected exactly one match, found {count}: {old[:60]!r}")
    return text.replace(old, new)


def make(name, path, edits, header):
    with open(os.path.join(src, path), encoding="utf-8") as f:
        before = f.read()
    after = before
    for old, new in edits:
        after = edit(after, old, new)
    diff = difflib.unified_diff(
        before.splitlines(keepends=True),
        after.splitlines(keepends=True),
        fromfile=f"a/{path}",
        tofile=f"b/{path}",
    )
    with open(os.path.join(out, name), "w", encoding="utf-8") as f:
        f.write(header)
        f.writelines(diff)
    print("wrote", name)


make(
    "0001-wasm-sync-user-files-to-indexeddb.patch",
    "src/util/system.cpp",
    [
        (
            "#include <logmich/log.hpp>\n",
            "#include <logmich/log.hpp>\n\n"
            "#ifdef __EMSCRIPTEN__\n"
            "#  include <emscripten.h>\n"
            "#endif\n",
        ),
        (
            "    throw std::system_error(error, filename);\n"
            "  }\n"
            "}\n",
            "    throw std::system_error(error, filename);\n"
            "  }\n"
            "#ifdef __EMSCRIPTEN__\n"
            "  // The web shell mounts the user directory on IDBFS. Ask it to copy\n"
            "  // the change to IndexedDB so progress and options survive a reload.\n"
            "  EM_ASM({ if (Module['pingusPersist']) Module['pingusPersist'](); });\n"
            "#endif\n"
            "}\n",
        ),
    ],
    "Subject: wasm: copy written user files to IndexedDB\n\n"
    "Upstream keeps the browser user directory in MEMFS only. The hub web\n"
    "shell mounts /pingus-user on IDBFS; after every successful\n"
    "System::write_file this calls Module.pingusPersist(), which the shell\n"
    "debounces into FS.syncfs(false).\n\n",
)

make(
    "0002-wasm-build-app-extra-link-flags.patch",
    "mk/wasm/scripts/build-app.sh",
    [
        (
            'if [ "$ENABLE_SOUND" = 1 ]; then\n'
            "  # Mandatory for Emscripten's OpenAL",
            "if [ -n \"${EXTRA_LINK_FLAGS:-}\" ]; then\n"
            "  # Extra emcc link flags from the caller, one word per flag.\n"
            "  read -r -a _extra_link_flags <<< \"$EXTRA_LINK_FLAGS\"\n"
            "  LINK_FLAGS+=(\"${_extra_link_flags[@]}\")\n"
            "  echo \"==> extra link flags: ${EXTRA_LINK_FLAGS}\"\n"
            "fi\n"
            'if [ "$ENABLE_SOUND" = 1 ]; then\n'
            "  # Mandatory for Emscripten's OpenAL",
        ),
    ],
    "Subject: wasm: let build-app.sh take extra link flags\n\n"
    "The hub shell needs addRunDependency/removeRunDependency exported and\n"
    "a web-only environment. EXTRA_LINK_FLAGS appends words to LINK_FLAGS.\n\n",
)

make(
    "0003-wstsound-include-istream.patch",
    "external/wstsound/src/modplug_sound_file.cpp",
    [
        (
            "#include <limits>\n",
            "#include <istream>\n#include <limits>\n",
        ),
    ],
    "Subject: wstsound: include <istream> in modplug_sound_file.cpp\n\n"
    "The libc++ of Emscripten 7.0.5 no longer pulls <istream> in through\n"
    "<memory>, so std::unique_ptr<std::istream> is an incomplete type there.\n\n",
)

from common import Edit, Game
from neverball_levels import add_packages, local_packages

NEVERBALL_COMMIT = "201c506b5c35ed8697c332d8424fb171f261a4a9"


def add_levels(out):
    """Los niveles, compilados del mismo commit, y el juego apuntado a ellos."""
    add_packages(out, NEVERBALL_COMMIT)
    local_packages(out)


GAME = Game(
    id="neverball",
    src="neverball-web",
    repo="https://github.com/Neverball/neverball",
    commit=NEVERBALL_COMMIT,
    code_license="GPL-3.0 (Neverball es GPL-2.0-or-later; el build combinado va como GPLv3 por share/ease.c)",
    assets_license="GPL-2.0-or-later (fuentes DejaVu y WenQuanYi con sus licencias; ver doc/legal)",
    holder="Robert Kooima y los colaboradores de Neverball",
    include=["index.html", "neverball.js", "neverball.wasm", "neverball.data", "favicon.svg"],
    licenses=["LICENSE.md", "doc/legal"],
    license_src="neverball",
    license_commit=NEVERBALL_COMMIT,
    edits=[
        Edit("index.html", r"[ \t]*<link rel=\"manifest\" href=\"neverball\.webmanifest\">\n", "", regex=True),
        Edit("index.html", r"[ \t]*<link rel=\"preload\" href=\"packages/available-packages\.txt\" as=\"fetch\">\n", "", regex=True),
        Edit("index.html", "'serviceWorker' in navigator", "false /* sin service worker en el hub */", count=3),
        Edit("index.html", "await navigator.storage.persist();", "await navigator.storage.persist().catch(() => false);"),
        Edit(
            "index.html",
            "        FS.mkdir('/neverball');\n        FS.mount(this._module.IDBFS",
            "        FS.mkdir('/neverball');\n"
            "        // Hub: con origen opaco no hay IndexedDB; la carpeta queda en memoria.\n"
            "        if (window.origin === 'null') return;\n"
            "        FS.mount(this._module.IDBFS",
        ),
        Edit(
            "index.html",
            r"[ \t]*<div id=\"screenshot\" class=\"is-suspended:hidden\">\n[ \t]*<video src=\"anim\.mp4\"[^\n]*\n[ \t]*</div>\n",
            "",
            regex=True,
        ),
        Edit(
            "index.html",
            '<a href="./neverball-source.zip" download="neverball-source.zip">neverball-source.zip</a>',
            f'<a href="https://github.com/Neverball/neverball/tree/{NEVERBALL_COMMIT}" target="_blank" rel="noopener">github.com/Neverball/neverball ({NEVERBALL_COMMIT[:7]})</a>',
        ),
        Edit(
            "index.html",
            "          Neverball.installPackage('set-easy', Neverball.showProgress),\n",
            "          Neverball.installPackage('set-easy', Neverball.showProgress),\n"
            "          // Hub: los tres conjuntos base ya están al abrir, no sólo Easy.\n"
            "          Neverball.installPackage('set-medium', Neverball.showProgress),\n"
            "          Neverball.installPackage('set-hard', Neverball.showProgress),\n",
        ),
    ],
    post=add_levels,
    changes=[
        "El link al código fuente lleva al commit exacto en GitHub (el zip de play.neverball.org trae ese mismo commit, ver neverball-commit.txt adentro del zip).",
        "Suma los niveles, que el build original no trae: neverball.data sólo tiene texturas, música, sonidos y fondos, y el juego baja cada conjunto de niveles como paquete de https://play.neverball.org/packages/. Los de packages/ los arma el hub desde el mismo commit, con el formato del original (ver ports/web-imports/neverball_levels.py). No son los archivos de play.neverball.org.",
        "Al abrir, el lanzador instala Neverball Easy, Medium y Hard (25 niveles cada uno) y el minigolf Neverputt (18 hoyos). El original sólo instala Easy y Neverputt.",
        "Tour de force y Retour de force (25 niveles cada uno), Nevermania y Tones Levels (20 cada uno) se bajan del hub desde el menú \"Addons\" del juego, sólo si alguien los pide.",
        "neverball.wasm: la dirección https://play.neverball.org/packages/ pasa a ser packages/, relativa a la página y rellenada con ceros hasta el mismo largo. Es lo único que cambia en el binario y equivale a compilar con PACKAGE_BASE_URL=packages/ (opción de emscripten/ball.mk). Así el juego no le pide nada a otro sitio.",
        "El catálogo no trae las bolas, los otros recorridos de minigolf ni los niveles de la comunidad que ofrece play.neverball.org.",
        "Saca el link al web manifest de play.neverball.org.",
        "No registra el service worker de play.neverball.org (no se copia): con él, una baja del hub no llegaría a quien ya lo tiene en cache.",
        "Saca el video de la portada (anim.mp4), que no se copia.",
        "Con origen opaco (sin origen de juegos separado) no pide almacenamiento persistente ni monta IndexedDB: la carpeta del jugador queda en memoria.",
    ],
    notes=[
        "Build web oficial de https://play.neverball.org (Emscripten y gl4es), bajado el 2026-12-18. Su neverball-source.zip trae neverball-commit.txt con el commit de arriba.",
        "sha256 neverball.js  fe08ec8e1df5b591d47b026e2f9a95729a21d8095ee345b42da627f30ec3273b",
        "sha256 neverball.wasm (el original, antes del cambio de dirección) 56d0c65e82889f3bd98b909a84f9bb8fe44ee5c660d1c71c26fe2c0c4ef31960",
        "sha256 neverball.data 5ab089fcc2a1bddce06d67edaf1b800d98536c264116d8f008068f8e0e88f8e0",
        "Licencia: LICENSE.md dice que Neverball es GPL-2.0-or-later. share/ease.c es GPLv3 (sin \"or later\" establecido) y la fuente WenQuanYi es Apache-2.0 o GPLv3, así que el build combinado se distribuye bajo la GPLv3 (doc/legal/license-GPL-3.0.txt). gl4es (https://github.com/ptitSeb/gl4es) es MIT.",
        "Código fuente correspondiente (GPLv3, sección 6): el commit exacto en GitHub, enlazado desde la ficha del hub y desde esta página. Por decisión del dueño del hub no se guarda un tarball del código en el repo.",
        "La bola Octocat (data/ball/octocat) usa una marca de GitHub con permiso dado al proyecto Neverball el 2013-11-12: ver LICENSE.md y doc/legal/license-octocat.md.",
        "Los autores de parte de la música no están nombrados en LICENSE.md; queda abierto.",
        "Niveles: están en el repositorio de Neverball (data/map-*) y LICENSE.md los cubre con la GPL-2.0-or-later, sin excepción para ninguno. Cada .map nombra a su autor: Easy, Medium y Hard son de Robert Kooima, Mehdi Yousfi-Monod, Jānis Rūcis, Paul Tompkins, Jean Privat, David Olsen e Ian Walker; Tour de force y Retour de force, de Mehdi Yousfi-Monod; Nevermania, de Florian Priester; Tones Levels, de Ian Walker con Robert Kooima y Mehdi Yousfi-Monod; el recorrido de Neverputt, de Robert Kooima (lo dice data/holes-putt.txt).",
        "El código fuente de los niveles son los .map del commit de arriba (data/map-*). Los paquetes llevan sólo los .sol compilados y las capturas. No suman música, sonidos ni texturas: usan los de neverball.data.",
        "El conjunto \"Neverball Misc\" queda afuera: son 26 niveles de prueba que el juego no muestra, 9 no dicen quién los hizo y 2 llevan un seudónimo (\"Alan Smithee\", \"Neverball Pair\").",
        "Para rehacer los niveles hace falta además gcc. mapc, el compilador de niveles del proyecto, se compila sin libpng ni libjpeg: extra/neverball/image_size.c lee el tamaño de las texturas de su encabezado. El trabajo queda en /root/hub-src/_neverball-levels.",
    ],
)

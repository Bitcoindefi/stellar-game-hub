#!/usr/bin/env python3
"""
Copia a public/games/<id>/ los juegos open source que ya son web y que el hub
sirve tal cual, con los cambios mínimos que pide el hub. Es lo que permite
rehacer cada build alojado desde su original.

    python3 -I ports/web-imports/import.py <id> [<id> ...]   # o "all"

Cada original se clona antes, a mano, en /root/hub-src/<carpeta> (nunca
adentro de este repo), en el commit exacto que dice GAMES más abajo. El script
verifica ese commit, copia sólo los archivos que se sirven y los de licencia,
aplica los cambios (cada uno tiene que coincidir una sola vez, o corta) y deja
junto al build:

  - UPSTREAM.txt: repositorio, commit, licencias y la lista de cambios;
  - hub-changes.patch: el diff exacto contra el original (sólo si hay cambios).

Cambios que se repiten en todos:
  - /sdk/hosted-shim.js primero en el <head>: con origen opaco (sin origen de
    juegos separado) pone el storage en memoria y arregla pedidos y workers,
    para que el juego no se corte;
  - sin analytics, sin anuncios y sin botones de tiendas ni de redes.
"""
from __future__ import annotations

import difflib
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

HUB_SRC = Path("/root/hub-src")
REPO = Path(__file__).resolve().parents[2]
DEST = REPO / "public" / "games"
SHIM = '<script src="/sdk/hosted-shim.js"></script>'


@dataclass
class Edit:
    """Un reemplazo en un archivo. `count`: cuántas veces tiene que aparecer."""

    file: str
    old: str
    new: str
    count: int = 1
    regex: bool = False


@dataclass
class Game:
    id: str
    src: str
    repo: str
    commit: str
    code_license: str
    assets_license: str
    holder: str
    include: list[str]
    licenses: list[str]
    shim: list[str] = field(default_factory=lambda: ["index.html"])
    exclude: list[str] = field(default_factory=list)
    edits: list[Edit] = field(default_factory=list)
    changes: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    # Archivos de licencia que salen de otro clon (por ejemplo, la rama gh-pages no trae LICENSE).
    license_src: str | None = None
    license_commit: str | None = None
    # Archivos propios del hub que se escriben en el build (ruta -> contenido).
    extra: dict[str, str] = field(default_factory=dict)


GA_RE = r"[ \t]*<!-- Google tag \(gtag\.js\) -->\n"


def gtag_block(gid: str) -> Edit:
    return Edit(
        "index.html",
        rf"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id={gid}\"></script>\n"
        r"[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
        "",
        regex=True,
    )


GAMES: dict[str, Game] = {}


def add(g: Game):
    GAMES[g.id] = g


add(
    Game(
        id="2048",
        src="2048",
        repo="https://github.com/gabrielecirulli/2048",
        commit="478b6ec346e3787f589e4af751378d06ded4cbbc",
        code_license="MIT",
        assets_license="MIT (Clear Sans de Intel: Apache-2.0)",
        holder="Gabriele Cirulli",
        include=["index.html", "favicon.ico", "js", "style/main.css", "style/fonts", "meta"],
        licenses=["LICENSE.txt"],
        edits=[
            Edit(
                "index.html",
                '    <p>\n    <strong class="important">Note:</strong> This site is the official version of 2048.'
                ' You can play it on your phone via <a href="http://git.io/2048">http://git.io/2048.</a>'
                " All other apps or sites are derivatives or fakes, and should be used with caution.\n    </p>\n    <hr>\n",
                "",
            ),
        ],
        changes=[
            "Saca el aviso \"This site is the official version of 2048\": esta copia no es la oficial.",
        ],
        notes=["La fuente Clear Sans (style/fonts) es de Intel, con licencia Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0"],
    )
)

add(
    Game(
        id="panal",
        src="hextris",
        repo="https://github.com/Hextris/hextris",
        commit="3f4847dc8fd7dab3d1c87e6324b9159d92fbd396",
        code_license="GPL-3.0-or-later",
        assets_license="GPL-3.0-or-later (fuente Exo 2: SIL OFL 1.1; Font Awesome: SIL OFL 1.1 y MIT)",
        holder="Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang",
        include=[
            "index.html",
            "favicon.ico",
            "js",
            "vendor",
            "style/style.css",
            "style/fa",
            "style/fonts/Exo2-ExtraLight.otf",
            "style/fonts/Exo2-Regular.otf",
            "style/fonts/Exo2-SemiBold.otf",
            "images",
        ],
        exclude=[
            "vendor/rrssb.min.js",
            "images/android.png",
            "images/appstore.svg",
            "images/facebook-opengraph.png",
            "images/twitter-opengraph.png",
            "images/btn_facebook.svg",
            "images/btn_twitter.svg",
            "images/btn_share.svg",
        ],
        licenses=["LICENSE.md"],
        edits=[
            Edit("index.html", "<title>Hextris</title>", "<title>Panal</title>"),
            Edit("index.html", r"[ \t]*<meta name=\"description\" content=\"An addictive puzzle game inspired by Tetris\.\">\n", "", regex=True),
            Edit("index.html", r"[ \t]*<meta name=\"apple-itunes-app\"[^\n]*\n", "", regex=True),
            Edit("index.html", '<meta name="apple-mobile-web-app-title" content="Hextris">', '<meta name="apple-mobile-web-app-title" content="Panal">'),
            Edit("index.html", r"[ \t]*<meta property=\"(?:og|twitter):[^\n]*\n", "", count=0, regex=True),
            Edit("index.html", r"[ \t]*<script data-ad-client=[^\n]*adsbygoogle\.js\"></script>\n", "", regex=True),
            Edit("index.html", r"[ \t]*<script> \(function\(i,s,o,g,r,a,m\)[^\n]*\n[ \t]*</script>\n", "", regex=True),
            Edit("index.html", r"[ \t]*<link rel=\"stylesheet\" href=\"style/rrssb\.css\"/>\n", "", regex=True),
            Edit("index.html", r"[ \t]*<div id='socialShare'>.*?<div id='badges'>.*?</div>\s*?</div>\n", "\t\t\t\t<div id='buttonCont'></div>\n", regex=True),
            Edit("index.html", r"[ \t]*<script type=\"text/javascript\">\s*\(function addRussianSocialShare\(\).*?</script>\n", "", regex=True),
            Edit("index.html", r"[ \t]*<script type=\"text/javascript\" src='vendor/rrssb\.min\.js'></script>\n", "", regex=True),
            Edit("js/view.js", '"#2c3e50", "Hextris");', '"#2c3e50", "Panal");', count=2),
            Edit("index.html", r"[ \t]*<link rel=\"manifest\" href=\"manifest\.webmanifest\">\n", "", regex=True),
            Edit("index.html", r"[ \t]*<link href='http://fonts\.googleapis\.com/css\?family=Exo\+2' rel='stylesheet' type='text/css'>\n", "", regex=True),
            Edit("js/main.js", "<p>The goal of Hextris is to stop blocks", "<p>The goal of Panal is to stop blocks"),
            Edit("js/main.js", "\t\t\t$.get('http://54.183.184.126/' + String(score))\n", ""),
            Edit("js/main.js", r"\(function\(\)\{\n\s*var script = document\.createElement\('script'\);\n\s*script\.src = 'http://hextris\.io/a\.js';\n\s*document\.head\.appendChild\(script\);\n\}\)\(\)\n?", "", regex=True),
            Edit("js/view.js", r"('paused(?:Android|iOS|Other)': )\"<div class='centeredHeader unselectable'>Game Paused</div><div [^\n]*</div>\",", "\\1\"<div class='centeredHeader unselectable'>Game Paused</div>\",", count=3, regex=True),
            Edit("js/initialization.js", r"\t\t\(function\(i, s, o, g, r, a, m\) \{\n.*?ga\('send', 'pageview'\);\n", "", regex=True),
        ],
        changes=[
            "Se llama \"Panal\" en el hub: título de la página y texto de la pantalla de inicio (js/view.js), para no recordar a otro juego.",
            "Saca la descripción y las etiquetas og:/twitter: con el nombre y la comparación con otro juego.",
            "Saca Google Analytics (index.html y js/initialization.js), el script de anuncios (adsbygoogle), el script remoto http://hextris.io/a.js y el aviso de cada puntaje a un servidor de los autores (js/main.js).",
            "Saca los botones para compartir en redes y los de las tiendas de apps (y sus imágenes y vendor/rrssb.min.js), y los links a la versión paga sin anuncios de la pantalla de pausa (js/view.js).",
            "Saca el link al web manifest y la hoja de Google Fonts por http (la fuente Exo 2 ya viene en style/fonts).",
            "Sólo copia las fuentes que usa la hoja de estilos (Exo 2).",
        ],
        notes=["Código fuente original en el commit exacto: https://github.com/Hextris/hextris/tree/3f4847dc8fd7dab3d1c87e6324b9159d92fbd396"],
    )
)

add(
    Game(
        id="a-dark-room",
        src="adarkroom",
        repo="https://github.com/doublespeakgames/adarkroom",
        commit="1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7",
        code_license="MPL-2.0",
        assets_license="MPL-2.0 (el repositorio no declara otra licencia para imágenes y audio)",
        holder="Doublespeak Games y colaboradores",
        include=["index.html", "favicon.ico", "browserWarning.html", "css", "img", "audio", "lang", "lib", "script"],
        licenses=["LICENSE.md"],
        edits=[
            Edit(
                "index.html",
                r"[ \t]*<script src=\"https://ajax\.googleapis\.com/ajax/libs/jquery/1\.10\.1/jquery\.min\.js\"></script>\n"
                r"[ \t]*<script>\n(?:[^\n]*\n){1,4}?[ \t]*</script>\n",
                '\t<script src="lib/jquery.min.js"></script>\n',
                regex=True,
            ),
            Edit("index.html", GA_RE, "", regex=True),
            gtag_block("G-606P6J79WH"),
            Edit(
                "script/engine.js",
                "      // Check for mobile\n      if(Engine.isMobile()) {\n        window.location = 'mobileWarning.html';\n      }\n\n",
                "",
            ),
            Edit("script/engine.js", r"      \$\('<span>'\)\n        \.addClass\('appStore menuBtn'\)\n.*?\.appendTo\(menu\);\n\n", "", regex=True),
            Edit(
                "script/space.js",
                r"\$\('<br />'\)\s+\.appendTo\('\.centerCont'\);\s+\$\('<br />'\)\s+\.appendTo\('\.centerCont'\);\s+\$\('<span>'\)\s+\.addClass\('endGame'\)\s+"
                r"\.text\(_\('expanded story\..*?com\.yourcompany\.adarkroom'\); \}\)\s+\.appendTo\('\.centerCont'\)\s+\.animate\(\{opacity:1\},1500\);",
                "",
                regex=True,
            ),
        ],
        changes=[
            "Carga jQuery de lib/ (la copia que ya trae el repo) en vez de ajax.googleapis.com.",
            "Saca Google Analytics (gtag).",
            "No manda a los celulares a mobileWarning.html: en el hub se juega también con el dedo.",
            "Saca el botón \"get the app.\" del menú (script/engine.js) y los links a las tiendas del final (script/space.js).",
        ],
        notes=["Código fuente original en el commit exacto: https://github.com/doublespeakgames/adarkroom/tree/1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7"],
    )
)

add(
    Game(
        id="evolve",
        src="evolve",
        repo="https://github.com/pmotschmann/Evolve",
        commit="3436358dcd03d9f9e071d51ea071e0a78c0322e4",
        code_license="MPL-2.0",
        assets_license="MPL-2.0 (Weather Icons: SIL OFL 1.1 y MIT)",
        holder="pmotschmann y colaboradores de Evolve",
        include=["index.html", "wiki.html", "save.html", "evolved.ico", "evolved-light.ico", "evolve", "lib", "font", "strings", "wiki"],
        exclude=["strings/checkStrings.py", "strings/convert zh-CN to zh-TW using opencc.py"],
        licenses=["LICENSE"],
        shim=["index.html", "wiki.html", "save.html"],
        edits=[
            Edit("index.html", r"[ \t]*<link rel=\"stylesheet\" href=\"https://fonts\.googleapis\.com/css\?family=Lato&display=swap\">\n", "", regex=True),
            gtag_block("G-CPC46V71CB"),
            Edit("wiki.html", r"[ \t]*<link href=\"https://fonts\.googleapis\.com/css\?family=Lato&display=swap\" rel=\"stylesheet\">\n", "", regex=True),
            Edit(
                "wiki.html",
                r"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id=G-CPC46V71CB\"></script>\n[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
                "",
                regex=True,
            ),
            Edit(
                "save.html",
                r"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id=G-CPC46V71CB\"></script>\n[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
                "",
                regex=True,
            ),
        ],
        changes=[
            "Saca Google Analytics (gtag) de index.html, wiki.html y save.html.",
            "Saca la hoja de Google Fonts (Lato): el juego usa la fuente del sistema.",
            "No copia los scripts de traducción de strings/ (.py), que no se sirven.",
        ],
        notes=[
            "Como el original, carga jQuery, Vue, Buefy, Popper, SortableJS y Chart.js de unpkg.com, con integridad SRI fija.",
            "Código fuente original en el commit exacto: https://github.com/pmotschmann/Evolve/tree/3436358dcd03d9f9e071d51ea071e0a78c0322e4",
        ],
    )
)

add(
    Game(
        id="particle-clicker",
        src="particle-clicker",
        repo="https://github.com/particle-clicker/particle-clicker",
        commit="d6762d54eced10cca613262072fe5b44d157aa38",
        code_license="MIT",
        assets_license="MIT (Bootstrap y Glyphicons: MIT)",
        holder="Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro",
        include=["index.html", "favicon.ico", "css", "fonts", "js", "json", "html", "assets"],
        exclude=["assets/info"],
        licenses=["LICENSE"],
        edits=[
            Edit("index.html", r"[ \t]*<!-- Google Analytics -->\n.*?<!-- End Google Analytics -->\n", "", regex=True),
            Edit("index.html", r"[ \t]*<li><a href=\"https://plus\.google\.com/share\?url=http%3A%2F%2Fcern\.ch[^\n]*\n", "", regex=True),
            Edit("js/ui.js", r"  if \(typeof \$\.cookie\('cern60'\) === 'undefined'\) \{\n.*?\n  \}\n\n", "", regex=True),
            Edit("html/Jpsi.html", r"[ \t]*<img [^>]*src=\"assets/info/jpsi\.png\"[^>]*>\n?", "", regex=True),
            Edit("html/b.html", r"[ \t]*<img [^>]*src=\"assets/info/b\.png\"[^>]*>\n?", "", regex=True),
            Edit("html/tau.html", r"[ \t]*<img [^>]*src=\"assets/info/tau\.png\"[^>]*>\n?", "", regex=True),
            Edit("html/top.html", r"<img [^>]*src=\"assets/info/t\.png\"[^>]*>\n?", "", regex=True),
            Edit("html/weak.html", r"<img [^>]*src=\"assets/info/w\.png\"[^>]*>\n?", "", regex=True),
        ],
        changes=[
            "Saca Google Analytics.",
            "Saca el aviso del desafío \"CERN 60\" (js/ui.js) y el botón para compartir con un link a cern.ch: nada de marcas del CERN.",
            "Saca las figuras de assets/info (gráficos de publicaciones científicas sin licencia clara) y sus <img> en html/.",
        ],
        notes=[
            "Como el original, carga jQuery, AngularJS, el JavaScript de Bootstrap y Font Awesome de CDNs públicos (ajax.googleapis.com y maxcdn.bootstrapcdn.com).",
            "No es un juego oficial del CERN ni está respaldado por el CERN.",
        ],
    )
)

add(
    Game(
        id="cuatro-en-linea",
        src="c4-ghp",
        repo="https://github.com/kenrick95/c4",
        commit="3f7eca436eec1bdb67b163ba7aa193739600135b",
        code_license="MIT",
        assets_license="MIT",
        holder="Kenrick",
        include=["index.html", "logo.svg", "assets"],
        licenses=["LICENSE"],
        license_src="c4",
        license_commit="a572b2af70bd8e0ef4568a6fc688dde2a2d8d131",
        edits=[
            Edit("index.html", r"[ \t]*<link rel=\"canonical\"[^\n]*\n", "", regex=True),
            Edit("index.html", r"[ \t]*<meta property=\"og:url\"[^\n]*\n", "", regex=True),
            Edit("index.html", "https://kenrick95.github.io/c4/", "./", count=0),
            Edit("index.html", "c4 - Connect Four", "Cuatro en línea", count=0),
            Edit("index.html", "Connect Four", "Cuatro en línea", count=0),
            Edit(
                "index.html",
                r"[ \t]*<li>\s*<label\s*><input\s+class=\"game-settings-mode-input\"\s+type=\"radio\"\s+name=\"mode\"\s+value=\"online-human\"\s*/>\s*Online: Human player vs human player</label\s*>\s*</li>\n",
                "",
                regex=True,
            ),
            Edit(
                "index.html",
                '<button class="game-settings-submit" type="submit" value="confirm">',
                '<button class="game-settings-submit" type="button" value="confirm" onclick="this.closest(\'dialog\').close(this.value)">',
            ),
            Edit(
                "index.html",
                '<button class="message-body-dismiss" type="submit" value="ok">',
                '<button class="message-body-dismiss" type="button" value="ok" onclick="this.closest(\'dialog\').close(this.value)">',
            ),
        ],
        changes=[
            "Se llama \"Cuatro en línea\" (el título original usa una marca registrada).",
            "Rutas relativas en vez de https://kenrick95.github.io/c4/ (el build de gh-pages trae la base absoluta).",
            "Saca el modo online, que se conecta al servidor del autor (wss://c4-server.fly.dev): quedan contra la IA y dos jugadores en el mismo dispositivo.",
            "Los botones de los diálogos (\"Start game\" y \"OK\") cierran el diálogo con un clic en vez de mandar el formulario: el iframe del hub no tiene allow-forms.",
        ],
        notes=[
            "El build es la rama gh-pages en el commit de arriba, que el autor generó desde kenrick95/c4@5341678b93053d21920a9520899f8db983fd618f.",
            "LICENSE sale de la rama master en a572b2af70bd8e0ef4568a6fc688dde2a2d8d131.",
        ],
    )
)

NEVERBALL_COMMIT = "201c506b5c35ed8697c332d8424fb171f261a4a9"
add(
    Game(
        id="neverball",
        src="neverball-web",
        repo="https://github.com/Neverball/neverball",
        commit=NEVERBALL_COMMIT,
        code_license="GPL-3.0-or-later",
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
        ],
        changes=[
            "El link al código fuente lleva al commit exacto en GitHub (el zip de play.neverball.org trae ese mismo commit, ver neverball-commit.txt adentro del zip).",
            "No trae el catálogo de paquetes extra (packages/): el juego base viene completo en neverball.data.",
            "Saca el link al web manifest de play.neverball.org.",
            "No registra el service worker de play.neverball.org (no se copia): con él, una baja del hub no llegaría a quien ya lo tiene en cache.",
            "Saca el video de la portada (anim.mp4), que no se copia.",
            "Con origen opaco (sin origen de juegos separado) no pide almacenamiento persistente ni monta IndexedDB: la carpeta del jugador queda en memoria.",
        ],
        notes=[
            "Build web oficial de https://play.neverball.org (Emscripten y gl4es), bajado el 2026-12-18. Su neverball-source.zip trae neverball-commit.txt con el commit de arriba.",
            "sha256 neverball.js  fe08ec8e1df5b591d47b026e2f9a95729a21d8095ee345b42da627f30ec3273b",
            "sha256 neverball.wasm 56d0c65e82889f3bd98b909a84f9bb8fe44ee5c660d1c71c26fe2c0c4ef31960",
            "sha256 neverball.data 5ab089fcc2a1bddce06d67edaf1b800d98536c264116d8f008068f8e0e88f8e0",
            "share/ease.c es GPLv3, así que el conjunto se trata como GPL-3.0-or-later. gl4es (https://github.com/ptitSeb/gl4es) es MIT.",
            "La bola Octocat (data/ball/octocat) usa una marca de GitHub con permiso dado al proyecto Neverball: ver doc/legal/license-octocat.md.",
        ],
    )
)


# Simon Tatham's Puzzles: el build web oficial (WebAssembly) de
# https://www.chiark.greenend.org.uk/~sgtatham/puzzles/, una página por
# rompecabezas en js/. El hub suma su propio índice para elegir uno.
PUZZLES_COMMIT = "8291b0109dbc5d67042dea5b280dbb9905466bc1"
PUZZLES_SITE = "https://www.chiark.greenend.org.uk/~sgtatham/puzzles"
PUZZLES_DIR = HUB_SRC / "sgt-puzzles-web" / "js"
PUZZLES = sorted(p.stem for p in PUZZLES_DIR.glob("*.html")) if PUZZLES_DIR.exists() else []


def puzzle_title(name: str) -> str:
    text = (PUZZLES_DIR / f"{name}.html").read_text(encoding="utf-8")
    m = re.search(r"<title>([^<,]+), from Simon Tatham", text)
    return m.group(1).strip() if m else name.capitalize()


def puzzles_index() -> str:
    items = "\n".join(f'      <li><a href="js/{n}.html">{puzzle_title(n)}</a></li>' for n in PUZZLES)
    return f"""<!doctype html>
<html lang="es">
<head>
{SHIM}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rompecabezas de Simon Tatham</title>
<style>
  body {{ margin: 0; background: #f4f1ea; color: #1f2937; font: 16px/1.5 system-ui, sans-serif; padding: 20px; }}
  main {{ max-width: 56rem; margin: 0 auto; }}
  h1 {{ font-size: 1.35rem; margin: 0 0 .25rem; }}
  p {{ margin: 0 0 1rem; color: #4b5563; }}
  ul {{ list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: .5rem; }}
  a {{ display: block; padding: .7rem .8rem; border: 1px solid #d6d0c4; border-radius: .5rem; background: #fff; color: inherit; text-decoration: none; font-weight: 600; }}
  a:hover, a:focus-visible {{ border-color: #1f2937; }}
  footer {{ margin-top: 1.25rem; font-size: .85rem; color: #6b7280; }}
</style>
</head>
<body>
<main>
  <h1>Rompecabezas de Simon Tatham <span lang="en">/ Simon Tatham's Puzzles</span></h1>
  <p>Elegí uno. Cada rompecabezas tiene sus instrucciones abajo del tablero. <span lang="en">Pick one. Each puzzle has its instructions below the board.</span></p>
  <ul>
{items}
  </ul>
  <footer>Simon Tatham's Portable Puzzle Collection, versión 20261129.8291b01. MIT. Ver LICENCE y UPSTREAM.txt.</footer>
</main>
</body>
</html>
"""


def puzzle_edits() -> list[Edit]:
    out: list[Edit] = []
    for n in PUZZLES:
        f = f"js/{n}.html"
        out.append(Edit(f, f'<a href="../doc/{n}.html#{n}">', f'<a href="{PUZZLES_SITE}/doc/{n}.html#{n}" target="_blank" rel="noopener">'))
        out.append(Edit(f, '<a href="../">Back to main puzzles page</a>', '<a href="../index.html">Back to the puzzle list</a>'))
    return out


add(
    Game(
        id="rompecabezas",
        src="sgt-puzzles-web",
        repo="https://git.tartarus.org/simon/puzzles.git",
        commit=PUZZLES_COMMIT,
        code_license="MIT",
        assets_license="MIT",
        holder="Simon Tatham y colaboradores",
        include=["js"],
        licenses=["LICENCE"],
        license_src="sgt-puzzles",
        license_commit=PUZZLES_COMMIT,
        shim=[f"js/{n}.html" for n in PUZZLES],
        edits=puzzle_edits(),
        extra={"index.html": puzzles_index()} if PUZZLES else {},
        changes=[
            "Suma index.html, propio del hub (MIT), para elegir un rompecabezas.",
            "\"Full instructions\" abre el manual en el sitio oficial, en otra pestaña; \"Back\" vuelve al índice del hub.",
        ],
        notes=[
            f"Build web oficial de {PUZZLES_SITE}/ (js/<nombre>.html, .js y .wasm), bajado el 2026-12-18.",
            "Es la versión 20261129.8291b01: el archivo fuente que publica el sitio, puzzles.tar.gz, redirige a puzzles-20261129.8291b01.tar.gz.",
            "El código fuente es el de git.tartarus.org/simon/puzzles.git en el commit de arriba. LICENCE sale de ese commit.",
            "El runtime de Emscripten que va dentro de cada .js es MIT.",
        ],
    )
)

def git_head(path: Path) -> str:
    return subprocess.check_output(["git", "-C", str(path), "rev-parse", "HEAD"], text=True).strip()


def copy_tree(src_root: Path, rel: str, out: Path, exclude: list[str]):
    src = src_root / rel
    if not src.exists():
        raise SystemExit(f"falta {src}")
    items = [src] if src.is_file() else sorted(p for p in src.rglob("*") if p.is_file())
    for p in items:
        r = p.relative_to(src_root).as_posix()
        if any(r == e or r.startswith(e.rstrip("/") + "/") for e in exclude):
            continue
        if "/.git/" in f"/{r}":
            continue
        target = out / r
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, target)


def apply_edit(root: Path, e: Edit) -> int:
    path = root / e.file
    text = path.read_text(encoding="utf-8")
    if e.regex:
        found = len(re.findall(e.old, text, flags=re.S))
        new_text = re.sub(e.old, e.new, text, flags=re.S)
    else:
        found = text.count(e.old)
        new_text = text.replace(e.old, e.new)
    if e.count and found != e.count:
        raise SystemExit(f"{e.file}: esperaba {e.count} coincidencia(s), hay {found}: {e.old[:80]!r}")
    if not e.count and found == 0:
        raise SystemExit(f"{e.file}: sin coincidencias: {e.old[:80]!r}")
    path.write_text(new_text, encoding="utf-8")
    return found


def insert_shim(root: Path, rel: str):
    path = root / rel
    text = path.read_text(encoding="utf-8")
    m = list(re.finditer(r"<head(?:\s[^>]*)?>", text))
    if len(m) != 1:
        raise SystemExit(f"{rel}: esperaba un <head>, hay {len(m)}")
    at = m[0].end()
    path.write_text(text[:at] + "\n" + SHIM + text[at:], encoding="utf-8")


def unified_diff(a_root: Path, b_root: Path, files: list[str]) -> str:
    out = []
    for rel in sorted(set(files)):
        a = (a_root / rel).read_text(encoding="utf-8").splitlines(keepends=True)
        b = (b_root / rel).read_text(encoding="utf-8").splitlines(keepends=True)
        out.extend(difflib.unified_diff(a, b, f"a/{rel}", f"b/{rel}"))
    return "".join(out)


def upstream_txt(g: Game, files: list[str]) -> str:
    lines = [
        f"{g.id}: build alojado por Stellar Game Hub",
        "",
        f"Proyecto original:  {g.repo}",
        f"Commit:             {g.commit}",
        f"Titular:            {g.holder}",
        f"Licencia (código):  {g.code_license}",
        f"Licencia (assets):  {g.assets_license}",
        f"Licencias copiadas: {', '.join(g.licenses)}",
        "",
        "Cómo se rehace:",
        f"  git clone {g.repo} /root/hub-src/{g.src} && git -C /root/hub-src/{g.src} checkout {g.commit}",
        f"  python3 -I ports/web-imports/import.py {g.id}",
        "",
        "Cambios del hub:",
        "  - Carga /sdk/hosted-shim.js primero (storage en memoria, pedidos y workers si el iframe corre con origen opaco).",
        *[f"  - {c}" for c in g.changes],
    ]
    if files:
        lines += ["", "El diff exacto está en hub-changes.patch, junto a este archivo."]
    if g.notes:
        lines += ["", "Notas:", *[f"  - {n}" for n in g.notes]]
    return "\n".join(lines) + "\n"


def build(g: Game):
    src_root = HUB_SRC / g.src
    if (src_root / ".git").exists():
        head = git_head(src_root)
        if head != g.commit:
            raise SystemExit(f"{g.id}: {src_root} está en {head}, no en {g.commit}")
    lic_root = HUB_SRC / (g.license_src or g.src)
    if g.license_commit and git_head(lic_root) != g.license_commit:
        raise SystemExit(f"{g.id}: {lic_root} no está en {g.license_commit}")

    out = DEST / g.id
    tmp = Path(tempfile.mkdtemp(prefix="sgh-import-"))
    pristine = tmp / g.id
    shutil.rmtree(out, ignore_errors=True)
    for rel in g.include:
        copy_tree(src_root, rel, out, g.exclude)
        copy_tree(src_root, rel, pristine, g.exclude)
    for rel in g.licenses:
        copy_tree(lic_root, rel, out, [])

    touched: list[str] = []
    for e in g.edits:
        apply_edit(out, e)
        touched.append(e.file)
    for rel in g.shim:
        insert_shim(out, rel)
        touched.append(rel)
    for rel, content in g.extra.items():
        (out / rel).parent.mkdir(parents=True, exist_ok=True)
        (out / rel).write_text(content, encoding="utf-8")

    patch = unified_diff(pristine, out, touched)
    if patch:
        (out / "hub-changes.patch").write_text(patch, encoding="utf-8")
    (out / "UPSTREAM.txt").write_text(upstream_txt(g, touched), encoding="utf-8")
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"ok {g.id}: {sum(1 for _ in out.rglob('*') if _.is_file())} archivos")


def main(argv: list[str]):
    ids = list(GAMES) if argv == ["all"] else argv
    if not ids:
        raise SystemExit(__doc__)
    for i in ids:
        if i not in GAMES:
            raise SystemExit(f"no conozco {i}: {', '.join(GAMES)}")
        build(GAMES[i])


if __name__ == "__main__":
    main(sys.argv[1:])

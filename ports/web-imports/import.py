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
    para que el juego no se corte; en todos los casos separa el storage de
    cada juego y lleva los links externos a una pestaña nueva del hub;
  - sin analytics, sin anuncios y sin botones de tiendas ni de redes;
  - nada se carga de otros sitios: las librerías que el original pedía a un
    CDN se copian al build (`vendor`), verificadas con su sha256 o con el SRI
    que ya traía el original;
  - cada licencia sin extensión (o en Markdown) se copia también como .txt,
    para que el navegador la muestre en vez de bajarla.

Las librerías de `vendor` se bajan una sola vez a /root/hub-src/_vendor y se
verifican antes de copiarlas. Los textos de licencia propios del hub (OFL y
Apache) están en ports/web-imports/licenses/.
"""
from __future__ import annotations

import base64
import difflib
import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

HUB_SRC = Path("/root/hub-src")
REPO = Path(__file__).resolve().parents[2]
DEST = REPO / "public" / "games"
SHIM = '<script src="/sdk/hosted-shim.js"></script>'
VENDOR_CACHE = HUB_SRC / "_vendor"
LICENSES = Path(__file__).resolve().parent / "licenses"
OFL_BODY = (LICENSES / "OFL-1.1.txt").read_text(encoding="utf-8")
APACHE_2 = (LICENSES / "Apache-2.0.txt").read_text(encoding="utf-8")


def ofl(copyright_line: str) -> str:
    """El texto de la SIL OFL 1.1 con la línea de copyright de la fuente."""
    return f"{copyright_line}\n\n{OFL_BODY}"


@dataclass
class Edit:
    """Un reemplazo en un archivo. `count`: cuántas veces tiene que aparecer."""

    file: str
    old: str
    new: str
    count: int = 1
    regex: bool = False


@dataclass
class Vendor:
    """Una librería que el original pedía a un CDN y que el hub copia al build.

    `sha256`: hash del archivo (hex). `sri`: el atributo integrity que traía
    el original (sha384-...), si lo traía. Con uno u otro alcanza; si están
    los dos, se verifican los dos.
    """

    url: str
    dest: str
    sha256: str = ""
    sri: str = ""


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
    # Librerías de CDN copiadas al build.
    vendor: list[Vendor] = field(default_factory=list)
    # Un paso más después de copiar y editar (recibe la carpeta del build).
    post: Callable[[Path], None] | None = None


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
            Edit(
                "index.html",
                '<a href="https://itunes.apple.com/us/app/1024!/id823499224" target="_blank">1024 by Veewo Studio</a>',
                "1024 by Veewo Studio",
            ),
        ],
        extra={"style/fonts/LICENSE-Apache-2.0.txt": APACHE_2},
        changes=[
            "Saca el aviso \"This site is the official version of 2048\": esta copia no es la oficial.",
            "El crédito a \"1024 by Veewo Studio\" queda como texto, sin el link a la App Store.",
            "Suma style/fonts/LICENSE-Apache-2.0.txt, la licencia de la fuente Clear Sans.",
        ],
        notes=["La fuente Clear Sans (style/fonts) es de Intel, con licencia Apache-2.0 (texto en style/fonts/LICENSE-Apache-2.0.txt)."],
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
            Edit(
                "js/main.js",
                "<br>Find Hextris on <a href = 'https://itunes.apple.com/us/app/id903769553?mt=8' target='_blank'>iOS</a>"
                " & <a href ='https://play.google.com/store/apps/details?id=com.hextris.hextris' target='_blank'>Android</a>"
                "<br>More @ the <a href ='http://hextris.github.io/' target='_blank'>Hextris Website</a>",
                "<br>Source code: <a href='https://github.com/Hextris/hextris' target='_blank'>github.com/Hextris/hextris</a> (GPL-3.0)",
            ),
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
            "En \"HOW TO PLAY\" (js/main.js) cambia los links a las tiendas de apps y al sitio de Hextris por un link al código fuente.",
            "Saca el link al web manifest y la hoja de Google Fonts por http (la fuente Exo 2 ya viene en style/fonts).",
            "Sólo copia las fuentes que usa la hoja de estilos (Exo 2).",
            "Suma style/fonts/OFL.txt (Exo 2) y style/fa/fonts/OFL.txt (Font Awesome): la SIL OFL 1.1 tiene que viajar con la fuente.",
        ],
        extra={
            "style/fonts/OFL.txt": ofl(
                "Copyright (c) 2013, Natanael Gama (www.ndiscovered.com . info(at)ndiscovered.com),"
                " with Reserved Font Name Exo."
            ),
            "style/fa/fonts/OFL.txt": ofl(
                "Font Awesome 4.1.0 by Dave Gandy, http://fontawesome.io (fuente: SIL OFL 1.1; CSS: MIT, ver el encabezado de style/fa/css)."
            ),
        },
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
                "script/engine.js",
                "      $('<span>')\n        .addClass('menuBtn')\n        .text(_('share.'))\n        .click(Engine.share)\n        .appendTo(menu);\n\n",
                "",
            ),
            Edit("script/engine.js", r"    getApp: function\(\) \{\n.*?\n    \},\n\n    share: function\(\) \{\n.*?\n    \},\n\n(?=    findStylesheet:)", "", regex=True),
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
            "Saca el botón \"share.\" del menú y las funciones getApp y share de script/engine.js (tiendas de apps y diálogos para compartir en redes).",
        ],
        notes=[
            "Código fuente original en el commit exacto: https://github.com/doublespeakgames/adarkroom/tree/1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7",
            "\"restart.\" llama a localStorage.clear(). /sdk/hosted-shim.js le da a cada juego su propio espacio de storage, así que sólo borra las partidas de A Dark Room.",
        ],
    )
)

EVOLVE_LIBS = [
    Vendor("https://unpkg.com/jquery@3.6.3/dist/jquery.min.js", "lib/vendor/jquery-3.6.3.min.js",
           "a6f3f0faea4b3d48e03176341bef0ed3151ffbf226d4c6635f1c6039c0500575", "sha384-Ft/vb48LwsAEtgltj7o+6vtS2esTU9PCpDqcXs4OCVQFZu5BqprHtUCZ4kjK+bpE"),
    Vendor("https://unpkg.com/vue@2.7.14/dist/vue.min.js", "lib/vendor/vue-2.7.14.min.js",
           "d601f229247b261d18181988f7337b3f652165187f3c22a109821a50ea96a0f9", "sha384-05dHfbm/L0COkFLQ5ghEDllrtj0kD1/46h3bAPxuPjWq9/IDglEo6RtZefYkYfpk"),
    Vendor("https://unpkg.com/buefy@0.9.22/dist/buefy.min.js", "lib/vendor/buefy-0.9.22.min.js",
           "2b7930132457dacc2b82fd78aafd54118f77fd68d1a2c575babba5728df27c65", "sha384-SsYfCnxxJJlTFm+xZU2q9KLeF0LureHv8EYGBhKyFNiAGP5ufOhhryh1fKVdq6N7"),
    Vendor("https://unpkg.com/@popperjs/core@2.9.2/dist/umd/popper.min.js", "lib/vendor/popper-2.9.2.min.js",
           "5a07c69f9061eb12e39a031358a4f567f30a002ad6182639ac84fd1bda2f6e65", "sha384-IQsoLXl5PILFhosVNubq5LC7Qb9DXgDA9i+tQ8Zj3iwWAwPtgFTxbJ8NT4GN1R8p"),
    Vendor("https://unpkg.com/sortablejs@1.10.2/Sortable.min.js", "lib/vendor/sortable-1.10.2.min.js",
           "f16c34735a8a0cc7474f6fb7b37dfaf64cd25dc808aefab34b0ce3759e6a1c3b", "sha384-6qM1TfKo1alBw3Uw9AWXnaY5h0G3ScEjxtUm4TwRJm7HRmDX8UfiDleTAEEg5vIe"),
    Vendor("https://unpkg.com/chart.js@3.8.2/dist/chart.min.js", "lib/vendor/chart-3.8.2.min.js",
           "b2b67bc02e022e563417d5058e2ebc753c18250e68f7742eab6fa2c90e201ff2", "sha384-z7c1KnSCkMpfoib43Lq1v2pokQC8cdqBWmH2qiyH2KkmNv60hACtZUjoCEkp1Y08"),
]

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
            *[
                Edit(page, rf"<script src=\"{re.escape(v.url)}\" integrity=\"{re.escape(v.sri)}\" crossorigin=\"anonymous\"></script>", f'<script src="{v.dest}"></script>', regex=True)
                for page, libs in (("index.html", EVOLVE_LIBS), ("wiki.html", EVOLVE_LIBS[:4]))
                for v in libs
            ],
        ],
        vendor=EVOLVE_LIBS,
        changes=[
            "Saca Google Analytics (gtag) de index.html, wiki.html y save.html.",
            "Saca la hoja de Google Fonts (Lato): el juego usa la fuente del sistema.",
            "No copia los scripts de traducción de strings/ (.py), que no se sirven.",
            "jQuery, Vue, Buefy, Popper, SortableJS y Chart.js se cargan de lib/vendor/ en vez de unpkg.com: son las mismas versiones, verificadas con el SRI que trae el original (todas MIT, con su licencia en el encabezado).",
        ],
        notes=[
            "Código fuente original en el commit exacto: https://github.com/pmotschmann/Evolve/tree/3436358dcd03d9f9e071d51ea071e0a78c0322e4",
            "Los links a Patreon y PayPal del autor quedan como en el original (pendiente de que el dueño del hub los apruebe).",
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
            Edit(
                "index.html",
                r"[ \t]*<li class=\"dropdown\">\n[ \t]*<a href=\"#\" class=\"dropdown-toggle\" data-toggle=\"dropdown\"><i class=\"fa fa-share-alt\"></i> Social<span class=\"caret\"></span></a>\n.*?</ul>\n[ \t]*</li>\n",
                "",
                regex=True,
            ),
            Edit(
                "index.html",
                'content="An addictive incremental game that was made during the CERN Webfest 2014.',
                'content="An addictive incremental game that was made during a 2014 hackathon.',
            ),
            Edit(
                "index.html",
                'made during the <a href="https://webfest.web.cern.ch">CERN Webfest 2014</a>.',
                "made during a 2014 hackathon.",
            ),
            Edit(
                "index.html",
                '<link rel="stylesheet" href="//maxcdn.bootstrapcdn.com/font-awesome/4.2.0/css/font-awesome.min.css">',
                '<link rel="stylesheet" href="vendor/font-awesome-4.2.0/css/font-awesome.min.css">',
            ),
            Edit(
                "index.html",
                '<script src="//ajax.googleapis.com/ajax/libs/jquery/2.1.1/jquery.min.js"></script>\n'
                '    <script src="//ajax.googleapis.com/ajax/libs/angularjs/1.3.0-beta.17/angular.min.js"></script>\n'
                '    <script src="//maxcdn.bootstrapcdn.com/bootstrap/3.3.1/js/bootstrap.min.js"></script>\n',
                '<script src="vendor/jquery-2.1.1.min.js"></script>\n'
                '    <script src="vendor/angular-1.3.0-beta.17.min.js"></script>\n'
                '    <script src="vendor/bootstrap-3.3.1.min.js"></script>\n',
            ),
            # En un celular vertical el original tapa todo con "You can only play
            # Particle Clicker on your mobile device in landscape orientation".
            # Sin ese cartel, y con el detector arriba y las pestañas abajo a
            # todo el ancho (js/ui.js), se juega también en vertical.
            Edit(
                "js/ui.js",
                "    var resize = function() {\n",
                "    var resize = function() {\n"
                "      // Hub: en un celular vertical, el detector arriba y las pestañas\n"
                "      // abajo, a todo el ancho (el original sólo se juega en horizontal).\n"
                "      var portrait = $(window).width() < 768 && $(window).height() > $(window).width();\n"
                "      $('#column-lab, #column-tabs').css('float', portrait ? 'none' : '');\n"
                "      if (portrait) {\n"
                "        var w = $(window).width();\n"
                "        var size = Math.max(Math.min(w - 40, 300, Math.floor(($(window).height() - 60) * 0.45)), 160);\n"
                "        $('#column-lab, #column-tabs').width(w);\n"
                "        $('.scrollable').height(Math.max($(window).height() - size - 200, 160) + 'px');\n"
                "        ['research', 'hr', 'upgrades'].forEach(function(t) {\n"
                "          if ($('#' + t + 'Content').parent().attr('id') == t + 'Large') {\n"
                "            $('#' + t + 'Content').detach().appendTo('#' + t);\n"
                "          }\n"
                "        });\n"
                "        if (detector.width != size) {\n"
                "          $('#detector').width(size).height(size);\n"
                "          detector.init(size);\n"
                "        }\n"
                "        return;\n"
                "      }\n",
            ),
            Edit(
                "css/style.css",
                "@media screen and (orientation:portrait) and (max-width: 767px) {\n  #mobile-orientation-container {\n    display: block;\n  }\n}\n",
                "",
            ),
        ],
        vendor=[
            Vendor("https://ajax.googleapis.com/ajax/libs/jquery/2.1.1/jquery.min.js", "vendor/jquery-2.1.1.min.js",
                   "874706b2b1311a0719b5267f7d1cf803057e367e94ae1ff7bf78c5450d30f5d4"),
            Vendor("https://ajax.googleapis.com/ajax/libs/angularjs/1.3.0-beta.17/angular.min.js", "vendor/angular-1.3.0-beta.17.min.js",
                   "91f121371c25d8438f0d6fd1f135898d1677633fce7ef25dd9fc73e5052763a8"),
            Vendor("https://maxcdn.bootstrapcdn.com/bootstrap/3.3.1/js/bootstrap.min.js", "vendor/bootstrap-3.3.1.min.js",
                   "f971b901aeb9e55b07d472afee09bd5ae05159e1119dbd16d993e473565e7fc0"),
            Vendor("https://maxcdn.bootstrapcdn.com/font-awesome/4.2.0/css/font-awesome.min.css", "vendor/font-awesome-4.2.0/css/font-awesome.min.css",
                   "0fb1bbca73646e8e2b93c82e8d8b219647b13d4b440c48e338290b9a685b8de1"),
            Vendor("https://maxcdn.bootstrapcdn.com/font-awesome/4.2.0/fonts/fontawesome-webfont.eot", "vendor/font-awesome-4.2.0/fonts/fontawesome-webfont.eot",
                   "e511891d3e01b0b27aed51a219ced5119e2c3d0460465af8242e9bff4cb61b77"),
            Vendor("https://maxcdn.bootstrapcdn.com/font-awesome/4.2.0/fonts/fontawesome-webfont.woff", "vendor/font-awesome-4.2.0/fonts/fontawesome-webfont.woff",
                   "199411f659f41aaccb959bacb1b0de30e54f244352a48c6f9894e65ae0f8a9a1"),
            Vendor("https://maxcdn.bootstrapcdn.com/font-awesome/4.2.0/fonts/fontawesome-webfont.ttf", "vendor/font-awesome-4.2.0/fonts/fontawesome-webfont.ttf",
                   "4d6eb9e9d852a2a6f74e7c428456a2f07fc63a1613d10192d8ed3401d9da5ffa"),
            Vendor("https://maxcdn.bootstrapcdn.com/font-awesome/4.2.0/fonts/fontawesome-webfont.svg", "vendor/font-awesome-4.2.0/fonts/fontawesome-webfont.svg",
                   "d5b5636ebb2e124810436200086b74a60dff9e8a8be7f4a1088bf5d3458bc3c8"),
        ],
        extra={
            "vendor/font-awesome-4.2.0/fonts/OFL.txt": ofl(
                "Font Awesome 4.2.0 by Dave Gandy, http://fontawesome.io (fuente: SIL OFL 1.1; CSS: MIT, ver el encabezado de css/font-awesome.min.css)."
            ),
        },
        changes=[
            "Saca Google Analytics.",
            "Saca el aviso del desafío \"CERN 60\" (js/ui.js), el botón para compartir con un link a cern.ch y el menú \"Social\" (Facebook y Twitter del proyecto): nada de marcas del CERN ni de redes.",
            "El \"About\" y la descripción og: dicen \"a 2014 hackathon\" en vez de enlazar al sitio del CERN Webfest.",
            "Saca las figuras de assets/info (gráficos de publicaciones científicas sin licencia clara) y sus <img> en html/.",
            "jQuery 2.1.1, AngularJS 1.3.0-beta.17, el JavaScript de Bootstrap 3.3.1 y Font Awesome 4.2.0 se cargan de vendor/ en vez de ajax.googleapis.com y maxcdn.bootstrapcdn.com (MIT; las fuentes de Font Awesome, SIL OFL 1.1 en vendor/font-awesome-4.2.0/fonts/OFL.txt).",
            "Se juega también con el celular vertical: saca el cartel que lo impedía (css/style.css) y, en vertical, pone el detector arriba y las pestañas abajo a todo el ancho (js/ui.js).",
        ],
        notes=[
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
            Edit(
                "index.html",
                "Connect Four game in JS + Canvas. Play against artificial intelligence or with other human offline or online!",
                "A four-in-a-row game in JS + Canvas. Play against the computer or with another person on the same device.",
                count=2,
            ),
            Edit("index.html", "Connect Four board. Rows are listed", "Game board. Rows are listed"),
            Edit("index.html", "Connect Four columns. Use keys", "Board columns. Use keys"),
            Edit("index.html", "<p>Connect Four is a two-player game.</p>", "<p>Four in a row is a game for two players.</p>"),
            Edit(
                "index.html",
                r"[ \t]*<p>\s*For a more detailed explanation, you can refer to\s*<a\s+href=\"https://en\.wikipedia\.org/wiki/Connect_Four\".*?</p>\n",
                "",
                regex=True,
            ),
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
            Edit("index.html", r"(value=\"offline-ai\"\s+checked)\s+autofocus", r"\1", regex=True),
        ],
        changes=[
            "Se llama \"Cuatro en línea\" (el título original usa una marca registrada). Los textos en inglés de adentro del juego se reescribieron a mano (\"Four in a row\", \"Game board\"), sin el nombre original.",
            "La descripción de la página ya no promete el modo online y no hay link al artículo de Wikipedia con el nombre original.",
            "Rutas relativas en vez de https://kenrick95.github.io/c4/ (el build de gh-pages trae la base absoluta).",
            "Saca el modo online, que se conecta al servidor del autor (wss://c4-server.fly.dev): quedan contra la IA y dos jugadores en el mismo dispositivo.",
            "Los botones de los diálogos (\"Start game\" y \"OK\") cierran el diálogo con un clic en vez de mandar el formulario: el iframe del hub no tiene allow-forms.",
            "Saca el autofocus del primer modo de juego: en un iframe de otro origen Chrome lo bloquea y lo anota como error en la consola.",
        ],
        notes=[
            "El build es la rama gh-pages en el commit de arriba, que el autor generó desde kenrick95/c4@5341678b93053d21920a9520899f8db983fd618f.",
            "LICENSE sale de la rama master en a572b2af70bd8e0ef4568a6fc688dde2a2d8d131.",
            "El código del cliente online (wss://c4-server.fly.dev) sigue dentro de assets/index-*.js, que no se toca, pero no se puede llegar a él: el modo online no aparece en el menú.",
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
        ],
        extra={"packages/available-packages.txt": ""},
        changes=[
            "El link al código fuente lleva al commit exacto en GitHub (el zip de play.neverball.org trae ese mismo commit, ver neverball-commit.txt adentro del zip).",
            "No trae el catálogo de paquetes extra: el juego base viene completo en neverball.data. packages/available-packages.txt va vacío (propio del hub), así el menú \"Addons\" muestra una lista vacía en vez de un error.",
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
            "Licencia: LICENSE.md dice que Neverball es GPL-2.0-or-later. share/ease.c es GPLv3 (sin \"or later\" establecido) y la fuente WenQuanYi es Apache-2.0 o GPLv3, así que el build combinado se distribuye bajo la GPLv3 (doc/legal/license-GPL-3.0.txt). gl4es (https://github.com/ptitSeb/gl4es) es MIT.",
            "Código fuente correspondiente (GPLv3, sección 6): el commit exacto en GitHub, enlazado desde la ficha del hub y desde esta página. Por decisión del dueño del hub no se guarda un tarball del código en el repo.",
            "La bola Octocat (data/ball/octocat) usa una marca de GitHub con permiso dado al proyecto Neverball el 2013-11-12: ver LICENSE.md y doc/legal/license-octocat.md.",
            "Los autores de parte de la música no están nombrados en LICENSE.md; queda abierto.",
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
        out.append(Edit(f, '<a href="../">Back to main puzzles page</a>', '<a href="../index.html">Back to the puzzle list</a>'))
    return out


# El manual (doc/<nombre>.html) se arma con Halibut desde puzzles.but en el
# commit exacto, como hace el proyecto. Halibut no tiene que estar instalado:
# alcanza con el binario del paquete de Debian/Ubuntu extraído con dpkg-deb.
HALIBUT = os.environ.get("HALIBUT") or (
    "/root/hub-tools/halibut/root/usr/bin/halibut" if Path("/root/hub-tools/halibut/root/usr/bin/halibut").exists() else "halibut"
)


def puzzles_docs(out: Path):
    src = HUB_SRC / "sgt-puzzles" / "puzzles.but"
    doc = out / "doc"
    doc.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sgh-halibut-") as tmp:
        # Lo mismo que Makefile.doc con BINPREFIX vacío.
        pre = Path(tmp) / "preprocessed.but"
        pre.write_text(src.read_text(encoding="utf-8").replace("PREFIX-", ""), encoding="utf-8")
        subprocess.run([HALIBUT, "--html", str(pre)], cwd=doc, check=True)
    # Cada capítulo de un rompecabezas suma un link de vuelta a ese
    # rompecabezas; el resto, al índice del hub.
    for page in sorted(doc.glob("*.html")):
        os.chmod(page, 0o644)
        text = page.read_text(encoding="utf-8")
        back = (
            f'<a href="../js/{page.stem}.html">Back to {puzzle_title(page.stem)}</a>'
            if page.stem in PUZZLES
            else '<a href="../index.html">Back to the puzzle list</a>'
        )
        new, found = re.subn(r"<body>\n<p><a ", f"<body>\n<p>{back} | <a ", text, count=1)
        if not found:
            new, found = re.subn(r"<body>\n", f"<body>\n<p>{back}</p>\n", text, count=1)
        if found != 1:
            raise SystemExit(f"doc/{page.name}: no encontré el <body>")
        page.write_text(new, encoding="utf-8")
        # El shim también va en el manual: sus links a otros sitios (nikoli,
        # janko, chiark) se le piden al hub, que los abre en otra pestaña, en
        # vez de cargar ese sitio adentro del reproductor.
        insert_shim(out, f"doc/{page.name}")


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
        post=puzzles_docs,
        changes=[
            "Suma index.html, propio del hub (MIT), para elegir un rompecabezas.",
            "Suma doc/, el manual del proyecto armado con Halibut desde puzzles.but en el commit de arriba (MIT, como el resto). \"Full instructions\" lo abre adentro del juego; cada capítulo tiene un link de vuelta a su rompecabezas y carga /sdk/hosted-shim.js, así sus links a otros sitios se abren en otra pestaña.",
            "\"Back\" vuelve al índice del hub.",
        ],
        notes=[
            f"Página del proyecto: {PUZZLES_SITE}/ (el repositorio, para clonar: https://git.tartarus.org/simon/puzzles.git).",
            f"Build web oficial de {PUZZLES_SITE}/ (js/<nombre>.html, .js y .wasm), bajado el 2026-12-18.",
            "Es la versión 20261129.8291b01: el archivo fuente que publica el sitio, puzzles.tar.gz, redirige a puzzles-20261129.8291b01.tar.gz.",
            "El código fuente es el de git.tartarus.org/simon/puzzles.git en el commit de arriba. LICENCE sale de ese commit.",
            "El runtime de Emscripten que va dentro de cada .js es MIT.",
            "El manual: halibut --html sobre puzzles.but con \"PREFIX-\" borrado (como Makefile.doc con BINPREFIX vacío). Halibut 1.3 (paquete halibut de Ubuntu).",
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
        shutil.copyfile(p, target)
        # Nada del build es ejecutable, aunque el original lo tenga así.
        os.chmod(target, 0o644)


def fetch_vendor(v: Vendor) -> bytes:
    """La librería, de la cache o bajada, siempre verificada."""
    if not v.sha256 and not v.sri:
        raise SystemExit(f"{v.url}: falta sha256 o sri")
    key = v.sha256 or hashlib.sha256(v.url.encode()).hexdigest()
    cached = VENDOR_CACHE / key
    if cached.exists():
        data = cached.read_bytes()
    else:
        with urllib.request.urlopen(v.url, timeout=60) as res:
            data = res.read()
    if v.sha256 and hashlib.sha256(data).hexdigest() != v.sha256:
        raise SystemExit(f"{v.url}: el sha256 no coincide")
    if v.sri:
        algo, _, want = v.sri.partition("-")
        got = base64.b64encode(hashlib.new(algo, data).digest()).decode()
        if got != want:
            raise SystemExit(f"{v.url}: el SRI no coincide")
    if not cached.exists():
        VENDOR_CACHE.mkdir(parents=True, exist_ok=True)
        cached.write_bytes(data)
    return data


def txt_copies(root: Path, rels: list[str]) -> list[str]:
    """Copia como .txt cada licencia sin extensión o en Markdown. Devuelve las copias."""
    made: list[str] = []
    for rel in rels:
        base = root / rel
        files = [base] if base.is_file() else sorted(p for p in base.rglob("*") if p.is_file())
        for p in files:
            if p.suffix not in ("", ".md"):
                continue
            target = p.with_suffix(".txt")
            if target.exists():
                raise SystemExit(f"{target} ya existe")
            shutil.copyfile(p, target)
            os.chmod(target, 0o644)
            made.append(target.relative_to(root).as_posix())
    return made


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


def upstream_txt(g: Game, files: list[str], txt: list[str]) -> str:
    lines = [
        f"{g.id}: build alojado por Stellar Game Hub",
        "",
        f"Proyecto original:  {g.repo}",
        f"Commit:             {g.commit}",
        f"Titular:            {g.holder}",
        f"Licencia (código):  {g.code_license}",
        f"Licencia (assets):  {g.assets_license}",
        f"Licencias copiadas: {', '.join(g.licenses)}",
    ]
    if txt:
        lines.append(f"Copias en .txt:     {', '.join(txt)} (el mismo texto, para verlo en el navegador)")
    lines += [
        "",
        "Cómo se rehace:",
        f"  git clone {g.repo} /root/hub-src/{g.src} && git -C /root/hub-src/{g.src} checkout {g.commit}",
        f"  python3 -I ports/web-imports/import.py {g.id}",
        "",
        "Cambios del hub:",
        "  - Carga /sdk/hosted-shim.js primero: storage en memoria si el iframe corre con origen opaco, un espacio de storage"
        " propio para cada juego, pedidos y workers, y los links a otros sitios se abren en una pestaña nueva del hub.",
        *[f"  - {c}" for c in g.changes],
    ]
    if g.vendor:
        lines += ["", "Librerías copiadas de su CDN (verificadas al importar):"]
        for v in g.vendor:
            check = f"sha256 {v.sha256}" if v.sha256 else v.sri
            lines.append(f"  - {v.dest} <- {v.url} ({check})")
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
    txt = txt_copies(out, g.licenses)
    for v in g.vendor:
        target = out / v.dest
        if target.exists():
            raise SystemExit(f"{g.id}: {v.dest} ya existe en el original")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(fetch_vendor(v))
        os.chmod(target, 0o644)

    touched: list[str] = []
    for e in g.edits:
        apply_edit(out, e)
        touched.append(e.file)
    for rel in g.shim:
        insert_shim(out, rel)
        touched.append(rel)
    for rel, content in g.extra.items():
        if (out / rel).exists():
            raise SystemExit(f"{g.id}: {rel} ya existe en el original")
        (out / rel).parent.mkdir(parents=True, exist_ok=True)
        (out / rel).write_text(content, encoding="utf-8")
    if g.post:
        g.post(out)

    patch = unified_diff(pristine, out, touched)
    if patch:
        (out / "hub-changes.patch").write_text(patch, encoding="utf-8")
    (out / "UPSTREAM.txt").write_text(upstream_txt(g, touched, txt), encoding="utf-8")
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

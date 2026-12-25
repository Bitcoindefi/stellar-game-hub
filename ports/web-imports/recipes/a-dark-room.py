from common import GA_RE, Edit, Game, gtag_block

GAME = Game(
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

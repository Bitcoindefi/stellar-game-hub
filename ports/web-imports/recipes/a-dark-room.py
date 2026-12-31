import json
from pathlib import Path

from common import GA_RE, Edit, Game, gtag_block

# Los archivos propios del hub: se escriben enteros en el build, con la misma ruta.
EXTRA = Path(__file__).resolve().parents[1] / "extra" / "a-dark-room"
OWN = {f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8") for f in sorted(EXTRA.rglob("*")) if f.is_file()}

# Lo que la traducción al español del original no tiene y se ve en los primeros minutos.
SPANISH = {
    "Sound Available!": "¡Hay sonido!",
    "ears flooded with new sensations.": "los oídos se llenan de sensaciones nuevas.",
    "perhaps silence is safer?": "¿será más seguro el silencio?",
    "enable audio": "prender el sonido",
    "disable audio": "seguir en silencio",
    "sound on.": "prender sonido.",
    "sound off.": "apagar sonido.",
    "hyper.": "rápido.",
    "language.": "idioma.",
    "github.": "código.",
    "pause.": "pausa.",
    "take all you can": "llevar todo lo que se pueda",
}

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
        # En un teléfono: una sola columna (css/hub-phone.css) y paneles del ancho de la pantalla.
        Edit("index.html", '\t<meta charset="UTF-8"/>\n', '\t<meta charset="UTF-8"/>\n\t<meta name="viewport" content="width=device-width, initial-scale=1"/>\n'),
        Edit("index.html", '  <link rel="stylesheet" type="text/css" href="css/fabricator.css" />\n', '  <link rel="stylesheet" type="text/css" href="css/fabricator.css" />\n\t<link rel="stylesheet" type="text/css" href="css/hub-phone.css" />\n\t<script src="script/hub-phone.js"></script>\n'),
        Edit("script/engine.js", "(panelIndex * 700)", "(panelIndex * HubPhone.page())", count=2),
        Edit("script/engine.js", "(slider.children().length * 700)", "(slider.children().length * HubPhone.page())", count=2),
        Edit("script/engine.js", "      Engine.activeModule = module;\n      module.onArrival(diff);\n", "      Engine.activeModule = module;\n      module.onArrival(diff);\n      HubPhone.layout();\n"),
        Edit("script/engine.js", "      Engine.travelTo(Room);\n\n      setTimeout(notifyAboutSound, 3000);\n", "      Engine.travelTo(Room);\n      HubPhone.init();\n\n      setTimeout(notifyAboutSound, 3000);\n"),
        Edit("script/path.js", "animate({left: '-700px'}, 300)", "animate({left: -HubPhone.page() + 'px'}, 300)"),
        Edit("script/world.js", "    map.html(mapString);\n", "    map.html(mapString);\n    HubPhone.follow(map[0]);\n"),
        Edit("script/world.js", "      clickX = event.pageX - centreX,\n", "      player = HubPhone.on() && HubPhone.player(map[0]),\n      clickX = event.pageX - (player ? player.x : centreX),\n"),
        Edit("script/world.js", "      clickY = event.pageY - centreY;\n", "      clickY = event.pageY - (player ? player.y : centreY);\n"),
        Edit("script/world.js", "    $('#bagspace-world').width($('#map').width());\n", "    $('#bagspace-world').width($('#map').width());\n    if (HubPhone.on()) window.scrollTo(0, 0);\n"),
        Edit("script/space.js", "\t\t\ttop: '350px',\n\t\t\tleft: '350px'\n\t\t});\n\t\tSpace.startAscent();", "\t\t\ttop: '350px',\n\t\t\tleft: HubPhone.page() / 2 + 'px'\n\t\t});\n\t\tSpace.startAscent();"),
        Edit("script/space.js", "Math.floor(Math.random() * 700)", "Math.floor(Math.random() * HubPhone.page())"),
        Edit("script/space.js", "\t\t} else if(x > 690) {\n\t\t\tx = 690;", "\t\t} else if(x > HubPhone.page() - 10) {\n\t\t\tx = HubPhone.page() - 10;"),
        Edit("script/space.js", "\t\t\tleft: '240px'\n", "\t\t\tleft: (HubPhone.on() ? HubPhone.page() / 2 : 240) + 'px'\n"),
        # El español que falta en lo primero que se ve.
        Edit("script/engine.js", '.text("language.")', '.text(_("language."))'),
        Edit("lang/es/strings.js", "_.setTranslation({", "_.setTranslation({" + json.dumps(SPANISH)[1:-1] + ", "),
    ],
    extra=OWN,
    changes=[
        "Carga jQuery de lib/ (la copia que ya trae el repo) en vez de ajax.googleapis.com.",
        "Saca Google Analytics (gtag).",
        "No manda a los celulares a mobileWarning.html: en el hub se juega también con el dedo.",
        "Saca el botón \"get the app.\" del menú (script/engine.js) y los links a las tiendas del final (script/space.js).",
        "En pantallas de menos de 940px va todo en una columna del ancho del teléfono (css/hub-phone.css y script/hub-phone.js): el original mide 920px fijos y se cortaba. En una compu queda igual.",
        "En el espacio, la nave también sigue al dedo: el original sólo tiene teclado.",
        "Suma al español (lang/es/strings.js) lo que faltaba de los primeros minutos: el aviso del sonido y el menú.",
        "Saca el botón \"share.\" del menú y las funciones getApp y share de script/engine.js (tiendas de apps y diálogos para compartir en redes).",
    ],
    notes=[
        "Código fuente original en el commit exacto: https://github.com/doublespeakgames/adarkroom/tree/1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7",
        "\"restart.\" llama a localStorage.clear(). /sdk/hosted-shim.js le da a cada juego su propio espacio de storage, así que sólo borra las partidas de A Dark Room.",
    ],
)

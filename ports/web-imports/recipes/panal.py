from pathlib import Path

from common import Edit, Game, ofl

# Los archivos propios del hub: se escriben enteros en el build, con la misma ruta.
EXTRA = Path(__file__).resolve().parents[1] / "extra" / "panal"
OWN = {f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8") for f in sorted(EXTRA.rglob("*")) if f.is_file()}

GAME = Game(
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
        # Sin el juego de caracteres, los acentos salen rotos.
        Edit("index.html", "\t<head>\n", "\t<head>\n\t\t<meta charset=\"utf-8\">\n"),
        # Los textos salen de js/hub-texts.js, en español e inglés.
        Edit("index.html", "\t\t<script type='text/javascript' src=\"js/save-state.js\"></script>\n", "\t\t<script type='text/javascript' src=\"js/hub-texts.js\"></script>\n\t\t<script type='text/javascript' src=\"js/save-state.js\"></script>\n"),
        Edit("index.html", '\t\t<link rel="stylesheet" type="text/css" href="style/style.css">\n', '\t\t<link rel="stylesheet" type="text/css" href="style/style.css">\n\t\t<link rel="stylesheet" type="text/css" href="style/hub.css">\n'),
        Edit("index.html", "<img id='restart' src='./images/btn_restart.svg' height='57px'>", "<button id='restart' type='button'>Play again</button>"),
        Edit("js/main.js", r'\$\("#inst_main_body"\)\.html\([^\n]*\);\n', '$("#inst_main_body").html(HubTexts.help(settings.platform == \'mobile\'));\n', regex=True),
        Edit("js/view.js", "'Play!');", "HubTexts.play);", count=2),
        Edit("js/view.js", "'paused': \"<div class='centeredHeader unselectable'>Game Paused</div>\",", "'paused': \"<div class='centeredHeader unselectable'>\" + HubTexts.paused + \"</div>\","),
        Edit("js/view.js", "Press enter to start</div>\"", "\" + HubTexts.start + \"</div>\""),
        Edit("js/render.js", "'Tap the screen\\'s left and right'", "HubTexts.firstTouch[0]"),
        Edit("js/render.js", "'sides to rotate the hexagon'", "HubTexts.firstTouch[1]"),
        Edit("js/render.js", "'Match 3+ blocks to score'", "HubTexts.score"),
        Edit("js/render.js", "'Use the right and left arrow keys'", "HubTexts.firstKeys[0]"),
        Edit("js/render.js", "'to rotate the hexagon'", "HubTexts.firstKeys[1]"),
        Edit("js/render.js", "'Match 3+ blocks to score!'", "HubTexts.score"),
        # "Jugar de nuevo": un solo click, que también anda con teclado.
        Edit("js/input.js", r"\tif\(/Android[^\n]*\n\t\t\t\$\(\"#restart\"\)\.on\('touchstart'.*?\n\t\}\n\telse \{\n.*?\n\n\t\}\n", "\t$(\"#restart\").on('click', function() {\n\t\tinit();\n\t\tcanRestart = false;\n\t\t$(\"#gameoverscreen\").fadeOut();\n\t});\n", regex=True),
        # Los navegadores ya no avisan "unload": sin esto la partida a medias se perdía.
        Edit(
            "js/initialization.js",
            r"\t\t\$\(window\)\.unload\(function\(\) \{\n.*?\n\t\t\}\);\n",
            "\t\tvar keepGame = function() {\n"
            "\t\t\tif (gameState == 1 || gameState == -1) localStorage.setItem(\"saveState\", exportSaveState());\n"
            "\t\t};\n"
            "\t\twindow.addEventListener('pagehide', keepGame);\n"
            "\t\tdocument.addEventListener('visibilitychange', function() {\n"
            "\t\t\tif (!document.hidden) return;\n"
            "\t\t\tif (gameState == 1) pause();\n"
            "\t\t\tkeepGame();\n"
            "\t\t});\n",
            regex=True,
        ),
        Edit("js/main.js", "\t\t\t$.get('http://54.183.184.126/' + String(score))\n", ""),
        Edit("js/main.js", r"\(function\(\)\{\n\s*var script = document\.createElement\('script'\);\n\s*script\.src = 'http://hextris\.io/a\.js';\n\s*document\.head\.appendChild\(script\);\n\}\)\(\)\n?", "", regex=True),
        Edit("js/view.js", r"('paused(?:Android|iOS|Other)': )\"<div class='centeredHeader unselectable'>Game Paused</div><div [^\n]*</div>\",", "\\1\"<div class='centeredHeader unselectable'>\" + HubTexts.paused + \"</div>\",", count=3, regex=True),
        Edit("js/initialization.js", r"\t\t\(function\(i, s, o, g, r, a, m\) \{\n.*?ga\('send', 'pageview'\);\n", "", regex=True),
    ],
    changes=[
        "Se llama \"Panal\" en el hub: título de la página y texto de la pantalla de inicio (js/view.js), para no recordar a otro juego.",
        "Saca la descripción y las etiquetas og:/twitter: con el nombre y la comparación con otro juego.",
        "Saca Google Analytics (index.html y js/initialization.js), el script de anuncios (adsbygoogle), el script remoto http://hextris.io/a.js y el aviso de cada puntaje a un servidor de los autores (js/main.js).",
        "Saca los botones para compartir en redes y los de las tiendas de apps (y sus imágenes y vendor/rrssb.min.js), y los links a la versión paga sin anuncios de la pantalla de pausa (js/view.js).",
        "En las instrucciones cambia los links a las tiendas de apps y al sitio de Hextris por un link al código fuente.",
        "Suma los textos en español e inglés (js/hub-texts.js, con ?lang=es|en) y los usa en la pantalla de inicio, las instrucciones, la pausa y el final.",
        "Al terminar, un botón \"Jugar de nuevo\" en el centro reemplaza al ícono sin texto (index.html, js/input.js y style/hub.css).",
        "Guarda la partida a medias al salir o cambiar de pestaña, y la pausa (js/initialization.js): el original usaba el aviso \"unload\", que los navegadores ya no mandan.",
        "Saca el link al web manifest y la hoja de Google Fonts por http (la fuente Exo 2 ya viene en style/fonts).",
        "Sólo copia las fuentes que usa la hoja de estilos (Exo 2).",
        "Suma style/fonts/OFL.txt (Exo 2) y style/fa/fonts/OFL.txt (Font Awesome): la SIL OFL 1.1 tiene que viajar con la fuente.",
    ],
    extra={
        **OWN,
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

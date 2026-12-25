from common import Edit, Game, ofl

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

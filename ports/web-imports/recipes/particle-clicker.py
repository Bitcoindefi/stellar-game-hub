from common import Edit, Game, Vendor, ofl

GAME = Game(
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

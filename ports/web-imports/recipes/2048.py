from common import APACHE_2, Edit, Game

GAME = Game(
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

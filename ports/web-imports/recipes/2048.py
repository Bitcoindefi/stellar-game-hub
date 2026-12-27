from pathlib import Path

from common import APACHE_2, Edit, Game

ROOT = Path(__file__).resolve().parents[3]

# Los archivos propios del hub: se escriben enteros en el build, con la misma
# ruta. body.html reemplaza el <body> del original y va como un Edit, para que
# el cambio quede en hub-changes.patch.
EXTRA = ROOT / "ports" / "web-imports" / "extra" / "2048"
BODY = (EXTRA / "body.html").read_text(encoding="utf-8")
OWN = {
    f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8")
    for f in sorted(EXTRA.rglob("*"))
    if f.is_file() and f.name != "body.html"
}

# El motor del Desafío diario es el mismo archivo que usa el hub para volver a
# jugar la partida: se copia de src/, nunca se edita en el build.
ENGINE = (ROOT / "src" / "lib" / "replay" / "engine-2048.js").read_text(encoding="utf-8")

GAME = Game(
    id="2048",
    src="2048",
    repo="https://github.com/gabrielecirulli/2048",
    commit="478b6ec346e3787f589e4af751378d06ded4cbbc",
    code_license="MIT",
    assets_license="MIT (Clear Sans de Intel: Apache-2.0)",
    holder="Gabriele Cirulli",
    include=[
        "index.html",
        "favicon.ico",
        "js/game_manager.js",
        "js/grid.js",
        "js/local_storage_manager.js",
        "js/tile.js",
        "style/fonts",
        "meta",
    ],
    licenses=["LICENSE.txt"],
    edits=[
        Edit("index.html", r"<body>.*</body>\n", BODY, regex=True),
        Edit("index.html", '<link href="style/main.css" rel="stylesheet" type="text/css">', '<link href="style/game.css" rel="stylesheet" type="text/css">'),
        Edit(
            "index.html",
            'content="width=device-width, target-densitydpi=160dpi, initial-scale=1.0, maximum-scale=1, user-scalable=no, minimal-ui"',
            'content="width=device-width, initial-scale=1"',
        ),
    ],
    extra={"js/engine-2048.js": ENGINE, **OWN, "style/fonts/LICENSE-Apache-2.0.txt": APACHE_2},
    changes=[
        "El modo clásico usa sin cambios el código original de reglas, grilla y guardado (js/game_manager.js, js/grid.js, js/tile.js y js/local_storage_manager.js), con las mismas claves de récord y partida guardada.",
        "La pantalla es nueva (index.html, style/game.css, js/board.js, js/input.js y js/ui.js): reemplaza a html_actuator.js, keyboard_input_manager.js, application.js y main.css, y a los polyfills para navegadores viejos. Entra entera sin desplazar la página, en español e inglés (?lang=es|en).",
        "Suma el Desafío diario y la repetición de partidas (js/daily.js, js/replay.js, js/run.js y js/tape.js). Usan js/engine-2048.js, copia exacta de src/lib/replay/engine-2048.js del hub.",
        "Suma el SDK del hub (/sdk/hub-sdk.js): recibe el nombre y la dirección pública del jugador, el tablero del día y la partida para repetir, y manda puntaje, récord, logros y la partida del día terminada. La dirección sólo se usa para saber si la persona entró con su cuenta.",
        "Suma sonidos hechos con Web Audio (js/sound.js), sin archivos. No suena nada antes del primer toque o tecla y se pueden apagar.",
        "Saca el aviso \"This site is the official version of 2048\" (esta copia no es la oficial) y el link a la App Store. El crédito a Gabriele Cirulli y su licencia quedan a la vista, arriba.",
        "Suma style/fonts/LICENSE-Apache-2.0.txt, la licencia de la fuente Clear Sans.",
    ],
    notes=[
        "La fuente Clear Sans (style/fonts) es de Intel, con licencia Apache-2.0 (texto en style/fonts/LICENSE-Apache-2.0.txt).",
        "Los archivos propios del hub salen de ports/web-imports/extra/2048/ en su repositorio y son MIT, como el resto del hub.",
        "2048 está basado en 1024 de Veewo Studio y es parecido a Threes, de Asher Vollmer: lo dice el original.",
    ],
)

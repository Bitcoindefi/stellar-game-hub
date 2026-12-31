from pathlib import Path

from common import Game

# Los archivos propios del hub: se escriben enteros en el build, con la misma ruta.
EXTRA = Path(__file__).resolve().parents[1] / "extra" / "cuatro-en-linea"
OWN = {f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8") for f in sorted(EXTRA.rglob("*")) if f.is_file()}

GAME = Game(
    id="cuatro-en-linea",
    src="c4",
    repo="https://github.com/kenrick95/c4",
    commit="a572b2af70bd8e0ef4568a6fc688dde2a2d8d131",
    code_license="MIT",
    assets_license="MIT",
    holder="Kenrick",
    include=["browser/public/logo.svg"],
    licenses=["LICENSE"],
    license_src="c4",
    license_commit="a572b2af70bd8e0ef4568a6fc688dde2a2d8d131",
    # index.html es propio y ya trae el shim.
    shim=[],
    extra=OWN,
    changes=[
        "Se llama \"Cuatro en línea\" (el título original usa una marca registrada).",
        "La pantalla es nueva (index.html, style.css y game.js) y reemplaza a la del original, que en un teléfono se salía del ancho, estaba sólo en inglés y pedía completar un formulario antes de jugar. Se abre jugando, entra entera sin desplazar la página y está en español e inglés (?lang=es|en).",
        "La máquina (machine.js) usa la misma cuenta que core/src/player/player-ai.ts del original para ponerle nota a un tablero. El nivel normal mira la misma cantidad de jugadas; fácil y difícil son del hub.",
        "Suma tres niveles, racha por nivel, deshacer en fácil, la partida guardada, un dibujo distinto en cada color y sonidos hechos con Web Audio, sin archivos.",
        "Saca el modo online, que se conecta al servidor del autor, y el modo de dos máquinas.",
    ],
    notes=[
        "Los archivos propios del hub salen de ports/web-imports/extra/cuatro-en-linea/ en su repositorio y son MIT, como el resto del hub.",
        "Del original quedan logo.svg y la forma de evaluar el tablero, los dos en el commit de arriba.",
    ],
)

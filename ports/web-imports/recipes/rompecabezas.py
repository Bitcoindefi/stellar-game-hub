from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from common import HUB_SRC, Edit, Game, insert_shim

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


# Lo propio del hub: el índice, los textos en español e inglés y la pantalla de
# cada rompecabezas. Se copia entero en el build, con la misma ruta.
EXTRA = Path(__file__).resolve().parents[1] / "extra" / "rompecabezas"
OWN = {f.relative_to(EXTRA).as_posix(): f.read_text(encoding="utf-8") for f in sorted(EXTRA.rglob("*")) if f.is_file() and f.suffix != ".webp"}


def puzzle_edits() -> list[Edit]:
    out: list[Edit] = []
    for n in PUZZLES:
        f = f"js/{n}.html"
        out.append(Edit(f, '<a href="../">Back to main puzzles page</a>', '<a href="../index.html">Back to the puzzle list</a>'))
        # La página original sigue entera. hub/play.js corre antes que el
        # rompecabezas (que carga con defer) y le arma la pantalla.
        out.append(
            Edit(
                f,
                f'<script defer type="text/javascript" src="{n}.js"></script>\n',
                '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
                f'<script defer type="text/javascript" src="{n}.js"></script>\n'
                '<link rel="stylesheet" href="../hub/base.css">\n<link rel="stylesheet" href="../hub/play.css">\n',
            )
        )
        out.append(Edit(f, "\n</body>\n", '\n<script charset="utf-8" src="../hub/texts.js"></script>\n<script charset="utf-8" src="../hub/play.js"></script>\n</body>\n'))
    return out


# El manual (doc/<nombre>.html) se arma con Halibut desde puzzles.but en el
# commit exacto, como hace el proyecto. Halibut no tiene que estar instalado:
# alcanza con el binario del paquete de Debian/Ubuntu extraído con dpkg-deb.
HALIBUT = os.environ.get("HALIBUT") or (
    "/root/hub-tools/halibut/root/usr/bin/halibut" if Path("/root/hub-tools/halibut/root/usr/bin/halibut").exists() else "halibut"
)


# Para leer el manual en el celular: sin esto la letra sale diminuta.
DOC_HEAD = (
    '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
    "<style>body{max-width:46rem;margin:0 auto;padding:8px 16px 32px;background:#f4f1ea;color:#1f2937;"
    "font:16px/1.5 system-ui,sans-serif;overflow-wrap:break-word}pre{overflow-x:auto}</style>\n"
)


def finish(out: Path):
    """Lo que va después de copiar y editar: los dibujos de los tableros y el manual."""
    for image in sorted(EXTRA.rglob("*.webp")):
        target = out / image.relative_to(EXTRA)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(image, target)
        os.chmod(target, 0o644)
    puzzles_docs(out)
    for page in sorted((out / "doc").glob("*.html")):
        text = page.read_text(encoding="utf-8")
        if text.count("</head>") != 1:
            raise SystemExit(f"doc/{page.name}: no encontré el </head>")
        page.write_text(text.replace("</head>", DOC_HEAD + "</head>"), encoding="utf-8")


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


GAME = Game(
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
    extra=OWN if PUZZLES else {},
    post=finish,
    changes=[
        "Suma index.html y hub/, propios del hub (MIT): el índice con el dibujo de cada tablero, los nombres y las reglas en español e inglés, y la pantalla de cada rompecabezas.",
        "Cada página carga hub/play.js, que le arma la pantalla: el tablero ocupa el lugar que hay, los botones quedan abajo, se puede jugar con el dedo (arrastrar, y el toque largo como clic derecho), los que se escriben traen sus números, y la partida se guarda sola. El rompecabezas (js/<nombre>.js y .wasm) es el original, sin tocar.",
        "Suma doc/, el manual del proyecto armado con Halibut desde puzzles.but en el commit de arriba (MIT, como el resto). \"Full instructions\" lo abre adentro del juego; cada capítulo tiene un link de vuelta a su rompecabezas, el ancho del celular y carga /sdk/hosted-shim.js, así sus links a otros sitios se abren en otra pestaña.",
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

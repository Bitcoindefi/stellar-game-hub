from __future__ import annotations

import os
import re
import subprocess
import tempfile
from pathlib import Path

from common import HUB_SRC, SHIM, Edit, Game, insert_shim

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

"""
Lo que comparten las recetas de recipes/<id>.py y import.py: los tipos (Game,
Edit, Vendor), las licencias propias del hub y el shim.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

HUB_SRC = Path("/root/hub-src")
SHIM = '<script src="/sdk/hosted-shim.js"></script>'
LICENSES = Path(__file__).resolve().parent / "licenses"
OFL_BODY = (LICENSES / "OFL-1.1.txt").read_text(encoding="utf-8")
APACHE_2 = (LICENSES / "Apache-2.0.txt").read_text(encoding="utf-8")


def ofl(copyright_line: str) -> str:
    """El texto de la SIL OFL 1.1 con la línea de copyright de la fuente."""
    return f"{copyright_line}\n\n{OFL_BODY}"


@dataclass
class Edit:
    """Un reemplazo en un archivo. `count`: cuántas veces tiene que aparecer."""

    file: str
    old: str
    new: str
    count: int = 1
    regex: bool = False


@dataclass
class Vendor:
    """Una librería que el original pedía a un CDN y que el hub copia al build.

    `sha256`: hash del archivo (hex). `sri`: el atributo integrity que traía
    el original (sha384-...), si lo traía. Con uno u otro alcanza; si están
    los dos, se verifican los dos.
    """

    url: str
    dest: str
    sha256: str = ""
    sri: str = ""


@dataclass
class Game:
    id: str
    src: str
    repo: str
    commit: str
    code_license: str
    assets_license: str
    holder: str
    include: list[str]
    licenses: list[str]
    shim: list[str] = field(default_factory=lambda: ["index.html"])
    exclude: list[str] = field(default_factory=list)
    edits: list[Edit] = field(default_factory=list)
    changes: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    # Archivos de licencia que salen de otro clon (por ejemplo, la rama gh-pages no trae LICENSE).
    license_src: str | None = None
    license_commit: str | None = None
    # Archivos propios del hub que se escriben en el build (ruta -> contenido).
    extra: dict[str, str] = field(default_factory=dict)
    # Librerías de CDN copiadas al build.
    vendor: list[Vendor] = field(default_factory=list)
    # Un paso más después de copiar y editar (recibe la carpeta del build).
    post: Callable[[Path], None] | None = None


GA_RE = r"[ \t]*<!-- Google tag \(gtag\.js\) -->\n"


def gtag_block(gid: str) -> Edit:
    return Edit(
        "index.html",
        rf"[ \t]*<script async src=\"https://www\.googletagmanager\.com/gtag/js\?id={gid}\"></script>\n"
        r"[ \t]*<script>\n(?:[^\n]*\n){1,6}?[ \t]*</script>\n",
        "",
        regex=True,
    )


def insert_shim(root: Path, rel: str):
    path = root / rel
    text = path.read_text(encoding="utf-8")
    m = list(re.finditer(r"<head(?:\s[^>]*)?>", text))
    if len(m) != 1:
        raise SystemExit(f"{rel}: esperaba un <head>, hay {len(m)}")
    at = m[0].end()
    path.write_text(text[:at] + "\n" + SHIM + text[at:], encoding="utf-8")

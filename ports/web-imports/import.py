#!/usr/bin/env python3
"""
Copia a public/games/<id>/ los juegos open source que ya son web y que el hub
sirve tal cual, con los cambios mínimos que pide el hub. Es lo que permite
rehacer cada build alojado desde su original.

    python3 -I ports/web-imports/import.py <id> [<id> ...]   # o "all"

Cada original se clona antes, a mano, en /root/hub-src/<carpeta> (nunca
adentro de este repo), en el commit exacto que dice su receta. El script
verifica ese commit, copia sólo los archivos que se sirven y los de licencia,
aplica los cambios (cada uno tiene que coincidir una sola vez, o corta) y deja
junto al build:

  - UPSTREAM.txt: repositorio, commit, licencias y la lista de cambios;
  - hub-changes.patch: el diff exacto contra el original (sólo si hay cambios).

La receta de cada juego está en recipes/<id>.py, que define GAME. Para sumar
uno alcanza con crear su archivo: no hay lista que tocar. Lo que comparten las
recetas está en common.py.

Cambios que se repiten en todos:
  - /sdk/hosted-shim.js primero en el <head>: con origen opaco (sin origen de
    juegos separado) pone el storage en memoria y arregla pedidos y workers,
    para que el juego no se corte; en todos los casos separa el storage de
    cada juego y lleva los links externos a una pestaña nueva del hub;
  - sin analytics, sin anuncios y sin botones de tiendas ni de redes;
  - nada se carga de otros sitios: las librerías que el original pedía a un
    CDN se copian al build (`vendor`), verificadas con su sha256 o con el SRI
    que ya traía el original;
  - cada licencia sin extensión (o en Markdown) se copia también como .txt,
    para que el navegador la muestre en vez de bajarla.

Las librerías de `vendor` se bajan una sola vez a /root/hub-src/_vendor y se
verifican antes de copiarlas. Los textos de licencia propios del hub (OFL y
Apache) están en ports/web-imports/licenses/.
"""
from __future__ import annotations

import base64
import difflib
import hashlib
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Con -I, Python no mira la carpeta del script: se la suma acá para encontrar
# common.py. Sin bytecode, para no dejar __pycache__ en el repo.
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from common import HUB_SRC, Edit, Game, Vendor, insert_shim  # noqa: E402

REPO = HERE.parents[1]
DEST = REPO / "public" / "games"
RECIPES = HERE / "recipes"
VENDOR_CACHE = HUB_SRC / "_vendor"


def recipe_ids() -> list[str]:
    return sorted(p.stem for p in RECIPES.glob("*.py"))


def load(game_id: str) -> Game:
    """La receta de recipes/<id>.py. Sólo se carga la que se pide."""
    if game_id not in recipe_ids():
        raise SystemExit(f"no conozco {game_id}: {', '.join(recipe_ids())}")
    spec = importlib.util.spec_from_file_location(f"recipe_{game_id}", RECIPES / f"{game_id}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    if module.GAME.id != game_id:
        raise SystemExit(f"recipes/{game_id}.py define {module.GAME.id}")
    return module.GAME


def git_head(path: Path) -> str:
    return subprocess.check_output(["git", "-C", str(path), "rev-parse", "HEAD"], text=True).strip()


def copy_tree(src_root: Path, rel: str, out: Path, exclude: list[str]):
    src = src_root / rel
    if not src.exists():
        raise SystemExit(f"falta {src}")
    items = [src] if src.is_file() else sorted(p for p in src.rglob("*") if p.is_file())
    for p in items:
        r = p.relative_to(src_root).as_posix()
        if any(r == e or r.startswith(e.rstrip("/") + "/") for e in exclude):
            continue
        if "/.git/" in f"/{r}":
            continue
        target = out / r
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, target)
        # Nada del build es ejecutable, aunque el original lo tenga así.
        os.chmod(target, 0o644)


def fetch_vendor(v: Vendor) -> bytes:
    """La librería, de la cache o bajada, siempre verificada."""
    if not v.sha256 and not v.sri:
        raise SystemExit(f"{v.url}: falta sha256 o sri")
    key = v.sha256 or hashlib.sha256(v.url.encode()).hexdigest()
    cached = VENDOR_CACHE / key
    if cached.exists():
        data = cached.read_bytes()
    else:
        with urllib.request.urlopen(v.url, timeout=60) as res:
            data = res.read()
    if v.sha256 and hashlib.sha256(data).hexdigest() != v.sha256:
        raise SystemExit(f"{v.url}: el sha256 no coincide")
    if v.sri:
        algo, _, want = v.sri.partition("-")
        got = base64.b64encode(hashlib.new(algo, data).digest()).decode()
        if got != want:
            raise SystemExit(f"{v.url}: el SRI no coincide")
    if not cached.exists():
        VENDOR_CACHE.mkdir(parents=True, exist_ok=True)
        cached.write_bytes(data)
    return data


def txt_copies(root: Path, rels: list[str]) -> list[str]:
    """Copia como .txt cada licencia sin extensión o en Markdown. Devuelve las copias."""
    made: list[str] = []
    for rel in rels:
        base = root / rel
        files = [base] if base.is_file() else sorted(p for p in base.rglob("*") if p.is_file())
        for p in files:
            if p.suffix not in ("", ".md"):
                continue
            target = p.with_suffix(".txt")
            if target.exists():
                raise SystemExit(f"{target} ya existe")
            shutil.copyfile(p, target)
            os.chmod(target, 0o644)
            made.append(target.relative_to(root).as_posix())
    return made


def apply_edit(root: Path, e: Edit) -> int:
    path = root / e.file
    text = path.read_text(encoding="utf-8")
    if e.regex:
        found = len(re.findall(e.old, text, flags=re.S))
        new_text = re.sub(e.old, e.new, text, flags=re.S)
    else:
        found = text.count(e.old)
        new_text = text.replace(e.old, e.new)
    if e.count and found != e.count:
        raise SystemExit(f"{e.file}: esperaba {e.count} coincidencia(s), hay {found}: {e.old[:80]!r}")
    if not e.count and found == 0:
        raise SystemExit(f"{e.file}: sin coincidencias: {e.old[:80]!r}")
    path.write_text(new_text, encoding="utf-8")
    return found


def unified_diff(a_root: Path, b_root: Path, files: list[str]) -> str:
    out = []
    for rel in sorted(set(files)):
        a = (a_root / rel).read_text(encoding="utf-8").splitlines(keepends=True)
        b = (b_root / rel).read_text(encoding="utf-8").splitlines(keepends=True)
        out.extend(difflib.unified_diff(a, b, f"a/{rel}", f"b/{rel}"))
    return "".join(out)


def upstream_txt(g: Game, files: list[str], txt: list[str]) -> str:
    lines = [
        f"{g.id}: build alojado por Stellar Game Hub",
        "",
        f"Proyecto original:  {g.repo}",
        f"Commit:             {g.commit}",
        f"Titular:            {g.holder}",
        f"Licencia (código):  {g.code_license}",
        f"Licencia (assets):  {g.assets_license}",
        f"Licencias copiadas: {', '.join(g.licenses)}",
    ]
    if txt:
        lines.append(f"Copias en .txt:     {', '.join(txt)} (el mismo texto, para verlo en el navegador)")
    lines += [
        "",
        "Cómo se rehace:",
        f"  git clone {g.repo} /root/hub-src/{g.src} && git -C /root/hub-src/{g.src} checkout {g.commit}",
        f"  python3 -I ports/web-imports/import.py {g.id}",
        "",
        "Cambios del hub:",
        "  - Carga /sdk/hosted-shim.js primero: storage en memoria si el iframe corre con origen opaco, un espacio de storage"
        " propio para cada juego, pedidos y workers, y los links a otros sitios se abren en una pestaña nueva del hub.",
        *[f"  - {c}" for c in g.changes],
    ]
    if g.vendor:
        lines += ["", "Librerías copiadas de su CDN (verificadas al importar):"]
        for v in g.vendor:
            check = f"sha256 {v.sha256}" if v.sha256 else v.sri
            lines.append(f"  - {v.dest} <- {v.url} ({check})")
    if files:
        lines += ["", "El diff exacto está en hub-changes.patch, junto a este archivo."]
    if g.notes:
        lines += ["", "Notas:", *[f"  - {n}" for n in g.notes]]
    return "\n".join(lines) + "\n"


def build(g: Game):
    src_root = HUB_SRC / g.src
    if (src_root / ".git").exists():
        head = git_head(src_root)
        if head != g.commit:
            raise SystemExit(f"{g.id}: {src_root} está en {head}, no en {g.commit}")
    lic_root = HUB_SRC / (g.license_src or g.src)
    if g.license_commit and git_head(lic_root) != g.license_commit:
        raise SystemExit(f"{g.id}: {lic_root} no está en {g.license_commit}")

    out = DEST / g.id
    tmp = Path(tempfile.mkdtemp(prefix="sgh-import-"))
    pristine = tmp / g.id
    shutil.rmtree(out, ignore_errors=True)
    for rel in g.include:
        copy_tree(src_root, rel, out, g.exclude)
        copy_tree(src_root, rel, pristine, g.exclude)
    for rel in g.licenses:
        copy_tree(lic_root, rel, out, [])
    txt = txt_copies(out, g.licenses)
    for v in g.vendor:
        target = out / v.dest
        if target.exists():
            raise SystemExit(f"{g.id}: {v.dest} ya existe en el original")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(fetch_vendor(v))
        os.chmod(target, 0o644)

    touched: list[str] = []
    for e in g.edits:
        apply_edit(out, e)
        touched.append(e.file)
    for rel in g.shim:
        insert_shim(out, rel)
        touched.append(rel)
    for rel, content in g.extra.items():
        if (out / rel).exists():
            raise SystemExit(f"{g.id}: {rel} ya existe en el original")
        (out / rel).parent.mkdir(parents=True, exist_ok=True)
        (out / rel).write_text(content, encoding="utf-8")
    if g.post:
        g.post(out)

    patch = unified_diff(pristine, out, touched)
    if patch:
        (out / "hub-changes.patch").write_text(patch, encoding="utf-8")
    (out / "UPSTREAM.txt").write_text(upstream_txt(g, touched, txt), encoding="utf-8")
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"ok {g.id}: {sum(1 for _ in out.rglob('*') if _.is_file())} archivos")


def main(argv: list[str]):
    ids = recipe_ids() if argv == ["all"] else argv
    if not ids:
        raise SystemExit(__doc__)
    # Primero se cargan todas: un id mal escrito corta antes de tocar un build.
    for game in [load(i) for i in ids]:
        build(game)


if __name__ == "__main__":
    main(sys.argv[1:])

"""
Los niveles del Neverball alojado, que la receta suma al build oficial.

El build de play.neverball.org trae en neverball.data las texturas, la música,
los sonidos y los fondos, pero ningún conjunto de niveles: el juego los baja
como paquetes de https://play.neverball.org/packages/. Acá se rehacen esos
paquetes desde el mismo commit, con el formato del original (mk/package*.mk),
para servirlos desde el hub:

  1. saca data/ y share/ del commit con `git archive`;
  2. compila mapc, el compilador de niveles, con gcc. En vez de libpng y
     libjpeg usa extra/neverball/image_size.c: mapc sólo quiere el ancho y el
     alto de las texturas;
  3. compila los .map de cada conjunto a .sol. El trabajo queda en
     /root/hub-src/_neverball-levels, así una segunda corrida no recompila;
  4. arma packages/<paquete>-<md5>.zip con fecha fija, la captura de cada uno
     y available-packages.txt;
  5. comprueba que cada archivo que nombra un nivel (materiales, fondos,
     música, capturas) esté en neverball.data o en su paquete.

A diferencia de los paquetes originales, no lleva los .map: son el código
fuente de los niveles y están en el commit enlazado.
"""
from __future__ import annotations

import hashlib
import io
import shutil
import struct
import subprocess
import zipfile
from pathlib import Path

from common import HUB_SRC

SRC = HUB_SRC / "neverball"
WORK = HUB_SRC / "_neverball-levels"
IMAGE_SIZE = Path(__file__).resolve().parent / "extra" / "neverball" / "image_size.c"

# Los conjuntos que trae el hub: los instala el lanzador antes de abrir el juego.
PACKAGES = ["course-putt", "set-easy", "set-hard", "set-medium"]
# Quedan afuera del mismo commit:
#   - set-mym, set-mym2, set-fwp y set-tones, por peso: 90 niveles, 25 MB ya
#     comprimidos. Con esta receta compilan bien: alcanza con sumarlos acá;
#   - set-misc: son niveles de prueba que el juego no muestra (ver "Skip Misc
#     set" en ball/set.c) y a varios les falta el autor.

MAPC_SRCS = [
    "mapclib", "mapc", "array", "base_config", "binary", "common", "dir", "fs_common",
    "fs_stdio", "miniz", "list", "log", "queue", "solid_base", "vec3",
]  # fmt: skip
CFLAGS = [
    "-O2", "-w", "-std=c99", "-DNDEBUG", "-D_GNU_SOURCE", "-DENABLE_NLS=0", "-Ishare",
    '-DCONFIG_USER=".neverball"', '-DCONFIG_DATA="./data"', '-DCONFIG_LOCALE="./locale"',
]  # fmt: skip

# El juego pide su lista de paquetes a esta dirección. Es una opción de
# compilación del original (PACKAGE_BASE_URL en emscripten/ball.mk): el hub la
# cambia en el binario por la ruta relativa, rellenada con ceros.
BASE_URL = b"https://play.neverball.org/packages/"
LOCAL_URL = b"packages/"

# Los bolos (data/obj/pin.obj) nombran un material que el original no tiene:
# mapc avisa y el motor los pinta lisos. Es así en el juego de siempre.
PLAIN_MTRL = "default"

ZIP_DATE = (2003, 5, 1, 0, 0, 0)  # la que usa mk/package.mk


def prepare(commit: str) -> Path:
    """data/ del commit y mapc compilado, en una carpeta propia de esa versión."""
    key = hashlib.sha256(b"\0".join([commit.encode(), IMAGE_SIZE.read_bytes(), " ".join(CFLAGS).encode()])).hexdigest()
    work = WORK / key[:16]
    if (work / "mapc").exists():
        return work
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    tar = subprocess.run(["git", "-C", str(SRC), "archive", commit, "data", "share"], check=True, stdout=subprocess.PIPE).stdout
    subprocess.run(["tar", "-x", "-C", str(work)], input=tar, check=True)
    srcs = [f"share/{name}.c" for name in MAPC_SRCS]
    subprocess.run(["gcc", *CFLAGS, "-o", "mapc.tmp", *srcs, str(IMAGE_SIZE), "-lm"], cwd=work, check=True)
    (work / "mapc.tmp").rename(work / "mapc")
    return work


def compile_level(work: Path, rel: str) -> bytes:
    """El .sol de un nivel (ruta dentro de data/), compilado si falta."""
    sol = work / "data" / rel
    done = sol.with_suffix(".ok")
    if not done.exists():
        source = sol.with_suffix(".map").relative_to(work).as_posix()
        run = subprocess.run(["./mapc", source, "data"], cwd=work, capture_output=True)
        if run.returncode or not sol.exists():
            raise SystemExit(f"mapc {source}: {run.stderr.decode(errors='replace')}")
        done.touch()
    return sol.read_bytes()


def sol_files(sol: bytes) -> tuple[set[str], set[str]]:
    """Los materiales de un .sol y los archivos que nombra su diccionario.

    El formato es el de sol_load_file() en share/solid_base.c: marca, versión,
    21 cantidades, textos, diccionario y materiales.
    """
    head = 4 * 23
    if sol[:4] != b"\xafSOL" or len(sol) < head:
        raise SystemExit("no es un .sol")
    texts, entries, materials = struct.unpack_from("<3i", sol, 8)
    text = sol[head : head + texts]
    at = head + texts
    info: dict[str, str] = {}
    for _ in range(entries):
        key, value = (text[i:].split(b"\0")[0].decode("utf-8", "replace") for i in struct.unpack_from("<2i", sol, at))
        info[key] = value
        at += 8
    names: set[str] = set()
    for _ in range(materials):
        flags = struct.unpack_from("<i", sol, at + 68)[0]
        names.add(sol[at + 72 : at + 136].split(b"\0")[0].decode())
        at += 136 + (8 if flags & (1 << 9) else 0)  # M_ALPHA_TEST suma dos campos
    return names, {info[k] for k in ("back", "grad", "song", "shot") if info.get(k)}


def check_files(package: str, sols: dict[str, bytes], have: set[str]):
    """Corta si un nivel nombra algo que no está en neverball.data ni en su paquete."""
    missing = set()
    for name, sol in sols.items():
        materials, files = sol_files(sol)
        for m in materials - {PLAIN_MTRL}:
            if not any(f"{folder}{m}{ext}" in have for folder in ("textures/", "") for ext in (".png", ".jpg")):
                missing.add(f"{name}: material {m}")
        missing |= {f"{name}: {f}" for f in files if f not in have}
    if missing:
        raise SystemExit(f"{package}: faltan archivos\n  " + "\n  ".join(sorted(missing)))


def deterministic_zip(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in sorted(files):
            entry = zipfile.ZipInfo(name, ZIP_DATE)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            z.writestr(entry, files[name])
    return buf.getvalue()


def describe(package: str, text: str) -> tuple[str, str, str, list[str]]:
    """Nombre, descripción, captura y niveles de un set-*.txt o holes-*.txt."""
    lines = text.replace("\r", "").splitlines()
    if package.startswith("course-"):
        # Captura, descripción y una línea por hoyo (ver mk/package-course.mk).
        return lines[1].split("\\")[0], lines[1], lines[0].strip(), list(dict.fromkeys(l.split()[0] for l in lines[2:] if l.strip()))
    if lines[0] != "version 2":
        raise SystemExit(f"{package}: formato de conjunto desconocido")
    fields = [l.split(" ", 1) for l in lines[1:] if " " in l]
    first = {k: v for k, v in reversed(fields)}
    return first["name"], first["desc"], first["shot"], [v for k, v in fields if k == "level"]


def add_packages(out: Path, commit: str):
    """Escribe packages/ en el build: un .zip y una captura por paquete, y la lista."""
    work = prepare(commit)
    data = work / "data"
    base = set(zipfile.ZipFile(out / "neverball.data").namelist())
    dest = out / "packages"
    dest.mkdir()
    listing = []
    for package in PACKAGES:
        kind, _, name = package.partition("-")
        listed = f"set-{name}.txt" if kind == "set" else f"holes-{name}.txt"
        text = (data / listed).read_text(encoding="utf-8")
        title, desc, shot, levels = describe(package, text)
        sols = {rel: compile_level(work, rel) for rel in levels}
        files = {listed: (data / listed).read_bytes(), shot: (data / shot).read_bytes(), **sols}
        for sol in sols.values():
            for f in sol_files(sol)[1]:
                if f.startswith("shot-") and (data / f).exists():
                    files[f] = (data / f).read_bytes()
        check_files(package, sols, base | set(files))
        packed = deterministic_zip(files)
        zip_name = f"{package}-{hashlib.md5(packed).hexdigest()}.zip"
        (dest / zip_name).write_bytes(packed)
        image = (data / shot).read_bytes()
        shot_name = f"{package}-{hashlib.md5(image).hexdigest()}{Path(shot).suffix}"
        (dest / shot_name).write_bytes(image)
        listing.append(
            f"package {package}\nfilename {zip_name}\nsize {len(packed)}\nfiles {listed} {' '.join(levels)}\n"
            f"name {title}\ndesc {desc.replace(chr(92), chr(92) + 'n')}\nshot {shot_name}\n"
        )
        print(f"  {package}: {len(levels)} niveles, {len(packed)} bytes")
    (dest / "available-packages.txt").write_text("".join(listing), encoding="utf-8")


def local_packages(out: Path):
    """Cambia en neverball.wasm la dirección de los paquetes por la del build."""
    wasm = out / "neverball.wasm"
    code = wasm.read_bytes()
    if code.count(BASE_URL) != 1:
        raise SystemExit(f"neverball.wasm: esperaba una vez {BASE_URL.decode()}, hay {code.count(BASE_URL)}")
    wasm.write_bytes(code.replace(BASE_URL, LOCAL_URL.ljust(len(BASE_URL), b"\0")))

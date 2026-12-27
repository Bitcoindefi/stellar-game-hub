"""Las tapas dibujadas del catálogo, una función por juego.

    python3 -I scripts/tapas/tapas.py            escribe public/covers/<id>.svg
    python3 -I scripts/tapas/tapas.py panal      sólo ésa

Van dibujadas las de los juegos cuya captura no sirve de tapa: pantallas
blancas, menús, páginas con texto. Cada una es una sola idea del juego, con sus
colores, en formas planas: sin degradados, sin sombras y sin palabras, así la
misma sirve en los dos idiomas. Todo lo importante entra en el cuadrado del
medio, porque de ahí sale también el ícono.

No usa nada instalado: escribe SVG a mano.
"""

import importlib.util
import math
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SALIDA = os.path.join(RAIZ, "public", "covers")
W, H = 1600, 900
CX, CY = W / 2, H / 2


# ------------------------------------------------------------- herramientas
def n(v):
    return f"{v:.1f}".rstrip("0").rstrip(".").replace("-0", "0") if abs(v) < 0.05 else f"{v:.1f}".rstrip("0").rstrip(".")


def attrs(kw):
    return "".join(f' {k.replace("_", "-")}="{n(v) if isinstance(v, (int, float)) else v}"' for k, v in kw.items() if v is not None)


def rect(x, y, w, h, fill, r=0, **kw):
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"' + (f' rx="{n(r)}"' if r else "") + f' fill="{fill}"{attrs(kw)}/>'


def circ(x, y, r, fill, **kw):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{fill}"{attrs(kw)}/>'


def poli(pts, fill, **kw):
    return f'<path d="M{" ".join(f"{n(x)} {n(y)}" for x, y in pts)}Z" fill="{fill}"{attrs(kw)}/>'


def linea(pts, color, w, cap="round", **kw):
    return f'<path d="M{" ".join(f"{n(x)} {n(y)}" for x, y in pts)}" fill="none" stroke="{color}" stroke-width="{n(w)}" stroke-linecap="{cap}" stroke-linejoin="round"{attrs(kw)}/>'


def camino(d, fill="none", **kw):
    return f'<path d="{d}" fill="{fill}"{attrs(kw)}/>'


def grupo(hijos, **kw):
    return f"<g{attrs(kw)}>{''.join(hijos)}</g>"


def polar(cx, cy, r, grados):
    a = math.radians(grados)
    return (cx + r * math.cos(a), cy + r * math.sin(a))


def regular(cx, cy, r, lados, giro=0):
    return [polar(cx, cy, r, giro + i * 360 / lados) for i in range(lados)]


_letras = None


def cifras(texto, xc, yc, alto, color, aire=26):
    """Texto en Sacabocado, como trazos: un <img> con SVG no puede usar la letra de la página."""
    global _letras
    if _letras is None:
        spec = importlib.util.spec_from_file_location("sacabocado", os.path.join(RAIZ, "scripts", "letra", "sacabocado.py"))
        modulo = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(modulo)
        _letras = modulo.letras()
    k = alto / 700
    total = sum(_letras[c][0] + 2 * aire for c in texto) * k
    x, d = xc - total / 2, []
    for c in texto:
        ancho, trazos = _letras[c]
        ox = x + aire * k
        for t in trazos:
            f = lambda p: f"{n(ox + p[0] * k)} {n(yc - alto / 2 + p[1] * k)}"
            d.append("M" + f(t.inicio) + "".join(("L" + f(p[1])) if p[0] == "L" else ("Q" + f(p[1]) + " " + f(p[2])) for p in t.partes) + "Z")
        x += (ancho + 2 * aire) * k
    return camino("".join(d), color)


def azar(semilla):
    s = semilla
    while True:
        s = (s * 16807) % 2147483647
        yield s / 2147483647


# -------------------------------------------------------------------- tapas
def t_2048():
    fichas = {1: ("#f4ead3", "#3b352c"), 2: ("#f0d89c", "#3b352c"), 4: ("#f4bb5c", "#3b352c"), 8: ("#f0933f", "#fff6e2"), 16: ("#e96a34", "#fff6e2"), 32: ("#c7331f", "#fff6e2"), 64: ("#f3a3a8", "#3b2226"), 1024: ("#f7d774", "#3b352c"), 2048: ("#ffc93c", "#241f12")}
    tono = {"2": 1, "4": 2, "8": 4, "16": 8, "32": 16, "64": 32, "128": 64, "1024": 1024, "2048": 2048}
    L, G = 372, 30
    s = [rect(0, 0, W, H, "#0d2426")]
    pared = {(-2, -1): "4", (-1, -1): "64", (0, -1): None, (1, -1): "2", (2, -1): "16", (-2, 0): None, (1, 0): "8", (2, 0): None, (-2, 1): "2", (-1, 1): "32", (0, 1): "4", (1, 1): None, (2, 1): "2"}
    for (i, j), t in pared.items():
        x, y = CX + i * (L + G) - L / 2, CY + j * (L + G) - L / 2
        if not t:
            s.append(rect(x, y, L, L, "#15383a", 34))
            continue
        fondo, tinta = fichas[tono[t]]
        s += [rect(x, y, L, L, fondo, 34), cifras(t, x + L / 2, y + L / 2, 168 if len(t) < 2 else 150, tinta)]
    # La jugada: dos 1024 que se juntan. La de la izquierda todavía viene llegando.
    x0 = CX - (L + G) - L / 2
    s.append(rect(x0, CY - L / 2, L, L, "#15383a", 34))
    for k, op in ((0, "#3d4a2c"), (70, "#75702f"), (140, "#b99c36")):
        s.append(rect(x0 + 40 + k, CY - L / 2, L, L, op, 34))
    s.append(rect(CX - L / 2 - 14, CY - L / 2 - 14, L + 28, L + 28, "#ffc93c", 42))
    s.append(cifras("2048", CX, CY, 122, "#241f12", 14))
    return s


def t_panal():
    c = ["#e74c3c", "#f1c40f", "#3498db", "#2ecc71"]
    s = [rect(0, 0, W, H, "#ecf0f1"), poli(regular(CX, CY, 412, 6), "#d5dce0")]
    ap = math.cos(math.radians(30))
    grueso = 46

    def barra(lado, r, color):
        a0, a1 = lado * 60, lado * 60 + 60
        r0, r1 = r / ap, (r + grueso - 6) / ap
        s.append(poli([polar(CX, CY, r0, a0), polar(CX, CY, r1, a0), polar(CX, CY, r1, a1), polar(CX, CY, r0, a1)], color))

    pilas = {0: [2, 2, 0], 1: [1, 3, 3, 1], 2: [0, 2], 3: [3, 1, 1, 0, 2], 4: [2, 0, 0], 5: [1, 3, 0, 0]}
    for lado, colores in pilas.items():
        for i, k in enumerate(colores):
            barra(lado, 118 + i * grueso, c[k])
    for lado, r, k in ((0, 470, 1), (2, 560, 3), (3, 430, 0), (5, 600, 2), (0, 760, 0), (3, 700, 2), (1, 440, 2), (4, 480, 1)):
        barra(lado, r, c[k])
    s.append(poli(regular(CX, CY, 124, 6), "#2c3e50"))
    s.append(poli(regular(CX, CY, 58, 6), "#ecf0f1"))
    return s


def t_a_dark_room():
    fx, fy = 720, 650
    s = [rect(0, 0, W, H, "#0b0a09")]
    for r, color in ((640, "#120e0b"), (500, "#1d130c"), (360, "#33200f"), (232, "#553012")):
        s.append(circ(fx, fy, r, color))
    # El piso corta la luz.
    s.append(rect(0, 742, W, 158, "#070606"))
    s.append(f'<ellipse cx="{fx}" cy="752" rx="420" ry="54" fill="#2a190c"/>')
    # La extraña, a contraluz.
    s.append(camino("M1010 742C1002 640 1012 520 1058 462C1036 430 1040 372 1088 356C1140 342 1184 380 1178 432C1174 452 1168 462 1160 470C1222 520 1252 640 1254 742Z", "#070606"))
    s.append(camino("M1010 742C1002 640 1012 520 1058 462C1036 430 1040 372 1088 356C1052 388 1052 432 1078 466C1036 530 1026 640 1030 742Z", "#c2561d"))
    s.append(linea([(1040, 650), (930, 676)], "#070606", 34))
    # Leños y fuego.
    s += [linea([(590, 748), (840, 700)], "#2b1a10", 44), linea([(850, 748), (604, 700)], "#4a2c18", 44), circ(590, 748, 15, "#7a4a26"), circ(850, 748, 15, "#7a4a26")]
    s.append(camino("M720 392C748 470 838 520 838 618C838 690 784 722 720 722C656 722 602 690 602 618C602 560 640 536 652 476C676 500 688 520 690 548C716 510 726 452 720 392Z", "#dd4f1a"))
    s.append(camino("M724 498C744 548 796 582 796 640C796 692 764 716 720 716C676 716 646 692 646 644C646 606 668 588 676 556C694 574 702 588 704 606C720 578 728 540 724 498Z", "#f7a12b"))
    s.append(camino("M722 596C734 622 758 640 758 670C758 700 742 714 720 714C698 714 684 700 684 674C684 650 700 640 706 622C714 632 720 616 722 596Z", "#ffeeb0"))
    for x, y, r in ((632, 350, 7), (816, 404, 6), (770, 300, 5), (676, 238, 6), (858, 262, 4), (734, 170, 4)):
        s.append(circ(x, y, r, "#f7a12b"))
    return s


def t_evolve():
    s = [rect(0, 0, W, H, "#0d1b1e")]
    for x, y, r in ((170, 190, 74), (300, 720, 118), (1400, 210, 128), (1490, 690, 70), (1250, 830, 60), (90, 470, 40), (1330, 500, 34), (430, 90, 44)):
        s += [circ(x, y, r, "#15323a"), circ(x + r * 0.2, y + r * 0.1, r * 0.34, "#22505a")]
    for i in range(20):  # cilias
        a = i * 18 + 6
        p0, p1, p2 = polar(CX, CY, 372, a), polar(CX, CY, 412, a + 5), polar(CX, CY, 452, a - 1)
        s.append(linea([p0, p1, p2], "#2fae72", 15))
    s += [circ(CX, CY, 384, "#2fae72"), circ(CX, CY, 352, "#175740")]
    for x, y, g in ((575, 320, 24), (1035, 300, -35), (1070, 585, 40), (560, 610, -30), (800, 760, 4)):
        s.append(rect(-54, -20, 108, 40, "#7fd6a0", 20, transform=f"translate({x} {y}) rotate({g})"))
        s.append(linea([(-30, 0), (-12, -9), (6, 9), (28, -3)], "#175740", 7, transform=f"translate({x} {y}) rotate({g})"))
    # El núcleo ya es un mundo, y el mundo ya tiene ciudad.
    s += [circ(CX, CY, 232, "#f2efcf"), camino("M568 450A232 232 0 0 0 1032 450Z", "#e2a13a"), camino("M568 450A232 232 0 0 0 1032 450Z", "#0d1b1e", transform="translate(0 46)", clip_path="url(#n)")]
    torres = ((622, 86, 40), (668, 150, 46), (720, 112, 36), (836, 176, 42), (884, 120, 46), (936, 78, 44))
    for x, h, w in torres:
        s.append(rect(x, 496 - h, w, h + 6, "#0d1b1e"))
        for k in range(int(h // 34)):
            s.append(rect(x + 9, 510 - h + k * 32, w - 18, 9, "#f2c94c"))
    s += [linea([(796, 180), (796, 470)], "#e2a13a", 26, "butt"), camino("M796 150C826 190 830 250 822 306L770 306C762 250 766 190 796 150Z", "#d8432f"), circ(796, 232, 14, "#f2efcf"), poli([(770, 270), (742, 322), (774, 306)], "#0d1b1e"), poli([(822, 270), (850, 322), (818, 306)], "#0d1b1e")]
    return ['<clipPath id="n"><circle cx="800" cy="450" r="232"/></clipPath>'] + s


def t_particle_clicker():
    s = [rect(0, 0, W, H, "#0b1d3a")]
    anillos = [(430, "#16305c"), (392, "#e0392b"), (352, "#f6e7c8"), (322, "#e0392b"), (284, "#f6e7c8"), (256, "#e0392b"), (220, "#0b1d3a"), (206, "#a9b6ee"), (174, "#0b1d3a"), (160, "#d6ee5a"), (92, "#0b1d3a")]
    for r, color in anillos:
        s.append(poli(regular(CX, CY, r, 12, 15), color))
    # Las trazas: cada partícula se curva según su carga y su velocidad.
    for a, curva, largo, color, w in ((8, 0.10, 640, "#ffd84a", 13), (64, -0.16, 470, "#ffffff", 9), (118, 0.24, 560, "#ffd84a", 9), (171, -0.07, 760, "#ffffff", 13), (222, 0.18, 520, "#ffd84a", 9), (251, -0.30, 420, "#ffffff", 9), (300, 0.13, 520, "#ffd84a", 13), (338, -0.21, 600, "#ffffff", 9)):
        x, y, ang, pts = CX, CY, a, [(CX, CY)]
        paso = 26
        for _ in range(int(largo / paso)):
            ang += curva * paso
            x, y = polar(x, y, paso, ang)
            pts.append((x, y))
        s += [linea(pts, color, w), circ(*pts[-1], w * 1.7, color)]
    s.append(circ(CX, CY, 34, "#ffffff"))
    return s


def t_cuatro_en_linea():
    papel, hueco, rojo, azul = "#e9e4d6", "#26262b", "#ee4035", "#1f5af0"
    D, r = 206, 84
    s = [rect(0, 0, W, H, "#f7c93d"), rect(0, 150, W, 900, papel)]
    tablero = {(-1, 3): "a", (0, 3): "r", (1, 3): "a", (2, 3): "a", (3, 3): "r", (-2, 3): "a", (-3, 3): "r", (0, 2): "a", (1, 2): "r", (2, 2): "r", (3, 2): "a", (-1, 2): "a", (2, 1): "a", (3, 1): "r", (1, 1): "a", (-3, 2): "a"}
    # Cuatro rojas en diagonal, de abajo a la izquierda hacia arriba.
    gana = [(-2, 3), (-1, 2), (0, 1), (1, 0)]
    for j in range(4):
        for i in range(-4, 5):
            x, y = CX + 60 + i * D, 262 + j * D
            t = "r" if (i, j) in gana else tablero.get((i, j))
            if (i, j) == (1, 0):
                t = None
            s.append(circ(x, y, r, {"r": rojo, "a": azul, None: hueco}[t]))
            if t:
                s.append(circ(x, y, r - 22, "none", stroke={"r": "#c22a20", "a": "#143fb0"}[t], stroke_width=9))
    x, y = CX + 60 + D, 262
    s += [rect(x - r, -20, 2 * r, 190, "#f0a92c"), circ(x, y - 78, r, rojo), circ(x, y - 78, r - 22, "none", stroke="#c22a20", stroke_width=9)]
    s.append(linea([(CX + 60 + i * D, 262 + j * D) for i, j in gana[:3]], "#ffffff", 14))
    return s


def t_rompecabezas():
    tinta, papel, azul, rojo, verde, amar = "#22252b", "#f8f4e9", "#2f6fde", "#e0483e", "#36975a", "#f2c037"
    L, G = 292, 22
    s = [rect(0, 0, W, H, "#cfc7b4")]
    x0, y0 = CX - 2.5 * L - 2 * G, CY - 1.5 * L - G

    def celda(i, j, hijos):
        s.append(grupo([rect(0, 0, L, L, papel, 14)] + hijos, transform=f"translate({n(x0 + i * (L + G))} {n(y0 + j * (L + G))})"))

    def malla(k, m=26, color="#c9c2b0", w=4):
        p = (L - 2 * m) / k
        return [linea([(m + a * p, m), (m + a * p, L - m)], color, w) for a in range(k + 1)] + [linea([(m, m + a * p), (L - m, m + a * p)], color, w) for a in range(k + 1)]

    # Buscaminas
    p = 80
    minas = [rect(26 + a * p, 26 + b * p, p - 6, p - 6, "#d9d2c0", 6) for a, b in ((0, 0), (1, 0), (2, 1), (0, 2))]
    minas += [cifras("1", 26 + 2.46 * p, 26 + 0.46 * p, 44, azul), cifras("2", 26 + 0.46 * p, 26 + 1.46 * p, 44, verde), cifras("3", 26 + 1.46 * p, 26 + 2.46 * p, 44, rojo), cifras("1", 26 + 2.46 * p, 26 + 2.46 * p, 44, azul)]
    minas += [linea([polar(26 + 1.46 * p, 26 + 1.46 * p, 33, a), polar(26 + 1.46 * p, 26 + 1.46 * p, 33, a + 180)], tinta, 7) for a in (0, 45, 90, 135)] + [circ(26 + 1.46 * p, 26 + 1.46 * p, 23, tinta), circ(26 + 1.38 * p, 26 + 1.38 * p, 6, papel)]
    # Puentes
    puentes = [linea(q, tinta, 8) for q in (((60, 60), (232, 60)), ((60, 60), (60, 232)), ((222, 60), (222, 232)), ((242, 60), (242, 232)), ((60, 232), (146, 232)), ((60, 146), (146, 146)))]
    puentes += [grupo([circ(x, y, 34, amar if k in "34" else papel, stroke=tinta, stroke_width=8), cifras(k, x, y, 34, tinta)]) for x, y, k in ((60, 60, "2"), (232, 60, "3"), (60, 232, "3"), (232, 232, "2"), (146, 146, "1"), (146, 232, "1"))]
    # Red
    red = [rect(20, 20, 252, 252, "#dfd8c6", 8)] + [linea(q, "#17b3c9", 20, "butt") for q in (((146, 146), (146, 60), (60, 60)), ((146, 146), (232, 146), (232, 232)), ((146, 146), (146, 232), (60, 232)), ((60, 146), (146, 146)), ((232, 100), (232, 60)))]
    red += [rect(x - 24, y - 24, 48, 48, c, 5) for x, y, c in ((146, 146, tinta), (60, 60, azul), (232, 232, azul), (60, 232, azul), (60, 146, azul), (232, 60, azul))]
    # Nonograma: un corazón
    pix = ["0110110", "1111111", "1111111", "1111111", "0111110", "0011100", "0001000"]
    nono = [rect(34 + a * 32, 34 + b * 32, 30, 30, tinta if v == "1" else "#e5dece") for b, f in enumerate(pix) for a, v in enumerate(f)]
    # Lazo
    lazo = [circ(46 + a * 50, 46 + b * 50, 7, "#a9a18d") for a in range(5) for b in range(5)] + [camino("M46 46H146V96H196V46H246V196H196V246H96V196H46V146H96V96H46Z", "none", stroke=tinta, stroke_width=13, stroke_linejoin="round")]
    # Mapa de cuatro colores
    mapa = [camino("M20 20H150L120 110L20 140Z", verde), camino("M150 20H272V120L190 150L120 110Z", amar), camino("M20 140L120 110L190 150L160 272H20Z", rojo), camino("M272 120V272H160L190 150Z", azul)]
    mapa += [linea(q, papel, 9) for q in (((150, 20), (120, 110), (20, 140)), ((120, 110), (190, 150), (272, 120)), ((190, 150), (160, 272)))]
    # Carpas
    carpas = malla(3, 26) + [poli([(x, y - 30), (x + 34, y + 28), (x - 34, y + 28)], c) for x, y, c in ((66, 66, amar), (226, 146, amar), (66, 226, amar))] + [grupo([rect(x - 7, y + 4, 14, 28, "#7a4a26"), circ(x, y - 8, 27, verde)]) for x, y in ((146, 66), (226, 226), (146, 226))]
    # Galaxias
    gal = [rect(26, 26, 160, 80, "#bcd3f7"), rect(26, 106, 80, 160, "#f7d9b3"), rect(106, 106, 160, 160, "#c9e6cf"), rect(186, 26, 80, 80, "#f3c3bf")] + malla(3) + [circ(x, y, 15, papel, stroke=tinta, stroke_width=7) for x, y in ((106, 66), (66, 186), (186, 186), (226, 66))]
    # Luces
    luz = [rect(26 + a * 48, 26 + b * 48, 45, 45, "#ffe680" if a == 1 or b == 3 else "#ece6d6") for a in range(5) for b in range(5)]
    luz += [rect(26 + a * 48, 26 + b * 48, 45, 45, tinta) for a, b in ((3, 1), (0, 0), (4, 4))] + [circ(26 + 1.47 * 48, 26 + 3.47 * 48, 19, "#ffffff", stroke=amar, stroke_width=7)]
    # Torres
    torres = [rect(30 + a * 80, 262 - h, 72, h, c, 6) for a, h, c in ((0, 90, azul), (1, 200, tinta), (2, 140, rojo))] + [cifras(k, 66 + a * 80, 262 - 36, 38, papel) for a, k in ((0, "1"), (1, "3"), (2, "2"))]
    # Quince
    quince = [grupo([rect(24 + a * 82, 24 + b * 82, 76, 76, amar if (a + b) % 2 else "#f7dc8a", 9), cifras(str(b * 3 + a + 1), 62 + a * 82, 62 + b * 82, 36, tinta)]) for b in range(3) for a in range(3) if (a, b) != (2, 2)]
    imanes = [rect(24, 24, 158, 74, rojo, 9), rect(24 + 79, 24, 79, 74, azul, 9), rect(194, 24, 74, 158, azul, 9), rect(194, 24, 74, 79, rojo, 9), rect(24, 110, 74, 158, "#d9d2c0", 9), rect(110, 194, 158, 74, azul, 9), rect(189, 194, 79, 74, rojo, 9), rect(110, 110, 72, 72, "#e5dece", 9)]
    imanes += [cifras(k, x, y, 40, papel) for k, x, y in (("+", 63, 61), ("-", 143, 61), ("+", 231, 63), ("-", 231, 142), ("-", 150, 231), ("+", 229, 231))]

    for (i, j), hijos in {(0, 0): torres, (1, 0): puentes, (2, 0): mapa, (3, 0): minas, (4, 0): gal, (0, 1): luz, (1, 1): nono, (2, 1): red, (3, 1): quince, (4, 1): lazo, (0, 2): gal, (1, 2): lazo, (2, 2): imanes, (3, 2): carpas, (4, 2): torres}.items():
        celda(i, j, hijos)
    return s


def t_neverball():
    s = [rect(0, 0, W, H, "#14133f")]
    r = azar(77)
    for _ in range(46):
        s.append(circ(next(r) * W, next(r) * H, 1.5 + next(r) * 3.5, "#6f6cc7"))
    s += [circ(1330, 170, 190, "#2a2875"), circ(1290, 140, 190, "#14133f")]
    # El piso, inclinado. Cámara simple: rotar en x y en z, y dividir por la distancia.
    ax, az, ay = math.radians(36), math.radians(-9), math.radians(-32)

    def cam(x, y, z):
        x, z = x * math.cos(ay) - z * math.sin(ay), x * math.sin(ay) + z * math.cos(ay)
        x, y = x * math.cos(az) - y * math.sin(az), x * math.sin(az) + y * math.cos(az)
        y, z = y * math.cos(ax) - z * math.sin(ax), y * math.sin(ax) + z * math.cos(ax)
        k = 1180 / (9.2 + z)
        return (CX + x * k, CY + 40 - y * k)

    hay = {(i, j) for i in range(-3, 4) for j in range(-2, 3)} - {(0, 1), (1, 1), (-3, 2), (-3, -2), (3, -2), (-2, 0)} | {(3, 3), (3, 4), (-4, 0)}
    orden = sorted(hay, key=lambda c: (-c[1] * math.cos(ay) - c[0] * math.sin(ay)))
    for i, j in orden:
        q = [(i - 0.5, j - 0.5), (i + 0.5, j - 0.5), (i + 0.5, j + 0.5), (i - 0.5, j + 0.5)]
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            s.append(poli([cam(q[a][0], 0, q[a][1]), cam(q[b][0], 0, q[b][1]), cam(q[b][0], -0.34, q[b][1]), cam(q[a][0], -0.34, q[a][1])], "#54528f" if a % 2 else "#403e78"))
    for i, j in orden:
        q = [(i - 0.5, j - 0.5), (i + 0.5, j - 0.5), (i + 0.5, j + 0.5), (i - 0.5, j + 0.5)]
        s.append(poli([cam(x, 0, z) for x, z in q], "#e8e6f4" if (i + j) % 2 else "#a9a6d6"))
    # La meta.
    base = [cam(3 + 0.4 * math.cos(math.radians(a)), 0, 4 + 0.4 * math.sin(math.radians(a))) for a in range(0, 360, 30)]
    alto = [cam(3 + 0.4 * math.cos(math.radians(a)), 1.5, 4 + 0.4 * math.sin(math.radians(a))) for a in range(0, 360, 30)]
    xs = sorted(base, key=lambda p: p[0])
    ys = sorted(alto, key=lambda p: p[0])
    s += [poli([xs[0], ys[0], ys[-1], xs[-1]], "#3ddc84"), poli(alto, "#a6f5c8"), poli(base, "#20a35c")]
    for i, j in ((2, 0), (1, -1), (-1, 1), (2, 2), (-3, 1)):
        x, y = cam(i, 0.42, j)
        s += [f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="30" ry="40" fill="#b86e08"/>', f'<ellipse cx="{n(x - 8)}" cy="{n(y)}" rx="30" ry="40" fill="#ffc21f"/>', f'<ellipse cx="{n(x - 8)}" cy="{n(y)}" rx="15" ry="23" fill="#e8960c"/>']
    # La bola.
    x, y = cam(-0.1, 0, -1.1)
    s.append(f'<ellipse cx="{n(x + 34)}" cy="{n(y + 4)}" rx="112" ry="40" fill="#6d6aa8"/>')
    y -= 92
    s += [circ(x, y, 116, "#f0532d"), camino(f"M{n(x - 112)} {n(y - 28)}C{n(x - 50)} {n(y + 34)} {n(x + 40)} {n(y + 40)} {n(x + 114)} {n(y - 20)}C{n(x + 118)} {n(y + 16)} {n(x + 112)} {n(y + 34)} {n(x + 104)} {n(y + 50)}C{n(x + 36)} {n(y + 88)} {n(x - 52)} {n(y + 82)} {n(x - 108)} {n(y + 38)}C{n(x - 118)} {n(y + 12)} {n(x - 117)} {n(y - 10)} {n(x - 112)} {n(y - 28)}Z", "#ffe2b8"), f'<ellipse cx="{n(x - 40)}" cy="{n(y - 58)}" rx="30" ry="19" fill="#ffffff" transform="rotate(-32 {n(x - 40)} {n(y - 58)})"/>']
    return s


def t_hex_a_hop():
    s = [rect(0, 0, W, H, "#3f4fae")]
    r = azar(31)
    for _ in range(38):
        x, y = next(r) * W, next(r) * H
        s.append(linea([(x, y), (x + 34, y - 9), (x + 68, y)], "#5566c8", 7))
    R, k = 128, 0.62
    gx, gy = R * 1.5 + 6, R * math.sqrt(3) * k + 4

    def hexa(i, j, cara, canto, sube=0, grosor=44):
        x, y = CX - 20 + i * gx, CY + 70 + (j + (i % 2) / 2) * gy - sube
        p = [(x + R * math.cos(math.radians(a)), y + R * math.sin(math.radians(a)) * k) for a in range(0, 360, 60)]
        s.append(poli([p[0], p[1], p[2], p[3], (p[3][0], p[3][1] + grosor), (p[2][0], p[2][1] + grosor), (p[1][0], p[1][1] + grosor), (p[0][0], p[0][1] + grosor)], canto))
        s.append(poli(p, cara))
        s.append(poli([(x + (a - x) * 0.72, y + (b - y) * 0.72) for a, b in p], {"#7ed321": "#94e33c", "#c9c6bb": "#d8d6cc", "#e0523f": "#ee6a56"}.get(cara, cara)))
        return x, y

    verde, gris, rojo = ("#7ed321", "#4c8a0e"), ("#c9c6bb", "#86837a"), ("#e0523f", "#97301f")
    mapa = {(-4, 0): verde, (-3, -2): verde, (-3, 0): gris, (-2, -1): verde, (-2, 0): verde, (-1, -2): rojo, (-1, -1): verde, (-1, 1): verde, (0, -2): verde, (0, 1): gris, (1, -2): verde, (1, 0): verde, (1, 1): verde, (2, -1): verde, (2, 0): verde, (3, -2): gris, (3, -1): verde, (3, 1): verde, (4, 0): verde, (-4, 1): verde, (0, -1): verde, (4, -1): verde, (-2, 2): verde, (2, 2): verde}
    for (i, j), (c, d) in sorted(mapa.items(), key=lambda m: m[0][1] + (m[0][0] % 2) / 2):
        hexa(i, j, c, d)
    # La baldosa que acaba de romper, hundiéndose.
    x, y = CX - 20 - gx, CY + 70 + 0.5 * gy
    s.append(poli([(x + R * 0.86 * math.cos(math.radians(a)), y + 34 + R * 0.86 * math.sin(math.radians(a)) * k) for a in range(0, 360, 60)], "#33418f"))
    # Ella, en el aire.
    x, y = CX + 10, CY - 10
    s += [f'<ellipse cx="{n(CX - 20)}" cy="{n(CY + 70 )}" rx="58" ry="26" fill="#5ea315"/>']
    s += [linea([(x - 18, y - 10), (x - 58, y + 32)], "#f7d9c4", 26), linea([(x + 20, y - 10), (x + 34, y + 44)], "#f7d9c4", 26), linea([(x - 58, y + 34), (x - 82, y + 26)], "#f06aa6", 38), linea([(x + 34, y + 48), (x + 58, y + 52)], "#f06aa6", 38)]
    s += [camino(f"M{x-46} {y+6}L{x-26} {y-84}H{x+30}L{x+52} {y+6}Z", "#d43a3a"), camino(f"M{x-34} {y-54}L{x-24} {y-150}H{x+28}L{x+38} {y-54}Z", "#ffffff"), linea([(x - 26, y - 132), (x - 84, y - 168)], "#ffffff", 28), linea([(x + 28, y - 132), (x + 86, y - 160)], "#ffffff", 28), circ(x - 92, y - 173, 14, "#f7d9c4"), circ(x + 94, y - 165, 14, "#f7d9c4")]
    s += [camino(f"M{x-52} {y-300}C{x-150} {y-310} {x-190} {y-230} {x-150} {y-160}C{x-132} {y-206} {x-104} {y-226} {x-60} {y-222}Z", "#17a08a"), circ(x + 2, y - 214, 80, "#f7d9c4"), camino(f"M{x-82} {y-198}C{x-96} {y-312} {x+92} {y-322} {x+86} {y-196}C{x+70} {y-226} {x+52} {y-248} {x+30} {y-256}C{x-6} {y-236} {x-50} {y-226} {x-82} {y-198}Z", "#1fbfa4")]
    s += [f'<ellipse cx="{x - 16}" cy="{y - 200}" rx="9" ry="15" fill="#23305e"/>', f'<ellipse cx="{x + 38}" cy="{y - 200}" rx="9" ry="15" fill="#23305e"/>', linea([(x + 2, y - 168), (x + 14, y - 163), (x + 24, y - 169)], "#b4543f", 6)]
    return s


PASILLO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "passage.txt")


def t_passage():
    """Los píxeles son los del juego, que es de dominio público: la vida que viene se ve borrosa y apretada."""
    filas = open(PASILLO).read().split("\n")
    paleta = filas[0].split()
    P = 32
    s = [rect(0, 0, W, H, "#000000")]
    pixeles = []
    y0 = (H - (len(filas) - 1) * P) / 2 - 16
    for j, fila in enumerate(filas[1:]):
        i = 0
        while i < len(fila):
            k = i
            while k < len(fila) and fila[k] == fila[i]:
                k += 1
            if fila[i] != ".":
                pixeles.append(rect(i * P, y0 + j * P, (k - i) * P, P, "#" + paleta[ord(fila[i]) - 65]))
            i = k
    return s + [grupo(pixeles, shape_rendering="crispEdges")]


def pinguino(x, y, e=1.0, brazos=0, mira=1, pico=True):
    """Un pingüino parado en (x, y)."""
    m = mira
    s = [f'<ellipse cx="{-22}" cy="-6" rx="24" ry="11" fill="#f29a1f"/>', f'<ellipse cx="{26}" cy="-6" rx="24" ry="11" fill="#f29a1f"/>']
    s += [camino("M0 -190C58 -190 72 -140 74 -92C76 -36 52 -8 0 -8C-52 -8 -76 -36 -74 -92C-72 -140 -58 -190 0 -190Z", "#1b1d2a"), camino("M14 -132C52 -132 58 -96 56 -72C54 -34 38 -16 8 -16C-26 -16 -40 -40 -40 -72C-40 -106 -22 -132 14 -132Z", "#ffffff")]
    s += [circ(20, -150, 17, "#ffffff"), circ(26, -149, 8, "#1b1d2a")]
    if pico:
        s.append(poli([(40, -156), (84, -138), (38, -126)], "#f29a1f"))
    s.append(linea([(-54, -108), (-86 if brazos == 0 else -92, -64 if brazos == 0 else -150)], "#1b1d2a", 26))
    if brazos:
        s.append(linea([(44, -112), (74, -168)], "#1b1d2a", 26))
    return grupo(s, transform=f"translate({n(x)} {n(y)}) scale({n(e * m)} {n(e)})")


def t_pingus():
    s = [rect(0, 0, W, H, "#1c5c9c"), circ(1240, 210, 96, "#f4f8ff"), circ(1240, 210, 96, "#1c5c9c", transform="translate(-44 -26)")]
    r = azar(9)
    for _ in range(40):
        s.append(circ(next(r) * W, next(r) * 700, 3 + next(r) * 6, "#6aa4d8"))
    s += [camino("M0 640L210 430L330 520L520 330L760 640Z", "#2a73b8"), camino("M520 330L444 406L500 430L532 404L590 426L586 416Z", "#dcecff"), camino("M900 700L1180 440L1300 540L1430 430L1600 610V900H900Z", "#2a73b8")]
    # Los dos bloques de hielo y el puente a medio hacer.
    s += [camino("M0 520H560L530 600L562 690L520 900H0Z", "#bfe0fb"), rect(0, 500, 566, 44, "#ffffff", 8), camino("M1130 640H1600V900H1160L1130 790L1152 720Z", "#bfe0fb"), rect(1124, 622, 500, 44, "#ffffff", 8)]
    s += [camino(d, "#97c8f2") for d in ("M90 620L190 600L160 720Z", "M330 700L450 660L420 800Z", "M1270 740L1390 716L1360 830Z")]
    for i in range(6):
        s.append(rect(548 + i * 62, 522 + i * 20, 78, 26, "#a8612c" if i % 2 else "#c97a3a", 4))
    s += [pinguino(120, 502, 1.0), pinguino(290, 502, 1.0), pinguino(456, 502, 1.0)]
    s.append(pinguino(890, 628, 1.12))
    s.append(rect(948, 548, 86, 28, "#c97a3a", 4, transform="rotate(-18 990 560)"))
    # Otro que llega con paraguas.
    s += [linea([(1218, 330), (1218, 470)], "#5a3a22", 12), camino("M1080 334C1084 236 1160 196 1218 196C1276 196 1352 236 1356 334C1330 312 1300 312 1287 334C1268 312 1238 312 1218 334C1198 312 1168 312 1149 334C1136 312 1106 312 1080 334Z", "#e5432f"), camino("M1149 334C1156 260 1190 214 1218 196C1246 214 1280 260 1287 334C1268 312 1238 312 1218 334C1198 312 1168 312 1149 334Z", "#ffffff"), pinguino(1160, 596, 1.0, brazos=1)]
    return s


TAPAS = {
    "2048": t_2048, "panal": t_panal, "a-dark-room": t_a_dark_room, "evolve": t_evolve, "particle-clicker": t_particle_clicker,
    "cuatro-en-linea": t_cuatro_en_linea, "rompecabezas": t_rompecabezas, "neverball": t_neverball, "hex-a-hop": t_hex_a_hop,
    "passage": t_passage, "pingus": t_pingus,
}


def main():
    os.makedirs(SALIDA, exist_ok=True)
    for id in sys.argv[1:] or TAPAS:
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{"".join(TAPAS[id]())}</svg>\n'
        with open(os.path.join(SALIDA, f"{id}.svg"), "w") as f:
            f.write(svg)
        print(id, len(svg))


if __name__ == "__main__":
    main()

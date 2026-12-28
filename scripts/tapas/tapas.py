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
sys.dont_write_bytecode = True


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


def t_apagon():
    noche, ladrillo, piedra = "#121731", "#7d4250", "#c9a98a"
    s = [rect(0, 0, W, H, noche)]
    r = azar(17)
    for _ in range(34):
        x, y = next(r) * W, next(r) * 700
        s.append(circ(x, y, 3 + next(r) * 5, "#fdf3dd"))
    s.append(circ(1370, 190, 92, "#fdf3dd"))
    s.append(circ(1328, 166, 84, noche))
    # Los vecinos, que ya se durmieron.
    for x, alto, ancho in ((-60, 420, 300), (1290, 360, 380), (210, 270, 260), (1130, 210, 240)):
        s.append(rect(x, H - alto, ancho, alto, "#1d2446"))
        s += [rect(x + 34 + i * 74, H - alto + 44 + j * 96, 40, 56, "#262f58", 18) for i in range(int((ancho - 60) / 74) + 1) for j in range(int(alto / 96)) if x + 34 + i * 74 + 40 < x + ancho - 16]
    # El edificio: queda una cruz prendida, a un toque de la noche.
    lado, x0, y0 = 620, CX - 310, 96
    s += [rect(x0 - 34, y0 - 34, lado + 68, 46, piedra, 8), rect(x0, y0, lado, H - y0, ladrillo)]
    luz = {(2, 2): "#ffd34d", (1, 2): "#ffc163", (3, 2): "#ffe08a", (2, 1): "#f7b04a", (2, 3): "#ffd34d"}
    paso, ancho, alto = 116, 82, 100
    for fila in range(5):
        for col in range(5):
            x, y = CX + (col - 2) * paso - ancho / 2, 150 + fila * 142
            color = luz.get((fila, col), "#222b52")
            marco = "#ffffff" if (fila, col) == (2, 2) else piedra
            borde = 12 if (fila, col) == (2, 2) else 9
            arco = lambda a, b, w, h: f"M{n(a)} {n(b + h)}V{n(b + w / 2)}A{n(w / 2)} {n(w / 2)} 0 0 1 {n(a + w)} {n(b + w / 2)}V{n(b + h)}Z"
            s.append(camino(arco(x - borde, y - borde, ancho + 2 * borde, alto + 2 * borde), marco))
            s.append(camino(arco(x, y, ancho, alto), color))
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


def dibujo(filas, colores, x, y, lado, espejo=False):
    """Un dibujo en píxeles: una letra por cuadradito, "." es vacío."""
    s = []
    for j, fila in enumerate(filas):
        fila = fila[::-1] if espejo else fila
        i = 0
        while i < len(fila):
            k = i
            while k < len(fila) and fila[k] == fila[i]:
                k += 1
            if fila[i] != ".":
                s.append(rect(x + i * lado, y + j * lado, (k - i) * lado, lado, colores[fila[i]]))
            i = k
    return grupo(s, shape_rendering="crispEdges")


# Los que siguen corren desde su propio sitio, y su captura es una página con
# botones de conectar. La tapa muestra a qué se juega.
def t_chickenz():
    s = [rect(0, 0, W, H, "#f2b3cb")] + [poli([(x, 0), (x + 70, 0), (x - 830, H), (x - 900, H)], "#eba0bd") for x in range(0, 2600, 150)]
    pollo = ["....rr......", "...rrrr.....", "...wwww.....", "..wwwkwoo...", "..wwwwwoo...", "..wwwwr.....", "wwwwwwww....", "wwwgggww....", "wwwwgwww....", ".wwwwww.....", "..wwww......", "..o..o......", "..oo.oo....."]
    col = {"r": "#d8322f", "w": "#fffaf0", "k": "#23202b", "o": "#f5a21c", "g": "#e8d9c4"}
    col2 = {**col, "w": "#f7c531", "g": "#e0a81a"}
    for x, y, w in ((180, 640, 560), (930, 480, 520), (640, 800, 420), (60, 300, 300), (1240, 250, 330)):
        s += [rect(x, y, w, 44, "#8a4a2f"), rect(x, y, w, 14, "#5fae3c")]
    s += [dibujo(pollo, col, 380, 640 - 13 * 24, 24), dibujo(pollo, col2, 1060, 480 - 13 * 24, 24, True)]
    s += [rect(730, 420, 72, 24, "#23202b"), rect(830, 420, 24, 24, "#23202b"), rect(730, 396, 24, 24, "#d8322f")]
    return s


def t_zkarcade():
    s = [rect(0, 0, W, H, "#17141c")]
    L, G = 150, 14
    pal = {".": "#2a2533", "v": "#3aa655", "a": "#e8b92e", "x": "#4a4358"}
    for j, f in enumerate([".x.a..x..", "xv.a.....", ".vvvvv...", "...x.....", "..x......"]):
        for i, c in enumerate(f):
            s.append(rect(CX - 4.5 * (L + G) + i * (L + G), CY - 2.5 * (L + G) + j * (L + G), L, L, pal[c], 16))
    # Un barco cruza la misma grilla.
    s += [camino("M700 604H1420L1340 742H790Z", "#e5342d"), rect(880, 520, 300, 92, "#f6efe6", 10), rect(940, 440, 60, 90, "#e5342d"), rect(1050, 460, 60, 70, "#e5342d"), linea([(1250, 604), (1360, 540)], "#f6efe6", 24, "butt")]
    s += [circ(940 + i * 78, 566, 17, "#17141c") for i in range(4)]
    return s


def t_kalien():
    s = [rect(0, 0, W, H, "#04120f")]
    r = azar(5)
    for _ in range(50):
        s.append(circ(next(r) * W, next(r) * H, 2.4, "#1f5c4c"))
    for x, y, R, k in ((330, 250, 150, 3), (1290, 610, 190, 8), (1210, 160, 84, 5), (420, 730, 92, 11)):
        g = azar(k * 131)
        pts = [polar(x, y, R * (0.72 + next(g) * 0.36), i * 36) for i in range(10)]
        s.append(poli(pts, "#0a2b24", stroke="#41e0b0", stroke_width=9, stroke_linejoin="round"))
    s += [poli([(800, 300), (912, 590), (800, 522), (688, 590)], "#0a2b24", stroke="#b8ff5a", stroke_width=13, stroke_linejoin="round"), poli([(764, 580), (800, 680), (836, 580)], "none", stroke="#ff9d3c", stroke_width=11, stroke_linejoin="round")]
    s += [circ(800, y, 10, "#b8ff5a") for y in (230, 160, 90)]
    return s


def t_splicers():
    s = [rect(0, 0, W, H, "#1b1230")]
    n_ = 26
    a, b = [], []
    for i in range(n_ + 1):
        x, f = 60 + i * 57, i * 0.52
        a.append((x, CY + 210 * math.sin(f)))
        b.append((x, CY - 210 * math.sin(f)))
    col = ["#ff5d8f", "#ffd23f", "#3dd6c4", "#8f6bff"]
    for i in range(n_ + 1):
        if abs(a[i][1] - b[i][1]) > 50:
            m = (a[i][1] + b[i][1]) / 2
            s += [linea([a[i], (a[i][0], m)], col[i % 4], 18, "butt"), linea([(b[i][0], m), b[i]], col[(i + 2) % 4], 18, "butt")]
    s += [linea(a, "#8f6bff", 26), linea(b, "#3dd6c4", 26)]
    # El bicho que sale de la mezcla.
    s += [camino("M620 640C590 420 660 250 800 250C940 250 1010 420 980 640C950 612 920 612 890 640C860 668 830 668 800 640C770 612 740 612 710 640C680 668 650 668 620 640Z", "#a6e22e"), poli([(664, 300), (620, 170), (730, 256)], "#a6e22e"), poli([(936, 300), (980, 170), (870, 256)], "#a6e22e")]
    for x, y, R in ((730, 400, 44), (870, 400, 44), (800, 330, 34)):
        s += [circ(x, y, R, "#ffffff"), circ(x + 8, y + 6, R * 0.46, "#1b1230")]
    s += [camino("M716 498H884C880 556 846 580 800 580C754 580 720 556 716 498Z", "#1b1230"), poli([(740, 498), (770, 498), (755, 530)], "#ffffff"), poli([(830, 498), (860, 498), (845, 530)], "#ffffff")]
    return s


def t_zk_mastermind():
    s = [rect(0, 0, W, H, "#f6d44b"), rect(330, -40, 940, 980, "#3a2418", 40)]
    col = {"r": "#e8412f", "a": "#2f6fe0", "v": "#2fa35c", "y": "#f7c531", "m": "#a14be0", "n": "#f08a2c"}
    for j, (f, neg, bl) in enumerate((("ravy", 1, 1), ("mvan", 2, 0), ("yvam", 2, 2))):
        y = 700 - j * 190
        s.append(rect(370, y - 80, 860, 160, "#4d3222", 24))
        for i, c in enumerate(f):
            s += [circ(480 + i * 150, y + 6, 58, "#2a1910"), circ(480 + i * 150, y, 58, col[c]), circ(462 + i * 150, y - 20, 13, "#ffffff")]
        for k in range(4):
            s.append(circ(1096 + (k % 2) * 62, y - 31 + (k // 2) * 62, 20, "#15100c" if k < neg else "#fff6e2" if k < neg + bl else "#36231a"))
    # El código, tapado.
    s += [rect(370, 60, 860, 178, "#0f0f0f", 24)]
    s += [cifras("?", 480 + i * 150, 149, 100, "#f6d44b") for i in range(4)] + [rect(1084, 138, 86, 66, "#f6d44b", 12), camino("M1100 140V118A27 27 0 0 1 1154 118V140", "none", stroke="#f6d44b", stroke_width=15)]
    return s


def t_lantern_chess():
    s = [rect(0, 0, W, H, "#0c1230")]
    L = 200
    def casilla(i, j):
        return 100 + i * L, 50 + j * L
    for i in range(-1, 8):
        for j in range(-1, 5):
            x, y = casilla(i, j)
            s.append(rect(x, y, L, L, "#121a42" if (i + j) % 2 else "#0e1536"))
    luz = [(3, 1), (4, 1), (2, 2), (3, 2), (4, 2), (5, 2), (3, 3), (4, 3), (2, 1), (5, 1), (2, 3), (5, 3)]
    s.append('<clipPath id="l"><circle cx="800" cy="480" r="350"/></clipPath>')
    s.append(grupo([rect(*casilla(i, j), L, L, "#f6d98a" if (i + j) % 2 else "#d9a441") for i in range(1, 7) for j in range(0, 5)], clip_path="url(#l)"))
    # Un caballo con la luz; alrededor, piezas que apenas se adivinan.
    s.append(camino("M690 690H920V650C920 610 890 596 884 560C900 470 960 430 930 330C904 262 836 236 776 244L748 206L734 262C690 286 664 330 640 392C628 424 652 448 684 440L742 424C726 480 700 520 704 566C704 600 690 616 690 650Z", "#14100a"))
    s += [circ(768, 326, 14, "#f6d98a"), rect(660, 686, 290, 54, "#14100a", 14)]
    for x, y in ((300, 210), (1240, 300), (1300, 690), (270, 640)):
        s += [circ(x, y, 40, "#27326b"), poli([(x - 26, y + 26), (x + 26, y + 26), (x + 50, y + 124), (x - 50, y + 124)], "#27326b"), rect(x - 62, y + 116, 124, 30, "#27326b", 10)]
    return s


def palo(tipo, x, y, e, color):
    d = {
        "c": "M0 46C-60 6 -58 -46 -26 -46C-10 -46 0 -34 0 -22C0 -34 10 -46 26 -46C58 -46 60 6 0 46Z",
        "d": "M0 -56 42 0 0 56 -42 0Z",
        "p": "M0 -54C46 -14 60 4 50 26C42 44 18 42 8 26C10 40 16 50 24 56H-24C-16 50 -10 40 -8 26C-18 42 -42 44 -50 26C-60 4 -46 -14 0 -54Z",
        "t": "M0 -54A24 24 0 0 1 20 -16A25 25 0 1 1 8 22C10 38 16 50 24 56H-24C-16 50 -10 38 -8 22A25 25 0 1 1 -20 -16A24 24 0 0 1 0 -54Z",
    }[tipo]
    return camino(d, color, transform=f"translate({n(x)} {n(y)}) scale({n(e)})")


def t_zk_seep():
    s = [rect(0, 0, W, H, "#11603f"), camino("M-40 940C300 760 1300 760 1640 940Z", "#0c4a30")]
    for k, (g, dorso) in enumerate(((-34, 1), (-17, 1), (0, 0), (17, 1), (34, 1))):
        hijos = [rect(-128, -190, 256, 380, "#fbf6e6" if not dorso else "#c8372d", 26)]
        if dorso:
            hijos += [rect(-104, -166, 208, 332, "#e9b949", 16), rect(-92, -154, 184, 308, "#c8372d", 12)] + [poli([(x, y - 26), (x + 20, y), (x, y + 26), (x - 20, y)], "#e9b949") for x in (-46, 0, 46) for y in (-100, -33, 33, 100)]
        else:
            hijos += [palo("p", 0, 6, 1.7, "#15151b"), palo("p", -92, -146, 0.5, "#15151b"), palo("p", 92, 146, 0.5, "#15151b")]
        s.append((k != 2, grupo(hijos, transform=f"rotate({g} 800 1180) translate(800 430)")))
    cartas = [c[1] for c in s[2:] if c[0]] + [c[1] for c in s[2:] if not c[0]]
    return s[:2] + cartas + [palo("d", 170, 170, 1.5, "#0c4a30"), palo("c", 1430, 170, 1.5, "#0c4a30"), palo("t", 120, 640, 1.2, "#0c4a30"), palo("p", 1490, 620, 1.2, "#0c4a30")]


def t_zk_scotland_yard():
    s = [rect(0, 0, W, H, "#101317")]
    pts = [(110, 140), (380, 90), (650, 200), (960, 110), (1250, 180), (1500, 90), (210, 400), (500, 430), (800, 450), (1110, 400), (1420, 420), (120, 720), (400, 760), (690, 720), (980, 760), (1260, 690), (1500, 780)]
    lin = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (0, 6), (6, 7), (7, 8), (8, 9), (9, 10), (6, 11), (11, 12), (12, 13), (13, 14), (14, 15), (15, 16), (2, 7), (3, 9), (4, 10), (7, 12), (8, 13), (8, 14), (9, 15), (2, 8), (5, 10), (10, 16)]
    for k, (a, b) in enumerate(lin):
        s.append(linea([pts[a], pts[b]], ["#2b7f96", "#8a5a34", "#3a424d"][k % 3], 14))
    rastro = [0, 6, 7, 8]
    s.append(linea([pts[i] for i in rastro], "#e8a45c", 12, stroke_dasharray="2 34"))
    for i, (x, y) in enumerate(pts):
        if i != 8:
            s += [circ(x, y, 34, "#101317"), circ(x, y, 27, "#46c3dd" if i in (3, 13, 15) else "#d8cbb8")]
    # El que se escapa: sombrero, solapas y nada en el medio.
    s += ['<clipPath id="q"><circle cx="800" cy="450" r="206"/></clipPath>', circ(800, 450, 228, "#101317"), circ(800, 450, 214, "#e8a45c"), camino("M590 700C600 570 690 528 740 520L800 580L860 520C910 528 1000 570 1010 700Z", "#101317", clip_path="url(#q)"), camino("M668 398H932C940 420 900 436 800 436C700 436 660 420 668 398Z", "#101317"), camino("M706 396C704 330 722 284 758 286C780 288 790 300 800 300C810 300 820 288 842 286C878 284 896 330 894 396Z", "#101317"), rect(706, 372, 188, 22, "#c0392b"), circ(764, 478, 13, "#101317"), circ(836, 478, 13, "#101317")]
    return s


def t_zkombat():
    s = [rect(0, 0, W, H, "#0d3c44"), poli([(0, 0), (900, 0), (700, H), (0, H)], "#d8412f")]
    for k in range(16):
        a = k * 22.5 + 8
        s.append(poli([polar(800, 450, 150, a - 5), polar(800, 450, 420 if k % 2 else 320, a), polar(800, 450, 150, a + 5)], "#ffd23f"))
    s.append(poli([polar(800, 450, 190 if i % 2 else 130, i * 18) for i in range(20)], "#fff6d8"))

    def puno(m, piel, venda):
        h = [rect(-620, -96, 420, 192, venda), rect(-560, -96, 40, 192, piel), rect(-460, -96, 40, 192, piel), rect(-230, -150, 210, 300, piel, 60)]
        h += [rect(-116, -150 + i * 76, 120, 70, piel, 34, stroke="#3a1610", stroke_width=9) for i in range(4)]
        h += [rect(-222, 20, 156, 80, piel, 38, stroke="#3a1610", stroke_width=9)]
        return grupo(h, transform=f"translate({800 - m * 22} 450) scale({m} 1)")

    return s + [puno(1, "#f0b48a", "#fff6d8"), puno(-1, "#b8754a", "#46d3c4")]


def t_alpha_duel():
    s = [rect(0, 0, W, H, "#fbe9c6"), poli([(880, 0), (W, 0), (W, H), (720, H)], "#c93fb0")]
    for x, y, g, letra, papel, tinta in ((500, 450, -9, "A", "#c93fb0", "#fff6e2"), (1100, 450, 9, "Z", "#ffd23f", "#3a1236")):
        s.append(grupo([rect(-200, -190, 400, 420, "#3a1236", 44), rect(-200, -214, 400, 420, papel, 44), cifras(letra, 0, -6, 250, tinta)], transform=f"translate({x} {y}) rotate({g})"))
    for x, y, g, c in ((160, 190, -14, "#f3d79f"), (210, 740, 12, "#f3d79f"), (1420, 170, 14, "#b0329a"), (1390, 760, -12, "#b0329a")):
        s.append(rect(-70, -70, 140, 140, c, 20, transform=f"translate({x} {y}) rotate({g})"))
    s.append(poli([(836, 170), (720, 480), (800, 480), (752, 740), (900, 400), (814, 400), (880, 170)], "#ffffff"))
    return s


def t_battle_zero():
    s = [rect(0, 0, W, H, "#1a4fc4")]
    L = 180
    s += [linea([(x, 0), (x, H)], "#2f66dd", 6) for x in range(80, W, L)] + [linea([(0, y), (W, y)], "#2f66dd", 6) for y in range(0, H, L)]
    def barco(x, y, largo, g, torres):
        h = [camino(f"M{-largo/2} -50H{largo/2-90}C{largo/2-30} -44 {largo/2} -20 {largo/2} 0C{largo/2} 20 {largo/2-30} 44 {largo/2-90} 50H{-largo/2}C{-largo/2-22} 30 {-largo/2-22} -30 {-largo/2} -50Z", "#dfe6f2")]
        for t in torres:
            h += [circ(t, 0, 28, "#7d8aa8"), rect(t, -8, 62, 16, "#7d8aa8", 6)]
        h.append(rect(-largo / 2 + 34, -26, 60, 52, "#7d8aa8", 8))
        return grupo(h, transform=f"translate({x} {y}) rotate({g})")
    s += [barco(710, 450, 700, 0, (-90, 40, 150)), barco(260, 270, 330, 90, (0,)), barco(1060, 720, 340, 0, (0,))]
    for x, y, c in ((800, 450, "#f04a32"), (620, 450, "#f04a32"), (440, 630, "#ffffff"), (980, 270, "#ffffff"), (620, 90, "#ffffff")):
        s += [circ(x, y, 46, c), circ(x, y, 20, "#1a4fc4" if c == "#ffffff" else "#ffd23f")]
    # El tablero del otro, tapado.
    s.append(camino("M1120 0C1070 90 1160 150 1110 250C1060 350 1170 420 1120 520C1080 610 1190 690 1140 790C1120 840 1150 870 1140 900H1600V0Z", "#0a1c4a"))
    s += [cifras("?", x, y, 120, "#1f3f96") for x, y in ((1280, 200), (1470, 360), (1290, 540), (1460, 720))]
    return s


def t_stellar_explorer():
    s = [rect(0, 0, W, H, "#1c1038")]
    r = azar(21)
    for _ in range(60):
        s.append(circ(next(r) * W, next(r) * 560, 1.5 + next(r) * 4, "#8a78c9"))
    s += [circ(1230, 230, 130, "#f3c969"), circ(1190, 200, 24, "#dba94a"), circ(1280, 270, 34, "#dba94a"), f'<ellipse cx="1230" cy="236" rx="230" ry="34" fill="none" stroke="#f7e3b0" stroke-width="13" transform="rotate(-14 1230 236)"/>', camino("M1106 214A130 130 0 0 1 1354 214L1300 200L1170 236Z", "#f3c969")]
    s += [camino("M0 640C240 560 520 610 800 600C1100 590 1380 540 1600 620V900H0Z", "#d8593a"), camino("M0 760C300 690 700 770 1000 740C1260 716 1440 720 1600 770V900H0Z", "#a93a2b")]
    s += [f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{a * 0.3}" fill="#a93a2b"/>' for x, y, a in ((280, 662, 90), (1330, 650, 120), (520, 700, 50))]
    # La sonda.
    s += [linea(q, "#cfd6e6", 20) for q in (((700, 520), (610, 660)), ((900, 520), (990, 660)), ((800, 540), (800, 680)))] + [rect(570, 654, 84, 20, "#cfd6e6", 10), rect(948, 654, 84, 20, "#cfd6e6", 10), rect(758, 676, 84, 20, "#cfd6e6", 10)]
    s += [poli([(690, 350), (910, 350), (950, 450), (910, 540), (690, 540), (650, 450)], "#f4f6fb"), rect(690, 500, 220, 40, "#f3c969"), circ(800, 440, 56, "#1c1038"), circ(800, 440, 40, "#46c3dd"), circ(786, 426, 11, "#ffffff"), linea([(800, 350), (800, 250)], "#cfd6e6", 14), camino("M710 262C730 200 870 200 890 262C850 286 750 286 710 262Z", "#f4f6fb"), circ(800, 196, 16, "#d8593a")]
    for m in (1, -1):
        s.append(grupo([rect(0, -36, 190, 72, "#2f6fe0", 6)] + [linea([(x, -36), (x, 36)], "#1c1038", 5) for x in (48, 95, 142)], transform=f"translate({800 + m * 156} 450) scale({m} 1)"))
    return s


def t_zero_trust():
    s = [rect(0, 0, W, H, "#120d05")]
    r = azar(17)
    for i in range(24):
        for j in range(12):
            if next(r) > 0.45:
                s.append(rect(28 + i * 66, 24 + j * 74, 12 + next(r) * 34, 12, "#33230a", 6))
    s += [camino("M800 90L1080 190V430C1080 620 960 750 800 820C640 750 520 620 520 430V190Z", "#f2a516"), camino("M800 150L1024 230V430C1024 588 926 694 800 754C674 694 576 588 576 430V230Z", "#120d05")]
    s += [rect(690, 400, 220, 180, "#f2a516", 24), camino("M734 402V340A66 66 0 0 1 866 340V402", "none", stroke="#f2a516", stroke_width=34), circ(800, 474, 26, "#120d05"), rect(790, 480, 20, 60, "#120d05", 8)]
    for x, y, g in ((330, 220, 25), (250, 560, -5), (420, 760, -35), (1290, 200, 155), (1370, 520, 185), (1200, 770, 215)):
        s.append(camino("M70 0L-60 -58L-30 0L-60 58Z", "#e8412f", transform=f"translate({x} {y}) rotate({g})"))
    return s


def t_fren_pet():
    s = [rect(0, 0, W, H, "#bfe8cf"), circ(1230, 190, 100, "#f6fff2"), camino("M0 620C260 470 520 560 760 600C1080 650 1320 470 1600 580V900H0Z", "#7cc79a"), rect(0, 720, W, 180, "#3f8f66")]
    gato = ["k..........k", "kk........kk", "kwk......kwk", "kwwkkkkkkwwk", "kwwwwwwwwwwk", "kwwkwwwwkwwk", "kwwkwwwwkwwk", "kpwwwkkwwwpk", "kwwwkwwkwwwk", ".kwwwwwwwwk.", "..kwwwwwwk..", ".kwwwwwwwwk.", ".kwkwwwwkwk.", ".kwkwwwwkwk.", "..kwwkkwwk..", "..kkk..kkk.."]
    s.append(dibujo(gato, {"k": "#173d2b", "w": "#f6fff2", "p": "#f59bb0"}, 800 - 6 * 36, 732 - 16 * 36, 36))
    cor = [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."]
    return s + [dibujo(cor, {"r": "#e84a5f"}, 1080, 250, 18), dibujo(cor, {"r": "#e84a5f"}, 420, 340, 12)]


def t_pixels():
    s = [rect(0, 0, W, H, "#7ab648")]
    r = azar(3)
    for _ in range(60):
        s.append(rect(int(next(r) * 50) * 32, int(next(r) * 28) * 32, 32, 16, "#8fca58"))
    planta = ["..v..v..", ".vvvvvv.", "..vvvv..", ".aaaaaa.", "aaaaaaaa", "aaanaaaa", "aaaaaana", ".aaaaaa."]
    brote = ["........", "........", "..v..v..", "..vvvv..", "...vv...", "...vv...", "........", "........"]
    for j in range(3):
        for i in range(7):
            x, y = 128 + i * 192, 96 + j * 256
            s += [rect(x, y, 192, 192, "#8a5530"), rect(x + 12, y + 12, 168, 168, "#6e4022")] + [rect(x + 24, y + 40 + k * 44, 144, 12, "#5a3219") for k in range(3)]
            if not (i == 3 and j == 1):
                s.append(dibujo(planta if (i * 2 + j) % 3 else brote, {"v": "#2f7d32", "a": "#f0762b", "n": "#c9551a"}, x + 32, y + 32, 16))
    quien = [".mmmmmm.", "mmmmmmmm", "..pppp..", "..pkpk..", "..pppp..", ".aaaaaa.", "paaaaaap", ".aaaaaa.", ".jj..jj.", ".kk..kk."]
    return s + [dibujo(quien, {"m": "#f2cf63", "p": "#f3c39b", "k": "#2b1d14", "a": "#c8372d", "j": "#2f5fb0"}, 800 - 4 * 30, 450 - 6 * 30, 30)]


def t_xray_games():
    """Cortar una figura de un trazo y dejar cada orbe de un lado."""
    s = [rect(0, 0, W, H, "#0d0c14")]
    s += [linea([(x, 0), (x, H)], "#2b1838", 3, "butt") for x in range(80, W, 120)] + [linea([(0, y), (W, y)], "#2b1838", 3, "butt") for y in range(90, H, 120)]
    izq = [(438, 190), (842, 132), (706, 772), (486, 716)]
    der = [(918, 122), (1166, 286), (1090, 700), (784, 790)]
    for pts in (izq, der):
        s.append(poli(pts, "#5b1f78", stroke="#d946ef", stroke_width=14, stroke_linejoin="round"))
    s.append(linea([(964, -40), (680, 940)], "#f6f7f8", 12))
    for x, y in [(584, 300), (610, 590), (1010, 330), (930, 612)]:
        s += [circ(x, y, 52, "#0d0c14"), circ(x, y, 38, "#b9f227"), circ(x, y, 13, "#0d0c14")]
    return s


def t_stellar_poker():
    """El gato negro del juego, con dos cartas que nadie más puede ver."""
    s = [rect(0, 0, W, H, "#6db4e4")]
    nube = ["....bbb.........", "..bbbbbbb..bbb..", ".bbbbbbbbbbbbbb.", "bbbbbbbbbbbbbbbb", ".cccccccccccccc."]
    s += [dibujo(nube, {"b": "#f7fbff", "c": "#c9dcea"}, x, y, 20) for x, y in [(90, 90), (1190, 150)]]
    s += [rect(0, 720, W, 180, "#2f7a35"), rect(0, 690, 620, 30, "#4aa84f"), rect(980, 690, 620, 30, "#4aa84f"), rect(0, 720, W, 24, "#3b9142")]
    gato = ["..kk.......kk..", "..krk.....krk..", "..krrkkkkkrrk..", "..kgggggggggk..", ".kgggggggggggk.", ".kggoogggooggk.", ".kggokgggkoggk.", ".kgggggkgggggk.",
            "..kgggkkkgggk..", "...kkgggggkk...", "..kgggggggggk..", "..kgggggggggk..", "..kgggggggggk..", "..kgggggggggk..", "..kgggggggggk.."]
    s.append(dibujo(gato, {"k": "#17171b", "g": "#4a4a52", "r": "#e8a3b4", "o": "#ffc93c"}, 800 - 7.5 * 40, 150, 40))
    for x, giro in [(560, -10), (800, 10)]:
        s.append(grupo([rect(x, 520, 240, 336, "#17171b", 26), rect(x + 12, 532, 216, 312, "#f7fbff", 18), rect(x + 32, 552, 176, 272, "#c8372d", 8)]
                       + [rect(x + 48 + (i % 4) * 40, 572 + (i // 4) * 40, 24, 24, "#f7fbff") for i in range(24) if (i // 4 + i) % 2 == 0], transform=f"rotate({giro} {x + 120} 688)"))
    return s


def t_cosmic_coder():
    """Uno solo contra una oleada, en píxeles y en el espacio."""
    s = [rect(0, 0, W, H, "#070a26")]
    r = azar(41)
    s += [rect(int(next(r) * 80) * 20, int(next(r) * 45) * 20, 20, 20, c) for c in ["#123a72"] * 150 + ["#3c1259"] * 120]
    s += [rect(int(next(r) * 160) * 10, int(next(r) * 90) * 10, 10, 10, "#7fd8f2") for _ in range(46)]
    s.append(rect(0, 478, W, 40, "#22c3e6"))
    s.append(rect(0, 488, W, 20, "#f6f7f8"))
    bicho = ["m......m", ".m.mm.m.", ".mmmmmm.", "mmammamm", "mmmmmmmm", ".mm..mm.", "m......m"]
    for x, y, e in [(70, 60, 22), (1330, 80, 22), (120, 640, 22), (1290, 650, 22), (430, 40, 16), (1040, 720, 16), (440, 740, 16), (1030, 30, 16)]:
        s.append(dibujo(bicho, {"m": "#a03bd6", "a": "#ffdd3c"}, x, y, e))
    for x in (60, 1320):
        s.append(dibujo(bicho, {"m": "#e24b7a", "a": "#ffdd3c"}, x, 407, 26))
    quien = ["...hhhhh...", "..hhhhhhh..", "..hkkkkvv..", "..hkkkkvv..", "...hhhhh...", ".hhhkkkhhh.", "hhhhhhhhhhh", "hh.hhhhh.hh", "gg.hkkkh.gg", "...hh.hh...", "...hh.hh...", "...hh.hh...", "..kkk.kkk.."]
    s.append(dibujo(quien, {"h": "#f3ecc6", "k": "#2a2c3d", "v": "#a5e021", "g": "#22c3e6"}, 800 - 5.5 * 44, 450 - 6.5 * 44 - 40, 44))
    return s


TAPAS = {
    "2048": t_2048, "apagon": t_apagon, "panal": t_panal, "a-dark-room": t_a_dark_room, "evolve": t_evolve, "particle-clicker": t_particle_clicker,
    "cuatro-en-linea": t_cuatro_en_linea, "rompecabezas": t_rompecabezas, "neverball": t_neverball, "hex-a-hop": t_hex_a_hop,
    "passage": t_passage, "pingus": t_pingus,
    "chickenz": t_chickenz, "zkarcade": t_zkarcade, "kalien": t_kalien, "splicers": t_splicers, "zk-mastermind": t_zk_mastermind,
    "lantern-chess": t_lantern_chess, "zk-seep": t_zk_seep, "zk-scotland-yard": t_zk_scotland_yard, "zkombat": t_zkombat,
    "alpha-duel": t_alpha_duel, "battle-zero": t_battle_zero, "stellar-explorer": t_stellar_explorer, "zero-trust": t_zero_trust,
    "fren-pet": t_fren_pet, "pixels": t_pixels, "xray-games": t_xray_games, "stellar-poker": t_stellar_poker, "cosmic-coder": t_cosmic_coder,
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

"""Sacabocado: la letra del hub, hecha con los números de acá abajo.

Un sacabocado es la herramienta que perfora cartón. Cada letra es un bloque
macizo y una sola mecha (S, el ancho de la ranura) le saca lo que sobra: por
eso todos los huecos tienen el mismo ancho y las puntas redondas. No se usó
ninguna otra letra como base.

    python3 -I scripts/letra/sacabocado.py            escribe src/app/fonts/sacabocado.woff2
    python3 -I scripts/letra/sacabocado.py hoja.png   además dibuja una muestra

Pide fonttools y brotli (y Pillow para la muestra). Sólo mayúsculas: las
minúsculas usan el mismo dibujo, así un texto escrito normal se ve en
mayúsculas y un lector de pantalla lo lee como texto y no letra por letra.
"""

import math
import os
import sys

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SALIDA = os.path.join(RAIZ, "src", "app", "fonts", "sacabocado.woff2")

H = 700  # alto de la mayúscula. Se dibuja con la y hacia abajo: 0 arriba, H la línea de base.
S = 92  # la mecha
AIRE = 26  # aire a cada lado
BAJO = 200


# ------------------------------------------------------------------- trazos
class Trazo:
    """Un contorno cerrado, de rectas y arcos."""

    def __init__(self, x, y):
        self.inicio = (x, y)
        self.punta = (x, y)
        self.partes = []

    def a(self, x, y):
        if (x, y) != self.punta:
            self.partes.append(("L", (x, y)))
            self.punta = (x, y)
        return self

    def arco(self, cx, cy, desde, hasta, r):
        """Arco de centro (cx, cy), en grados (0 a la derecha, 90 abajo)."""
        pasos = max(1, round(abs(hasta - desde) / 30))
        paso = math.radians((hasta - desde) / pasos)
        ang = math.radians(desde)
        for _ in range(pasos):
            fin, medio = ang + paso, ang + paso / 2
            k = r / math.cos(paso / 2)
            punto = (cx + r * math.cos(fin), cy + r * math.sin(fin))
            self.partes.append(("Q", (cx + k * math.cos(medio), cy + k * math.sin(medio)), punto))
            self.punta = punto
            ang = fin
        return self

    def mover(self, dx=0, dy=0, giro=False, caja=None, espejo=False):
        def f(p):
            x, y = p
            if giro:
                x, y = caja[0] - x, caja[1] - y
            if espejo:
                x = caja[0] - x
            return (x + dx, y + dy)

        t = Trazo(*f(self.inicio))
        t.partes = [(p[0], *[f(q) for q in p[1:]]) for p in self.partes]
        return t.reves() if espejo else t

    def reves(self):
        puntos = [self.inicio] + [p[-1] for p in self.partes]
        t = Trazo(*puntos[-1])
        for i in range(len(self.partes) - 1, -1, -1):
            p = self.partes[i]
            t.partes.append(("L", puntos[i]) if p[0] == "L" else ("Q", p[1], puntos[i]))
        t.punta = puntos[0]
        return t

    def dibujar(self, pluma):
        f = lambda p: (round(p[0]), round(H - p[1]))
        pluma.moveTo(f(self.inicio))
        for p in self.partes:
            if p[0] == "L":
                pluma.lineTo(f(p[1]))
            else:
                pluma.qCurveTo(f(p[1]), f(p[2]))
        pluma.closePath()


def bloque(x0, y0, x1, y1, radios=(0, 0, 0, 0), arriba=(), derecha=(), abajo=(), izquierda=()):
    """Un bloque con esquinas redondeadas y ranuras que entran desde los bordes.

    `radios`: arriba izq., arriba der., abajo der., abajo izq. Cada ranura es
    (posición, profundidad) o (posición, profundidad, ancho).
    """
    tl, tr, br, bl = radios
    R = lambda c: (c[0], c[1], c[2] if len(c) > 2 else S)
    t = Trazo(x0 + tl, y0)
    for p, d, w in sorted(map(R, arriba)):
        t.a(p - w / 2, y0).a(p - w / 2, y0 + d - w / 2).arco(p, y0 + d - w / 2, 180, 0, w / 2).a(p + w / 2, y0)
    t.a(x1 - tr, y0)
    if tr:
        t.arco(x1 - tr, y0 + tr, -90, 0, tr)
    for p, d, w in sorted(map(R, derecha)):
        t.a(x1, p - w / 2).a(x1 - d + w / 2, p - w / 2).arco(x1 - d + w / 2, p, -90, -270, w / 2).a(x1, p + w / 2)
    t.a(x1, y1 - br)
    if br:
        t.arco(x1 - br, y1 - br, 0, 90, br)
    for p, d, w in sorted(map(R, abajo), reverse=True):
        t.a(p + w / 2, y1).a(p + w / 2, y1 - d + w / 2).arco(p, y1 - d + w / 2, 0, -180, w / 2).a(p - w / 2, y1)
    t.a(x0 + bl, y1)
    if bl:
        t.arco(x0 + bl, y1 - bl, 90, 180, bl)
    for p, d, w in sorted(map(R, izquierda), reverse=True):
        t.a(x0, p + w / 2).a(x0 + d - w / 2, p + w / 2).arco(x0 + d - w / 2, p, 90, -90, w / 2).a(x0, p - w / 2)
    t.a(x0, y0 + tl)
    if tl:
        t.arco(x0 + tl, y0 + tl, 180, 270, tl)
    return t


def ranura(x0, y0, x1, y1):
    """Un agujero cerrado con las puntas redondas."""
    r = min(x1 - x0, y1 - y0) / 2
    return bloque(x0, y0, x1, y1, (r, r, r, r)).reves()


def parada(xc, y0, y1):
    return ranura(xc - S / 2, y0, xc + S / 2, y1)


def acostada(x0, x1, yc, w=S):
    return ranura(x0, yc - w / 2, x1, yc + w / 2)


def poli(*puntos):
    t = Trazo(*puntos[0])
    for p in puntos[1:]:
        t.a(*p)
    return t


def redondo(xc, yc, r):
    return bloque(xc - r, yc - r, xc + r, yc + r, (r, r, r, r))


# ------------------------------------------------------------------- letras
def letras():
    G = {}
    F = 40  # ranuras finas, las muescas de la cintura
    M = 84  # la mecha acostada: a igual número, lo horizontal se ve más grueso
    r = S / 2

    G["A"] = (540, [bloque(0, 0, 540, H, (225, 225, 0, 0), abajo=[(270, 208)]), parada(270, 178, 372)])
    G["B"] = (525, [bloque(0, 0, 525, H, (0, 178, 190, 0), derecha=[(338, 74, F)]), acostada(190, 356, 196, M), acostada(190, 356, 494, M)])

    c = Trazo(238, 0).a(290, 0).arco(290, 230, -90, 0, 230).a(520, 298)
    c.a(270 + r, 298).a(270 + r, 178 + r).arco(270, 178 + r, 0, -180, r).a(270 - r, 522 - r).arco(270, 522 - r, 180, 0, r).a(270 + r, 402)
    c.a(520, 402).a(520, H - 230).arco(290, H - 230, 0, 90, 230).a(238, H).arco(238, H - 238, 90, 180, 238).a(0, 238).arco(238, 238, 180, 270, 238)
    G["C"] = (520, [c])

    G["D"] = (540, [bloque(0, 0, 540, H, (0, 250, 250, 0)), parada(272, 178, 522)])
    G["E"] = (462, [bloque(0, 0, 462, H, derecha=[(230, 242, M), (470, 242, M)])])
    G["F"] = (452, [Trazo(0, 0).a(452, 0).a(452, 230 - M / 2).a(222 + M / 2, 230 - M / 2).arco(222 + M / 2, 230, -90, -270, M / 2).a(452, 230 + M / 2).a(452, 440).a(226 + r, 440).arco(226 + r, 440 + r, -90, -180, r).a(226, H).a(0, H)])

    g = Trazo(238, 0).a(310, 0).arco(310, 230, -90, 0, 230).a(540, 250)
    g.a(268 + r, 250).a(268 + r, 178 + r).arco(268, 178 + r, 0, -180, r).a(268 - r, 522 - M / 2).arco(268 - r + M / 2, 522 - M / 2, 180, 90, M / 2)
    g.a(392 - M / 2, 522).arco(392 - M / 2, 522 - M / 2, 90, -90, M / 2).a(268 + r, 522 - M).a(268 + r, 340).a(540, 340).a(540, H - 200).arco(340, H - 200, 0, 90, 200)
    g.a(238, H).arco(238, H - 238, 90, 180, 238).a(0, 238).arco(238, 238, 180, 270, 238)
    G["G"] = (540, [g])

    G["H"] = (540, [bloque(0, 0, 540, H, arriba=[(270, 268)], abajo=[(270, 268)])])
    G["I"] = (226, [bloque(0, 0, 226, H)])
    j = Trazo(218, 0).a(440, 0).a(440, H - 215).arco(225, H - 215, 0, 90, 215).a(190, H).arco(190, H - 190, 90, 180, 190).a(0, 420)
    j.a(218 - S, 420).a(218 - S, 522 - r).arco(218 - r, 522 - r, 180, 0, r)
    G["J"] = (440, [j])
    G["K"] = (572, [poli((0, 0), (226, 0), (226, 262), (322, 0), (566, 0), (432, 344), (572, H), (326, H), (226, 440), (226, H), (0, H))])
    G["L"] = (430, [Trazo(0, 0).a(226, 0).a(226, 490 - r).arco(226 + r, 490 - r, 180, 90, r).a(430, 490).a(430, H).a(0, H)])
    G["M"] = (772, [Trazo(0, 0).a(250, 0).a(386, 200).a(522, 0).a(772, 0).a(772, H).a(552 + r, H).a(552 + r, 300).a(552 - r, 300 + 62).a(552 - r, H).a(220 + r, H).a(220 + r, 362).a(220 - r, 300).a(220 - r, H).a(0, H)])
    G["N"] = (612, [bloque(0, 0, 612, H, arriba=[(396, 448)], abajo=[(216, 448)])])
    G["O"] = (548, [bloque(0, 0, 548, H, (254, 254, 254, 254)), parada(274, 178, 522)])
    p = Trazo(0, 0).a(320, 0).arco(320, 200, -90, 0, 200).a(520, 252).arco(320, 252, 0, 90, 200).a(226 + r, 452).arco(226 + r, 452 + r, -90, -180, r).a(226, H).a(0, H)
    G["P"] = (520, [p, acostada(188, 360, 224, M)])
    q = bloque(0, 0, 548, H, (254, 254, 0, 254), abajo=[])
    G["Q"] = (560, [q, parada(274, 178, 522), poli((330, H), (560, H), (560, H + 96))])
    G["R"] = (540, [bloque(0, 0, 540, H, (0, 190, 0, 0), derecha=[(418, 70, F)], abajo=[(272, 208)]), acostada(190, 362, 214, M)])
    G["S"] = (508, [bloque(0, 0, 508, H, (196, 196, 196, 196), derecha=[(226, 292, M)], izquierda=[(474, 292, M)])])
    G["T"] = (500, [poli((0, 0), (500, 0), (500, 206), (363, 206), (363, H), (137, H), (137, 206), (0, 206))])
    G["U"] = (540, [bloque(0, 0, 540, H, (0, 0, 246, 246), arriba=[(270, 522)])])
    G["V"] = (584, [poli((0, 0), (240, 0), (292, 402), (344, 0), (584, 0), (418, H), (166, H))])
    G["W"] = (820, [poli((0, 0), (226, 0), (252, 360), (300, 0), (520, 0), (568, 360), (594, 0), (820, 0), (700, H), (468, H), (410, 330), (352, H), (120, H))])
    G["X"] = (590, [poli((0, 0), (246, 0), (295, 186), (344, 0), (590, 0), (436, 350), (590, H), (344, H), (295, 514), (246, H), (0, H), (154, 350))])
    G["Y"] = (580, [poli((0, 0), (242, 0), (290, 236), (338, 0), (580, 0), (403, 440), (403, H), (177, H), (177, 440))])
    G["Z"] = (486, [poli((0, 0), (486, 0), (486, 190), (262, 500), (486, 500), (486, H), (0, H), (0, 510), (224, 200), (0, 200))])

    # Cifras, todas del mismo ancho: los puntajes no bailan al cambiar.
    N = {}
    N["0"] = [bloque(0, 0, 510, H, (240, 240, 240, 240)), parada(255, 178, 522)]
    N["1"] = [poli((160, 0), (372, 0), (372, H), (146, H), (146, 236), (46, 236), (46, 120))]
    N["2"] = [bloque(8, 0, 502, H, (196, 210, 0, 0), izquierda=[(226, 280, M)], derecha=[(474, 270, M)])]
    N["3"] = [bloque(8, 0, 502, H, (170, 190, 200, 170), izquierda=[(226, 280, M), (474, 280, M)], derecha=[(350, 66, F)])]
    cuatro = Trazo(6, 0).a(214, 0).a(214, 348 - r).arco(214 + r, 348 - r, 180, 0, r).a(214 + S, 0).a(504, 0).a(504, H).a(284, H).a(284, 552).a(6, 552)
    N["4"] = [cuatro]
    N["5"] = [bloque(8, 0, 502, H, (0, 0, 210, 170), derecha=[(226, 280, M)], izquierda=[(474, 280, M)])]
    N["6"] = [bloque(4, 0, 506, H, (236, 170, 210, 210), derecha=[(212, 290, M)]), acostada(172, 340, 480, M)]
    N["7"] = [poli((8, 0), (502, 0), (502, 176), (334, H), (92, H), (262, 206), (8, 206))]
    N["8"] = [bloque(4, 0, 506, H, (190, 190, 200, 200), derecha=[(342, 66, F)], izquierda=[(342, 66, F)]), acostada(172, 338, 198, M), acostada(172, 338, 492, M)]
    N["9"] = [t.mover(giro=True, caja=(510, H)) for t in N["6"]]
    for k, v in N.items():
        G[k] = (510, v)

    # Signos. El punto es el redondelito que cae del sacabocado.
    d = 104
    G["."] = (2 * d, [redondo(d, H - d, d)])
    G[","] = (2 * d, [redondo(d, H - d, d), poli((2 * d, H - d), (100, H + 130), (30, H + 130), (70, H - d))])
    G[":"] = (2 * d, [redondo(d, H - d, d), redondo(d, 260, d)])
    G["\u00b7"] = (2 * d, [redondo(d, 350, d)])
    G["!"] = (226, [redondo(113, H - d, d), poli((0, 0), (226, 0), (190, 440), (36, 440))])
    pregunta = Trazo(196, 0).a(290, 0).arco(290, 200, -90, 0, 200).a(490, 250).arco(290, 250, 0, 90, 200).a(290, 452).a(120, 452).a(120, 300).a(268 - 42, 300)
    pregunta.arco(268 - 42, 258, 90, -90, 42).a(0, 216).a(0, 196).arco(196, 196, 180, 270, 196)
    G["?"] = (490, [pregunta, redondo(212, H - d, d)])
    G["\u00a1"] = (226, [t.mover(giro=True, caja=(226, H)) for t in G["!"][1]])
    G["\u00bf"] = (490, [t.mover(giro=True, caja=(490, H)) for t in G["?"][1]])
    G["-"] = (290, [bloque(0, 290, 290, 410)])
    G["+"] = (440, [poli((160, 130), (280, 130), (280, 290), (440, 290), (440, 410), (280, 410), (280, 570), (160, 570), (160, 410), (0, 410), (0, 290), (160, 290))])
    G["/"] = (400, [poli((250, -40), (400, -40), (150, H + 40), (0, H + 40))])
    G["'"] = (180, [poli((0, 0), (180, 0), (150, 270), (30, 270))])
    G["\u2019"] = G["'"]
    G['"'] = (380, [poli((0, 0), (170, 0), (142, 270), (28, 270)), poli((210, 0), (380, 0), (352, 270), (238, 270))])
    G["("] = (270, [bloque(0, -40, 270, H + 40, (230, 0, 0, 230), derecha=[(350, 96, 560)])])
    G[")"] = (300, [t.mover(espejo=True, caja=(300, H)) for t in G["("][1]])
    G["%"] = (760, [redondo(170, 176, 170), redondo(170, 176, 52).reves(), redondo(590, H - 176, 170), redondo(590, H - 176, 52).reves(), poli((470, 0), (610, 0), (290, H), (150, H))])
    G["#"] = (560, [poli((130, 0), (246, 0), (230, 150), (330, 150), (346, 0), (462, 0), (446, 150), (560, 150), (560, 290), (431, 290), (418, 410), (530, 410), (530, 550), (403, 550), (387, H), (271, H), (287, 550), (187, 550), (171, H), (55, H), (71, 550), (0, 550), (0, 410), (86, 410), (99, 290), (30, 290), (30, 150), (114, 150)), poli((215, 290), (202, 410), (302, 410), (315, 290)).reves()])
    G["&"] = (600, [bloque(0, 0, 470, H, (196, 196, 196, 196), derecha=[(338, 74, F)]), acostada(180, 320, 196, M), acostada(180, 320, 494, M), poli((420, 420), (600, 420), (470, H), (300, H))])

    # Acentos: el mismo corte, en chico y arriba.
    def agudo(x):
        return poli((x - 20, -60), (x + 40, -210), (x + 210, -210), (x + 90, -60))

    for nueva, base, x in (("\u00c1", "A", 200), ("\u00c9", "E", 170), ("\u00cd", "I", 60), ("\u00d3", "O", 200), ("\u00da", "U", 200)):
        G[nueva] = (G[base][0], G[base][1] + [agudo(x)])
    G["\u00d1"] = (G["N"][0], G["N"][1] + [bloque(116, -190, 496, -66, (62, 0, 62, 0))])
    G["\u00dc"] = (G["U"][0], G["U"][1] + [redondo(160, -128, 72), redondo(380, -128, 72)])
    return G


# Los pares que quedan flojos o pegados con el mismo aire de cada lado.
PARES = {
    "A": {"T": -70, "V": -66, "Y": -74, "W": -40, "O": -8, "C": -8, "U": -6},
    "C": {"O": -8, "T": -4},
    "D": {"A": -14, "V": -14, "Y": -24, ".": -20, ",": -20},
    "F": {"A": -56, ".": -150, ",": -150, "O": -14, "J": -60},
    "K": {"O": -22, "C": -22, "G": -22, "Y": -6},
    "L": {"T": -110, "V": -96, "Y": -110, "W": -60, "O": -20, "C": -20, "U": -8, "'": -150, "\u2019": -150, "1": -40, "7": -60},
    "O": {"A": -8, "V": -16, "Y": -26, "T": -12, "X": -16, ".": -16, ",": -16},
    "P": {"A": -64, ".": -160, ",": -160, "J": -60},
    "R": {"T": -14, "V": -14, "Y": -20},
    "T": {"A": -70, ".": -120, ",": -120, "O": -30, "C": -30, "G": -26, "J": -70, "-": -90, ":": -40, "S": -20, "R": -4},
    "V": {"A": -66, ".": -110, ",": -110, "O": -16, "E": -8, "-": -30},
    "W": {"A": -40, ".": -70, ",": -70, "O": -8},
    "X": {"O": -16, "C": -16},
    "Y": {"A": -74, ".": -130, ",": -130, "O": -26, "S": -20, "E": -10, "-": -60},
    "7": {"4": -40, ".": -90, ",": -90},
}
SIN_ACENTO = {"\u00c1": "A", "\u00d3": "O", "\u00da": "U"}

NOMBRES = {
    ".": "period", ",": "comma", ":": "colon", "\u00b7": "periodcentered", "!": "exclam", "?": "question",
    "\u00a1": "exclamdown", "\u00bf": "questiondown", "-": "hyphen", "+": "plus", "/": "slash", "'": "quotesingle",
    "\u2019": "quoteright", '"': "quotedbl", "(": "parenleft", ")": "parenright", "%": "percent", "#": "numbersign",
    "&": "ampersand", "\u00c1": "Aacute", "\u00c9": "Eacute", "\u00cd": "Iacute", "\u00d3": "Oacute", "\u00da": "Uacute",
    "\u00d1": "Ntilde", "\u00dc": "Udieresis",
    "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
}


def fundir(salida=SALIDA):
    G = letras()
    nombre = lambda c: NOMBRES.get(c, c)
    orden = [".notdef", "space"] + [nombre(c) for c in G]
    glifos, medidas, mapa = {}, {}, {32: "space", 160: "space"}
    vacio = TTGlyphPen(None).glyph()
    glifos[".notdef"], medidas[".notdef"] = vacio, (500, 0)
    glifos["space"], medidas["space"] = vacio, (210, 0)
    for c, (ancho, trazos) in G.items():
        pluma = TTGlyphPen(None)
        for t in trazos:
            t.mover(dx=AIRE).dibujar(pluma)
        glifo = pluma.glyph()
        if glifo.numberOfContours > 0:
            glifo.flags[0] |= 0x40  # los contornos se pisan (acentos, colas)
        glifos[nombre(c)] = glifo
        medidas[nombre(c)] = (ancho + 2 * AIRE, 0)
        mapa[ord(c)] = nombre(c)
        if c.lower() != c and len(c.lower()) == 1:
            mapa[ord(c.lower())] = nombre(c)

    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(orden)
    fb.setupCharacterMap(mapa)
    fb.setupGlyf(glifos)
    tabla = fb.font["glyf"]
    fb.setupHorizontalMetrics({n: (w, getattr(tabla[n], "xMin", 0) if tabla[n].numberOfContours else 0) for n, (w, _) in medidas.items()})
    fb.setupHorizontalHeader(ascent=920, descent=-BAJO)
    fb.setupNameTable({"familyName": "Sacabocado", "styleName": "Regular", "copyright": "Stellar Game Hub, MIT", "fullName": "Sacabocado", "psName": "Sacabocado-Regular", "version": "1.0"})
    fb.setupOS2(sTypoAscender=920, sTypoDescender=-BAJO, sTypoLineGap=0, usWinAscent=920, usWinDescent=BAJO, sCapHeight=H, sxHeight=H, usWeightClass=900, fsSelection=0xC0)
    fb.setupPost()
    fb.setupHead(unitsPerEm=1000)

    lineas = []
    for a, resto in PARES.items():
        primeras = [a] + [k for k, v in SIN_ACENTO.items() if v == a]
        for b, v in resto.items():
            segundas = [b] + ([] if v > -60 or b not in "O" else ["\u00d3"])
            for x in primeras:
                for y in segundas:
                    lineas.append(f"  pos {nombre(x)} {nombre(y)} {v};")
    addOpenTypeFeaturesFromString(fb.font, "feature kern {\n" + "\n".join(lineas) + "\n} kern;")
    fb.font.flavor = "woff2"
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    fb.save(salida)
    return salida


def muestra(png):
    from fontTools.ttLib import TTFont
    from PIL import Image, ImageDraw, ImageFont

    f = TTFont(SALIDA)
    f.flavor = None
    ttf = png + ".ttf"
    f.save(ttf)
    im = Image.new("RGB", (1500, 1180), "#b7ace8")
    d = ImageDraw.Draw(im)
    y = 20
    for tam, texto in (
        (118, "ABCDEFGHIJKLM"), (118, "NOPQRSTUVWXYZ"), (118, "0123456789 .,:!?"), (96, "\u00c1\u00c9\u00cd\u00d3\u00da\u00d1\u00dc \u00bf\u00a1 -+/'\"()%#&\u00b7"),
        (92, "AN ARCADE WITH NO COIN SLOT"), (92, "FICHINES SIN FICHAS"), (60, "Human vs Bots  Space Tokens  A Dark Room"),
        (40, "Daily challenge  Leaderboards  Library  Publish a game  1.208"), (26, "Daily challenge  Leaderboards  Library  Publish a game  1.208  Rompecabezas"),
        (18, "Daily challenge  Leaderboards  Library  Publish a game  1.208  Rompecabezas  Jugar  Play  \u00bfHiciste un juego?"),
    ):
        fuente = ImageFont.truetype(ttf, tam)
        d.text((20, y), texto, font=fuente, fill="#0f0f0f")
        y += int(tam * 1.12) + 12
    im.save(png)
    os.remove(ttf)


if __name__ == "__main__":
    print(fundir(), os.path.getsize(SALIDA), "bytes")
    if len(sys.argv) > 1:
        muestra(sys.argv[1])

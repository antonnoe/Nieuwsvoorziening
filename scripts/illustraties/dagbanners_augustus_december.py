# Dagbanners reeks B: augustus tot en met december (viewBox 0 0 904 200, PNG 1808 x 400), beeldbank Communities Abroad.
# Geen tekst, letters, cijfers, logo's of religieuze symbolen. Draaien: python3 dagbanners_augustus_december.py
# De hulpjes bovenaan (tot "eigen hulpjes") komen uit dagbanners_januari.py, zodat dit script op zichzelf staat.
import math
import re
from pathlib import Path
import xml.dom.minidom

import cairosvg
from PIL import Image

HIER = Path(__file__).resolve().parent
M, MD, W, B, L, I, G, GL, GR, ST, ZA, OK, HT = ("#800000", "#5c0000", "#faf7f4", "#efe8e1", "#e7dfd8", "#1f1a18",
    "#2f6b3a", "#3d7a47", "#6f6660", "#c9b8a8", "#e3d6c6", "#e3c26b", "#a89a88")
LU, SN, WA, NA = "#dce6ee", "#f7f9fa", "#b9cedb", "#2b3a55"  # winterlucht, sneeuw, water, avond
GO, GOD = "#d9a441", "#b87a2b"  # bladerdeeg
ROOD, BL, DR = "#ae1c28", "#0055a4", "#c8102e"  # vlagkleuren
NS = 'stroke="none"'


def n(v): return f"{v:.1f}".rstrip("0").rstrip(".") if isinstance(v, float) else str(v)
def r(x, y, w, h, f, rx=0, ex=""): return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"' + (f' rx="{rx}"' if rx else "") + f' fill="{f}" {ex}/>'
def p(d, f, ex=""): return f'<path d="{d}" fill="{f}" {ex}/>'
def c(x, y, q, f, ex=""): return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(q)}" fill="{f}" {ex}/>'
def e(x, y, a, b, f, ex=""): return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{n(a)}" ry="{n(b)}" fill="{f}" {ex}/>'
def lijn(d, col=I, w=2, ex=""): return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" {ex}/>'
def g(x, y, s, d, spiegel=False, rot=0):
    ro = f" rotate({rot})" if rot else ""
    return f'<g transform="translate({n(x)} {n(y)}){ro} scale({-s if spiegel else s} {s})" stroke-width="{n(round(2/s, 2))}">{d}</g>'
def pt(ps): return "M" + " L".join(f"{n(float(a))} {n(float(b))}" for a, b in ps)
def lucht(f): return r(0, 0, 904, 200, f, 0, NS)
def grond(y, f): return p(f"M-6 {y} H910 V206 H-6 Z", f)


def fig(x, y, h, f=I):
    """Gezichtsloos silhouet, totale hoogte h, voeten op y."""
    q = h / 194
    b = 150 * q
    return (p(f"M{n(x-30*q)} {n(y-b+8*q)} q{n(30*q)} {n(-18*q)} {n(60*q)} 0 l{n(10*q)} {n(b-8*q)} h{n(-80*q)} z", f)
            + c(x, y - b - 20 * q, 23 * q, f))


def den(x, y, h, f=G, sneeuw=True):
    w = h * .52
    d = r(x - h * .04, y - h * .12, h * .08, h * .12, HT)
    d += p(f"M{n(x)} {n(y-h)} L{n(x+w*.3)} {n(y-h*.66)} H{n(x+w*.17)} L{n(x+w*.42)} {n(y-h*.38)} H{n(x+w*.25)} L{n(x+w*.55)} {n(y-h*.1)} H{n(x-w*.55)} L{n(x-w*.25)} {n(y-h*.38)} H{n(x-w*.42)} L{n(x-w*.17)} {n(y-h*.66)} H{n(x-w*.3)} Z", f)
    if sneeuw:
        d += p(f"M{n(x)} {n(y-h)} L{n(x+w*.17)} {n(y-h*.8)} L{n(x+w*.05)} {n(y-h*.76)} L{n(x-w*.05)} {n(y-h*.8)} L{n(x-w*.17)} {n(y-h*.79)} Z", SN)
    return d


def kaal(x, y, h):
    """Kale winterboom."""
    q = h / 100
    d = (f"M{n(x)} {n(y)} V{n(y-62*q)} M{n(x)} {n(y-36*q)} L{n(x-24*q)} {n(y-70*q)} M{n(x)} {n(y-44*q)} L{n(x+24*q)} {n(y-78*q)} "
         f"M{n(x)} {n(y-60*q)} L{n(x-10*q)} {n(y-98*q)} M{n(x)} {n(y-60*q)} L{n(x+8*q)} {n(y-94*q)} M{n(x-14*q)} {n(y-56*q)} L{n(x-32*q)} {n(y-62*q)} M{n(x+14*q)} {n(y-63*q)} L{n(x+32*q)} {n(y-66*q)}")
    return lijn(d, I, n(7 * q)) + lijn(d, HT, n(max(7 * q - 3, 1)))


def huis(x, y, w, h, dak=M, muur=ZA, luik=G, nok=30, ramen=2, deur=True):
    d = r(x, y - h, w, h, muur) + p(f"M{n(x-6)} {n(y-h)} L{n(x+10)} {n(y-h-nok)} H{n(x+w-10)} L{n(x+w+6)} {n(y-h)} Z", dak)
    stap = w / ramen
    for i in range(ramen):
        a = x + stap * (i + .5) - 7
        d += r(a - 6, y - h + 12, 26, 19, luik) + r(a, y - h + 12, 14, 19, GR)
    if deur:
        d += r(x + w / 2 - 7, y - 24, 14, 24, HT)
    return d


def kind(x, y, h, f, tas):
    q = h / 100
    return (r(x - 11 * q, y - 22 * q, 8 * q, 22 * q, I) + r(x + 3 * q, y - 22 * q, 8 * q, 22 * q, I)
            + r(x - 29 * q, y - 68 * q, 19 * q, 34 * q, tas, 4) + lijn(f"M{n(x-27*q)} {n(y-46*q)} h{n(15*q)}", I, 1.4)
            + p(f"M{n(x-12*q)} {n(y-68*q)} q{n(12*q)} {n(-10*q)} {n(24*q)} 0 l{n(4*q)} {n(50*q)} h{n(-32*q)} Z", f)
            + c(x, y - 84 * q, 15 * q, f))


def eik(x, y, q=1.0):
    s = p("M-14 0 Q-8 -40 -12 -78 H14 Q8 -40 16 0 Z", HT)
    s += p("M-58 -84 Q-78 -108 -50 -122 Q-46 -150 -14 -146 Q10 -164 32 -144 Q62 -142 58 -114 Q76 -92 50 -80 Q30 -62 4 -74 Q-30 -62 -58 -84 Z", "#a8803f")
    return g(x, y, q, s + lijn("M-34 -108 q8 -8 16 0 M10 -124 q8 -8 16 0 M20 -94 q8 -8 16 0 M-14 -90 q8 -8 16 0", GOD, 3))


def hond():
    f, o = "#d8b98c", "#a9783f"
    s = p("M44 -8 Q82 -4 82 -40 Q76 -52 70 -42 Q70 -22 42 -26 Z", f)
    s += p("M-18 -84 Q-28 -52 -18 -14 L-16 0 H50 Q66 -30 44 -62 Q34 -80 20 -92 Z", f)
    s += e(36, -25, 26, 25, f) + r(12, -11, 42, 11, f, 5)
    s += r(-20, -52, 16, 50, f, 6) + r(-30, -11, 27, 11, f, 5)
    s += p("M-24 -84 Q0 -70 24 -88 L22 -98 Q0 -82 -22 -94 Z", M) + c(-4, -78, 5, OK)
    s += p("M-26 -124 Q-20 -142 4 -140 Q30 -136 28 -108 Q26 -88 0 -86 H-40 Q-54 -88 -52 -102 Q-50 -112 -30 -113 Z", f)
    s += e(-51, -105, 7, 6, I) + c(-18, -118, 3.4, I) + lijn("M-46 -93 q10 4 18 -1", I, 2)
    s += p("M4 -132 Q30 -132 30 -102 Q28 -80 14 -84 Q0 -92 4 -132 Z", o)
    s += lijn("M-14 -62 q6 -5 11 0 M6 -58 q6 -5 11 0 M-10 -134 q6 -5 11 0 M28 -34 q7 -6 13 0 M34 -18 q7 -6 13 0 M12 -40 q6 -5 11 0", o, 2.4)
    return s


def glas(x, y):
    return (p(f"M{x-20} {y-66} H{x+20} Q{x+24} {y-26} {x} {y-24} Q{x-24} {y-26} {x-20} {y-66} Z", W) + p(f"M{x-21} {y-50} H{x+21} Q{x+20} {y-26} {x} {y-24} Q{x-20} {y-26} {x-21} {y-50} Z", M)
            + lijn(f"M{x} {y-24} V{y-3}", I, 5) + e(x, y - 2, 15, 4, W))


def tas(x, y, w, h, f, band):
    return lijn(f"M{n(x+w*.3)} {y-h} q0 {n(-h*.32)} {n(w*.2)} {n(-h*.32)} t{n(w*.2)} {n(h*.32)}", I, 2.6) + p(f"M{x} {y-h} H{x+w} L{x+w-3} {y} H{x+3} Z", f) + p(f"M{n(x+1)} {n(y-h*.62)} H{n(x+w-1)} L{n(x+w-2)} {n(y-h*.36)} H{n(x+2)} Z", band, 'stroke-width="1.4"')


# ================================================================== eigen hulpjes
HO, HOD, AA, HU = "#d8b98c", "#a9783f", "#7a5a43", "#b07b45"  # hond, hondvlek, aarde, licht hout
HERFST = ("#c8762e", OK, M, "#a8803f")
GRAS, HEU = "#a9bf9c", "#c9d6c4"
DRUIF = "#5b2447"


def arm(d, f, w=8): return lijn(d, I, w + 4) + lijn(d, f, w)
def veel(ps, fn): return "".join(fn(*q) for q in ps)


def huisje(x, y, w, h, dak, muur, raam, nok, ramen=2):
    """Klein huis in de verte, ramen passend bij de maat."""
    s = r(x, y - h, w, h, muur) + p(f"M{x-5} {y-h} L{x+9} {y-h-nok} H{x+w-9} L{x+w+5} {y-h} Z", dak)
    b = w / (ramen * 2 + 1)
    return s + "".join(r(x + b * (2 * i + 1), y - h * .72, b, h * .42, raam, 0, 'stroke-width="1.5"') for i in range(ramen))


def ster(x, y, q, f=OK, rot=0, ex=""):
    ps = []
    for i in range(10):
        a, k = math.radians(rot - 90 + i * 36), q if i % 2 == 0 else q * .45
        ps.append((x + k * math.cos(a), y + k * math.sin(a)))
    return p(pt(ps) + " Z", f, ex)


def blad(x, y, f, s=1.0):
    return p(f"M{n(x)} {n(y)} q{n(6*s)} {n(-8*s)} {n(13*s)} 0 q{n(-7*s)} {n(7*s)} {n(-13*s)} 0 Z", f, 'stroke-width="1.3"')


def hoed(x, y, h, f=OK, band=M):
    """Strohoed op het hoofd van fig(x, y, h)."""
    q = h / 194
    t = y - 182 * q
    return p(f"M{n(x-17*q)} {n(t)} Q{n(x-16*q)} {n(t-24*q)} {n(x)} {n(t-24*q)} Q{n(x+16*q)} {n(t-24*q)} {n(x+17*q)} {n(t)} Z", f) + e(x, t, 38 * q, 7 * q, f) + lijn(f"M{n(x-16*q)} {n(t-6*q)} H{n(x+16*q)}", band, 2.6)


def kat(x, y, q=1.0, f=I, spiegel=False, oog=OK):
    s = arm("M16 -6 Q40 -4 36 -26 Q34 -36 42 -40", f, 5)
    s += p("M-16 0 Q-20 -30 -8 -42 H8 Q24 -26 20 0 Z", f)
    s += p("M-18 -44 L-17 -68 L-7 -60 H5 L15 -68 L16 -44 Q0 -28 -18 -44 Z", f)
    s += e(-8, -49, 3, 3.6, oog, NS) + e(6, -49, 3, 3.6, oog, NS)
    return g(x, y, q, s, spiegel)


def paard(f=W, band=M, manen=ST):
    """Paard naar links, hoeven op y 0, schoft op -80."""
    s = p("M50 -70 Q74 -66 68 -20 Q58 -26 54 -44 Q52 -58 44 -62 Z", manen)
    for d in ("M-24 -44 L-40 -30 L-34 -8", "M36 -44 L46 -24 L40 -4"):
        s += arm(d, ST, 7)
    for d in ("M-28 -44 L-28 -22 L-30 -4", "M44 -46 L54 -26 L56 -4"):
        s += arm(d, f, 8)
    s += "".join(r(a, b, 13, 7, I, 2) for a, b in ((-37, -6), (49, -6), (33, -6), (-41, -10)))
    s += p("M-54 -112 L-84 -88 Q-91 -80 -84 -75 L-76 -74 L-56 -86 Q-48 -72 -48 -58 Q-46 -36 -30 -34 Q6 -26 34 -36 Q58 -42 56 -62 Q52 -80 34 -80 Q8 -74 -12 -78 Q-26 -84 -34 -106 Q-42 -116 -54 -112 Z", f)
    s += p("M-50 -114 L-46 -126 L-40 -112 Z", f) + p("M-46 -114 Q-28 -118 -22 -98 Q-16 -86 -6 -78 Q-22 -78 -30 -92 Q-36 -106 -46 -114 Z", manen)
    s += c(-62, -98, 2.6, I) + lijn("M-74 -96 L-68 -78 M-68 -86 L-48 -104", band, 3)
    return s + lijn("M-42 -72 Q-20 -62 -8 -78 M-10 -76 V-31", band, 4)


# ------------------------------------------------------------------ 1
def vallende():
    d = [lucht(NA), r(0, 96, 904, 60, "#3d4f70", 0, NS), r(0, 74, 904, 24, "#334463", 0, NS)]
    for i in range(46):
        x, y = (i * 137 + 20) % 904, (i * 53 + 9) % 104
        d.append(c(x, y, (1.2, 1.8, 1.4)[i % 3], W, NS))
    for x, y, q, l in ((352, 62, 13, 150), (590, 42, 19, 200), (822, 66, 14, 140), (176, 82, 8, 74)):
        ux, uy = .93, -.37
        a, b = -uy * q * .55, ux * q * .55
        d.append(p(f"M{n(x+a)} {n(y+b)} L{n(x+ux*l)} {n(y+uy*l)} L{n(x-a)} {n(y-b)} Z", "#f3e3ae", NS + ' opacity=".55"') + ster(x, y, q, OK, 14))
    d.append(p("M-6 138 Q130 104 300 132 T640 126 T910 118 V206 H-6 Z", "#24402f"))
    d.append(huisje(60, 134, 44, 22, I, "#4a4440", OK, 14) + huisje(112, 132, 28, 18, I, "#4a4440", OK, 12, 1))
    d.append(p("M-6 160 Q200 142 470 154 T910 150 V206 H-6 Z", G))
    d.append(lijn("M40 178 l4 -8 l4 8 M150 186 l4 -8 l4 8 M232 172 l4 -8 l4 8 M880 188 l4 -8 l4 8", GL, 2.4))
    # deken
    d.append(p("M404 162 H748 L786 194 H366 Z", M) + "".join(p(f"M{430+i*58} 162 h24 L{n(424+i*72.+0)} 194 h-28 Z", W, NS) for i in range(6)) + p("M404 162 H748 L786 194 H366 Z", "none"))
    # twee mensen op de rug gezien, wijzend
    def zit(x, f, s):
        return p(f"M{x-34} 184 Q{x-36} 152 {x-20} 126 Q{x} 112 {x+20} 126 Q{x+36} 152 {x+34} 184 Q{x} 192 {x-34} 184 Z", f) + c(x, 100, 16, f)
    d.append(zit(500, OK, 0) + zit(566, "#c4545c", 0))
    d.append(arm("M582 134 L612 106 L620 74", "#c4545c", 9) + arm("M514 134 Q536 146 552 138", OK, 9))
    # mand met fles
    d.append(r(414, 146, 9, 24, G, 2) + p("M396 160 H442 L438 184 H400 Z", HU) + lijn("M400 168 H438 M401 176 H437", "#7d5229", 1.8) + lijn("M400 160 Q419 132 438 160", I, 2.4))
    # slapende hond
    d.append(g(690, 184, 1.0, p("M-44 -2 Q-54 -36 -10 -42 Q46 -44 48 -14 Q48 0 36 0 H-36 Z", HO) + arm("M44 -8 Q58 2 28 0 H4", HO, 7) + p("M14 0 Q8 -26 34 -26", "none")
                + p("M-66 -4 Q-70 -22 -50 -30 Q-28 -34 -22 -16 Q-20 0 -34 0 H-58 Q-64 0 -66 -4 Z", HO) + e(-65, -10, 5, 4.5, I) + p("M-38 -30 Q-18 -30 -20 -6 Q-32 -4 -38 -30 Z", HOD) + lijn("M-54 -18 q5 5 10 0", I, 2.4) + lijn("M-6 -34 q6 -4 11 0 M12 -34 q6 -4 11 0", HOD, 2.2)))
    return d


# ------------------------------------------------------------------ 2
def parasol(x, y, w, h, f1, f2, voet):
    s = r(x - 3, y, 6, voet - y, W)
    k = 6
    b = lambda i: x - w + 2 * w * i / k
    for i in range(k):
        s += p(f"M{x} {y-h} Q{n(x+(b(i)-x)*.85)} {n(y-h*.8)} {n(b(i))} {y} Q{n((b(i)+b(i+1))/2)} {y-9} {n(b(i+1))} {y} Q{n(x+(b(i+1)-x)*.85)} {n(y-h*.8)} {x} {y-h} Z", f1 if i % 2 else f2, 'stroke-width="1.6"')
    return s + c(x, y - h - 3, 4, OK)


def ligstoel(x, y, stof, f, extra=""):
    s = lijn("M-46 0 L46 -66 M34 0 L-26 -40", I, 7) + lijn("M-46 0 L46 -66 M34 0 L-26 -40", HU, 3.4)
    s += p("M-34 -36 Q-6 2 44 -68 L52 -62 Q4 12 -40 -30 Z", stof)
    s += arm("M2 -22 L-36 -42 L-52 -4", f, 10) + p("M-8 -20 Q0 -10 14 -20 L42 -54 Q34 -68 22 -60 Z", f) + c(40, -76, 14, f)
    return g(x, y, 1, s + extra)


def frietje(x, y, l, rot): return f'<rect x="{x}" y="{y}" width="6" height="{l}" rx="1" fill="#f0c94a" stroke-width="1.6" transform="rotate({rot} {x+3} {y+l})"/>'


def strand():
    d = [lucht("#cfe4ee"), c(120, 46, 23, OK)]
    d.append(r(0, 84, 904, 50, "#8fb9cc", 0, NS) + lijn("M-6 84 H910", I, 2) + p("M-6 128 Q60 118 120 126 T260 124 T420 126 T600 122 T760 126 T910 122 V206 H-6 Z", "#ecd9b0"))
    d.append(lijn("M20 100 q10 -6 20 0 t20 0 M170 108 q10 -6 20 0 t20 0 M560 102 q10 -6 20 0 t20 0 M690 96 q10 -6 20 0 t20 0", W, 2.6))
    d.append(p("M206 80 H256 L248 92 H214 Z", M) + p("M229 34 V78 H206 Z", W) + p("M233 42 V78 H252 Z", OK) + lijn("M231 30 V80", I, 2.4))
    d.append(parasol(338, 78, 62, 44, OK, W, 160) + parasol(536, 66, 98, 58, M, W, 184))
    d.append(ligstoel(338, 172, G, I))
    # hoofdstoel met ijsje
    ijs = arm("M18 -48 L-8 -40 L-24 -58", G, 8) + p("M-34 -70 H-16 L-25 -44 Z", HU) + c(-25, -76, 11, W) + c(-25, -90, 8, "#d98a94")
    d.append(g(546, 188, 1.08, ligstoel(0, 0, OK, G, ijs)))
    # puntzak friet in het zand
    d.append(e(672, 188, 34, 6, "#d6bf8f", NS))
    d.append("".join(frietje(x, y, 40, a) for x, y, a in ((652, 108, -16), (661, 100, -8), (670, 98, 2), (679, 104, 10), (687, 110, 18), (656, 116, -4), (675, 114, 5))))
    d.append(p("M646 142 Q672 150 698 142 L684 190 H662 Z", W) + p("M650 156 Q672 163 694 156 L690 169 Q672 175 654 169 Z", M, NS) + p("M646 142 Q672 150 698 142 L684 190 H662 Z", "none"))
    # meeuw met buit
    m = lijn("M0 -30 V-2 M18 -32 V-2 M-12 0 H4 M6 0 H22", I, 7) + lijn("M0 -30 V-2 M18 -32 V-2 M-12 0 H4 M6 0 H22", "#e08a2e", 3.4)
    m += p("M50 -52 L92 -50 L88 -40 L48 -38 Z", I)
    m += p("M-40 -96 Q-40 -114 -22 -114 Q-4 -114 -4 -96 Q-2 -78 16 -74 L70 -54 L44 -42 Q22 -26 -6 -28 Q-34 -32 -36 -62 Q-34 -78 -40 -96 Z", W)
    m += p("M-6 -66 Q22 -78 78 -50 Q44 -38 14 -42 Q-8 -48 -6 -66 Z", "#9aa7ae") + lijn("M8 -56 Q30 -60 50 -52", W, 2.4)
    m += '<rect x="-78" y="-97" width="42" height="8" rx="1" fill="#f0c94a" transform="rotate(14 -57 -93)"/>'
    m += p("M-38 -104 Q-58 -104 -64 -90 L-58 -92 L-38 -94 Z", "#e08a2e") + p("M-38 -94 L-58 -88 Q-52 -83 -36 -87 Z", "#e08a2e")
    m += c(-25, -100, 3.4, I) + lijn("M-33 -108 L-20 -105", I, 2.6)
    d.append(g(796, 190, 1.24, m))
    return d


# ------------------------------------------------------------------ 3
def rentree():
    d = [lucht(LU), p("M-6 140 Q120 108 260 132 T560 126 T910 122 V206 H-6 Z", HEU)]
    d.append(eik(96, 162, .92) + grond(160, B))
    # school, rechts
    d.append(r(486, 66, 440, 96, W) + p("M476 66 L500 28 H910 V66 Z", M))
    d.append(p("M640 162 V50 L700 6 L760 50 V162 Z", ZA) + p("M628 56 L700 2 L772 56 L764 66 L700 18 L636 66 Z", M))
    d.append(p("M672 162 V104 Q700 82 728 104 V162 Z", OK) + p("M672 162 V104 L656 112 V170 Z", G) + p("M728 162 V104 L744 112 V170 Z", G))
    d.append(r(690, 34, 20, 20, HU, 3) + p("M692 50 Q692 40 700 40 Q708 40 708 50 Z", OK) + c(700, 53, 2.6, I))
    for x in (510, 570, 790, 850):
        d.append(r(x, 82, 40, 46, WA) + lijn(f"M{x+20} 82 v46 M{x} 104 h40", W, 2.4) + r(x, 82, 40, 46, "none") + r(x - 3, 128, 46, 5, HT))
    # hek
    d.append(r(-6, 138, 300, 5, G, 0, 'stroke-width="1.4"') + r(-6, 170, 300, 5, G, 0, 'stroke-width="1.4"') + "".join(r(x, 130, 4, 52, G, 0, 'stroke-width="1.2"') for x in range(2, 290, 18)))
    d.append(r(288, 112, 16, 74, ZA) + r(284, 105, 24, 8, M))
    # hond met zucht
    h = hond().replace("M-46 -93 q10 4 18 -1", "M-46 -91 q9 -6 18 2") + p("M-24 -118 Q-18 -127 -12 -118 Z", HO) + lijn("M-27 -133 L-14 -128", I, 2.6)
    d.append(g(362, 192, .94, h, True))
    d.append(p("M436 92 q-10 -2 -8 -11 q3 -9 13 -6 q6 -10 17 -4 q12 0 9 12 q-3 9 -12 7 q-9 7 -19 2 Z", W, 'stroke-width="1.6"') + c(424, 100, 3.4, W, 'stroke-width="1.4"'))
    # kinderen, elk met een grote nieuwe rugzak, lopend naar de deur
    def loper(x, y, h, f, tas_, spiegel=False, zwaai=False):
        s = arm("M-6 -26 L-14 0", I, 6) + arm("M6 -26 L16 0", I, 6)
        s += p("M-12 -70 Q0 -80 12 -70 L18 -24 H-18 Z", f) + c(1, -88, 16, f)
        s += r(-40, -76, 29, 44, tas_, 7) + r(-37, -54, 19, 17, W, 3, 'stroke-width="1.5"') + lijn("M-30 -76 q4 -8 9 0", I, 2.4)
        s += arm("M6 -62 L22 -78 L26 -96" if zwaai else "M6 -62 L20 -46", f, 6)
        return g(x, y, h / 104, s, spiegel)
    d.append(loper(526, 192, 98, M, OK, False, True) + loper(606, 194, 84, G, "#c4545c") + loper(800, 192, 100, GR, G, True, True) + loper(866, 194, 86, OK, M, True))
    d.append(veel(((150, 100, 0), (196, 60, 1), (252, 92, 2), (330, 44, 0), (456, 60, 3), (420, 30, 1), (120, 192, 2), (226, 190, 0), (300, 194, 1), (450, 184, 2), (694, 186, 0), (738, 194, 1)), lambda x, y, k: blad(x, y, HERFST[k], 1.1)))
    return d


# ------------------------------------------------------------------ 4
def tros(x, y, q, f=DRUIF):
    s = "".join(c(a, b, 6.4, f, 'stroke-width="1.5"') for a, b in ((-10, 0), (0, 0), (10, 0), (-5, 9), (5, 9), (0, 18)))
    return g(x, y, q, s)


def wijnstok(x, y, q):
    s = lijn("M0 0 Q-5 -20 1 -44", I, 10) + lijn("M0 0 Q-5 -20 1 -44", AA, 6)
    s += p("M-36 -40 Q-46 -58 -30 -66 Q-24 -84 -4 -78 Q14 -88 26 -72 Q44 -66 36 -48 Q36 -34 18 -36 Q0 -28 -14 -36 Q-30 -30 -36 -40 Z", GL)
    s += lijn("M-24 -54 q8 -8 14 0 M2 -66 q8 -8 14 0 M14 -48 q8 -8 14 0", G, 2.6)
    return g(x, y, q, s) + tros(x - 13 * q, y - 38 * q, .78 * q) + tros(x + 14 * q, y - 36 * q, .78 * q)


def mand(x, y, w, h):
    s = p(f"M{x-w/2} {y-h} H{x+w/2} L{x+w/2-w*.1} {y} H{x-w/2+w*.1} Z", OK)
    s += lijn(" ".join(f"M{n(x-w/2+w*.035+k*w*.03)} {n(y-h+(k+1)*h/4)} H{n(x+w/2-w*.035-k*w*.03)}" for k in range(3)), GOD, 2.4)
    s += lijn(" ".join(f"M{n(x-w*.42+i*w*.14)} {y-h} L{n(x-w*.35+i*w*.117)} {y}" for i in range(7)), GOD, 2.2)
    return s + r(x - w / 2 - 5, y - h - 7, w + 10, 12, OK, 6)


def druivenoogst():
    d = [lucht("#e9e6d4"), c(96, 44, 22, OK)]
    d.append(p("M-6 108 Q130 58 310 94 T640 82 T910 88 V206 H-6 Z", HEU))
    d.append("".join(lijn(f"M{16+i*40} {100-i*3} L{-26+i*32} 136", GL, 5, 'stroke-dasharray="7 5"') for i in range(7)))
    d.append(huisje(196, 84, 48, 24, M, W, GR, 16))
    d.append(p("M-6 138 Q300 126 910 136 V206 H-6 Z", "#cdb48c"))
    d.append("".join(wijnstok(x, 166, .82) for x in (22, 88, 154, 220)))
    kar = []
    # trekkertje met kar vol druiven, rechts
    kar.append(p("M716 112 Q720 84 742 88 Q754 68 776 80 Q800 66 812 86 Q838 84 838 112 Z", DRUIF) + "".join(c(x, y, 6, DRUIF, 'stroke-width="1.4"') for x, y in ((736, 100), (750, 92), (766, 98), (780, 88), (796, 98), (812, 96), (824, 104), (758, 108), (786, 108))))
    kar.append(p("M704 110 H850 L840 160 H716 Z", HU) + lijn("M708 126 H846 M712 143 H843", "#7d5229", 2.2))
    kar.append(c(744, 172, 19, I) + c(744, 172, 9, ST) + c(812, 172, 19, I) + c(812, 172, 9, ST))
    d.append(lijn("M744 158 H790", I, 6) + f'<g transform="translate(76 4)">' + "".join(kar) + "</g>")
    # trekkertje
    d.append(g(712, 194, 1.12, r(-46, -86, 7, 28, GR, 2) + c(-42, -96, 5, W) + c(-32, -106, 7, W) + p("M-62 -26 V-50 Q-60 -60 -46 -60 H-6 V-26 Z", M) + lijn("M-54 -50 V-34 M-46 -50 V-34 M-38 -50 V-34", OK, 2.4)
               + p("M-10 -22 V-94 H36 L42 -22 Z", M) + r(-4, -86, 34, 36, LU) + p("M2 -50 Q2 -64 13 -64 Q24 -64 24 -50 Z", I, NS) + c(13, -71, 8, I, NS) + r(-18, -101, 64, 9, MD, 3) + c(-42, -15, 15, I) + c(-42, -15, 7, OK) + c(18, -25, 25, I) + c(18, -25, 12, OK)))
    d.append(wijnstok(348, 186, 1.18))
    # plukkers
    d.append(arm("M426 104 L396 118 L376 132", M, 9) + fig(430, 192, 138, M) + hoed(430, 192, 138))
    d.append(fig(584, 192, 130, G) + hoed(584, 192, 130, OK, G) + arm("M572 108 L548 116 L530 96", G, 9) + tros(528, 98, 1.05))
    # volle mand vooraan
    d.append("".join(tros(x, y, 1.15) for x, y in ((476, 130), (502, 122), (528, 130), (489, 138), (515, 138))) + mand(502, 194, 92, 42))
    d.append(p("M470 128 q-16 -8 -12 -18 q14 -2 18 12 Z", GL) + p("M534 126 q16 -8 12 -18 q-14 -2 -18 12 Z", GL))
    return d


# ------------------------------------------------------------------ 5
def rommelmarkt():
    d = [lucht(LU), r(-6, 44, 246, 118, ZA) + p("M-6 44 L6 14 H224 L246 44 Z", GR)]
    for x in (30, 100, 170):
        d.append(r(x - 11, 66, 11, 40, G) + r(x + 24, 66, 11, 40, G) + r(x, 66, 24, 40, LU) + lijn(f"M{x+12} 66 v40", I, 1.6))
    d.append(p("M240 162 V92 Q500 72 910 88 V162 Z", HEU) + grond(160, B) + lijn("M-6 188 H910", ST, 2))
    # kraam
    d.append(r(384, 40, 7, 130, HT) + r(716, 40, 7, 130, HT))
    k, w = 12, 30
    d.append("".join(p(f"M{390+i*27} 8 h27 L{373+(i+1)*w+3} 44 q{-w/2} 15 {-w} 0 Z", M if i % 2 == 0 else W, 'stroke-width="1.6"') for i in range(k)))
    d.append(p("M370 122 H738 L744 184 H364 Z", G) + r(362, 114, 384, 11, HU, 2))
    # lamp
    d.append(r(426, 82, 6, 26, OK) + e(429, 112, 18, 5, OK) + p("M404 86 L416 52 H442 L454 86 Z", W) + lijn("M410 78 H448", M, 3))
    # oude radio
    d.append(p("M478 114 V74 Q478 60 494 60 H562 Q578 60 578 74 V114 Z", HU) + c(506, 87, 18, ZA) + lijn("M492 80 h28 M490 87 h32 M492 94 h28", GR, 2) + r(534, 70, 34, 16, "#f3e3ae", 2) + lijn("M556 71 v14", M, 2.4) + c(541, 100, 6, I) + c(561, 100, 6, I) + lijn("M566 60 L580 47", I, 2.4))
    # verkoper steekt zijn hand op (te weinig), vaas
    d.append(p("M608 114 Q606 92 620 88 H640 Q654 92 652 114 Z", GR) + c(630, 74, 13, GR) + arm("M648 98 L664 94 L664 76", GR, 7) + arm("M612 98 L600 106 L612 112", GR, 7) + p("M615 68 Q618 57 632 59 Q646 60 646 68 L654 71 H616 Z", M))
    d.append(p("M686 114 Q672 96 690 84 V74 H704 V84 Q718 96 706 114 Z", BL) + lijn("M680 98 Q696 106 711 98", W, 3))
    # stoel met kat erop
    d.append(lijn("M792 146 V188 M850 146 V188 M850 146 V72 M798 146 V72", I, 9) + lijn("M792 146 V188 M850 146 V188 M850 146 V72 M798 146 V72", HU, 5) + r(794, 74, 60, 14, HU, 5) + r(794, 100, 60, 8, HU, 3))
    d.append(p("M784 138 H858 L862 150 H780 Z", OK) + kat(822, 140, 1.02, GR))
    # onderhandelaars: aanbod en afwijzing
    d.append(arm("M298 108 L330 100 L346 84", M, 9) + fig(286, 194, 136, M) + hoed(286, 194, 136, W, I) + c(350, 78, 9, OK) + c(350, 78, 5, "#f3e3ae", NS))
    d.append(tas(236, 190, 30, 36, OK, G))
    return d


# ------------------------------------------------------------------ 6
def kasteel_toren(x, w, top, voet, dak):
    s = r(x, top, w, voet - top, ZA) + p(f"M{x-7} {top} L{x+w/2} {top-dak} L{x+w+7} {top} Z", M) + lijn(f"M{x+w/2} {top-dak} v-9", I, 2.4)
    return s + r(x - 3, top, w + 6, 8, ST)


def monumentendagen():
    d = [lucht(LU), p("M-6 124 Q160 84 340 112 T910 104 V206 H-6 Z", HEU), p("M-6 156 Q300 146 910 152 V206 H-6 Z", GRAS)]
    d.append(den(60, 154, 60, G, False) + den(104, 158, 78, G, False) + den(160, 154, 50, G, False))
    d.append(r(470, 76, 372, 88, W) + p("M470 76 L490 44 H822 L842 76 Z", GR))
    for x in (536, 566, 742, 772):
        d.append(r(x, 92, 15, 24, "#6d8194") + lijn(f"M{x+7.5} 92 v24", W, 1.8))
    for x in (548, 760):
        d.append(p(f"M{x-4} 68 V50 L{x+8} 38 L{x+20} 50 V68 Z", ZA) + r(x + 3, 54, 10, 14, "#6d8194"))
    d.append(kasteel_toren(446, 58, 62, 166, 50) + kasteel_toren(810, 62, 62, 166, 50))
    d.append(r(468, 84, 14, 24, "#6d8194"))
    # poortgebouw
    d.append(r(606, 48, 112, 118, ZA) + "".join(r(x, 36, 16, 14, ZA) for x in (606, 630, 654, 678, 702)) + lijn("M622 64 h16 M690 74 h14 M616 90 h12 M696 98 h14", ST, 2.6))
    d.append(p("M628 166 V108 Q662 72 696 108 V166 Z", "#f7dc8a") + p("M628 166 V108 L604 118 V178 Z", HU) + p("M696 166 V108 L720 118 V178 Z", HU) + lijn("M604 134 L628 126 M604 160 L628 150 M720 134 L696 126 M720 160 L696 150", I, 3))
    d.append(lijn("M662 36 V4", I, 3) + r(662, 4, 14, 22, BL, 0, NS) + r(676, 4, 14, 22, W, 0, NS) + r(690, 4, 14, 22, ROOD, 0, NS) + r(662, 4, 42, 22, "none", 0, 'stroke-width="1.6"'))
    # spook zwaait uit de toren
    d.append(p("M822 128 V96 Q841 74 860 96 V128 Z", NA) + p("M829 126 V104 Q830 90 841 90 Q853 90 854 104 V126 Z", W, 'stroke-width="1.6"') + arm("M852 108 L868 98 L872 86", W, 4) + c(837, 103, 2.2, I) + c(846, 103, 2.2, I) + e(841.5, 111, 2.4, 3.2, I) + r(818, 126, 46, 6, ST))
    # pad en rij
    d.append(p("M604 178 L628 166 H696 L720 178 Q640 206 560 206 H100 Q240 172 604 176 Z", B))
    for x, y, h, f, hd in ((262, 194, 82, M, 0), (306, 194, 58, OK, 0), (344, 194, 86, GR, 1), (392, 193, 80, G, 0), (488, 191, 78, M, 1), (530, 189, 54, G, 0), (568, 187, 76, OK, 0), (660, 176, 60, M, 0)):
        d.append(fig(x, y, h, f) + (hoed(x, y, h) if hd else ""))
    d.append(lijn("M402 162 Q420 172 440 166", I, 2) + g(440, 194, .36, hond(), True))
    return d


# ------------------------------------------------------------------ 7
def wiel(x, y, q):
    s = c(x, y, q, "none", f'stroke-width="9"') + c(x, y, q, "none", f'stroke="{OK}" stroke-width="5"')
    s += lijn(" ".join(f"M{x} {y} L{n(x+(q-3)*math.cos(math.radians(a)))} {n(y+(q-3)*math.sin(math.radians(a)))}" for a in range(0, 360, 45)), GOD, 3.4)
    return s + c(x, y, 6, M)


def prinsjesdag():
    d = [lucht(LU), p("M-6 122 V70 H40 V58 H84 V74 H150 L176 48 L202 74 H280 V64 H330 V122 Z", "#d3cbc2", NS)]
    d.append("".join(r(x, 86, 9, 15, "#e8e2da", 0, NS) for x in range(8, 320, 26)))
    d.append("".join(eik(x, 150, .62) for x in (350, 452, 560, 824)))
    d.append(grond(148, B) + lijn("M-6 184 H910", ST, 2))
    # vlag
    d.append(r(97, 8, 6, 178, W) + c(100, 6, 5, OK) + r(103, 14, 108, 21, ROOD, 0, NS) + r(103, 35, 108, 21, W, 0, NS) + r(103, 56, 108, 21, "#21468b", 0, NS) + r(103, 14, 108, 63, "none"))
    # paarden
    d.append(lijn("M420 118 L600 132 M500 118 L600 138", I, 3))
    d.append(g(502, 182, 1.0, paard(ST, M, GR)) + g(424, 186, 1.08, paard(W, M, HT)))
    d.append(veel(((366, 48), (452, 58)), lambda x, y: p(f"M{x} {y+4} q-8 -18 2 -26 q12 8 6 26 Z", M)))
    # koets
    d.append(lijn("M588 150 Q680 176 790 146", I, 9) + lijn("M588 150 Q680 176 790 146", GOD, 5))
    d.append(p("M632 134 Q616 72 636 60 H756 Q776 72 760 134 Q696 164 632 134 Z", OK) + p("M626 62 Q640 40 696 40 Q752 40 766 62 Z", OK) + lijn("M626 62 H766", GOD, 4))
    d.append(p("M684 40 L678 20 L689 29 L696 16 L703 29 L714 20 L708 40 Z", OK) + c(696, 15, 3, M) + c(678, 20, 3, M) + c(714, 20, 3, M))
    d.append(p("M646 74 H676 V110 H644 Q642 90 646 74 Z", LU) + p("M716 74 H746 Q750 90 748 110 H716 Z", LU) + r(682, 72, 28, 74, W, 3) + r(686, 76, 20, 34, LU, 2) + c(704, 124, 2.6, GOD) + p("M645 74 Q664 80 658 110 H644 Q642 90 645 74 Z M747 74 Q728 80 734 110 H748 Q750 90 747 74 Z", M, 'stroke-width="1.4"'))
    d.append(c(696, 92, 8, I, NS) + p("M686 110 Q686 98 696 98 Q706 98 706 110 Z", I, NS) + lijn("M640 122 Q696 146 752 122", M, 4))
    d.append(wiel(610, 162, 22) + wiel(776, 154, 30))
    # koetsier
    d.append(p("M574 128 H622 L616 142 H582 Z", M) + arm("M596 96 L570 106", G, 7) + p("M584 128 Q582 90 598 88 Q614 90 612 128 Z", G) + c(598, 76, 10, G) + r(589, 52, 18, 16, I, 2) + r(583, 66, 30, 5, I, 2))
    # publiek met hoedjes
    def gast(x, f, h): return p(f"M{x-32} 206 Q{x-30} 168 {x} 166 Q{x+30} 168 {x+32} 206 Z", f) + c(x, 150, 17, f) + h
    h1 = e(284, 138, 38, 8, "#d98a94") + p("M266 138 Q266 116 284 116 Q302 116 302 138 Z", "#d98a94") + p("M296 128 Q318 96 334 112 Q318 112 304 134 Z", W) + c(296, 130, 6, M)
    h2 = e(842, 138, 40, 8, G) + p("M822 138 Q826 116 842 116 Q860 116 862 138 Z", G)
    # vogeltje op een nest als hoed
    h2 += p("M820 118 Q842 130 864 118 L858 130 H826 Z", HU) + p("M830 112 Q828 94 844 94 Q848 84 858 88 L868 92 L859 97 Q860 112 846 114 Z", OK) + c(856, 92, 1.8, I) + p("M830 110 L818 98 L834 102 Z", M)
    d.append(gast(284, GR, h1) + f'<g transform="translate(26 0)">' + gast(842, M, h2) + "</g>")
    return d


# ------------------------------------------------------------------ 8
def cepe(x, y, q, rot=0, hoedk="#8a5230"):
    s = p("M-13 -26 Q-22 -4 -15 0 H15 Q22 -4 13 -26 Z", "#f3e9d8") + p("M-32 -24 Q-34 -54 0 -56 Q34 -54 32 -24 Q0 -14 -32 -24 Z", hoedk)
    return g(x, y, q, s + p("M-28 -23 Q0 -15 28 -23 Q0 -28 -28 -23 Z", OK, 'stroke-width="1.4"') + lijn("M-18 -40 Q-14 -48 -4 -49", "#c08a5e", 3), rot=rot)


def kastanje(x, y, q=1.0):
    return g(x, y, q, p("M0 -22 Q4 -16 12 -13 Q18 -2 8 0 H-8 Q-18 -2 -12 -13 Q-4 -16 0 -22 Z", "#6b2f1a") + p("M-8 0 Q0 -7 8 0 Z", "#d8b98c", 'stroke-width="1.3"') + lijn("M-7 -9 q2 -3 5 -4", "#c08a5e", 2))


def bolster(x, y, q=1.0):
    ps = []
    for i in range(28):
        a = i * 2 * math.pi / 28
        k = 24 if i % 2 else 17
        ps.append((k * math.cos(a), -15 + k * .8 * math.sin(a)))
    return g(x, y, q, p(pt(ps) + " Z", "#a9b35a") + p("M-11 -8 Q0 -30 11 -8 Q0 2 -11 -8 Z", "#6b2f1a"))


def stam(x, w, f=HT):
    return p(f"M{x} -6 Q{x+4} 90 {x-8} 168 H{x+w+10} Q{x+w-4} 90 {x+w} -6 Z", f) + lijn(f"M{n(x+w*.35)} 20 q4 30 -1 56 M{n(x+w*.65)} 70 q4 30 0 58", GR, 2)


def eekhoorn(x, y, q, buit):
    f = "#b5562c"
    s = p("M12 -4 Q66 -2 62 -50 Q62 -96 26 -96 Q4 -94 10 -76 Q30 -84 30 -62 Q28 -44 14 -30 Z", f) + lijn("M44 -34 Q52 -62 34 -80", "#e0935e", 4)
    s += p("M-14 0 Q-28 -34 -10 -54 Q14 -56 24 -24 Q28 -4 18 0 Z", f) + p("M-15 -4 Q-24 -30 -10 -46 Q-2 -26 -6 -4 Z", W, 'stroke-width="1.4"')
    s += r(-24, -7, 26, 9, f, 4)
    s += p("M-6 -78 L-2 -96 L6 -78 Z", f) + p("M-16 -80 L-15 -97 L-5 -80 Z", f) + e(-10, -68, 19, 15, f) + c(-15, -71, 3.2, I) + c(-29, -66, 3, I)
    return g(x, y, q, s + buit + arm("M2 -40 L-18 -36 L-28 -40", f, 6))


def paddenstoelen():
    d = [lucht("#f0e2c0"), p("M-6 118 Q200 96 450 112 T910 104 V206 H-6 Z", "#d9b06a")]
    d.append(stam(30, 26) + stam(150, 18, ST) + stam(310, 34) + stam(640, 22, ST) + stam(846, 40))
    d.append("".join(p(q, f) for q, f in (("M-6 -6 H250 Q240 26 206 20 Q184 44 150 24 Q120 46 90 26 Q50 46 -6 28 Z", "#c8762e"), ("M236 -6 H560 Q548 24 510 16 Q480 38 440 18 Q400 40 360 20 Q310 42 278 18 Q240 24 236 -6 Z", "#a8803f"), ("M548 -6 H910 V34 Q880 46 850 26 Q810 44 770 20 Q730 40 690 18 Q640 36 600 16 Q556 18 548 -6 Z", "#c8762e"))))
    d.append(p("M-6 158 Q160 146 330 156 T640 154 T910 152 V206 H-6 Z", "#a8703a"))
    # paddenstoelen in de mand
    d.append("".join(cepe(*q) for q in ((412, 104, .95, -22), (560, 104, .95, 22), (452, 96, 1.12, -8), (522, 96, 1.12, 10), (486, 90, 1.3, 0), (430, 124, .9, -10), (546, 124, .9, 12), (488, 126, 1.05, 2))))
    d.append(mand(488, 188, 196, 66))
    d.append(kastanje(356, 190, 1.2) + kastanje(326, 184, 1.0) + bolster(290, 192, 1.05) + kastanje(610, 192, 1.1))
    d.append(cepe(206, 180, .8) + cepe(236, 186, .55))
    # eekhoorn met buit
    d.append(eekhoorn(754, 188, 1.36, cepe(-38, -26, .74, -14)))
    d.append(kastanje(682, 192, 1.1))
    d.append(veel(((30, 184, 1), (86, 176, 2), (140, 192, 1), (262, 172, 0), (636, 176, 1), (700, 170, 2), (850, 190, 1), (884, 176, 2), (592, 58, 1), (270, 80, 2), (110, 88, 0), (700, 74, 1)), lambda x, y, k: blad(x, y, HERFST[k], 1.2)))
    return d


# ------------------------------------------------------------------ 9
def envelop(x, y, w, h, rot=0):
    return f'<g transform="translate({x} {y}) rotate({rot})">' + r(0, 0, w, h, W, 2) + lijn(f"M0 1 L{n(w/2)} {n(h*.58)} L{w} 1", I, 2) + c(w / 2, h * .56, 6, M, 'stroke-width="1.4"') + "</g>"


def taxefonciere():
    d = [lucht(LU), p("M-6 124 Q160 90 330 114 T910 104 V206 H-6 Z", HEU), eik(84, 156, .74), grond(154, GRAS)]
    d.append(p("M620 206 L688 160 H728 L744 206 Z", B))
    ver = []
    # huis
    ver.append(r(548, 66, 296, 96, W) + p("M534 66 L570 14 H822 L858 66 Z", M) + lijn("M552 50 H840 M562 34 H830", MD, 2.4) + r(772, -2, 22, 34, "#a8543a"))
    for x in (584, 758):
        ver.append(r(x - 15, 84, 15, 42, G) + r(x + 32, 84, 15, 42, G) + r(x, 84, 32, 42, LU) + lijn(f"M{x+16} 84 v42 M{x} 104 h32", W, 2.4) + r(x, 84, 32, 42, "none") + r(x - 3, 126, 38, 9, HU) + "".join(c(x + 3 + i * 9, 125, 5, "#c4545c", 'stroke-width="1.3"') for i in range(4)))
    ver.append(p("M664 162 V98 Q684 82 704 98 V162 Z", G) + c(698, 132, 2.8, OK) + p("M676 114 V104 Q684 98 692 104 V114 Z", LU))
    voor = []
    d.append('<g transform="translate(24 0)">' + "".join(ver) + "</g>")
    # brievenbus met grote envelop
    voor.append(r(338, 118, 12, 80, HT) + p("M296 126 V88 Q296 66 318 66 H372 Q394 66 394 88 V126 Z", M) + r(300, 80, 90, 11, I, 3) + envelop(306, 34, 78, 54, -5) + p("M302 88 H388 V110 H302 Z", M, NS) + lijn("M300 89 H390", I, 2) + r(326, 100, 38, 18, MD, 2) + c(345, 109, 2.6, OK))
    voor.append(lijn("M394 104 H404 V74", I, 3) + p("M404 74 H420 L416 81 L420 88 H404 Z", OK))
    # tuintafel met eigenaar
    voor.append(lijn("M456 188 V112", I, 8) + lijn("M456 188 V112", HU, 4) + lijn("M452 158 H490 V190", I, 8) + lijn("M452 158 H490 V190", HU, 4))
    voor.append(arm("M476 158 H506 V188", I, 10) + p("M458 162 Q452 104 476 98 Q500 104 494 162 Z", G) + c(477, 80, 18, G) + arm("M488 114 L506 128 L528 122", G, 8))
    voor.append(r(512, 136, 116, 9, HU, 3) + lijn("M570 145 V190 M546 194 L570 182 L594 194", I, 8) + lijn("M570 145 V190 M546 194 L570 182 L594 194", HU, 4))
    # zakjapanner, schuin rechtop, zonder cijfers
    voor.append('<g transform="rotate(-12 540 118)">' + r(524, 94, 34, 44, I, 4) + r(529, 99, 24, 10, HEU, 1) + "".join(r(529 + i * 9, 114 + j * 8, 6, 5, OK if (i, j) == (2, 1) else W, 1, NS) for i in range(3) for j in range(2)) + "</g>")
    voor.append(lijn("M616 118 q12 -2 10 6 q-2 6 -12 6", I, 3) + p("M590 114 H616 Q616 136 606 136 H600 Q590 136 590 114 Z", W) + e(603, 114, 13, 3.6, "#5a3a22") + lijn("M598 106 q-6 -8 0 -14 M608 106 q-6 -8 0 -14", GR, 2.4))
    d.append('<g transform="translate(-30 0)">' + "".join(voor) + "</g>")
    # slak met eigen huis naast het tuinpad
    d.append(g(824, 192, 1.1, p("M-40 0 Q-44 -20 -34 -24 Q-26 -22 -26 -10 H20 Q34 -8 40 0 Z", HO) + lijn("M-37 -22 L-44 -34 M-32 -23 L-32 -36", I, 2.4) + c(-44, -35, 2.6, I) + c(-32, -37, 2.6, I) + c(4, -20, 20, OK) + lijn("M4 -20 q6 -4 8 3 q0 9 -9 9 q-12 -2 -11 -14 q4 -12 17 -10", GOD, 3) + p("M-10 -36 L4 -52 L20 -36 Z", M) + r(12, -53, 5, 9, "#a8543a", 0, 'stroke-width="1.4"')))
    return d


# ------------------------------------------------------------------ 10
def pompoen(x, y, q, gezicht=1):
    f, o = "#d9782d", "#a8521c"
    s = p("M-4 -62 Q-2 -78 -14 -82 L-6 -88 Q8 -80 6 -62 Z", G)
    s += e(-28, -32, 24, 31, f) + e(28, -32, 24, 31, f) + e(0, -33, 28, 34, f) + p("M-44 -50 Q0 -78 44 -50 V-14 Q0 14 -44 -14 Z", f, NS)
    s += lijn("M-22 -58 Q-32 -32 -22 -6 M22 -58 Q32 -32 22 -6", o, 2.6)
    y1 = "#f7dc8a"
    if gezicht == 1: s += p("M-24 -36 L-14 -50 L-5 -36 Z M24 -36 L14 -50 L5 -36 Z", y1) + p("M-30 -26 Q0 -14 30 -26 Q22 -4 0 -4 Q-22 -4 -30 -26 Z", y1) + p("M-12 -21 h9 v7 h-8 Z M8 -5 h-9 v-7 h8 Z", f, 'stroke-width="1.4"')
    elif gezicht == 2: s += c(-14, -42, 7, y1) + c(14, -42, 7, y1) + e(0, -18, 9, 10, y1)
    return g(x, y, q, s)


def halloween():
    d = [lucht("#4c4660"), r(0, 90, 904, 80, "#7a5a6a", 0, NS), c(116, 50, 26, "#f3e3ae")]
    d.append(p("M150 66 q8 -12 17 -4 q3 -7 6 0 q9 -8 17 4 q-10 -2 -14 5 q-6 -5 -12 0 q-4 -7 -14 -5 Z M186 28 q6 -9 13 -3 q2 -5 5 0 q7 -6 13 3 q-8 -1 -11 4 q-5 -4 -9 0 q-3 -5 -11 -4 Z", I, NS))
    d.append(p("M-6 138 Q100 110 220 130 T420 128 V206 H-6 Z", "#3b3a4a") + kaal(56, 152, 88))
    # huis
    d.append(r(500, -6, 420, 170, "#c9b8a8") + "".join(r(x, y, w, 12, ZA, 3, 'stroke-width="1.3"') for x, y, w in ((510, 18, 28), (560, 6, 34), (512, 118, 30), (694, 8, 34), (872, 60, 26), (738, 136, 30), (868, 126, 30))))
    d.append(p("M614 164 V40 Q654 12 694 40 V164 Z", ZA) + p("M622 164 V46 Q654 24 686 46 V164 Z", M) + lijn("M654 36 V164", I, 2) + r(632, 56, 16, 26, OK) + r(660, 56, 16, 26, OK) + c(660, 112, 3, OK))
    d.append(r(530, 34, 20, 66, G) + r(590, 34, 14, 66, G) + r(550, 34, 40, 66, OK) + lijn("M570 34 v66 M550 66 h40", I, 3))
    d.append(r(746, 30, 20, 66, G) + r(818, 30, 20, 66, G) + r(766, 30, 52, 66, OK) + lijn("M792 30 v66 M766 62 h52", I, 3))
    d.append(r(-6, 160, 916, 46, GR) + r(596, 154, 118, 12, ST) + r(582, 164, 146, 13, HT) + lijn("M-6 186 H580 M730 186 H910", "#574f49", 2))
    d.append(pompoen(756, 184, .7, 1))
    # spookkind en heksje
    d.append(p("M318 194 Q314 96 352 92 Q390 96 386 194 l-11 -8 l-12 8 l-11 -8 l-12 8 l-11 -8 Z", W) + arm("M380 134 L402 128", W, 9) + e(342, 122, 5, 7, I) + e(361, 122, 5, 7, I) + e(352, 140, 4, 5, I) + r(338, 192, 10, 7, M, 2) + r(358, 192, 10, 7, M, 2))
    d.append(g(414, 128, 1, lijn("M-13 6 Q0 -16 13 6", I, 2.6) + p("M-15 6 H15 L11 28 H-11 Z", "#d9782d") + "".join(c(a, 4, 4.5, f, 'stroke-width="1.2"') for a, f in ((-8, M), (1, G), (9, W)))))
    d.append(arm("M262 140 L238 118", G, 8) + fig(276, 196, 112, G) + p("M248 98 Q276 88 304 98 L300 104 Q276 97 252 104 Z", I) + p("M260 95 Q268 60 290 50 Q284 72 292 95 Z", I) + lijn("M262 90 Q276 84 291 90", "#d9782d", 4))
    d.append(lijn("M244 170 L232 70", I, 6) + lijn("M244 170 L232 70", HU, 3) + p("M226 72 L238 70 L240 40 Q228 34 216 44 Z", OK))
    # grote pompoen vooraan met kat erop
    d.append(pompoen(520, 197, 1.36, 1))
    d.append(kat(846, 190, 1.2, I))
    return d


# ------------------------------------------------------------------ 11
def haan(x, y, q):
    s = p("M-20 -34 Q-60 -34 -58 -72 Q-46 -60 -40 -62 Q-48 -78 -36 -88 Q-28 -66 -14 -56 Z", G)
    s += lijn("M-2 -14 V0 M10 -14 V0", I, 5) + lijn("M-2 -14 V0 M10 -14 V0", OK, 2.4)
    s += p("M-24 -46 Q-8 -50 4 -62 Q4 -84 18 -84 Q32 -82 30 -64 Q38 -30 14 -14 Q-20 -8 -24 -46 Z", "#c8762e") + p("M-14 -36 Q4 -48 14 -34 Q4 -18 -14 -36 Z", M)
    s += p("M8 -82 Q4 -94 12 -92 Q14 -100 20 -92 Q28 -98 27 -82 Z", DR) + p("M30 -74 L44 -69 L30 -64 Z", OK) + p("M28 -64 Q36 -56 30 -50 Q22 -54 28 -64 Z", DR) + c(22, -73, 2.6, I)
    return g(x, y, q, s)


def wintertijd():
    d = [lucht("#dfe0dd"), p("M-6 128 Q160 98 340 120 T910 112 V206 H-6 Z", "#d6c7a2")]
    d.append(eik(100, 164, .98) + grond(160, "#c2b27e"))
    d.append("".join(r(x, 128, 12, 50, HT, 2) for x in range(186, 340, 22)) + r(180, 138, 160, 7, HT))
    d.append(haan(262, 129, .92))
    # huis met raam, bed en slaper
    d.append(r(572, -6, 340, 176, ZA) + r(596, 14, 290, 138, W, 2) + r(606, 24, 270, 118, NA))
    d.append(r(606, 104, 270, 38, "#3f3a5a", 0, NS))
    d.append(r(822, 44, 18, 98, HU, 4) + r(618, 84, 14, 58, HU, 4))
    d.append(r(628, 116, 198, 26, W) + p("M758 116 Q756 86 786 86 H816 Q828 100 820 116 Z", W))
    d.append(e(778, 88, 20, 18, HOD) + p("M760 82 Q756 60 780 60 Q808 58 836 78 Q812 78 797 92 Q782 76 760 82 Z", G) + c(838, 80, 6, W) + lijn("M764 90 q5 4 9 0", I, 2.4))
    d.append(p("M632 142 V112 Q640 82 676 88 Q712 58 752 78 Q776 90 768 108 Q776 122 774 142 Z", M) + lijn("M652 96 Q644 120 650 140 M700 78 Q684 110 692 140 M744 78 Q734 110 740 140", W, 4) + arm("M770 116 Q756 104 744 106", HOD, 7))
    d.append(lijn("M606 142 H876", I, 2) + r(606, 24, 270, 118, "none") + p("M606 24 H668 Q664 66 620 84 L606 86 Z", G) + p("M876 24 H846 Q850 66 868 84 L876 86 Z", G) + r(588, 150, 306, 9, HT, 2))
    # grote klok
    X, Y = 452, 92
    d.append(p("M424 164 H480 L494 198 H410 Z", GR) + c(X, Y, 86, HU) + c(X, Y, 74, W))
    for i in range(12):
        a = math.radians(i * 30)
        k = 58 if i % 3 else 52
        d.append(lijn(f"M{n(X+k*math.cos(a))} {n(Y+k*math.sin(a))} L{n(X+67*math.cos(a))} {n(Y+67*math.sin(a))}", I, 3 if i % 3 else 6))
    # oude stand (drie uur) lichter, nieuwe stand (twee uur) vol, pijl terug
    d.append(lijn(f"M{X} {Y} H{X+42}", ST, 7) + lijn(f"M{X} {Y} L{X+36} {Y-21}", I, 8) + lijn(f"M{X} {Y} V{Y-54}", I, 5) + c(X, Y, 7, M))
    d.append(lijn(f"M{X+28} {Y+30} A41 41 0 1 1 {X-26} {Y-31}", M, 6) + p(f"M{X-10} {Y-42} L{X-34} {Y-41} L{X-20} {Y-20} Z", M, NS))
    d.append(veel(((180, 70, 0), (196, 104, 1), (330, 40, 2), (56, 190, 1), (140, 186, 2), (246, 192, 0), (372, 190, 1), (524, 190, 2), (566, 182, 0), (690, 184, 1), (780, 190, 2), (860, 182, 0)), lambda x, y, k: blad(x, y, HERFST[k], 1.2)))
    return d


# ------------------------------------------------------------------ 12
KB = "#3a66b0"
def bleuet(x, y, q, voet=None):
    s = ""
    if voet: s += lijn(f"M{x} {y} Q{x+5} {n((y+voet)/2)} {x} {voet}", I, 5) + lijn(f"M{x} {y} Q{x+5} {n((y+voet)/2)} {x} {voet}", G, 2.6)
    ps = []
    for i in range(8):
        for a, k in ((-20, 20), (-9, 16), (0, 22), (9, 16), (20, 20), (22.5, 8)):
            t = math.radians(i * 45 + a)
            ps.append((round(x + k * q * math.cos(t), 1), round(y + k * q * math.sin(t), 1)))
    s += p(pt(ps) + " Z", KB, 'stroke-width="1.6"')
    return s + c(x, y, 6 * q, NA, 'stroke-width="1.4"')


def wapenstilstand():
    d = [lucht("#d5d9dc"), e(180, 40, 120, 12, "#dfe3e5", NS), e(470, 24, 80, 9, "#dfe3e5", NS), e(800, 44, 110, 12, "#dfe3e5", NS)]
    d.append(p("M-6 134 Q160 104 340 124 T910 116 V206 H-6 Z", "#b9c2bb"))
    d.append(huisje(30, 146, 54, 32, GR, "#cfc8bf", GR, 20) + huisje(94, 148, 64, 38, "#8d8078", "#dbd3c9", GR, 24, 3) + huisje(168, 146, 48, 30, GR, "#cfc8bf", GR, 18))
    d.append(kaal(262, 150, 86) + kaal(884, 150, 92))
    d.append(p("M-6 148 H910 V206 H-6 Z", "#a7b09f") + p("M400 206 L470 170 H742 L812 206 Z", "#d3cbc2"))
    # monument
    d.append(r(472, 160, 268, 18, "#c3bab0") + r(500, 144, 212, 17, "#d3cbc2") + r(534, 126, 144, 19, "#c3bab0"))
    d.append(p("M562 126 L574 24 L606 4 L638 24 L650 126 Z", "#dedad4") + p("M606 4 L638 24 L650 126 H626 L618 24 Z", "#c3bab0", NS) + p("M562 126 L574 24 L606 4 L638 24 L650 126 Z", "none") + lijn("M574 24 H638", I, 2))
    d.append(r(584, 40, 38, 24, "#c3bab0", 2))
    # vlaggen, stil hangend
    for x, s in ((512, 1), (700, -1)):
        d.append(lijn(f"M{x} 146 L{x} 22", I, 5) + lijn(f"M{x} 146 L{x} 22", W, 2) + c(x, 20, 4, OK) + f'<g transform="translate({x} 26) scale({s} 1)">' + p("M0 0 L12 6 L10 74 L0 70 Z", BL, NS) + p("M12 6 L24 13 L21 80 L10 74 Z", W, NS) + p("M24 13 L34 20 L31 76 L21 80 Z", ROOD, NS) + p("M0 0 L34 20 L31 76 L21 80 L10 74 L0 70 Z", "none") + "</g>")
    # krans
    X, Y = 606, 128
    d.append(p(f"M{X-14} {Y+30} L{X-32} {Y+62} L{X-22} {Y+58} L{X-16} {Y+68} L{X} {Y+34} Z", BL) + p(f"M{X+14} {Y+30} L{X+32} {Y+62} L{X+22} {Y+58} L{X+16} {Y+68} L{X} {Y+34} Z", ROOD))
    d.append(c(X, Y, 32, "none", 'stroke-width="24"') + c(X, Y, 32, "none", f'stroke="{G}" stroke-width="20"'))
    d.append("".join(bleuet(round(X + 32 * math.cos(math.radians(a))), round(Y + 32 * math.sin(math.radians(a))), .56) for a in range(22, 382, 45)))
    # korenbloemen vooraan
    d.append("".join(bleuet(*q) for q in ((316, 150, .8, 206), (356, 118, 1.15, 206), (398, 150, 1.0, 206), (434, 128, .85, 206), (790, 124, 1.1, 206), (752, 154, .85, 206), (832, 150, 1.0, 206), (870, 164, .75, 206))))
    d.append("".join(p(f"M{x} 200 q{s*16} -10 {s*18} -28 q{-s*18} 8 {-s*18} 28 Z", G, 'stroke-width="1.4"') for x, s in ((316, -1), (357, 1), (398, 1), (434, 1), (790, -1), (832, 1), (752, -1), (870, 1))))
    return d


# ------------------------------------------------------------------ 13
def beaujolais():
    d = [lucht("#eadfd0"), r(-6, 104, 916, 60, HT) + "".join(lijn(f"M{x} 106 V152", GR, 1.4) for x in range(20, 904, 52))]
    # raam met half gordijn
    d.append(r(58, 24, 146, 98, W) + r(68, 34, 126, 78, NA) + lijn("M131 34 V112", W, 5) + "".join(c(x, y, 1.8, W, NS) for x, y in ((84, 46), (108, 54), (152, 44), (178, 58))) + r(68, 76, 126, 36, M) + lijn("M84 78 v32 M100 78 v32 M116 78 v32 M148 78 v32 M164 78 v32 M180 78 v32", MD, 2.4) + lijn("M62 74 H200", OK, 4))
    # slinger
    d.append(lijn("M230 -4 Q420 44 600 6 Q680 34 756 -4", I, 2))
    for k, (a, b, m, cc, dd, ee) in enumerate(((230, -4, 420, 44, 600, 6), (600, 6, 680, 34, 756, -4))):
        for i in range(1, 12 - k * 6):
            t = i / (12 - k * 6)
            x, y = (1 - t) ** 2 * a + 2 * (1 - t) * t * m + t * t * dd, (1 - t) ** 2 * b + 2 * (1 - t) * t * cc + t * t * ee
            d.append(p(f"M{n(x-9)} {n(y)} h18 l-9 18 Z", (M, OK, G, W)[i % 4], 'stroke-width="1.6"'))
    # proostende mensen
    def drinker(x, f, k): return p(f"M{x-34} 160 Q{x-34} 104 {x-18} 96 Q{x} 86 {x+18} 96 Q{x+34} 104 {x+34} 160 Z", f) + c(x, 72, 19, f)
    d.append(drinker(430, G, 0) + drinker(592, GR, 0))
    d.append(p("M412 62 Q412 48 432 48 Q456 48 456 62 Q444 68 432 66 Q420 68 412 62 Z", M))
    d.append(g(481, 122, 1.0, glas(0, 0), rot=12) + g(541, 122, 1.0, glas(0, 0), rot=-12))
    d.append(arm("M446 116 L466 132 L483 110", G, 10) + arm("M576 116 L556 132 L539 110", GR, 10))
    d.append(lijn("M511 36 V46 M494 38 L499 46 M528 38 L523 46", M, 3.4))
    # tafel
    d.append(r(-6, 158, 916, 48, M) + r(-6, 150, 916, 12, MD))
    # worst op plank en hondenneus
    d.append(g(330, 206, 1, p("M-34 0 V-52 Q-36 -84 0 -86 Q36 -84 34 -52 V0 Z", HO) + p("M-30 -74 Q-52 -70 -48 -34 Q-32 -36 -28 -62 Z M30 -74 Q52 -70 48 -34 Q32 -36 28 -62 Z", HOD) + c(-12, -62, 3.6, I) + c(12, -62, 3.6, I) + e(0, -46, 9, 6, I) + lijn("M0 -40 V-34", I, 2)))
    d.append(r(-6, 170, 916, 40, M) + r(-6, 162, 916, 10, MD) + r(300, 158, 22, 9, HO, 4) + r(338, 158, 22, 9, HO, 4))
    d.append(r(394, 158, 104, 8, HU, 3) + p("M408 158 Q398 140 414 138 H462 Q474 142 468 158 Z", "#7a2a2a") + lijn("M422 140 l8 16 M438 140 l8 16", W, 2) + e(480, 153, 9, 6, "#b5525a") + c(478, 152, 1.4, W, NS) + c(483, 155, 1.4, W, NS))
    # grote volle glazen
    d.append(g(640, 186, 1.5, glas(0, 0)))
    # tonnetje op schraag met kraan
    d.append(p("M716 170 L728 142 H872 L884 170 Z", HT))
    d.append(p("M706 72 Q800 48 894 72 V142 Q800 164 706 142 Z", HU) + lijn("M712 90 Q800 74 888 90 M710 107 H890 M712 126 Q800 140 888 126", "#7d5229", 2.2))
    d.append("".join(p(f"M{x} {a} h13 V{b} h-13 Z", GR) for x, a, b in ((724, 68, 146), (764, 62, 152), (824, 62, 152), (864, 68, 146))))
    d.append(e(706, 107, 13, 35, "#c9965c") + r(676, 112, 28, 9, OK, 2) + r(684, 100, 8, 13, OK) + r(678, 96, 20, 6, OK, 3) + r(676, 118, 9, 12, OK) + lijn("M680 132 V140", M, 4))
    d.append(kat(796, 62, .78, GR))
    return d


# ------------------------------------------------------------------ 14
def laars(x, y, q=1.0, f=G):
    return g(x, y, q, p("M-16 -64 H10 V-26 Q12 -18 30 -14 Q36 -8 34 0 H-16 Z", f) + r(-18, -68, 30, 9, OK, 2) + r(-18, -5, 54, 7, I, 2))


def plantdag():
    d = [lucht(LU), p("M-6 122 Q160 86 340 112 T910 104 V206 H-6 Z", HEU)]
    d.append(eik(70, 146, .6) + kaal(150, 146, 74) + "".join(r(x, 122, 10, 34, HT, 2) for x in range(190, 330, 22)) + r(186, 130, 148, 6, HT))
    d.append(p("M-6 150 Q300 140 910 148 V206 H-6 Z", GRAS))
    # kuil
    d.append(e(560, 180, 116, 20, AA) + e(560, 182, 94, 13, "#4a3426"))
    # jonge boom met kluit
    d.append(lijn("M560 140 V34 M560 78 L532 48 M560 70 L590 42 M560 96 L584 76", I, 11) + lijn("M560 140 V34 M560 78 L532 48 M560 70 L590 42 M560 96 L584 76", HT, 7))
    d.append(veel(((520, 44, 0), (536, 26, 1), (548, 48, 2), (554, 16, 0), (570, 26, 1), (590, 30, 2), (598, 48, 0), (576, 52, 1), (590, 72, 1), (514, 60, 1), (540, 66, 0), (604, 66, 2)), lambda x, y, k: blad(x - 8, y, HERFST[k], 1.8)))
    d.append(p("M516 146 Q512 184 532 188 H588 Q608 184 604 146 Q560 132 516 146 Z", ZA) + lijn("M524 150 Q560 172 598 184 M598 150 Q560 172 526 184 M516 164 H604", HT, 2.4) + p("M540 144 Q560 132 580 144 Q560 152 540 144 Z", AA) + lijn("M536 138 Q560 148 584 138", M, 4))
    d.append(p("M448 190 Q470 172 510 184 T610 186 T676 190 Q640 206 560 206 T448 190 Z", GRAS, NS))
    # planter houdt de stam vast
    d.append(arm("M650 98 L612 104 L572 108", M, 10) + fig(660, 194, 146, M) + hoed(660, 194, 146, G, OK) + arm("M650 114 L616 124 L574 126", M, 10))
    # schop, laarzen, gieter
    d.append(lijn("M742 40 V150", I, 9) + lijn("M742 40 V150", HU, 5) + lijn("M728 36 H756", I, 10) + lijn("M728 36 H756", M, 6) + p("M724 138 H760 V170 Q758 190 742 196 Q726 190 724 170 Z", "#9aa7ae") + p("M700 196 Q716 180 742 182 Q770 180 784 196 Z", AA))
    d.append(laars(812, 194, 1.0) + laars(852, 196, 1.0))
    # gravende hond
    h = "".join(p(f"M{n(x-q)} {y} L{n(x-q*.5)} {n(y-q)} L{n(x+q*.6)} {n(y-q*.8)} L{n(x+q)} {n(y+q*.2)} L{n(x+q*.2)} {n(y+q)} L{n(x-q*.7)} {n(y+q*.7)} Z", AA, 'stroke-width="1.6"') for x, y, q in ((-74, -36, 8), (-100, -58, 10), (-70, -74, 6), (-128, -40, 7), (-118, -84, 7), (-92, -14, 9), (-146, -12, 6), (-62, -10, 6), (-90, -98, 5), (-150, -66, 5)))
    h += arm("M-36 -58 Q-50 -76 -40 -90", HO, 7)
    h += arm("M20 -30 L38 -8 L30 4", HOD, 9)
    h += p("M-46 -44 Q-44 -66 -22 -66 Q12 -60 36 -46 Q50 -34 42 -18 Q24 -8 4 -22 Q-14 -28 -20 -24 L-18 -6 Q-8 -6 -8 2 H-36 L-38 -18 Q-46 -28 -46 -44 Z", HO)
    h += arm("M28 -28 L50 -10 L46 4", HO, 9)
    h += p("M30 -44 Q44 -60 62 -48 Q68 -36 84 -26 Q92 -18 84 -12 Q66 -8 48 -20 Q32 -26 30 -44 Z", HO) + e(87, -20, 6, 5, I) + c(62, -36, 3.2, I) + p("M36 -48 Q22 -34 30 -14 Q46 -18 50 -42 Z", HOD) + lijn("M34 -46 Q26 -34 30 -24", M, 5)
    h += lijn("M-26 -52 q6 -5 11 0 M-6 -44 q6 -5 11 0", HOD, 2.4)
    d.append(g(400, 188, 1.12, h))
    d.append(p("M452 200 Q470 186 492 188 Q508 190 516 200 Z", AA))
    return d


# ------------------------------------------------------------------ 15
def sinterklaas():
    d = [lucht("#eadfd0"), r(-6, 160, 916, 46, HU) + lijn("M-6 182 H910 M120 160 V182 M300 182 V206 M520 160 V182 M700 182 V206 M860 160 V182 M60 182 V206", "#7d5229", 2)]
    # raam met paard
    d.append(r(216, 10, 160, 128, W) + r(226, 20, 140, 108, NA) + c(248, 42, 11, "#f3e3ae") + "".join(c(x, y, 1.8, W, NS) for x, y in ((276, 32), (238, 76), (292, 44), (348, 32))))
    ph = p("M226 128 V96 Q240 60 268 46 L262 26 L276 38 L282 24 L290 42 Q312 58 336 82 Q352 94 346 106 Q338 118 320 112 Q300 106 292 100 Q284 112 286 128 Z", W)
    ph += p("M226 98 Q236 58 262 40 L272 42 Q284 50 280 64 Q262 58 252 78 Q244 92 246 110 Q234 108 226 112 Z", GR)
    ph += e(299, 70, 4.4, 5.4, I) + c(300.5, 68, 1.3, W, NS) + lijn("M292 60 q7 -5 13 0", I, 2.4) + e(338, 97, 2.6, 3.4, I) + lijn("M322 104 q8 4 16 0", I, 2) + lijn("M312 62 Q318 84 304 106 M306 82 Q290 78 280 86", M, 4)
    d.append(ph + r(216, 10, 160, 10, W) + r(206, 128, 180, 11, W, 2))
    d.append(p("M206 4 H240 Q238 60 210 90 Z", M) + p("M386 4 H358 Q362 60 384 90 Z", M) + lijn("M198 4 H394", OK, 6))
    # haard
    d.append(r(484, 34, 216, 134, "#a8543a") + "".join(lijn(f"M484 {y} H700", "#7f3a26", 1.8) for y in (58, 78, 98, 118, 138, 156)) + r(474, 22, 236, 14, HT, 2))
    d.append(p("M526 168 V96 Q592 56 658 96 V168 Z", I) + p("M552 166 Q536 134 560 118 Q562 130 570 132 Q564 100 592 78 Q592 104 608 112 Q618 104 616 96 Q644 130 630 166 Z", "#e08a2e") + p("M572 166 Q564 144 580 132 Q592 120 594 108 Q610 130 606 142 Q618 146 612 166 Z", OK))
    d.append(lijn("M546 164 L640 156 M546 156 L640 166", I, 13) + lijn("M546 164 L640 156 M546 156 L640 166", AA, 8) + r(502, 166, 180, 10, ST, 2))
    # op de schouw: pakjes
    d.append(r(504, 6, 28, 17, M) + lijn("M518 7 V22", OK, 4) + r(648, 2, 34, 21, G) + lijn("M665 2 V22", OK, 4))
    # schoen met wortel
    s = p("M-58 -44 L-18 -44 Q-10 -26 18 -22 Q56 -18 58 -2 V2 H-58 Z", M) + r(-60, 0, 120, 8, I, 2) + r(-60, -50, 46, 10, MD, 4) + lijn("M-10 -30 l-10 8 M2 -25 l-9 9 M14 -23 l-8 9", W, 3)
    wt = p("M-46 -40 L-60 -92 Q-46 -106 -30 -94 L-28 -40 Z", "#e08a2e") + lijn("M-56 -78 l12 -2 M-36 -66 l-11 2 M-52 -58 l9 -1", "#b5621c", 2.4) + p("M-46 -96 Q-72 -110 -70 -128 Q-54 -122 -46 -100 Q-50 -126 -38 -136 Q-30 -120 -42 -98 Q-30 -116 -16 -116 Q-18 -102 -38 -94 Z", GL)
    d.append(g(458, 190, 1.0, wt + s))
    # pepernoten
    d.append(veel(((524, 194), (542, 188), (560, 196), (580, 190), (352, 196), (334, 188), (604, 197), (550, 180), (716, 194), (640, 192), (372, 188)), lambda x, y: e(x, y, 8, 6, "#a8703a") + lijn(f"M{x-3} {y-2} q3 -2 6 0", "#d8a869", 1.6)))
    # stoel met mijter en staf
    d.append(lijn("M768 126 V192 M856 126 V192 M856 126 V44 M768 126 V44", I, 12) + lijn("M768 126 V192 M856 126 V192 M856 126 V44 M768 126 V44", G, 7) + r(764, 40, 96, 14, G, 5) + r(760, 118, 104, 15, OK, 5))
    d.append(p("M784 118 Q774 74 812 36 Q850 74 840 118 Z", M) + p("M783 104 H841 L840 118 H784 Z", OK) + p("M812 62 l9 13 l-9 13 l-9 -13 Z", OK) + c(812, 111, 3.4, M, 'stroke-width="1.4"') + lijn("M784 100 Q780 72 812 42 Q844 72 840 100", OK, 3))
    return d


# ------------------------------------------------------------------ 16
def kerst():
    d = [lucht("#3a4a68"), r(0, 90, 904, 70, "#52658a", 0, NS)]
    d.append(p("M-6 136 Q140 100 320 126 T910 118 V206 H-6 Z", "#b9cedb"))
    d.append(huisje(26, 144, 54, 30, SN, "#8a7f7a", OK, 20) + huisje(92, 146, 66, 38, SN, "#a0948c", OK, 24, 3) + huisje(170, 145, 46, 28, SN, "#8a7f7a", OK, 18))
    d.append(p("M-6 152 Q200 140 460 154 T910 148 V206 H-6 Z", SN))
    # chalet
    d.append(r(404, 66, 268, 122, HU) + lijn("M404 84 H672 M404 100 H672 M404 148 H672 M404 162 H672 M404 176 H672", "#7d5229", 2) + r(424, 74, 228, 62, "#f7dc8a"))
    d.append(p("M376 72 L418 18 H658 L700 72 Z", "#7d5229") + p("M376 72 L418 18 Q540 6 658 18 L700 72 Q684 84 668 72 Q650 88 628 72 Q608 84 590 72 Q566 90 544 72 Q520 84 500 72 Q478 88 456 72 Q436 84 418 72 Q396 84 376 72 Z", SN))
    # verkoper en ketel
    d.append(p("M456 138 Q456 116 476 116 Q496 116 496 138 Z", M) + c(476, 112, 11, M) + p("M463 110 Q465 97 476 97 Q487 97 489 110 Z", G) + c(476, 97, 4, W))
    d.append(r(396, 132, 284, 12, "#7d5229", 2))
    d.append(p("M532 108 H604 Q606 132 594 134 H542 Q530 132 532 108 Z", "#b8693a") + e(568, 108, 36, 7, M) + lijn("M604 114 q12 0 8 12 M532 114 q-12 0 -8 12", I, 3) + lijn("M552 100 q-8 -9 0 -16 M568 98 q-8 -9 0 -16 M584 100 q-8 -9 0 -16", GR, 2.6) + arm("M490 124 L514 116 L540 102 L552 110", M, 7))
    d.append(veel(((626, 118, M), (646, 118, G), (424, 118, W)), lambda x, y, f: lijn(f"M{x+12} {y+4} q8 0 6 6 q-2 3 -6 2", I, 2.4) + r(x, y, 13, 15, f, 2)))
    # lichtjes
    d.append(lijn("M388 82 Q462 104 538 88 Q614 104 688 82", I, 2) + "".join(c(x, y, 5, f, 'stroke-width="1.4"') for x, y, f in ((404, 88, OK), (428, 93, DR), (452, 96, GL), (478, 96, OK), (504, 95, DR), (530, 91, GL), (556, 92, OK), (582, 95, DR), (608, 96, GL), (634, 95, OK), (658, 91, DR), (678, 86, GL))))
    # kerstboom
    d.append(den(788, 194, 184, G, False))
    d.append(lijn("M764 74 Q790 88 808 72 M750 112 Q790 130 824 106 M740 152 Q790 174 836 146", OK, 4) + "".join(c(x, y, 5.5, f) for x, y, f in ((782, 56, DR), (798, 94, OK), (770, 98, W), (764, 134, DR), (812, 128, W), (788, 146, OK), (752, 168, W), (826, 166, DR), (796, 172, W))) + ster(788, 14, 15, OK))
    d.append(r(710, 168, 38, 28, M) + lijn("M729 168 V196", OK, 5) + lijn("M729 168 q-14 -12 -14 -2 q4 4 14 2 q14 -12 14 -2 q-4 4 -14 2", OK, 3) + r(838, 176, 34, 20, OK) + lijn("M855 176 V196", M, 5))
    # sneeuwpop met vin chaud, al een beetje gesmolten
    d.append(e(322, 192, 62, 8, WA) + c(322, 158, 34, W) + c(322, 106, 24, W) + arm("M346 144 L364 140 L372 126", "#7a5a43", 1.5) + arm("M292 146 L270 130", "#7a5a43", 1.5))
    d.append(p("M298 122 Q322 136 346 122 L344 134 Q322 144 300 134 Z", M) + p("M334 134 h13 l4 28 h-14 Z", M) + r(304, 60, 34, 27, I, 2) + r(294, 84, 54, 7, I, 3) + lijn("M306 80 H336", M, 5))
    d.append(c(316, 103, 2.6, I) + c(332, 103, 2.6, I) + p("M324 108 L352 113 L324 116 Z", "#e08a2e") + c(320, 150, 2.6, I) + c(320, 166, 2.6, I))
    d.append(r(364, 104, 20, 24, OK, 3) + e(374, 104, 10, 3.4, M) + lijn("M370 98 q-6 -8 0 -15 M379 98 q-6 -8 0 -15", W, 2.6))
    for i in range(44):
        x, y = (i * 149 + 31) % 904, (i * 67 + 12) % 150
        if not (400 < x < 676 and y > 16) and not (290 < x < 390 and y > 56): d.append(c(x, y, (2.2, 3, 1.8)[i % 3], W, NS))
    return d


BANNERS = {"vallende-sterren": vallende, "strand": strand, "rentree": rentree, "druivenoogst": druivenoogst, "rommelmarkt": rommelmarkt,
           "monumentendagen": monumentendagen, "prinsjesdag": prinsjesdag, "paddenstoelen": paddenstoelen, "taxe-fonciere": taxefonciere,
           "halloween": halloween, "wintertijd": wintertijd, "wapenstilstand": wapenstilstand, "beaujolais": beaujolais,
           "plantdag": plantdag, "sinterklaas": sinterklaas, "kerst": kerst}


def main():
    (HIER / "png").mkdir(exist_ok=True)
    beelden = []
    for naam, f in BANNERS.items():
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200"><g stroke="#1f1a18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'
               + "".join(f()) + "</g></svg>").replace(" />", "/>")
        xml.dom.minidom.parseString(svg)
        assert len(svg.encode()) < 25_000, (naam, len(svg))
        assert not re.search(r"<text|<script|\sid=|<style", svg), naam
        (HIER / f"{naam}.svg").write_text(svg, encoding="utf-8")
        png = HIER / "png" / f"{naam}.png"
        cairosvg.svg2png(bytestring=svg.encode(), write_to=str(png), output_width=1808, output_height=400)
        beelden.append(Image.open(png).convert("RGB"))
        print(naam, len(svg.encode()))
    for naam, w, kol in (("overzicht-904", 904, 1), ("overzicht-390", 390, 2)):
        h = round(w * 200 / 904)
        rijen = -(-len(beelden) // kol)
        blad_ = Image.new("RGB", (kol * (w + 14) + 14, rijen * (h + 14) + 14), "white")
        for i, b in enumerate(beelden):
            blad_.paste(b.resize((w, h), Image.LANCZOS), (14 + (i % kol) * (w + 14), 14 + (i // kol) * (h + 14)))
        blad_.save(HIER / f"{naam}.png")


if __name__ == "__main__":
    main()

# Dagbanners reeks C: achttien banden voor feestdagen, seizoenen en uitjes (viewBox 0 0 904 200, PNG 1808 x 400), beeldbank Communities Abroad.
# Zelfde stijl en hulpjes als reeks A en B. Geen tekst, letters, cijfers, logo's of religieuze symbolen.
# Draaien: python3 teken_reeks_c.py [naam ...]  Schrijft <id>.svg, png/<id>.png en twee overzichten.
import math
import re
import sys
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
NB, ORJ, ROZ, LIL, GRAS, CHO, CHD = "#21468b", "#e8791f", "#e8a5ad", "#8d79b5", "#b9cfa6", "#6b4128", "#4a2b1a"
LENTE, ZOMER, WARM = "#dcebf0", "#cfe6f0", "#f6dc93"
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


def lid(ps, f, w):
    d = pt(ps)
    return lijn(d, I, n(w + 3.6)) + lijn(d, f, n(w))


def hoed(soort, x, y, q, f=M):
    """x, y = middelpunt van het hoofd, q = schaal (hoofdstraal 11q)."""
    T = lambda s: re.sub(r"(-?[\d.]+),(-?[\d.]+)", lambda m: f"{n(x+float(m[1])*q)} {n(y+float(m[2])*q)}", s)
    if soort == "baret": return p(T("M-14,-5 Q-15,-15 0,-15 Q16,-15 15,-6 Q0,-2 -14,-5 Z"), f) + lijn(T("M1,-15 L3,-19"), I, 2.4)
    if soort == "stro": return e(x, y - 6 * q, 21 * q, 5 * q, f) + p(T("M-10,-7 Q-10,-19 0,-19 Q10,-19 10,-7 Q0,-4 -10,-7 Z"), f) + lijn(T("M-10,-8 Q0,-5 10,-8"), M if f != M else OK, n(max(2, 3 * q)))
    if soort == "feest": return p(T("M-9,-7 L2,-30 L10,-7 Q0,-4 -9,-7 Z"), f) + c(x + 2 * q, y - 31 * q, 3.4 * q, W)
    if soort == "kroon": return p(T("M-11,-6 L-13,-20 L-6,-13 L0,-22 L6,-13 L13,-20 L11,-6 Q0,-3 -11,-6 Z"), f)
    if soort == "muts": return p(T("M-11,-4 Q-10,-18 0,-18 Q10,-18 11,-4 Q0,-1 -11,-4 Z"), f) + c(x, y - 19 * q, 4 * q, W)
    return ""


ARM1, ARM2 = ((-11, -69), (-18, -54), (-17, -38)), ((11, -69), (18, -54), (17, -38))
BEEN1, BEEN2 = ((-5, -38), (-6, -2)), ((5, -38), (6, -2))


def pop(x, y, h, f, a1=ARM1, a2=ARM2, b1=BEEN1, b2=BEEN2, rok=False, br=I, hd=None, hf=OK, sp=1, kop=None, voor=True):
    """Gezichtsloos figuur met armen en benen; maten in honderdsten van h, voeten op y."""
    q = h / 100
    T = lambda ps: [(x + sp * a * q, y + b * q) for a, b in ps]
    s = lid(T(b1), br, 8 * q) + lid(T(b2), br, 8 * q)
    if not voor: s += lid(T(a1), f, 6.5 * q) + lid(T(a2), f, 6.5 * q)
    if rok: s += p(pt(T(((-11, -74), (11, -74), (8, -52), (20, -20), (-20, -20), (-8, -52)))) + " Z", f)
    else: s += p(pt(T(((-12, -74), (12, -74), (10, -36), (-10, -36)))) + " Z", f)
    if voor: s += lid(T(a1), f, 6.5 * q) + lid(T(a2), f, 6.5 * q)
    s += c(x, y - 87 * q, 11 * q, kop or f)
    return s + (hoed(hd, x, y - 87 * q, q, hf) if hd else "")


def kromme(x1, y1, x2, y2, dip, k):
    xm, ym = (x1 + x2) / 2, (y1 + y2) / 2 + 2 * dip
    B = lambda t: ((1-t)**2*x1 + 2*(1-t)*t*xm + t*t*x2, (1-t)**2*y1 + 2*(1-t)*t*ym + t*t*y2)
    return lijn(f"M{n(x1)} {n(y1)} Q{n(float(xm))} {n(float(ym))} {n(x2)} {n(y2)}", I, 2), [B((i + .5) / k) for i in range(k)]


def slinger(x1, y1, x2, y2, dip, k, kl, m=8):
    s, ps = kromme(x1, y1, x2, y2, dip, k)
    return s + "".join(p(f"M{n(a-m)} {n(b)} h{2*m} l{-m} {2*m} Z", kl[i % len(kl)], 'stroke-width="1.6"') for i, (a, b) in enumerate(ps))


def lampjes(x1, y1, x2, y2, dip, k):
    s, ps = kromme(x1, y1, x2, y2, dip, k)
    return lijn(re.search(r'd="([^"]+)"', s)[1], ST, 1.8) + "".join(c(a, b + 5, 9, OK, NS + ' opacity=".3"') + c(a, b + 5, 4.6, WARM, 'stroke-width="1.4"') for a, b in ps)


def boom(x, y, q=1.0, f=GL, st=HT, bloesem=None):
    s = p("M-7 0 Q-3 -30 -6 -60 H7 Q3 -30 8 0 Z", st)
    s += p("M-44 -62 Q-62 -84 -38 -98 Q-34 -122 -8 -118 Q12 -132 28 -114 Q50 -112 46 -90 Q60 -70 38 -60 Q20 -46 2 -56 Q-24 -46 -44 -62 Z", f)
    if bloesem: s += "".join(c(a, b, 4.5, bloesem, 'stroke-width="1"') for a, b in ((-34, -78), (-18, -100), (4, -84), (24, -100), (34, -76), (-8, -66), (14, -66), (6, -110), (-24, -64)))
    return g(x, y, q, s)


def kat(f=GR, open_=False):
    """Zittende kat, kijkt naar links, voet op 0,0; circa 62 hoog."""
    s = lijn("M20 -6 Q44 -6 38 -28 Q36 -38 44 -40", I, 9) + lijn("M20 -6 Q44 -6 38 -28 Q36 -38 44 -40", f, 5.4)
    s += p("M-12 0 Q-14 -34 -4 -40 H8 Q26 -30 24 0 Z", f)
    s += p("M-20 -44 L-20 -64 L-9 -57 H3 L13 -64 L14 -44 Q12 -30 -3 -30 Q-18 -30 -20 -44 Z", f)
    return s + (e(-10, -42, 4, 6, M) if open_ else "") + lijn("M-24 -42 h-8 M-23 -38 l-8 3", I, 1.4)


def bloem(x, y, q, f, steel=0, hart=OK):
    s = (lijn(f"M{x} {y} V{y+steel}", I, 4.4) + lijn(f"M{x} {y} V{y+steel}", G, 2)) if steel else ""
    return s + "".join(c(x + q * .62 * math.cos(math.radians(a)), y + q * .62 * math.sin(math.radians(a)), q * .5, f, 'stroke-width="1.4"') for a in range(18, 378, 72)) + c(x, y, q * .4, hart, 'stroke-width="1.2"')


def tulp(x, y, f, steel, dx=0):
    d = f"M{x} {y} Q{x} {y+steel/2} {x+dx} {y+steel}"
    return lijn(d, I, 5) + lijn(d, G, 2.4) + p(f"M{x-8} {y-14} L{x-4} {y-8} L{x} {y-17} L{x+4} {y-8} L{x+8} {y-14} Q{x+11} {y+4} {x} {y+4} Q{x-11} {y+4} {x-8} {y-14} Z", f)


def hart(x, y, q, f=M, ex=""):
    return p(f"M{n(x)} {n(y+q)} C{n(x-1.7*q)} {n(y-.1*q)} {n(x-.9*q)} {n(y-1.3*q)} {n(x)} {n(y-.4*q)} C{n(x+.9*q)} {n(y-1.3*q)} {n(x+1.7*q)} {n(y-.1*q)} {n(x)} {n(y+q)} Z", f, ex)


def gevel(x, y, w, h, muur, dak, luik, ramen, licht=None, rij=1, nok=16):
    s = r(x, y - h, w, h, muur) + p(f"M{x-5} {y-h} L{x+6} {y-h-nok} H{x+w-6} L{x+w+5} {y-h} Z", dak)
    st = w / ramen
    for j in range(rij):
        for i in range(ramen):
            a, b = x + st * (i + .5), y - h + 12 + j * 40
            s += r(a - 13, b, 26, 24, luik, 0, 'stroke-width="1.6"') + r(a - 6.5, b, 13, 24, licht or LU, 0, 'stroke-width="1.6"')
    return s


def zitter(x, y, f, sp, hd=None, rok=False):
    """Zittend figuur van opzij, kijkt naar +sp; zitvlak op y-52."""
    T = lambda ps: [(x + sp * a, y + b) for a, b in ps]
    s = lid(T(((0, -56), (38, -56), (40, -6), (50, -5))), f if rok else I, 14)
    s += p(pt(T(((-15, -52), (-13, -106), (-4, -114), (8, -112), (14, -100), (14, -50)))) + " Z", f)
    s += c(x + sp * 3, y - 132, 18, f)
    s += lid(T(((2, -98), (22, -78), (46, -86))), f, 10)
    return s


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


def kat_v(x, y, q=1.0, f=I, spiegel=False, oog=OK):
    s = arm("M16 -6 Q40 -4 36 -26 Q34 -36 42 -40", f, 5)
    s += p("M-16 0 Q-20 -30 -8 -42 H8 Q24 -26 20 0 Z", f)
    s += p("M-18 -44 L-17 -68 L-7 -60 H5 L15 -68 L16 -44 Q0 -28 -18 -44 Z", f)
    s += e(-8, -49, 3, 3.6, oog, NS) + e(6, -49, 3, 3.6, oog, NS)
    return g(x, y, q, s, spiegel)


# ================================================================== eigen hulpjes reeks C
HO, HOD, HU, HUD = "#d8b98c", "#a9783f", "#b07b45", "#7d5229"
H1, H2, H3 = "#e9c7a4", "#b98a66", "#7a4f37"  # huidtinten
STEEN, WEI, TOM, ORA = "#cfc4b6", "#a9c98f", "#c9302c", "#d9772e"
DON = "#38302c"
OPA, OPB = ((-11, -69), (-26, -80), (-24, -100)), ((11, -69), (26, -82), (30, -102))


def arm(d, f, w=8): return lijn(d, I, w + 4) + lijn(d, f, w)
def zon(x, y, q): return c(x, y, q, OK) + "".join(lijn(f"M{x+(q+8)*math.cos(a):.1f} {y+(q+8)*math.sin(a):.1f} L{x+(q+17)*math.cos(a):.1f} {y+(q+17)*math.sin(a):.1f}", OK, 5) for a in [i * math.pi / 5 for i in range(10)])


def wolk(cs, f, ex=""):
    """Een wolk uit cirkels met alleen een buitenlijn."""
    return "".join(c(x, y, q, f, ex) for x, y, q in cs) + "".join(c(x, y, q - .8, f, NS) for x, y, q in cs)


def buste(x, y, f, h=64, hd=None, hf=OK, kop=None, a1=None, a2=None):
    """Bovenlijf achter een tafel, onderkant op y, hoogte h."""
    q = h / 64
    s = p(f"M{n(x-19*q)} {y} V{n(y-22*q)} Q{n(x-19*q)} {n(y-37*q)} {n(x-6*q)} {n(y-37*q)} H{n(x+6*q)} Q{n(x+19*q)} {n(y-37*q)} {n(x+19*q)} {n(y-22*q)} V{y} Z", f)
    for a, k in ((a1, -1), (a2, 1)):
        if a: s += lid([(x + k * 14 * q, y - 28 * q)] + [(x + u * q, y + v * q) for u, v in a], f, 7 * q)
    s += c(x, y - 50 * q, 12.5 * q, kop or f)
    return s + (hoed(hd, x, y - 50 * q, 1.15 * q, hf) if hd else "")


def fiets(x, y, q, f, spiegel=False, mandje=False, rot=0):
    fr = "M-30 -22 L-15 -48 M-30 -22 L-6 -20 L-16 -54 M-6 -20 L22 -50 L-15 -48 M20 -58 L31 -22"
    s = c(-30, -22, 21, "none", f'stroke-width="5"') + c(31, -22, 21, "none", f'stroke-width="5"') + c(-30, -22, 21, "none", f'stroke="{ST}" stroke-width="1.6"') + c(31, -22, 21, "none", f'stroke="{ST}" stroke-width="1.6"')
    s += lijn("M-45 -37 L-15 -7 M-45 -7 L-15 -37 M16 -37 L46 -7 M16 -7 L46 -37", GR, 1)
    s += lijn(fr, I, 7) + lijn(fr, f, 3.6) + lijn("M-25 -56 H-8", I, 6) + lijn("M20 -58 L19 -66 Q27 -70 32 -62", I, 4) + c(-6, -20, 5, GR)
    if mandje: s += p("M22 -62 H46 L42 -44 H26 Z", HU) + lijn("M24 -53 H44", HUD, 1.6)
    return g(x, y, q, s, spiegel, rot)


def renner(x, y, q, f, helm=W, fr=OK):
    s = c(-30, -22, 21, "none", 'stroke-width="4.4"') + c(32, -22, 21, "none", 'stroke-width="4.4"')
    s += lijn("M-16 -56 L-6 -22 L-30 -22 L-14 -46 L22 -52 L32 -22 M-6 -22 L22 -50", I, 6) + lijn("M-16 -56 L-6 -22 L-30 -22 L-14 -46 L22 -52 L32 -22 M-6 -22 L22 -50", fr, 3)
    s += lid(((-14, -62), (6, -44), (-12, -30)), DON, 7) + lijn("M22 -52 L34 -56 Q42 -52 36 -45", I, 3.4)
    s += p("M-24 -58 Q-26 -74 -6 -84 Q14 -94 24 -84 Q26 -76 12 -70 Q-2 -64 -6 -56 Q-16 -50 -24 -58 Z", f)
    s += lid(((-15, -61), (12, -48), (0, -14), (8, -13)), DON, 8) + lid(((16, -80), (24, -64), (36, -56)), f, 6.5)
    s += c(33, -92, 9.5, f) + p("M22 -92 Q22 -108 36 -106 Q46 -103 46 -94 Q34 -99 22 -92 Z", helm)
    return g(x, y, q, s)


def zonnebloem(x, y, q, steel, dx=0):
    s = lijn(f"M{x} {y} Q{x} {y+steel*.5:.0f} {x+dx} {y+steel}", I, 7) + lijn(f"M{x} {y} Q{x} {y+steel*.5:.0f} {x+dx} {y+steel}", GL, 3.6)
    m = y + steel * .62
    s += p(f"M{x} {m:.0f} q16 -16 28 -6 q-8 14 -28 6 Z M{x} {m+8:.0f} q-16 -16 -28 -6 q8 14 28 6 Z", GL, 'stroke-width="1.6"')
    ps = []
    for i in range(24):
        a, k = math.radians(i * 15), q if i % 2 else q * .68
        ps.append((round(x + k * math.cos(a), 1), round(y + k * math.sin(a), 1)))
    return s + p(pt(ps) + " Z", OK, 'stroke-width="1.6"') + c(x, y, q * .48, CHO, 'stroke-width="1.6"')


def koe(x, y, q):
    """Nieuwsgierige koeienkop van voren, kin op y."""
    s = p("M-26 -62 Q-62 -74 -64 -56 Q-52 -40 -26 -48 Z M26 -62 Q62 -74 64 -56 Q52 -40 26 -48 Z", W)
    s += p("M-20 -72 Q-38 -80 -34 -94 Q-24 -86 -10 -80 Z M20 -72 Q38 -80 34 -94 Q24 -86 10 -80 Z", ZA)
    s += p("M-28 -62 Q-28 -82 0 -82 Q28 -82 28 -62 L24 -24 H-24 Z", W) + p("M4 -81 Q28 -82 28 -62 L26 -38 Q8 -40 6 -58 Z", DON, NS) + p("M-28 -62 Q-28 -82 0 -82 Q28 -82 28 -62 L24 -24 H-24 Z", "none")
    s += e(0, -16, 32, 19, "#e8a5ad") + e(-12, -20, 4, 5, I) + e(12, -20, 4, 5, I) + c(-14, -52, 5, I) + c(15, -52, 5, W) + c(15, -52, 3, I)
    return g(x, y, q, s)


def meeuw(buit=""):
    """Meeuw kijkt naar links, poten op 0, circa 114 hoog."""
    m = lijn("M0 -30 V-2 M18 -32 V-2 M-12 0 H4 M6 0 H22", I, 7) + lijn("M0 -30 V-2 M18 -32 V-2 M-12 0 H4 M6 0 H22", "#e08a2e", 3.4)
    m += p("M50 -52 L92 -50 L88 -40 L48 -38 Z", I)
    m += p("M-40 -96 Q-40 -114 -22 -114 Q-4 -114 -4 -96 Q-2 -78 16 -74 L70 -54 L44 -42 Q22 -26 -6 -28 Q-34 -32 -36 -62 Q-34 -78 -40 -96 Z", W)
    m += p("M-6 -66 Q22 -78 78 -50 Q44 -38 14 -42 Q-8 -48 -6 -66 Z", "#9aa7ae") + lijn("M8 -56 Q30 -60 50 -52", W, 2.4) + buit
    m += p("M-38 -104 Q-58 -104 -64 -90 L-58 -92 L-38 -94 Z", "#e08a2e") + p("M-38 -94 L-58 -88 Q-52 -83 -36 -87 Z", "#e08a2e")
    return m + c(-25, -100, 3.4, I) + lijn("M-33 -108 L-20 -105", I, 2.6)


def ezel(f="#8d8580"):
    """Ezel naar links, hoeven op 0, oren tot circa -150."""
    s = arm("M58 -64 Q72 -50 66 -28", f, 4) + p("M60 -34 L72 -34 L68 -12 Z", DON)
    for d in ("M-20 -40 V-4", "M40 -42 V-4"): s += arm(d, GR, 9)
    for d in ("M-32 -40 V-4", "M52 -46 V-4"): s += arm(d, f, 10)
    s += "".join(r(a, -7, 15, 8, I, 2) for a in (-39, -27, 33, 45))
    s += p("M-38 -118 L-34 -152 Q-22 -148 -26 -114 Z", GR) + p("M-58 -116 L-64 -152 Q-50 -154 -44 -116 Z", f) + p("M-56 -120 L-60 -144 Q-52 -142 -49 -120 Z", ROZ, NS)
    s += p("M-60 -114 Q-46 -124 -30 -114 Q-20 -92 -6 -78 Q30 -84 52 -76 Q66 -66 62 -46 Q58 -32 30 -32 Q0 -26 -28 -32 Q-44 -36 -44 -60 L-48 -76 L-66 -66 Q-84 -62 -92 -72 Q-94 -84 -80 -94 Z", f)
    s += p("M-80 -93 Q-94 -84 -92 -72 Q-84 -62 -68 -67 Q-66 -82 -80 -93 Z", W) + c(-84, -80, 2.4, I) + c(-56, -98, 3.6, I) + lijn("M-84 -71 Q-76 -70 -70 -75", I, 2) + p("M-36 -120 Q-22 -118 -16 -98 Q-12 -86 0 -79 L-8 -77 Q-24 -86 -30 -102 Z", DON)
    return s


def kip(f=W):
    """Kip naar links, poten op 0, circa 74 hoog."""
    s = lijn("M-2 -16 V0 M10 -16 V0 M-8 0 H2 M4 0 H14", I, 6) + lijn("M-2 -16 V0 M10 -16 V0 M-8 0 H2 M4 0 H14", OK, 3)
    s += p("M-26 -58 Q-28 -70 -14 -70 Q-2 -70 -2 -56 Q4 -42 20 -44 Q28 -62 42 -58 Q46 -14 8 -12 Q-24 -12 -26 -58 Z", f) + p("M-24 -67 q-2 -10 6 -8 q4 -8 9 -1 q8 -2 5 10 Z", DR)
    return s + p("M-26 -62 L-40 -57 L-26 -53 Z", OK) + p("M-25 -53 q-7 7 -1 12 q6 -2 5 -11 Z", DR, 'stroke-width="1.4"') + c(-16, -61, 2.4, I) + p("M4 -36 Q24 -42 30 -32 Q22 -18 8 -22 Z", ZA if f == W else W)


def parasol(x, y, w, h, f1, f2, voet):
    s, k = r(x - 3, y, 6, voet - y, W), 6
    b = lambda i: x - w + 2 * w * i / k
    for i in range(k):
        s += p(f"M{x} {y-h} Q{n(x+(b(i)-x)*.85)} {n(y-h*.8)} {n(b(i))} {y} Q{n((b(i)+b(i+1))/2)} {y-9} {n(b(i+1))} {y} Q{n(x+(b(i+1)-x)*.85)} {n(y-h*.8)} {x} {y-h} Z", f1 if i % 2 else f2, 'stroke-width="1.6"')
    return s + c(x, y - h - 3, 4, OK)


def luifel(x, y, w, h, k, f1, f2):
    b = w / k
    return "".join(p(f"M{n(x+i*b)} {y} h{n(b)} v{h} q{n(-b/2)} {n(b*.5)} {n(-b)} 0 Z", f1 if i % 2 == 0 else f2, 'stroke-width="1.6"') for i in range(k)) + r(x - 5, y - 8, w + 10, 9, HT)


def fles(x, y, f=G, q=1.0):
    return g(x, y, q, p("M-7 0 V-24 Q-7 -32 -3 -35 V-48 H3 V-35 Q7 -32 7 -24 V0 Z", f) + r(-7, -21, 14, 11, W, 0, 'stroke-width="1.3"'))


def wijnglas(x, y, f=M, q=1.0):
    return g(x, y, q, lijn("M0 -12 V0 M-7 0 H7", I, 2.4) + p("M-9 -30 H9 Q10 -12 0 -12 Q-10 -12 -9 -30 Z", W, 'stroke-width="1.6"') + p("M-9 -23 H9 Q7 -12 0 -12 Q-7 -12 -9 -23 Z", f, NS))


def taart(x, y, w, f="#f0c878", kleur=G):
    """Hartige taart op een schaal, onderkant op y."""
    return e(x, y - 2, w * .62, 4, W) + p(f"M{n(x-w/2)} {y-14} L{n(x-w*.42)} {y-3} H{n(x+w*.42)} L{n(x+w/2)} {y-14} Z", GO) + e(x, y - 14, w / 2, 5.5, f) + "".join(c(x + u * w, y - 14 + v, 1.8, kleur, NS) for u, v in ((-.28, 0), (-.08, 2), (.1, -2), (.28, 1)))


def ster(x, y, q, f=OK, rot=0):
    ps = [(x + (q if i % 2 == 0 else q * .5) * math.cos(math.radians(rot - 90 + i * 36)), y + (q if i % 2 == 0 else q * .5) * math.sin(math.radians(rot - 90 + i * 36))) for i in range(10)]
    return p(pt(ps) + " Z", f)


# ------------------------------------------------------------------ 1
def vaderdag():
    d = [lucht("#d3e7f0"), zon(178, 40, 21)]
    d.append(p("M-6 124 Q150 90 330 116 T700 108 T910 112 V206 H-6 Z", "#c9dcb8") + huis(196, 126, 72, 34, M, W, G, 18, 2, False))
    d.append(boom(70, 158, .98))
    d.append("".join(r(x, 118, 11, 40, W, 3, 'stroke-width="1.6"') for x in range(120, 904, 26)) + r(116, 130, 800, 6, W, 0, 'stroke-width="1.6"'))
    d.append(p("M-6 154 Q200 144 440 152 T910 150 V206 H-6 Z", WEI))
    # rook
    d.append(wolk(((486, 84, 17), (470, 62, 22), (500, 54, 25), (446, 36, 24), (478, 26, 27), (518, 22, 28), (556, 34, 20), (414, 16, 22), (556, 8, 22)), "#6f6660"))
    d.append(lijn("M462 40 q10 -12 22 -2 q2 10 -8 10 M506 24 q12 -12 24 0 q2 12 -10 11 M480 70 q8 -10 17 0", ST, 2.6))
    # barbecue
    d.append(lijn("M462 146 L446 194 M516 146 L532 194 M456 174 H522", I, 8) + lijn("M462 146 L446 194 M516 146 L532 194 M456 174 H522", GR, 4) + c(532, 190, 7, DON))
    d.append("".join(p(f"M{x} 116 q-11 -14 2 -{h} q3 10 8 12 q7 10 -2 {h-12} Z", f, 'stroke-width="1.6"') for x, h, f in ((456, 30, OK), (476, 38, ORA), (498, 32, OK), (520, 28, ORA))))
    d.append(p("M430 118 H548 Q546 158 489 160 Q432 158 430 118 Z", M) + r(424, 112, 130, 8, DON, 3) + r(474, 134, 30, 6, MD, 3))
    d.append("".join(r(x, 103, 25, 9, I if k else "#8a4a2c", 4.5) for x, k in ((436, 1), (466, 0), (496, 1), (524, 1))))
    # vader met schort en tang, wappert de rook weg
    X = 616
    d.append(pop(X, 194, 158, G, ((-11, -69), (-26, -60), (-34, -52)), ((11, -69), (30, -74), (36, -94)), ((-5, -38), (-8, -2)), ((5, -38), (9, -2)), hd="stro", hf=OK, br=DON))
    d.append(p("M601 88 H631 L636 158 H596 Z", W) + r(604, 122, 24, 15, W, 2, 'stroke-width="1.4"') + lijn("M601 88 L606 78 M631 88 L626 78", W, 4) + hart(616, 106, 6, DR, 'stroke-width="1.4"'))
    d.append(lijn("M566 110 L532 98 M566 114 L534 106", I, 3.4) + p("M668 40 Q684 20 698 32 Q710 42 726 28 L730 56 Q714 70 700 60 Q686 50 672 60 Z", OK) + "".join(c(x, y, 2.6, W, NS) for x, y in ((682, 38), (694, 40), (690, 51), (704, 54), (707, 44), (718, 44), (716, 58))) + c(670, 48, 7, G) + lijn("M740 26 q8 8 6 20 M752 22 q10 12 7 28", GR, 2.6))
    # kind met emmer water: voor de zekerheid
    d.append(pop(734, 194, 108, DR, ((-11, -69), (-24, -58), (-34, -56)), ((11, -69), (-6, -52), (-26, -46)), ((-5, -38), (-14, -2)), ((5, -38), (10, -2)), hd="baret", hf=BL))
    d.append(p("M676 124 H712 L706 158 H682 Z", "#7fa7c2") + e(694, 124, 18, 5, LU) + p("M676 122 q-10 -8 -6 -16 q9 3 9 12 Z M690 118 q-2 -11 5 -15 q6 7 1 15 Z", LU, 'stroke-width="1.5"'))
    # hond hoopt op een worst
    d.append(g(366, 194, .74, hond(), True))
    # tafel met sla en cadeau
    d.append(r(786, 146, 8, 48, HT) + r(872, 146, 8, 48, HT) + r(774, 138, 118, 10, HU, 2))
    d.append(r(850, 108, 34, 30, OK) + r(863, 108, 8, 30, M, 0, 'stroke-width="1.4"') + p("M867 108 q-16 -14 -17 -3 q3 6 17 3 q16 -14 17 -3 q-3 6 -17 3 Z", M) + fles(832, 138, M, .9))
    d.append(wolk(((790, 116, 8), (802, 111, 9), (814, 116, 8)), GL, 'stroke-width="1.6"') + c(797, 114, 4, TOM, 'stroke-width="1.2"') + c(810, 113, 4, TOM, 'stroke-width="1.2"') + p("M780 118 H824 Q822 138 802 138 Q782 138 780 118 Z", W))
    return d


# ------------------------------------------------------------------ 2
def wielerronde():
    d = [lucht(ZOMER), e(130, 34, 54, 10, W, NS), e(172, 26, 36, 10, W, NS)]
    d.append(p("M-6 116 Q150 74 330 98 T700 88 T910 96 V206 H-6 Z", "#c9dcb8"))
    d.append(gevel(306, 142, 96, 74, "#f0d2a4", M, G, 2) + gevel(406, 142, 84, 60, W, GR, "#7ea3bf", 2) + r(496, 46, 44, 96, ZA) + p("M490 46 L518 16 L546 46 Z", M) + c(518, 64, 11, W) + lijn("M518 64 V57 M518 64 l5 3", I, 2) + gevel(544, 142, 108, 70, ROZ, M, W, 2) + gevel(656, 142, 74, 56, "#f0d2a4", GR, M, 2))
    d.append(p("M-6 142 Q200 132 440 140 T910 138 V206 H-6 Z", WEI) + p("M-6 156 H910 V206 H-6 Z", GR) + lijn("M-6 162 H910", W, 2.4) + "".join(r(x, 180, 40, 4, W, 0, NS) for x in range(20, 904, 84)))
    d.append(r(297, 14, 6, 144, W) + r(737, 18, 6, 140, W) + slinger(300, 22, 740, 26, 12, 17, (M, OK, G, W), 9))
    # koe achter de schutting
    d.append(p("M784 150 Q776 98 820 92 H914 V154 H784 Z", W) + p("M850 93 H914 V130 Q872 134 850 93 Z", DON, 'stroke-width="1.6"'))
    d.append(koe(806, 126, 1.08) + zonnebloem(776, 118, 13, 1) + arm("M792 114 L780 118", GL, 3))
    d.append("".join(r(x, 118, 9, 40, HU, 2) for x in (742, 802, 862)) + r(734, 130, 180, 8, HU, 2) + r(734, 146, 180, 7, HU, 2))
    # peloton
    d.append(renner(404, 178, .92, G, OK, W) + renner(500, 178, .92, "#5f86b8", M, W) + renner(596, 178, .92, ORA, W, M))
    d.append(renner(350, 196, 1.08, ROZ, M, G) + renner(452, 196, 1.08, W, DR, BL) + renner(556, 196, 1.08, M, OK, W) + renner(664, 196, 1.08, LIL, W, OK))
    # zonnebloemen vooraan
    for x, y, q, s in ((36, 124, 21, 80), (92, 104, 25, 100), (150, 128, 21, 76), (204, 114, 23, 90), (258, 140, 18, 64)):
        d.append(zonnebloem(x, y, q, s))
    d.append(p("M-6 194 Q140 180 292 206 H-6 Z", GL))
    return d


# ------------------------------------------------------------------ 3
def hemelvaart():
    d = [lucht("#d6eaf3"), zon(112, 44, 21), e(230, 34, 44, 9, W, NS)]
    d.append(p("M-6 112 Q120 76 300 98 T640 88 T910 98 V206 H-6 Z", "#c9dcb8") + p("M-6 134 Q180 116 420 126 T910 124 V160 H-6 Z", "#8fb9cc") + lijn("M60 140 q10 -5 20 0 t20 0 M200 136 q10 -5 20 0 t20 0", W, 2.4))
    d.append(p("M136 128 H176 L168 138 H144 Z", M) + p("M156 126 V94 L138 126 Z", W) + p("M160 126 V100 L172 126 Z", OK))
    d.append(p("M-6 154 Q200 142 460 152 T910 150 V206 H-6 Z", WEI))
    # bomen
    for x in (394, 706):
        d.append(p(f"M{x-13} 178 Q{x-6} 110 {x-10} 30 H{x+10} Q{x+6} 110 {x+14} 178 Z", HT) + lijn(f"M{x-2} 80 q4 24 -1 48", GR, 2))
        d.append(wolk(((x - 44, 24, 26), (x - 20, 2, 30), (x + 18, 0, 32), (x + 46, 22, 25), (x + 4, 30, 24)), GL) + lijn(f"M{x-40} 22 q8 -8 16 0 M{x+8} 14 q8 -8 16 0 M{x+34} 26 q8 -8 16 0", G, 2.6))
    # hangmat met slaper
    d.append(lijn("M400 82 L450 104 M700 82 L650 104", I, 4))
    d.append(lid(((612, 116), (640, 96), (654, 66)), DON, 12) + lid(((606, 120), (636, 104), (668, 78)), DON, 12) + p("M648 68 l2 -18 l14 4 l-3 18 Z M662 80 l6 -16 l14 7 l-7 15 Z", W))
    d.append(p("M480 124 Q486 100 520 102 Q570 104 620 116 L600 146 H500 Z", G) + c(478, 98, 18, G) + g(472, 86, 1, e(0, 0, 31, 7, OK) + p("M-15 -2 Q-15 -21 0 -21 Q15 -21 15 -2 Q0 3 -15 -2 Z", OK) + lijn("M-14 -5 Q0 0 14 -5", M, 4), rot=-24))
    d.append(p("M444 100 Q462 160 550 162 Q638 160 656 100 Q634 128 550 130 Q466 128 444 100 Z", M) + lijn("M458 122 Q494 146 550 146 Q606 146 642 122", OK, 4) + lijn("M498 128 V152 M550 131 V161 M602 128 V152", W, 3))
    d.append(lid(((536, 110), (546, 136), (540, 172)), G, 9) + wijnglas(538, 196, OK, .9))
    # snurkwolkjes zonder letters
    d.append(c(500, 66, 3.5, W, 'stroke-width="1.4"') + c(512, 54, 5, W, 'stroke-width="1.5"') + c(528, 38, 8, W, 'stroke-width="1.6"'))
    # fietsen tegen de boom
    d.append(fiets(322, 184, 1.12, M, False, True) + fiets(350, 194, 1.12, OK, True))
    # picknick
    d.append(p("M746 170 H894 L912 200 H724 Z", W) + "".join(p(f"M{752+i*42} 170 h20 L{n(752.0+i*48)} 200 h-26 Z", DR, NS) for i in range(4)) + p("M746 170 H894 L912 200 H724 Z", "none"))
    d.append(p("M812 142 H870 L864 180 H818 Z", HU) + lijn("M815 154 H867 M817 166 H865", HUD, 2.2) + lijn("M816 142 Q841 100 866 142", I, 6) + lijn("M816 142 Q841 100 866 142", HU, 2.6) + p("M836 142 L840 120 Q852 114 858 124 L856 142 Z", W))
    d.append(fles(888, 186, G, .95) + e(782, 184, 21, 5, W) + p("M764 182 L796 168 V182 Z", OK) + c(784, 178, 2.4, GOD, NS))
    # mieren stelen het stokbrood
    d.append(lijn("M640 178 L718 184", I, 13) + lijn("M640 178 L718 184", GO, 9) + lijn("M654 176 l4 6 M672 177 l4 6 M690 179 l4 6", GOD, 2.4))
    d.append("".join(c(x - 5, 193, 3, I, NS) + c(x, 193, 2.6, I, NS) + c(x + 6, 193, 3.6, I, NS) + lijn(f"M{x-3} 193 l-4 5 M{x} 193 v5 M{x+3} 193 l4 5", I, 1.4) for x in (616, 648, 670, 692, 714)))
    return d


# ------------------------------------------------------------------ 4
def pinksteren():
    d = [lucht("#d6eaf3"), zon(80, 40, 20)]
    d.append(p("M-6 128 Q140 96 330 116 T610 110 V206 H-6 Z", "#c9dcb8") + boom(56, 162, .8, GL) + boom(160, 158, .92, "#a9c98f", HT, W) + boom(256, 154, .7, GL))
    # cafe
    d.append(r(556, -6, 354, 172, "#f4e3c4") + r(582, 50, 128, 86, LU) + lijn("M646 50 V136", G, 5) + r(582, 50, 128, 86, "none", 0, f'stroke="{G}" stroke-width="5"') + r(730, 48, 46, 118, G) + r(738, 56, 30, 60, LU) + r(796, 50, 128, 86, LU) + lijn("M850 50 V136 M796 50 V136 H910", G, 5))
    d.append(luifel(568, 10, 350, 28, 13, M, W))
    d.append(grond(160, "#ece0cd") + lijn("M-6 184 H910", ST, 2))
    # de volle stalling
    d.append(arm("M330 176 H560", GR, 5))
    for i, (f, m) in enumerate(((M, 0), (G, 1), (OK, 0), ("#5f86b8", 1), (ORA, 0), (LIL, 1))):
        d.append(fiets(362 + i * 33, 184 + (i % 2) * 5, 1.06, f, i % 3 == 1, m))
    # vogel broedt al in het mandje
    d.append('<g transform="translate(-3 13)">' + p("M478 50 Q476 36 490 36 Q493 28 501 30 L509 33 L502 37 Q502 50 492 52 Z", "#5f86b8") + c(499, 34, 1.6, I) + p("M479 48 L468 42 L480 40 Z", "#5f86b8") + "</g>")
    d.append(fiets(452, 126, 1.0, DR, False, True, -9))
    # zoeker met fiets op de schouder
    d.append(pop(278, 194, 124, G, ((-11, -69), (-22, -84), (-20, -100)), ((11, -69), (24, -80), (24, -100)), ((-5, -38), (-14, -2)), ((5, -38), (12, -2))))
    d.append(fiets(284, 82, 1.0, W) + lijn("M246 24 l-8 -8 M252 14 l-4 -10 M326 16 l6 -10", M, 3))
    # terras
    def gast(x, f, sp, rok=False): return g(x, 194, .74, zitter(0, 0, f, sp, rok=rok))
    for x, s in ((632, 1), (724, -1), (804, 1), (888, -1)):
        k = f"M{x-s*13} 118 V192 M{x-s*13} 157 H{x+s*13} V192"
        d.append(lijn(k, I, 6) + lijn(k, G, 2.8))
    d.append(gast(632, M, 1) + gast(724, OK, -1, True) + gast(804, "#5f86b8", 1) + gast(888, G, -1, True))
    for x in (678, 846):
        d.append(lijn(f"M{x} 140 V190 M{x-15} 192 H{x+15}", I, 5) + e(x, 138, 27, 5, W))
    d.append(p("M660 136 l3 -22 h12 l3 22 Z", OK) + p("M661 119 h16 v-6 q-8 -5 -16 0 Z", W, 'stroke-width="1.5"') + wijnglas(692, 137, ROZ, .9) + wijnglas(834, 137, M, .9) + p("M852 136 h16 l3 -20 h-22 Z", ORA) + lijn("M862 116 l5 -12", M, 3))
    return d


# ------------------------------------------------------------------ 5
def augustus():
    d = [lucht("#46507a"), p("M-6 206 V84 Q440 40 910 66 V206 Z", "#c98a7a", NS), p("M-6 206 V120 Q440 88 910 106 V206 Z", "#eab98a", NS)]
    d.append("".join(c(x, y, 1.7, W, NS) for x, y in ((40, 46), (110, 60), (170, 44), (244, 56), (560, 40), (640, 48), (860, 44))))
    d.append(gevel(-10, 162, 116, 74, "#7a5558", "#3b2a35", M, 3, WARM) + gevel(110, 162, 110, 58, "#6b4a52", "#3b2a35", G, 2, WARM) + boom(262, 164, .96, "#3f6b48") + gevel(752, 162, 162, 76, "#6b4a52", "#3b2a35", M, 3, WARM))
    d.append(grond(158, "#d5b58d"))
    d.append(r(318, 22, 6, 150, HT) + r(738, 22, 6, 150, HT))
    d.append(lampjes(-10, 18, 321, 24, 16, 9) + lampjes(321, 22, 741, 22, 12, 12) + lampjes(741, 24, 914, 14, 12, 5))
    # gasten aan de lange tafel
    lui = ((364, M, "baret", G), (414, G, "stro", OK), (464, OK, None, 0), (514, "#5f86b8", "stro", W), (564, W, None, 0), (614, ORA, "baret", M), (664, LIL, "stro", OK), (708, G, None, 0))
    for i, (x, f, h, hf) in enumerate(lui):
        a1 = ((-20, -44), (-17, -56)) if i in (3, 7) else None
        a2 = ((20, -44), (17, -56)) if i in (2, 6) else None
        d.append(buste(x, 138, f, 66, h, hf, None, a1, a2))
    d.append(wijnglas(486, 82, M, .85) + wijnglas(494, 82, M, .85) + wijnglas(684, 82, M, .85) + wijnglas(692, 82, M, .85))
    d.append(p("M334 132 H734 L750 178 Q734 170 716 178 Q696 170 676 178 Q656 170 636 178 Q616 170 596 178 Q576 170 556 178 Q536 170 516 178 Q496 170 476 178 Q456 170 436 178 Q416 170 396 178 Q376 170 356 178 Q336 170 318 178 Z", W) + p("M334 132 H734 L738 143 H330 Z", M, 'stroke-width="1.4"'))
    d.append(fles(390, 134, G, .9) + fles(590, 134, M, .9) + taart(440, 134, 40) + e(538, 132, 30, 5, W) + p("M514 130 Q514 108 538 108 Q562 108 562 130 Z", "#c98a45") + lijn("M556 118 L574 108", I, 7) + lijn("M556 118 L574 108", "#c98a45", 3.4) + c(576, 107, 4, W) + taart(646, 134, 40, TOM, OK))
    d.append(lijn("M344 178 V194 M724 178 V194", I, 7) + lijn("M344 178 V194 M724 178 V194", HU, 3))
    # kat onder het kleed met een kippenpoot
    d.append(g(430, 196, .74, kat(DON)) + p("M382 188 q10 -12 24 -2 q2 8 -8 9 q-10 1 -16 -7 Z", "#c98a45") + lijn("M384 189 L370 192", I, 6) + lijn("M384 189 L370 192", W, 3))
    # jeu de boules
    d.append("".join(c(x, y, 10, "#9aa7ae") + lijn(f"M{x-6} {y-4} Q{x} {y-8} {x+6} {y-3}", W, 2) for x, y in ((578, 190), (612, 187), (672, 191))) + c(640, 193, 5, DR))
    d.append(lijn("M776 88 Q716 72 690 150", W, 2.4, 'stroke-dasharray="3 7"') + c(766, 86, 10, "#9aa7ae") + lijn("M760 82 q6 -4 12 1", W, 2))
    d.append(pop(836, 196, 142, M, ((-11, -69), (-28, -76), (-42, -80)), ((11, -69), (26, -60), (32, -46)), ((-5, -38), (-18, -22), (-14, -2)), ((5, -38), (18, -2)), hd="stro", hf=OK, br="#5f86b8") + c(882, 134, 9, "#9aa7ae"))
    return d


# ------------------------------------------------------------------ 6
def chrysant(x, y, q, f, f2, pot="#a8543a"):
    """Bolle chrysant in pot, onderkant op y."""
    s = p("M-30 -40 H30 L23 0 H-23 Z", pot) + r(-34, -48, 68, 12, pot, 2)
    s += p("M-50 -52 Q-66 -92 -40 -112 Q-20 -136 8 -130 Q42 -132 52 -104 Q66 -78 48 -52 Q0 -36 -50 -52 Z", G)
    st, ht = "", ""
    for ry, xs in ((-118, (-18, 6, 28)), (-101, (-40, -17, 7, 31, 48)), (-82, (-51, -28, -4, 20, 43)), (-63, (-40, -16, 9, 33, 50))):
        for a in xs:
            s += c(a, ry, 12.5, f)
            st += f"M{a-7} {ry}h14m-7-7v14m-5-2l10-10m0 10l-10-10"
            ht += f"M{a} {ry}h.1"
    s += lijn(st, f2, 1.5) + lijn(ht, OK, 6)
    return g(x, y, q, s)


def allerheiligen():
    d = [lucht("#dcdcda"), e(150, 34, 90, 10, W, NS + ' opacity=".6"'), e(560, 22, 110, 9, W, NS + ' opacity=".6"')]
    d.append(p("M-6 110 Q160 78 330 96 T910 82 V206 H-6 Z", "#c4c9bd") + kaal(64, 116, 74) + boom(186, 122, .7, "#b98a4a") + boom(860, 100, .8, "#b98a4a") + kaal(746, 96, 80))
    # oude muur
    d.append(p("M-6 108 H250 L262 72 H640 L652 62 H910 V172 H-6 Z", STEEN))
    d.append(p("M-10 100 H252 V112 H-10 Z M254 64 H646 V77 H254 Z M642 54 H914 V67 H642 Z", ZA))
    st = ((18, 126, 40), (76, 142, 46), (150, 124, 38), (206, 146, 34), (284, 92, 44), (346, 108, 36), (410, 88, 46), (300, 130, 40), (476, 104, 34), (536, 90, 42), (600, 112, 36), (668, 82, 44), (740, 98, 36), (806, 80, 42), (864, 104, 38), (694, 124, 40), (790, 132, 40), (120, 156, 34), (560, 136, 40))
    d.append("".join(r(x, y, w, 13, ("#dcd2c5", "#bdb1a2", "#c6b9a8")[i % 3], 4, 'stroke-width="1.4"') for i, (x, y, w) in enumerate(st)))
    # klimop
    d.append(lijn("M900 60 Q872 84 884 116 Q892 140 876 166", I, 5) + lijn("M900 60 Q872 84 884 116 Q892 140 876 166", G, 2.4) + "".join(p(f"M{x} {y} q-12 -6 -9 -16 q9 -4 13 4 q10 -3 11 7 q-5 9 -15 5 Z", GL, 'stroke-width="1.4"') for x, y in ((880, 82), (894, 98), (874, 112), (892, 132), (876, 146), (886, 166), (902, 76))))
    d.append(p("M-6 168 H910 V206 H-6 Z", "#b9ad9d") + r(318, 164, 520, 14, ZA, 2))
    # gieter
    d.append(g(262, 194, .92, lijn("M-22 -34 Q-46 -30 -40 -56 Q-26 -74 2 -50", I, 8) + lijn("M-22 -34 Q-46 -30 -40 -56 Q-26 -74 2 -50", "#7f9a8a", 4) + p("M18 -18 L52 -52 L60 -46 L22 -2 Z", "#7f9a8a") + p("M48 -58 L66 -42 L70 -46 L52 -62 Z", "#7f9a8a") + p("M-24 -46 H20 L24 0 H-28 Z", "#7f9a8a")))
    d.append(chrysant(386, 168, .82, W, ST) + chrysant(748, 168, .82, ROZ, "#b8707c") + chrysant(482, 192, 1.12, OK, GOD) + chrysant(642, 192, 1.12, "#a8434f", MD, "#8a4a35") + chrysant(562, 196, .74, LIL, "#5f4d86") + chrysant(838, 194, .86, W, ST, "#8a4a35"))
    # roodborstje op de muur, gevallen bladeren
    d.append(g(326, 63, 1.0, lijn("M-2 -4 V0 M5 -4 V0", I, 2) + p("M-16 -20 Q-14 -32 -2 -30 Q8 -26 14 -14 L30 -8 L14 -4 Q-14 0 -16 -20 Z", "#8d7a66") + p("M-16 -20 Q-14 -28 -6 -26 Q-2 -12 -6 -6 Q-15 -10 -16 -20 Z", ORA, 'stroke-width="1.4"') + p("M-16 -23 L-23 -21 L-16 -18 Z", I) + c(-8, -25, 1.8, I)))
    d.append("".join(p(f"M{x} {y} q6 -8 13 0 q-7 7 -13 0 Z", f, 'stroke-width="1.3"') for x, y, f in ((70, 186, "#b98a4a"), (128, 196, M), (190, 184, OK), (338, 194, M), (714, 194, "#b98a4a"), (30, 178, M))))
    return d


# ------------------------------------------------------------------ 7
def verkiezingen():
    d = [lucht("#efe6da"), r(-6, 118, 916, 50, ZA, 0, NS) + lijn("M-6 118 H910", ST, 3)]
    d.append(grond(164, "#c9b093") + lijn("M-6 186 H910", "#ab9173", 2))
    # raam en deur links
    d.append(r(54, 18, 104, 84, W) + r(62, 26, 88, 68, LENTE) + p("M62 94 V80 Q106 62 150 76 V94 Z", WEI, 'stroke-width="1.5"') + lijn("M106 26 V94 M62 58 H150", W, 5) + r(46, 100, 120, 7, W))
    # rij mensen
    rij = ((246, 106, G, "stro", OK, False), (304, 112, LIL, None, 0, True), (362, 106, "#5f86b8", "baret", M, False))
    for x, h, f, hd, hf, rok in rij:
        d.append(pop(x, 194, h * 1.08, f, ARM1, ((11, -69), (20, -56), (27, -48)), ((-5, -38), (-9, -2)), ((5, -38), (9, -2)), rok=rok, hd=hd, hf=hf))
        yy = 194 - h * 1.08 * .48
        d.append(f'<rect x="{n(x+h*.29-3)}" y="{n(yy-7)}" width="18" height="12" fill="{W}" stroke-width="1.6"/>')
    d.append(pop(424, 194, 128, M, ARM1, ((11, -69), (34, -96), (63, -124)), ((-5, -38), (-9, -2)), ((5, -38), (9, -2)), hd="stro", hf=W))
    # grote doorzichtige stembus op tafel, hand met envelop
    d.append(p("M456 142 H640 L648 194 H448 Z", G) + r(446, 134, 204, 10, HU, 2))
    d.append(buste(616, 134, GR, 74, None, OK, None, ((-24, -8), (-34, -14))))
    d.append(r(480, 62, 104, 72, "#e4eef2", 3))
    for x, y, a, f in ((506, 120, -12, W), (536, 124, 8, "#c9d6e6"), (562, 118, -6, W), (520, 106, 14, "#c9d6e6"), (550, 104, -16, W)):
        d.append(f'<g transform="translate({x} {y}) rotate({a})">' + r(-16, -9, 32, 18, f, 0, 'stroke-width="1.5"') + lijn("M-16 -9 L0 3 L16 -9", I, 1.3) + "</g>")
    d.append(lijn("M490 72 V104", W, 4) + r(474, 52, 116, 12, GR, 3) + r(510, 54, 44, 5, I, 2, NS))
    d.append(f'<g transform="translate(532 34) rotate(-6)">' + r(-26, -17, 52, 36, W) + lijn("M-26 -17 L0 4 L26 -17", I, 2) + "</g>" + c(507, 35, 7, M))
    # stemhokjes met gordijnen; onder het derde gordijn poten en een staart
    d.append(r(656, 24, 226, 12, HT))
    for i, f in enumerate((OK, "#8fa3ad", OK)):
        x = 665 + i * 73
        d.append(r(x, 36, 68, 150, "#8a7663", 0, NS))
        if i == 0: d.append(lid(((x + 26, 150), (x + 25, 184)), DON, 9) + lid(((x + 42, 150), (x + 43, 184)), DON, 9))
        if i == 1: d.append(lid(((x + 24, 150), (x + 22, 184)), M, 9) + lid(((x + 40, 150), (x + 42, 184)), M, 9))
        if i == 2: d.append(lid(((x + 12, 150), (x + 12, 184)), "#5f86b8", 9) + lid(((x + 27, 150), (x + 27, 184)), "#5f86b8", 9) + "".join(r(x + a, 156, 7, 30, HO, 3) for a in (40, 50)) )
        d.append(p(f"M{x+2} 38 H{x+66} V152 Q{x+58} 160 {x+50} 152 Q{x+42} 160 {x+34} 152 Q{x+26} 160 {x+18} 152 Q{x+10} 160 {x+2} 152 Z", f) + lijn(f"M{x+18} 46 V146 M{x+34} 46 V146 M{x+50} 46 V146", I, 1.5, 'opacity=".45"') + lijn(f"M{x+2} 41 H{x+66}", I, 3))
    d.append("".join(r(x, 24, 9, 170, HT) for x in (656, 729, 802, 875)))
    d.append(arm("M868 165 Q898 172 894 146", HO, 6))
    return d


# ------------------------------------------------------------------ 8
def mimosa(x, y, q, rot=0, spiegel=False):
    s = lijn("M0 0 Q60 -10 120 12 T230 40", I, 7) + lijn("M0 0 Q60 -10 120 12 T230 40", HT, 3.4)
    for a, b in ((30, -6), (76, -2), (122, 12), (168, 26), (208, 34)):
        s += p(f"M{a} {b} Q{a+4} {b-34} {a+34} {b-42} Q{a+32} {b-12} {a} {b} Z M{a} {b} Q{a+4} {b+32} {a+34} {b+40} Q{a+32} {b+12} {a} {b} Z", "#6f9a72", 'stroke-width="1.4"')
    for i in range(46):
        a = 14 + i * 4.8
        b = (-6 + (a / 230) ** 1.6 * 46) + ((i * i * 7 + i * 13) % 43 - 21)
        s += c(round(a, 1), round(b, 1), 7 + i % 3, "#f0c93f", 'stroke-width="1.3"')
    return g(x, y, q, s, spiegel, rot)


def vrouwendag():
    d = [lucht("#dbe8ee"), p("M-6 150 Q200 108 450 134 T910 124 V206 H-6 Z", "#b9d0b0")]
    d.append(gevel(20, 146, 70, 40, W, M, G, 2, nok=14) + gevel(98, 142, 58, 32, "#f0d2a4", GR, M, 2, nok=12))
    def v(x, top, w, f, huid, haar, voor=""):
        """Halfportret: haar achter, lijf, hoofd, haar voor."""
        y = top + 34
        s = (haar or "") and f'<g transform="translate({x} {y})">{haar}</g>'
        s += p(f"M{x-w} 206 V{y+66} Q{x-w} {y+38} {x-w+30} {y+36} H{x+w-30} Q{x+w} {y+38} {x+w} {y+66} V206 Z", f)
        s += r(x - 9, y + 18, 18, 24, huid, 6) + c(x, y, 25, huid)
        return s + (f'<g transform="translate({x} {y})">{voor}</g>' if voor else "")
    # oudere vrouw met knot en bril
    d.append(v(338, 50, 46, "#6d5a94", H1, c(6, -30, 13, ST), p("M-26 4 Q-30 -28 0 -28 Q30 -28 26 4 Q20 -14 0 -14 Q-20 -14 -26 4 Z", ST) + c(-9, 3, 8, W, 'fill-opacity=".6"') + c(11, 3, 8, W, 'fill-opacity=".6"') + lijn("M-1 3 h4", I, 2) + "".join(c(a, b, 3.6, W, 'stroke-width="1.2"') for a, b in ((-16, 38), (-6, 43), (6, 43), (16, 38)))))
    # monteur met pet en steeksleutel
    d.append(v(562, 22, 54, W, H3, p("M-28 34 Q-38 -30 0 -32 Q38 -30 28 34 Z", I), p("M-27 -6 Q-28 -34 0 -34 Q28 -34 27 -6 Q0 -14 -27 -6 Z", DR) + p("M-26 -7 Q-44 -8 -44 0 Q-20 -2 -4 -9 Z", DR)) + p("M530 206 V112 H594 V206 Z", "#4f77a8") + lijn("M534 112 L542 88 M590 112 L582 88", "#4f77a8", 9) + c(538, 118, 3.4, OK) + c(586, 118, 3.4, OK) + r(548, 138, 28, 24, "#4f77a8", 2))
    # bouwhelm
    d.append(v(448, 32, 52, G, H2, p("M-28 40 Q-34 -20 0 -26 Q34 -20 28 40 Q0 52 -28 40 Z", CHO), p("M-27 -6 Q-27 -36 0 -36 Q27 -36 27 -6 Z", OK) + r(-33, -9, 66, 8, OK, 4) + lijn("M0 -35 V-10", GOD, 5)))
    # jonge vrouw met krullen en vuist omhoog
    d.append(v(676, 38, 50, M, H2, "".join(c(a, b, 15, CHD) for a, b in ((-24, 6), (-26, -12), (-14, -26), (4, -30), (20, -22), (28, -4), (24, 12)))+ c(0, -8, 24, CHD, NS), p("M-24 -6 Q-10 -22 24 -6 Q22 -26 0 -26 Q-22 -26 -24 -6 Z", CHD, NS)))
    d.append(arm("M714 122 Q742 112 738 58", M, 17) + r(727, 36, 22, 22, H2, 7) + lijn("M734 38 v10 M741 38 v10", I, 1.6))
    # meisje met vlechten
    d.append(v(798, 84, 38, OK, H1, lijn("M-22 0 Q-42 14 -36 40 M22 0 Q42 14 36 40", I, 15) + lijn("M-22 0 Q-42 14 -36 40 M22 0 Q42 14 36 40", "#c8762e", 11), p("M-26 0 Q-28 -28 0 -28 Q28 -28 26 0 Q14 -18 0 -10 Q-14 -18 -26 0 Z", "#c8762e") + c(-37, 40, 5, DR) + c(37, 40, 5, DR)))
    # armen in elkaar en een steeksleutel
    d.append(arm("M394 206 Q402 168 392 142", "#6d5a94", 13) + arm("M504 206 Q514 164 500 136", G, 14) + arm("M618 206 Q630 170 616 138", W, 14))
    d.append(g(626, 186, 1.0, p("M-6 34 V-30 Q-20 -40 -12 -58 L-5 -46 H5 L12 -58 Q20 -40 6 -30 V34 Z", "#9aa7ae"), rot=8) + r(614, 172, 26, 18, H3, 7))
    # mimosa: boven links en rechts, en een tak in de hand van het meisje
    d.append(mimosa(-14, 22, 1.12, 2) + mimosa(922, 6, .66, -3, True))
    d.append(g(850, 206, .8, lijn("M0 0 V-60 M0 -30 L-18 -66 M0 -30 L20 -62", I, 6) + lijn("M0 0 V-60 M0 -30 L-18 -66 M0 -30 L20 -62", G, 3) + "".join(c(a, b, 9, "#f0c93f", 'stroke-width="1.4"') for a, b in ((-24, -66), (-12, -74), (-20, -52), (0, -64), (-4, -84), (10, -78), (22, -64), (16, -50), (28, -76), (2, -48)))) + arm("M828 162 Q840 186 850 184", OK, 12) + c(852, 184, 8, H1))
    return d


# ------------------------------------------------------------------ 9
def burenfeest():
    d = [lucht("#d6eaf3")]
    d.append(gevel(-10, 158, 126, 88, "#f0d2a4", M, "#7ea3bf", 2, rij=1) + gevel(120, 158, 112, 112, W, GR, G, 2, rij=2) + gevel(236, 158, 130, 92, ROZ, M, W, 2, rij=1) + gevel(370, 158, 130, 118, W, M, "#7ea3bf", 2, rij=2) + gevel(504, 158, 136, 96, "#f0d2a4", GR, M, 2) + gevel(644, 158, 120, 122, ZA, M, G, 2, rij=2) + gevel(768, 158, 146, 90, W, GR, "#7ea3bf", 2))
    d.append(r(42, 118, 24, 40, M) + r(290, 120, 24, 38, G))
    d.append(grond(156, "#cfc6bb") + lijn("M-6 162 H910", W, 3))
    d.append(slinger(-10, 8, 300, 14, 14, 12, (M, OK, G, W), 9) + slinger(300, 14, 620, 14, 16, 12, (OK, G, W, M), 9) + slinger(620, 14, 914, 8, 14, 11, (G, W, M, OK), 9))
    # buren achter de tafel
    d.append(buste(470, 142, "#5f86b8", 70, "stro", OK, None, ((-24, -18), (-20, -6))) + buste(536, 142, M, 72, None, OK, None, ((-22, -44), (-28, -62))) + wijnglas(505, 82, M, .9) + buste(604, 142, OK, 70, "baret", G))
    # tafels met geruit kleed
    d.append(p("M420 136 H668 L678 172 H410 Z", W) + "".join(p(f"M{428+i*41} 136 h20 l{n(-2+i*.8)} 36 h-21 Z", DR, NS) for i in range(6)) + p("M420 136 H668 L678 172 H410 Z", "none"))
    d.append(lijn("M432 172 V194 M656 172 V194 M544 172 V194", I, 7) + lijn("M432 172 V194 M656 172 V194 M544 172 V194", HU, 3.4))
    d.append(taart(452, 138, 50) + taart(512, 138, 50) + taart(576, 138, 50) + fles(618, 138, M, .8) + taart(648, 138, 34) )
    # iedereen bracht dezelfde quiche mee
    dr1, dr2 = ((-11, -69), (4, -54), (22, -52)), ((11, -69), (22, -58), (30, -52))
    d.append(pop(366, 196, 124, G, dr1, dr2, ((-5, -38), (-14, -2)), ((5, -38), (12, -2)), hd="stro", hf=W) + taart(404, 130, 58))
    d.append('<g transform="translate(44 0)">' + pop(732, 196, 128, LIL, dr1, dr2, ((-5, -38), (-14, -2)), ((5, -38), (12, -2)), rok=True, sp=-1) + p("M718 86 Q712 64 734 66 Q754 68 750 92 Q742 78 734 74 Q726 76 718 86 Z", CHO) + taart(692, 128, 58) + "</g>")
    # buurman met een stoel op zijn hoofd
    st = "M-20 0 H20 M-20 0 V-34 M20 0 V-34 M20 0 L20 40 M20 34 H20"
    d.append(pop(292, 196, 116, M, OPA, OPB, ((-5, -38), (-13, -2)), ((5, -38), (13, -2))))
    d.append(r(262, 72, 58, 9, HU, 2) + lijn("M267 72 V44 M315 72 V44 M315 81 V124 M315 104 V116", I, 7) + lijn("M267 72 V44 M315 72 V44 M315 81 V124", HU, 3.4))
    # kind en hond, die ook wel quiche lust
    d.append(pop(862, 196, 96, ORA, OPA, OPB, ((-5, -38), (-18, -20), (-20, -2)), ((5, -38), (10, -2)), hd="feest", hf=G))
    d.append(g(680, 197, .62, hond()))
    return d


# ------------------------------------------------------------------ 10
def dierendag():
    d = [lucht("#d6eaf3"), e(150, 32, 56, 10, W, NS), p("M-6 118 Q140 82 320 108 T910 96 V206 H-6 Z", "#c9dcb8")]
    d.append(huis(60, 146, 104, 50, M, W, G, 26, 2, True) + boom(222, 156, .9))
    d.append(p("M-6 150 Q200 140 460 150 T910 146 V206 H-6 Z", WEI))
    # achterdoek op palen
    d.append(r(426, 4, 8, 176, HT) + r(886, 4, 8, 176, HT) + p("M434 14 H886 V172 Q660 188 434 172 Z", M) + p("M434 14 H886 V28 Q660 40 434 28 Z", OK) + "".join(lijn(f"M{x} 34 V174", MD, 2.4) for x in (490, 552, 614, 676, 738, 800, 852)) + r(422, 6, 476, 9, HT, 3))
    d.append(e(660, 186, 236, 13, ZA))
    # ezel, kip op zijn rug
    d.append(g(716, 184, 1.02, ezel()) + g(734, 107, .86, kip()))
    # strik voor de ezel
    d.append(p("M672 116 l-16 -10 v20 Z M672 116 l16 -10 v20 Z", OK) + c(672, 116, 4.5, OK))
    d.append(g(560, 192, .94, hond()) + kat_v(816, 192, 1.18, DON))
    # hoedje op de hond
    d.append(p("M548 58 L566 26 L580 60 Q564 66 548 58 Z", G) + c(566, 25, 5, W))
    # fotograaf onder het doek
    d.append(lijn("M346 116 L326 196 M352 116 L352 196 M358 116 L380 196", I, 6) + lijn("M346 116 L326 196 M352 116 L352 196 M358 116 L380 196", HU, 2.8))
    d.append(lid(((286, 140), (280, 194)), DON, 10) + lid(((302, 140), (308, 194)), DON, 10) + p("M268 150 Q262 96 300 82 Q322 74 336 82 V118 Q322 126 318 150 Z", DON))
    d.append(r(330, 72, 40, 46, HU, 3) + p("M370 82 L386 78 V112 L370 108 Z", I) + r(386, 82, 14, 26, HU, 2) + e(400, 95, 4, 10, LU) + lijn("M332 95 H368", HUD, 2))
    d.append(lijn("M352 72 V50", I, 4) + r(332, 42, 40, 8, GR, 2) + ster(352, 26, 25, "#f8e7a0", 8) + c(352, 26, 7, W, NS))
    # worst als lokmiddel
    d.append(lid(((314, 104), (322, 132), (398, 134)), DON, 8) + lijn("M398 134 L412 130", I, 13) + lijn("M398 134 L412 130", "#b5452f", 9))
    return d


# ------------------------------------------------------------------ 11
def lente():
    d = [lucht("#d6eaf3"), e(180, 26, 50, 9, W, NS), p("M-6 140 Q120 104 330 128 V206 H-6 Z", "#c9dcb8")]
    d.append(boom(196, 160, .72, W, HT, ROZ) + boom(82, 172, 1.22, ROZ, HT, W))
    d.append(r(300, -6, 610, 176, "#f4e3c4") + r(296, 164, 618, 9, STEEN))
    # ramen wijd open
    def raam(x, y, b, h, bak=True):
        s = r(x, y, b, h, "#5b6d78") + p(f"M{x} {y} L{x-14} {y+6} V{y+h-6} L{x} {y+h} Z M{x+b} {y} L{x+b+14} {y+6} V{y+h-6} L{x+b} {y+h} Z", LU)
        s += r(x - 44, y - 3, 28, h + 6, "#7ea3bf") + r(x + b + 16, y - 3, 28, h + 6, "#7ea3bf")
        s += "".join(lijn(f"M{a} {y+k} h18", "#5a7f9b", 2.4) for a in (x - 39, x + b + 21) for k in range(10, h, 14))
        if bak: s += "".join(bloem(x + a, y + h - 6, 8, f) for a, f in ((4, DR), (b / 2, W), (b - 4, DR))) + r(x - 8, y + h, b + 16, 13, HU, 2)
        return s
    d.append(raam(356, 26, 48, 74) + raam(824, 26, 48, 74))
    d.append(p("M396 26 Q424 40 410 62 Q398 82 404 98 H384 V26 Z", W, 'stroke-width="1.6"'))
    d.append(raam(562, 12, 116, 86, False))
    # vrouw met mattenklopper en het grote kleed
    d.append(p("M588 98 Q584 60 606 56 H630 Q650 60 648 98 Z", G) + c(618, 38, 17, H1) + p("M600 40 Q596 18 618 18 Q640 18 637 40 Q628 26 618 28 Q606 28 600 40 Z", CHO) + c(620, 15, 7, CHO))
    d.append(p("M536 92 H644 V156 H536 Z", M) + r(546, 100, 88, 46, "none", 0, f'stroke="{OK}" stroke-width="3.4"') + p("M590 106 L612 123 L590 140 L568 123 Z", G) + p("M590 114 L601 123 L590 132 L579 123 Z", OK, 'stroke-width="1.4"') + lijn(" ".join(f"M{x} 157 v8" for x in range(539, 645, 8)), OK, 2.8))
    d.append(r(552, 90, 134, 8, W, 2))
    klopper = lijn("M0 0 V-20", I, 6) + lijn("M0 0 V-20", HU, 3)
    for col, w in ((I, 7), (HU, 3.6)): klopper += lijn("M0 -20 Q-26 -34 -12 -50 Q0 -58 12 -50 Q26 -34 0 -20 M0 -20 Q-10 -36 0 -46 Q10 -36 0 -20", col, w)
    d.append(g(690, 44, 1.0, klopper, rot=62) + arm("M640 68 L668 62 L688 46", G, 11) + c(689, 45, 7, H1))
    d.append(arm("M598 66 L578 78 L576 90", G, 10) + c(576, 91, 6, H1))
    # stof
    d.append(wolk(((652, 122, 11), (666, 112, 13), (682, 122, 15), (668, 134, 14), (692, 138, 12)), "#d5c6b0", 'stroke-width="1.6"') + wolk(((526, 116, 9), (514, 108, 11), (502, 118, 10), (516, 126, 10)), "#d5c6b0", 'stroke-width="1.6"') + lijn("M654 90 l12 -8 M524 88 l-10 -8", M, 3))
    d.append(grond(170, "#e4d8c5") + lijn("M-6 190 H910", ST, 2))
    # koffiedrinker eronder schuilt onder zijn krant
    d.append(lijn("M746 196 V140 M746 162 H722 V196", I, 6) + lijn("M746 196 V140 M746 162 H722 V196", GR, 2.8) + g(732, 196, .66, zitter(0, 0, "#5f86b8", -1)) + p("M690 98 L736 82 L772 100 L766 106 L736 91 L694 106 Z", W) + arm("M730 130 L716 116 L712 102", "#5f86b8", 6))
    d.append(lijn("M678 152 V194 M666 195 H690", I, 4) + e(678, 150, 24, 4.6, W) + p("M668 148 v-13 h16 v13 Z", W) + lijn("M684 139 q8 0 0 7", I, 2))
    # kat niest, tulpen in potten
    d.append(g(470, 196, .84, kat("#c98a45")) + lijn("M438 164 l-12 -4 M438 170 h-13 M440 176 l-11 5", M, 2.8))
    for x, f in ((322, DR), (400, OK), (796, ROZ), (868, DR)):
        d.append("".join(tulp(x + a, 146 + b, f, 30 - b, -a // 2) for a, b in ((-13, 4), (13, 4), (0, -6))) + p(f"M{x-20} 168 H{x+20} L{x+15} 195 H{x-15} Z", "#a8543a"))
    return d


# ------------------------------------------------------------------ 12
def zomerbegin():
    d = [lucht("#f3c98f"), r(0, 0, 904, 44, "#eeb784", 0, NS), r(0, 78, 904, 60, "#f8dca4", 0, NS)]
    d.append(c(470, 104, 88, "#f8e3a4", NS + ' opacity=".55"') + c(470, 104, 62, OK))
    d.append(lijn("M470 26 V14 M398 58 L388 50 M542 58 L552 50 M430 34 L425 23 M510 34 L515 23", OK, 5))
    d.append(e(150, 40, 80, 7, "#fbeecb", NS) + e(700, 30, 90, 7, "#fbeecb", NS))
    d.append(p("M-6 112 Q160 78 330 104 T640 112 T910 92 V206 H-6 Z", "#b59a5c") + p("M-6 132 Q200 116 460 128 T910 122 V206 H-6 Z", "#7f8f4e"))
    d.append("".join(lijn(f"M{20+i*46} 136 L{-30+i*46} 158", "#5f7440", 6, 'stroke-dasharray="6 6"') for i in range(8)))
    d.append(p("M110 118 Q102 76 114 44 Q126 76 118 118 Z M146 118 Q139 84 149 58 Q159 84 153 118 Z", G))
    # terras met lange schaduwen
    d.append(p("M-6 158 H910 V206 H-6 Z", "#e6c08a") + lijn("M-6 182 H910", "#cfa56c", 2))
    d.append(p("M596 194 L700 206 H904 V198 Z M720 194 L860 206 H910 V200 Z M352 194 L250 206 H130 Z M300 194 L160 206 H60 Z", "#b98d58", NS))
    # pergola met druif rechts
    d.append(r(886, 14, 12, 180, HU) + r(560, 14, 11, 180, HU) + r(536, 8, 374, 11, HU, 2) + "".join(r(x, 0, 9, 14, HU, 0, 'stroke-width="1.5"') for x in range(552, 900, 34)))
    d.append(wolk(((600, 20, 13), (622, 26, 14), (646, 20, 13), (742, 20, 14), (766, 27, 15), (792, 20, 14), (858, 22, 14), (878, 34, 13)), GL) + "".join(c(x + a, y + b, 5, "#5b2447", 'stroke-width="1.3"') for x, y in ((622, 44), (766, 46)) for a, b in ((-6, 0), (4, 0), (-1, 8))))
    # twee mensen proosten
    for x, s in ((632, 1), (812, -1)):
        k = f"M{x-s*18} 100 V194 M{x-s*18} 144 H{x+s*18} V194"
        d.append(lijn(k, I, 7) + lijn(k, HU, 3.4))
    d.append(zitter(634, 194, M, 1, True) + zitter(810, 194, G, -1) + e(637, 48, 32, 7, W) + p("M622 47 Q622 28 637 28 Q652 28 652 47 Q637 52 622 47 Z", W) + lijn("M623 44 Q637 49 651 44", M, 4))
    d.append(r(717, 134, 9, 58, HU) + e(722, 194, 26, 5, HU) + e(722, 132, 48, 7, W))
    d.append(lid(((640, 96), (672, 92), (696, 80)), M, 9) + lid(((804, 96), (770, 92), (748, 80)), G, 9) + wijnglas(702, 86, "#e8a5ad", 1.15) + wijnglas(742, 86, "#e8a5ad", 1.15) + lijn("M722 48 v-9 M711 51 l-5 -7 M733 51 l5 -7", M, 3))
    d.append(fles(716, 132, "#d98a94", .84) + e(744, 131, 14, 3.4, W) + "".join(c(x, 127, 3.6, G, 'stroke-width="1.2"') for x in (738, 745, 751)))
    # hond met zonnebril en ligstoel
    d.append(g(330, 194, .92, hond(), True) + g(330, 194, .92, p("M-34 -124 H-14 Q-12 -110 -24 -110 Q-36 -110 -34 -124 Z M-14 -124 H2 Q2 -110 -8 -111 Q-16 -112 -14 -124 Z", I) + lijn("M-34 -123 H16", I, 4) + lijn("M-29 -119 l5 5", W, 2), True))
    d.append(p("M382 190 h34 l-5 -10 h-24 Z", W) + e(399, 181, 13, 3, "#7fb0cf"))
    # kat ligt languit in het laatste licht
    d.append(p("M448 194 Q440 176 470 176 Q500 170 520 180 Q530 194 516 194 Z", GR) + arm("M516 190 Q540 192 548 180", GR, 5) + p("M436 194 Q430 172 436 164 L446 172 H456 L464 164 Q470 184 462 192 Q448 200 436 194 Z", GR) + lijn("M441 182 q4 3 7 0 M453 182 q4 3 7 0", I, 1.8))
    return d


# ------------------------------------------------------------------ 13
def tomatenplant(x, y, h, k):
    s = r(x - 3, y - h - 10, 6, h + 10, HU) + lijn(f"M{x+3} {y} Q{x+14} {y-h*.3:.0f} {x} {y-h*.5:.0f} T{x+4} {y-h}", I, 6) + lijn(f"M{x+3} {y} Q{x+14} {y-h*.3:.0f} {x} {y-h*.5:.0f} T{x+4} {y-h}", GL, 3)
    for i in range(5):
        b, z = y - h * (.24 + i * .18), 1 if i % 2 else -1
        s += p(f"M{x} {b:.0f} q{z*14} -20 {z*38} -14 q{-z*2} 8 {-z*10} 10 q{z*2} 8 {-z*8} 9 q{-z*12} 3 {-z*20} -5 Z", GL, 'stroke-width="1.6"') + p(f"M{x} {b-6:.0f} q{-z*12} -16 {-z*30} -10 q{z*4} 14 {z*30} 10 Z", G, 'stroke-width="1.6"')
    for a, b, q, f in k:
        s += c(x + a, y - b, q, f) + p(f"M{x+a} {y-b-q+4} l-7 -3 l5 -2 l2 -5 l2 5 l5 2 Z", G, 'stroke-width="1.2"') + lijn(f"M{x+a-q*.5:.0f} {y-b-1} q0 -4 3 -5", W, 2)
    return s


def zomermoestuin():
    d = [lucht(ZOMER), zon(76, 42, 22), p("M-6 120 Q140 84 320 108 T910 98 V206 H-6 Z", "#c9dcb8") + huis(158, 124, 82, 38, M, W, G, 20, 2, False)]
    d.append("".join(r(x, 112, 10, 40, W, 3, 'stroke-width="1.6"') for x in range(270, 904, 26)) + r(264, 124, 646, 6, W, 0, 'stroke-width="1.6"'))
    d.append(p("M-6 146 Q240 136 910 146 V206 H-6 Z", "#8a6547") + lijn("M-6 166 Q240 156 910 166 M-6 186 Q240 178 910 186", "#6d4d35", 2.4))
    # rij sla
    d.append("".join(wolk(((x - 13, y - 8, 10), (x + 13, y - 8, 10), (x, y - 15, 12), (x, y - 5, 11)), "#8fbf6a", 'stroke-width="1.6"') + lijn(f"M{x} {y-2} V{y-18} M{x-10} {y-12} q6 2 8 8 M{x+10} {y-12} q-6 2 -8 8", G, 1.8) for x, y in ((34, 176), (100, 176), (166, 176), (232, 176))))
    # grote gieter
    GI = "#7fa7b8"
    wt = "".join(lijn(f"M{a} {b} q{-10-i*2} 16 {-13-i*3} {38+i*4}", "#6fb0c8", 3, 'stroke-dasharray="7 6"') for i, (a, b) in enumerate(((-88, -74), (-82, -80), (-75, -86))))
    d.append(g(370, 192, 1.12, wt + lijn("M32 -52 Q66 -62 60 -28 Q56 -14 38 -14", I, 9) + lijn("M32 -52 Q66 -62 60 -28 Q56 -14 38 -14", GI, 4.6) + p("M-26 -10 L-74 -72 L-64 -80 L-22 -40 Z", GI) + p("M-94 -72 L-68 -94 L-60 -84 L-84 -62 Z", GI) + lijn("M-18 -62 Q8 -98 34 -62", I, 9) + lijn("M-18 -62 Q8 -98 34 -62", GI, 4.6) + p("M-26 -62 H40 L44 0 H-30 Z", GI) + lijn("M-26 -48 H41 M-29 -12 H43", W, 3)))
    # kind meet zich met de courgette
    d.append(pop(506, 192, 138, M, ((-11, -69), (-22, -78), (-22, -96)), ((11, -69), (24, -78), (32, -98)), ((-5, -38), (-9, -2)), ((5, -38), (9, -2)), hd="stro", hf=OK))
    CG = "#3f7f3a"
    d.append(p("M548 178 Q536 100 552 58 Q558 44 576 44 Q594 44 600 58 Q614 100 602 178 Q596 194 575 194 Q554 194 548 178 Z", CG) + lijn("M560 60 Q550 116 560 182 M576 50 V188 M591 60 Q600 116 590 182", "#8fbf6a", 3.4) + p("M564 46 L568 22 L586 18 L588 28 L582 32 L588 46 Q576 52 564 46 Z", "#8fbf6a") + p("M548 180 q-14 -4 -16 8 q8 10 24 6 Z M602 180 q14 -4 16 8 q-8 10 -24 6 Z", OK))
    # tomaten
    d.append(tomatenplant(682, 190, 150, ((-20, 52, 15, TOM), (18, 72, 14, TOM), (-14, 104, 12, ORA), (14, 34, 13, TOM), (16, 122, 10, "#a9c94f"))))
    d.append(tomatenplant(768, 194, 158, ((-20, 40, 16, TOM), (17, 58, 15, TOM), (-18, 82, 13, TOM), (18, 100, 12, ORA), (-12, 128, 10, "#a9c94f"))))
    d.append(tomatenplant(852, 190, 150, ((-19, 58, 15, TOM), (18, 42, 15, TOM), (18, 86, 13, TOM), (-16, 96, 12, ORA))))
    # slak kijkt met verlangen
    d.append(g(640, 196, .9, p("M-26 0 Q-30 -14 -20 -16 Q-12 -14 -8 -6 H22 Q28 -4 30 0 Z", ZA) + lijn("M-22 -16 l-4 -9 M-17 -16 l3 -9", I, 2) + c(6, -15, 14, ORA) + lijn("M6 -15 q4 -3 5 2 q-2 7 -9 4 q-7 -6 0 -13 q9 -4 13 5", I, 2)))
    return d


# ------------------------------------------------------------------ 14
def oester(x, y, q, rot=0):
    s = p("M-26 2 Q-30 -12 -18 -17 Q-10 -26 2 -21 Q16 -26 22 -13 Q32 -6 26 6 Q20 18 4 16 Q-8 22 -16 13 Q-26 12 -26 2 Z", "#8d8f8c") + p("M-19 1 Q-21 -9 -11 -13 Q2 -19 15 -10 Q23 -3 18 5 Q9 13 -4 11 Q-17 11 -19 1 Z", "#eef0ea", 'stroke-width="1.4"') + p("M-10 1 Q-10 -8 2 -8 Q13 -6 11 1 Q5 8 -3 6 Q-9 6 -10 1 Z", "#c5c9bd", 'stroke-width="1.2"') + c(5, -1, 2.6, W, NS)
    return g(x, y, q, s, rot=rot)


def citroen(x, y, q, half=True):
    if not half: return g(x, y, q, p("M-26 0 Q-20 -18 0 -18 Q18 -18 24 -4 L31 0 L24 5 Q18 17 0 17 Q-20 17 -26 0 Z", "#f0cf3f") + lijn("M-12 -10 q8 -4 16 -2", W, 2.6))
    s = c(0, 0, 18, "#f0cf3f") + c(0, 0, 14, "#fbf3c4", NS)
    return g(x, y, q, s + "".join(p(f"M{3*math.cos(a):.1f} {3*math.sin(a):.1f} L{12.5*math.cos(a-.38):.1f} {12.5*math.sin(a-.38):.1f} Q{15*math.cos(a):.1f} {15*math.sin(a):.1f} {12.5*math.cos(a+.38):.1f} {12.5*math.sin(a+.38):.1f} Z", "#f0d95a", NS) for a in [i * math.pi / 3 for i in range(6)]))


def oesters():
    d = [lucht("#d5e3ea"), e(130, 32, 70, 9, W, NS), r(0, 86, 904, 60, "#7ea9bb", 0, NS) + lijn("M-6 86 H910", I, 2) + lijn("M24 104 q10 -6 20 0 t20 0 M170 112 q10 -6 20 0 t20 0 M90 128 q10 -6 20 0 t20 0 M740 104 q10 -6 20 0 t20 0", W, 2.6)]
    # vuurtoren en bootje
    d.append(p("M-6 92 Q30 72 78 92 Z", "#8d8578") + p("M22 80 L28 28 H46 L52 80 Z", W) + p("M26 48 L28 32 H46 L48 48 Z M23 72 L25 58 H49 L51 72 Z", M, 'stroke-width="1.4"') + r(28, 16, 18, 13, WARM) + p("M25 16 L37 5 L49 16 Z", M))
    d.append(p("M186 90 H242 L232 106 H196 Z", G) + r(208, 74, 20, 16, W) + lijn("M200 90 V58", I, 3) + p("M200 60 L186 88 H200 Z", OK))
    d.append(p("M-6 146 H910 V206 H-6 Z", "#c9b79c") + lijn("M-6 166 H910 M-6 186 H910", "#a99679", 2))
    # kraam
    d.append(r(306, 4, 8, 190, HT) + r(686, 4, 8, 190, HT) + r(314, 30, 372, 80, "#e8f0f2", 0, NS))
    # verkoper
    d.append(p("M592 112 Q590 74 612 70 H640 Q662 74 660 112 Z", "#2b4a6b") + p("M606 112 L610 78 H642 L646 112 Z", ORA) + c(626, 52, 17, H1) + p("M608 46 Q606 28 626 28 Q646 28 644 46 Q626 52 608 46 Z", "#2b4a6b") + arm("M600 84 L582 98 L598 108", "#2b4a6b", 9) + arm("M652 84 L666 98 L640 106", "#2b4a6b", 9) + oester(616, 104, .8) + lijn("M640 104 L626 104", I, 4))
    # toonbank met ijs
    d.append(p("M320 104 H680 L696 154 H304 Z", "#eef5f7") + lijn("M340 114 l8 6 M660 112 l8 6 M316 146 l8 -5 M672 146 l8 -6", WA, 3))
    for x, y, k in ((350, 121, -8), (412, 118, 10), (474, 121, -4), (536, 118, 12), (598, 123, -10), (654, 122, 6), (332, 144, 6), (394, 143, -10), (456, 145, 8), (518, 143, -6), (580, 146, 6), (640, 145, -8)):
        d.append(oester(x, y, 1.05, k))
    d.append(citroen(381, 129, .84) + citroen(504, 130, .84) + citroen(568, 128, .8, False) + citroen(626, 131, .8) + citroen(442, 130, .74, False))
    d.append(r(300, 154, 400, 42, M) + r(292, 150, 416, 9, HU, 2) + "".join(lijn(f"M{x} 160 V194", MD, 2.4) for x in range(340, 700, 40)))
    d.append(luifel(292, 4, 416, 12, 14, "#2b4a6b", W))
    # krat en meeuw op de loer, halve oester in de snavel
    d.append(r(746, 152, 116, 42, HU, 2) + lijn("M746 166 H862 M746 180 H862", HUD, 2.4) + r(752, 152, 7, 42, HU) + r(848, 152, 7, 42, HU))
    d.append(g(808, 152, 1.18, meeuw(oester(-66, -90, .72, -14))))
    # wijn en glas naast de meeuw
    d.append(fles(724, 194, "#a9b35a", 1.1))
    return d


# ------------------------------------------------------------------ 15
def lampion(x, y, q, f, soort):
    s = c(0, 0, 34, WARM, NS + ' opacity=".22"')
    if soort == "maan": s += p("M6 -20 A21 21 0 1 0 18 12 A16 16 0 0 1 6 -20 Z", f)
    if soort == "ster": s += ster(0, 0, 23, f) + c(0, 0, 6, WARM, NS)
    if soort == "bol": s += c(0, 0, 18, f) + lijn("M-17 -6 Q0 0 17 -6 M-17 6 Q0 12 17 6", M, 2) + r(-7, -22, 14, 6, I) + r(-7, 16, 14, 6, I)
    if soort == "vis": s += p("M-24 0 Q-10 -18 8 -12 L24 -14 L18 0 L24 14 L8 12 Q-10 18 -24 0 Z", f) + c(-12, -2, 2.6, I) + lijn("M-2 -11 q6 10 0 22", I, 1.8)
    if soort == "biet": s += p("M-19 -4 Q-19 -18 0 -18 Q19 -18 19 -4 Q17 12 2 22 Q-16 12 -19 -4 Z", f) + p("M-10 -6 l7 0 l-3 -6 Z M4 -6 l7 0 l-3 -6 Z M-9 3 H10 Q4 11 0 11 Q-6 10 -9 3 Z", WARM, 'stroke-width="1.2"') + lijn("M-2 -18 q-5 -8 -10 -9 M2 -18 q4 -9 10 -8", GL, 4)
    return g(x, y, q, s)


def sintmaarten():
    d = [lucht("#24304c"), p("M-6 120 Q200 90 460 110 T910 100 V206 H-6 Z", "#1c2740")]
    d.append("".join(c(x, y, 1.8, W, NS) for x, y in ((36, 26), (150, 20), (210, 50), (262, 24), (330, 40), (430, 18), (520, 34), (600, 16), (120, 70), (24, 78))) + c(92, 44, 20, "#fbeec4"))
    d.append(gevel(-10, 162, 104, 54, "#4b3f4a", "#1a1f33", M, 2, WARM) + gevel(98, 162, 92, 44, "#5a4a50", "#1a1f33", G, 2, WARM) + kaal(236, 164, 82))
    # huis met open deur
    d.append(r(694, 18, 216, 148, "#6b4a52") + p("M682 22 L706 -8 H910 V22 Z", "#1a1f33") + r(716, 52, 40, 44, WARM) + lijn("M736 52 V96 M716 74 H756", M, 3) + r(704, 48, 11, 52, G) + r(757, 48, 11, 52, G))
    d.append(r(792, 44, 76, 122, WARM) + p("M868 44 L894 52 V172 L868 166 Z", G) + r(784, 36, 92, 9, ZA) + r(782, 164, 100, 10, STEEN))
    d.append(grond(168, "#4a4554") + p("M792 174 H872 L896 206 H700 Z", "#8d7a5c", NS) + lijn("M-6 188 H910", "#3b3746", 2))
    # volwassene met schaal snoep
    d.append(pop(838, 166, 114, M, ((-11, -69), (-26, -58), (-34, -52)), ((11, -69), (4, -52), (-18, -48)), rok=True) + p("M784 104 H818 Q816 120 801 120 Q786 120 784 104 Z", W) + "".join(c(x, 101, 4.6, f, 'stroke-width="1.3"') for x, f in ((790, DR), (799, OK), (808, G), (814, DR))))
    # kinderen met lampions
    kd = ((330, 100, G, "bol", OK), (408, 88, DR, "vis", "#e58a3c"), (486, 104, "#5f86b8", "maan", OK), (566, 92, OK, "biet", "#b56a9a"), (648, 106, LIL, "ster", OK))
    for i, (x, h, f, s, lf) in enumerate(kd):
        q = h / 100
        hx, hy = x + 27 * q, 196 - 74 * q
        tx, ty = hx + 14, hy - 48
        d.append(e(x + 34, 194, 34, 6, WARM, NS + ' opacity=".25"'))
        d.append(lijn(f"M{hx-5:.0f} {hy+14:.0f} L{tx:.0f} {ty:.0f}", I, 5) + lijn(f"M{hx-5:.0f} {hy+14:.0f} L{tx:.0f} {ty:.0f}", HU, 2.4) + lijn(f"M{tx:.0f} {ty:.0f} v10", W, 1.6) + lampion(tx, ty + 28, .96, lf, s))
        d.append(pop(x, 196, h, f, ((-11, -69), (-18, -54), (-14, -40)), ((11, -69), (20, -64), (27, -74)), ((-5, -38), (-14, -2)), ((5, -38), (11, -2)), rok=i % 2 == 1, br="#8d8580", hd="muts", hf=(M, W, OK, G, DR)[i]))
        d.append(arm(f"M{x-9} {196-72*q:.0f} Q{x} {196-66*q:.0f} {x+9} {196-72*q:.0f}", (W, OK, M, DR, OK)[i], 5))
    # hondje loopt mee met een eigen lampion
    d.append(g(268, 197, .5, hond(), True) + lijn("M296 152 v10", I, 2) + lampion(297, 172, .5, DR, "bol"))
    return d


# ------------------------------------------------------------------ 16
def racewagen(f, streep, x, y, q):
    """Klassieke lage racewagen, rijdt naar links, wielen op 0."""
    s = p("M-100 -14 Q-104 -30 -84 -36 Q-60 -44 -44 -42 Q-26 -66 4 -66 Q34 -64 52 -46 L88 -48 Q100 -46 98 -30 L96 -12 H-92 Z", f)
    s += p("M-38 -43 Q-22 -61 0 -61 V-42 Z", LU) + p("M6 -61 Q28 -60 42 -46 L6 -42 Z", LU) + p("M-32 -46 Q-18 -56 -4 -57 V-46 Z", I, NS) + c(-10, -51, 6, OK, 'stroke-width="1.4"')
    s += p("M-102 -24 H98 L97 -17 H-101 Z", streep, 'stroke-width="1.4"') + c(20, -27, 13, W) + e(-92, -30, 6, 5, "#fbeec4") + r(92, -38, 7, 9, DR, 1)
    s += lijn("M60 -42 h22 M60 -37 h22", I, 2)
    for a in (-62, 64): s += c(a, -14, 18, DON) + c(a, -14, 9.5, OK) + lijn(f"M{a-7} -14 h14 M{a} -21 v14", I, 2) + c(a, -14, 3, W)
    return g(x, y, q, s)


def autorace():
    d = [lucht("#232c48"), r(0, 72, 904, 50, "#323a5c", 0, NS), "".join(c(x, y, 1.7, W, NS) for x, y in ((30, 20), (190, 16), (246, 44), (330, 22), (410, 46), (480, 14), (560, 38), (640, 18), (720, 44), (860, 20), (290, 66)))]
    # reuzenrad
    X, Y, Q = 122, 80, 62
    d.append(lijn(f"M{X} {Y} L{X-34} 160 M{X} {Y} L{X+34} 160", I, 8) + lijn(f"M{X} {Y} L{X-34} 160 M{X} {Y} L{X+34} 160", GR, 4))
    d.append(lijn(" ".join(f"M{X} {Y} L{X+Q*math.cos(a):.1f} {Y+Q*math.sin(a):.1f}" for a in [i * math.pi / 6 for i in range(12)]), "#7f86a8", 2) + c(X, Y, Q, "none", 'stroke-width="7"') + c(X, Y, Q, "none", f'stroke="{OK}" stroke-width="3.4"'))
    d.append("".join(r(X + Q * math.cos(a) - 7, Y + Q * math.sin(a) - 1, 14, 12, (DR, OK, G, W)[i % 4], 3, 'stroke-width="1.5"') for i, a in enumerate([i * math.pi / 6 + .26 for i in range(12)])) + c(X, Y, 8, M))
    d.append(p("M-6 138 Q200 118 460 130 T910 124 V206 H-6 Z", "#24402f") + den(236, 136, 48, "#1f3a2a", False) + den(270, 138, 62, "#1f3a2a", False) + den(306, 136, 44, "#1f3a2a", False))
    # verlichte tent met slaper die zijn oren dichthoudt
    d.append(c(792, 90, 84, WARM, NS + ' opacity=".14"') + '<g transform="translate(50 0)">')
    d.append(lijn("M650 146 L632 152 M834 146 L852 152", I, 2.4) + p("M648 146 L706 50 H806 L838 146 Z", OK) + p("M706 50 L764 146 H648 Z", G) + p("M706 58 L676 146 H738 Z", "#fbe6a4"))
    d.append(p("M676 146 Q680 122 706 122 Q734 124 738 146 Z", "#5f86b8") + c(706, 112, 13, H1) + arm("M686 136 L682 118 L693 111", "#5f86b8", 6) + arm("M728 136 L731 118 L719 111", "#5f86b8", 6) + lijn("M668 100 l-9 -6 M666 110 h-10 M746 100 l9 -6 M748 110 h10", W, 2.8) + "</g>")
    # lantaarn en baan
    d.append(lijn("M604 148 V74", I, 5) + p("M590 74 H618 L612 56 H596 Z", WARM) + c(604, 66, 24, WARM, NS + ' opacity=".25"'))
    # vangrail en baan
    d.append(r(-6, 144, 916, 11, "#9aa7ae") + lijn("M-6 149 H910", W, 1.6) + "".join(r(x, 142, 7, 20, GR, 0, 'stroke-width="1.5"') for x in range(20, 904, 88)))
    d.append(p("M-6 160 H910 V206 H-6 Z", "#474552") + "".join(r(x, 160, 30, 6, DR if i % 2 else W, 0, 'stroke-width="1.2"') for i, x in enumerate(range(-6, 904, 30))))
    # lichtbundels
    d.append(p("M304 164 L-6 140 V204 L304 178 Z", "#fbeec4", NS + ' opacity=".34"') + p("M546 162 L380 152 V182 L546 176 Z", "#fbeec4", NS + ' opacity=".3"'))
    d.append(racewagen("#2f6b3a", OK, 412, 197, 1.02) + racewagen(M, W, 656, 198, 1.08))
    d.append(lijn("M520 184 h16 M772 164 h34 M776 178 h60 M772 192 h36", W, 3))
    return d


# ------------------------------------------------------------------ 17
def palm(x, y, h, q=1.0):
    t = y - h
    s = p(f"M{x-7} {y} Q{x+10} {y-h*.5:.0f} {x-3} {t} H{x+5} Q{x+20} {y-h*.5:.0f} {x+9} {y} Z", HU) + "".join(lijn(f"M{x+1+int(7*math.sin(k/5*3.1))} {y-h*k/6:.0f} l9 -3", HUD, 1.8) for k in range(1, 6))
    b = "M0 0 Q-20 -34 -62 -16 Q-40 -16 -34 -8 Q-24 -12 -20 -2 Q-10 -6 0 0 Z"
    s2 = p("M0 0 Q-34 -8 -48 32 Q-34 18 -26 20 Q-20 8 -12 12 Q-8 2 0 0 Z M0 0 Q34 -8 48 32 Q34 18 26 20 Q20 8 12 12 Q8 2 0 0 Z", G) + p(b, GL) + f'<g transform="scale(-1 1)">{p(b, GL)}</g>' + p("M0 0 Q-14 -30 4 -48 Q18 -28 0 0 Z", G) + c(-4, 5, 5, HUD) + c(6, 6, 5, HUD)
    return s + g(x + 1, t, q, s2)


def filmfestival():
    d = [lucht("#cfe6f0"), zon(60, 40, 20), r(0, 92, 904, 60, "#5fa5c0", 0, NS) + lijn("M-6 92 H910", I, 2) + lijn("M20 112 q10 -6 20 0 t20 0 M190 108 q10 -6 20 0 t20 0 M120 130 q10 -6 20 0 t20 0", W, 2.6)]
    d.append(p("M250 92 Q330 60 430 84 T600 92 Z", "#a9bf9c"))
    # jacht
    d.append(p("M84 92 H196 L180 110 H98 Z", W) + p("M108 92 L118 76 H168 L176 92 Z", W) + p("M126 76 L132 64 H156 L160 76 Z", W) + lijn("M118 84 H168", BL, 4) + lijn("M146 64 V48", I, 2.4))
    d.append(p("M-6 148 H910 V206 H-6 Z", "#efe0c4") + lijn("M-6 170 H288", ST, 2))
    d.append(palm(250, 158, 116, 1.0))
    # paviljoen met trap en loper
    d.append(r(664, -6, 246, 90, W) + "".join(r(x, 14, 34, 70, "#8fb9cc") for x in (678, 724, 830, 876)) + r(768, 6, 54, 78, OK) + lijn("M795 6 V84", I, 2) + p("M650 -6 H910 V8 H650 Z", M))
    for i in range(6):
        d.append(r(664 - i * 9, 82 + i * 13, 260 + i * 9, 14, "#f3ece2" if i % 2 else ZA, 0, 'stroke-width="1.6"'))
    lo = "M766 82 H824 L826 95 L832 96 L833 108 L839 109 L840 121 L846 122 L847 134 L853 135 L855 160 Q800 200 740 206 H300 Q340 176 480 172 Q650 170 700 158 L742 134 L748 122 L750 109 L757 108 L758 96 L764 95 Z"
    d.append(p(lo, "#b3122a") + lijn("M762 95 H828 M755 108 H834 M748 121 H841 M738 134 H848 M716 148 H854", "#7d0c1c", 2.2))
    # sterrenpaar op de trap
    d.append(pop(776, 122, 84, DON, ARM1, ((11, -69), (18, -56), (22, -52)), br=DON) + p("M770 66 h12 l-6 8 Z", W, 'stroke-width="1.2"') + p("M808 66 Q820 60 828 66 L826 86 Q842 118 850 126 H796 Q804 110 812 86 Z", OK) + c(818, 52, 9, H2) + p("M808 54 Q806 40 818 40 Q832 40 830 60 Q826 50 818 47 Q812 47 808 54 Z", CHO) + lid(((826, 70), (838, 58), (842, 44)), H2, 5))
    d.append(palm(894, 206, 134, .9))
    # koord
    for x in (560, 640, 712):
        d.append(r(x - 3, 126 - (x - 560) // 12, 6, 44, OK) + c(x, 124 - (x - 560) // 12, 5.5, OK) + e(x, 171 - (x - 560) // 12, 12, 4, OK))
    d.append(lijn("M560 130 Q600 158 640 124 Q676 146 712 118", I, 7) + lijn("M560 130 Q600 158 640 124 Q676 146 712 118", M, 4))
    # poserende hond met strik en zonnebril
    d.append(g(486, 194, 1.12, hond() + p("M-34 -126 H-12 Q-10 -110 -24 -110 Q-38 -110 -34 -126 Z M-50 -124 H-36 Q-36 -112 -43 -112 Q-51 -112 -50 -124 Z", I) + lijn("M-50 -124 H18", I, 4) + lijn("M-29 -121 l6 6", W, 2.2) + p("M-4 -74 l-20 -11 v22 Z M-4 -74 l20 -11 v22 Z", DON) + c(-4, -74, 5, DON)))
    # fotografen met flits
    def foto(x, h, f, hf):
        s = pop(x, 196, h, f, ((-11, -69), (4, -66), (18, -80)), ((11, -69), (24, -70), (22, -82)), ((-5, -38), (-14, -2)), ((5, -38), (14, -2)), hd="baret", hf=hf)
        y = 196 - .87 * h
        return s + r(x + 10, y - 9, 24, 18, I, 2) + r(x + 33, y - 6, 9, 12, GR, 2) + ster(x + 32, y - 24, 17, "#fbeec4", 10)
    d.append(foto(306, 116, G, M) + foto(362, 92, "#5f86b8", OK))
    return d


# ------------------------------------------------------------------ 18
def boekpresentatie():
    d = [lucht("#efe0cb")]
    # boekenwand
    kl = (M, G, OK, "#5f86b8", GR, W, ORA, LIL)
    def plank(x, y, w, z):
        s, a, i = "", x + 4, z
        while a < x + w - 14:
            b, h = 8 + (i * 5) % 6, 28 + (i * 7) % 11
            if i % 11 != 7: s += r(a, y - h, b, h, kl[(i * 3) % 8], 0, 'stroke-width="1.4"')
            a += b + (0 if i % 11 != 7 else 6)
            i += 1
        return s
    d.append(r(-6, 6, 262, 152, HU) + "".join(r(4, y, 242, 40, "#7d5a3c", 0, NS) + plank(4, y + 40, 242, i * 5 + 1) + r(-6, y + 40, 262, 7, HU) for i, y in enumerate((14, 61, 108))))
    # raam met avond
    d.append(r(292, 14, 92, 84, W) + r(300, 22, 76, 68, NA) + c(354, 42, 10, "#fbeec4") + c(320, 38, 1.7, W, NS) + c(332, 64, 1.7, W, NS) + lijn("M338 22 V90", W, 4))
    d.append(grond(154, "#b98f63") + lijn("M-6 178 H910", "#97704a", 2) + e(560, 184, 330, 20, M) + e(560, 183, 304, 15, "none", f'stroke="{OK}" stroke-width="3"'))
    # lamp met lichtkegel
    d.append(p("M700 58 L604 176 H870 L776 58 Z", "#fbe6a4", NS + ' opacity=".55"'))
    d.append(arm("M868 188 V40 Q864 14 800 16 Q742 16 738 32", OK, 4) + e(868, 190, 24, 6, OK) + p("M700 60 Q706 30 738 30 Q770 30 776 60 Z", G) + e(738, 60, 38, 5, WARM))
    # schrijver in fauteuil leest voor
    d.append(p("M688 184 V104 Q690 84 714 84 H766 Q790 84 792 104 V184 Z", "#8a3b34") + r(696, 184, 10, 11, HT) + r(774, 184, 10, 11, HT))
    d.append(lid(((728, 150), (712, 152), (708, 188), (698, 190)), DON, 12) + lid(((752, 150), (766, 152), (770, 188), (780, 190)), DON, 12) + p("M718 156 Q714 112 732 106 H748 Q766 112 762 156 Z", G) + c(740, 88, 16, H1) + p("M723 86 Q722 68 740 68 Q758 68 757 86 Q748 76 740 77 Q730 76 723 86 Z", ST))
    d.append(r(676, 128, 20, 58, "#8a3b34", 9) + r(784, 128, 20, 58, "#8a3b34", 9))
    d.append(p("M740 128 Q722 116 702 124 V148 Q722 140 740 152 Q758 140 778 148 V124 Q758 116 740 128 Z", W) + lijn("M740 128 V152 M709 130 q12 -3 24 3 M709 137 q12 -3 24 3 M747 133 q12 -6 24 -3 M747 140 q12 -6 24 -3", GR, 1.8) + lid(((722, 114), (706, 130), (704, 142)), G, 9) + lid(((758, 114), (774, 130), (776, 142)), G, 9))
    # stapel boeken met kat die op het open boek ligt
    Y = 192
    for i, (w, h, f, dx) in enumerate(((132, 20, M, 0), (118, 17, "#5f86b8", 5), (126, 18, OK, -4), (108, 16, G, 4), (114, 17, ORA, -2))):
        Y -= h
        x = 566 + dx - w / 2
        d.append(r(x, Y, w, h, f, 3) + r(x + w - 26, Y + 3.5, 26, h - 7, W, 0, 'stroke-width="1.4"') + lijn(f"M{n(x+12)} {Y+2} V{Y+h-2} M{n(x+20)} {Y+2} V{Y+h-2}", W, 2.4))
    d.append(p(f"M566 {Y} Q538 {Y-16} 500 {Y-6} V{Y-2} Q540 {Y-6} 566 {Y+3} Q592 {Y-6} 632 {Y-2} V{Y-6} Q594 {Y-16} 566 {Y} Z", W))
    k = p("M-40 0 Q-50 -34 -8 -36 Q44 -38 44 -10 Q44 0 34 0 Z", "#c98a45") + arm("M40 -6 Q60 2 58 22 Q56 34 66 34", "#c98a45", 6) + lijn("M2 -35 q4 7 0 13 M14 -35 q4 7 0 13 M26 -31 q3 6 0 11", HOD, 3)
    k += p("M-60 -8 Q-62 -26 -58 -40 L-47 -31 H-35 L-25 -40 Q-20 -24 -24 -8 Q-30 2 -42 2 Q-54 2 -60 -8 Z", "#c98a45") + lijn("M-53 -16 q4 4 8 0 M-39 -16 q4 4 8 0", I, 2.2) + p("M-45 -10 h6 l-3 4 Z", I, 'stroke-width="1"')
    d.append(g(572, Y - 7, .96, k))
    # stoelen in een kring met luisteraars
    def stoel(x, y, f, wie=None, hd=None, hf=OK, q=1.0):
        s = lijn("M-15 -36 V0 M15 -36 V0", I, 6.4) + lijn("M-15 -36 V0 M15 -36 V0", HU, 3)
        if wie: s = buste(0, -30, wie, 66, hd, hf) + s
        return g(x, y, q, s + r(-20, -42, 40, 9, HU, 2) + r(-18, -72, 36, 22, f, 4) + lijn("M-15 -50 V-40 M15 -50 V-40", I, 4))
    d.append(stoel(300, 182, OK, "#5f86b8", "baret", M, 1.1) + stoel(372, 178, OK, M, None, OK, 1.05) + stoel(440, 176, OK, LIL, "stro", W, 1.0) + stoel(336, 201, OK, None, None, OK, 1.1) + stoel(422, 201, OK, G, None, OK, 1.12))
    # kopje en stapeltje bij de schrijver
    d.append(lijn("M655 152 V190 M644 191 H667", I, 4) + e(655, 150, 16, 4, HU) + p("M648 148 v-12 h14 v12 Z", W) + lijn("M652 130 q-4 -5 0 -10 M659 130 q-4 -5 0 -10", GR, 2))
    return d


BANNERS = {"vaderdag": vaderdag, "wielerronde": wielerronde, "hemelvaart": hemelvaart, "pinksteren": pinksteren, "vijftien-augustus": augustus, "allerheiligen": allerheiligen,
           "verkiezingen": verkiezingen, "vrouwendag": vrouwendag, "burenfeest": burenfeest, "dierendag": dierendag, "lente": lente, "zomerbegin": zomerbegin,
           "zomermoestuin": zomermoestuin, "oesters": oesters, "sint-maarten": sintmaarten, "autorace-nacht": autorace, "filmfestival": filmfestival, "boekpresentatie": boekpresentatie}


def main():
    (HIER / "png").mkdir(exist_ok=True)
    kies = sys.argv[1:] or list(BANNERS)
    for naam in kies:
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200"><g stroke="#1f1a18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'
               + "".join(BANNERS[naam]()) + "</g></svg>").replace(" />", "/>")
        # een eigen lijndikte of lijnkleur mag maar een keer per element voorkomen
        xml.dom.minidom.parseString(svg)
        assert len(svg.encode()) < 25_000, (naam, len(svg))
        assert not re.search(r"<text|<script|\sid=|<style", svg), naam
        (HIER / f"{naam}.svg").write_text(svg, encoding="utf-8")
        cairosvg.svg2png(bytestring=svg.encode(), write_to=str(HIER / "png" / f"{naam}.png"), output_width=1808, output_height=400)
        print(naam, len(svg.encode()))
    beelden = [Image.open(HIER / "png" / f"{b}.png").convert("RGB") for b in BANNERS]
    for naam, w, kol in (("overzicht-904", 904, 1), ("overzicht-390", 390, 2)):
        h = round(w * 200 / 904)
        rijen = -(-len(beelden) // kol)
        blad = Image.new("RGB", (kol * (w + 14) + 14, rijen * (h + 14) + 14), "white")
        for i, b in enumerate(beelden):
            blad.paste(b.resize((w, h), Image.LANCZOS), (14 + (i % kol) * (w + 14), 14 + (i // kol) * (h + 14)))
        blad.save(HIER / f"{naam}.png")


if __name__ == "__main__":
    main()

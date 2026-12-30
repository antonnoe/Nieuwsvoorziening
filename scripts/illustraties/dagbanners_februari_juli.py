# Dagbanners februari tot en met juli (reeks A): zestien banden, viewBox 0 0 904 200, PNG 1808 x 400.
# Zelfde stijl en hulpjes als dagbanners_januari.py. Geen tekst, letters, cijfers, logo's of religieuze symbolen.
# Draaien: python3 dagbanners_februari_juli.py [naam ...]  Schrijft <id>.svg, png/<id>.png en twee overzichten.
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


# ------------------------------------------------------------------ 1
def auto(kleur, bagage):
    d = ""
    if bagage == "koffer":
        d += r(74, -99, 84, 4, GR, 1) + r(78, -121, 36, 22, OK, 3) + lijn("M90 -121 v-5 h12 v5 M86 -121 v22 M106 -121 v22", I, 1.6)
import random
import sys

NB, ORJ, ROZ, LIL, GRAS, CHO, CHD = "#21468b", "#e8791f", "#e8a5ad", "#8d79b5", "#b9cfa6", "#6b4128", "#4a2b1a"
LENTE, ZOMER, WARM = "#dcebf0", "#cfe6f0", "#f6dc93"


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


def vlag(x, y, w, h, land):
    if land == "fr": s = "".join(r(x + i * w / 3, y, w / 3, h, f, 0, NS) for i, f in enumerate((BL, W, ROOD)))
    else: s = "".join(r(x, y + i * h / 3, w, h / 3, f, 0, NS) for i, f in enumerate((ROOD, W, NB)))
    return s + r(x, y, w, h, "none", 0, 'stroke-width="1.6"')


def vlaglijn(x1, y1, x2, y2, dip, k, landen, w=20, h=14):
    s, ps = kromme(x1, y1, x2, y2, dip, k)
    uit = s
    for i, (a, b) in enumerate(ps):
        land = landen[i % len(landen)]
        uit += vlag(a - w / 2, b, w, h, land) if land in ("fr", "nl") else p(f"M{n(a-w/2)} {n(b)} h{w} l{-w/2} {h+4} Z", land, 'stroke-width="1.6"')
    return uit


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


# ------------------------------------------------------------------ 1
def crepes():
    d = [lucht("#efe3cf")]
    d.append("".join(lijn(f"M{x} 60 V150", ZA, 2) for x in range(10, 904, 44)) + lijn("M0 90 H904 M0 120 H904 M0 60 H904", ZA, 2))
    CR, CD = "#f0c878", "#c98f3c"
    # lamp met een verdwaalde crepe erover
    d.append(lijn("M150 -4 V22", I, 3) + p("M106 64 Q112 22 150 22 Q188 22 194 64 Z", G) + e(150, 64, 44, 6, WARM))
    d.append(p("M112 26 Q140 10 172 20 Q196 26 202 48 Q206 66 196 74 Q188 78 184 64 Q180 48 168 46 Q164 62 154 62 Q146 60 144 46 Q130 42 122 52 Q108 54 112 26 Z", CR) + "".join(c(x, y, 3, CD, NS) for x, y in ((130, 32), (158, 32), (184, 46), (194, 64))))
    # aanrecht
    d.append(r(-6, 150, 916, 60, M) + r(-6, 144, 916, 11, HT) + lijn("M60 168 V206 M170 168 V206 M280 168 V206 M820 168 V206", MD, 3))
    # fornuis
    d.append(r(330, 142, 240, 66, W) + r(350, 172, 200, 40, "#38302c", 4) + "".join(c(x, 157, 6, GR) for x in (362, 402, 442, 482, 522)) + r(326, 135, 248, 9, GR, 2))
    d.append("".join(p(f"M{x} 135 q-7 -9 0 -17 q7 8 0 17 Z", "#5b8fc4", 'stroke-width="1.2"') for x in range(404, 500, 18)))
    # kok
    d.append(p("M600 206 L606 116 Q610 92 644 90 H672 Q706 94 710 118 L716 206 Z", G) + p("M626 206 L630 122 H688 L694 206 Z", W) + lijn("M630 122 L640 91 M688 122 L676 91", W, 5) + r(632, 160, 54, 30, W, 3, 'stroke-width="1.6"'))
    d.append(c(658, 64, 27, G) + p("M634 46 Q620 26 638 18 Q644 2 660 8 Q678 0 684 16 Q700 24 684 46 Q658 54 634 46 Z", W) + lijn("M636 42 Q660 50 682 42", ST, 2))
    # pan met steel in de hand
    d.append(lijn("M536 104 L618 118", I, 13) + lijn("M536 104 L618 118", HT, 8))
    d.append(p("M372 88 Q374 118 410 121 H512 Q540 120 545 100 Z", "#38302c") + p("M366 84 L550 97 L548 104 L366 91 Z", GR))
    d.append(lid(((698, 116), (676, 146), (612, 118)), G, 18) + c(608, 117, 11, G))
    # opgegooide crepe
    d.append(g(458, 40, 1, p("M-98 0 Q-104 14 -96 26 Q-88 32 -82 20 Q-50 30 -10 28 Q20 34 34 26 Q70 24 90 10 Q100 6 98 -2 Z", CD) + e(0, 0, 98, 25, CR) + e(0, 0, 84, 19, "none", f'stroke="{CD}" stroke-width="1.6"')
             + "".join(e(x, y, a, a * .5, CD, NS) for x, y, a in ((-58, -2, 9), (-26, 8, 7), (-18, -9, 8), (14, 1, 10), (46, -8, 8), (56, 7, 7), (28, 13, 6))), rot=-9))
    d.append(lijn("M344 76 Q334 56 342 34 M574 62 Q582 40 572 18 M330 70 Q324 56 328 44 M588 54 Q592 40 587 26", M, 3.4))
    # stapel
    d.append(e(800, 143, 74, 9, W))
    for i in range(9):
        d.append(r(738 + (i * 7) % 9, 131 - i * 8, 118 - (i * 5) % 8, 9, CR if i % 2 else "#e6b45c", 4.5, 'stroke-width="1.6"'))
    d.append(e(800, 64, 55, 9, CR) + p("M786 60 h26 v-9 h-26 Z", "#f8eaa6") + p("M758 66 Q770 74 768 88 q-6 8 -9 -2 Z M826 70 q10 12 6 26 q-7 5 -8 -8 Z", M, 'stroke-width="1.4"'))
    return d


# ------------------------------------------------------------------ 2
def carnaval():
    d = [lucht(LENTE)]
    d.append(gevel(-10, 168, 104, 108, "#f0d2a4", M, G, 2, rij=2) + gevel(98, 168, 100, 128, ROZ, GR, W, 2, rij=2) + gevel(202, 168, 110, 100, W, M, "#7ea3bf", 2, rij=2))
    d.append(gevel(316, 168, 110, 122, "#f0d2a4", GR, G, 2, rij=2) + gevel(430, 168, 330, 90, ZA, M, W, 5) + gevel(764, 168, 150, 126, ROZ, M, G, 3, rij=2))
    d.append(grond(166, B))
    # wagen
    d.append(slinger(-10, 6, 440, 4, 10, 16, (M, OK, G, W)) + slinger(700, 4, 914, 8, 10, 8, (G, W, M, OK)))
    d.append(r(396, 134, 370, 36, M) + "".join(p(f"M{396+i*37} 134 h37 q-2 24 -18.5 24 q-16.5 0 -18.5 -24 Z", (OK, W, G)[i % 3]) for i in range(10)))
    d.append("".join(c(x, 176, 19, "#38302c") + c(x, 176, 10, OK) + c(x, 176, 3, I) for x in (454, 704)))
    # reuzenhoofd met narrenkap
    d.append(p("M506 128 Q480 60 432 74 Q420 40 470 30 Q520 22 548 48 Z", G) + p("M656 128 Q682 60 730 74 Q742 40 692 30 Q642 22 614 48 Z", OK) + p("M524 74 Q528 12 592 10 Q650 8 664 40 Q640 36 638 74 Z", M))
    d.append(c(430, 80, 9, OK) + c(732, 80, 9, M) + c(666, 46, 9, W) + p("M508 138 Q496 58 581 56 Q666 58 654 138 Z", "#f3cfa8"))
    d.append(p("M512 78 Q581 44 650 78 Q650 66 640 58 Q581 26 522 58 Q512 66 512 78 Z", OK))
    d.append(p("M516 90 Q530 74 556 80 Q581 90 606 80 Q632 74 646 90 Q640 112 614 110 Q592 108 581 98 Q570 108 548 110 Q522 112 516 90 Z", I) + e(546, 94, 12, 8, W) + e(616, 94, 12, 8, W) + c(549, 95, 4.6, I) + c(613, 95, 4.6, I))
    d.append(c(581, 106, 11, DR) + p("M536 116 Q581 128 626 116 Q616 142 581 142 Q546 142 536 116 Z", M) + p("M546 119 Q581 128 616 119 L612 125 Q581 133 550 125 Z", W, 'stroke-width="1.2"') + c(526, 116, 8, ROZ, NS) + c(636, 116, 8, ROZ, NS))
    # dansers
    op1, op2 = ((-11, -69), (-26, -80), (-24, -100)), ((11, -69), (26, -82), (30, -102))
    d.append(pop(318, 194, 112, M, op1, op2, ((-5, -38), (-18, -22), (-8, -2)), ((5, -38), (10, -2)), hd="feest", hf=OK))
    d.append(pop(376, 194, 96, G, op1, ((11, -69), (24, -58), (12, -46)), ((-5, -38), (-8, -2)), ((5, -38), (20, -24), (22, -6)), rok=True, hd="feest", hf=M))
    d.append(pop(792, 194, 108, OK, op1, op2, ((-5, -38), (-10, -2)), ((5, -38), (20, -24), (14, -4)), hd="feest", hf=G))
    d.append(pop(862, 194, 118, GR, ((-11, -69), (-28, -60), (-20, -76)), op2, ((-5, -38), (-18, -20), (-18, -2)), ((5, -38), (8, -2)), rok=True, hd="feest", hf=M))
    # masker op stok
    d.append(g(862, 91, .8, lijn("M-24 6 V20", I, 4) + p("M-26 -8 Q-12 -14 0 -6 Q12 -14 26 -8 Q26 12 10 12 Q2 10 0 4 Q-2 10 -10 12 Q-26 12 -26 -8 Z", M) + e(-12, 1, 6, 4, W) + e(12, 1, 6, 4, W)))
    rnd = random.Random(4)
    for i in range(62):
        x, y = rnd.uniform(6, 898), rnd.uniform(24, 192)
        if 500 < x < 662 and y > 40: continue
        d.append(r(x, y, 6, 6, (M, OK, G, W, "#5b8fc4", ROZ)[i % 6], 0, f'transform="rotate({i*37%90} {x:.0f} {y:.0f})" stroke-width="1"'))
    return d


# ------------------------------------------------------------------ 3
def zitter(x, y, f, sp, hd=None, rok=False):
    """Zittend figuur van opzij, kijkt naar +sp; zitvlak op y-52."""
    T = lambda ps: [(x + sp * a, y + b) for a, b in ps]
    s = lid(T(((0, -56), (38, -56), (40, -6), (50, -5))), f if rok else I, 14)
    s += p(pt(T(((-15, -52), (-13, -106), (-4, -114), (8, -112), (14, -100), (14, -50)))) + " Z", f)
    s += c(x + sp * 3, y - 132, 18, f)
    s += lid(T(((2, -98), (22, -78), (46, -86))), f, 10)
    return s


def valentijn():
    d = [lucht(NA)]
    d.append("".join(c(x, y, 1.8, W, NS) for x, y in ((40, 26), (92, 54), (150, 18), (206, 48), (262, 22), (122, 84), (20, 80))) + p("M70 34 a17 17 0 1 0 15 26 a14 14 0 0 1 -15 -26 Z", OK))
    d.append(p("M-6 166 V112 L30 92 L66 112 V104 L104 82 L142 104 V120 L176 100 L210 120 V108 L250 86 L290 108 V166 Z", "#1b2438") + "".join(r(x, y, 9, 11, WARM, 0, NS) for x, y in ((24, 122), (96, 116), (116, 116), (170, 132), (240, 122), (258, 122))))
    # cafegevel
    d.append(r(286, -6, 624, 176, "#5a2a22") + r(306, 40, 584, 120, M))
    d.append("".join(r(x, 48, w, 102, "#f8dfa0") for x, w in ((318, 186), (516, 170), (698, 182))) + lijn("M411 48 V150 M789 48 V150", M, 5))
    k = 21
    d.append("".join(p(f"M{290+i*30} 8 h30 v26 q-15 15 -30 0 Z", M if i % 2 else W, 'stroke-width="1.6"') for i in range(k)) + r(284, 1, 630, 9, MD))
    d.append(p("M-6 166 H910 V206 H-6 Z", "#6f6660") + lijn("M-6 184 H910", "#5a524d", 2))
    # stoelen
    for x, s in ((462, 1), (728, -1)):
        d.append(lijn(f"M{x-s*20} 86 V192 M{x-s*20} 138 H{x+s*20} V192", I, 7) + lijn(f"M{x-s*20} 86 V192 M{x-s*20} 138 H{x+s*20} V192", HT, 3.4))
    d.append(zitter(464, 188, G, 1) + zitter(726, 188, M, -1, rok=True))
    # tafel
    d.append(r(590, 118, 10, 66, I) + e(595, 187, 34, 6, I) + p("M526 108 H664 L676 146 Q660 138 648 148 Q632 138 618 149 Q602 139 588 149 Q572 139 556 149 Q540 138 514 146 Z", W) + e(595, 108, 70, 9, W))
    d.append(p("M588 108 V84 H602 V108 Z", "#7fa7b8") + lijn("M595 86 V52", I, 5) + lijn("M595 86 V52", G, 2.4) + p("M595 74 q14 -10 18 0 q-10 8 -18 0 Z", G, 'stroke-width="1.4"') + p("M581 40 Q580 24 595 24 Q610 24 609 40 Q606 56 595 56 Q584 56 581 40 Z", DR) + lijn("M588 34 Q596 28 602 36 Q600 46 592 42", MD, 2.4))
    for x in (552, 640):
        d.append(p(f"M{x-9} 78 H{x+9} Q{x+10} 95 {x} 96 Q{x-10} 95 {x-9} 78 Z", W, 'stroke-width="1.6"') + p(f"M{x-9} 85 H{x+9} Q{x+7} 95 {x} 96 Q{x-7} 95 {x-9} 85 Z", M, NS) + lijn(f"M{x} 96 V107 M{x-7} 108 h14", I, 2.4))
    # hartballon aan de stoel
    d.append(lijn("M748 90 Q770 98 790 82 Q806 72 806 62", I, 2.2) + hart(806, 34, 27, DR) + lijn("M788 24 Q790 16 798 17", W, 3.4))
    # kat met eigen etentje
    d.append(g(842, 192, .9, kat(OK)) + p("M788 186 q14 -10 28 0 l8 -6 v12 l-8 -6 q-14 10 -28 0 Z", WA, 'stroke-width="1.6"') + e(802, 193, 22, 3.6, W))
    return d


# ------------------------------------------------------------------ 4
def ski(x, y, h, f, rot, stok=False):
    """Ski rechtop in de sneeuw."""
    w = 3 if stok else 6.5
    return f'<g transform="rotate({rot} {x} {y})">' + p(f"M{x-w} {y} V{y-h+8} Q{x-w} {y-h-6} {x} {y-h-8} Q{x+w} {y-h-6} {x+w} {y-h+8} V{y} Z", f) + ("" if stok else r(x - w, y - h * .55, 2 * w, h * .16, W, 0, 'stroke-width="1.4"') + lijn(f"M{x} {y-h+6} v{n(h*.22)}", W, 2.4)) + "</g>"


def skivakantie():
    d = [lucht("#cfe3f0")]
    d.append(p("M-6 122 L80 52 L140 92 L246 14 L352 96 L420 60 L520 104 L640 30 L760 96 L910 40 V206 H-6 Z", ST))
    for x, y, q in ((246, 14, 1.3), (80, 52, .9), (640, 30, 1.2)):
        d.append(p(f"M{x} {y} L{n(x+40*q)} {n(y+31*q)} L{n(x+20*q)} {n(y+25*q)} L{n(x+4*q)} {n(y+40*q)} L{n(x-14*q)} {n(y+26*q)} L{n(x-38*q)} {n(y+28*q)} Z", SN))
    d.append(p("M-6 130 Q160 96 330 126 T680 120 T910 126 V206 H-6 Z", SN) + den(40, 140, 58) + den(82, 136, 42) + den(196, 138, 50))
    # stoeltjeslift
    d.append(r(262, 32, 9, 118, GR) + r(244, 28, 45, 7, GR) + r(660, -6, 9, 128, GR))
    d.append(lijn("M-6 62 L268 30 L910 -34", I, 2.6))
    for x, f1, f2 in ((120, M, G), (368, OK, M), (606, G, OK)):
        y = 62 - (x + 6) * 32 / 274 if x < 268 else 30 - (x - 268) * .0997
        yy = y + 44
        d.append(lijn(f"M{x} {n(y)} V{n(yy)}", I, 3) + r(x - 28, yy - 18, 56, 18, HT, 3))
        for dx, f in ((-13, f1), (13, f2)):
            d.append(lid(((x + dx, yy - 2), (x + dx, yy + 14)), I, 6) + r(x + dx - 9, yy - 24, 18, 24, f, 6) + c(x + dx, yy - 31, 8, f) + lijn(f"M{x+dx-12} {n(yy+17)} h26", M, 3.4))
    # chalet
    d.append(r(690, 84, 176, 78, "#b07b45") + "".join(lijn(f"M690 {y} H866", "#7d5229", 1.6) for y in (100, 116, 132, 148)) + p("M700 86 L778 30 L856 86 Z", "#b07b45"))
    d.append(p("M664 92 L778 12 L892 92 L880 100 L778 32 L676 100 Z", SN) + r(836, 22, 16, 34, "#a8543a") + r(833, 17, 22, 8, SN, 3))
    d.append("".join(r(x - 9, 104, 42, 28, G) + r(x, 104, 24, 28, WARM) + lijn(f"M{x+12} 104 v28", I, 1.6) + r(x - 11, 132, 46, 6, HT) for x in (712, 820)) + r(766, 106, 26, 56, G) + hart(779, 124, 6, W, 'stroke-width="1.4"') + r(766, 58, 26, 18, WARM))
    d.append(p("M-6 160 Q200 142 430 160 T910 156 V206 H-6 Z", SN))
    # sneeuwduik: twee benen met ski's omhoog
    d.append(lid(((490, 172), (476, 128), (462, 92)), M, 19) + lid(((512, 172), (528, 134), (552, 104)), M, 19))
    d.append(p("M452 96 l-6 -20 l24 -8 l10 24 Z", I) + p("M544 110 l10 -26 l24 10 l-10 24 Z", I))
    def lat(x, y, rot, f): return f'<g transform="rotate({rot} {x} {y})">' + p(f"M{x-74} {y-4} H{x+66} Q{x+84} {y-6} {x+90} {y-18} L{x+95} {y-15} Q{x+90} {y+5} {x+68} {y+5} H{x-74} Z", f) + lijn(f"M{x-50} {y} h28 M{x+30} {y} h28", W, 2.4) + "</g>"
    d.append(lat(456, 70, -17, OK) + lat(568, 86, 24, G))
    d.append(p("M430 188 Q446 160 474 166 Q500 152 526 166 Q556 160 574 188 Q500 204 430 188 Z", SN) + lijn("M424 160 l-10 -10 M412 172 l-14 -4 M582 160 l10 -10 M594 172 l14 -4", GR, 2.6))
    # planken en stokken
    d.append(ski(320, 176, 82, M, -7) + ski(340, 176, 82, M, 6) + ski(362, 180, 66, GR, 12, True) + ski(298, 180, 66, GR, -13, True))
    d.append(p("M284 184 Q330 164 378 184 Q330 194 284 184 Z", SN))
    return d


# ------------------------------------------------------------------ 5
def omadag():
    d = [lucht("#efdfcf"), "".join(r(x, 0, 14, 156, "#e9d5c2", 0, NS) for x in range(8, 904, 44))]
    d.append(r(-6, 154, 916, 52, "#c9a77c") + r(-6, 148, 916, 9, W) + lijn("M-6 178 H910", "#a98558", 2))
    # raam links
    d.append(r(60, 18, 118, 100, W) + r(68, 26, 102, 84, LENTE) + p("M68 110 V92 Q110 74 170 90 V110 Z", GRAS, 'stroke-width="1.6"') + lijn("M119 26 V110", W, 5) + r(52, 116, 134, 7, W) + p("M52 12 H88 Q86 60 58 84 Z M186 12 H150 Q152 60 180 84 Z", M))
    # vloerkleed
    d.append(e(480, 190, 270, 15, G) + e(480, 189, 244, 11, "#5e8f66", 'stroke-width="1.4"'))
    # fotolijstjes met kleinkinderen
    for x, y, f in ((300, 22, G), (346, 40, OK), (622, 16, M)):
        d.append(r(x, y, 36, 40, HT) + r(x + 5, y + 5, 26, 30, W, 0, 'stroke-width="1.4"') + c(x + 18, y + 17, 6, f, 'stroke-width="1.4"') + p(f"M{x+8} {y+35} q2 -12 10 -12 q8 0 10 12 Z", f, 'stroke-width="1.4"'))
    # fauteuil
    d.append(r(424, 180, 12, 14, HT) + r(578, 180, 12, 14, HT) + p("M418 160 V46 Q420 10 460 10 H554 Q594 10 596 46 V160 Z", M) + "".join(c(x, y, 3, OK, 'stroke-width="1.2"') for x, y in ((450, 34), (564, 34), (444, 66), (570, 66))))
    # oma
    d.append(p("M462 150 Q458 88 484 82 H530 Q556 88 552 150 Z", "#7a8fb0") + c(507, 22, 13, ST) + c(507, 52, 28, "#e9c7a4") + p("M479 54 Q474 22 507 22 Q540 22 535 54 Q530 36 507 36 Q484 36 479 54 Z", ST))
    d.append(c(496, 55, 8, W, 'fill-opacity=".6"') + c(518, 55, 8, W, 'fill-opacity=".6"') + lijn("M504 55 h6", I, 2) + p("M484 82 Q507 98 530 82 L526 94 Q507 106 488 94 Z", W))
    d.append(p("M452 148 H562 L570 186 H444 Z", GR) + e(474, 190, 17, 7, DR) + e(540, 190, 17, 7, DR))
    d.append(r(404, 104, 38, 84, M, 14) + r(572, 104, 38, 84, M, 14))
    # breiwerk: das die maar doorgaat
    sj = "M508 128 Q500 150 470 158 Q430 170 404 166 Q376 158 352 172 Q318 192 280 180 Q240 168 214 184"
    d.append(lijn(sj, I, 25) + lijn(sj, OK, 21))
    kn, st = [(508, 128), (500, 150), (470, 158), (430, 170), (404, 166), (376, 158), (352, 172), (318, 192), (280, 180), (240, 168), (214, 184)], ""
    for k in range(0, 10, 2):
        (ax, ay), (bx, by), (ex, ey) = kn[k:k + 3]
        for t in (.12, .45, .78):
            x, y = (1-t)**2*ax + 2*t*(1-t)*bx + t*t*ex, (1-t)**2*ay + 2*t*(1-t)*by + t*t*ey
            ux, uy = (1-t)*(bx-ax) + t*(ex-bx), (1-t)*(by-ay) + t*(ey-by)
            m = math.hypot(ux, uy) / 6.5
            st += f"M{x-uy/m:.1f} {y+ux/m:.1f} L{x+uy/m:.1f} {y-ux/m:.1f} "
    d.append(lijn(st.strip(), M, 8))
    d.append(lijn("M200 178 l-10 -4 M200 186 l-12 0 M204 194 l-10 5", I, 2.6))
    d.append(lid(((472, 100), (462, 126), (492, 130)), "#7a8fb0", 13) + lid(((542, 100), (552, 126), (522, 130)), "#7a8fb0", 13) + lijn("M480 140 L528 108 M534 140 L486 108", I, 5) + lijn("M480 140 L528 108 M534 140 L486 108", W, 2))
    # kat op de grond, gewikkeld in de das
    d.append(g(326, 176, 1.25, kat("#c98a45")) + lijn("M308 128 Q326 138 346 128", I, 15) + lijn("M308 128 Q326 138 346 128", M, 11) + lijn("M344 130 Q352 146 348 160", I, 15) + lijn("M344 130 Q352 146 348 160", OK, 11))
    # bijzettafel met koffiepot en bloemen
    d.append(r(740, 124, 9, 68, HT) + r(714, 188, 62, 7, HT, 3) + e(745, 120, 116, 11, HT) + p("M632 124 Q745 142 858 124 L850 146 Q838 138 826 148 Q800 138 776 150 Q745 140 714 150 Q690 138 664 148 Q650 138 640 146 Z", W))
    d.append(p("M660 116 L668 62 H708 L716 116 Z", "#7a9fc0") + p("M668 62 Q688 44 708 62 Z", "#7a9fc0") + c(688, 48, 5, M) + p("M664 88 Q644 84 640 62 L632 60 Q632 100 661 104 Z", "#7a9fc0") + lijn("M711 70 Q738 70 734 90 Q730 104 716 102", I, 8) + lijn("M711 70 Q738 70 734 90 Q730 104 716 102", "#7a9fc0", 4) + bloem(688, 90, 11, W))
    d.append(p("M746 100 H778 Q778 118 762 118 Q746 118 746 100 Z", W) + lijn("M777 104 q12 0 6 8 q-4 3 -9 2", I, 2.4) + lijn("M756 94 q-6 -7 0 -13 M768 94 q-6 -7 0 -13", GR, 2.2))
    d.append("".join(tulp(x, y, f, 112 - y, (820 - x) // 2 * -0 + (820 - x)) for x, y, f in ((788, 48, OK), (852, 48, DR), (804, 28, DR), (836, 28, ROZ), (820, 44, OK))) + p("M800 118 Q792 92 806 82 H834 Q848 92 840 118 Z", W) + lijn("M799 98 H841", M, 4))
    return d


# ------------------------------------------------------------------ 6
def vis(x, y, q, f, rot=0, tape=True):
    s = p("M-46 0 Q-20 -30 18 -22 Q34 -16 44 -2 L64 -20 Q58 0 66 20 L44 4 Q30 20 8 22 Q-22 24 -46 0 Z", f)
    s += c(-24, -5, 5.5, W, 'stroke-width="1.6"') + c(-25, -5, 2.2, I, NS) + lijn("M-10 -16 Q-2 0 -10 15 M6 -9 q6 5 0 10 M20 -11 q6 5 0 10 M14 5 q6 5 0 9 M-42 4 q6 3 11 1", I, 2.2)
    if tape: s += r(-13, -36, 30, 13, "#f4ecc4", 0, 'stroke-width="1.4" transform="rotate(-6)"')
    return g(x, y, q, s, rot=rot)


def aprilvis():
    d = [lucht(LENTE)]
    d.append(gevel(-10, 172, 126, 118, "#f0d2a4", M, G, 2, rij=2) + gevel(120, 172, 130, 96, W, GR, M, 2, rij=2) + gevel(254, 172, 120, 126, ZA, M, "#7ea3bf", 2, rij=2))
    d.append(r(610, -6, 304, 180, ZA) + r(630, 20, 40, 60, G) + r(640, 20, 20, 60, LU))
    d.append(grond(170, B) + lijn("M-6 190 H910", ST, 2))
    d.append(boom(312, 180, .96, "#a9c98f", HT, ROZ))
    # stokbrood onder de arm
    d.append(p("M372 118 Q366 108 378 104 L432 128 L428 142 Z", GO) + lijn("M386 110 l-4 8 M400 116 l-4 8 M414 122 l-4 8", GOD, 2.6))
    # de grote rug
    d.append(p("M392 206 Q388 104 420 84 Q446 70 476 68 H520 Q552 70 578 84 Q610 104 606 206 Z", GR) + p("M470 74 Q498 86 526 74 L522 56 H474 Z", M) + c(498, 40, 27, "#4b3a30"))
    d.append(p("M462 30 Q458 4 500 4 Q544 4 538 30 Q500 42 462 30 Z", M) + lijn("M500 4 L504 -4", I, 4))
    d.append(lijn("M426 120 Q420 160 424 206 M572 120 Q578 160 574 206", "#4d4642", 2.4))
    d.append(vis(490, 114, 1.12, OK, -8) + vis(506, 172, 1.0, "#7fb0cf", 9))
    # gniffelende kinderen
    st = ((-11, -69), (-22, -64), (-32, -76))
    d.append(pop(682, 196, 116, M, ((-11, -69), (-26, -70), (-42, -74)), ((11, -69), (17, -78), (4, -84)), ((-5, -38), (-14, -2)), ((5, -38), (10, -2)), hd="muts", hf=G))
    d.append(vis(624, 104, .52, ROZ, -14, False))
    d.append(pop(746, 196, 98, G, ((-11, -69), (-14, -82), (-3, -84)), ((11, -69), (14, -82), (3, -84)), ((-5, -38), (-10, -2)), ((5, -38), (12, -24), (18, -4)), rok=True, hd="feest", hf=OK))
    # hond, ook beet
    dg = "#d8b98c"
    d.append(g(838, 194, 1.12, lijn("M38 -40 Q54 -50 52 -66", I, 9) + lijn("M38 -40 Q54 -50 52 -66", dg, 5) + "".join(r(a, -22, 8, 22, dg, 3) for a in (-26, -14, 20, 31)) + p("M-30 -18 V-46 H36 Q44 -30 40 -18 Z", dg) + p("M-24 -40 Q-22 -66 -40 -68 Q-54 -68 -56 -54 L-68 -50 Q-68 -40 -54 -40 Z", dg) + p("M-38 -68 Q-24 -70 -26 -48 Q-34 -46 -38 -68 Z", "#a9783f") + c(-67, -48, 4, I) + c(-49, -57, 2, I)) + vis(846, 144, .52, OK, -4))
    d.append(lijn("M714 74 l9 -7 M716 86 l11 -2 M776 96 l9 -7 M778 108 l11 -1", M, 3))
    return d


# ------------------------------------------------------------------ 7
def klok(x, y, q, f, rot, strik=M):
    s = p("M-4 14 a9 9 0 1 0 14 0 Z", GR) + p("M-34 12 Q-24 0 -23 -22 Q-20 -46 0 -48 Q20 -46 23 -22 Q24 0 34 12 Q0 22 -34 12 Z", f)
    s += lijn("M-27 3 Q0 12 27 3", GOD, 3) + lijn("M-13 -34 Q-16 -22 -16 -10", W, 3.4)
    s += p("M0 -50 Q-22 -72 -28 -54 Q-28 -40 0 -50 Z M0 -50 Q22 -72 28 -54 Q28 -40 0 -50 Z", strik) + p("M-2 -48 L-14 -30 L-5 -32 L0 -46 Z M2 -48 L14 -30 L5 -32 L0 -46 Z", strik) + c(0, -50, 5, strik)
    vl = "M24 -18 Q40 -52 68 -48 Q62 -40 66 -36 Q56 -32 57 -26 Q46 -24 44 -16 Q32 -12 24 -18 Z"
    s = p(vl, W) + f'<g transform="scale(-1 1)">{p(vl, W)}</g>' + s
    return g(x, y, q, s, rot=rot)


def ei(x, y, a, b, f, soort=0, rot=0):
    s = p(f"M{-a} {n(b*.15)} Q{-a} {-b} 0 {-b} Q{a} {-b} {a} {n(b*.15)} Q{a} {b} 0 {b} Q{-a} {b} {-a} {n(b*.15)} Z", f)
    if soort == 1: s += lijn(f"M{n(-a*.92)} {n(-b*.2)} l{n(a*.31)} {n(b*.2)} l{n(a*.31)} {n(-b*.2)} l{n(a*.31)} {n(b*.2)} l{n(a*.31)} {n(-b*.2)} l{n(a*.31)} {n(b*.2)} l{n(a*.29)} {n(-b*.2)}", OK, 4)
    if soort == 2: s += "".join(c(a * u, b * v, 3.6, W, NS) for u, v in ((-.5, -.2), (0, -.45), (.5, -.2), (-.3, .3), (.3, .3), (0, 0)))
    if soort == 3: s += p(f"M{n(-a*.97)} {n(-b*.1)} H{n(a*.97)} V{n(b*.22)} H{n(-a*.99)} Z", M, 'stroke-width="1.4"') + p(f"M0 {n(b*.05)} q-16 -14 -20 0 q4 14 20 0 q16 -14 20 0 q-4 14 -20 0 Z", M)
    if soort == 4: s += lijn(f"M{n(-a*.55)} {n(-b*.4)} Q{n(-a*.4)} {n(-b*.75)} {n(-a*.05)} {n(-b*.78)}", "#a8764f", 4)
    return g(x, y, 1, s, rot=rot)


def pasen():
    d = [lucht("#d6eaf3"), e(170, 34, 60, 12, W, NS), e(210, 26, 40, 12, W, NS), e(420, 22, 50, 9, W, NS)]
    d.append(p("M-6 122 Q160 84 340 114 T700 106 T910 110 V206 H-6 Z", "#c9dcb8"))
    d.append(boom(72, 160, 1.0, ROZ, HT, W) + boom(176, 146, .62, W, HT, ROZ) + boom(866, 158, 1.12, ROZ, HT, W))
    d.append("".join(r(x, 114, 11, 40, W, 3, 'stroke-width="1.6"') for x in range(222, 800, 24)) + r(216, 126, 590, 6, W, 0, 'stroke-width="1.6"'))
    d.append(p("M-6 152 Q200 140 440 150 T910 148 V206 H-6 Z", "#a9c98f"))
    # klokken
    d.append(klok(606, 72, 1.0, OK, 12) + klok(396, 60, .8, OK, -12, G) + klok(726, 44, .58, OK, 10, BL))
    # vallende eieren met streepjes
    d.append(ei(642, 128, 11, 14, CHO, 1, 14) + lijn("M634 108 v-7 M646 106 v-7", M, 2.6) + ei(388, 118, 11, 14, CHO, 4, -10) + lijn("M382 100 v-7 M394 99 v-7", M, 2.6))
    # nest met eieren
    d.append(ei(470, 148, 25, 33, CHO, 1, -8) + ei(566, 148, 25, 33, "#8a5a3a", 2, 8) + ei(518, 138, 32, 43, CHO, 3))
    d.append(p("M424 164 Q518 190 612 164 Q612 200 566 202 H470 Q424 200 424 164 Z", GO) + "".join(lijn(f"M{x} {172+(x*7)%9} l{18 if x%3 else -16} {14-(x%5)}", GOD, 2.6) for x in range(446, 596, 13)))
    # kip broedt op een chocolade-ei
    d.append(ei(744, 164, 28, 32, CHO, 1))
    d.append(g(0, -14, 1, p("M694 142 Q696 118 722 124 Q744 126 754 108 Q752 78 776 80 Q796 82 794 108 Q798 158 752 162 Q704 166 694 142 Z", W) + p("M694 142 Q676 126 682 104 Q696 104 706 122 Z", W) + p("M764 82 q-2 -14 6 -10 q4 -10 9 0 q9 -4 8 10 Z", DR) + p("M794 96 l15 5 l-15 6 Z", OK) + p("M790 107 q7 9 1 14 q-7 -3 -5 -13 Z", DR, 'stroke-width="1.4"') + c(782, 95, 3, I) + p("M716 134 Q742 128 756 136 Q746 154 724 150 Z", L)))
    # bloemen
    for x, y, f in ((250, 158, OK), (282, 168, DR), (316, 158, ROZ), (352, 170, OK), (388, 162, DR), (646, 164, OK), (674, 172, ROZ), (826, 166, DR), (854, 174, OK), (884, 166, ROZ)):
        d.append(tulp(x, y, f, 26) + lijn(f"M{x} {y+26} q-8 -6 -9 -16 M{x} {y+26} q8 -6 9 -16", G, 3.4))
    return d


# ------------------------------------------------------------------ 8
def zomertijd():
    d = [lucht("#c5cfe4"), p("M-6 206 V96 Q440 40 910 60 V206 Z", "#f3d9b8", NS)]
    d.append(p("M58 22 a18 18 0 1 0 16 28 a15 15 0 0 1 -16 -28 Z", W) + "".join(c(x, y, 1.8, W, NS) for x, y in ((120, 24), (24, 66), (160, 50), (220, 22), (100, 60), (290, 34))))
    d.append(c(650, 128, 44, OK) + lijn("M650 74 V60 M604 100 L590 92 M696 100 L710 92 M622 82 L614 70 M678 82 L686 70", OK, 5))
    d.append(p("M-6 128 Q160 96 340 122 T700 116 T910 120 V206 H-6 Z", "#b7cda6"))
    # huisje met gesloten luiken
    d.append(r(120, 50, 13, 26, "#a8543a") + huis(96, 162, 120, 62, M, W, G, 34, 2, True))
    d.append("".join(r(x, 112, 26, 19, G) + lijn(f"M{x+13} 112 v19", I, 1.6) for x in (113, 173)))
    d.append(p("M-6 158 Q200 146 460 156 T910 152 V206 H-6 Z", "#a9c98f"))
    d.append(boom(34, 166, .78, W, HT, ROZ))
    # klok op paal
    X, Y = 452, 82
    d.append(r(X - 9, 140, 18, 50, GR) + p(f"M{X-34} 192 H{X+34} L{X+24} 180 H{X-24} Z", GR) + c(X, Y, 76, M) + c(X, Y, 64, W))
    for i in range(12):
        t = math.radians(i * 30)
        a, b = (50, 59) if i % 3 else (45, 59)
        d.append(lijn(f"M{X+a*math.sin(t):.1f} {Y-a*math.cos(t):.1f} L{X+b*math.sin(t):.1f} {Y-b*math.cos(t):.1f}", I, 3 if i % 3 else 6))
    d.append(lijn(f"M{X} {Y} V{Y-40}", I, 5) + lijn(f"M{X} {Y} L{X+15} {Y-26}", ST, 8) + lijn(f"M{X} {Y} L{X+29} {Y}", I, 8) + c(X, Y, 6, M))
    d.append(lijn(f"M{X+20} {Y-27} Q{X+36} {Y-22} {X+37} {Y-9}", M, 4) + p(f"M{X+29} {Y-13} L{X+46} {Y-12} L{X+37} {Y} Z".replace(f"L{X+37} {Y} Z", f"L{X+36} {Y-3} Z"), M, NS))
    # hek
    d.append("".join(r(x, 128, 13, 62, W, 3) for x in range(690, 910, 30)) + r(680, 142, 230, 8, W) + r(680, 168, 230, 8, W))
    # haan met slaapmuts
    h = p("M34 -34 Q84 -40 74 -92 Q60 -104 50 -88 Q58 -70 34 -62 Z", G) + p("M30 -40 Q70 -54 56 -108 Q42 -112 38 -96 Q42 -76 22 -64 Z", GL) + p("M26 -44 Q52 -66 38 -112 Q24 -114 24 -98 Q26 -78 12 -66 Z", OK)
    h += lijn("M-4 -18 V0 M12 -18 V0 M-12 1 h12 M4 1 h12", I, 7) + lijn("M-4 -18 V0 M12 -18 V0 M-12 1 h12 M4 1 h12", OK, 3.6)
    h += p("M-34 -96 Q-38 -56 -34 -40 Q-24 -14 8 -14 Q42 -18 38 -52 Q18 -52 6 -66 Q0 -78 -4 -98 Z", M) + p("M-2 -52 Q20 -58 32 -42 Q18 -26 0 -34 Z", MD)
    h += p("M-36 -92 Q-38 -112 -18 -114 Q0 -112 -2 -92 L-4 -74 Q-10 -80 -14 -72 Q-20 -80 -24 -72 Q-30 -80 -35 -74 Z", GO)
    h += p("M-34 -104 L-60 -118 L-36 -112 Z M-34 -98 L-58 -92 L-36 -92 Z", OK) + p("M-34 -90 q-12 4 -8 16 q10 0 12 -14 Z", DR) + c(-22, -102, 3, I)
    h += p("M-36 -110 Q-20 -122 0 -108 Q8 -122 26 -116 Q20 -140 -8 -134 Q-32 -130 -36 -110 Z", W) + lijn("M-26 -122 Q-20 -128 -18 -118 M-10 -132 Q-4 -124 -4 -114 M6 -132 Q12 -124 10 -115", M, 4) + c(27, -113, 6, DR)
    d.append(g(806, 142, .98, h))
    d.append(lijn("M734 18 l-20 -10 M730 32 h-24 M734 46 l-20 10", M, 4))
    # pantoffel die onderweg is
    d.append(g(592, 50, 1.0, p("M-34 8 Q-36 -10 -18 -12 Q-2 -12 6 -2 Q30 -4 38 8 Q36 16 26 16 H-26 Q-34 16 -34 8 Z", M) + p("M-18 -12 Q-2 -12 6 -2 Q-4 6 -20 2 Z", W) + lijn("M-32 11 H36", OK, 3), rot=-18) + lijn("M546 74 l-14 5 M544 62 l-12 3 M552 86 l-12 7", GR, 3))
    for x, y, f in ((250, 170, DR), (276, 162, OK), (302, 172, ROZ), (330, 164, DR), (356, 174, OK), (540, 172, OK), (566, 164, DR), (594, 174, ROZ), (622, 166, OK)):
        d.append(tulp(x, y, f, 24) + lijn(f"M{x} {y+24} q-8 -6 -9 -14 M{x} {y+24} q8 -6 9 -14", G, 3.4))
    return d


# ------------------------------------------------------------------ 9
def koningsdag():
    d = [lucht(LENTE)]
    d.append(gevel(-10, 152, 120, 92, "#f0d2a4", M, "#7ea3bf", 2, rij=1) + gevel(114, 152, 110, 74, W, GR, G, 2) + gevel(690, 152, 224, 84, "#f0d2a4", M, G, 4))
    # mairie zonder woorden
    d.append(r(238, 60, 200, 92, W) + p("M228 60 L246 34 H430 L448 60 Z", GR) + r(312, 18, 52, 134, ZA) + p("M304 18 L338 -4 L372 18 Z", GR) + c(338, 38, 12, W) + lijn("M338 38 V31 M338 38 l5 3", I, 2) + p("M324 152 V112 Q338 98 352 112 V152 Z", G) + "".join(r(x, 78, 20, 32, LU) + lijn(f"M{x+10} 78 v32", I, 1.4) for x in (252, 282, 374, 404)))
    d.append(lijn("M364 74 L388 48", I, 2.6) + vlag(388, 44, 27, 18, "fr"))
    d.append(grond(150, "#e9dcc4") + boom(196, 166, .92, GL) + boom(658, 160, .9, GL))
    d.append(vlaglijn(-10, 2, 480, 2, 9, 13, ("nl", ORJ), 24, 16) + vlaglijn(480, 2, 914, 4, 8, 12, (ORJ, "nl"), 24, 16))
    # kleed
    d.append(p("M330 164 H690 L742 200 H278 Z", ORJ) + lijn("M322 171 H700 M292 192 H730", W, 3))
    # spullen
    d.append(g(388, 178, .8, p("M-18 -4 L-13 -46 H13 L18 -4 Z", W) + r(-21, -6, 42, 6, HT) + p("M-28 -42 L-15 -76 H15 L28 -42 Z", M)))  # lamp
    d.append(g(18, 0, 1, e(434, 160, 25, 20, "#7a9fc0") + p("M411 152 Q398 146 394 134 L402 132 Q408 142 418 146 Z", "#7a9fc0") + lijn("M456 150 q18 0 14 14 q-5 9 -16 8", I, 7) + lijn("M456 150 q18 0 14 14 q-5 9 -16 8", "#7a9fc0", 3.4) + p("M418 143 Q434 130 450 143 Z", "#7a9fc0") + c(434, 134, 4, OK) + bloem(434, 162, 9, W)))
    bb = "#b07b45"
    d.append(c(500, 178, 8, bb) + c(532, 178, 8, bb) + e(516, 168, 18, 19, bb) + e(516, 170, 10, 11, ZA, 'stroke-width="1.4"') + c(503, 131, 7, bb) + c(529, 131, 7, bb) + c(516, 141, 16, bb) + e(516, 147, 7, 5, ZA, 'stroke-width="1.2"') + c(516, 145, 2.4, I, NS) + c(510, 138, 1.8, I, NS) + c(522, 138, 1.8, I, NS))
    d.append(r(552, 168, 50, 10, M, 2) + r(556, 158, 46, 10, G, 2) + r(550, 148, 46, 10, W, 2))
    # klompen, reuzemaat
    def klomp(x, y): return g(x, y, 1.0, p("M-34 0 Q-42 -24 -26 -30 Q-10 -34 -4 -22 Q12 -26 28 -16 Q42 -14 46 -26 Q54 -4 38 0 Z", OK) + e(-18, -25, 13, 6, HT) + lijn("M6 -14 Q18 -18 30 -8", M, 3))
    d.append(klomp(648, 182) + klomp(674, 194))
    # verkoper met kroon
    d.append(pop(306, 194, 128, ORJ, ((-11, -69), (-26, -84), (-36, -100)), ((11, -69), (22, -56), (34, -52)), hd="kroon", hf=OK))
    d.append(lijn("M260 74 V36", I, 3) + vlag(222, 34, 38, 25, "nl"))
    # verbaasde Fransman met brood
    d.append(pop(778, 196, 136, BL, ((-11, -69), (-22, -58), (-22, -44)), ((11, -69), (24, -76), (10, -92)), hd="baret", hf=M))
    d.append(lijn("M742 88 L764 146", I, 13) + lijn("M742 88 L764 146", GO, 9) + lijn("M742 100 l8 -4 M748 114 l8 -4 M753 128 l8 -4", GOD, 2.4))
    d.append(pop(850, 196, 104, ORJ, ((-11, -69), (-24, -80), (-30, -96)), ((11, -69), (24, -80), (30, -96)), rok=True, hd="kroon", hf=OK))
    return d


# ------------------------------------------------------------------ 10
def muguet(x, y, q, klokjes=6):
    s = p("M-4 0 Q-46 -40 -34 -96 Q-6 -66 0 0 Z", G) + p("M4 0 Q42 -36 40 -88 Q8 -62 0 0 Z", GL) + lijn("M-6 -10 Q-28 -46 -31 -80 M6 -8 Q28 -40 36 -74", "#1f4a28", 1.8)
    st = "M0 -2 Q-6 -70 14 -104 Q24 -118 42 -112"
    s += lijn(st, I, 5.4) + lijn(st, GL, 2.6)
    pos = ((-4, -50, -1), (0, -66, 1), (3, -82, -1), (13, -100, 1), (26, -112, -1), (42, -112, 1))[:klokjes]
    for a, b, k in pos:
        bx, by = a + k * 13, b + 5
        if b < -105: bx, by = a + 3, b + 8
        s += lijn(f"M{a} {b} Q{(a+bx)/2} {b-3} {bx} {by-3}", G, 2) + p(f"M{bx-8} {by+13} Q{bx-8} {by-3} {bx} {by-3} Q{bx+8} {by-3} {bx+8} {by+13} L{bx+4} {by+9} L{bx} {by+14} L{bx-4} {by+9} Z", W, 'stroke-width="1.7"')
    return g(x, y, q, s)


def meiklokjes():
    d = [lucht(LENTE), e(120, 30, 56, 10, W, NS), e(160, 22, 36, 10, W, NS)]
    d.append(gevel(-10, 158, 112, 88, "#f0d2a4", M, G, 2) + gevel(106, 158, 120, 70, W, GR, M, 2) + gevel(820, 158, 100, 98, ZA, GR, M, 2, rij=2))
    d.append(boom(262, 164, .9, "#a9c98f") + grond(156, B) + lijn("M-6 182 H910", ST, 2))
    # kraam
    d.append(r(330, 20, 9, 172, HT) + r(702, 20, 9, 172, HT) + r(339, 40, 363, 86, "#f4e6c0", 0, NS))
    d.append(pop(520, 190, 150, M, ((-11, -69), (-24, -60), (-30, -44)), ((11, -69), (24, -60), (30, -44)), hd="stro", hf=OK) + "")
    d.append(r(322, 122, 398, 12, HT, 2) + p("M328 134 H714 V196 H328 Z", G) + "".join(r(328 + i * 48.25, 134, 24, 62, W, 0, NS) for i in range(8)) + r(328, 134, 386, 62, "none"))
    # emmers met muguet
    for x, q, k in ((382, .74, 0), (450, .82, 1), (592, .82, 0), (660, .74, 1)):
        d.append(muguet(x - 2, 100, q * 1.05))
        d.append(p(f"M{x-28} 92 H{x+28} L{x+22} 124 H{x-22} Z", (M, "#8fa3ad")[k]) + lijn(f"M{x-26} 101 H{x+26}", W, 2.4))
    d.append("".join(p(f"M{318+i*37} 6 h37 v22 q-18.5 18 -37 0 Z", G if i % 2 else W, 'stroke-width="1.6"') for i in range(11)) + r(312, -2, 419, 9, "#1f4a28"))
    # klant verdwijnt achter zijn eigen reuzenboeket
    d.append(lid(((770, 150), (768, 192)), I, 11) + lid(((794, 150), (796, 192)), I, 11) + p("M758 100 H806 L802 156 H762 Z", "#7a8fb0") + c(782, 78, 17, "#7a8fb0"))
    d.append(muguet(762, 128, 1.02) + muguet(806, 128, .98) + muguet(780, 130, 1.12) + p("M744 104 Q782 92 824 104 L794 160 H772 Z", W) + lijn("M766 104 L780 158 M800 104 L788 158", ST, 2) + r(767, 138, 32, 8, M, 3))
    d.append(lid(((758, 112), (748, 134), (772, 142)), "#7a8fb0", 10) + lid(((806, 112), (818, 134), (794, 142)), "#7a8fb0", 10))
    # hommel
    d.append(g(278, 40, 1.0, e(-2, -13, 8, 11, W, 'transform="rotate(-20)"') + e(9, -12, 7, 10, W, 'transform="rotate(20)"') + e(4, 0, 17, 11, OK) + lijn("M0 -10 V10 M9 -10 V10", I, 5) + c(-12, -1, 7, I)) + lijn("M308 44 q10 10 20 0 t16 6", GR, 2, 'stroke-dasharray="4 5"'))
    return d


# ------------------------------------------------------------------ 11
def bevrijding():
    d = [lucht("#dfe3e6"), p("M-6 206 V104 Q440 60 910 90 V206 Z", "#ece2d4", NS), e(150, 40, 110, 13, "#edf0f1", NS), e(320, 24, 70, 8, "#edf0f1", NS), e(800, 34, 90, 11, "#edf0f1", NS)]
    d.append(p("M-6 128 Q150 98 330 122 T680 116 T910 120 V206 H-6 Z", "#b9c9b2"))
    d.append(boom(60, 152, .86, "#86a483") + boom(140, 146, .6, "#86a483") + boom(868, 154, .9, "#86a483"))
    d.append(p("M-6 150 Q200 140 440 148 T910 146 V206 H-6 Z", "#c5d3b8"))
    # masten
    def mast(x): return r(x - 3, 8, 6, 158, W) + c(x, 6, 5, OK) + e(x, 167, 16, 4, GR)
    d.append(mast(338) + vlag(341, 14, 96, 60, "fr") + mast(742) + vlag(643, 14, 96, 60, "nl"))
    # monument
    d.append(r(440, 176, 206, 18, ST) + r(462, 158, 162, 18, "#d9cfc4") + r(490, 134, 106, 24, ST))
    d.append(p("M508 134 L516 26 L543 4 L570 26 L578 134 Z", "#d9cfc4") + p("M543 4 L570 26 L578 134 H543 Z", ST, NS) + p("M508 134 L516 26 L543 4 L570 26 L578 134 Z", "none") + lijn("M516 26 H570", I, 1.6))
    # krans
    X, Y = 543, 116
    d.append(c(X, Y, 32, "none", f'stroke="{I}" stroke-width="22"') + c(X, Y, 32, "none", f'stroke="{G}" stroke-width="18"'))
    for i in range(18):
        t = math.radians(i * 20)
        x, y = X + 32 * math.cos(t), Y + 32 * math.sin(t)
        if i % 3 == 0: d.append(c(x, y, 8, DR if i % 2 else W, 'stroke-width="1.5"') + c(x, y, 2.6, I if i % 2 else OK, NS))
        else: d.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="8" ry="3.6" fill="{GL}" stroke-width="1.2" transform="rotate({i*20+60} {x:.1f} {y:.1f})"/>')
    d.append(p("M536 150 L522 178 L533 175 L540 184 L546 152 Z", ROOD) + p("M546 150 L542 184 L551 176 L562 180 L552 150 Z", BL) + p("M541 150 h7 l1 32 l-5 -5 l-5 5 Z", W, 'stroke-width="1.4"'))
    # vuurschaal
    d.append(c(704, 118, 44, OK, NS + ' opacity=".22"') + c(704, 120, 28, OK, NS + ' opacity=".35"'))
    d.append(p("M690 194 L697 158 H711 L718 194 Z", GR) + p("M704 82 Q728 110 722 130 Q718 144 704 144 Q690 144 686 130 Q682 118 692 106 Q694 114 699 114 Q696 98 704 82 Z", ORJ) + p("M705 112 Q716 126 712 134 Q710 141 704 141 Q697 141 696 134 Q696 126 705 112 Z", WARM, NS) + p("M672 142 H736 Q732 162 704 162 Q676 162 672 142 Z", GR))
    # klaprozen en korenbloemen
    for x, y, f in ((262, 172, DR), (288, 180, NB), (312, 172, DR), (372, 178, DR), (396, 170, NB), (420, 180, DR), (770, 174, DR), (796, 182, NB), (822, 174, DR), (850, 182, DR), (880, 174, NB), (226, 180, NB)):
        d.append(lijn(f"M{x} {y} V{y+20}", G, 3) + (e(x, y, 9.5, 7.5, f, 'stroke-width="1.6"') + c(x, y, 2.8, I, NS) if f == DR else "".join(lijn(f"M{x} {y} l{n(9*math.cos(a))} {n(7*math.sin(a))}", f, 4) for a in (0, 1.05, 2.1, 3.14, 4.2, 5.24)) + c(x, y, 2.6, W, NS)))
    return d


# ------------------------------------------------------------------ 12
def moederdag():
    d = [lucht("#f0dfd6"), "".join(c(x + (y % 40) * 1.2, y, 3.4, "#e3c5bb", NS) for x in range(10, 904, 48) for y in (16, 46, 76, 106))]
    # raam links
    d.append(r(50, 16, 112, 92, W) + r(58, 24, 96, 76, LENTE) + c(128, 46, 13, OK) + p("M58 100 V84 Q100 68 154 82 V100 Z", GRAS, 'stroke-width="1.6"') + lijn("M106 24 V100", W, 5) + r(42, 106, 128, 7, W))
    # bed
    d.append(p("M286 170 V52 Q290 24 330 22 Q590 -10 852 22 Q892 24 896 52 V170 Z", HT) + p("M304 170 V60 Q308 42 336 40 Q590 10 846 40 Q874 42 878 60 V170 Z", ST))
    d.append(p("M326 128 Q316 72 344 70 Q420 60 498 70 Q518 76 510 128 Z", W) + p("M664 128 Q656 76 676 70 Q760 60 838 70 Q864 74 856 128 Z", W) + lijn("M344 86 Q348 104 344 118 M838 86 Q834 104 838 118", ST, 2.4))
    # moeder in bed
    d.append(p("M352 60 Q344 22 392 22 Q440 22 434 60 Q440 88 424 92 H360 Q344 88 352 60 Z", "#8a5a3a") + p("M338 150 Q336 98 370 92 H416 Q450 98 448 150 Z", "#7a9fc0") + c(393, 58, 25, "#e9c7a4") + p("M367 56 Q366 32 393 32 Q420 32 419 56 Q410 42 393 42 Q376 42 367 56 Z", "#8a5a3a") + p("M382 86 h22 v10 q-11 8 -22 0 Z", "#e9c7a4", NS))
    # deken
    d.append(p("M250 206 Q252 136 290 130 Q590 112 900 130 L910 134 V206 Z", M) + p("M252 160 Q256 132 290 128 Q590 110 910 130 V146 Q590 128 290 146 Q266 150 252 168 Z", W))
    d.append("".join(p(f"M{x} {y} l9 9 l-9 9 l-9 -9 Z", MD, NS) for x, y in ((290, 172), (330, 156), (850, 158), (884, 176), (330, 188), (850, 188))))
    # dienblad
    d.append(p("M452 148 H778 L804 184 H426 Z", OK) + p("M426 184 H804 V194 H426 Z", GOD) + p("M464 153 H766 L784 178 H446 Z", "#f1d88f", 'stroke-width="1.4"'))
    d.append(lid(((438, 106), (454, 132), (446, 162)), "#7a9fc0", 12) + c(445, 166, 8, "#e9c7a4"))
    # koffie, ei, geblakerde toast, croissant
    d.append(e(498, 168, 27, 6, W) + p("M478 136 H518 Q518 166 498 166 Q478 166 478 136 Z", W) + e(498, 136, 20, 5, "#5a3a22") + lijn("M517 142 q14 0 10 11 q-4 7 -14 5", I, 6) + lijn("M517 142 q14 0 10 11 q-4 7 -14 5", W, 2.8) + lijn("M491 126 q-6 -8 0 -15 M505 126 q-6 -8 0 -15", GR, 2.4))
    d.append(e(588, 172, 48, 7, W))
    d.append(g(596, 118, 1, p("M-20 14 V-14 Q-26 -28 -10 -30 H12 Q28 -28 20 -14 V14 Z", "#2b2320") + p("M-13 8 V-12 Q-15 -21 -6 -22 H8 Q17 -21 13 -12 V8 Z", "#4a3b34", NS) + lijn("M-8 -36 q-7 -8 0 -16 t0 -15 M8 -36 q-7 -8 0 -16 t0 -15", GR, 2.8), rot=9))
    d.append(p("M546 168 Q544 142 566 134 Q592 124 616 136 Q636 148 630 168 Q618 170 614 158 Q590 148 564 158 Q560 170 546 168 Z", GO) + lijn("M566 136 Q566 148 562 156 M584 130 Q586 142 582 151 M604 132 Q602 142 602 152 M620 140 Q616 150 614 157", GOD, 3))
    # bloemen in jampot
    for x, y, f in ((654, 74, W), (708, 70, OK), (670, 48, DR), (694, 46, W), (682, 68, ROZ)):
        d.append(lijn(f"M{x} {y} Q{x} 110 {682+(x-682)//4} 130", I, 5) + lijn(f"M{x} {y} Q{x} 110 {682+(x-682)//4} 130", G, 2.4))
        d.append(bloem(x, y, 17, f, 0, M if f == OK else OK))
    d.append(p("M664 118 H700 Q706 122 706 130 V168 Q706 174 700 174 H664 Q658 174 658 168 V130 Q658 122 664 118 Z", "#cfe0e6") + r(662, 112, 40, 7, W, 2) + lijn("M676 122 L680 150 M688 122 L684 150", G, 2.4))
    # scheve kindertaart: drie lagen die wegglijden
    d.append(e(780, 172, 66, 9, W) + g(780, 170, 1, r(-52, -30, 104, 30, "#e0b26a", 4) + p("M-52 -30 H52 V-20 q-8 12 -14 0 q-8 10 -14 0 q-9 14 -16 0 q-8 10 -15 0 q-9 13 -16 0 q-8 10 -14 0 q-7 9 -15 0 Z", ROZ), rot=-2))
    d.append(g(774, 138, 1, r(-40, -28, 80, 28, "#e0b26a", 4) + p("M-40 -28 H40 V-18 q-8 12 -14 0 q-8 10 -14 0 q-8 12 -13 0 q-8 10 -14 0 q-8 12 -13 0 q-6 8 -12 0 Z", W), rot=-8))
    d.append(g(764, 108, 1, r(-27, -25, 54, 25, "#e0b26a", 4) + p("M-27 -25 H27 V-16 q-7 11 -13 0 q-8 10 -14 0 q-7 11 -13 0 q-7 9 -14 0 Z", ROZ) + hart(0, -40, 13, DR) + lijn("M0 -28 v4", I, 3), rot=-15))
    d.append(c(822, 137, 5, DR) + c(738, 139, 5, DR) + c(744, 168, 5, DR) + c(842, 176, 5, DR))
    # kind gluurt over de rand
    return d


# ------------------------------------------------------------------ 13
def muziekfeest():
    d = [lucht("#46507a"), p("M-6 206 V90 Q440 30 910 70 V206 Z", "#c98a7a", NS), p("M-6 206 V130 Q440 84 910 112 V206 Z", "#eab98a", NS)]
    d.append(c(206, 36, 23, "#fbeec4") + c(199, 30, 4, "#ead9a0", NS) + c(213, 44, 5, "#ead9a0", NS))
    d.append(gevel(-10, 168, 130, 98, "#6b4a52", "#3b2a35", M, 3, WARM, 2) + gevel(124, 168, 130, 76, "#7a5558", "#3b2a35", G, 3, WARM) + gevel(258, 168, 100, 104, "#6b4a52", "#3b2a35", M, 2, WARM, 2) + gevel(760, 168, 154, 116, "#6b4a52", "#3b2a35", G, 3, WARM, 2))
    d.append(boom(716, 170, 1.0, "#3f6b48"))
    d.append(grond(166, "#a98f7c"))
    # zingende kat op het dak
    d.append(g(196, 78, .74, kat(I, True)) + lijn("M168 42 l-11 -6 M166 50 h-12", OK, 3))
    d.append(lampjes(-10, 8, 370, 6, 16, 11) + lampjes(370, 6, 914, 10, 17, 15))
    # podium
    d.append(r(330, 160, 388, 32, HT) + r(322, 152, 404, 11, "#c9a77c", 2) + slinger(330, 165, 718, 165, 2, 17, (M, OK, G, W), 9))
    # contrabas met speler
    d.append(pop(384, 153, 128, G, ((-11, -69), (-2, -80), (12, -88)), ((11, -69), (20, -54), (30, -46)), hd="stro", hf=OK, voor=False))
    d.append(g(416, 150, 1.02, r(-3.5, -128, 7, 66, HT) + c(0, -130, 6, HT) + p("M0 -84 Q22 -84 20 -64 Q12 -54 20 -46 Q32 -30 24 -10 Q12 0 0 0 Q-12 0 -24 -10 Q-32 -30 -20 -46 Q-12 -54 -20 -64 Q-22 -84 0 -84 Z", "#a8543a") + lijn("M-2 -122 V-22 M2 -122 V-22", W, 1.3) + r(-9, -24, 18, 5, I) + lijn("M-13 -50 q-4 8 0 16 M13 -50 q4 8 0 16", I, 2.4)))
    d.append(lid(((398, 65), (408, 46), (414, 42)), G, 8) + lid(((398, 65), (404, 92), (420, 94)), G, 8))
    # zangeres
    d.append(pop(496, 153, 122, M, ((-11, -69), (-26, -78), (-34, -96)), ((11, -69), (20, -70), (12, -80)), ((-5, -38), (-8, -2)), ((5, -38), (9, -2)), rok=True) + p("M481 40 Q480 28 496 28 Q514 28 511 44 Q520 60 512 74 Q504 66 508 48 Q498 34 481 40 Z", OK) + lijn("M520 153 V62", I, 3.4) + e(515, 56, 7, 6, GR) + lijn("M508 153 H532", I, 4))
    # gitarist
    d.append(pop(590, 153, 126, OK, ((-11, -69), (-22, -54), (-6, -48)), ((11, -69), (28, -62), (36, -68)), ((-5, -38), (-10, -2)), ((5, -38), (18, -20), (14, -2)), hd="baret", hf=M, voor=False))
    d.append(g(590, 92, 1, r(16, -5, 56, 7, HT, 1) + r(68, -8, 14, 12, HT, 2) + p("M-26 0 Q-28 -18 -10 -18 Q0 -10 10 -14 Q24 -14 24 0 Q24 14 10 13 Q0 9 -10 18 Q-28 18 -26 0 Z", DR) + c(-2, 0, 6.5, I) + lijn("M-18 0 H70", W, 1.6), rot=-14))
    d.append(lid(((576, 66), (564, 86), (584, 92)), OK, 8) + lid(((604, 66), (624, 74), (636, 78)), OK, 8))
    # trommelaar achter de trom
    d.append(pop(672, 150, 112, "#7a8fb0", ((-11, -69), (-24, -62), (-20, -78)), ((11, -69), (24, -62), (22, -82)), hd="stro", hf=W))
    d.append(lijn("M650 64 L636 84 M696 58 L706 80", I, 3.6) + r(636, 88, 26, 18, W, 2) + r(684, 88, 26, 18, W, 2) + lijn("M637 101 h24 M685 101 h24", M, 3.4) + c(673, 126, 27, M) + c(673, 126, 21, W) + bloem(673, 126, 10, OK, 0, M))
    # dansers voor het podium
    op1, op2 = ((-11, -69), (-26, -80), (-24, -100)), ((11, -69), (26, -82), (30, -102))
    d.append(pop(290, 196, 92, W, op1, op2, ((-5, -38), (-16, -20), (-8, -2)), ((5, -38), (9, -2)), rok=True))
    d.append(pop(776, 196, 98, W, op1, op2, ((-5, -38), (-8, -2)), ((5, -38), (18, -22), (12, -4)), br=GR) + pop(838, 196, 90, G, op1, op2, ((-5, -38), (-16, -20), (-8, -2)), ((5, -38), (9, -2)), rok=True, br=GR))
    return d


# ------------------------------------------------------------------ 14
def zonnehoed(x, y, q, f, band):
    return e(x, y, 40 * q, 9 * q, f) + p(f"M{n(x-20*q)} {n(y-2*q)} Q{n(x-20*q)} {n(y-27*q)} {n(x)} {n(y-27*q)} Q{n(x+20*q)} {n(y-27*q)} {n(x+20*q)} {n(y-2*q)} Q{n(x)} {n(y+4*q)} {n(x-20*q)} {n(y-2*q)} Z", f) + lijn(f"M{n(x-19*q)} {n(y-5*q)} Q{n(x)} {n(y+1*q)} {n(x+19*q)} {n(y-5*q)}", band, n(6 * q))


def tas(x, y, w, h, f, band):
    return lijn(f"M{n(x+w*.3)} {y-h} q0 {n(-h*.32)} {n(w*.2)} {n(-h*.32)} t{n(w*.2)} {n(h*.32)}", I, 2.6) + p(f"M{x} {y-h} H{x+w} L{x+w-3} {y} H{x+3} Z", f) + p(f"M{n(x+1)} {n(y-h*.62)} H{n(x+w-1)} L{n(x+w-2)} {n(y-h*.36)} H{n(x+2)} Z", band, 'stroke-width="1.4"')


def zomersoldes():
    d = [lucht(ZOMER), c(66, 40, 25, OK) + "".join(lijn(f"M{66+33*math.cos(a):.1f} {40+33*math.sin(a):.1f} L{66+42*math.cos(a):.1f} {40+42*math.sin(a):.1f}", OK, 5) for a in [i * math.pi / 5 for i in range(10)])]
    d.append(gevel(118, 164, 134, 104, ROZ, M, W, 2, rij=2) + p("M-6 164 V126 Q40 112 118 124 V164 Z", GRAS))
    d.append(r(256, -6, 654, 172, "#fbf1dd") + r(276, 54, 616, 112, "#5b9aa8"))
    d.append(r(292, 62, 268, 92, W) + r(576, 62, 60, 104, "#3f7986") + r(584, 70, 44, 54, LU) + c(629, 138, 3.4, OK) + r(652, 62, 226, 92, W))
    # etalage: hoeden op standaards, badpak, zonnebril
    d.append(r(286, 150, 280, 8, HT) + r(646, 150, 238, 8, HT))
    for x, y, f, b in ((338, 98, OK, M), (426, 88, W, G), (512, 98, "#e39a78", W)):
        d.append(r(x - 3, y, 6, 150 - y, GR) + e(x, 149, 16, 4, GR) + zonnehoed(x, y, .98, f, b))
    d.append(g(682, 76, 1, lijn("M-22 0 H22", I, 4) + lijn("M0 0 v-8", I, 3) + p("M-14 0 L-10 14 Q0 22 10 14 L14 0 L17 34 Q18 52 8 60 L0 66 L-8 60 Q-18 52 -17 34 Z", DR) + "".join(c(a, b, 2.6, W, NS) for a, b in ((-8, 26), (4, 24), (10, 38), (-4, 40), (-10, 50), (3, 52)))))
    d.append(p("M758 150 V72 H764 V150 Z", W) + p("M716 92 Q724 66 761 64 Q798 66 806 92 Q788 84 776 92 Q761 84 746 92 Q732 84 716 92 Z", M) + p("M746 92 Q748 70 761 64 Q774 70 776 92 Q761 84 746 92 Z", W))
    # prijskaartje zonder tekst
    d.append(lijn("M842 46 Q850 58 844 72", I, 2) + p("M844 64 L868 82 V134 H820 V82 Z", OK) + c(844, 80, 4.5, M) + lijn("M830 100 h28 M830 114 h28", M, 5))
    k = 22
    d.append("".join(p(f"M{264+i*30} 12 h30 V42 q-15 16 -30 0 Z", OK if i % 2 == 0 else W, 'stroke-width="1.6"') for i in range(k)) + r(260, 5, 654, 9, "#b87a2b"))
    d.append(grond(164, "#efe3cd") + lijn("M-6 186 H910", ST, 2))
    # oleander in pot
    d.append(p("M16 134 H64 L57 178 H23 Z", "#a8543a") + p("M4 126 Q-4 92 22 92 Q40 70 58 92 Q84 94 76 126 Q40 146 4 126 Z", GL) + "".join(bloem(x, y, 9, ROZ) for x, y in ((18, 110), (40, 98), (62, 112), (38, 122))))
    d.append(tas(776, 194, 50, 54, M, W) + tas(832, 194, 42, 42, G, OK))
    # koper met alle hoeden tegelijk op
    X = 604
    d.append(lid(((X - 9, 150), (X - 12, 192)), I, 11) + lid(((X + 9, 150), (X + 12, 192)), I, 11) + p(f"M{X-20} 100 H{X+20} L{X+30} 164 H{X-30} Z", M))
    d.append(lid(((X - 18, 106), (X - 36, 122), (X - 48, 132)), M, 10) + lid(((X + 18, 106), (X + 36, 122), (X + 48, 132)), M, 10) + c(X, 84, 18, M))
    d.append(tas(X - 74, 188, 44, 46, "#5b9aa8", W) + tas(X + 30, 188, 44, 46, OK, M))
    for i, (dx, f, b) in enumerate(((0, OK, G), (5, W, M), (-4, "#e39a78", W), (4, OK, M))):
        d.append(zonnehoed(X + dx, 76 - i * 17, 1.0 - i * .05, f, b))
    return d


# ------------------------------------------------------------------ 15
def zomervakantie():
    LAV, LVD = "#8f79b8", "#6e5a99"
    d = [lucht(ZOMER), c(120, 44, 25, OK) + "".join(lijn(f"M{120+33*math.cos(a):.1f} {44+33*math.sin(a):.1f} L{120+42*math.cos(a):.1f} {44+42*math.sin(a):.1f}", OK, 5) for a in [i * math.pi / 5 for i in range(10)])]
    # zee links
    d.append(r(-6, 92, 420, 70, "#6fb0c8") + lijn("M20 108 q10 -6 20 0 t20 0 M130 116 q10 -6 20 0 t20 0 M60 132 q10 -6 20 0 t20 0", W, 2.6))
    d.append(p("M196 104 H244 L236 114 H204 Z", M) + p("M219 100 V60 L198 100 Z", W) + p("M223 100 V68 L240 100 Z", OK))
    d.append(p("M-6 152 Q80 134 190 148 L300 152 V170 H-6 Z", "#f0dba8"))
    d.append(p("M28 150 L46 106", "none", 'stroke-width="4"') + p("M14 112 Q24 88 52 96 Q76 104 76 128 Q62 118 52 122 Q44 110 34 114 Q24 106 14 112 Z", DR) + p("M34 114 Q36 98 52 96 Q60 106 52 122 Q44 110 34 114 Z", W, 'stroke-width="1.4"'))
    # heuvels met lavendel
    d.append(p("M250 158 Q330 82 480 74 T760 64 T910 58 V206 H250 Z", GRAS) + p("M286 160 Q400 104 560 100 T910 92 V206 H286 Z", LAV))
    for i in range(12):
        x = 330 + i * 56
        d.append(lijn(f"M{x+ (620-x)*-.0 + 60:.0f} {116 - i*1.2:.0f} Q{x+20} 134 {x-30} 158", LVD, 9, 'stroke-dasharray="1 9"') + lijn(f"M{x+86:.0f} {114 - i*1.2:.0f} Q{x+48} 134 {x-2} 158", G, 2.6))
    d.append(huis(806, 108, 74, 34, "#c7694a", "#f4e3c4", "#5b9aa8", 18, 2, False) + p("M780 110 Q772 70 784 40 Q796 70 788 110 Z", G) + p("M890 108 Q882 74 894 48 Q904 74 898 108 Z", G))
    d.append(grond(158, GR) + lijn("M-6 158 H910", W, 0) + "".join(r(x, 190, 44, 5, W, 0, NS) for x in range(14, 904, 90)))
    # auto
    S = 1.3
    X, Y = 420, 186
    A = lambda a, b: (X + a * S, Y + b * S)
    yd = Y - 92 * S
    # bagage: imperiaal, koffers, luchtbed, surfplank, krokodil
    bag = r(66, -98, 100, 5, GR, 1) + lijn("M78 -93 v2 M154 -93 v2", I, 4)
    bag += r(72, -117, 36, 19, M, 3) + lijn("M84 -117 v-4 h12 v4 M80 -117 v19 M100 -117 v19", I, 1.6) + r(112, -113, 40, 15, G, 3) + lijn("M122 -113 v15 M142 -113 v15", I, 1.6)
    KR = "#5fa35f"
    bag += p("M44 -120 Q44 -128 60 -127 L84 -129 Q88 -138 96 -130 Q130 -134 160 -126 Q184 -122 200 -134 Q196 -112 164 -113 H60 Q44 -112 44 -120 Z", KR) + p("M104 -131 l5 -8 l6 8 l5 -8 l6 8 l5 -8 l6 9 l5 -7 l6 8 l5 -6 l6 7 Z", OK, 'stroke-width="1.2"') + c(90, -130, 2.4, I, NS) + lijn("M46 -119 l5 3 l5 -4 l5 4 l5 -4 l5 4 l5 -4 l5 4", W, 2)
    d.append(g(X, Y, S * .93, bag))
    f = M
    au = p("M2 -18 V-38 Q3 -50 20 -53 L50 -57 L76 -87 Q81 -92 90 -92 H142 Q151 -92 157 -86 L180 -56 Q197 -53 198 -38 V-18 Q198 -13 192 -13 H8 Q2 -13 2 -18 Z", f)
    au += p("M60 -57 L82 -83 H112 V-57 Z", LU) + p("M118 -57 V-83 H142 Q148 -83 151 -79 L168 -57 Z", LU)
    au += p("M86 -57 q0 -12 8 -14 q-6 -4 -3 -10 q6 -5 12 0 q4 6 -2 10 q8 3 8 14 Z", G, 'stroke-width="1.5"')
    au += lijn("M115 -57 V-16 M122 -46 h10 M66 -46 h10", I, 1.8) + e(9, -42, 5, 6, OK) + r(190, -46, 8, 11, ROOD, 2) + r(-3, -25, 16, 9, GR, 3) + r(187, -25, 16, 9, GR, 3)
    for x in (46, 154): au += c(x, -17, 18, I) + c(x, -17, 9, ST) + c(x, -17, 2.5, I)
    d.append(g(X, Y, S * .93, au))
    # hond met wapperende oren uit het raam
    dg = "#d8b98c"
    d.append(g(X + 148, Y - 74, 1.0, p("M-14 4 V-12 Q-16 -30 2 -32 Q20 -32 20 -14 V4 Z", dg) + p("M-10 -14 L-26 -12 Q-30 -6 -22 -3 L-6 -2 Z", dg) + c(-26, -11, 3.6, I) + c(-4, -20, 2.4, I) + p("M8 -30 Q28 -46 42 -34 Q34 -20 12 -20 Z", "#a9783f") + p("M-20 -3 q-2 10 5 9 q5 -1 3 -9 Z", DR, 'stroke-width="1.4"')))
    # aanhangertje? achterklep met emmer en schep
    d.append(lijn("M668 128 H690", I, 5) + r(686, 118, 112, 50, OK, 4) + lijn("M690 134 H794", M, 5) + c(742, 170, 18, I) + c(742, 170, 9, ST) + c(742, 170, 2.5, I))
    # strandbal, parasol, luchtring in de aanhanger
    d.append(lijn("M708 118 L726 62", I, 5) + p("M694 78 Q706 44 738 50 Q768 62 768 88 Q750 78 738 82 Q730 72 716 78 Q706 70 694 78 Z", W) + p("M716 78 Q720 56 738 50 Q748 66 738 82 Q730 72 716 78 Z", DR))
    d.append(p("M752 118 V100 a22 22 0 0 1 44 0 V118 Z", W) + p("M764 118 Q762 90 774 78 Q786 90 784 118 Z", M, 'stroke-width="1.6"') + p("M690 118 L694 96 H718 L722 118 Z".replace("690", "692"), "#5b9aa8") + "")
    d.append(p("M286 0 q10 -10 18 0 q8 -10 18 0 q-10 -3 -18 6 q-8 -9 -18 -6 Z".replace("286 0", "286 34"), W) + p("M344 58 q8 -8 14 0 q6 -8 14 0 q-8 -2 -14 5 q-6 -7 -14 -5 Z", W))
    return d


# ------------------------------------------------------------------ 16
def vuurwerk(x, y, q, f, k=16, f2=None):
    a1, a2 = "", ""
    for i in range(k):
        t = 2 * math.pi * i / k
        for u, v in (((.22, .72) if i % 2 else (.3, 1.0)),):
            a1 += f"M{x+q*u*math.cos(t):.0f} {y+q*u*math.sin(t):.0f} L{x+q*v*math.cos(t):.0f} {y+q*v*math.sin(t):.0f} "
        v = .84 if i % 2 else 1.14
        a2 += f"M{x+q*v*math.cos(t):.0f} {y+q*v*math.sin(t):.0f}h.1"
    return c(x, y, q * 1.1, f, NS + ' opacity=".13"') + lijn(a1.strip(), f, 3.4) + lijn(a2, f2 or f, n(q * .11 + 2)) + c(x, y, q * .1, W, NS)


def quatorze():
    d = [lucht("#24304c")]
    d.append(vuurwerk(388, 48, 50, OK, 16, W) + vuurwerk(604, 40, 58, DR, 18, ROZ) + vuurwerk(780, 46, 46, W, 16, "#6fa8e0") + vuurwerk(150, 48, 36, "#6fa8e0", 14, W) + vuurwerk(498, 26, 26, "#6fa8e0", 12, W) + vuurwerk(694, 20, 22, OK, 12))
    # huizen
    d.append(gevel(-10, 164, 116, 50, "#4b3f4a", "#2e2733", M, 3, WARM) + gevel(110, 164, 120, 40, "#5a4a50", "#2e2733", G, 3, WARM) + gevel(690, 164, 224, 48, "#5a4a50", "#2e2733", M, 5, WARM))
    d.append(r(268, 116, 250, 50, "#cbbba9") + p("M258 116 L272 98 H514 L528 116 Z", "#2e2733") + r(360, 84, 64, 82, "#d9cbb9") + p("M352 84 L392 64 L432 84 Z", "#2e2733") + c(392, 101, 9, WARM) + p("M380 166 V134 Q392 122 404 134 V166 Z", M) + "".join(r(x, 126, 16, 24, WARM) for x in (284, 312, 336, 434, 462, 490)))
    d.append(lijn("M392 64 V44", I, 3) + vlag(392, 44, 26, 16, "fr"))
    d.append(r(530, 116, 156, 50, "#4b3f4a") + p("M524 116 L536 100 H680 L692 116 Z", "#2e2733") + "".join(r(x, 128, 14, 20, WARM) for x in (546, 576, 606, 636, 662)))
    d.append(grond(162, "#8d7867") + lijn("M-6 184 H910", "#75614f", 2))
    d.append(vlaglijn(-10, 92, 268, 98, 9, 9, ("fr",), 22, 15) + vlaglijn(518, 100, 914, 88, 9, 12, ("fr",), 22, 15))
    # dansende paren
    def paar(x, y, h, f1, f2, sp=1, hd="baret", hf=M):
        q = h / 100
        s = pop(x - sp * 17 * q, y, h, f1, ((-11, -69), (-20, -60), (-4, -52)), ((11, -69), (24, -56), (32, -54)), ((-5, -38), (-14, -20), (-20, -3)), ((5, -38), (6, -2)), sp=sp, hd=hd, hf=hf, br="#38302c")
        s += pop(x + sp * 17 * q, y, h * .94, f2, ((-11, -69), (-22, -72), (-30, -72)), ((11, -69), (26, -82), (32, -98)), ((-5, -38), (-6, -2)), ((5, -38), (18, -20), (26, -8)), rok=True, sp=sp, br="#38302c")
        return s
    d.append(paar(330, 195, 98, G, W) + paar(456, 197, 108, "#5f86b8", DR, -1) + paar(590, 195, 98, GR, OK, hf=OK, hd="stro"))
    # accordeonist op een krukje
    x = 772
    d.append(r(x - 30, 156, 60, 38, HT, 3) + lijn(f"M{x-30} 168 h60", I, 1.6) + lid(((x - 12, 150), (x - 34, 158), (x - 34, 194)), "#38302c", 12) + lid(((x + 12, 150), (x + 34, 158), (x + 34, 194)), "#38302c", 12))
    d.append(p(f"M{x-24} 156 L{x-22} 88 Q{x} 76 {x+22} 88 L{x+24} 156 Z", W) + "".join(lijn(f"M{x-23} {y} H{x+23}", BL, 3.4) for y in (98, 146)) + c(x, 64, 19, "#e9c7a4") + hoed("baret", x, 64, 1.75, M))
    d.append(p(f"M{x-54} 100 L{x-32} 94 L{x-30} 146 L{x-56} 140 Z", M) + p(f"M{x+54} 100 L{x+32} 94 L{x+30} 146 L{x+56} 140 Z", M))
    d.append(p(f"M{x-32} 94 Q{x} 84 {x+32} 94 L{x+30} 146 Q{x} 156 {x-30} 146 Z", OK) + "".join(lijn(f"M{x+k} {n(90+abs(k)*.12)} V{n(150-abs(k)*.12)}", M if i % 2 else I, 2.6) for i, k in enumerate(range(-24, 25, 8))))
    d.append("".join(c(x + 43, y, 3, W, 'stroke-width="1"') + c(x - 43, y, 3, W, 'stroke-width="1"') for y in (108, 119, 130)))
    d.append(lid(((x - 22, 92), (x - 58, 96), (x - 62, 122)), W, 10) + lid(((x + 22, 92), (x + 58, 96), (x + 62, 122)), W, 10) + c(x - 60, 124, 7, "#e9c7a4") + c(x + 60, 124, 7, "#e9c7a4"))
    # poedel danst mee op twee poten
    pd = W
    d.append(g(868, 195, .92, lijn("M-6 -20 L-10 0 M8 -20 L12 0", I, 9) + lijn("M-6 -20 L-10 0 M8 -20 L12 0", pd, 5) + c(-10, -4, 6, pd) + c(12, -4, 6, pd) + lijn("M12 -28 L26 -36", I, 7) + lijn("M12 -28 L26 -36", pd, 3.4) + c(28, -38, 7, pd) + e(1, -36, 13, 20, pd) + lijn("M-8 -46 L-24 -54 M8 -46 L22 -58", I, 9) + lijn("M-8 -46 L-24 -54 M8 -46 L22 -58", pd, 5) + p("M-12 -66 L-28 -62 Q-30 -56 -22 -55 L-6 -56 Z", pd) + c(0, -66, 12, pd) + c(2, -79, 9, pd) + c(10, -62, 8, pd) + c(-28, -61, 3, I) + c(-6, -68, 2, I)))
    return d


BANNERS = {"crepes": crepes, "carnaval": carnaval, "valentijn": valentijn, "skivakantie": skivakantie, "omadag": omadag, "aprilvis": aprilvis,
           "pasen": pasen, "zomertijd": zomertijd, "koningsdag": koningsdag, "meiklokjes": meiklokjes, "bevrijding": bevrijding, "moederdag": moederdag,
           "muziekfeest": muziekfeest, "zomersoldes": zomersoldes, "zomervakantie": zomervakantie, "quatorze-juillet": quatorze}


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

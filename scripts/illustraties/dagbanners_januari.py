# Proef: twaalf dagbanners (viewBox 0 0 904 200, PNG 1808 x 400) in de stijl van de beeldbank van Communities Abroad.
# Geen tekst, letters, cijfers, logo's of religieuze symbolen. Draaien: python3 teken_dagen.py
# Schrijft <id>.svg, png/<id>.png en twee overzichtsbladen (904 en 390 px breed).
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
        d += r(114, -115, 38, 16, G, 3) + lijn("M126 -115 v-4 h12 v4", I, 1.6)
    else:
        d += r(84, -98, 6, 6, GR) + r(140, -98, 6, 6, GR) + p("M68 -98 Q70 -119 92 -119 H150 Q164 -119 166 -98 Z", bagage) + lijn("M69 -106 H165", I, 1.4)
    d += p("M2 -18 V-38 Q3 -50 20 -53 L50 -57 L76 -87 Q81 -92 90 -92 H142 Q151 -92 157 -86 L180 -56 Q197 -53 198 -38 V-18 Q198 -13 192 -13 H8 Q2 -13 2 -18 Z", kleur)
    d += p("M60 -57 L82 -83 H112 V-57 Z", LU) + p("M118 -57 V-83 H142 Q148 -83 151 -79 L168 -57 Z", LU)
    d += lijn("M115 -57 V-16 M122 -46 h10 M66 -46 h10", I, 1.8)
    d += e(9, -42, 5, 6, OK) + r(190, -46, 8, 11, ROOD, 2) + r(-3, -25, 16, 9, GR, 3) + r(187, -25, 16, 9, GR, 3)
    for x in (46, 154):
        d += c(x, -17, 18, I) + c(x, -17, 9, ST) + c(x, -17, 2.5, I)
    return d


def weg():
    d = [lucht(LU)]
    d.append(p("M-6 108 L60 74 L130 98 L236 40 L330 92 L440 30 L560 88 L690 36 L800 84 L910 44 V206 H-6 Z", HT))
    for a, b in (((236, 40), (24, 14)), ((440, 30), (26, 14)), ((690, 36), (28, 12))):
        x, y = a
        d.append(p(f"M{x} {y} L{x+34} {y+17} L{x+14} {y+15} L{x} {y+26} L{x-14} {y+16} L{x-30} {y+17} Z", SN))
    d.append(p("M-6 128 Q160 92 330 122 T680 116 T910 118 V206 H-6 Z", SN))
    for x, y, h in ((36, 128, 44), (66, 126, 58), (180, 116, 34), (518, 128, 70), (764, 126, 72)):
        d.append(den(x, y, h))
    d.append(grond(150, GR))
    d.append(p("M-6 143 Q100 138 220 144 T460 143 T700 144 T910 142 V152 H-6 Z", SN))
    d.append("".join(r(x, 188, 44, 5, W, 0, NS) for x in range(14, 904, 90)))
    d.append(g(276, 182, 1.08, auto(M, "koffer")) + g(520, 182, 1.08, auto(OK, G)) + g(762, 182, 1.08, auto(G, M)))
    return d


# ------------------------------------------------------------------ 2
def kind(x, y, h, f, tas):
    q = h / 100
    return (r(x - 11 * q, y - 22 * q, 8 * q, 22 * q, I) + r(x + 3 * q, y - 22 * q, 8 * q, 22 * q, I)
            + r(x - 29 * q, y - 68 * q, 19 * q, 34 * q, tas, 4) + lijn(f"M{n(x-27*q)} {n(y-46*q)} h{n(15*q)}", I, 1.4)
            + p(f"M{n(x-12*q)} {n(y-68*q)} q{n(12*q)} {n(-10*q)} {n(24*q)} 0 l{n(4*q)} {n(50*q)} h{n(-32*q)} Z", f)
            + c(x, y - 84 * q, 15 * q, f))


def school():
    d = [lucht(LU), p("M-6 140 Q120 104 260 130 T560 126 T910 122 V206 H-6 Z", "#c9d6c4"), kaal(78, 160, 96)]
    d.append(grond(158, B))
    d.append(r(330, 72, 460, 88, W))
    d.append(p("M320 72 L346 36 H774 L800 72 Z", M))
    d.append(p("M508 160 V54 L560 14 L612 54 V160 Z", ZA) + p("M498 60 L560 10 L622 60 L614 68 L560 26 L506 68 Z", M))
    d.append(c(560, 60, 14, W) + lijn("M560 60 V51 M560 60 L566 64", I, 2.4))
    d.append(p("M538 160 V108 Q560 90 582 108 V160 Z", G) + lijn("M560 99 V160", I, 1.8))
    for x in (350, 404, 458, 630, 684, 738):
        d.append(r(x, 88, 34, 48, WA) + lijn(f"M{x+17} 88 v48 M{x} 104 h34 M{x} 120 h34", W, 2) + r(x, 88, 34, 48, "none") + r(x - 3, 136, 40, 5, HT))
    # vlag boven de deur
    d.append(lijn("M588 100 L612 78", I, 2.4) + r(610, 74, 8, 18, BL, 0, NS) + r(618, 74, 8, 18, W, 0, NS) + r(626, 74, 8, 18, ROOD, 0, NS) + r(610, 74, 24, 18, "none"))
    # hek links en rechts van de poort
    def hek(a, b):
        s = "".join(r(x, 134, 4, 46, G, 0, 'stroke-width="1.2"') for x in range(a, b, 14))
        return r(a - 4, 142, b - a + 2, 5, G, 0, 'stroke-width="1.4"') + r(a - 4, 168, b - a + 2, 5, G, 0, 'stroke-width="1.4"') + s
    d.append(hek(-2, 300) + hek(828, 912))
    d.append(r(294, 122, 13, 60, ZA) + r(291, 116, 19, 7, M) + r(812, 122, 13, 60, ZA) + r(809, 116, 19, 7, M))
    d.append(c(676, 178, 11, M) + lijn("M666 174 Q676 180 686 173 M676 167 Q670 178 677 189", W, 2) + c(676, 178, 11, "none"))
    d.append(kind(372, 188, 84, M, OK) + kind(430, 188, 76, G, M) + kind(490, 188, 84, GR, G) + kind(786, 186, 74, OK, M))
    return d


# ------------------------------------------------------------------ 3
def galette():
    d = [lucht(LU), r(0, 0, 904, 96, B, 0, NS)]
    d.append(p("M-6 92 H910 V206 H-6 Z", M))
    for i in range(-3, 16):  # geruit kleed in perspectief
        x = i * 76
        d.append(lijn(f"M{452+(x-452)*.72:.0f} 93 L{x} 202", MD, 5))
    d.append(lijn("M-6 116 H910 M-6 150 H910 M-6 190 H910", MD, 4))
    cx, cy, a, b, t = 478, 88, 192, 66, 24
    d.append(e(cx, cy + 27, a + 30, b + 16, ZA) + e(cx, cy + 22, a + 30, b + 16, W))
    P = lambda th, q=1.0, dx=0, dy=0: (cx + dx + a * q * math.cos(math.radians(th)), cy + dy + b * q * math.sin(math.radians(th)))
    boog = lambda t1, t2, q=1.0, dx=0, dy=0: [P(t1 + (t2 - t1) * i / 48, q, dx, dy) for i in range(49)]
    t1, t2 = 18, 58
    # rand voorzijde, dan snijvlak, dan bovenkant
    for u, v in ((t2, 180), (0, t1)):
        d.append(p(pt(boog(u, v) + boog(v, u, 1, 0, t)) + " Z", GOD))
    d.append(p(pt([(cx, cy), P(t1), P(t1, 1, 0, t), (cx, cy + t)]) + " Z", "#f3e3ae"))
    d.append(lijn(pt([(cx, cy + t / 2), P(t1, 1, 0, t / 2)]), GOD, 3))
    d.append(p(pt([(cx, cy)] + boog(t2, 360 + t1)) + " Z", GO))
    d.append(lijn(pt(boog(t2 + 3, 357 + t1, .88)), GOD, 3))
    def ruit(dx=0, dy=0, binnen=lambda th: not (t1 - 2 <= th <= t2 + 2)):
        s = ""
        for hoek in (32, 148):
            ux, uy = math.cos(math.radians(hoek)), math.sin(math.radians(hoek))
            for k in range(-4, 5):
                off, run = k * .19, []
                for j in range(-60, 61):
                    x, y = ux * j / 60 - uy * off, uy * j / 60 + ux * off
                    ok = math.hypot(x, y) < .82 and binnen(math.degrees(math.atan2(y, x)) % 360)
                    if ok: run.append((cx + dx + a * x, cy + dy + b * y))
                    if run and (not ok):
                        if len(run) > 5: s += lijn(pt([run[0], run[-1]]), GOD, 3)
                        run = []
        return s
    d.append(ruit())
    # losse punt, naar voren geschoven
    dx, dy = 78, 24
    d.append(p(pt(boog(t1, t2, 1, dx, dy) + boog(t2, t1, 1, dx, dy + t)) + " Z", GOD))
    d.append(p(pt([(cx + dx, cy + dy), P(t2, 1, dx, dy), P(t2, 1, dx, dy + t), (cx + dx, cy + dy + t)]) + " Z", "#f3e3ae"))
    d.append(lijn(pt([(cx + dx, cy + dy + t / 2), P(t2, 1, dx, dy + t / 2)]), GOD, 3))
    d.append(p(pt([(cx + dx, cy + dy)] + boog(t1, t2, 1, dx, dy)) + " Z", GO))
    d.append(lijn(pt(boog(t1 + 3, t2 - 3, .88, dx, dy)), GOD, 3) + ruit(dx, dy, lambda th: t1 + 3 < th < t2 - 3))
    # kroontje van goudpapier, rechts
    d.append(e(806, 128, 66, 13, "#c9a24a"))
    d.append(p("M740 128 L732 52 L760 84 L780 40 L806 80 L832 40 L852 84 L880 52 L872 128 Q806 154 740 128 Z", OK))
    d.append(lijn("M740 114 Q806 140 873 114", M, 5) + "".join(c(x, y, 5, M) for x, y in ((732, 50), (780, 37), (832, 37), (880, 50))))
    d.append("".join(p(f"M{x} {y-9} l7 9 l-7 9 l-7 -9 Z", W) for x, y in ((774, 104), (806, 109), (838, 104))))
    # boontje van porselein en mes
    d.append(p("M724 176 q-4 -20 14 -21 q9 0 13 7 q4 5 12 3 q12 0 11 13 q-3 14 -25 13 q-21 0 -25 -15 Z", W) + lijn("M734 166 q3 -5 8 -5", BL, 2.6) + c(761, 176, 2.6, BL, NS))
    d.append(p("M70 150 L186 157 V174 L92 170 Q74 166 70 150 Z", L) + lijn("M84 164 L184 169", GR, 1.4))
    d.append(p("M186 154 L250 159 Q258 168 250 177 L186 175 Z", HT) + c(204, 166, 2.4, I) + c(232, 168, 2.4, I))
    return d


# ------------------------------------------------------------------ 4
def jurk(x, y, f):  # op een paspop
    return (r(x - 2, y + 66, 4, 30, GR) + e(x, y + 97, 15, 4, GR) + c(x, y - 6, 5, HT) + r(x - 3.5, y - 3, 7, 8, HT)
            + p(f"M{x-14} {y+3} L{x-5} {y+5} Q{x} {y+11} {x+5} {y+5} L{x+14} {y+3} L{x+10} {y+30} L{x+25} {y+74} H{x-25} L{x-10} {y+30} Z", f) + lijn(f"M{x-10} {y+30} H{x+10}", I, 3))


def jas(x, y, f):
    return (r(x - 2, y + 66, 4, 30, GR) + e(x, y + 97, 15, 4, GR) + c(x, y - 6, 5, HT) + p(f"M{x-15} {y+4} L{x-30} {y+46} L{x-21} {y+50} L{x-13} {y+30} Z M{x+15} {y+4} L{x+30} {y+46} L{x+21} {y+50} L{x+13} {y+30} Z", f)
            + p(f"M{x-15} {y+3} H{x+15} L{x+19} {y+70} H{x-19} Z", f) + p(f"M{x-7} {y+3} L{x} {y+22} L{x+7} {y+3} Z", W)
            + lijn(f"M{x} {y+22} V{y+70}", I, 1.6) + c(x + 5, y + 34, 2, OK, NS) + c(x + 5, y + 48, 2, OK, NS))


def tas(x, y, w, h, f, band):
    return lijn(f"M{n(x+w*.3)} {y-h} q0 {n(-h*.32)} {n(w*.2)} {n(-h*.32)} t{n(w*.2)} {n(h*.32)}", I, 2.6) + p(f"M{x} {y-h} H{x+w} L{x+w-3} {y} H{x+3} Z", f) + p(f"M{n(x+1)} {n(y-h*.62)} H{n(x+w-1)} L{n(x+w-2)} {n(y-h*.36)} H{n(x+2)} Z", band, 'stroke-width="1.4"')


def soldes():
    d = [lucht(LU)]
    d.append(r(-6, 26, 262, 140, ZA) + p("M-6 26 V-6 H262 L262 26 Z", GR))
    for x in (30, 116, 202):
        d.append(r(x - 12, 52, 12, 50, HT) + r(x + 26, 52, 12, 50, HT) + r(x, 52, 26, 50, LU) + lijn(f"M{x+13} 52 v50", I, 1.6))
    d.append(r(256, -6, 654, 172, W))
    d.append(r(276, 58, 616, 108, G))
    d.append(r(292, 66, 236, 90, "#fbf1d2") + r(544, 66, 62, 100, GL) + r(552, 74, 46, 54, LU) + c(599, 140, 3.4, OK) + r(622, 66, 256, 90, "#fbf1d2"))
    d.append("".join(g(x, 76, .8, f(0, 0, k)) for x, f, k in ((334, jurk, M), (396, jas, GR), (458, jurk, OK), (690, jas, M), (756, jurk, G))))
    d.append(r(286, 154, 248, 8, HT) + r(616, 154, 268, 8, HT))
    # luifel
    k, w = 22, 29
    d.append("".join(p(f"M{270+i*w} 12 H{270+(i+1)*w} V44 q{-w/2} 16 {-w} 0 Z", M if i % 2 == 0 else W, 'stroke-width="1.6"') for i in range(k)))
    d.append(r(264, 5, 650, 9, MD))
    # label zonder tekst, aan een touwtje in de etalage
    d.append(lijn("M826 50 Q836 60 828 74", I, 2) + p("M828 66 L852 84 V134 H804 V84 Z", W) + c(828, 82, 4.5, M) + lijn("M814 104 h28 M814 116 h28", M, 5))
    d.append(grond(166, B) + lijn("M-6 188 H910", ST, 2))
    d.append(tas(496, 193, 46, 48, M, OK) + tas(548, 193, 54, 62, W, M) + tas(608, 193, 40, 42, OK, G))
    d.append(fig(250, 192, 112, G) + tas(270, 184, 26, 32, M, W) + tas(208, 184, 26, 32, OK, M))
    return d


# ------------------------------------------------------------------ 5
def cafejeudi():
    d = [lucht(ZA), r(0, 0, 904, 150, "#eadfd0", 0, NS)]
    d.append(r(-6, 104, 916, 50, HT) + "".join(lijn(f"M{x} 106 V152", GR, 1.4) for x in range(30, 904, 52)))
    # raam met avond
    d.append(r(796, 14, 138, 104, W) + r(804, 22, 122, 88, NA) + p("M836 34 a14 14 0 1 0 12 22 a12 12 0 0 1 -12 -22 Z", OK, 'stroke-width="1.4"'))
    d.append("".join(c(x, y, 1.8, W, NS) for x, y in ((818, 34), (816, 58), (872, 36), (888, 66), (862, 66))))
    d.append(p("M804 110 V92 L820 80 L838 92 V86 L862 72 L886 86 V96 H906 V110 Z", I) + r(816, 95, 8, 9, OK, 0, NS) + r(868, 91, 8, 9, OK, 0, NS))
    d.append(lijn("M856 22 V110", W, 5) + r(788, 116, 154, 7, W))
    # tafel
    d.append(p("M-6 152 H910 V206 H-6 Z", M) + lijn("M-6 164 H910", MD, 3))
    # laptop
    d.append(r(376, 10, 304, 144, I, 9) + r(388, 21, 280, 120, W, 2))
    for i, (x, y, f, bg) in enumerate(((391, 24, M, LU), (529, 24, G, "#f3e3ae"), (391, 82, GR, "#f3e3ae"), (529, 82, OK, LU))):
        d.append(r(x, y, 136, 56, bg, 0, 'stroke-width="1.6"') + p(f"M{x+38} {y+56} q2 -22 30 -23 q28 1 30 23 Z", f) + c(x + 68, y + 20, 13, f))
    d.append(p("M360 154 H696 L716 172 Q716 178 708 178 H348 Q340 178 340 172 Z", ST) + p("M494 154 H562 L566 162 H490 Z", HT, 'stroke-width="1.4"'))
    # koffie links, wijn rechts
    d.append(e(284, 180, 44, 8, W) + lijn("M311 144 q24 -4 22 12 q-3 14 -27 12", I, 8) + lijn("M311 144 q24 -4 22 12 q-3 14 -27 12", W, 4))
    d.append(p("M250 132 H314 Q314 176 294 178 H270 Q250 176 250 132 Z", W) + e(282, 132, 32, 7, "#5a3a22") + lijn("M272 116 q-8 -10 0 -18 t0 -18 M292 116 q-8 -10 0 -18 t0 -18", GR, 2.4))
    d.append(g(-18, 0, 1, p("M742 78 H798 Q802 132 770 134 Q738 132 742 78 Z", W) + p("M741 100 H799 Q796 132 770 134 Q744 132 741 100 Z", M) + lijn("M770 134 V180", I, 6) + lijn("M770 136 V178", W, 2.4) + e(770, 182, 23, 6, W)))
    # hanglamp
    d.append(lijn("M160 -4 V24", I, 3) + p("M118 66 Q122 24 160 24 Q198 24 202 66 Z", G) + e(160, 66, 42, 7, OK))
    return d


# ------------------------------------------------------------------ 6
def prei(x, y):
    d = p(f"M{x-4} {y-54} Q{x-30} {y-84} {x-38} {y-62} Q{x-26} {y-66} {x-7} {y-38} Z M{x+4} {y-54} Q{x+30} {y-84} {x+38} {y-62} Q{x+26} {y-66} {x+7} {y-38} Z", GL)
    d += p(f"M{x-6} {y-44} Q{x-20} {y-90} {x-12} {y-112} Q{x-2} {y-92} {x} {y-50} Q{x+4} {y-94} {x+16} {y-108} Q{x+20} {y-84} {x+6} {y-44} Z", G)
    return d + p(f"M{x-8} {y} V{y-46} Q{x} {y-56} {x+8} {y-46} V{y} Z", W) + lijn(f"M{x-2} {y-8} V{y-38}", ST, 1.6)


def koolk(x, y, q=1.0):
    s = p("M-46 -20 Q-54 -56 -22 -52 L0 -8 Z", G) + p("M46 -20 Q54 -56 22 -52 L0 -8 Z", G)
    s += p("M-50 -6 Q-56 -34 -26 -32 L4 0 H-40 Z", GL) + p("M50 -6 Q56 -34 26 -32 L-4 0 H40 Z", GL)
    s += c(0, -32, 31, "#8fb07a") + lijn("M0 -4 V-60 M0 -18 Q-18 -22 -24 -38 M0 -18 Q18 -22 24 -38 M0 -36 Q-10 -40 -14 -52 M0 -36 Q10 -40 14 -52", W, 2.4)
    s += lijn("M-38 -12 Q-24 -14 -12 -4 M38 -12 Q24 -14 12 -4", W, 1.8)
    return g(x, y, q, s)


def moestuin():
    d = [lucht(LU), p("M-6 118 Q160 82 340 112 T700 104 T910 108 V206 H-6 Z", "#c9d6c4"), kaal(70, 128, 84)]
    d.append(p("M-6 126 H910 V206 H-6 Z", B))
    d.append("".join(r(x, 98, 12, 34, HT, 2) for x in range(-2, 270, 22)) + r(-6, 108, 268, 6, HT))
    d.append(p("M-6 162 Q8 150 24 160 T80 160 T140 160 T200 160 T320 160 H600 Q640 160 660 206 H-6 Z", "#7a5a43"))
    d.append(lijn("M20 178 h30 M96 190 h34 M160 176 h30 M300 188 h30 M430 190 h34 M560 188 h24", "#5b4130", 2.6))
    # zaadzakjes op stokjes aan het begin van de rijen
    for x, bl, f in ((176, OK, M), (222, W, G)):
        d.append(r(x - 2, 140, 4, 40, HT) + r(x - 17, 104, 34, 44, bl, 2) + p(f"M{x-17} 113 V106 Q{x-17} 104 {x-15} 104 H{x+15} Q{x+17} 104 {x+17} 106 V113 Z", f) + c(x, 132, 8, f) + p(f"M{x} 124 q-7 -5 -3 -8 q4 1 3 8 q0 -7 6 -7 q2 4 -6 7 Z", GL, 'stroke-width="1.2"'))
    d.append("".join(prei(x, 172) for x in (294, 340, 386)))
    d.append(koolk(462, 182, 1.03) + koolk(554, 182, 1.03))
    # kweekkasje
    d.append(p("M660 176 V76 L728 24 L796 76 V176 Z", LU) + p("M660 76 L728 24 L796 76 Z", "#eef4f7"))
    d.append(lijn("M694 50 V176 M728 24 V176 M762 50 V176", W, 4) + p("M660 176 V76 L728 24 L796 76 V176 Z", "none", 'stroke-width="4"') + lijn("M660 76 H796", I, 3))
    d.append(r(666, 146, 124, 8, HT) + "".join(r(x, 132, 16, 14, "#a8543a", 2) + e(x + 8, 127, 11, 8, GL) for x in (676, 706, 736, 766)) + r(656, 170, 144, 10, HT))
    # composthoop in houten bak
    d.append(p("M812 142 Q826 100 856 98 Q888 98 908 142 Z", "#5b4130") + p("M832 118 q10 -10 18 0 q-10 8 -18 0 Z", GL) + p("M866 112 q10 -8 16 2 q-10 6 -16 -2 Z", OK) + c(852, 130, 5, M) + p("M880 130 q9 -8 16 1 q-9 7 -16 -1 Z", GL))
    d.append(r(808, 138, 102, 14, HT) + r(808, 156, 102, 14, HT) + r(808, 174, 102, 14, HT) + r(812, 132, 9, 60, GR))
    # spitvork
    d.append(g(-2, 0, 1, lijn("M630 58 V140", I, 8) + lijn("M630 60 V138", HT, 4) + lijn("M618 54 H642", I, 9) + lijn("M618 54 H642", M, 5) + lijn("M614 182 V146 H646 V182 M625 146 V184 M635 146 V184", I, 4)))
    return d


# ------------------------------------------------------------------ 7
def eik(x, y, q=1.0):
    s = p("M-14 0 Q-8 -40 -12 -78 H14 Q8 -40 16 0 Z", HT)
    s += p("M-58 -84 Q-78 -108 -50 -122 Q-46 -150 -14 -146 Q10 -164 32 -144 Q62 -142 58 -114 Q76 -92 50 -80 Q30 -62 4 -74 Q-30 -62 -58 -84 Z", "#a8803f")
    return g(x, y, q, s + lijn("M-34 -108 q8 -8 16 0 M10 -124 q8 -8 16 0 M20 -94 q8 -8 16 0 M-14 -90 q8 -8 16 0", GOD, 3))


def truffelk(x, y, q, seed=0):
    ps = []
    for i in range(18):
        a = i * 2 * math.pi / 18
        rr = q * (1 + .1 * math.sin(i * 2.3 + seed) + (.05 if i % 2 else -.04))
        ps.append((x + rr * math.cos(a), y + rr * .88 * math.sin(a)))
    s = p(pt(ps) + " Z", "#3a302b")
    for i in range(9):
        a, k = i * 2.4 + seed, q * (.2 + .065 * i)
        s += c(x + k * math.cos(a), y + k * .85 * math.sin(a), q * .075, GR, NS)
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


def truffel():
    d = [lucht(LU), p("M-6 124 Q160 92 330 116 T690 108 T910 112 V206 H-6 Z", "#c9d6c4")]
    d.append(eik(64, 158, .74) + eik(170, 150, .5) + eik(872, 166, 1.02) + eik(664, 158, .92))
    d.append(grond(156, B) + "".join(p(f"M{x} {y} q5 -6 10 0 q-5 6 -10 0 Z", "#a8803f", 'stroke-width="1.2"') for x, y in ((60, 176), (130, 188), (196, 172), (860, 184), (642, 186))))
    # markttafel met kleed
    d.append(p("M286 142 H606 L614 196 H278 Z", M) + "".join(p(f"M{305+i*37.6:.1f} 142 h18.8 l{(i-3.5)*1.8:.1f} 54 h-19 Z", W, NS) for i in range(8)) + p("M286 142 H606 L614 196 H278 Z", "none") + r(276, 132, 340, 12, HT, 2))
    # truffels boven de mand, dan de mand
    d.append(p("M380 88 V56 H520 V88 Z", "#3a302b", NS))
    for i, (x, y, q) in enumerate(((388, 58, 30), (446, 40, 32), (504, 56, 31), (356, 86, 24), (540, 84, 24), (418, 82, 30), (478, 82, 31))):
        d.append(truffelk(x, y, q, i * 1.3))
    d.append(p("M330 88 H562 L540 134 H352 Z", OK))
    d.append("".join(lijn(f"M{a} 90 L{b} 133", GOD, 2.4) for a, b in zip(range(352, 560, 24), range(370, 540, 19))) + lijn("M338 104 H554 M345 119 H547", GOD, 2.4))
    d.append(r(324, 80, 244, 13, OK, 6) + lijn("M340 86 l8 -4 M372 86 l8 -4 M404 86 l8 -4 M436 86 l8 -4 M468 86 l8 -4 M500 86 l8 -4 M532 86 l8 -4", GOD, 2.4))
    # doorgesneden truffel op tafel
    d.append(e(300, 122, 19, 14, "#3a302b") + e(300, 122, 14, 10, "#c9b38f") + lijn("M291 122 q4 -6 8 0 t8 0 M296 128 q4 -4 8 0", W, 2))
    d.append(truffelk(588, 118, 15, 3))
    d.append(g(764, 190, 1.22, hond()))
    return d


# ------------------------------------------------------------------ 8
def sneeuwketting():
    d = [lucht(LU)]
    d.append(p("M-6 126 L70 60 L118 92 L214 18 L300 88 L344 58 L430 120 V206 H-6 Z", ST))
    for x, y, q in ((214, 18, 1.25), (70, 60, .8), (344, 58, .7)):
        d.append(p(f"M{x} {y} L{n(x+40*q)} {n(y+33*q)} L{n(x+20*q)} {n(y+26*q)} L{n(x+4*q)} {n(y+42*q)} L{n(x-14*q)} {n(y+27*q)} L{n(x-38*q)} {n(y+30*q)} Z", SN))
    d.append(p("M-6 122 Q120 98 260 118 T560 120 H910 V206 H-6 Z", SN))
    # slingerende bergweg
    d.append(p("M206 116 Q250 122 214 132 Q130 146 200 160 Q250 168 330 206 H60 Q60 172 100 156 Q92 138 170 126 Q200 120 192 116 Z", GR))
    d.append(lijn("M178 134 Q130 146 152 158 M168 168 Q190 180 196 196", W, 4, 'stroke-dasharray="12 9"'))
    d.append(den(30, 150, 72) + den(72, 140, 46) + den(286, 138, 62) + den(330, 156, 92))
    d.append(p("M352 206 Q380 178 470 172 T910 172 V206 Z", SN))
    # voorkant van de auto, groot en afgesneden
    X, Y, R = 560, 106, 84
    d.append(p("M400 150 V96 Q402 72 432 66 L640 52 L700 -6 H910 V156 H672 Q668 6 560 8 Q452 10 446 160 H412 Q400 160 400 150 Z".replace("M400 150", "M398 150"), M))
    d.append(p("M446 160 Q452 10 560 8 Q668 6 672 156 L664 160 H456 Z", I))
    d.append(p("M668 50 L716 4 H790 V50 Z", LU) + p("M802 50 V4 H910 V50 Z", LU) + lijn("M796 52 V154 M810 76 h26", I, 3))
    d.append(p("M404 84 Q420 72 444 74 Q440 96 406 100 Z", OK) + r(392, 128, 56, 18, GR, 5))
    # wiel
    d.append(c(X, Y, R, "#38302c") + c(X, Y, 45, ST) + c(X, Y, 37, HT) + c(X, Y, 12, W))
    for i in range(8):
        t = math.radians(i * 45)
        d.append(c(X + 25 * math.cos(t), Y + 25 * math.sin(t), 5.5, "#38302c"))
    # ketting: ring op de flank en dwarskettingen over het loopvlak
    keten = []
    def schakel(x, y, deg, a=6.6, b=4.0):
        keten.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{a}" ry="{b}" transform="rotate({deg:.0f} {x:.1f} {y:.1f})"/>')
    # ring op de flank, ring op het loopvlak en dwarskettingen ertussen
    pool = lambda t, q: (X + q * math.cos(math.radians(t)), Y + q * math.sin(math.radians(t)))
    for i in range(14):
        t = i * 360 / 14 - 90
        for q in (61, 71):
            schakel(*pool(t, q), t, 5.6, 3.4)
    for i in range(44):
        t = i * 360 / 44
        schakel(*pool(t, 81), t + 90, 5.8, 3.4)
    for i in range(30):
        schakel(*pool(i * 12, 51), i * 12 + 90, 5.4, 3.2)
    for kleur, dik in ((I, 5.4), (W, 2.8)):
        d.append(f'<g fill="none" stroke="{kleur}" stroke-width="{dik}">' + "".join(keten) + "</g>")
    d.append(p("M400 206 Q470 178 520 184 T610 182 Q680 178 740 206 Z", SN))
    return d


# ------------------------------------------------------------------ 9
def studie():
    d = [lucht(B), r(0, 0, 904, 156, LU, 0, NS)]
    d.append(r(-6, 164, 916, 42, ZA) + lijn("M-6 184 H910", ST, 2))
    # raam links, rustig
    d.append(r(66, 18, 118, 104, W) + r(74, 26, 102, 88, "#c6d6e2") + p("M74 114 V96 Q110 76 176 94 V114 Z", SN) + kaal(148, 100, 56) + r(74, 26, 102, 88, "none") + lijn("M125 26 V114", W, 5) + r(58, 120, 134, 7, W))
    # scholier achter het bureau
    d.append(r(420, 74, 128, 80, GR, 12))
    d.append(p("M418 160 Q418 98 458 92 H510 Q550 98 550 160 Z", M) + c(484, 56, 33, I) + r(474, 82, 20, 16, I, 5))
    d.append(p("M424 134 L440 152 H528 L544 134 Q552 162 530 162 H438 Q416 162 424 134 Z", M))
    # laptop, achterkant
    d.append(p("M438 104 H530 L538 154 H430 Z", ST) + r(420, 152, 128, 7, HT, 2))
    # boeken met afstudeerhoed
    for i, (x, w, f) in enumerate(((588, 136, G), (596, 124, OK), (590, 122, M), (600, 108, W))):
        y = 140 - i * 18
        d.append(r(x, y, w, 18, f, 3) + r(x + w - 20, y + 4, 21, 10, W if f != W else ZA, 0, 'stroke-width="1.4"') + lijn(f"M{x+14} {y+1} v16", I, 1.6))
    d.append(p("M618 56 V74 Q656 92 692 74 V56 Z", I) + p("M584 48 L656 22 L728 48 L656 74 Z", I, f'stroke="{GR}"') + lijn("M656 48 L716 56 V84", OK, 3.4) + p("M711 82 h10 l3 18 h-16 Z", OK, 'stroke-width="1.4"'))
    # pennenbak en lamp
    d.append(lijn("M352 130 L344 100 M362 130 V94 M370 130 L380 102", I, 6) + lijn("M352 130 L344 100", OK, 3) + lijn("M362 130 V94", G, 3) + lijn("M370 130 L380 102", M, 3) + r(344, 124, 34, 34, W, 3))
    d.append(r(318, 156, 424, 12, HT, 2) + r(334, 168, 14, 38, HT) + r(712, 168, 14, 38, HT))
    # wegwijzer met drie lege armen
    d.append(r(817, 10, 12, 186, HT, 3))
    d.append(p("M776 22 H862 L884 38 L862 54 H776 Z", M) + p("M872 64 H788 L766 80 L788 96 H872 Z", G) + p("M780 106 H854 L876 122 L854 138 H780 Z", OK))
    return d


# ------------------------------------------------------------------ 10
def fransduits():
    d = [lucht(LU)]
    d.append(p("M-6 116 Q120 74 280 104 Q560 100 910 92 V206 H-6 Z", "#c9d6c4"))
    d.append(p("M-6 154 H910 V206 H-6 Z", WA))
    # brug
    d.append(p("M250 104 Q568 62 886 104 V170 H862 Q858 116 798 116 Q738 116 734 170 H708 Q704 106 636 106 Q568 106 566 106 Q500 106 428 106 Q432 106 428 170 H402 Q398 116 338 116 Q278 116 274 170 H250 Z".replace("Q704 106 636 106 Q568 106 566 106 Q500 106 428 106 Q432 106 428 170", "Q704 104 568 104 Q432 104 428 170"), ZA))
    d.append(lijn("M714 134 h12 M714 150 h12 M410 134 h12 M410 150 h12 M280 104 h16 M840 104 h16 M690 92 h18 M430 92 h18 M556 92 h20", HT, 2.4))
    d.append(p("M240 104 Q568 58 896 104 L896 95 Q568 48 240 95 Z", ST))
    d.append(r(400, 164, 30, 14, ST, 2) + r(706, 164, 30, 14, ST, 2))
    # oevers
    d.append(p("M-6 138 H226 Q264 144 280 172 Q220 184 150 180 T-6 190 Z", "#a9bf9c") + p("M910 140 H886 Q858 148 852 172 Q880 184 910 184 Z", "#a9bf9c"))
    d.append(kaal(48, 152, 84) + den(118, 152, 66, G, False) + den(158, 156, 50, G, False))
    # vlaggen
    def mast(x, y, top): return r(x - 3, top, 6, y - top, W) + c(x, top - 3, 5, OK)
    d.append(mast(300, 98, 11) + r(303, 12, 34, 56, BL, 0, NS) + r(337, 12, 34, 56, W, 0, NS) + r(371, 12, 34, 56, ROOD, 0, NS) + r(303, 12, 102, 56, "none"))
    d.append(mast(746, 90, 11) + r(749, 12, 102, 18.7, I, 0, NS) + r(749, 30.7, 102, 18.7, DR, 0, NS) + r(749, 49.4, 102, 18.6, "#ffce00", 0, NS) + r(749, 12, 102, 56, "none"))
    # twee mensen midden op de brug
    d.append(fig(544, 75, 60, M) + fig(594, 75, 60, G) + lijn("M556 50 L582 50", I, 7) + lijn("M556 50 L569 50", M, 3.4) + lijn("M569 50 L582 50", G, 3.4))
    # bootje
    d.append(p("M498 160 H640 L622 186 H518 Z", M) + r(528, 142, 54, 18, W, 2) + r(536, 147, 12, 8, WA) + r(558, 147, 12, 8, WA) + r(522, 137, 66, 6, GR, 2) + r(596, 128, 5, 32, HT))
    d.append(lijn("M300 188 q12 -6 24 0 t24 0 M440 190 q12 -6 24 0 t24 0 M664 188 q12 -6 24 0 t24 0 M770 192 q12 -6 24 0 t24 0 M100 192 q12 -6 24 0 t24 0", W, 2.6))
    return d


# ------------------------------------------------------------------ 11
def roos(x, y, q, hoek):
    """Witte bloem, liggend, steel naar rechts."""
    s = lijn("M0 0 Q50 -6 96 6", I, 6) + lijn("M0 0 Q50 -6 96 6", G, 3) + p("M42 -4 Q54 -24 74 -16 Q64 -2 42 -4 Z", G) + p("M58 0 Q70 16 86 14 Q78 0 58 0 Z", GL)
    for i in range(6):
        t = math.radians(i * 60 + 30)
        s += e(0 + 13 * math.cos(t), 13 * math.sin(t), 11, 11, W)
    return g(x, y, q, s + c(0, 0, 8, OK), rot=hoek)


def herdenking():
    d = [lucht("#d5d9dc"), e(170, 40, 120, 18, "#dfe2e4", NS), e(760, 30, 130, 16, "#dfe2e4", NS), e(330, 22, 70, 9, "#dfe2e4", NS)]
    d.append(p("M-6 112 Q140 80 300 104 T640 98 T910 104 V206 H-6 Z", "#b7beb8") + kaal(110, 130, 92))
    # stenen muurtje
    d.append(p("M-6 138 H910 V206 H-6 Z", HT))
    kl = (ST, "#b9aea1", ZA, "#c3bab0")
    k = 0
    for y, h, st in ((140, 30, 0), (170, 34, -46)):
        x = st - 6
        while x < 904:
            w = (94, 74, 110, 84)[k % 4]
            d.append(r(x, y, w, h, kl[(k * 3 + (y > 150)) % 4], 6)); x += w; k += 1
    d.append(r(-6, 128, 916, 14, "#d3cbc2", 3))
    # kaars met gloed
    d.append(c(548, 34, 60, OK, NS + ' opacity=".18"') + c(548, 34, 38, OK, NS + ' opacity=".32"'))
    d.append(e(548, 128, 50, 9, GR) + r(524, 60, 48, 67, W, 3) + e(548, 60, 24, 6, L) + p("M528 66 q2 26 7 26 q5 0 4 -22 Z", L, 'stroke-width="1.4"'))
    d.append(lijn("M548 60 V50", I, 3.4) + p("M548 6 Q568 32 562 44 Q556 54 548 54 Q540 54 534 44 Q528 32 548 6 Z", OK) + p("M548 26 Q558 40 554 47 Q548 52 542 47 Q538 40 548 26 Z", W, NS))
    # bloemen
    d.append(roos(664, 112, 1.25, 4) + roos(690, 92, 1.25, 12) + roos(640, 98, 1.25, 8))
    # kiezelstenen
    for x, y, a, b, f in ((360, 118, 28, 14, GR), (420, 119, 26, 13, W), (392, 98, 23, 11, ST), (466, 122, 16, 9, HT)):
        d.append(e(x, y, a, b, f) + lijn(f"M{n(x-a*.5)} {n(y-b*.35)} q{n(a*.4)} {n(-b*.3)} {n(a*.8)} 0", W if f != W else ST, 1.8))
    return d


# ------------------------------------------------------------------ 12
def rank(x, y, q=1.0):
    dd = "M0 0 Q-5 -16 2 -26 Q8 -36 0 -46 M0 -44 Q-16 -46 -24 -62 M0 -44 Q14 -50 20 -66 M-2 -46 Q-4 -58 -2 -70"
    return g(x, y, q, lijn("M8 0 V-66", I, 4) + lijn(dd, I, 9) + lijn(dd, "#7a5a43", 5))


def dakruit(x, y, w, h):
    """Bourgondisch dak met gekleurde ruiten."""
    pts = f"M{x-8} {y} L{x+16} {y-h} H{x+w-16} L{x+w+8} {y} Z"
    s = p(pts, OK)
    m = y - h / 2
    a = x + 26
    while a <= x + w - 26:
        s += p(f"M{n(a)} {n(m-h*.34)} l11 {n(h*.34)} l-11 {n(h*.34)} l-11 {n(-h*.34)} Z", M, 'stroke-width="1.2"') + p(f"M{n(a)} {n(m-h*.14)} l4.5 {n(h*.14)} l-4.5 {n(h*.14)} l-4.5 {n(-h*.14)} Z", G, NS)
        a += 24
    return s


def glas(x, y):
    return (p(f"M{x-20} {y-66} H{x+20} Q{x+24} {y-26} {x} {y-24} Q{x-24} {y-26} {x-20} {y-66} Z", W) + p(f"M{x-21} {y-50} H{x+21} Q{x+20} {y-26} {x} {y-24} Q{x-20} {y-26} {x-21} {y-50} Z", M)
            + lijn(f"M{x} {y-24} V{y-3}", I, 5) + e(x, y - 2, 15, 4, W))


def wijn():
    d = [lucht(LU)]
    d.append(p("M-6 110 Q130 56 300 92 T640 86 T910 78 V206 H-6 Z", "#cdbfa9"))
    d.append("".join(lijn(f"M{20+i*42} {100-i*3} L{-10+i*34} 134", HT, 3, 'stroke-dasharray="5 5"') for i in range(6)))
    # dorp
    d.append(r(306, 74, 74, 66, ZA) + p("M298 74 L343 34 L388 74 Z", M) + r(320, 84, 14, 20, GR) + r(352, 84, 14, 20, GR))
    d.append(r(384, 78, 150, 62, W) + dakruit(384, 78, 150, 46))
    for x in (402, 452, 502):
        d.append(r(x - 7, 90, 30, 24, M) + r(x, 90, 16, 24, GR))
    d.append(r(540, 82, 88, 58, ZA) + p("M532 82 L550 48 H618 L636 82 Z", GR) + r(552, 94, 14, 20, G) + r(600, 94, 14, 20, G) + r(576, 110, 16, 30, HT))
    d.append(r(416, 20, 12, 16, "#a8543a") + r(560, 36, 11, 16, "#a8543a"))
    # slinger met vlaggetjes
    d.append(r(884, 9, 7, 155, HT) + c(887.5, 8, 5, M) + r(660, 9, 7, 155, HT) + c(663.5, 8, 5, M))
    x1, y1, xm, ym, x2, y2 = 667, 11, 776, 18, 884, 11
    d.append(lijn(f"M{x1} {y1} Q{xm} {ym} {x2} {y2}", I, 2))
    for i in range(1, 11):
        t = i / 11
        bx, by = (1-t)**2*x1 + 2*(1-t)*t*xm + t*t*x2, (1-t)**2*y1 + 2*(1-t)*t*ym + t*t*y2
        d.append(p(f"M{n(bx-8)} {n(by)} h16 l-8 16 Z", (M, OK, G, W)[i % 4], 'stroke-width="1.6"'))
    # wijngaard met kale ranken
    d.append(p("M-6 132 H910 V206 H-6 Z", "#b79f80") + lijn("M-6 160 H910", "#947c60", 2))
    d.append(lijn("M-6 116 H662 M-6 160 H662", GR, 1.6))
    d.append("".join(rank(x, 158, .62) for x in range(24, 640, 62)))
    d.append(lijn("M-6 146 H662", GR, 2) + "".join(rank(x, 198, .92) for x in range(-4, 640, 92)))
    # wijnvat met twee glazen
    d.append(p("M702 92 H840 Q862 142 840 194 H702 Q680 142 702 92 Z", "#b07b45") + "".join(lijn(f"M{a} 94 Q{b} 142 {a} 192", "#7d5229", 2.2) for a, b in ((728, 716), (757, 752), (785, 790), (814, 826))))
    d.append(p("M696 106 H846 L850 120 H692 Z", GR) + p("M692 166 H850 L846 180 H696 Z", GR) + e(771, 92, 69, 9, "#c9965c"))
    d.append(glas(744, 97) + glas(800, 97))
    return d


BANNERS = dict(weg=weg, school=school, galette=galette, soldes=soldes, cafejeudi=cafejeudi, moestuin=moestuin, truffel=truffel,
               sneeuwketting=sneeuwketting, studie=studie, fransduits=fransduits, herdenking=herdenking, wijn=wijn)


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
    for start in range(0, 12, 4):  # controlebladen groot
        blad = Image.new("RGB", (1360, 4 * 312), "white")
        for i, b in enumerate(beelden[start:start + 4]):
            blad.paste(b.resize((1360, 301), Image.LANCZOS), (0, i * 312))
        blad.save(HIER / "png" / f"_blad{start//4+1}.png")
    for naam, w, kol in (("overzicht-904", 904, 1), ("overzicht-390", 390, 2)):
        h = round(w * 200 / 904)
        rijen = -(-12 // kol)
        blad = Image.new("RGB", (kol * (w + 14) + 14, rijen * (h + 14) + 14), "white")
        for i, b in enumerate(beelden):
            blad.paste(b.resize((w, h), Image.LANCZOS), (14 + (i % kol) * (w + 14), 14 + (i // kol) * (h + 14)))
        blad.save(HIER / f"{naam}.png")


if __name__ == "__main__":
    main()

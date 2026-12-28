# Vier paginabanden voor Nederlanders.fr (formaat "band", viewBox 0 0 904 200, PNG 1808 x 400, nooit bijsnijden):
# Verenigingen, Kalender, Over ons en Adverteren (akkoord eigenaar 28-12-2026). Schrijft SVG en PNG naar public/illustraties
# onder hun id (de regels in index.json staan daar met de hand); met --overzicht ook een overzichtsblad naar UIT.
# Geen tekst, letters, cijfers, logo's of religieuze symbolen.
# Draaien: python3 scripts/illustraties/band_paginas.py [--overzicht]
import sys
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw, ImageFont

from teken import M, MD, W, B, L, I, G, GL, GR, ST, ZA, OK, HT, r, p, c, e, lijn

MAP = Path(__file__).resolve().parents[2] / "public" / "illustraties"
UIT = Path("/home/claude/ontwerp-nlfr/banners")  # alleen voor het overzichtsblad
SW = 2  # omlijning 3,5 px op 1600 breed, geschaald naar 904
NLR, NLB, FRB = "#ae1c28", "#21468b", "#0055a4"  # vlagkleuren (landsvlaggen mogen)


def fig(x, y, s=0.3, f=I):
    """Gezichtsloos silhouet (zelfde vorm als figuur() in teken.py), voeten op y."""
    h = 150 * s
    return c(x, y - h - 22 * s, 22 * s, f) + p(f"M{x-30*s} {y-h+8*s} q{30*s} {-18*s} {60*s} 0 l{10*s} {h-8*s} h{-80*s} z", f)


def vlag_nl(x, y, w=18, h=12):
    return (r(x, y, w, h / 3, NLR, 0, 'stroke="none"') + r(x, y + h / 3, w, h / 3, W, 0, 'stroke="none"')
            + r(x, y + 2 * h / 3, w, h / 3, NLB, 0, 'stroke="none"') + r(x, y, w, h, "none", 0, 'stroke-width="1.2"'))


def vlag_fr(x, y, w=18, h=12):
    return (r(x, y, w / 3, h, FRB, 0, 'stroke="none"') + r(x + w / 3, y, w / 3, h, W, 0, 'stroke="none"')
            + r(x + 2 * w / 3, y, w / 3, h, NLR, 0, 'stroke="none"') + r(x, y, w, h, "none", 0, 'stroke-width="1.2"'))


def slinger(pts, kleuren, n=7):
    """Doorhangende lijn tussen punten met vlaggetjes."""
    d = ""
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        mx, my = (x1 + x2) / 2, max(y1, y2) + 16
        d += lijn(f"M{x1} {y1} Q{mx} {my} {x2} {y2}", I, 1.3)
        for i in range(1, n):
            t = i / n
            bx = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2
            by = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2
            d += p(f"M{bx-4} {by} h8 l-4 9 Z", kleuren[i % len(kleuren)], 'stroke-width="1"')
    return d


def lampion(x, y, f=OK):
    return lijn(f"M{x} {y-6} v6", I, 1) + e(x, y + 6, 5, 6.5, f) + r(x - 3, y - 1, 6, 2, GR, 0, 'stroke-width="1"')


def huisje(x, y, w, h, dak=M, muur=ZA, luiken=G, ramen=2):
    """Frans dorpshuis: muur, pannendak, ramen met luiken, voeten op y."""
    d = r(x, y - h, w, h, muur)
    d += p(f"M{x-6} {y-h} L{x+w/2} {y-h-30} L{x+w+6} {y-h} Z", dak)
    gap = w / (ramen + 1)
    for i in range(ramen):
        rx = x + gap * (i + 1) - 8
        d += r(rx, y - h + 16, 16, 20, GR) + r(rx - 6, y - h + 16, 6, 20, luiken) + r(rx + 16, y - h + 16, 6, 20, luiken)
    return d


# ---------------------------------------------------------------- 1. Verenigingen

def verenigingen():
    d = [r(0, 160, 904, 44, B), lijn("M0 160 H904", I, SW)]
    # links: huis met fietsen ertegen
    d.append(r(0, 52, 150, 108, ZA) + p("M-6 52 L150 52 L130 26 L0 26 Z", M))
    for rx in (22, 92):
        d.append(r(rx, 66, 26, 34, GR) + r(rx - 9, 66, 9, 34, G) + r(rx + 26, 66, 9, 34, G))
    d.append(p("M56 160 v-44 a14 14 0 0 1 28 0 v44 Z", HT))  # deur
    d.append(e(28, 118, 14, 9, GL) + r(18, 118, 20, 12, M, 2))  # bloembak
    for fx in (14, 66):  # twee fietsen tegen de muur
        d.append(f'<circle cx="{fx}" cy="148" r="11" fill="none" stroke-width="2.4"/><circle cx="{fx+34}" cy="148" r="11" fill="none" stroke-width="2.4"/>')
        d.append(lijn(f"M{fx} 148 L{fx+13} 132 L{fx+30} 132 L{fx+34} 148 M{fx+13} 132 L{fx+18} 148 L{fx+30} 132 M{fx+11} 128 h7 M{fx+30} 132 l-2 -7 h6", M if fx == 14 else G, 2.6))
    # plataan in het midden, kruin over de hele tafel
    d.append(p("M418 160 C420 120 412 90 404 70 L440 70 C432 92 430 122 434 160 Z", HT))
    d.append(lijn("M412 96 c6 4 12 4 18 0 M416 126 c5 3 10 3 14 0", ST, 1.5))
    for kx, ky, rx, ry in ((300, 46, 80, 36), (430, 30, 110, 38), (560, 46, 84, 36), (370, 62, 70, 22), (500, 62, 72, 22)):
        d.append(e(kx, ky, rx, ry, G))
    for kx, ky in ((280, 40), (350, 26), (460, 20), (520, 40), (590, 46), (410, 52)):
        d.append(lijn(f"M{kx-10} {ky} q10 -8 20 0", GL, 2))
    # slingers van huis via de boom naar de paal rechts, met lampionnetjes
    d.append(r(714, 48, 6, 112, GR))  # paal
    d.append(slinger([(150, 60), (318, 78), (530, 78), (717, 52)], [M, OK, G, W, M, ZA]))
    for lx, ly in ((236, 82), (424, 92), (624, 80)):
        d.append(lampion(lx, ly, OK if lx != 424 else M))
    # klein Nederlands vlaggetje aan de slinger
    d.append(lijn("M470 88 v12", I, 1.3) + vlag_nl(470, 88, 16, 11))
    # twee helpers dragen samen een bank
    d.append(fig(176, 160, 0.32, GR) + fig(236, 160, 0.32, M))
    d.append(r(166, 128, 82, 7, OK, 2) + r(172, 135, 5, 12, OK) + r(238, 135, 5, 12, OK))
    # lange tafel met gasten erachter
    gasten = [(290, G), (332, M), (374, GR), (468, OK), (510, G), (552, M), (594, GR)]
    for gx, col in gasten:
        d.append(fig(gx, 138, 0.3, col))
    # proosten: twee glazen geheven tussen de gasten, met klinkstreepjes
    for gx in (346, 360):
        d.append(p(f"M{gx-4} 90 h8 l-1 9 h-6 Z", W, 'stroke-width="1.3"') + lijn(f"M{gx} 99 v5 M{gx-3} 104 h6", I, 1.3))
    d.append(lijn("M347 83 l-3 -5 M353 81 v-6 M359 83 l3 -5", OK, 1.6))
    for gx in (524, 538):
        d.append(p(f"M{gx-4} 92 h8 l-1 9 h-6 Z", W, 'stroke-width="1.3"') + lijn(f"M{gx} 101 v5 M{gx-3} 106 h6", I, 1.3))
    d.append(lijn("M525 85 l-3 -5 M531 83 v-6 M537 85 l3 -5", OK, 1.6))
    d.append(r(268, 124, 350, 10, W, 2))  # tafelblad met kleed
    d.append(p("M268 134 h350 v10 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-8 -6 l-8 6 l-6 -6 Z", M))
    d.append(lijn("M276 150 v10 M610 150 v10", I, 3))
    # op tafel: borden, flessen, brood, taart, schaal fruit
    for bx in (292, 334, 470, 512, 556, 596):
        d.append(e(bx, 123, 9, 2.6, L))
    d.append(r(398, 104, 7, 20, G, 2) + r(400, 98, 3, 7, G) + r(410, 108, 6, 16, M, 2) + r(411.5, 103, 3, 6, M))
    d.append(e(440, 119, 18, 6, OK) + lijn("M428 117 l4 -3 M438 116 l4 -3 M448 117 l4 -3", HT, 1.2))
    d.append(r(576, 110, 22, 13, ZA, 2) + r(576, 110, 22, 4, M, 1) + c(587, 108, 2, M))
    d.append(e(312, 120, 10, 4, W) + c(308, 116, 3.5, M) + c(314, 115, 3.5, OK) + c(319, 117, 3, G))
    # rechts: ladder tegen de paal, een helper erop, een ander houdt hem vast
    d.append(lijn("M694 160 L712 70 M708 160 L726 70", HT, 3))
    for i in range(6):
        y = 150 - i * 15
        d.append(lijn(f"M{696 + i*3} {y} h14", HT, 2.5))
    d.append(fig(712, 106, 0.28, OK))  # op de ladder
    d.append(lampion(730, 60, M))
    d.append(fig(678, 160, 0.32, G))  # houdt de ladder vast
    # jeu de boules-baan
    d.append(r(752, 158, 152, 8, ZA, 0, 'stroke="none"') + lijn("M752 166 H904", ST, 1.5))
    d.append(fig(778, 160, 0.3, M) + fig(870, 160, 0.3, GR))
    for bx, col in ((810, GR), (822, GR), (836, I), (848, GR)):
        d.append(c(bx, 154, 4.5, col))
    d.append(c(830, 156, 2.2, OK))
    d.append(lijn("M796 150 Q808 130 820 150", GR, 1, ) .replace('stroke-width="1"', 'stroke-width="1" stroke-dasharray="2 3"'))
    return d


# ---------------------------------------------------------------- 2. Kalender

def kalender():
    d = [r(0, 160, 904, 44, B), lijn("M0 160 H904", I, SW)]
    # lucht: rechts avond (lichte tint) voor het vuurwerk
    d.append(r(640, 0, 264, 160, L, 0, 'stroke="none"'))
    d.append(c(150, 30, 15, OK) + lijn("M150 8 v-6 M150 52 v6 M128 30 h-6 M172 30 h6 M135 15 l-4 -4 M165 15 l4 -4", OK, 2))
    # lente: bloesemboom
    d.append(p("M40 160 C42 130 38 108 34 92 L50 92 C46 110 46 132 50 160 Z", HT))
    d.append(e(42, 74, 40, 32, W) + e(30, 82, 22, 16, W))
    for bx, by in ((22, 64), (40, 56), (58, 66), (32, 84), (54, 82), (44, 72), (18, 80), (64, 76)):
        d.append(c(bx, by, 3.2, M))
    d.append(lijn("M90 160 v-10 M100 160 v-14 M110 160 v-8", G, 2) + c(90, 148, 3, OK) + c(100, 144, 3, M) + c(110, 150, 3, OK))
    # zomer: twee marktkraampjes
    for kx, kleur in ((130, M), (226, G)):
        d.append(r(kx + 4, 100, 4, 60, GR) + r(kx + 80, 100, 4, 60, GR))
        streep = "".join(r(kx + i * 11, 88, 11, 14, kleur if i % 2 == 0 else W, 0, 'stroke="none"') for i in range(8))
        d.append(streep + r(kx, 88, 88, 14, "none"))
        d.append(p(f"M{kx} 102 " + "".join(f"q5.5 7 11 0 " for _ in range(8)), kleur))
        d.append(r(kx + 2, 128, 84, 10, ZA, 1) + r(kx + 2, 138, 84, 22, HT))
    d.append("".join(c(x, 124, 5, col) for x, col in ((146, M), (158, OK), (170, M), (184, G), (196, OK))))
    d.append("".join(e(x, 124, 7, 5, col) for x, col in ((244, OK), (262, G), (280, GL), (298, OK))))
    d.append(fig(212, 160, 0.3, GR) + fig(322, 160, 0.3, M))
    # aanplakzuil (colonne Morris) met tekstloze affiches
    d.append(r(370, 46, 64, 114, G) + e(402, 46, 36, 8, G) + p("M368 46 Q402 14 436 46 Z", G) + c(402, 22, 4, G))
    d.append(r(366, 150, 72, 10, G, 2))
    d.append(r(376, 56, 24, 34, OK) + c(388, 68, 6, M) + p("M380 86 L388 76 L396 86 Z", M))
    d.append(r(404, 54, 24, 30, W) + p("M408 78 Q416 60 424 78 Z", G) + c(416, 62, 3, OK))
    d.append(r(378, 96, 22, 32, M) + c(389, 106, 5, W) + p("M382 124 q7 -10 14 0 Z", OK))
    d.append(r(404, 90, 24, 40, ZA) + p("M408 116 L416 98 L424 116 Z", M) + c(416, 122, 3.5, G))
    d.append(r(386, 132, 34, 14, L) + lijn("M392 139 h22", GR, 2))
    # herfst: boom met okerbladeren en vallende blaadjes
    d.append(p("M496 160 C498 128 494 108 490 92 L506 92 C502 110 502 130 506 160 Z", HT))
    d.append(e(498, 72, 44, 34, OK) + e(480, 84, 24, 16, M) + e(518, 82, 22, 14, M))
    for lx, ly in ((462, 124), (540, 132), (528, 148), (470, 146)):
        d.append(p(f"M{lx} {ly} q4 -5 8 0 q-4 5 -8 0 Z", M, 'stroke-width="1"'))
    # bal-tent (guinguette) met lampionnetjes en dansparen
    d.append(p("M566 84 L640 46 L714 84 Z", W) + lijn("M590 72 L640 46 L690 72 M615 59 L640 46 L665 59", M, 2))
    d.append(r(570, 84, 4, 76, GR) + r(706, 84, 4, 76, GR) + r(638, 46, 4, 114, GR, 0, 'stroke="none" opacity=".0"'))
    d.append(p("M566 84 " + "".join("q6 8 12 0 " for _ in range(12)) , M))
    d.append(lijn("M574 98 Q640 112 706 98", I, 1.2))
    for i, lx in enumerate((590, 612, 634, 656, 678, 698)):
        d.append(e(lx, 106 + (3 if 2 <= i <= 3 else 0), 4.5, 5.5, OK if i % 2 else M))
    d.append(fig(612, 160, 0.3, M) + fig(628, 160, 0.3, I) + fig(662, 160, 0.3, OK) + fig(678, 160, 0.3, G))
    d.append(r(582, 156, 116, 4, ZA, 0, 'stroke="none"'))
    # vuurwerk in de verte
    def boeket(x, y, rr, col):
        s = ""
        for i in range(12):
            import math
            a = i * math.pi / 6
            s += lijn(f"M{x + math.cos(a)*rr*0.35:.1f} {y + math.sin(a)*rr*0.35:.1f} L{x + math.cos(a)*rr:.1f} {y + math.sin(a)*rr:.1f}", col, 2)
        return s + c(x, y, 2.5, col)
    d.append(boeket(752, 40, 22, M) + boeket(810, 26, 16, OK) + boeket(860, 56, 20, G) + boeket(790, 80, 12, OK))
    d.append(lijn("M752 62 v40 M860 76 v30", GR, 1).replace('stroke-width="1"', 'stroke-width="1" stroke-dasharray="2 4"'))
    # winter: kerstmarktchalet met sparretje en sneeuw op het dak
    d.append(r(742, 112, 82, 48, HT) + p("M734 114 L783 86 L832 114 Z", W) + lijn("M736 112 L783 86 L830 112", GR, 1.5))
    d.append(r(750, 122, 66, 16, OK) + r(746, 138, 74, 22, ZA))
    for gx in (760, 776, 792, 806):
        d.append(c(gx, 130, 3.4, M if gx % 2 else G))
    d.append(p("M862 160 L846 160 L866 128 L852 128 L872 100 L862 100 L878 74 L894 100 L884 100 L904 128 L890 128 L910 160 L894 160 Z", G))
    d.append(r(874, 160, 8, 0.1, HT))
    for sx, sy in ((700, 20), (720, 50), (840, 18), (890, 34), (828, 120), (850, 92), (900, 110)):
        d.append(c(sx, sy, 1.8, W))
    return d


# ---------------------------------------------------------------- 3. Over ons

def over_ons():
    d = [r(0, 160, 904, 44, B), lijn("M0 160 H904", I, SW)]
    # links Nederland: polder met sloot, molen, koeien, tulpen
    d.append(r(0, 118, 330, 42, L, 0, 'stroke="none"'))
    d.append(lijn("M0 118 H330", I, SW))
    d.append(r(0, 138, 330, 7, L) + lijn("M10 141.5 h30 M70 141.5 h40 M150 141.5 h30 M230 141.5 h50", W, 1.2))
    d.append(e(40, 22, 40, 10, L) + e(78, 16, 28, 9, L))  # wolken
    # molen
    d.append(p("M96 118 L104 66 L136 66 L144 118 Z", GR) + p("M100 68 L120 50 L140 68 Z", I))
    d.append(r(112, 98, 16, 20, HT, 6) + r(114, 78, 12, 10, W))
    cx, cy = 120, 60
    for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        x2, y2 = cx + dx * 40, cy + dy * 36
        d.append(lijn(f"M{cx} {cy} L{x2} {y2}", I, 3))
        px, py = cx + dx * 14, cy + dy * 13
        d.append(p(f"M{px} {py} L{x2} {y2} L{x2 - dy*9} {y2 + dx*9} L{px - dy*6} {py + dx*6} Z", W, 'stroke-width="1.4"'))
    d.append(c(cx, cy, 4, M))
    # koeien
    for kx in (186, 236):
        d.append(e(kx, 122, 18, 9, W) + c(kx - 6, 120, 4, I) + c(kx + 8, 124, 3.5, I) + e(kx + 20, 118, 6, 5, W))
        d.append(lijn(f"M{kx-12} 130 v6 M{kx-4} 130 v6 M{kx+6} 130 v6 M{kx+13} 130 v6", I, 2))
    # tulpen
    for i, tx in enumerate(range(14, 330, 14)):
        col = (M, OK, M, W)[i % 4]
        d.append(lijn(f"M{tx} 160 v-10", G, 1.6) + p(f"M{tx-4} 150 v-6 l2 2 l2 -3 l2 3 l2 -2 v6 Z", col, 'stroke-width="1.2"'))
    # midden: houten boogbrug over een beek, mensen ontmoeten elkaar
    d.append(p("M330 160 Q452 150 574 160 Z", L, 'stroke="none"'))
    d.append(lijn("M352 156 q20 -4 40 0 M500 156 q20 -4 40 0", W, 1.4))
    d.append(p("M340 160 Q452 96 564 160 L554 160 Q452 108 350 160 Z", HT))
    d.append(lijn("M352 128 Q452 72 552 128", I, 2.4))
    for bx in range(362, 552, 18):
        t = (bx - 340) / 224
        ytop = (1 - t) ** 2 * 128 + 2 * (1 - t) * t * 72 + t * t * 128
        ybot = (1 - t) ** 2 * 160 + 2 * (1 - t) * t * 102 + t * t * 160
        d.append(lijn(f"M{bx} {ytop - 1 + 0:.1f} V{ybot - 2:.1f}", I, 1.6))
    # mensen op de brug
    d.append(fig(424, 112, 0.28, M) + fig(446, 108, 0.28, G) + fig(470, 110, 0.28, OK))
    d.append(fig(398, 122, 0.26, GR))
    # vlaggen op de brugpalen
    d.append(r(346, 108, 5, 52, HT) + lijn("M348 108 v-24", I, 1.6) + vlag_nl(349, 84, 20, 13))
    d.append(r(553, 108, 5, 52, HT) + lijn("M556 108 v-24", I, 1.6) + vlag_fr(557, 84, 20, 13))
    # zon boven het midden
    d.append(c(452, 30, 14, OK) + lijn("M452 8 v-5 M452 52 v5 M430 30 h-5 M474 30 h5", OK, 2))
    # rechts Frankrijk: wijngaard op de heuvel, dorpshuizen met luiken, cipressen
    d.append(p("M574 160 L574 104 Q690 64 904 92 L904 160 Z", ZA))
    for i, yy in enumerate((106, 116, 126, 136, 146)):
        d.append(lijn(f"M{600 + i*6} {yy+6} Q740 {yy - 26 + i*2} 900 {yy - 8}", G, 3).replace('stroke-width="3"', 'stroke-width="3" stroke-dasharray="7 4"'))
    d.append(huisje(640, 160, 74, 44, M, ZA, G))
    d.append(huisje(732, 160, 58, 52, OK, W, G))
    d.append(huisje(808, 160, 82, 38, M, ZA, G, 3))
    d.append(r(696, 142, 12, 18, HT, 2) + r(756, 140, 12, 20, HT, 2))
    for cx2 in (622, 800):
        d.append(e(cx2, 120, 7, 26, G) + lijn(f"M{cx2} 146 v14", HT, 3))
    d.append(lijn("M646 116 q10 -6 20 0 q10 6 20 0", GL, 2.4) + c(652, 112, 2.5, M) + c(670, 112, 2.5, M))  # wijnrank langs de gevel
    return d


# ---------------------------------------------------------------- 4. Adverteren

def adverteren():
    d = [r(0, 160, 904, 44, B), lijn("M0 160 H904", I, SW), r(0, 160, 904, 8, ZA), lijn("M0 168 H904", ST, 1.5)]
    # links: huis te koop, met bord op een paal in het tuintje
    d.append(huisje(18, 160, 150, 98, M, ZA, G))
    d.append(r(76, 120, 22, 40, HT, 2) + c(93, 141, 1.6, OK))
    d.append(r(22, 102, 36, 26, GR) + r(14, 102, 8, 26, G) + r(58, 102, 8, 26, G))
    d.append(r(116, 102, 36, 26, GR) + r(108, 102, 8, 26, G) + r(152, 102, 8, 26, G))
    d.append(e(40, 150, 20, 10, GL) + e(140, 152, 18, 8, GL))
    d.append(r(186, 98, 5, 62, HT))  # verkoopbord zonder tekst
    d.append(r(176, 84, 44, 30, W) + r(176, 84, 44, 30, "none", 0, f'stroke="{M}" stroke-width="3"'))
    d.append(p("M188 106 v-8 l10 -8 l10 8 v8 Z", M) + r(195, 100, 6, 6, W, 0, 'stroke="none"'))
    # midden: winkelpui met gestreepte luifel en terrasje
    d.append(r(256, 40, 220, 120, W))
    d.append(r(256, 40, 220, 14, ZA) + lijn("M256 54 H476", I, SW))
    streep = "".join(r(250 + i * 16.5, 62, 16.5, 18, M if i % 2 == 0 else W, 0, 'stroke="none"') for i in range(14))
    d.append(streep + r(250, 62, 231, 18, "none"))
    d.append(p("M250 80 " + "".join("q8.25 9 16.5 0 " for _ in range(14)), M))
    d.append(r(268, 94, 96, 58, L) + r(268, 94, 96, 58, "none", 0, 'stroke-width="2.4"'))
    for bx, by, col in ((280, 120, OK), (300, 116, M), (320, 122, G), (340, 118, OK)):
        d.append(e(bx, by, 8, 6, col))
    d.append(r(276, 132, 80, 5, HT) + r(290, 106, 52, 4, GR, 1, 'stroke="none"'))
    d.append(r(380, 92, 34, 68, G, 2) + c(406, 128, 2, OK))  # deur
    d.append(r(424, 94, 42, 40, L) + lijn("M445 94 v40", I, 1.5))
    d.append(e(482, 150, 12, 3, GR) + lijn("M482 150 v-14", I, 2) + e(482, 135, 12, 3, W))  # tafeltje
    d.append(c(482, 130, 3, M))
    d.append(fig(462, 160, 0.3, OK))
    # straatlantaarn
    d.append(r(530, 60, 4, 100, I) + p("M522 60 h20 l-4 -16 h-12 Z", I) + r(526, 48, 12, 10, OK, 0, 'stroke-width="1.4"'))
    # werkbus van een vakman met ladder op het dak
    d.append(p("M560 158 V108 Q560 96 572 96 H664 L692 118 Q698 122 698 130 V158 Z", W))
    d.append(p("M668 102 L688 120 H668 Z", L) + r(616, 104, 40, 22, L))
    d.append(r(560, 136, 138, 8, M, 0, 'stroke="none"') + lijn("M560 136 H698 M560 144 H698", I, 1.4))
    d.append(lijn("M576 112 l14 14 M590 112 l-14 14", GR, 3) + c(583, 119, 3, GR))  # gereedschap zonder merk
    d.append(lijn("M572 92 H664 M572 86 H664", HT, 2.4))
    for lx in range(578, 664, 12):
        d.append(lijn(f"M{lx} 86 v6", HT, 2))
    d.append(c(586, 160, 12, I) + c(586, 160, 5, GR) + c(672, 160, 12, I) + c(672, 160, 5, GR))
    d.append(fig(716, 160, 0.32, G))  # vakman
    # rechts: prikbord met tekstloze briefjes
    d.append(r(760, 48, 5, 112, HT) + r(886, 48, 5, 112, HT))
    d.append(r(752, 40, 146, 86, HT, 3) + r(752, 40, 146, 86, "none", 3, 'stroke-width="3"'))
    notes = [(762, 50, 30, 24, W, -4), (800, 48, 26, 30, OK, 3), (834, 52, 30, 22, L, -2), (868, 50, 22, 26, W, 4),
             (766, 82, 26, 32, ZA, 3), (798, 86, 34, 24, W, -3), (840, 80, 24, 30, OK, 2), (868, 86, 22, 28, L, -4)]
    for nx, ny, nw, nh, col, rot in notes:
        g = (f'<g transform="rotate({rot} {nx + nw/2} {ny + nh/2})">' + r(nx, ny, nw, nh, col, 1, 'stroke-width="1.4"')
             + lijn(f"M{nx+4} {ny+nh*0.45} h{nw-8} M{nx+4} {ny+nh*0.7} h{nw-12}", GR, 1.4)
             + c(nx + nw / 2, ny + 3, 2.2, M) + "</g>")
        d.append(g)
    d.append(r(806, 90, 20, 14, W, 0, 'stroke="none"') + p("M808 102 v-6 l8 -5 l8 5 v6 Z", M, 'stroke-width="1.2"'))  # klein huispictogram
    d.append(fig(820, 160, 0.32, M) + fig(852, 160, 0.3, GR))
    return d


BANDEN = [
    ("toerisme-verenigingen-feest-nl", "Verenigingen", "Feest van een vereniging onder een plataan in een Frans dorp: lange tafel met gasten die proosten, slingers en lampions, helpers die een bank dragen en een ladder vasthouden, jeu de boules en fietsen", verenigingen),
    ("toerisme-kalender-dorpsplein-nl", "Kalender", "Dorpsplein door de seizoenen: bloesemboom, marktkraampjes, aanplakzuil met tekstloze affiches, herfstboom, bal-tent met dansers, vuurwerk en een kerstmarktchalet", kalender),
    ("algemeen-over-ons-brug-nl", "Over ons", "Een houten brug tussen een Nederlandse polder met molen, koeien en tulpen en een Frans dorp met luiken en wijngaard, met mensen die elkaar ontmoeten en de Nederlandse en Franse vlag", over_ons),
    ("algemeen-adverteren-straat-nl", "Adverteren", "Franse straat met een huis met verkoopbord, een winkelpui met gestreepte luifel, een werkbus van een vakman en een prikbord met tekstloze briefjes", adverteren),
]


def svg(label, delen):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200" width="904" height="200" role="img" aria-label="{label}">'
            f'<rect width="904" height="200" fill="{W}"/>'
            f'<g stroke="{I}" stroke-width="{SW}" stroke-linejoin="round" stroke-linecap="round">' + "".join(delen) + "</g></svg>\n")


def overzicht(paden):
    breed, hoog, label = 1808, 400, 44
    blad = Image.new("RGB", (breed + 80, len(paden) * (hoog + label + 40) + 40), "#ffffff")
    teken = ImageDraw.Draw(blad)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
    except OSError:
        font = ImageFont.load_default()
    y = 40
    for pad, naam in paden:
        beeld = Image.open(pad).convert("RGB")
        blad.paste(beeld, (40, y))
        teken.rectangle([40, y, 40 + breed - 1, y + hoog - 1], outline="#cccccc")
        teken.text((40, y + hoog + 8), naam, fill="#1f1a18", font=font)
        y += hoog + label + 40
    blad.save(UIT / "overzicht.png")


def main():
    paden = []
    for slug, naam, label, maak in BANDEN:
        tekst = svg(label, maak())
        assert "<text" not in tekst
        (MAP / f"{slug}.svg").write_text(tekst, encoding="utf-8")
        cairosvg.svg2png(bytestring=tekst.encode(), write_to=str(MAP / f"{slug}.png"), output_width=1808, output_height=400)
        paden.append((MAP / f"{slug}.png", naam))
    if "--overzicht" in sys.argv:
        UIT.mkdir(parents=True, exist_ok=True)
        overzicht(paden)


if __name__ == "__main__":
    main()

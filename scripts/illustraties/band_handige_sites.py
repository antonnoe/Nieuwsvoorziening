# Band "Handige sites" voor Nederlanders.fr (formaat "band", viewBox 0 0 904 200, PNG 1808 x 400).
# Bureau met een browservenster, een groot vergrootglas en een wereldbol; links boeken en een plant, rechts een lamp en een mok.
# Geen tekst, letters, cijfers of logo's. Draaien vanuit de repo: python3 scripts/illustraties/band_handige_sites.py
import json
from pathlib import Path

import cairosvg

from teken import M, W, B, L, I, G, GR, ZA, OK, r, p, c, e, lijn

MAP = Path(__file__).resolve().parents[2] / "public" / "illustraties"
ID = "algemeen-handige-sites-nl"
LABEL = "Getekend bureau met een computerscherm met browservenster, een groot vergrootglas en een wereldbol, met boeken, een plant, een mok en een bureaulamp"
SW = 2  # omlijning 3,5 px op 1600 breed, geschaald naar 904


def browser():
    """Inhoud van het browservenster (ook vergroot in de lens)."""
    d = r(392, 34, 216, 94, W)
    d += r(392, 34, 216, 15, B)
    d += c(401, 41.5, 3, M) + c(411, 41.5, 3, OK) + c(421, 41.5, 3, G)
    d += r(432, 37, 168, 9, W, 4)
    # plaatje: zon en heuvels
    d += r(402, 57, 66, 34, L, 3) + c(452, 66, 6, OK) + p("M402 91 L422 72 L438 84 L450 76 L468 91 Z", G)
    # regels
    for y, w, col in ((60, 112, M), (69, 96, GR), (77, 104, GR), (85, 70, GR)):
        d += r(478, y, w, 3.5, col, 1.5, 'stroke="none"')
    for y, w, col in ((100, 186, GR), (108, 160, GR), (116, 120, M)):
        d += r(402, y, w, 3.5, col, 1.5, 'stroke="none"')
    return d


def band():
    d = []
    # muur en bureau
    d.append(r(0, 150, 904, 14, ZA))
    d.append(r(0, 164, 904, 40, B))
    d.append(lijn("M0 172 H904", L, 1.5))
    # links: wandplank met boeken
    d.append(r(36, 58, 200, 7, GR, 2))
    boeken = [(48, 30, 16, M), (66, 38, 12, G), (80, 28, 18, OK), (100, 36, 13, ZA), (115, 32, 15, M), (132, 40, 11, GR)]
    for x, h, w, col in boeken:
        d.append(r(x, 58 - h, w, h, col, 1.5))
        d.append(lijn(f"M{x + 3} {58 - h + 6} h{w - 6}", W, 1.5))
    d.append(p("M150 58 L166 28 L178 33 L164 58 Z", G))  # schuin boek
    d.append(c(205, 48, 9, OK) + r(198, 54, 14, 4, OK, 1))  # kleine vaas
    # plant op het bureau
    d.append(p("M84 120 h44 l-6 30 h-32 Z", M))
    for blad in ("M106 120 C92 104 84 86 90 70 C102 84 108 102 106 120 Z",
                 "M106 120 C116 98 128 88 142 84 C138 102 124 114 106 120 Z",
                 "M106 120 C100 96 104 76 114 62 C120 80 116 100 106 120 Z",
                 "M106 120 C88 114 74 106 68 92 C86 92 100 104 106 120 Z"):
        d.append(p(blad, G))
    # stapel boeken liggend
    d.append(r(184, 136, 92, 14, OK, 2) + r(192, 124, 80, 12, M, 2) + r(188, 112, 70, 12, GR, 2))
    d.append(lijn("M196 143 h70 M200 130 h60", W, 1.5))
    # scherm met voet
    d.append(p("M488 140 h24 l6 10 h-36 Z", GR))
    d.append(r(380, 22, 240, 118, I, 8))
    d.append(browser())
    # toetsenbord
    d.append(p("M548 152 h108 l8 7 h-124 Z", W))
    d.append(lijn("M556 155 h96", GR, 1.5))
    # vergrootglas: vergrote inhoud in de lens
    cx, cy, rr = 440, 94, 46
    d.append(f'<defs><clipPath id="lens"><circle cx="{cx}" cy="{cy}" r="{rr}"/></clipPath></defs>')
    s = 1.6
    d.append(f'<g clip-path="url(#lens)"><rect x="{cx-rr}" y="{cy-rr}" width="{2*rr}" height="{2*rr}" fill="{W}"/>'
             f'<g transform="translate({cx} {cy}) scale({s}) translate({-cx} {-cy})" stroke-width="{SW/s}">{browser()}</g></g>')
    d.append(lijn(f"M{cx-33} {cy+33} L{cx-70} {cy+72}", I, 16))
    d.append(lijn(f"M{cx-33} {cy+33} L{cx-70} {cy+72}", M, 11))
    d.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="none" stroke="{I}" stroke-width="11"/>')
    d.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="none" stroke="{GR}" stroke-width="7"/>')
    d.append(f'<path d="M{cx-24} {cy-14} A32 32 0 0 1 {cx-6} {cy-32}" fill="none" stroke="{W}" stroke-width="4" opacity=".9"/>')
    # wereldbol
    gx, gy, gr = 712, 92, 38
    d.append(p(f"M{gx-46} {gy+20} A48 48 0 0 0 {gx+30} {gy+40}", "none", f'stroke="{OK}" stroke-width="6"'))
    d.append(r(gx - 4, gy + 40, 8, 12, GR) + e(gx, 150, 24, 5, OK))
    d.append(c(gx, gy, gr, L))
    d.append(f'<g clip-path="url(#bol)"><defs><clipPath id="bol"><circle cx="{gx}" cy="{gy}" r="{gr}"/></clipPath></defs>'
             + p(f"M{gx-30} {gy-24} C{gx-14} {gy-34} {gx+4} {gy-26} {gx} {gy-12} C{gx-6} {gy} {gx-20} {gy-2} {gx-22} {gy+12} C{gx-30} {gy+8} {gx-40} {gy-6} {gx-30} {gy-24} Z", G)
             + p(f"M{gx+10} {gy+2} C{gx+24} {gy-4} {gx+36} {gy+6} {gx+32} {gy+20} C{gx+26} {gy+34} {gx+12} {gy+32} {gx+8} {gy+20} Z", G)
             + p(f"M{gx+12} {gy-30} C{gx+22} {gy-34} {gx+30} {gy-24} {gx+22} {gy-18} Z", G) + "</g>")
    d.append(lijn(f"M{gx} {gy-gr} C{gx-22} {gy-20} {gx-22} {gy+20} {gx} {gy+gr} M{gx} {gy-gr} C{gx+22} {gy-20} {gx+22} {gy+20} {gx} {gy+gr} M{gx-gr} {gy} H{gx+gr}", GR, 1.2))
    d.append(f'<circle cx="{gx}" cy="{gy}" r="{gr}" fill="none"/>')
    # mok
    d.append(p("M774 124 h22 v26 h-22 Z", W) + r(774, 132, 22, 6, M, 0, 'stroke="none"'))
    d.append(p("M796 130 c10 0 10 14 0 14", "none"))
    d.append(lijn("M780 118 c-3 -5 3 -8 0 -13 M789 118 c-3 -5 3 -8 0 -13", GR, 1.5))
    # bureaulamp
    d.append(p("M824 62 L838 82 L800 150 L748 150 Z", OK, 'opacity=".2" stroke="none"'))
    d.append(e(866, 150, 22, 5, I))
    d.append(lijn("M866 146 L880 96 L852 50", I, 5))
    d.append(c(880, 96, 4, GR))
    d.append(p("M850 42 L864 56 L838 82 C828 80 822 70 824 60 Z", M))
    d.append(c(852, 50, 4, GR))
    return d


def svg():
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 904 200" width="904" height="200" role="img" aria-label="{LABEL}">'
            f'<rect width="904" height="200" fill="{W}"/>'
            f'<g stroke="{I}" stroke-width="{SW}" stroke-linejoin="round" stroke-linecap="round">' + "".join(band()) + "</g></svg>\n")


def main():
    (MAP / f"{ID}.svg").write_text(svg(), encoding="utf-8")
    cairosvg.svg2png(url=str(MAP / f"{ID}.svg"), write_to=str(MAP / f"{ID}.png"), output_width=1808, output_height=400)
    lijst = json.loads((MAP / "index.json").read_text(encoding="utf-8"))
    lijst["beelden"] = [b for b in lijst["beelden"] if b["id"] != ID]
    lijst["beelden"].append({
        "id": ID, "categorie": "algemeen", "groep": "media en technologie", "naam": "Handige sites",
        "beschrijving": f"{LABEL}. Brede band (904 x 200) voor de pagina Handige sites van Nederlanders.fr: altijd heel tonen, nooit bijsnijden.",
        "binding": "nl", "formaat": "band", "trefwoorden": ["handige sites", "handige websites"],
        "svg": f"/illustraties/{ID}.svg", "png": f"/illustraties/{ID}.png",
    })
    (MAP / "index.json").write_text(json.dumps(lijst, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

# Feestbanners: het Winterdorp van Nederlanders.fr (nlfr-v2) als losse band (formaat "band", viewBox 0 0 904 200, PNG 1808 x 400).
# Bron: nlfr-v2 components/start/winterdorp-tekening.ts (DORP, KERSTBOOM, VLOKKEN, STERREN, SNOER), Winterdorp.tsx en de .dorp-regels
# in app/globals.css (kleuren, var(--raam), maten). Opgebouwd zoals de site hem op een laptop toont (dorp 160 px hoog, breedte 723 px),
# geschaald met 1,25 naar 904 x 200. Zonder tekst: de groet staat op de site als HTML. Geen animatie.
# Draaien vanuit de repo: python3 scripts/illustraties/feestbanners.py [pad naar nlfr-v2]
import json
import re
import sys
from pathlib import Path

import cairosvg

MAP = Path(__file__).resolve().parents[2] / "public" / "illustraties"
NLFR = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / "nlfr-v2"

W, H, S = 723.2, 160, 1.25  # sitematen (laptop) en schaal naar 904 x 200

VARIANTEN = {
    "kerst": dict(
        id="toerisme-winterdorp-kerst-nl", naam="Winterdorp met kerstboom",
        lucht=("#1b2340", "#3a3d63", "#a8656f"), ver="#6e6c8c", mid="#c9ccdd", raam="#ffd978", kerst=True,
        label="Getekend winterdorp in de avond: besneeuwde huizen met verlichte ramen, een kerk en dennen, een versierde kerstboom, sterren, vallende sneeuw en een lichtsnoer",
        beschrijving="Feestbanner van Nederlanders.fr voor de kerstdagen (Winterdorp, variant Fijne feestdagen)",
        woorden=["winterdorp kerstbanner", "feestbanner kerst"],
    ),
    "nieuwjaar": dict(
        id="toerisme-winterdorp-nieuwjaar-nl", naam="Winterdorp bij daglicht",
        lucht=("#8fb0cc", "#c3d6e4", "#f6e6da"), ver="#dce7ef", mid="#eff4f8", raam="#fbe7b0", kerst=False,
        label="Getekend winterdorp bij daglicht: besneeuwde huizen, een kerk en dennen onder een lichte winterlucht met vallende sneeuw",
        beschrijving="Feestbanner van Nederlanders.fr voor nieuwjaar (Winterdorp, variant Gelukkig nieuwjaar)",
        woorden=["winterdorp nieuwjaarsbanner", "feestbanner nieuwjaar"],
    ),
}


def tekening():
    bron = (NLFR / "components" / "start" / "winterdorp-tekening.ts").read_text(encoding="utf-8")
    return {naam: re.search(rf"export const {naam} =\s*'([^']*)'", bron).group(1) for naam in ("DORP", "KERSTBOOM", "VLOKKEN", "STERREN", "SNOER")}


def svg(v, t):
    dorp = t["DORP"].replace("var(--raam)", v["raam"])
    schoon = lambda s: re.sub(r' class="[^"]*"', "", s)  # vlok-animatie en verbergklassen zijn site-opmaak
    hw, hh = 533, 89.4  # .dorp-huizen: rechts onder, viewBox 620 x 104
    a, b, c = v["lucht"]
    d = [f'<defs><linearGradient id="lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a}"/><stop offset=".6" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></linearGradient>',
         '<pattern id="sneeuw" width="244" height="24" patternUnits="userSpaceOnUse" y="' + str(H - 14) + '"><path fill="#fff" d="M0 5C30 5 50 1 86 1S150 6 180 6 220 5 244 5V17C214 17 206 23 172 23S130 16 100 16 60 21 40 21 20 17 0 17Z"/></pattern>']
    if v["kerst"]:
        d.append(f'<pattern id="snoer" width="182" height="24" patternUnits="userSpaceOnUse" y="-4">{t["SNOER"]}</pattern>')
    d.append('<clipPath id="band"><rect width="%s" height="%s"/></clipPath></defs>' % (W, H))
    d.append(f'<g clip-path="url(#band)"><rect width="{W}" height="{H}" fill="url(#lucht)"/>')
    d.append(f'<svg x="0" y="{H - 46}" width="{W}" height="46" viewBox="0 0 366 46" preserveAspectRatio="none">'
             f'<path fill="{v["ver"]}" d="M0 46V20C44 0 80 4 132 20S227-2 285 14 344 4 366 12V46Z"/>'
             f'<path fill="{v["mid"]}" d="M0 46V32C37 20 88 22 146 30S293 20 366 28V46Z"/></svg>')
    binnen = (f'<g fill="#fff" opacity=".8">{schoon(t["STERREN"])}</g>' if v["kerst"] else "") + dorp
    binnen += t["KERSTBOOM"] if v["kerst"] else ""
    binnen += f'<g fill="#fff">{schoon(t["VLOKKEN"])}</g>'
    d.append(f'<svg x="{W - hw}" y="{H - hh}" width="{hw}" height="{hh}" viewBox="0 0 620 104">{binnen}</svg>')
    if v["kerst"]:
        d.append(f'<rect y="-4" width="{W}" height="24" fill="url(#snoer)"/>')
    d.append(f'<rect y="{H - 14}" width="{W}" height="24" fill="url(#sneeuw)"/></g>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 904 200" width="904" height="200" role="img" aria-label="{v["label"]}">'
            f'<g transform="scale({S})">' + "".join(d) + "</g></svg>\n")


def main():
    t = tekening()
    lijst = json.loads((MAP / "index.json").read_text(encoding="utf-8"))
    ids = {v["id"] for v in VARIANTEN.values()}
    lijst["beelden"] = [b for b in lijst["beelden"] if b["id"] not in ids]
    for v in VARIANTEN.values():
        pad = MAP / f'{v["id"]}.svg'
        pad.write_text(svg(v, t), encoding="utf-8")
        cairosvg.svg2png(url=str(pad), write_to=str(MAP / f'{v["id"]}.png'), output_width=1808, output_height=400)
        lijst["beelden"].append({
            "id": v["id"], "categorie": "toerisme en evenementen", "groep": "feestbanners", "naam": v["naam"],
            "beschrijving": f'{v["label"]}. {v["beschrijving"]}; brede band (904 x 200) zonder tekst, altijd heel tonen, nooit bijsnijden.',
            "binding": "nl", "formaat": "band", "trefwoorden": v["woorden"],
            "svg": f'/illustraties/{v["id"]}.svg', "png": f'/illustraties/{v["id"]}.png',
        })
    (MAP / "index.json").write_text(json.dumps(lijst, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

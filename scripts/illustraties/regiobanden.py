# Regiobanden (formaat "band", viewBox 0 0 904 200): maakt de PNG's (hele band, 1808 x 400) en de regels in
# index.json. De SVG's zelf staan als toerisme-regio-<slug>-fr.svg in public/illustraties. Nooit bijsnijden.
# Draaien vanuit de repo: python3 scripts/illustraties/regiobanden.py
import json
import re
from pathlib import Path

import cairosvg

MAP = Path(__file__).resolve().parents[2] / "public" / "illustraties"

# slug: (naam, trefwoorden: regionaam, Franse regionaam, departementen, hoofdmotieven)
BANDEN = {
    "alsace": ("Elzas: vakwerkhuizen met ooievaar en wijngaarden", "elzas|alsace|bas-rhin|haut-rhin|vakwerkhuizen|ooievaar|wijngaarden|vogezen"),
    "aquitaine": ("Aquitaine: wijngaarden, dennenbos en zandduin aan zee", "aquitaine|aquitanië|dordogne|gironde|landes|lot-et-garonne|pyrénées-atlantiques|wijngaarden|dennenbos|zandduin|zeilboot"),
    "auvergne": ("Auvergne: oude vulkanen en bergweiden", "auvergne|allier|cantal|haute-loire|puy-de-dôme|vulkanen|bergweiden|herdershut|koe"),
    "basse-normandie": ("Basse-Normandie: vakwerkboerderij met koe en appelboom", "basse-normandie|neder-normandië|calvados|manche|orne|vakwerkboerderij|rieten dak|appelboom|koe"),
    "bourgogne": ("Bourgogne: kanaal, wijngaarden en dorp op de heuvel", "bourgogne|bourgondië|côte-d'or|nièvre|saône-et-loire|yonne|kanaal|binnenvaartschip|wijngaarden|wijnhuis"),
    "bretagne": ("Bretagne: vuurtoren en huisje aan de kust", "bretagne|côtes-d'armor|finistère|ille-et-vilaine|morbihan|vuurtoren|menhirs|kust|hortensia|zeilboot"),
    "centre": ("Loirestreek: kasteel aan de rivier", "centre|centre-val de loire|loirestreek|cher|eure-et-loir|indre|indre-et-loire|loir-et-cher|loiret|loire|kasteel|rivier|zeilboot|populieren"),
    "champagne-ardenne": ("Champagne-Ardenne: wijnranken en beboste heuvels", "champagne-ardenne|champagne|ardennen|ardennes|aube|marne|haute-marne|wijnranken|druiven|rivier|heuvels"),
    "corse": ("Corsica: bergen, wachttoren en blauwe zee", "corsica|corse|corse-du-sud|haute-corse|bergen|wachttoren|zee|zeilboot"),
    "franche-comte": ("Franche-Comté: boerderij in de Jura met meer", "franche-comté|doubs|jura|haute-saône|territoire de belfort|boerderij|meer|sparren|koe"),
    "haute-normandie": ("Haute-Normandie: krijtkliffen en appelbomen", "haute-normandie|opper-normandië|eure|seine-maritime|krijtkliffen|rotsnaald|appelbomen|boomgaard|zee"),
    "languedoc-roussillon": ("Languedoc-Roussillon: flamingo's en kasteelruïne", "languedoc-roussillon|languedoc|roussillon|aude|gard|hérault|lozère|pyrénées-orientales|flamingo|lagune|kasteelruïne|wijngaarden|cipressen"),
    "limousin": ("Limousin: granieten schuur en bruine koeien", "limousin|corrèze|creuse|haute-vienne|koeien|granieten schuur|kastanjeboom|vijver|heuvels"),
    "lorraine": ("Lotharingen: dorpsstraat met mirabellenboom", "lotharingen|lorraine|meurthe-et-moselle|meuse|moselle|vosges|dorpsstraat|boerenhuizen|kerktoren|mirabellen"),
    "midi-pyrenees": ("Midi-Pyrénées: Pyreneeën, zonnebloemen en duiventoren", "midi-pyrénées|occitanie|ariège|aveyron|haute-garonne|gers|département lot|hautes-pyrénées|tarn|tarn-et-garonne|pyreneeën|zonnebloemen|duiventoren"),
    "nord-pas-de-calais": ("Nord-Pas-de-Calais: strand, mijnberg en mijnwerkershuisjes", "nord-pas-de-calais|hauts-de-france|nord|pas-de-calais|strand|duinen|zeilwagen|mijnberg|mijnwerkershuisjes"),
    "parijs-ile-de-france": ("Parijs en Île-de-France: de Seine met brug en kade", "parijs|île-de-france|paris|seine-et-marne|yvelines|essonne|hauts-de-seine|seine-saint-denis|val-de-marne|val-d'oise|seine|boogbrug|rondvaartboot|café"),
    "pays-de-la-loire": ("Pays de la Loire: windmolen en zoutpannen aan zee", "pays de la loire|loire-atlantique|maine-et-loire|mayenne|sarthe|vendée|windmolen|zoutpannen|oceaan|vissersboot"),
    "picardie": ("Picardie: baai met zeehonden en schapen", "picardie|picardië|hauts-de-france|aisne|oise|somme|baai|zeehonden|schapen|kwelders"),
    "poitou-charentes": ("Poitou-Charentes: moeraskanaal en wit huisje", "poitou-charentes|charente|charente-maritime|deux-sèvres|vienne|moeras|marais poitevin|kanaal|knotbomen|stokrozen"),
    "provence-alpes-cote-dazur": ("Provence: lavendel, olijfboom en boerderij", "provence-alpes-côte d'azur|provence|côte d'azur|alpes-de-haute-provence|hautes-alpes|alpes-maritimes|bouches-du-rhône|var|vaucluse|lavendel|olijfboom|boerderij|cipressen"),
    "rhone-alpes": ("Rhône-Alpes: chalet, bergmeer en besneeuwde toppen", "rhône-alpes|auvergne-rhône-alpes|ain|ardèche|drôme|isère|loire|rhône|savoie|haute-savoie|chalet|bergmeer|bergtoppen|sparren"),
}


def main():
    lijst = json.loads((MAP / "index.json").read_text(encoding="utf-8"))
    lijst["beelden"] = [b for b in lijst["beelden"] if not b["id"].startswith("toerisme-regio-")]  # andere banden (Handige sites, feestbanners) blijven staan
    for slug, (naam, woorden) in BANDEN.items():
        id_ = f"toerisme-regio-{slug}-fr"
        cairosvg.svg2png(url=str(MAP / f"{id_}.svg"), write_to=str(MAP / f"{id_}.png"), output_width=1808, output_height=400)
        tekening = re.search(r'aria-label="([^"]*)"', (MAP / f"{id_}.svg").read_text(encoding="utf-8")).group(1)
        lijst["beelden"].append({
            "id": id_, "categorie": "toerisme en evenementen", "groep": "regio", "naam": naam,
            "beschrijving": f"{tekening}. Brede band (904 x 200): altijd heel tonen, nooit bijsnijden.", "binding": "fr",
            "formaat": "band", "trefwoorden": woorden.split("|"),
            "svg": f"/illustraties/{id_}.svg", "png": f"/illustraties/{id_}.png",
        })
    (MAP / "index.json").write_text(json.dumps(lijst, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

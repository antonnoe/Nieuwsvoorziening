// Taalcontrole op koppen en samenvattingen (30-11-2026): een bijvoeglijk naamwoord van herkomst vóór een de-woord krijgt een -e
// ("Frans economie" wordt "Franse economie"). Alleen woorden die we met zekerheid als de-woord kennen worden aangepast: een
// het-woord ("Frans bedrijf") of een onbekend woord blijft ongemoeid. Eén plek, gebruikt door leesSynthese en de eenmalige herstelstap.

const BIJV = ["Frans", "Nederlands", "Belgisch", "Duits", "Spaans", "Italiaans", "Brits", "Engels", "Europees", "Amerikaans", "Chinees", "Russisch", "Portugees", "Zwitsers", "Oostenrijks", "Pools", "Grieks", "Turks", "Marokkaans", "Algerijns", "Japans", "Indiaas", "Canadees", "Mexicaans", "Braziliaans", "Oekraïens", "Iers", "Deens", "Zweeds", "Noors", "Fins", "Luxemburgs"];

/** De-woorden die in koppen veel voorkomen (enkelvoud). */
const DE_WOORDEN = new Set([
  "economie", "regering", "overheid", "wet", "regeling", "politie", "rechtbank", "bank", "belasting", "premie", "uitkering", "inflatie", "werkloosheid",
  "industrie", "landbouw", "sector", "groei", "krimp", "markt", "prijs", "energie", "stroom", "auto", "trein", "luchtvaart", "grens", "toerist", "boer",
  "vakbond", "staking", "betoging", "verkiezing", "president", "minister", "premier", "senaat", "regio", "stad", "gemeente", "school", "universiteit", "zorg",
  "gezondheidszorg", "pensioen", "huur", "woning", "hypotheek", "schuld", "begroting", "rente", "munt", "beurs", "export", "import", "invoer", "uitvoer",
  "wijn", "kaas", "visserij", "kust", "rivier", "storm", "overstroming", "brand", "hittegolf", "droogte", "ramp", "ruimtevaart", "defensie", "marine",
  "luchtmacht", "justitie", "rechter", "advocaat", "aanklager", "partij", "oppositie", "coalitie", "meerderheid", "tegenstander", "reactie", "kritiek",
  "toezichthouder", "autoriteit", "commissie", "rekenkamer", "centrale", "bevolking", "jeugd", "cultuur", "kunst", "keuken", "taal", "munitie", "bouw",
  "vastgoedmarkt", "huizenmarkt", "woningmarkt", "arbeidsmarkt", "consumptie", "productie", "bedrijvigheid", "conjunctuur", "recessie", "schuldenlast",
]);
/** Het-woorden die toevallig op een de-uitgang eindigen (voorzichtigheid: nooit aanpassen). */
const HET_WOORDEN = new Set(["bedrijf", "nieuws", "land", "bestuur", "parlement", "ministerie", "kabinet", "leger", "verbond", "tarief", "register", "beleid", "bureau", "congres", "referendum", "monument", "ministerie", "orgaan", "bouwwerk"]);
const DE_UITGANGEN = /(?:ing|heid|teit|tie|sie|iek|schap|isme|ist|ster|erij|age)$/; // alleen bij woorden van minstens 6 letters

function isDeWoord(w: string): boolean {
  const l = w.toLowerCase();
  if (HET_WOORDEN.has(l)) return false;
  if (DE_WOORDEN.has(l)) return true;
  return l.length >= 6 && DE_UITGANGEN.test(l);
}

const RE = new RegExp(`\\b(${BIJV.join("|")})(\\s+)([A-Za-zÀ-ÿ]+)`, "gi");
const metE = (b: string) => (/ees$/i.test(b) ? `${b.slice(0, -3)}ese` : `${b}e`); // Europees, Europese

/** Herstelt "Frans economie" naar "Franse economie" in kop of samenvatting; geeft de tekst ongewijzigd terug als er niets te herstellen valt. */
export function herstelKop(tekst: string): string {
  return String(tekst ?? "").replace(RE, (m, bijv: string, spatie: string, woord: string) => (isDeWoord(woord) ? `${metE(bijv)}${spatie}${woord}` : m));
}

/** Haalt een gevoelswoord midden in of aan het eind van een nieuwe kop weg ("komt er eindelijk"). Aan het begin of tussen aanhalingstekens niet: dan klopt de zin niet meer of is het een citaat. */
export function zonderMening(kop: string): string {
  return kop.replace(/(?<=[A-Za-zÀ-ÿ0-9,]) (?:eindelijk|helaas|gelukkig)(?=[ .:,!?]|$)/g, "").trim();
}

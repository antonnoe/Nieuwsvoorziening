// Wisselend blok "Belangrijk voor jou?" (besluit opdrachtgever 27-12-2026): elke dag andere onderwerpen,
// en een wijziging blijft na de ingangsdatum nog 30 dagen staan met "Geldt sinds". Alleen voor /inbed/zijbalk en
// /inbed/peil; de voorpagina en /api/peil (nieuwsbrief) houden kiesAankondigingen.
import { GEEN_ZIN } from "./motor/lezerszin";
import { getallenIn } from "./motor/poort";
import { peilRaaktNlInFrankrijk } from "./peil-nl-filter";
import { laadPeilBron, naarAankondiging, netjes, toolPagina, type Aankondiging, type NieuwsPerParameter, type Ruw } from "./peilvak";
import { veiligeUrl } from "./site";

export const DAGEN_NA_INGANG = 30;
export const DAGEN_VOORUIT = 365;

type Zinnen = Map<string, { hash: string; zin: string; titel?: string }>;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dagNr = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
const ONZEKER = /verwacht|voorgesteld|voorstel|nog niet|\bwil\b|\bwillen\b|van plan|plannen|zou(den)? |mogelijk|waarschijnlijk|raming|\bcirca\b|ongeveer|discussie/i;
const GELIJK = /ongewijzigd|\bgelijk\b|\bblijft\b|\bblijven\b|verander(t|en) (er )?(niet|niets)/i;
const MAANDEN = "januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december";

const MAANDLIJST = MAANDEN.split("|");
const BEDRAG = "(?:€\\s*)?\\d[\\d.,]*(?:\\s*(?:euro|procent|%))?";

/** Haalt datums, jaartallen en uitdrukkelijk oude waarden weg; wat overblijft aan getallen geldt als nieuw. */
const nieuweTekst = (t: string) =>
  t.replace(/\(\s*20\d\d\s*:[^)]*\)/g, " ")
    .replace(new RegExp(`\\b\\d{1,2} (${MAANDEN})\\b`, "gi"), " ")
    .replace(/\b20\d\d\b/g, " ")
    .replace(new RegExp(`\\bvan\\s+${BEDRAG}(?:\\s+(?:tot|en)\\s+${BEDRAG})*\\s+(?=naar\\b)`, "gi"), " ")
    .replace(new RegExp(`(?:\\bin plaats van|\\bwas|\\beerder|\\btegen(?=[^.]*\\beerder\\b))\\s+${BEDRAG}`, "gi"), " ")
    .replace(new RegExp(`${BEDRAG}\\s+eerder\\b`, "gi"), " ");

/** Elke genoemde maand, dag en het jaar erbij moet die van de ingangsdatum zijn. */
function datumsKloppen(t: string, van: string): boolean {
  const [jaar, maand, dag] = van.split("-").map(Number);
  return [...t.matchAll(new RegExp(`(?:\\b(\\d{1,2}) )?\\b(${MAANDEN})\\b(?: (20\\d\\d))?`, "gi"))].every(
    (m) => MAANDLIJST.indexOf(m[2].toLowerCase()) + 1 === maand && (!m[1] || Number(m[1]) === dag) && (!m[3] || Number(m[3]) === jaar),
  );
}

/**
 * PEIL haalt de aankondiging weg zodra de wijziging is ingevoerd. De bewaarde zin mag dan alleen blijven staan als elk nieuw
 * getal in titel en zin in de nu geldende waarde staat, elke datum bij `geldig_van` past en niets onzekers of "blijft gelijk"
 * wordt gezegd. Bij twijfel niet.
 */
export function zinKloptNog(zin: string, titel: string, waarde: string, van: string): boolean {
  const alles = `${titel}. ${zin}`;
  if (ONZEKER.test(alles) || GELIJK.test(alles) || !datumsKloppen(alles, van)) return false;
  const jaren = (alles.match(/\b20\d\d\b/g) || []).map(Number);
  if (jaren.length && Math.max(...jaren) < Number(van.slice(0, 4))) return false; // zin van een eerdere wijziging
  const nu = new Set(getallenIn(nieuweTekst(waarde)));
  const genoemd = [...getallenIn(nieuweTekst(alles))];
  return genoemd.length > 0 && genoemd.every((g) => nu.has(g));
}

/** Uitgesloten van dit blok, met reden. PEIL en de bewaarde zinnen blijven ongemoeid. */
export const UITGESLOTEN: Record<string, string> = {
  "p.fr.don.voorwaarden_geldschenking": "titel zegt 'vrijstelling', PEIL beschrijft een tijdelijk vlak tarief van 6 procent (27-12-2026)",
};

/** PEIL zegt dat er niets verandert of dat de bron nog niet gelezen is. */
const nietsNieuws = (p: Ruw) => p.aangekondigd?.ongewijzigd === true || /ongewijzigd/i.test(String(p.aangekondigd?.status || ""));
const ongelezen = (p: Ruw) => /bron nog niet gelezen/i.test(String(p.aangekondigd?.status || ""));

/** Ingegaan in de laatste 30 dagen en vastgesteld, of null. */
export function ingegaanUit(p: Ruw, vandaag: string, zinnen: Zinnen, nieuws: NieuwsPerParameter): Aankondiging | null {
  const recent = (d: string) => ISO.test(d) && d <= vandaag && dagNr(vandaag) - dagNr(d) < DAGEN_NA_INGANG;
  const a = p.aangekondigd;
  if (UITGESLOTEN[String(p.id)] || nietsNieuws(p)) return null;
  if (a?.omschrijving) {
    // Nog niet door PEIL verwerkt: alleen als de tekst officieel is vastgesteld, nooit een voorstel of verwachting.
    // "Vastgesteld in de officiële tekst; controle door Peil loopt" (definitief: false) telt niet: liever niets dan iets onjuists.
    const vast = a.definitief === true || (a.definitief !== false && /^vastgesteld\.?$/i.test(String(a.status || "").trim()));
    if (!recent(String(a.datum || "")) || !vast) return null;
    const uit = naarAankondiging(p, zinnen, nieuws);
    return uit && !uit.voorlopig && !ONZEKER.test(`${uit.naam} ${uit.omschrijving}`) ? { ...uit, ingegaan: true, voorlopig: false } : null;
  }
  const van = String(p.geldig_van || "");
  if (!recent(van)) return null;
  const z = zinnen.get(String(p.id));
  const titel = String(z?.titel || "").trim();
  if (!z?.zin || !titel || z.zin.trim().toUpperCase() === GEEN_ZIN || !zinKloptNog(z.zin, titel, String(p.waarde_weergave || ""), van)) return null;
  const tools = (p.tools || []).filter((t) => t && t.naam).map((t) => ({ naam: String(t.naam), url: t.url ? veiligeUrl(toolPagina(t.url)) : null }));
  return { id: String(p.id), naam: titel, peilNaam: String(p.naam), datum: van, omschrijving: netjes(z.zin, 400).tekst, voorlopig: false, tools, nieuws: (nieuws.get(String(p.id)) || []).slice(0, 2), inDiscussie: false, ingegaan: true };
}

/** Onderwerp: de PEIL-familie (id tot de laatste punt), bijvoorbeeld alle regels over geldschenkingen. */
const familie = (id: string) => id.slice(0, id.lastIndexOf(".")) || id;
const discussie = (a: Aankondiging) => a.inDiscussie || a.datum === null;

/** Hard: geen dubbel onderwerp, geen twee uit dezelfde familie, hooguit één "In discussie". */
const past = (a: Aankondiging, rij: Aankondiging[]) => !rij.some((b) => familie(b.id) === familie(a.id) || (discussie(b) && discussie(a)));
/** Voorkeur, geen verbod: liefst niet twee keer dezelfde tool op een dag. */
const zelfdeTool = (a: Aankondiging, rij: Aankondiging[]) => rij.some((b) => b.tools.some((t) => a.tools.some((u) => u.naam === t.naam)));

/** Wat op dag `d` getoond kan worden: ingegaan (30 dagen) of nog toekomstig. */
function voorraadOp(parameters: Ruw[], d: string, zinnen: Zinnen, nieuws: NieuwsPerParameter): Aankondiging[] {
  return parameters.flatMap((p) => {
    try {
      if (UITGESLOTEN[String(p.id)] || ongelezen(p)) return [];
      const al = ingegaanUit(p, d, zinnen, nieuws);
      if (al) return [al];
      const a = p.aangekondigd?.omschrijving ? naarAankondiging(p, zinnen, nieuws) : null;
      // Vanaf de ingangsdatum zelf is het niet meer "toekomstig".
      if (!a || !a.omschrijving || (a.datum !== null && a.datum <= d)) return [];
      // Eerlijk datumlabel: een verwachting is nog geen vaste datum.
      return [p.aangekondigd!.verwacht === true && p.aangekondigd!.definitief !== true ? { ...a, verwacht: true } : a];
    } catch {
      return []; // een kapot item laat de rest staan
    }
  }).sort((a, b) => (a.datum || "9999").localeCompare(b.datum || "9999") || a.id.localeCompare(b.id));
}

/** Eén dag: wat het langst niet getoond is komt eerst. `gezien` = per onderwerp de laatste dag dat het er stond. */
function kiesDag(alle: Aankondiging[], dag: number, max: number, gezien: Map<string, number>, inNieuws: Aankondiging[]): Aankondiging[] {
  const eerst = inNieuws.length ? inNieuws[dag % inNieuws.length] : undefined;
  const uit: Aankondiging[] = eerst ? [eerst] : [];
  const gisteren = (a: Aankondiging) => gezien.get(a.id) === dag - 1;
  const wacht = (l: Aankondiging[]) => l.filter((a) => !inNieuws.includes(a)).sort((a, b) => (gezien.get(a.id) ?? -1) - (gezien.get(b.id) ?? -1));
  /** Vult `uit` aan uit `lijst` tot `tot` regels uit die lijst. Gisteren getoond mag hooguit één keer, tenzij `altijd`. */
  const vul = (lijst: Aankondiging[], tot: number, altijd = false) => {
    let n = uit.filter((a) => lijst.includes(a)).length;
    for (let kop = true; uit.length < max && n < tot; kop = false, n++) {
      const kan = wacht(lijst).filter((a) => !uit.includes(a) && past(a, uit));
      const vers = kan.filter((a) => !gisteren(a));
      // De voorste van de rij gaat altijd mee, zodat niets blijft liggen vanwege zijn tool.
      const a = (kop ? vers[0] : vers.find((x) => !zelfdeTool(x, uit)) ?? vers[0]) ?? (altijd || !uit.some(gisteren) ? kan[0] : undefined);
      if (!a) return;
      uit.push(a);
    }
  };
  const dichtbij = alle.filter((a) => discussie(a) || dagNr(a.datum!) - dag <= DAGEN_VOORUIT);
  const ver = alle.filter((a) => !dichtbij.includes(a));
  // Minstens de helft "Geldt sinds", zolang daar genoeg van zijn om te kunnen wisselen (bij twee: om en om).
  const ingegaan = dichtbij.filter((a) => a.ingegaan);
  if (ingegaan.length > 1) vul(ingegaan, ingegaan.length > 2 ? Math.ceil(max / 2) : 1);
  vul(ingegaan.length > 2 ? dichtbij.filter((a) => !a.ingegaan) : dichtbij, max);
  vul(dichtbij, max);
  // Verder dan een jaar vooruit alleen als er dichterbij echt niet genoeg is.
  vul(dichtbij, max, true);
  vul(ver, max);
  vul(ver, max, true);
  for (const a of uit) gezien.set(a.id, dag);
  return uit;
}

/** Eerste dag van de ronde. De keuze van vandaag volgt uit de dagen sindsdien, zonder iets te bewaren. */
const RONDE_VANAF = "2026-12-27";

/** `versNieuws`: per onderwerp de dagen waarop er nieuws over was; 7 dagen lang krijgt het de eerste plek. */
export function kiesWisselend(parameters: Ruw[], vandaag: string, max: number, zinnen: Zinnen = new Map(), nieuws: NieuwsPerParameter = new Map(), versNieuws: Map<string, string[]> = new Map()): Aankondiging[] {
  if (max < 1 || !Array.isArray(parameters)) return [];
  const bruikbaar = parameters.filter((p) => p && p.id && p.naam && zinnen.has(String(p.id)) && peilRaaktNlInFrankrijk(String(p.id)));
  const gezien = new Map<string, number>();
  const eind = dagNr(vandaag);
  let uit: Aankondiging[] = [];
  for (let dag = Math.min(eind, dagNr(RONDE_VANAF)); dag <= eind; dag++) {
    const alle = voorraadOp(bruikbaar, new Date(dag * 86400000).toISOString().slice(0, 10), zinnen, nieuws);
    const inNieuws = alle.filter((a) => versNieuws.get(a.id)?.some((d) => dag - dagNr(d) >= 0 && dag - dagNr(d) < 7));
    uit = kiesDag(alle, dag, max, gezien, inNieuws);
  }
  return uit;
}

export async function laadWisselend(max = 4): Promise<{ lijst: Aankondiging[]; totaal: number }> {
  try {
    const b = await laadPeilBron();
    if (!b) return { lijst: [], totaal: 0 };
    const lijst = kiesWisselend(b.parameters, b.vandaag, max, b.zinnen, b.nieuws, b.versNieuws);
    return { lijst, totaal: lijst.length };
  } catch {
    return { lijst: [], totaal: 0 };
  }
}

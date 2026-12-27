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
const MAANDEN = "januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december";

/** Datums, jaartallen en de oude waarde ("in plaats van X", "was X") tellen niet mee bij het vergelijken. */
const zonderDatumsEnOud = (t: string) =>
  t.replace(new RegExp(`\\b\\d{1,2} (${MAANDEN})\\b`, "gi"), " ")
    .replace(/\b20\d\d\b/g, " ")
    .replace(/(in plaats van|\bwas|\btegen|\beerder|\(\s*:)\s+(€\s*)?\d[\d.,]*/gi, " ")
    .replace(/\d[\d.,]*( euro| procent|%)? eerder\b/gi, " ");

/** PEIL haalt de aankondiging weg zodra de wijziging definitief is ingevoerd. De bewaarde zin mag dan alleen blijven staan als hij
 *  niets onzekers zegt en de waarde die nu geldt er letterlijk in staat (bij "van X naar Y": in Y). Anders niet tonen. */
export function zinKloptNog(zin: string, titel: string, waarde: string): boolean {
  const alles = `${titel}. ${zin}`;
  if (ONZEKER.test(alles)) return false;
  const nu = new Set(getallenIn(zonderDatumsEnOud(waarde)));
  if (!nu.size) return false;
  const bevat = (t: string) => [...getallenIn(zonderDatumsEnOud(t))].some((g) => nu.has(g));
  // Een punt tussen cijfers (4.439) is geen zinseinde. "tot en met" is een einddatum, geen nieuwe waarde.
  const naar = [...alles.matchAll(/\bvan\b(?:[^.]|\.(?=\d))*?\d(?:[^.]|\.(?=\d))*?\b(?:naar|tot(?! en met))\b((?:[^.]|\.(?=\d))*)/gi)];
  return naar.length ? naar.some((m) => bevat(m[1])) : bevat(alles);
}

/** Een zin die alleen oudere jaren noemt dan de ingangsdatum hoort bij een eerdere wijziging. */
const vanDitJaar = (zin: string, datum: string) => {
  const jaren = (zin.match(/\b20\d\d\b/g) || []).map(Number);
  return !jaren.length || Math.max(...jaren) >= Number(datum.slice(0, 4));
};

/** Ingegaan in de laatste 30 dagen en vastgesteld, of null. */
export function ingegaanUit(p: Ruw, vandaag: string, zinnen: Zinnen, nieuws: NieuwsPerParameter): Aankondiging | null {
  const recent = (d: string) => ISO.test(d) && d <= vandaag && dagNr(vandaag) - dagNr(d) < DAGEN_NA_INGANG;
  const a = p.aangekondigd;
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
  if (!z?.zin || !titel || z.zin.trim().toUpperCase() === GEEN_ZIN || !vanDitJaar(`${titel} ${z.zin}`, van) || !zinKloptNog(z.zin, titel, String(p.waarde_weergave || ""))) return null;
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
      const al = ingegaanUit(p, d, zinnen, nieuws);
      if (al) return [al];
      const a = p.aangekondigd?.omschrijving ? naarAankondiging(p, zinnen, nieuws) : null;
      // Vanaf de ingangsdatum zelf is het niet meer "toekomstig".
      return a && a.omschrijving && (a.datum === null || a.datum > d) ? [a] : [];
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

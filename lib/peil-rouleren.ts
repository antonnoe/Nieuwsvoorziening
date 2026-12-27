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

/** Past `a` naast wat er al staat: geen dubbel onderwerp, geen twee keer dezelfde tool, hooguit één "In discussie". */
const past = (a: Aankondiging, rij: Aankondiging[]) =>
  !rij.some((b) => familie(b.id) === familie(a.id) || b.tools.some((t) => a.tools.some((u) => u.naam === t.naam)) || (discussie(b) && discussie(a)));

/** Verdeelt de voorraad over dagen; elk onderwerp komt precies één keer per ronde aan de beurt (de laatste dag wordt aangevuld). */
export function dagen(voorraad: Aankondiging[], perDag: number): Aankondiging[][] {
  const over = [...voorraad];
  const uit: Aankondiging[][] = [];
  while (over.length) {
    const dag: Aankondiging[] = [];
    for (let i = 0; i < over.length && dag.length < perDag; ) (past(over[i], dag) ? dag.push(...over.splice(i, 1)) : i++);
    uit.push(dag);
  }
  // Aanvullen van achter naar voren, zodat de volgende dag (het begin van de ronde) niet hetzelfde toont.
  for (const dag of uit) for (let i = voorraad.length - 1; i >= 0 && dag.length < perDag; i--) if (past(voorraad[i], dag)) dag.push(voorraad[i]);
  return uit;
}

export function kiesWisselend(parameters: Ruw[], vandaag: string, max: number, zinnen: Zinnen = new Map(), nieuws: NieuwsPerParameter = new Map(), versNieuws: Set<string> = new Set()): Aankondiging[] {
  if (max < 1 || !Array.isArray(parameters)) return [];
  const alle = parameters.filter((p) => p && p.id && p.naam && peilRaaktNlInFrankrijk(String(p.id))).flatMap((p) => {
    try {
      const al = ingegaanUit(p, vandaag, zinnen, nieuws);
      if (al) return [al];
      const a = p.aangekondigd?.omschrijving ? naarAankondiging(p, zinnen, nieuws) : null;
      // Vanaf de ingangsdatum zelf is het niet meer "toekomstig".
      return a && a.omschrijving && (a.datum === null || a.datum > vandaag) ? [a] : [];
    } catch {
      return []; // een kapot item laat de rest staan
    }
  });
  alle.sort((a, b) => (a.datum || "9999").localeCompare(b.datum || "9999") || a.id.localeCompare(b.id));
  const dichtbij = alle.filter((a) => a.inDiscussie || (a.datum !== null && dagNr(a.datum) - dagNr(vandaag) <= DAGEN_VOORUIT));
  const ver = alle.filter((a) => !dichtbij.includes(a));
  const dag = dagNr(vandaag);
  // Eerste plek: een onderwerp waarover de laatste 7 dagen nieuws was (bij meer dan één wisselt ook dat).
  const inNieuws = dichtbij.filter((a) => versNieuws.has(a.id));
  const eerst = inNieuws.length ? [inNieuws[dag % inNieuws.length]] : [];
  // De ronde hangt niet af van welk nieuwsonderwerp vandaag voorop staat.
  const rest = dichtbij.filter((a) => !inNieuws.includes(a) && (!inNieuws.length || inNieuws.some((n) => past(a, [n]))));
  const perDag = max - eerst.length;
  const ronde = perDag > 0 ? dagen(rest, perDag) : [];
  const uit = [...eerst];
  for (const a of ronde.length ? ronde[dag % ronde.length] : []) if (past(a, uit)) uit.push(a);
  // Viel er iets af naast het nieuwsonderwerp, dan aanvullen; daarna pas verder weg liggende wijzigingen.
  for (const a of [...[...rest].reverse(), ...ver]) if (uit.length < max && !uit.includes(a) && past(a, uit)) uit.push(a);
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

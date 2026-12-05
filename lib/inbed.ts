// Inbedvenster /inbed (28-11-2026): drie tabs voor in een iframe op Nederlanders.fr (NING) en andere eigen sites.
// Nieuws en Overheid komen uit de eigen opslag; "NL'ers in FR" uit lib/netwerk.ts (eigen netwerk: Infofrankrijk en verenigingen).
import type { Opslag, OpgeslagenBericht } from "@/lib/motor/opslag";
import { soortVan } from "@/lib/motor/opslag";
import { BASIS_URL, TZ, veiligeUrl } from "@/lib/site";
import { OVERHEID_THEMA_NAAM } from "@/lib/motor/types";
import { laadNetwerk } from "@/lib/netwerk";
import { herstelKop } from "@/lib/motor/kopcorrectie";
import { afzenderNaam } from "@/lib/afzenders";
import { activiteitVoorbij, activiteitsDatum, datumActiviteit, datumTegel } from "@/lib/inbed-datum";
import { THEMA_CATEGORIE, kiesBeelden } from "@/lib/inbed-beeld";
import { laadUitlegIds, type BerichtVoorUitleg } from "@/lib/uitleg";

export const TABS = ["nieuws", "overheid", "nlfr"] as const;
export type Tab = (typeof TABS)[number];
export const TAB_NAAM: Record<Tab, string> = { nieuws: "Nieuws", overheid: "Overheid", nlfr: "NL'ers in FR" };
export const AANTAL = 15;
export const NLFR_TEGELS = ["infofrankrijk", "verenigingen"];
export const NLFR_CACHE_MS = 15 * 60_000;
export const NLFR_TIMEOUT_MS = 8000;
export const NLFR_FOUT = "Even niet beschikbaar.";
/** Tab Overheid: de 20 nieuwste korten en de berichten met soort overheid, gemengd; zoveel items tonen we hooguit. */
export const OVERHEID_KORTEN = 20;
export const OVERHEID_MAX = 35;
export const LEEG = "Er is nu geen nieuws in dit onderdeel.";
/** Hoeveel berichten we ophalen om na het filteren op soort er AANTAL over te houden. */
const RUIM = 200;

export const leesTab = (t?: string | null): Tab => ((TABS as readonly string[]).includes(String(t)) ? (t as Tab) : "nieuws");

export interface InbedItem {
  sleutel: string; titel: string; samenvatting: string; url: string;
  /** Moment waarop het bericht binnenkwam (ISO): bepaalt de volgorde (nieuwste bovenaan). */
  datum: string;
  /** Onderregel: "Afzender · Thema" (zonder afzender alleen het thema). */
  label: string;
  beeld?: string | null;
  /** Datumregel boven de kop; bij een activiteit de datum van de activiteit. */
  datumTekst?: string; datumVandaag?: boolean;
  /** Categorie van de beeldbank voor de tekeningkeuze. */
  categorie?: string; nederlanders?: boolean;
  /** Korte naam van de afzender (alleen overheid), voor de rubricering per dienst. */
  afzender?: string;
  /** Het bericht krijgt op de berichtpagina een uitlegblok (France Politique): "· met uitleg" in de onderregel. */
  metUitleg?: boolean;
}

/** Zelfde voorwaarde als de berichtpagina (`laadUitleg`), met één registeraanvraag voor de hele lijst. */
export const uitlegVoor = (lijst: OpgeslagenBericht[]) => laadUitlegIds(lijst.map((b): BerichtVoorUitleg => ({ id: b.id, categorie: b.categorie, kop: b.kop, samenvatting: b.samenvatting, bronnen: b.bronnen, gepubliceerdOp: b.gepubliceerdOp })));
/** Onderregel met, als het bericht uitleg heeft, "· met uitleg" erachter. */
export const metUitlegRegel = (label: string, metUitleg?: boolean) => (metUitleg ? [label, "met uitleg"].filter(Boolean).join(" · ") : label);

export const onderregel = (afzender: string | null | undefined, thema: string | null | undefined) => [afzenderNaam(afzender), thema].filter(Boolean).join(" · ");

/** Zet de datumregel en kiest een tekening voor elke tegel zonder beeld. Verlopen activiteiten zijn al eerder weggefilterd. */
export function werkAf(items: InbedItem[], nu = Date.now()): InbedItem[] {
  const beelden = kiesBeelden(items.map((i) => ({ kop: i.titel, samenvatting: i.samenvatting, categorie: i.categorie || "algemeen", beeld: i.beeld, nederlanders: i.nederlanders })));
  return items.map((i, n) => {
    const d = i.datumTekst ? { tekst: i.datumTekst, vandaag: !!i.datumVandaag } : datumTegel(i.datum, nu);
    return { ...i, titel: herstelKop(i.titel), samenvatting: herstelKop(i.samenvatting), beeld: beelden[n], datumTekst: d?.tekst, datumVandaag: d?.vandaag ?? false };
  });
}

/** Gepubliceerd, zichtbaar (niet weg), kanaal actueel aan, juiste soort, nieuwste eerst. */
export function filterBerichten(lijst: OpgeslagenBericht[], soort: "pers" | "overheid"): OpgeslagenBericht[] {
  return lijst
    .filter((b) => b.status === "gepubliceerd" && b.redactie !== "weg" && (b.kanalen ? b.kanalen.actueel !== false : true) && soortVan(b) === soort)
    .sort((a, b) => b.gepubliceerdOp.localeCompare(a.gepubliceerdOp))
    .slice(0, AANTAL);
}

const uitBericht = (b: OpgeslagenBericht, categorieNaam: (c: string) => string, uitleg?: Set<string>): InbedItem => ({
  sleutel: b.id, titel: b.kop, samenvatting: b.samenvatting, url: `${BASIS_URL}/bericht/${b.id}`, datum: b.gepubliceerdOp,
  // Pers: alleen het thema (nooit een krantennaam); overheid: de afzender (de overheidsinstelling) en het thema.
  label: onderregel(soortVan(b) === "overheid" ? b.bronnen[0]?.naam : "", categorieNaam(b.categorie)),
  beeld: b.beeldUrl ? veiligeUrl(b.beeldUrl) : null, categorie: b.categorie,
  afzender: soortVan(b) === "overheid" ? afzenderNaam(b.bronnen[0]?.naam) || undefined : undefined,
  ...(uitleg?.has(b.id) ? { metUitleg: true } : {}),
});

export async function laadBerichtItems(opslag: Opslag | null, soort: "pers" | "overheid", categorieNaam: (c: string) => string, nu = Date.now()): Promise<InbedItem[] | null> {
  if (!opslag) return null;
  try {
    const lijst = await opslag.berichten({ limiet: RUIM, kanaal: "actueel" });
    const getoond = filterBerichten(lijst, soort);
    const uitleg = await uitlegVoor(getoond);
    return werkAf(getoond.map((b) => uitBericht(b, categorieNaam, uitleg)), nu);
  } catch {
    return null;
  }
}

/**
 * Tab Overheid (28-11-2026): de nieuwste relevante, niet weggehaalde overheidskorten (link naar de officiële pagina) en de gepubliceerde
 * berichten met soort overheid, gemengd op datum. Een kort waarvan de url al als bron onder een getoond bericht staat, valt af.
 * Faalt (of ontbreekt) de tabel van de korten, dan blijven de berichten; faalt het lezen van de berichten, dan blijven de korten;
 * faalt beide, dan null.
 */
export async function laadOverheidItems(opslag: Opslag | null, categorieNaam: (c: string) => string, nu = Date.now()): Promise<InbedItem[] | null> {
  if (!opslag) return null;
  let berichten: OpgeslagenBericht[] | null = null;
  let korten: Awaited<ReturnType<Opslag["overheidKortLijst"]>> | null = null;
  try {
    berichten = filterBerichten(await opslag.berichten({ limiet: RUIM, kanaal: "actueel" }), "overheid");
  } catch { /* alleen de korten */ }
  try {
    korten = await opslag.overheidKortLijst({ limiet: OVERHEID_KORTEN });
  } catch { /* alleen de berichten */ }
  if (berichten === null && korten === null) return null;
  const bronUrls = new Set((berichten || []).flatMap((b) => b.bronnen.map((x) => x.url)));
  const uitleg = await uitlegVoor(berichten || []);
  const uitBerichten: InbedItem[] = (berichten || []).map((b) => uitBericht(b, categorieNaam, uitleg));
  const uitKorten: InbedItem[] = [];
  for (const k of korten || []) {
    const url = veiligeUrl(k.itemUrl);
    if (!url || k.redactie === "weg" || !k.relevant || bronUrls.has(k.itemUrl)) continue;
    uitKorten.push({ sleutel: `kort-${k.id}`, titel: k.titel, samenvatting: k.samenvatting, url, datum: k.datum, label: onderregel(k.bronNaam, k.thema ? OVERHEID_THEMA_NAAM[k.thema] : ""), categorie: k.thema ? THEMA_CATEGORIE[k.thema] : "algemeen", afzender: afzenderNaam(k.bronNaam) || undefined });
  }
  return werkAf([...uitBerichten, ...uitKorten].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, OVERHEID_MAX), nu);
}

let nlfrCache: { op: number; items: InbedItem[] } | null = null;
export const wisNlfrCache = () => { nlfrCache = null; };

/** Tabblad "NL'ers in FR": de rubrieken Infofrankrijk en verenigingen uit lib/netwerk.ts (sinds 28-11-2026 niet meer uit nlfr-menu). */
export async function laadNlfr(fetchFn: typeof fetch = fetch, nu = Date.now()): Promise<InbedItem[] | null> {
  if (nlfrCache && nu - nlfrCache.op < NLFR_CACHE_MS) return nlfrCache.items;
  const lev = await laadNetwerk(fetchFn, nu);
  if (!lev) return nlfrCache ? nlfrCache.items : null;
  const items: InbedItem[] = [];
  for (const t of lev.tegels) {
    if (!NLFR_TEGELS.includes(t.soort)) continue;
    for (const a of t.artikelen) {
      const url = veiligeUrl(a.url);
      if (!url || !a.titel) continue;
      const vereniging = t.soort === "verenigingen";
      // Verenigingsagenda: de datum van de activiteit zelf; een verlopen activiteit verdwijnt.
      const act = vereniging ? activiteitsDatum(a.titel, a.summary, a.bronMeta.datum, nu) : null;
      if (act !== null && activiteitVoorbij(act, nu)) continue;
      const d = act !== null ? datumActiviteit(act, nu) : null;
      items.push({
        sleutel: url, titel: a.titel, url, samenvatting: a.summary, label: onderregel(a.bronMeta.naam, vereniging ? "Verenigingsleven" : "Artikel"), datum: a.bronMeta.datum,
        categorie: vereniging ? "toerisme en evenementen" : "algemeen", nederlanders: vereniging, ...(d ? { datumTekst: d.tekst, datumVandaag: d.vandaag } : {}),
      });
    }
  }
  items.sort((a, b) => b.datum.localeCompare(a.datum));
  const uit = werkAf(items.slice(0, AANTAL), nu);
  nlfrCache = { op: nu, items: uit };
  return uit;
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("nl-NL", { timeZone: TZ, ...o });
/** "Bijgewerkt"-tekst uit een echte tijd: vandaag 14.46 uur, anders 27 november 14.46 uur. */
export function bijgewerktTekst(iso: string | undefined, nu = Date.now()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const tijd = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d).replace(":", ".");
  const dag = (x: Date) => fmt({ year: "numeric", month: "numeric", day: "numeric" }).format(x);
  return dag(d) === dag(new Date(nu)) ? `Bijgewerkt vandaag ${tijd} uur` : `Bijgewerkt ${fmt({ day: "numeric", month: "long" }).format(d)} ${tijd} uur`;
}

export const datumItem = (iso: string) => (iso && !Number.isNaN(new Date(iso).getTime()) ? fmt({ day: "numeric", month: "long" }).format(new Date(iso)) : "");

/** Tijd van de laatste geslaagde oogstrun (klaarOp is gezet); een lopende of afgebroken run telt niet. */
export async function laadBijgewerkt(opslag: Opslag | null): Promise<string | undefined> {
  if (!opslag) return undefined;
  try {
    const run = await opslag.laatsteRun();
    return run?.klaarOp || undefined;
  } catch {
    return undefined;
  }
}

/** Rubricering naar dienst (Overheid): de afzenders met het aantal berichten, de dienst met de meeste eerst; leeg bij minder dan twee diensten. */
export function overheidDiensten(items: InbedItem[]): { naam: string; aantal: number }[] {
  const t = new Map<string, number>();
  for (const i of items) if (i.afzender) t.set(i.afzender, (t.get(i.afzender) || 0) + 1);
  const lijst = [...t].map(([naam, aantal]) => ({ naam, aantal })).sort((a, b) => b.aantal - a.aantal || a.naam.localeCompare(b.naam));
  return lijst.length >= 2 ? lijst : [];
}

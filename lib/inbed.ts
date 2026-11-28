// Inbedvenster /inbed (28-11-2026): drie tabs voor in een iframe op Nederlanders.fr (NING) en andere eigen sites.
// Nieuws en Overheid komen uit de eigen opslag; "NL'ers in FR" uit lib/netwerk.ts (eigen netwerk: Infofrankrijk en verenigingen).
import type { Opslag, OpgeslagenBericht } from "@/lib/motor/opslag";
import { soortVan } from "@/lib/motor/opslag";
import { BASIS_URL, TZ, veiligeUrl } from "@/lib/site";
import { OVERHEID_THEMA_NAAM } from "@/lib/motor/types";
import { laadNetwerk } from "@/lib/netwerk";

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

export interface InbedItem { sleutel: string; titel: string; samenvatting: string; url: string; datum: string; label: string; beeld?: string | null }

/** Gepubliceerd, zichtbaar (niet weg), kanaal actueel aan, juiste soort, nieuwste eerst. */
export function filterBerichten(lijst: OpgeslagenBericht[], soort: "pers" | "overheid"): OpgeslagenBericht[] {
  return lijst
    .filter((b) => b.status === "gepubliceerd" && b.redactie !== "weg" && (b.kanalen ? b.kanalen.actueel !== false : true) && soortVan(b) === soort)
    .sort((a, b) => b.gepubliceerdOp.localeCompare(a.gepubliceerdOp))
    .slice(0, AANTAL);
}

export async function laadBerichtItems(opslag: Opslag | null, soort: "pers" | "overheid", categorieNaam: (c: string) => string): Promise<InbedItem[] | null> {
  if (!opslag) return null;
  try {
    const lijst = await opslag.berichten({ limiet: RUIM, kanaal: "actueel" });
    return filterBerichten(lijst, soort).map((b) => ({
      sleutel: b.id, titel: b.kop, samenvatting: b.samenvatting, url: `${BASIS_URL}/bericht/${b.id}`, datum: b.gepubliceerdOp, label: categorieNaam(b.categorie), beeld: b.beeldUrl ? veiligeUrl(b.beeldUrl) : null,
    }));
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
export async function laadOverheidItems(opslag: Opslag | null, categorieNaam: (c: string) => string): Promise<InbedItem[] | null> {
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
  const uitBerichten: InbedItem[] = (berichten || []).map((b) => ({
    sleutel: b.id, titel: b.kop, samenvatting: b.samenvatting, url: `${BASIS_URL}/bericht/${b.id}`, datum: b.gepubliceerdOp, label: categorieNaam(b.categorie), beeld: b.beeldUrl ? veiligeUrl(b.beeldUrl) : null,
  }));
  const uitKorten: InbedItem[] = [];
  for (const k of korten || []) {
    const url = veiligeUrl(k.itemUrl);
    if (!url || k.redactie === "weg" || !k.relevant || bronUrls.has(k.itemUrl)) continue;
    uitKorten.push({ sleutel: `kort-${k.id}`, titel: k.titel, samenvatting: k.samenvatting, url, datum: k.datum, label: [k.bronNaam, k.thema ? OVERHEID_THEMA_NAAM[k.thema] : ""].filter(Boolean).join(" · ") });
  }
  return [...uitBerichten, ...uitKorten].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, OVERHEID_MAX);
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
      items.push({ sleutel: url, titel: a.titel, url, samenvatting: a.summary, label: a.bronMeta.naam, datum: a.bronMeta.datum });
    }
  }
  items.sort((a, b) => b.datum.localeCompare(a.datum));
  const uit = items.slice(0, AANTAL);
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

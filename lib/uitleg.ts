// Koppeling met France Politique (versie 1, T4): het blok "Uitleg" onder een politiek bericht.
// ÉÉN plek voor de hele koppeling: register ophalen en valideren, matchen, link bouwen.
// Regels: precisie boven bereik; geen model en geen AI tijdens het renderen; geen geldige bestemming = geen blok;
// valt France Politique uit of verandert het schema, dan is er geen blok en werkt al het andere gewoon door.
import type { Categorie } from "./motor/types";

/** Basis van de nieuwssite voor de link (zelfde tabblad, France Politique staat onder /politiek via een rewrite). */
export const FP_BASIS_URL = (process.env.FP_BASIS_URL || "https://nieuws.infofrankrijk.com").replace(/\/+$/, "");
/** Het contextregister van France Politique (alleen lezen). */
export const FP_REGISTER_URL = process.env.FP_REGISTER_URL || "https://france-politique.vercel.app/api/v1/context";
export const FP_PAD = "/politiek";
export const FP_TIMEOUT_MS = 3000;
/** Vers: 5 minuten, zodat een registerwijziging binnen hooguit 10 minuten zichtbaar is. Bij uitval mag de laatste goede stand nog zo lang gebruikt worden, daarna geen blok meer. */
export const FP_VERS_MS = 5 * 60 * 1000;
export const FP_VERLOOP_MS = 24 * 60 * 60 * 1000;
/** Na een mislukte poging een tijd niet opnieuw proberen, zodat een storing de pagina niet met 3 seconden per bezoek vertraagt. */
export const FP_RUST_NA_FOUT_MS = 60 * 1000;
export const SCHEMA_VERSIE = 1;
/** Hoofdschakelaar (regie 04-12-2026): staat aan sinds /politiek live is (04-12-2026, T3); noodstop met FP_UITLEG_AAN=0. */
export const UITLEG_AAN = process.env.FP_UITLEG_AAN !== "0";

export type UitlegType = "dossier" | "instituut" | "begrip";
// Rangorde (05-12-2026): dossier, dan begrip, dan instelling. Een instelling wordt in een bericht vaak alleen als plaats van handeling genoemd ("overleg in de Senaat").
const RANG: Record<UitlegType, number> = { dossier: 0, begrip: 1, instituut: 2 };

export interface UitlegItem {
  id: string;
  titel: string;
  type: UitlegType;
  fr: string[];
  nl: string[];
  bestemming: string;
  /** Optioneel: korte Nederlandse zin over de stand van het dossier (alleen bij type dossier, hooguit 120 tekens). */
  stand?: string;
  /** Optioneel (France Politique, 04-12-2026): ISO-datum (JJJJ-MM-DD) van de laatste stap in het dossier. Zonder of ongeldig veld: niets. */
  laatsteStapDatum?: string;
}
export const STAND_MAX = 120;

// ---- Validatie ------------------------------------------------------------------------------------------
const TOEGESTANE_BESTEMMING = /^\/[A-Za-z0-9_\-./%]*(#[A-Za-z0-9_\-./%]*)?$/;
const lijstTermen = (x: unknown): string[] | null =>
  Array.isArray(x) && x.every((t) => typeof t === "string") ? (x as string[]).map((t) => t.trim()).filter(Boolean) : null;

/** Een bestemming is alleen geldig als het een relatief pad is (geen schema, geen host, geen "//", geen "..", geen query). */
export function geldigeBestemming(b: unknown): b is string {
  return typeof b === "string" && b.length <= 200 && TOEGESTANE_BESTEMMING.test(b) && !b.startsWith("//") && !b.includes("..");
}

/** Valideert het register. Onbekend of gewijzigd schema (versie, ontbrekende items) geeft null; een ongeldig item wordt overgeslagen,
 *  een inactief item telt niet mee. Nooit een uitzondering. */
export function valideerRegister(json: unknown): UitlegItem[] | null {
  if (!json || typeof json !== "object") return null;
  const r = json as Record<string, unknown>;
  if (r.version !== SCHEMA_VERSIE || !Array.isArray(r.items)) return null;
  const uit: UitlegItem[] = [];
  const gezien = new Set<string>();
  for (const x of r.items) {
    if (!x || typeof x !== "object") continue;
    const i = x as Record<string, unknown>;
    if (i.actief !== true) continue;
    if (typeof i.id !== "string" || !i.id || typeof i.titel !== "string" || !i.titel.trim()) continue;
    if (i.type !== "dossier" && i.type !== "instituut" && i.type !== "begrip") continue;
    const h = i.herkenningstermen as Record<string, unknown> | null;
    if (!h || typeof h !== "object") continue;
    const fr = lijstTermen(h.fr);
    const nl = lijstTermen(h.nl);
    if (!fr || !nl || fr.length + nl.length === 0) continue;
    if (!geldigeBestemming(i.bestemming)) continue;
    if (gezien.has(i.id)) continue;
    gezien.add(i.id);
    const stand = i.type === "dossier" && typeof i.stand === "string" && i.stand.trim() && i.stand.trim().length <= STAND_MAX ? i.stand.trim() : undefined;
    const stap = i.type === "dossier" && typeof i.laatsteStapDatum === "string" && /^\d{4}-\d{2}-\d{2}/.test(i.laatsteStapDatum.trim()) && !Number.isNaN(Date.parse(i.laatsteStapDatum.trim())) ? i.laatsteStapDatum.trim() : undefined;
    uit.push({ id: i.id, titel: i.titel.trim(), type: i.type, fr, nl, bestemming: i.bestemming, ...(stand ? { stand } : {}), ...(stap ? { laatsteStapDatum: stap } : {}) });
  }
  return uit;
}

// ---- Register ophalen met timeout, cache en laatste goede stand --------------------------------------------
interface Stand { items: UitlegItem[]; opgehaaldOp: number }
let laatsteGoede: Stand | null = null;
let rustTot = 0;

/** Alleen voor tests. */
export function wisRegisterGeheugen() { laatsteGoede = null; rustTot = 0; }

/** Geeft de actieve items, of null (geen blok). Faalt nooit. `haal` is voor tests. */
export async function laadRegister(opt: { nu?: number; haal?: typeof fetch } = {}): Promise<UitlegItem[] | null> {
  const nu = opt.nu ?? Date.now();
  const bruikbaar = (): UitlegItem[] | null => (laatsteGoede && nu - laatsteGoede.opgehaaldOp < FP_VERLOOP_MS ? laatsteGoede.items : null);
  if (laatsteGoede && nu - laatsteGoede.opgehaaldOp < FP_VERS_MS) return laatsteGoede.items;
  if (nu < rustTot) return bruikbaar();
  try {
    const haal = opt.haal ?? fetch;
    const res = await haal(FP_REGISTER_URL, {
      signal: AbortSignal.timeout(FP_TIMEOUT_MS),
      headers: { accept: "application/json" },
      // Bewust GEEN Next data cache: die overleeft deploys (revalidate 3600 hield een oud register tot een uur vast, ook na een nieuwe deploy).
      // De geheugenstand hierboven (5 min vers, 24 uur als vangnet) is de enige cache.
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const items = valideerRegister(await res.json());
    if (!items) throw new Error("schema niet herkend");
    laatsteGoede = { items, opgehaaldOp: nu };
    rustTot = 0;
    return items;
  } catch {
    rustTot = nu + FP_RUST_NA_FOUT_MS;
    return bruikbaar();
  }
}

// ---- Matching ---------------------------------------------------------------------------------------------
/** Hoofdletter-, accent- en apostrofongevoelig; spaties samengevoegd. */
export function normaliseer(s: string): string {
  return s
    .normalize("NFD").replace(/\p{M}+/gu, "")
    .replace(/[’‘`´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Term op woordgrenzen: ervoor en erna geen letter of cijfer ("49.3" matcht dus niet in "149.35"). */
export function termKomtVoor(tekstGenormaliseerd: string, term: string): boolean {
  const t = normaliseer(term);
  if (!t) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc(t)}(?![\\p{L}\\p{N}])`, "u").test(tekstGenormaliseerd);
}

// Buitenlandse politiek (30-12-2026, akkoord opdrachtgever): "premier van Israël" kreeg via "premier ministre d'Israël" in de bronkop de uitleg
// over de FRANSE premier. Zo'n vermelding (ambt, verkiezing of instelling met een ander land erbij) wordt vóór het matchen weggehaald; een
// Franse vermelding in hetzelfde bericht telt gewoon mee.
const AMBT = "(?:president(?:e|s)?|premiere? ministre|premier|senaat|senat|assemblee nationale|nationale vergadering|presidentsverkiezing(?:en)?|elections? presidentielles?|presidentielles?|motie van wantrouwen|wantrouwensmotie|motions? de censure|cohabitation|wet(?:ten)?|lois?)";
const LAND = "(?:israel|duitsland|allemagne|belgie|belgique|nederland|pays-bas|luxemburg|luxembourg|verenigd koninkrijk|royaume-uni|groot-brittannie|grande-bretagne|engeland|ierland|irlande|italie|spanje|espagne|portugal|zwitserland|suisse|oostenrijk|autriche|polen|pologne|hongarije|hongrie|tsjechie|slowakije|slovaquie|roemenie|roumanie|bulgarije|bulgarie|griekenland|grece|turkije|turquie|oekraine|ukraine|rusland|russie|denemarken|danemark|zweden|suede|noorwegen|norvege|finland|finlande|servie|serbie|kroatie|croatie|vs|verenigde staten|etats-unis|amerika|amerique|canada|quebec|mexico|mexique|brazilie|bresil|argentinie|argentine|venezuela|colombia|colombie|chili|china|chine|japan|japon|zuid-korea|coree du sud|india|inde|pakistan|iran|irak|syrie|libanon|liban|egypte|marokko|maroc|algerije|algerie|tunesie|tunisie|senegal|mali|niger|kameroen|cameroun|ivoorkust|cote d'ivoire|australie|taiwan)";
const LAND_NL = "(?:israelische?|duitse?|belgische?|nederlandse?|luxemburgse?|britse?|engelse?|ierse?|italiaanse?|spaanse?|portugese?|zwitserse?|oostenrijkse?|poolse?|hongaarse?|tsjechische?|slowaakse?|roemeense?|bulgaarse?|griekse?|turkse?|oekraiense?|russische?|deense?|zweedse?|noorse?|finse?|servische?|kroatische?|amerikaanse?|canadese?|mexicaanse?|braziliaanse?|argentijnse?|venezolaanse?|colombiaanse?|chileense?|chinese?|japanse?|zuid-koreaanse?|indiase?|pakistaanse?|iraanse?|iraakse?|syrische?|libanese?|egyptische?|marokkaanse?|algerijnse?|tunesische?|senegalese?|malinese?|australische?|taiwanese?)";
const LAND_FR = "(?:israelien|allemand|belge|neerlandais|luxembourgeois|britannique|anglais|irlandais|italien|espagnol|portugais|suisse|autrichien|polonais|hongrois|tcheque|slovaque|roumain|bulgare|grec|turc|ukrainien|russe|danois|suedois|norvegien|finlandais|serbe|croate|americain|canadien|quebecois|mexicain|bresilien|argentin|venezuelien|colombien|chilien|chinois|japonais|sud-coreen|indien|pakistanais|iranien|irakien|syrien|libanais|egyptien|marocain|algerien|tunisien|senegalais|malien|ivoirien|camerounais|australien|taiwanais)(?:ne|e)?s?";
const BUITENLAND = [
  new RegExp(`(?<![\\p{L}\\p{N}])${AMBT} (?:van |in |d'|du |des |de l'|de la |de |en |au |aux )(?:de |het )?${LAND}(?![\\p{L}\\p{N}])`, "gu"),
  new RegExp(`(?<![\\p{L}\\p{N}])${LAND_NL} ${AMBT}(?![\\p{L}\\p{N}])`, "gu"),
  new RegExp(`(?<![\\p{L}\\p{N}])${AMBT} ${LAND_FR}(?![\\p{L}\\p{N}])`, "gu"),
];
/** Haalt vermeldingen van buitenlandse ambten, verkiezingen en instellingen uit genormaliseerde tekst. */
export const zonderBuitenland = (genormaliseerd: string) => BUITENLAND.reduce((t, r) => t.replace(r, " | "), genormaliseerd);

export interface BerichtVoorUitleg {
  id: string;
  categorie: Categorie | string;
  kop: string;
  samenvatting: string;
  bronnen: { origineleKop?: string }[];
  /** ISO-datum van plaatsing; nodig voor "sinds dit bericht is de stand veranderd". */
  gepubliceerdOp?: string;
}
export interface Treffer { item: UitlegItem; term: string }

/** De beste treffer, of null. Dossier gaat voor begrip, begrip voor instituut; daarbinnen de langste term,
 *  dan de volgorde van het register. Gezocht wordt in kop, samenvatting en de (Franse) bronkoppen, niet in de lopende tekst.
 *  Categorie politiek: alle soorten. Andere categorieën (besluit 08-12-2026): alleen dossier of begrip, nooit een instituut
 *  (een Senaat of president wordt buiten de politiek vaak alleen als plaats van handeling genoemd). */
export function kiesUitleg(b: BerichtVoorUitleg, items: UitlegItem[] | null | undefined): Treffer | null {
  if (!items || items.length === 0) return null;
  if (b.categorie !== "politiek") items = items.filter((i) => i.type !== "instituut");
  if (items.length === 0) return null;
  const eigen = zonderBuitenland(normaliseer([b.kop, b.samenvatting].join(" \n ")));
  const koppen = b.bronnen.map((x) => zonderBuitenland(normaliseer(x.origineleKop || ""))).filter(Boolean);
  // Een begrip of instelling die alleen in bronkoppen staat, telt pas als minstens de helft van de koppen die term noemt (16-12-2026:
  // één losse kop over de présidentielle gaf bij de kernreactoren uitleg over de presidentsverkiezingen). Een dossierterm is specifiek genoeg.
  const telt = (item: UitlegItem, term: string) => {
    if (termKomtVoor(eigen, term)) return true;
    if (item.type === "dossier") return koppen.some((k) => termKomtVoor(k, term));
    const raak = koppen.filter((k) => [...item.fr, ...item.nl].some((t) => termKomtVoor(k, t))).length;
    return raak * 2 >= koppen.length && koppen.some((k) => termKomtVoor(k, term));
  };
  let beste: { t: Treffer; rang: number; lengte: number; volgorde: number } | null = null;
  items.forEach((item, volgorde) => {
    let langste = "";
    for (const term of [...item.fr, ...item.nl]) if (term.length > langste.length && telt(item, term)) langste = term;
    if (!langste) return;
    const kandidaat = { t: { item, term: langste }, rang: RANG[item.type], lengte: normaliseer(langste).length, volgorde };
    if (!beste || kandidaat.rang < beste.rang || (kandidaat.rang === beste.rang && (kandidaat.lengte > beste.lengte || (kandidaat.lengte === beste.lengte && kandidaat.volgorde < beste.volgorde)))) beste = kandidaat;
  });
  return beste ? (beste as { t: Treffer }).t : null;
}

// ---- Link en teksten ---------------------------------------------------------------------------------------
const BERICHT_ID = /^[A-Za-z0-9-]{1,64}$/;
/** https://nieuws.infofrankrijk.com/politiek<pad>?bericht=<id>[#anker]. Het register geeft ook bestemmingen als "/#instituties/president":
 *  de query komt dan vóór het anker, anders valt hij weg. Een ongeldig bericht-id of bestemming geeft null (geen blok). */
export function uitlegLink(bestemming: string, berichtId: string, basis = FP_BASIS_URL): string | null {
  if (!geldigeBestemming(bestemming) || !BERICHT_ID.test(berichtId)) return null;
  const [pad, anker] = bestemming.split("#");
  return `${basis}${FP_PAD}${pad === "/" ? "" : pad}?bericht=${encodeURIComponent(berichtId)}${anker !== undefined ? `#${anker}` : ""}`;
}

export interface UitlegWeergave { href: string; kop: string; sub: string; stand?: string; /** true als het dossier later een nieuwe stap kreeg dan de publicatiedatum van het bericht */ ingehaald?: boolean }
export const INGEHAALD_UITLEG = "Sinds dit bericht is de stand veranderd.";
export const INGEHAALD_LET_OP = "Let op: sinds dit bericht is de stand veranderd. Zie de uitleg onderaan.";

/** Het dossier kreeg een stap na de publicatie van het bericht (vergelijking op kalenderdag, Europe/Amsterdam; dezelfde dag telt niet). Zonder datum of veld: false. */
export function standIngehaald(item: UitlegItem, gepubliceerdOp: string | undefined): boolean {
  if (item.type !== "dossier" || !item.laatsteStapDatum || !gepubliceerdOp) return false;
  const stap = Date.parse(item.laatsteStapDatum.length === 10 ? `${item.laatsteStapDatum}T12:00:00Z` : item.laatsteStapDatum);
  const pub = Date.parse(gepubliceerdOp);
  if (Number.isNaN(stap) || Number.isNaN(pub)) return false;
  const dag = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(new Date(t));
  return dag(stap) > dag(pub);
}
/** Teksten per soort bestemming; de titel komt uit het register, de rest is vast. */
export function uitlegTekst(item: UitlegItem): { kop: string; sub: string; stand?: string } {
  if (item.type === "dossier") return { kop: "Hoe het parlement over dit wetsdossier beslist, en wie wat stemde", sub: `Waar het dossier "${item.titel}" nu staat, de stemming per fractie en wat de fracties er zelf over zeiden.`, ...(item.stand ? { stand: item.stand } : {}) };
  if (item.type === "instituut") return { kop: `${item.titel}: wat het is en hoe het werkt`, sub: "Achtergrond bij de instelling die in dit bericht wordt genoemd." };
  return { kop: `${item.titel}: wat het betekent`, sub: "Uitleg van een begrip dat in dit bericht voorkomt." };
}
export const UITLEG_KNOP = "Lees de uitleg";
export const UITLEG_VOET = "Door France Politique. Een staatsrechtelijke duiding, nooit een politieke mening.";

/** Alles wat de pagina nodig heeft, of null (dan geen blok). Faalt nooit. */
export async function laadUitleg(b: BerichtVoorUitleg, opt: { haal?: typeof fetch; nu?: number; aan?: boolean } = {}): Promise<UitlegWeergave | null> {
  if (!(opt.aan ?? UITLEG_AAN)) return null;
  try {
    const items = await laadRegister(opt);
    const t = kiesUitleg(b, items);
    if (!t) return null;
    const href = uitlegLink(t.item.bestemming, b.id);
    if (!href) return null;
    return { href, ...uitlegTekst(t.item), ...(standIngehaald(t.item, b.gepubliceerdOp) ? { ingehaald: true } : {}) };
  } catch {
    return null;
  }
}

/** Welke berichten krijgen een uitlegblok? EXACT dezelfde logica als `laadUitleg` (aan-schakelaar, `kiesUitleg`, geldige link),
 *  maar het register wordt één keer per aanroep geladen, niet per bericht. Voor het label "Met uitleg" op kaarten en in /inbed.
 *  Zonder berichten wordt het register niet eens opgehaald. Zonder register of bij storing: lege set. Faalt nooit. */
export async function laadUitlegIds(berichten: BerichtVoorUitleg[], opt: { haal?: typeof fetch; nu?: number; aan?: boolean } = {}): Promise<Set<string>> {
  return new Set((await laadUitlegLinks(berichten, opt)).keys());
}
/** De uitleglink per bericht-id, voor het veld `uitleg` in de publieke API (nlfr-v2 en infofrankrijk-next). Zelfde logica, faalt nooit. */
export interface UitlegLinkPubliek { titel: string; type: UitlegType; url: string }
export async function laadUitlegLinks(berichten: BerichtVoorUitleg[], opt: { haal?: typeof fetch; nu?: number; aan?: boolean } = {}): Promise<Map<string, UitlegLinkPubliek>> {
  const uit = new Map<string, UitlegLinkPubliek>();
  try {
    if (!(opt.aan ?? UITLEG_AAN)) return uit;
    if (berichten.length === 0) return uit;
    const items = await laadRegister(opt);
    if (!items) return uit;
    for (const b of berichten) {
      const t = kiesUitleg(b, items);
      const url = t && uitlegLink(t.item.bestemming, b.id);
      if (t && url) uit.set(b.id, { titel: t.item.titel, type: t.item.type, url });
    }
  } catch { /* geen label */ }
  return uit;
}
/** Tekst en link van het label "Met uitleg"; de link gaat naar het uitlegblok op de berichtpagina. */
export const MET_UITLEG = "Met uitleg";
export const metUitlegHref = (id: string) => `/bericht/${id}#uitleg`;
export const TEASER_POLITIEK = "Bij berichten met het label Met uitleg vindt u de staatsrechtelijke achtergrond: wie beslist, hoe er per fractie is gestemd en waar een wet nu staat.";
export const TEASER_LINK = "Alle wetsdossiers";

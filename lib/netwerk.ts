// Rubrieken van het eigen netwerk (28-11-2026): "Laatste updates op Infofrankrijk" en "Nederlandse verenigingen".
// Verhuisd uit nlfr-menu (lib/feeds.js, lib/verenigingen.js, lib/uitsluitlijst.js, lib/tegels.js; daar alleen gelezen),
// zodat het tabblad "NL'ers in FR" van /inbed en de Nieuws-tab van Infopoche niet meer van de oude motor afhangen.
// Geen opslag en geen model: de vier feeds worden live gelezen, gezeefd en 15 minuten in het geheugen gehouden.
// Bij een storing blijft de laatste goede stand staan; valt een losse bron weg, dan tellen de andere.
import { leesFeed } from "@/lib/motor/feeds";
import type { Bron } from "@/lib/motor/types";
import { veiligeUrl } from "@/lib/site";

export const INFOFRANKRIJK_LABEL = "Laatste updates op Infofrankrijk";
export const VERENIGINGEN_LABEL = "Nederlandse verenigingen";
export const VENSTER_INFOFRANKRIJK_DAGEN = 14;
export const VENSTER_VERENIGINGEN_DAGEN = 21;
export const MAX_INFOFRANKRIJK = 12;
export const MAX_VERENIGINGEN = 20;
export const NETWERK_CACHE_MS = 15 * 60_000;
export const NETWERK_TIMEOUT_MS = 9000;
const UA = "Nieuwsvoorziening/1.0 (+https://nieuws.infofrankrijk.com)";

export type NetwerkSoort = "infofrankrijk" | "verenigingen";
export interface NetwerkBron {
  id: string;
  naam: string;
  feed: string;
  soort: NetwerkSoort;
  type: "rss" | "json-verenigingen";
  vensterDagen: number;
  /** Licentie niet vastgesteld: alleen kop, korte aanhef en link. */
  alleenAanhef?: boolean;
}

/** De bronnen zoals in nlfr-menu/bronnen.json (stand 28-11-2026). */
export const NETWERK_BRONNEN: NetwerkBron[] = [
  { id: "infofrankrijk", naam: "Infofrankrijk", feed: "https://infofrankrijk.com/feed/", soort: "infofrankrijk", type: "rss", vensterDagen: 14 },
  { id: "verenigingen-kalender", naam: "NL-verenigingen in Frankrijk", feed: "https://antonnoe.github.io/verenigingen-kalender/data/nieuws.json", soort: "verenigingen", type: "json-verenigingen", vensterDagen: 30 },
  { id: "nihb", naam: "NIHB, Nederlanders in het Buitenland", feed: "https://www.nihb.nl/feed/", soort: "verenigingen", type: "rss", vensterDagen: 30, alleenAanhef: true },
  { id: "stichting-goed", naam: "Stichting GOED", feed: "https://www.stichtinggoed.nl/feed/", soort: "verenigingen", type: "rss", vensterDagen: 30, alleenAanhef: true },
];

export interface NetwerkItem {
  soort: NetwerkSoort;
  bron: string;
  titel: string;
  url: string;
  datum: string;
  samenvatting: string;
  type: NetwerkBron["type"];
  alleenAanhef?: boolean;
}

// ---- Tekst ------------------------------------------------------------------
export const normaliseer = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DAG = 86_400_000;

/** Lange streep wordt komma (huisregel); het WordPress-slot "Het bericht ... verscheen eerst op ..." gaat eraf. */
export function schoon(s: string): string {
  return String(s || "")
    .replace(/\s*Het bericht\s.+?\sverscheen eerst op\s.+$/i, "")
    .replace(/\s*The post\s.+?\sappeared first on\s.+$/i, "")
    .replace(/\s*\[(?:&hellip;|…|\.\.\.)\]\s*$/, "…")
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2")
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export function eersteZin(tekst: string, max = 150): string {
  const s = String(tekst || "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  const punt = s.search(/[.!?](\s|$)/);
  let zin = punt > -1 ? s.slice(0, punt + 1) : s;
  if (zin.length > max) zin = `${zin.slice(0, max - 1).trimEnd()}…`;
  return zin;
}

// ---- Verenigingenzeef (uit nlfr-menu lib/verenigingen.js) ----------------------
const MAANDEN: Record<string, number> = {
  januari: 1, februari: 2, maart: 3, april: 4, mei: 5, juni: 6, juli: 7, augustus: 8, september: 9, oktober: 10, november: 11, december: 12,
  janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12,
};
const MP = Object.keys(MAANDEN).join("|");
const DATUM_RE = new RegExp(`\\b(\\d{1,2})\\s*(?:e|de|ste)?\\s+(${MP})\\b(?:\\s+(\\d{4}))?`, "gi");
const REEKS_RE = new RegExp(`\\b(\\d{1,2})\\s*(?:t\\/m|tot en met|tot|[-–—])\\s*(\\d{1,2})\\s+(${MP})\\b(?:\\s+(\\d{4}))?`, "gi");

function jaarBijAnker(dag: number, maand: number, ankerMs: number): number {
  const j = new Date(ankerMs).getUTCFullYear();
  let beste: number | null = null;
  for (const jaar of [j - 1, j, j + 1]) {
    const k = Date.UTC(jaar, maand - 1, dag);
    if (beste === null || Math.abs(k - ankerMs) < Math.abs(beste - ankerMs)) beste = k;
  }
  return beste as number;
}

export function datumsIn(tekst: string, ankerMs: number): number[] {
  const n = normaliseer(tekst);
  const uit: number[] = [];
  for (const re of [DATUM_RE, REEKS_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(n)) !== null) {
      const reeks = re === REEKS_RE;
      const dag = Number(m[1]);
      const maand = MAANDEN[reeks ? m[3] : m[2]];
      const jaar = reeks ? m[4] : m[3];
      if (!maand || dag < 1 || dag > 31) continue;
      uit.push(jaar ? Date.UTC(Number(jaar), maand - 1, dag) : jaarBijAnker(dag, maand, ankerMs));
      if (reeks) {
        const dag2 = Number(m[2]);
        if (dag2 >= 1 && dag2 <= 31) uit.push(jaar ? Date.UTC(Number(jaar), maand - 1, dag2) : jaarBijAnker(dag2, maand, ankerMs));
      }
    }
  }
  return uit;
}

/** De activiteit is voorbij als de laatste genoemde datum (hele dag) verstreken is. Geen datum herkend: niet verstreken. */
export function verstreken(titel: string, samenvatting: string, nu: number, ankerMs: number): boolean {
  const datums = datumsIn(`${titel || ""} ${samenvatting || ""}`, Number.isFinite(ankerMs) ? ankerMs : nu);
  if (!datums.length) return false;
  return Math.max(...datums) + DAG <= nu;
}

const GLUE_KOP = /([A-ZÀ-ÞŸ]{3,})([A-ZÀ-ÞŸ][a-zà-ÿœ]+)/g;
const GLUE_LEESTEKEN = /([.!?,;:])([A-ZÀ-ÞŸ])/g;
export const herstelSpaties = (t: string) => String(t || "").replace(GLUE_KOP, "$1 $2").replace(GLUE_LEESTEKEN, "$1 $2");
export const bevatRestGlue = (t: string) => /[A-ZÀ-ÞŸ]{4,}[a-zà-ÿœ]/.test(String(t || ""));

export function afgekapt(zin: string): string | null {
  const s = String(zin || "").trim();
  if (!s) return null;
  const kaal = s.replace(/(?:…|\.{3,}|\s)+$/, "");
  if (/:$/.test(kaal)) return "eindigt op een dubbele punt";
  const laatste = kaal.split(/\s+/).pop() || "";
  if (/^[A-ZÀ-ÞŸ]\.?$/.test(laatste)) return "eindigt op een losse hoofdletter";
  if (/\.$/.test(kaal) && /^[a-zà-ÿ]{1,4}\.$/.test(laatste)) return "eindigt op een afkorting";
  if (/\.$/.test(kaal) && /^([a-zà-ÿ]\.){2,}$/.test(laatste)) return "eindigt op een afkorting";
  if (!/[a-zà-ÿ]{3,}/i.test(kaal)) return "bevat geen leesbare zin";
  return null;
}

export function kortAf(zin: string, max = 150): string {
  const s = String(zin || "").trim();
  if (s.length <= max) return s;
  const knip = s.slice(0, max);
  const spatie = knip.lastIndexOf(" ");
  let uit = (spatie > 40 ? knip.slice(0, spatie) : knip).replace(/[\s,;:–—-]+$/, "");
  uit = uit.replace(/\s+[A-ZÀ-ÞŸ]\.?$/, "");
  return `${uit}…`;
}

/** Teaser onder de titel; leeg betekent alleen de titel tonen (liever niet dan half). */
export function teaser(samenvatting: string, max = 150): string {
  const hersteld = herstelSpaties(samenvatting);
  if (!hersteld.trim() || bevatRestGlue(hersteld)) return "";
  const vol = eersteZin(hersteld, Number.MAX_SAFE_INTEGER);
  if (afgekapt(vol)) return "";
  return kortAf(vol, max);
}

/** Concurrerende platforms en sociale netwerken: het hele bericht valt weg (nlfr-menu lib/uitsluitlijst.js). */
export const CONCURRENTEN = ["goedinfrankrijk.fr", "frankrijkactueel.nl"];
export const SOCIALE_NETWERKEN = ["facebook.com", "facebook", "fb.me", "fb.com", "messenger.com"];
export function uitgesloten(titel: string, samenvatting: string, url: string): string | null {
  const n = normaliseer(`${titel} ${samenvatting} ${url}`);
  const t = CONCURRENTEN.find((x) => n.includes(x)) || SOCIALE_NETWERKEN.find((x) => n.includes(x));
  return t ? `genoemd: ${t}` : null;
}

/** Commerciële zelfpromotie in de kop (alleen voor de verzamelfeed van de verenigingenkalender). */
export const VERENIGING_UIT = [
  "multiservices", "multiservice", "klusje", "klusjes", "klusbedrijf", "reparatie", "reparaties", "dienst aangeboden", "diensten aangeboden",
  "te koop", "tarief", "tarieven", "offerte", "aanbieding", "aangeboden", "zzp", "factuur", "btw", "prijslijst", "handyman", "aannemer", "klussen",
  "schilder", "loodgieter", "verhuizing", "korting", "actieprijs",
];
export const verenigingDoorlaat = (titel: string) => !VERENIGING_UIT.some((w) => normaliseer(titel).includes(w));

// ---- Lezen ------------------------------------------------------------------
export function leesVerenigingenJson(json: unknown, bron: NetwerkBron): NetwerkItem[] {
  const lijst = json && typeof json === "object" && Array.isArray((json as { items?: unknown }).items) ? (json as { items: Record<string, unknown>[] }).items : [];
  const uit: NetwerkItem[] = [];
  for (const it of lijst) {
    const titel = schoon(String(it.titel || it.title || ""));
    const url = veiligeUrl(String(it.link || it.url || ""));
    const t = Date.parse(String(it.datum || it.date || ""));
    if (!titel || !url || !Number.isFinite(t)) continue;
    uit.push({ soort: bron.soort, bron: String(it.bron_naam || it.bron || bron.naam), titel, url, datum: new Date(t).toISOString(), samenvatting: schoon(String(it.excerpt || it.samenvatting || "")).slice(0, 400), type: bron.type });
  }
  return uit;
}

export function leesRss(xml: string, bron: NetwerkBron, nu: number): NetwerkItem[] {
  const b = { id: bron.id, naam: bron.naam, feed: bron.feed, domein: "", taal: "nl", land: "NL", groep: "nl_vl_pers", regime: "pers", status: "ACTIVE", prioriteit: 3, frankrijkFilter: false, vensterUren: bron.vensterDagen * 24 } as unknown as Bron;
  return leesFeed(xml, b, nu).map((i) => ({ soort: bron.soort, bron: bron.naam, titel: schoon(i.titel), url: veiligeUrl(i.url) || "", datum: i.gepubliceerdOp, samenvatting: schoon(i.samenvatting).slice(0, 400), type: bron.type, alleenAanhef: bron.alleenAanhef })).filter((i) => i.url && i.titel);
}

/** Zeef per bron: datumvenster, uitsluiting, zelfpromotie en verstreken activiteiten (alleen verenigingen), dubbele koppen weg. */
export function zeefItems(items: NetwerkItem[], bron: NetwerkBron, nu: number): NetwerkItem[] {
  const gezien = new Set<string>();
  const uit: NetwerkItem[] = [];
  for (const i of items) {
    const t = Date.parse(i.datum);
    if (!Number.isFinite(t) || t > nu + DAG || t < nu - bron.vensterDagen * DAG) continue;
    if (bron.soort === "verenigingen") {
      if (bron.type === "json-verenigingen" && !verenigingDoorlaat(i.titel)) continue;
      if (uitgesloten(i.titel, i.samenvatting, i.url)) continue;
      if (verstreken(i.titel, i.samenvatting, nu, t)) continue;
    }
    const sleutel = normaliseer(i.titel).replace(/\s+/g, " ").trim();
    if (!sleutel || gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    uit.push(bron.type === "json-verenigingen" ? { ...i, samenvatting: herstelSpaties(i.samenvatting) } : i);
  }
  return uit;
}

export async function haalBron(bron: NetwerkBron, fetchFn: typeof fetch = fetch, nu = Date.now()): Promise<NetwerkItem[] | null> {
  try {
    const r = await fetchFn(bron.feed, { signal: AbortSignal.timeout(NETWERK_TIMEOUT_MS), headers: { "user-agent": UA, accept: bron.type === "rss" ? "application/rss+xml, application/xml, text/xml, */*" : "application/json" } });
    if (!r.ok) return null;
    const ruw = bron.type === "json-verenigingen" ? leesVerenigingenJson(await r.json(), bron) : leesRss(await r.text(), bron, nu);
    return zeefItems(ruw, bron, nu);
  } catch {
    return null;
  }
}

// ---- Tegels (zelfde vorm als nlfr-menu /api/actueel, plus de teksten van /api/actueel-tekst) -----------------
export interface NetwerkArtikel { id: string; url: string; soort: NetwerkSoort; titel: string; summary: string; bronMeta: { naam: string; datum: string }; bronAantal: 1 }
export interface NetwerkTegel { soort: NetwerkSoort; id: NetwerkSoort; thema: NetwerkSoort; label: string; accent: "groen"; badge: string; hot: false; artikelen: NetwerkArtikel[] }
export interface NetwerkTekst { tekst: string; bronnen: { naam: string; titel: string; url: string; datum: string }[] }
export interface NetwerkLevering { bijgewerkt: string; tegels: NetwerkTegel[]; artikelen: Record<string, NetwerkTekst> }

export function bouwLevering(items: NetwerkItem[], nu = Date.now()): NetwerkLevering {
  const nieuwste = (a: NetwerkItem, b: NetwerkItem) => b.datum.localeCompare(a.datum);
  const vers = (dagen: number) => (i: NetwerkItem) => Date.parse(i.datum) >= nu - dagen * DAG;
  const info = items.filter((i) => i.soort === "infofrankrijk").filter(vers(VENSTER_INFOFRANKRIJK_DAGEN)).sort(nieuwste).slice(0, MAX_INFOFRANKRIJK);
  const ver = items.filter((i) => i.soort === "verenigingen").filter(vers(VENSTER_VERENIGINGEN_DAGEN)).sort(nieuwste).slice(0, MAX_VERENIGINGEN);
  const tegels: NetwerkTegel[] = [];
  const artikelen: Record<string, NetwerkTekst> = {};
  const maak = (soort: NetwerkSoort, label: string, badge: string, lijst: NetwerkItem[]) => {
    if (!lijst.length) return;
    const arts = lijst.map((i) => {
      const id = `${soort === "infofrankrijk" ? "if" : "ver"}-${i.url}`;
      const summary = soort === "infofrankrijk" ? eersteZin(i.samenvatting) || i.titel : teaser(i.samenvatting);
      const tekst = i.alleenAanhef ? teaser(i.samenvatting) : i.samenvatting;
      artikelen[`${soort}/${id}`] = { tekst, bronnen: [{ naam: i.bron, titel: i.titel, url: i.url, datum: i.datum }] };
      return { id, url: i.url, soort, titel: i.titel, summary, bronMeta: { naam: i.bron, datum: i.datum }, bronAantal: 1 as const };
    });
    tegels.push({ soort, id: soort, thema: soort, label, accent: "groen", badge, hot: false, artikelen: arts });
  };
  maak("infofrankrijk", INFOFRANKRIJK_LABEL, "Infofrankrijk", info);
  maak("verenigingen", VERENIGINGEN_LABEL, "Uit de feed", ver);
  return { bijgewerkt: new Date(nu).toISOString(), tegels, artikelen };
}

let cache: { op: number; levering: NetwerkLevering } | null = null;
export const wisNetwerkCache = () => { cache = null; };

/** Alle bronnen live; een bron die faalt telt niet mee. Faalt alles, dan de laatste goede stand, anders null. */
export async function laadNetwerk(fetchFn: typeof fetch = fetch, nu = Date.now(), bronnen = NETWERK_BRONNEN): Promise<NetwerkLevering | null> {
  if (cache && nu - cache.op < NETWERK_CACHE_MS) return cache.levering;
  const per = await Promise.all(bronnen.map((b) => haalBron(b, fetchFn, nu)));
  if (per.every((x) => x === null)) return cache ? cache.levering : null;
  const levering = bouwLevering(per.flatMap((x) => x || []), nu);
  cache = { op: nu, levering };
  return levering;
}

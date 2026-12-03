// Radar (besluit opdrachtgever 28-11-2026, keuze A). HARDE REGEL: The Connexion is UITSLUITEND een onderwerpsignaal.
// Het wordt nooit als bron gebruikt: niet in bronnen, bronnenblok, nv_bron_items, clustering, synthese-invoer,
// artikelophaling, beeld of enige publicatie. Geen tekst, structuur, citaten of beeld wordt overgenomen of vertaald.
//
// Van de nieuws-sitemap (die in hun robots.txt staat) lezen we per url alleen: loc, news:publication_date en news:title.
// De artikelpagina's worden NIET opgehaald. Hooguit één aanvraag per run, timeout 10 s, faalt netjes.
// Het model krijgt alleen titels (nooit artikeltekst). Een signaal wordt gekoppeld aan een Franse overheidsbron uit onze
// eigen opslag (nv_bron_items); nooit een verzonnen url. Wat hier uitkomt is alleen zichtbaar voor de redactie
// (GET/POST /api/redactie); publieke API's, RSS en pagina's tonen niets van de radar.
import { haalJson, type ModelClient } from "./ai";
import { modelGoedkoop, CONNEXION_SITEMAP_URL, kaleHost, isVerbodenBron } from "./config";
import { laadBronnenLijst, actieveRadarBronnen } from "./bronnenlijst";
import { leesFeed } from "./feeds";
import { hashId, normaliseer } from "./tekst";
import { isKanttekeningItem } from "./kanttekening";
import { HUISEIGENAREN_LIJST_TEKST, raaktHuiseigenaren } from "./huiseigenaren";
import type { Bron, BronItem, BronRij, RadarBron, RadarCategorie, RadarNieuw, RadarRij, RadarStatus, UitsluitRegel } from "./types";
import { RADAR_CATEGORIEEN } from "./types";
import type { Opslag, OpgeslagenBericht } from "./opslag";

/** De eerste radarbron (The Connexion); de lijst met radarbronnen staat in de tabel nv_bronnen (zie bronnenlijst.ts). */
export const RADAR_SITEMAP_URL = CONNEXION_SITEMAP_URL;
export const RADAR_VENSTER_DAGEN = 3;
export const RADAR_BRONNEN_DAGEN = 14;
export const RADAR_BEWAAR_DAGEN = 30;
export const RADAR_TIMEOUT_MS = 10_000;
export const RADAR_BATCH = 20;
export const RADAR_MAX_SELECTIE_AANROEPEN = 3;
export const RADAR_MAX_BEVESTIG_AANROEPEN = 10;
/** Modelstap voor de overheidsbron (zonder trefwoordvoorselectie): hooguit 10 aanroepen per run, over de laatste 60 overheidsitems. */
export const RADAR_MAX_BRONKEUZE_AANROEPEN = 10;
export const RADAR_BRONKEUZE_ITEMS = 60;
/** Terugval persbronnen: items van de laatste 3 dagen, hooguit 30 kandidaten per tip, hooguit 10 modelaanroepen per run. */
export const RADAR_PERS_DAGEN = 3;
/** Persvenster per tip (03-12-2026): van `signaal_datum` min 5 dagen tot nu, hooguit 14 dagen terug (niet meer "de laatste 3 dagen vanaf nu"). */
export const RADAR_PERS_VOOR_SIGNAAL_DAGEN = 5;
export const RADAR_PERS_MAX_DAGEN = 14;
export const RADAR_PERS_KANDIDATEN = 30;
/** Franse vulwoorden die als los zoekwoord niets zeggen (losse woorden uit de zoektermen, sinds 01-12-2026). */
const FR_STOP = new Set(["les", "des", "une", "est", "pour", "par", "sur", "dans", "avec", "aux", "du", "de", "la", "le", "et", "en", "au", "qui", "que", "ses", "son", "nouveau", "nouvelle", "nouvelles", "nouveaux", "france", "francais", "francaise"]);
/** Opdracht om bij een Nederlandse werktitel Franse zoektermen te maken (alleen als de tip er geen heeft, zoals bij het herkoppelen). */
export const SYSTEEM_RADAR_ZOEKTERMEN = `Je krijgt een kort Nederlands onderwerp uit het nieuws over Frankrijk. Geef 3 tot 6 korte Franse zoektermen (1 tot 3 woorden) zoals Franse kranten ze in een kop zouden gebruiken. Antwoord uitsluitend met JSON: {"zoektermen": ["...", "..."]}.`;
export const RADAR_MAX_PERSKEUZE_AANROEPEN = 10;
/** Eenmalige herkoppeling van open tips met status "handmatige broncheck vereist": alleen tips beoordeeld vóór dit moment, hooguit 20 per run. */
// 01-12-2026: opnieuw gezet zodat de open tips zonder bron één keer de verbeterde persbronnenzoektocht (Franse zoektermen, losse kernwoorden) krijgen.
// 03-12-2026: opnieuw gezet (moment van deploy) zodat alle open tips zonder bron één keer opnieuw zoeken met het persvenster rond de signaaldatum; maximum 100.
export const RADAR_HERKOPPEL_VOOR = "2026-12-03T05:36:00.000Z";
export const RADAR_HERKOPPEL_MAX = 100;
/** Tijdbudget voor de hele radarstap; daarna stopt ze netjes (de rest komt in de volgende run). */
export const RADAR_BUDGET_MS = 90_000;
export const GEEN_BRON_TEKST = "Primaire bron niet beschikbaar — handmatige controle vereist";
export const SIGNAAL_BRON_NAAM = "The Connexion";
/** Weergavenaam van een signaalbron per domein (alleen voor de redactie, in signaalVan). Onbekend domein: de kale hostnaam. */
const SIGNAAL_NAMEN: [string, string][] = [["connexionfrance.com", "The Connexion"], ["frankrijkactueel.nl", "Frankrijk Actueel"]];
export function signaalBronNaam(url: string | null | undefined): string {
  const h = kaleHost(url);
  if (!h) return SIGNAAL_BRON_NAAM;
  return SIGNAAL_NAMEN.find(([d]) => h === d || h.endsWith(`.${d}`))?.[1] ?? h;
}

// ---- 1. Sitemap lezen ----------------------------------------------------------------------------------

export interface SitemapItem {
  url: string;
  datum: string; // ISO
  titel: string;
}

const NAMEN: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026" };
const ontkoppel = (t: string) =>
  t.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (m, d, h, n) => {
    try {
      if (d) return String.fromCodePoint(Number(d));
      if (h) return String.fromCodePoint(Number.parseInt(h, 16));
      return NAMEN[String(n).toLowerCase()] ?? m;
    } catch {
      return m;
    }
  });
/** CDATA uitpakken en HTML-entiteiten decoderen (een tweede ronde voor dubbel gecodeerde titels); er worden geen tags weggehaald. */
function dekode(t: string): string {
  let s = String(t || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = ontkoppel(s);
  if (/&(?:#\d+|#x[\da-f]+|amp|lt|gt|quot|apos);/i.test(s)) s = ontkoppel(s);
  return s.replace(/\s+/g, " ").trim();
}

/** Leest alleen loc, news:publication_date en news:title per <url>. Items zonder alle drie vallen af. */
export function parseSitemap(xml: string): SitemapItem[] {
  const uit: SitemapItem[] = [];
  const blokken = String(xml || "").match(/<url\b[^>]*>[\s\S]*?<\/url>/gi) || [];
  for (const b of blokken) {
    const veld = (naam: string) => {
      const m = b.match(new RegExp(`<${naam}\\b[^>]*>([\\s\\S]*?)</${naam}>`, "i"));
      return m ? dekode(m[1]) : "";
    };
    const url = veld("loc");
    const datumRuw = veld("news:publication_date");
    const titel = veld("news:title");
    const t = Date.parse(datumRuw);
    if (!/^https?:\/\//i.test(url) || !titel || !Number.isFinite(t)) continue;
    uit.push({ url, datum: new Date(t).toISOString(), titel });
  }
  return uit;
}

/** Leest een nieuwssitemap of, als dat niets oplevert, een RSS- of Atom-feed: alleen url, datum en titel (nooit tekst). */
export function parseRadarTekst(xml: string): SitemapItem[] {
  const uitSitemap = parseSitemap(xml);
  if (uitSitemap.length) return uitSitemap;
  const dummy: Bron = { id: "radar", naam: "radar", feed: "", domein: "", taal: "en", land: "FR", groep: "buitenlandse_pers", regime: "pers", status: "ACTIVE", prioriteit: 3, frankrijkFilter: false, vensterUren: 72 };
  return leesFeed(xml, dummy).map((i) => ({ url: i.url, datum: i.gepubliceerdOp, titel: i.titel }));
}

/** Eén aanvraag per radarbron, timeout 10 s; faalt netjes (geeft een foutmelding in plaats van te gooien). */
export async function leesSitemap(fetchFn: typeof fetch = fetch, url: string = RADAR_SITEMAP_URL): Promise<{ items: SitemapItem[]; fout?: string }> {
  try {
    const r = await fetchFn(url, {
      signal: AbortSignal.timeout(RADAR_TIMEOUT_MS),
      headers: { "user-agent": "Mozilla/5.0 (compatible; Nieuwsvoorziening/1.0; +https://nieuws.infofrankrijk.com/werkwijze)", accept: "application/xml,text/xml,application/rss+xml,application/atom+xml" },
    });
    if (!r.ok) return { items: [], fout: `HTTP ${r.status}` };
    return { items: parseRadarTekst(await r.text()) };
  } catch (e) {
    return { items: [], fout: (e instanceof Error ? e.message : String(e)).slice(0, 160) };
  }
}

// ---- 2. Filter -------------------------------------------------------------------------------------------

/**
 * Uitsluitlijst (op titel, hoofdletterongevoelig). Reguliere expressies; \b is een woordgrens.
 * Eerst de onderwerpen die de doelgroep (EU-burgers, huiseigenaren, verhuurders, gepensioneerden) niet raken,
 * dan pure human-interest, opinie, lifestyle, sport, recepten en reistips.
 */
export const RADAR_UITSLUIT: { reden: string; patroon: RegExp }[] = [
  { reden: "brexit", patroon: /\bbrexit\b|\bpost-brexit\b|withdrawal agreement/i },
  { reden: "uk/brits", patroon: /\bUK\b|\bU\.K\.|\bbrit(?:ish|ons?|s|ain)\b|\bengland\b|\benglish\b|\bscot(?:land|tish)\b|\bwelsh\b|\banglo-/i },
  { reden: "visa voor niet-eu", patroon: /\bvisas?\b|\bnon-eu\b|\bthird[- ]country\b/i },
  { reden: "verblijfskaart voor britten", patroon: /carte de s[ée]jour|titre de s[ée]jour|residen(?:cy|ce) (?:card|permit|rules)/i },
  { reden: "90/180-dagenregel", patroon: /\b90\s*(?:\/|-|days? (?:in|out of))\s*180\b|\b90-day rule\b|\b180-day\b/i },
  { reden: "ees/etias", patroon: /\bEES\b|\bETIAS\b|entry[/ -]exit system|travel authori[sz]ation/i },
  { reden: "britse rijbewijzen", patroon: /driving licen[cs]e|permis de conduire britannique/i },
  { reden: "uk-pensioenen", patroon: /state pension|\bWASPI\b|\bS1 form\b|\bSERPS\b/i },
  { reden: "brits-franse verdragen", patroon: /le touquet|\btreaty\b.*\b(?:france|uk|britain)\b|\b(?:france|uk|britain)\b.*\btreaty\b|channel (?:crossing|tunnel deal)|small boats?/i },
  { reden: "human interest/opinie", patroon: /\bopinion\b|\bcolumn\b|\beditorial\b|\bletters?\b|\bobituary\b|\bin memoriam\b|\bmy (?:life|story)\b|\bmeet the\b|\bheart-?warming\b|\bviral\b|\bcelebrity\b|\bcouple (?:who|from)\b/i },
  { reden: "lifestyle/recept/reizen", patroon: /\brecipes?\b|\bcooking\b|\bwines?\b|\bvineyards?\b|\blifestyle\b|\bhow to make\b|\bbest (?:places|villages|beaches|restaurants)\b|\bthings to do\b|\btravel tips?\b|\bweekend (?:in|break)\b|\bholiday (?:ideas|tips)\b|\bhoroscope\b|\bfashion\b/i },
  // Nederlandstalige tipgevers (frankrijkactueel.nl): dezelfde uitsluitingen in het Nederlands.
  { reden: "brexit/britten (nl)", patroon: /\bbrits(?:e|en)?\b|\bbritten\b|\bverenigd koninkrijk\b|\bengelse?\b/i },
  { reden: "visum/ees/etias (nl)", patroon: /\bvisum\b|\bvisa\b|\bverblijfsvergunning voor (?:britten|niet-eu)|\b90[ -]?(?:\/|-|dagen)[ -]?180\b/i },
  { reden: "human interest/opinie (nl)", patroon: /\bopinie\b|\bcolumn\b|\bin memoriam\b|\bhoroscoop\b|\bmijn (?:leven|verhaal)\b|\bhartverwarmend\b|\bbekende nederlander\b/i },
  { reden: "lifestyle/recept/reizen (nl)", patroon: /\brecept(?:en)?\b|\bkoken\b|\bwijnen?\b|\bwijngaarden?\b|\blifestyle\b|\bmooiste (?:dorpjes|stranden|plekken)\b|\bvakantietips?\b|\breistips?\b|\bweekendje\b|\bwat te doen in\b/i },
  { reden: "sport (nl)", patroon: /\bvoetbal\b|\bwielrennen\b|\bwielrenner\b|\btour de france\b|\btennis\b|\bolympische\b|\bformule 1\b|\bhandbal\b|\bbasketbal\b|\bmarathon\b/i },
  { reden: "sport", patroon: /\brugby\b|\bfootball\b|\bsoccer\b|\bligue 1\b|\btour de france\b|\bcycling\b|\btennis\b|\broland[- ]garros\b|\bolympics?\b|\bparalympics?\b|\bformula (?:1|one)\b|\bgolf\b|\bmarathon\b|\bhandball\b|\bbasketball\b|\bsailing race\b/i },
];

/** Geeft de reden van uitsluiting, of null als de titel door het filter komt. Zonder lijst geldt de standaardlijst. */
export function uitgesloten(titel: string, lijst: { reden: string; patroon: RegExp }[] = RADAR_UITSLUIT): string | null {
  for (const u of lijst) if (u.patroon.test(titel)) return u.reden;
  return null;
}

/** De uitsluitlijst van een radarbron: de eigen regels (ongeldige vallen af) of, zonder eigen regels, de standaardlijst. */
export function uitsluitLijstVan(regels: UitsluitRegel[] | null | undefined): { reden: string; patroon: RegExp }[] {
  if (!Array.isArray(regels) || !regels.length) return RADAR_UITSLUIT;
  const uit: { reden: string; patroon: RegExp }[] = [];
  for (const r of regels) {
    try {
      uit.push({ reden: String(r.reden || "uitgesloten"), patroon: new RegExp(r.patroon, /^[gimsuy]*$/.test(r.vlaggen || "") ? r.vlaggen : "i") });
    } catch {
      /* ongeldige regel: overslaan */
    }
  }
  return uit.length ? uit : RADAR_UITSLUIT;
}

/** Alleen items van de laatste `dagen` dagen, niet in de toekomst, nieuwste eerst, ontdubbeld op url. */
export function binnenVenster<T extends SitemapItem>(items: T[], nu: number, dagen = RADAR_VENSTER_DAGEN): T[] {
  const gezien = new Set<string>();
  return items
    .filter((i) => {
      const t = Date.parse(i.datum);
      return nu - t <= dagen * 86400_000 && t <= nu + 3600_000 && (gezien.has(i.url) ? false : (gezien.add(i.url), true));
    })
    .sort((a, b) => b.datum.localeCompare(a.datum));
}

// ---- 3. Selectie op praktisch belang (goedkoop model, alleen titels) -------------------------------------

export interface Geselecteerd {
  item: SitemapItem;
  werktitel: string;
  categorie: RadarCategorie;
  relevantie: string;
  zoektermen: string[];
}

export const SYSTEEM_RADAR_SELECTIE = `Je bent redacteur van een Nederlandstalige nieuwsdienst voor Nederlanders en Belgen die in Frankrijk wonen: EU-burgers, huiseigenaren, verhuurders, bezitters van een tweede huis en gepensioneerden. Je krijgt een genummerde lijst met titels van berichten (de taal van de titels wisselt: Engels, Frans of Nederlands) en beoordeelt ALLEEN op de titel of een titel praktisch impactnieuws is: een nieuwe of gewijzigde regel, tarief, belasting, premie, subsidie, verplichting, verbod, prijs of procedure die deze lezers concreet raakt. Geen human interest, opinie, lifestyle, sport, recepten, reistips of nieuws dat alleen Britten of niet-EU-burgers raakt.
Voorrang (selecteer deze titels altijd, ook als de titel kort is) hebben onderwerpen die eigenaren van een (tweede) woning in Frankrijk financieel raken: ${HUISEIGENAREN_LIJST_TEKST}.
Categorieën (precies een van): Vastgoed, Belastingen, Zorg, Verkeer, Energie, Consumentenrecht, Overig.
Geef voor elke GESELECTEERDE titel een object en laat alle andere weg:
{"n": <nummer>, "werktitel": "korte feitelijke Nederlandse titel in je eigen woorden, nooit de kop overnemen of vertalen (ook niet als de kop al Nederlands is: formuleer het onderwerp opnieuw), geen onnodige hoofdletters, geen krantennaam", "categorie": "...", "relevantie": "een of twee zinnen: waarom dit Nederlanders en Belgen in Frankrijk raakt", "zoektermen": ["3 tot 6 Franse zoektermen of korte zinnen waarmee je de bijbehorende Franse overheidsmaatregel zou vinden, bijvoorbeeld de naam van de regeling of belasting"]}
Antwoord uitsluitend met een JSON-lijst van die objecten (een lege lijst [] als niets past). Verzin geen feiten die niet in de titel staan.`;

const kopWoorden = (t: string) => new Set(normaliseer(t).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 3));
/** Is de werktitel (vrijwel) de kop van de tipgever? Gelijk na normalisatie, of minstens 80% van de woorden van de kortste komt in de andere voor. */
export function lijktOpKop(werktitel: string, kop: string): boolean {
  const a = kopWoorden(werktitel), b = kopWoorden(kop);
  if (!a.size || !b.size) return false;
  const [klein_, groot] = a.size <= b.size ? [a, b] : [b, a];
  let gelijk = 0;
  for (const w of klein_) if (groot.has(w)) gelijk += 1;
  return klein_.size >= 3 && gelijk / klein_.size >= 0.8;
}

/** Valideert het modelantwoord; onbruikbare objecten vallen af. */
export function leesSelectie(antwoord: string, batch: SitemapItem[], verboden: string[] = []): Geselecteerd[] {
  const blokkeer = ["connexion", "frankrijkactueel", "frankrijk actueel", ...verboden.map((v) => v.toLowerCase().trim()).filter((v) => v.length >= 4)];
  const lijst = haalJson<unknown>(antwoord);
  if (!Array.isArray(lijst)) return [];
  const uit: Geselecteerd[] = [];
  const gezien = new Set<number>();
  for (const x of lijst) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const n = Number(o.n);
    if (!Number.isInteger(n) || n < 1 || n > batch.length || gezien.has(n)) continue;
    const werktitel = typeof o.werktitel === "string" ? o.werktitel.replace(/\s+/g, " ").trim() : "";
    const relevantie = typeof o.relevantie === "string" ? o.relevantie.replace(/\s+/g, " ").trim() : "";
    const zoektermen = (Array.isArray(o.zoektermen) ? o.zoektermen : [])
      .filter((z): z is string => typeof z === "string" && z.trim().length >= 3)
      .map((z) => z.trim().slice(0, 80))
      .slice(0, 6);
    if (werktitel.length < 8 || werktitel.length > 160 || !relevantie || !zoektermen.length) continue;
    // De werktitel gaat als aanwijzing naar de synthese: een kop van een tipgever (ook een Nederlandse) mag daar nooit letterlijk of bijna letterlijk in terechtkomen.
    if (lijktOpKop(werktitel, batch[n - 1].titel)) continue;
    // De signaalbron mag nergens in de tekst voorkomen; de redactie ziet haar alleen in het veld signaalVan.
    if (blokkeer.some((v) => `${werktitel} ${relevantie}`.toLowerCase().includes(v))) continue;
    const categorie = (RADAR_CATEGORIEEN as readonly string[]).includes(String(o.categorie)) ? (o.categorie as RadarCategorie) : "Overig";
    gezien.add(n);
    uit.push({ item: batch[n - 1], werktitel, categorie, relevantie: relevantie.slice(0, 400), zoektermen });
  }
  return uit;
}

// ---- 4. Bronkoppeling: Franse overheid in onze eigen opslag -----------------------------------------------

/** Publieke instellingen buiten .gouv.fr die als primaire bron gelden. */
export const OVERHEID_DOMEINEN = [
  "service-public.fr", "vie-publique.fr", "insee.fr", "ameli.fr", "urssaf.fr", "caf.fr", "lassuranceretraite.fr", "info-retraite.fr",
  "francetravail.fr", "banque-france.fr", "assemblee-nationale.fr", "senat.fr", "conseil-constitutionnel.fr", "conseil-etat.fr",
  "legifrance.gouv.fr", "boss.gouv.fr", "ants.gouv.fr", "msa.fr", "cnav.fr",
];

/** Is dit een .gouv.fr-adres of een publieke instelling uit de lijst? (nooit de signaalbron) */
export function isOverheidsUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (h.includes("connexionfrance")) return false;
    return h === "gouv.fr" || h.endsWith(".gouv.fr") || OVERHEID_DOMEINEN.some((d) => h === d || h.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/** Alleen echte overheidsitems uit de eigen opslag: regime overheid én een toegestaan domein. */
export const overheidKandidaten = (items: BronItem[]): BronItem[] => items.filter((i) => i.regime === "overheid" && isOverheidsUrl(i.url));

const zonder = (t: string) => normaliseer(t).replace(/[^a-z0-9]+/g, " ").trim();

/** Aantal zoektermen dat in de tekst voorkomt (term als hele zin, of alle woorden van de term van 4+ letters). */
export function termTreffers(zoektermen: string[], tekst: string): number {
  const h = ` ${zonder(tekst)} `;
  let n = 0;
  for (const z of zoektermen) {
    const t = zonder(z);
    if (!t) continue;
    if (h.includes(` ${t} `)) { n += 1; continue; }
    const w = t.split(" ").filter((x) => x.length >= 4);
    if (w.length >= 2 && w.every((x) => h.includes(` ${x}`))) n += 1;
    else if (w.length === 1 && t.split(" ").length === 1 && h.includes(` ${w[0]}`)) n += 1;
  }
  return n;
}

const drempelTreffers = (zoektermen: string[]) => Math.max(2, Math.ceil(zoektermen.length * 0.5));

/** Top `max` overheidsitems op trefwoordoverlap (minstens de drempel), beste eerst, bij gelijk nieuwste eerst. */
export function zoekOverheidsItems(zoektermen: string[], kandidaten: BronItem[], max = 5): BronItem[] {
  const drempel = drempelTreffers(zoektermen);
  return kandidaten
    .map((i) => ({ i, n: termTreffers(zoektermen, `${i.titel} ${i.samenvatting}`) }))
    .filter((x) => x.n >= drempel)
    .sort((a, b) => b.n - a.n || b.i.gepubliceerdOp.localeCompare(a.i.gepubliceerdOp))
    .slice(0, max)
    .map((x) => x.i);
}

/** Bestaat het onderwerp al als gepubliceerd bericht? Trefwoordoverlap op kop en samenvatting; geeft het eerste bericht. */
export function zoekBestaandBericht(zoektermen: string[], berichten: Pick<OpgeslagenBericht, "id" | "kop" | "samenvatting" | "status" | "redactie">[]): string | null {
  const drempel = drempelTreffers(zoektermen);
  let beste: { id: string; n: number } | null = null;
  for (const b of berichten) {
    if (b.status !== "gepubliceerd" || b.redactie === "weg") continue;
    const n = termTreffers(zoektermen, `${b.kop} ${b.samenvatting}`);
    if (n >= drempel && (!beste || n > beste.n)) beste = { id: b.id, n };
  }
  return beste?.id ?? null;
}

// ---- Al gepubliceerd? (28-11-2026) ------------------------------------------------------------------------------
// Gemeten: de tip "minimumloon stijgt per 1 december" stond open terwijl bericht 523a0d4d ("Minimumloon in Frankrijk stijgt op
// 1 december ...") al twee dagen live stond. De oude controle vergeleek alleen de Franse zoektermen met de Nederlandse kop, en de
// herkoppeling (stap 2d) controleerde niets. Nu twee controles zonder model: (1) een bron van de tip is al bron van een gepubliceerd
// bericht; (2) de inhoudswoorden van de Nederlandse werktitel staan in kop of samenvatting van een gepubliceerd bericht.

const STOP_NL = new Set(["stijgt", "daalt", "wordt", "worden", "vanaf", "frankrijk", "franse", "frans", "nieuwe", "nieuw", "meer", "minder", "voor", "naar", "door", "over", "tegen", "onder", "tussen", "vanaf", "beschikbaar", "verplicht", "mogelijk", "januari", "februari", "maart", "april", "juni", "juli", "augustus", "september", "oktober", "november", "december"]);
const kaleUrl = (u: string) => String(u || "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");

/** Inhoudswoorden van een Nederlandse werktitel: 5+ letters, geen algemene werkwoorden of maanden. */
export function inhoudsWoorden(titel: string): string[] {
  return [...new Set(zonder(titel).split(" ").filter((w) => w.length >= 5 && !STOP_NL.has(w)))];
}

type GepubliceerdBericht = Pick<OpgeslagenBericht, "id" | "kop" | "samenvatting" | "status" | "redactie"> & { bronnen?: { url: string }[] };

/** Het id van een gepubliceerd bericht over hetzelfde onderwerp als deze tip, of null. */
export function zoekGepubliceerdVoorTip(tip: { werktitel: string; bronUrls: string[] }, berichten: GepubliceerdBericht[]): string | null {
  const live = berichten.filter((b) => b.status === "gepubliceerd" && b.redactie !== "weg");
  const urls = new Set(tip.bronUrls.map(kaleUrl).filter(Boolean));
  if (urls.size) for (const b of live) if ((b.bronnen || []).some((x) => urls.has(kaleUrl(x.url)))) return b.id;
  const woorden = inhoudsWoorden(tip.werktitel);
  if (!woorden.length) return null;
  let beste: { id: string; n: number } | null = null;
  for (const b of live) {
    const h = ` ${zonder(`${b.kop} ${b.samenvatting}`)} `;
    const n = woorden.filter((w) => h.includes(` ${w}`)).length;
    const genoeg = woorden.length === 1 ? n === 1 && woorden[0].length >= 8 : n >= Math.max(2, Math.ceil(woorden.length * 0.75));
    if (genoeg && (!beste || n > beste.n)) beste = { id: b.id, n };
  }
  return beste?.id ?? null;
}

/** Open tips die al als bericht live staan, sluiten (status "al gepubliceerd" met het bericht). Geen model. */
export async function sluitGepubliceerdeTips(o: { opslag: Opslag; nu?: number }): Promise<{ bekeken: number; gesloten: number }> {
  const nu = o.nu ?? Date.now();
  let tips: RadarRij[] = [];
  try { tips = await o.opslag.radarOpen(200); } catch { return { bekeken: 0, gesloten: 0 }; }
  tips = tips.filter((t) => t.status !== "al gepubliceerd");
  if (!tips.length) return { bekeken: 0, gesloten: 0 };
  const sinds = new Date(nu - RADAR_BRONNEN_DAGEN * 86400_000).toISOString();
  const berichten = await o.opslag.berichtenVoorRedactie(sinds, 500).catch(() => [] as OpgeslagenBericht[]);
  let gesloten = 0;
  for (const t of tips) {
    const bronUrls = [...(t.primaireBron || []), ...(t.persBronnen || [])].map((b) => b.url);
    const id = zoekGepubliceerdVoorTip({ werktitel: t.werktitel, bronUrls }, berichten);
    if (!id) continue;
    try { await o.opslag.radarKoppelBericht(t.id, id, nu); gesloten += 1; } catch { /* volgende run opnieuw */ }
  }
  return { bekeken: tips.length, gesloten };
}

export const SYSTEEM_RADAR_BEVESTIG = `Je controleert of Franse overheidsberichten over DEZELFDE maatregel gaan als een onderwerp. Je krijgt een onderwerp (een korte Nederlandse omschrijving) en genummerde kandidaten (kop en omschrijving van een overheidsbron). Kies alleen de kandidaten die over precies dezelfde maatregel of regeling gaan, niet over een verwant onderwerp. Bij twijfel kies je niets.
Antwoord uitsluitend met JSON: {"matches": [nummers]} (een lege lijst bij geen match of twijfel).`;

export function leesBevestiging(antwoord: string, aantal: number): number[] {
  const o = haalJson<{ matches?: unknown }>(antwoord);
  if (!o || !Array.isArray(o.matches)) return [];
  const uit = new Set<number>();
  for (const x of o.matches) {
    const n = Number(x);
    if (Number.isInteger(n) && n >= 1 && n <= aantal) uit.add(n);
  }
  return [...uit].sort((a, b) => a - b).slice(0, 3);
}

// ---- 4b. Bronkoppeling met het model (28-11-2026) ----------------------------------------------------------
// De trefwoordmatch hierboven mist wat in andere woorden is geschreven (Prime de Noël voor "kerstpremie voor RSA-ontvangers"): een tip heeft
// maar twee, drie Franse zoektermen en de drempel is twee treffers. Vindt de trefwoordstap niets, dan kiest het goedkope model uit de laatste 60
// overheidsitems (id, Franse kop en waar beschikbaar de Nederlandse titel uit nv_overheid_kort). Het model krijgt NOOIT de kop van de tipgever,
// alleen de werktitel en de Franse zoektermen. Het id moet in de lijst staan; bij twijfel null.

export const SYSTEEM_RADAR_BRONKEUZE = `Je koppelt een onderwerp aan precies één Frans overheidsbericht uit een lijst. Je krijgt een onderwerp (een korte Nederlandse omschrijving, eventueel met Franse zoektermen) en een lijst met overheidsberichten: per bericht een id, de Franse kop en soms een Nederlandse titel.
Kies het bericht dat over DEZELFDE maatregel, regeling of uitkering gaat als het onderwerp, ook als de woorden verschillen (bijvoorbeeld "kerstpremie" en "prime de Noël"). Een verwant maar ander onderwerp is geen match. Bij twijfel kies je niets.
Antwoord uitsluitend met JSON: {"id": "<id uit de lijst>"} of {"id": null}.`;

export const SYSTEEM_RADAR_PERSKEUZE = `Je zoekt in een lijst met nieuwskoppen de berichten die over DEZELFDE gebeurtenis of maatregel gaan als een onderwerp. Je krijgt een onderwerp (een korte Nederlandse omschrijving, eventueel met Franse zoektermen) en een lijst met id en kop. Kies alleen koppen die over precies hetzelfde gaan, niet over een verwant onderwerp. Noemt het onderwerp meer dan één maatregel (bijvoorbeeld "gasprijs stijgt en nieuwe vervoersregels per 1 december"), kies dan de koppen die over minstens één van die maatregelen gaan. De koppen zijn meestal Frans, het onderwerp Nederlands: vergelijk de betekenis, niet de woorden. Bij twijfel kies je niets.
Antwoord uitsluitend met JSON: {"ids": ["<id>", ...]} (een lege lijst bij geen match of twijfel).`;

const zonderTags = (t: string) => String(t || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

/** Stabiele, unieke id's voor een lijst items (hash van de url; bij een botsing een volgnummer erachter). */
function itemIds(items: BronItem[]): Map<string, BronItem> {
  const m = new Map<string, BronItem>();
  for (const i of items) {
    let id = hashId(i.url);
    if (m.has(id)) id = `${id}${m.size}`;
    m.set(id, i);
  }
  return m;
}

export function leesBronKeuze(antwoord: string, ids: Set<string>): string | null {
  const o = haalJson<{ id?: unknown }>(antwoord);
  if (!o || typeof o.id !== "string") return null;
  return ids.has(o.id) ? o.id : null;
}

export function leesPersKeuze(antwoord: string, ids: Set<string>): string[] {
  const o = haalJson<{ ids?: unknown }>(antwoord);
  if (!o || !Array.isArray(o.ids)) return [];
  return [...new Set(o.ids.filter((x): x is string => typeof x === "string" && ids.has(x)))].slice(0, 4);
}

/** Alleen echte persbronnen: regime pers, geen tipgever, geen kanttekening (die telt niet als onafhankelijke bron). */
export const persKandidaten = (items: BronItem[]): BronItem[] =>
  items.filter((i) => i.regime === "pers" && !isVerbodenBron(i.url) && !isVerbodenBron(i.bronId) && !isKanttekeningItem(i));

/** Zoektermen voor de trefwoordvoorselectie bij de persbronnen: de Franse zoektermen, of zonder die de woorden van 5+ letters uit de werktitel. */
function persTermen(werktitel: string, zoektermen: string[]): string[] {
  if (!zoektermen.length) return [...new Set(zonder(werktitel).split(" ").filter((w) => w.length >= 5))].slice(0, 8);
  // 01-12-2026: naast de hele termen ook de losse kernwoorden (3+ letters, geen vulwoord), anders vindt "prix du gaz" niets omdat "gaz" te kort was.
  const los = zoektermen.flatMap((z) => zonder(z).split(" ")).filter((w) => w.length >= 3 && !FR_STOP.has(w) && !/^\d+(er|e)?$/.test(w));
  return [...new Set([...zoektermen, ...los])];
}

/** Top `max` persitems op trefwoordtreffers (minstens 1), beste eerst, bij gelijk nieuwste eerst. */
export function zoekPersItems(werktitel: string, zoektermen: string[], kandidaten: BronItem[], max = RADAR_PERS_KANDIDATEN): BronItem[] {
  const termen = persTermen(werktitel, zoektermen);
  return kandidaten
    .map((i) => ({ i, n: termTreffers(termen, `${i.titel} ${zonderTags(i.samenvatting || "")}`) }))
    .filter((x) => x.n >= 1)
    .sort((a, b) => b.n - a.n || b.i.gepubliceerdOp.localeCompare(a.i.gepubliceerdOp))
    .slice(0, max)
    .map((x) => x.i);
}

export interface KoppelContext {
  client: ModelClient;
  /** Overheidsitems (al gefilterd op isOverheidsUrl, nieuwste eerst). */
  overheid: BronItem[];
  /** Persitems van de laatste dagen (al gefilterd met persKandidaten). */
  pers: BronItem[];
  /** Nederlandse titel per item-url uit nv_overheid_kort. */
  nlTitels: Map<string, string>;
  /** Resterende modelaanroepen per soort; wordt tijdens het koppelen afgeteld. */
  budget: { bevestig: number; bronkeuze: number; perskeuze: number };
  klaar: () => boolean;
  /** Teller voor de stapdetails. */
  gebruikt: { bevestig: number; bronkeuze: number; perskeuze: number };
}

export interface KoppelUitkomst {
  overheid: BronItem[];
  pers: BronItem[];
}

/** De vaste volgorde: (1) trefwoord + bevestiging, (2) alleen als dat niets vond het model over de laatste 60 overheidsitems, (3) alleen zonder overheidsbron de persbronnen. */
export async function koppelBronnen(g: { werktitel: string; zoektermen: string[]; persSinds?: string }, c: KoppelContext): Promise<KoppelUitkomst> {
  let overheid: BronItem[] = [];
  // Stap 1a: de bestaande trefwoordmatch, goedkoop, met bevestiging door het model.
  const voorstel = zoekOverheidsItems(g.zoektermen, c.overheid, 5);
  if (voorstel.length && c.budget.bevestig > 0 && !c.klaar()) {
    c.budget.bevestig -= 1;
    c.gebruikt.bevestig += 1;
    try {
      const antw = await c.client.tekst({
        model: modelGoedkoop(), maxTokens: 200, system: SYSTEEM_RADAR_BEVESTIG,
        user: `Onderwerp: ${g.werktitel}\nFranse zoektermen: ${g.zoektermen.join("; ")}\n\nKandidaten:\n${voorstel.map((v, k) => `${k + 1}. ${v.titel}${v.samenvatting ? ` — ${zonderTags(v.samenvatting).slice(0, 300)}` : ""}`).join("\n")}`,
      });
      overheid = leesBevestiging(antw, voorstel.length).map((n) => voorstel[n - 1]);
    } catch {
      overheid = []; // bij een modelfout of twijfel geen match uit deze stap
    }
  }
  // Stap 1b: het model over de laatste 60 overheidsitems, alleen als de trefwoordstap niets vond.
  if (!overheid.length && c.overheid.length && c.budget.bronkeuze > 0 && !c.klaar()) {
    c.budget.bronkeuze -= 1;
    c.gebruikt.bronkeuze += 1;
    const lijst = itemIds(c.overheid.slice(0, RADAR_BRONKEUZE_ITEMS));
    try {
      const regels = [...lijst].map(([id, i]) => {
        const nl = c.nlTitels.get(i.url);
        return `${id} | ${zonderTags(i.titel)}${nl ? ` | NL: ${nl}` : ""}`;
      });
      const antw = await c.client.tekst({
        model: modelGoedkoop(), maxTokens: 100, system: SYSTEEM_RADAR_BRONKEUZE,
        user: `Onderwerp: ${g.werktitel}${g.zoektermen.length ? `\nFranse zoektermen: ${g.zoektermen.join("; ")}` : ""}\n\nOverheidsberichten (id | Franse kop | Nederlandse titel):\n${regels.join("\n")}`,
      });
      const gekozen = leesBronKeuze(antw, new Set(lijst.keys()));
      if (gekozen) overheid = [lijst.get(gekozen)!];
    } catch {
      overheid = []; // bij een modelfout of twijfel geen match
    }
  }
  if (overheid.length) return { overheid, pers: [] };
  // Stap 2: terugval op persbronnen (een overheidsbron heeft altijd voorrang).
  let pers: BronItem[] = [];
  let termen = g.zoektermen;
  // Persvenster per tip: alleen items vanaf het begin van het venster van déze tip (de lijst kan voor meer tips ruimer geladen zijn).
  const persPool = g.persSinds ? c.pers.filter((i) => i.gepubliceerdOp >= g.persSinds!) : c.pers;
  let kand = zoekPersItems(g.werktitel, termen, persPool);
  if (kand.length < 2 && !termen.length && c.budget.perskeuze > 0 && !c.klaar()) {
    // Geen Franse zoektermen (herkoppelen): eerst laten maken, dan opnieuw zoeken in het hele venster.
    try {
      const antw = await c.client.tekst({ model: modelGoedkoop(), maxTokens: 120, system: SYSTEEM_RADAR_ZOEKTERMEN, user: g.werktitel });
      const o = haalJson<{ zoektermen?: unknown }>(antw);
      termen = (Array.isArray(o?.zoektermen) ? o!.zoektermen : []).filter((z): z is string => typeof z === "string" && z.trim().length >= 3).map((z) => z.trim().slice(0, 60)).slice(0, 6);
    } catch {
      termen = [];
    }
    if (termen.length) kand = zoekPersItems(g.werktitel, termen, persPool);
  }
  g = { ...g, zoektermen: termen };
  if (kand.length >= 2 && c.budget.perskeuze > 0 && !c.klaar()) {
    c.budget.perskeuze -= 1;
    c.gebruikt.perskeuze += 1;
    const lijst = itemIds(kand);
    try {
      const antw = await c.client.tekst({
        model: modelGoedkoop(), maxTokens: 150, system: SYSTEEM_RADAR_PERSKEUZE,
        user: `Onderwerp: ${g.werktitel}${g.zoektermen.length ? `\nFranse zoektermen: ${g.zoektermen.join("; ")}` : ""}\n\nKoppen (id | kop):\n${[...lijst].map(([id, i]) => `${id} | ${zonderTags(i.titel)}`).join("\n")}`,
      });
      pers = leesPersKeuze(antw, new Set(lijst.keys())).map((id) => lijst.get(id)!);
    } catch {
      pers = [];
    }
    // Minstens twee onafhankelijke bronnen (verschillende bron_id's); anders niets.
    if (new Set(pers.map((i) => i.bronId)).size < 2) pers = [];
  }
  return { overheid: [], pers };
}

const naarBron = (b: BronItem): RadarBron => ({ naam: b.bronNaam, url: b.url, datum: b.gepubliceerdOp });

/** Begin van het persvenster voor een tip: signaaldatum min 5 dagen, maar nooit verder dan 14 dagen terug; zonder geldige datum de laatste 3 dagen. */
export function persVensterSinds(signaalDatum: string | null | undefined, nu: number): string {
  const s = Date.parse(String(signaalDatum ?? ""));
  const grens = nu - RADAR_PERS_MAX_DAGEN * 86400_000;
  if (!Number.isFinite(s)) return new Date(nu - RADAR_PERS_DAGEN * 86400_000).toISOString();
  return new Date(Math.max(s - RADAR_PERS_VOOR_SIGNAAL_DAGEN * 86400_000, grens)).toISOString();
}

/** Persitems vanaf `sinds` tot nu, in plakken van 2 dagen (de opslag geeft hooguit 2000 per aanvraag en levert nieuwste eerst: een brede aanvraag zou juist de oude items missen). */
async function laadPersVenster(opslag: Opslag, sindsIso: string, nu: number): Promise<BronItem[]> {
  const PLAK = 2 * 86400_000;
  const uit = new Map<string, BronItem>();
  for (let van = Date.parse(sindsIso); van <= nu; van += PLAK) {
    const rijen = await opslag.radarPersItems(new Date(van).toISOString(), new Date(Math.min(van + PLAK, nu + 60_000)).toISOString()).catch(() => [] as BronItem[]);
    for (const i of rijen) uit.set(i.url, i);
  }
  return [...uit.values()];
}

/** Laadt de gegevens die de koppeling nodig heeft (overheid, pers, Nederlandse titels); elke fout geeft een lege lijst. `persSinds`: begin van het persvenster (standaard de laatste 3 dagen). */
export async function laadKoppelGegevens(opslag: Opslag, nu: number, persSinds?: string): Promise<{ overheid: BronItem[]; pers: BronItem[]; nlTitels: Map<string, string> }> {
  const sindsBronnen = new Date(nu - RADAR_BRONNEN_DAGEN * 86400_000).toISOString();
  const sindsPers = persSinds ?? new Date(nu - RADAR_PERS_DAGEN * 86400_000).toISOString();
  const [items, persItems, korten] = await Promise.all([
    opslag.radarOverheidItems(sindsBronnen).catch(() => [] as BronItem[]),
    laadPersVenster(opslag, sindsPers, nu),
    opslag.overheidKortLijst({ limiet: 500, sindsIso: sindsBronnen, metWeg: true }).catch(() => []),
  ]);
  return {
    overheid: overheidKandidaten(items).sort((a, b) => b.gepubliceerdOp.localeCompare(a.gepubliceerdOp)),
    pers: persKandidaten(persItems),
    nlTitels: new Map(korten.map((k) => [k.itemUrl, k.titel])),
  };
}

/** Een tip over een natuurramp (CatNat, rampstatus): de app toont dan een vaste zoeklink naar Légifrance (het besluit staat daar, niet in onze bronnen). */
export const LEGIFRANCE_ZOEKLINK = "https://www.legifrance.gouv.fr/search/jorf?query=catastrophe%20naturelle";
export function isRampTip(werktitel: string, zoektermen: string[] = []): boolean {
  return /catastrophes? naturelles?|\bcatnat\b|rampstatus|rampenstatus|natuurramp|ramp(?:en)?(?:erkenning|besluit)|erkend als (?:natuur)?ramp/i.test(`${werktitel} ${zoektermen.join(" ")}`);
}

/**
 * Eenmalige herkoppeling (28-11-2026): open tips met status "handmatige broncheck vereist" die vóór `RADAR_HERKOPPEL_VOOR` zijn beoordeeld
 * krijgen één kans met de nieuwe koppeling (hooguit 20 per run). Elke behandelde tip krijgt beoordeeld_op = nu en komt dus niet opnieuw aan de beurt.
 * De Franse zoektermen zijn niet bewaard: het model werkt dan alleen met de werktitel.
 */
export async function herkoppelOpenTips(o: { opslag: Opslag; client: ModelClient; nu?: number; klaar?: () => boolean }): Promise<{ bekeken: number; overheid: number; pers: number; geen: number }> {
  const nu = o.nu ?? Date.now();
  const uit = { bekeken: 0, overheid: 0, pers: 0, geen: 0 };
  let tips: RadarRij[] = [];
  try {
    tips = await o.opslag.radarHerkoppelTe(RADAR_HERKOPPEL_VOOR, RADAR_HERKOPPEL_MAX);
  } catch {
    return uit; // tabel ontbreekt of storing: niets doen
  }
  if (!tips.length) return uit;
  const persSinds = new Map(tips.map((t) => [t.id, persVensterSinds(t.signaalDatum, nu)]));
  const g = await laadKoppelGegevens(o.opslag, nu, [...persSinds.values()].sort()[0]);
  const ctx: KoppelContext = { client: o.client, ...g, budget: { bevestig: 0, bronkeuze: RADAR_HERKOPPEL_MAX, perskeuze: RADAR_HERKOPPEL_MAX }, klaar: o.klaar ?? (() => false), gebruikt: { bevestig: 0, bronkeuze: 0, perskeuze: 0 } };
  for (const t of tips) {
    if (ctx.klaar()) break;
    uit.bekeken += 1;
    const k = await koppelBronnen({ werktitel: t.werktitel, zoektermen: [], persSinds: persSinds.get(t.id) }, ctx);
    try {
      if (k.overheid.length) {
        await o.opslag.radarBijwerkBron(t.id, { status: "klaar voor redactie", primaireBron: k.overheid.map(naarBron), persBronnen: null, beoordeeldOp: new Date(nu).toISOString() });
        uit.overheid += 1;
      } else if (k.pers.length) {
        await o.opslag.radarBijwerkBron(t.id, { status: "klaar voor redactie", primaireBron: null, persBronnen: k.pers.map(naarBron), beoordeeldOp: new Date(nu).toISOString() });
        uit.pers += 1;
      } else {
        await o.opslag.radarBijwerkBron(t.id, { status: t.status, primaireBron: null, persBronnen: null, beoordeeldOp: new Date(nu).toISOString() });
        uit.geen += 1;
      }
    } catch {
      /* bijwerken mislukt: de tip blijft voor de volgende run staan */
    }
  }
  return uit;
}

const datumDeel = (iso: string) => String(iso || "").slice(0, 10);

// ---- De radarstap -----------------------------------------------------------------------------------------

export interface RadarOpties {
  opslag: Opslag;
  client: ModelClient | null;
  fetchFn?: typeof fetch;
  nu?: number;
  budgetMs?: number;
  /** De radarbronnen (uit nv_bronnen of de terugval); zonder opgave leest de radar de lijst zelf. */
  radarBronnen?: BronRij[];
  /** True als `radarBronnen` uit de tabel nv_bronnen komt: dan worden laatst_gelezen en de fout per bron bijgewerkt. */
  bronnenUitTabel?: boolean;
}
export interface RadarUitslag {
  ok: boolean;
  /** Url's van overheidsitems die bij een signaal passen: de motor geeft die onderwerpen voorrang (alleen die overheidsbronnen). */
  voorrangUrls: string[];
  nieuw: number;
  detail: Record<string, unknown>;
  fout?: string;
}

/** De opslag zegt dat de tabel nv_radar ontbreekt. */
export class RadarOntbreekt extends Error {
  constructor() {
    super("De tabel nv_radar bestaat nog niet (migratie niet toegepast).");
    this.name = "RadarOntbreekt";
  }
}
/** Herkent de fout van Supabase bij een ontbrekende tabel nv_radar. */
export function isRadarFout(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e);
  return /nv_radar/i.test(m) && /(42P01|42703|PGRST204|PGRST205|does not exist|Could not find)/i.test(m);
}

/**
 * De hele radar: sitemap lezen, filteren, selecteren, koppelen aan overheidsbronnen, opslaan.
 * Faalt nooit naar buiten: een ontbrekende tabel, sitemap of modelfout geeft ok met een detail of een foutmelding.
 */
export async function draaiRadar(o: RadarOpties): Promise<RadarUitslag> {
  const nu = o.nu ?? Date.now();
  const start = Date.now();
  const budget = o.budgetMs ?? RADAR_BUDGET_MS;
  const klaar = () => Date.now() - start >= budget;
  const uit: RadarUitslag = { ok: true, voorrangUrls: [], nieuw: 0, detail: {} };
  try {
    if (!o.client) return { ...uit, detail: { overgeslagen: "geen model (radar ongetest in deze run)" } };
    // Bekende signalen eerst: ontbreekt de tabel, dan stopt de radar hier en draait de motor gewoon door (geen aanvraag, geen modelkosten).
    let bekend: Set<string>;
    try {
      bekend = new Set(await o.opslag.radarBekend(new Date(nu - RADAR_BEWAAR_DAGEN * 86400_000).toISOString()));
    } catch (e) {
      if (e instanceof RadarOntbreekt || isRadarFout(e)) return { ...uit, detail: { overgeslagen: "tabel nv_radar ontbreekt (migratie nog niet toegepast)" } };
      throw e;
    }
    // Radarbronnen: uit de tabel nv_bronnen (of de terugval: The Connexion). Per bron één aanvraag; alleen url, datum en titel worden gelezen.
    let bronnen = o.radarBronnen;
    let uitTabel = o.bronnenUitTabel ?? false;
    if (!bronnen) {
      const l = await laadBronnenLijst(o.opslag);
      bronnen = actieveRadarBronnen(l.rijen);
      uitTabel = l.uitTabel;
    }
    if (!bronnen.length) return { ...uit, detail: { overgeslagen: "geen radarbronnen ingesteld" } };
    type RadarItem = SitemapItem & { uitsluit: { reden: string; patroon: RegExp }[] };
    const alle: RadarItem[] = [];
    const leesStatus: { id: string; gelezenOp: string; items: boolean; fout: string | null }[] = [];
    const fouten: string[] = [];
    for (const b of bronnen) {
      if (klaar()) break;
      const sm = await leesSitemap(o.fetchFn ?? fetch, b.feed);
      leesStatus.push({ id: b.id, gelezenOp: new Date(nu).toISOString(), items: sm.items.length > 0, fout: sm.fout ?? null });
      if (sm.fout) fouten.push(bronnen.length === 1 ? sm.fout : `${b.naam}: ${sm.fout}`);
      else {
        const lijst = uitsluitLijstVan(b.uitsluit);
        alle.push(...sm.items.map((i) => ({ ...i, uitsluit: lijst })));
      }
    }
    if (uitTabel && leesStatus.length) await o.opslag.bronGelezen(leesStatus).catch(() => {});
    // Een storing aan de kant van een signaalbron is geen fout van de motor: zijn die allemaal stuk, dan slaat de radar deze ronde over (detail in de run).
    if (!alle.length && fouten.length) return { ...uit, detail: { sitemapFout: fouten.join("; ") } };
    const verbodenWoorden = bronnen.flatMap((b) => [b.naam.replace(/\(radar\)/i, ""), kaleHost(b.domein || b.feed).split(".")[0]]);
    const venster = binnenVenster(alle, nu);
    let uitgesloten_ = 0;
    const reden: Record<string, number> = {};
    const doorFilter = venster.filter((i) => {
      const r = uitgesloten(i.titel, i.uitsluit);
      if (r) { uitgesloten_ += 1; reden[r] = (reden[r] || 0) + 1; return false; }
      return true;
    });
    // Voorrang voor de doelgroep eigenaren van een woning (lijst in huiseigenaren.ts): die titels komen eerst, zodat ze binnen de drie aanroepen vallen.
    const nieuwe = doorFilter.filter((i) => !bekend.has(i.url)).map((i, n) => ({ i, n, v: raaktHuiseigenaren(i.titel) ? 0 : 1 })).sort((a, b) => a.v - b.v || a.n - b.n).map((x) => x.i);
    uit.detail = { radarBronnen: bronnen.length, ...(fouten.length ? { bronFouten: fouten } : {}), gelezen: alle.length, binnenVenster: venster.length, uitgesloten: uitgesloten_, uitsluitRedenen: reden, alBekend: doorFilter.length - nieuwe.length };
    if (!nieuwe.length) return uit;

    // Selectie: per batch van hooguit 20 titels een aanroep, hooguit 3 aanroepen per run.
    const gekozen: Geselecteerd[] = [];
    let selectieAanroepen = 0;
    for (let i = 0; i < nieuwe.length && selectieAanroepen < RADAR_MAX_SELECTIE_AANROEPEN && !klaar(); i += RADAR_BATCH) {
      const batch = nieuwe.slice(i, i + RADAR_BATCH);
      selectieAanroepen += 1;
      try {
        const antw = await o.client.tekst({
          model: modelGoedkoop(), maxTokens: 2500, system: SYSTEEM_RADAR_SELECTIE,
          user: batch.map((b, k) => `${k + 1}. ${b.titel}`).join("\n"),
        });
        gekozen.push(...leesSelectie(antw, batch, verbodenWoorden));
      } catch {
        /* modelfout: deze batch komt de volgende run opnieuw (niet opgeslagen) */
      }
    }
    uit.detail = { ...uit.detail, nieuwTeBeoordelen: nieuwe.length, selectieAanroepen, geselecteerd: gekozen.length };
    if (!gekozen.length) return uit;

    // Eigen opslag lezen: overheidsitems, persitems, Nederlandse titels en recente berichten.
    const sindsBronnen = new Date(nu - RADAR_BRONNEN_DAGEN * 86400_000).toISOString();
    const [gegevens, berichten] = await Promise.all([
      laadKoppelGegevens(o.opslag, nu, gekozen.map((g) => persVensterSinds(g.item.datum, nu)).sort()[0]),
      o.opslag.berichtenVoorRedactie(sindsBronnen, 500).catch(() => [] as OpgeslagenBericht[]),
    ]);
    const ctx: KoppelContext = {
      client: o.client, ...gegevens, klaar,
      budget: { bevestig: RADAR_MAX_BEVESTIG_AANROEPEN, bronkeuze: RADAR_MAX_BRONKEUZE_AANROEPEN, perskeuze: RADAR_MAX_PERSKEUZE_AANROEPEN },
      gebruikt: { bevestig: 0, bronkeuze: 0, perskeuze: 0 },
    };

    const rijen: RadarNieuw[] = [];
    let alGepubliceerd = 0, klaarVoorRedactie = 0, klaarMetPers = 0, handmatig = 0;
    for (const g of gekozen) {
      const basis = { signaalUrl: g.item.url, signaalDatum: g.item.datum, werktitel: g.werktitel, categorie: g.categorie, relevantie: g.relevantie, beoordeeldOp: new Date(nu).toISOString() };
      const bestaand = zoekBestaandBericht(g.zoektermen, berichten) || zoekGepubliceerdVoorTip({ werktitel: g.werktitel, bronUrls: [] }, berichten);
      if (bestaand) {
        rijen.push({ ...basis, status: "al gepubliceerd", primaireBron: null, berichtId: bestaand });
        alGepubliceerd += 1;
        continue;
      }
      const k = await koppelBronnen({ werktitel: g.werktitel, zoektermen: g.zoektermen, persSinds: persVensterSinds(g.item.datum, nu) }, ctx);
      const viaBron = zoekGepubliceerdVoorTip({ werktitel: "", bronUrls: [...k.overheid, ...k.pers].map((b) => b.url) }, berichten);
      if (viaBron) {
        rijen.push({ ...basis, status: "al gepubliceerd", primaireBron: null, berichtId: viaBron });
        alGepubliceerd += 1;
        continue;
      }
      if (k.overheid.length) {
        rijen.push({ ...basis, status: "klaar voor redactie", primaireBron: k.overheid.map(naarBron), berichtId: null });
        uit.voorrangUrls.push(...k.overheid.map((b) => b.url));
        klaarVoorRedactie += 1;
      } else if (k.pers.length) {
        rijen.push({ ...basis, status: "klaar voor redactie", primaireBron: null, persBronnen: k.pers.map(naarBron), berichtId: null });
        klaarMetPers += 1;
      } else {
        rijen.push({ ...basis, status: "handmatige broncheck vereist", primaireBron: null, berichtId: null });
        handmatig += 1;
      }
    }
    uit.nieuw = await o.opslag.radarOpslaan(rijen);
    uit.detail = { ...uit.detail, bevestigAanroepen: ctx.gebruikt.bevestig, bronkeuzeAanroepen: ctx.gebruikt.bronkeuze, perskeuzeAanroepen: ctx.gebruikt.perskeuze, klaarVoorRedactie, klaarMetPersbronnen: klaarMetPers, handmatig, alGepubliceerd, bewaard: uit.nieuw };
    return uit;
  } catch (e) {
    if (e instanceof RadarOntbreekt || isRadarFout(e)) return { ...uit, detail: { overgeslagen: "tabel nv_radar ontbreekt (migratie nog niet toegepast)" } };
    return { ...uit, ok: false, fout: (e instanceof Error ? e.message : String(e)).slice(0, 200) };
  }
}

/** De vorm voor de redactie in GET /api/redactie (veld "radar"): alleen daar komt de signaalbron voor, in één vaste zin. */
export function radarVorm(r: { signaalUrl?: string; id: string; werktitel: string; categorie: string; signaalDatum: string; relevantie: string; primaireBron: RadarBron[] | null; persBronnen?: RadarBron[] | null; status: RadarStatus; berichtId: string | null }) {
  return {
    id: r.id,
    onderwerp: r.werktitel,
    categorie: r.categorie,
    signaalVan: `${signaalBronNaam(r.signaalUrl)} (${datumDeel(r.signaalDatum)}), uitsluitend gebruikt als onderwerpsignaal`,
    relevantie: r.relevantie,
    primaireBronnen: (r.primaireBron || []).map((b) => ({ naam: b.naam, url: b.url, datum: b.datum })),
    ...(r.persBronnen?.length ? { persbronnen: r.persBronnen.map((b) => ({ naam: b.naam, url: b.url, datum: b.datum })) } : {}),
    status: r.status,
    berichtId: r.berichtId,
    opmerking: r.status === "handmatige broncheck vereist" ? GEEN_BRON_TEKST : null,
  };
}

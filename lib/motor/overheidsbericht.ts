// Overheidsbericht (30-12-2026, ontwerp en keuring "officiële bronnen"). Een eigen rij voor nieuws van Service-Public voor particulieren, los van de nieuwste
// artikelen: die pagina's komen op middernacht gedateerd en pas uren later binnen, en stonden daardoor altijd achter honderden persartikelen (130 van 196 nooit bekeken).
// Per nieuw item leest de motor de pagina zelf, toetst het schrijfmodel vier eisen met een letterlijk citaat (de citaten en de datum worden hier in code nagekeken),
// en schrijft hooguit één bericht per dag met de gewone schrijfopdracht, poort en feitencontrole.
// Stand (data/config.json, "overheidsbericht"): uit, proef (alles alleen in de stapdetails van nv_oogst_runs, niets in nv_berichten) of aan.
import { haalPagina } from "./artikel";
import { haalJson, metLabel, type ModelClient } from "./ai";
import { modelControle, modelSynthese, type MotorConfig, type OverheidsberichtStand } from "./config";
import { leesFeiten, verbeterOpdracht, type Feitfout } from "./feitencontrole";
import type { Opslag } from "./opslag";
import { kwaliteitsPoort, type PoortUitslag } from "./poort";
import { bouwInvoer, leesSynthese, synthetiseer, systeemSynthese } from "./synthese";
import { kernwoorden, normaliseer, ontsnap } from "./tekst";
import { dagStart } from "./tijd";
import type { BronItem, Cluster, StapResultaat, Synthese } from "./types";

export const STAP = "overheidsbericht";
export const BRON_ID = "service-public-particuliers";
export const MAX_PER_DAG = 1;
export const MAX_BEOORDELEN_PER_RUN = 6;
/** Een item doet mee tot zoveel dagen na zijn datum in de feed. */
export const WACHT_DAGEN = 7;
/** Een pagina die langer geleden is gepubliceerd geldt nooit als nieuw (hooguit als bijgewerkt). */
export const OUD_DAGEN = 30;
export const DATUM_TERUG_DAGEN = 14;
export const DATUM_VOORUIT_MAANDEN = 12;
/** Een betaal- of aangiftetermijn is ook zonder verandering nieuws, als hij binnen zoveel dagen valt. */
export const TERMIJN_DAGEN = 42;
export const MAX_KOP = 55;
export const MAX_INKORTEN = 2;
export const WOORDEN: [number, number] = [100, 150];
export const DUBBEL_DAGEN = 21;
/** Boven dit bedrag in de lopende kalendermaand (alle modelkosten van de motor samen) slaat deze stap zichzelf over. */
export const KOSTENSTOP_DOLLAR = 50;
export const BUDGET_MS = 180_000;
/** Zo vaak mag een item door een storing mislukken voordat het blijft liggen. */
export const MAX_POGINGEN = 3;
const DAG = 864e5;

// ---- De pagina ------------------------------------------------------------------------------------------------------------------------
export interface Pagina { titel: string; tekst: string; gepubliceerd: string; bijgewerkt: string | null; overzicht: boolean; afgekapt: boolean; links: string[] }
const MAANDEN = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const iso = (j: number, m: number, d: number) => `${j}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Alle Franse datums in een zin: dag en jaar kunnen ontbreken ("en janvier 2027", "le 1er janvier", "les 11 et 25 avril"). */
export function franseDatums(t: string): { d?: number; m: number; j?: number }[] {
  const uit: { d?: number; m: number; j?: number }[] = [];
  const n = normaliseer(t).replace(/\s+/g, " ");
  for (const m of n.matchAll(new RegExp(`((?:\\d{1,2}(?:er)?(?:, | et | ou | au )?)*)(?:\\s*)\\b(${MAANDEN.join("|")})\\b(?: (\\d{4}))?`, "g"))) {
    const maand = MAANDEN.indexOf(m[2]) + 1, j = m[3] ? Number(m[3]) : undefined;
    const dagen = [...m[1].matchAll(/\d{1,2}/g)].map((x) => Number(x[0])).filter((d) => d >= 1 && d <= 31);
    if (!dagen.length) uit.push({ m: maand, j });
    for (const d of dagen) uit.push({ d, m: maand, j });
  }
  // Alleen een jaar ("dès 2027") telt als 1 januari.
  for (const m of n.matchAll(/\b(?:des|en|a partir de|a compter de) (20\d\d)\b/g)) uit.push({ m: 1, j: Number(m[1]) });
  for (const m of n.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)) if (Number(m[2]) <= 12) uit.push({ d: Number(m[1]), m: Number(m[2]), j: Number(m[3]) });
  return uit;
}

/** Staat deze datum (jjjj-mm-dd) in het citaat? Noemt het citaat alleen een maand, dan telt de eerste dag; een jaar dat ontbreekt telt als gelijk. */
export function datumInCitaat(datum: string, citaat: string): boolean {
  const [j, m, d] = datum.split("-").map(Number);
  return franseDatums(citaat).some((x) => x.m === m && (x.j === undefined || x.j === j) && (x.d === undefined ? d === 1 : x.d === d));
}

const kaal = (h: string) => ontsnap(h.replace(/<\/?(?:sup|sub|strong|em|b|i|span|a|abbr)\b[^>]*>/gi, "")).replace(/\s+/g, " ").replace(/\s+([.,)])/g, "$1").trim();

/** Leest een actualiteitenpagina van Service-Public: titel, datums en alleen de eigen tekst (met lijsten en tabellen), zonder nieuwsbrief, agenda en verwijzingen. */
export function leesPagina(html: string, maxTekens = 9000): Pagina | null {
  const begin = html.search(/<h1[^>]*data-test="titre-page"/);
  if (begin < 0) return null;
  let h = html.slice(begin).replace(/<!--[\s\S]*?-->|<(script|style|svg|figure|noscript)\b[\s\S]*?<\/\1>/gi, " ");
  // Officiële pagina's waar deze pagina naar verwijst (uitleg op Service-Public en impots.gouv.fr): bewijs voor wie het wel en niet geldt.
  const agenda = h.search(/data-test="misEnAvantActu"|id="footer"/);
  const verwijzingen = [...new Set([...(agenda > 0 ? h.slice(0, agenda) : h).matchAll(/href="(https:\/\/www\.(?:service-public\.gouv\.fr\/particuliers\/vosdroits\/F\d+|impots\.gouv\.fr\/[^"]+))"/g)].map((m) => m[1].replace(/&amp;/g, "&")))].filter((u) => !/\.(?:pdf|ics)$|\/calendrier/.test(u));
  const eind = h.search(/data-test="(?:textes-de-reference|voir-aussi|misEnAvantActu)"|id="footer"/);
  if (eind > 0) h = h.slice(0, h.lastIndexOf("<", eind));
  const titel = kaal((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "");
  const regel = normaliseer(kaal((h.match(/data-test="date-page"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || ""));
  const datum = (naam: string) => {
    const d = franseDatums((regel.match(new RegExp(`${naam} le (\\d{1,2}(?:er)? [a-z]+ \\d{4})`)) || [])[1] || "")[0];
    return d?.d && d.j ? iso(d.j, d.m, d.d) : null;
  };
  const gepubliceerd = datum("publie");
  if (!titel || !gepubliceerd) return null;
  const links = (h.match(/data-test="lienDTO"/g) || []).length;
  h = h.slice(h.search(/data-test="date-page"/)).replace(/^[\s\S]*?<\/p>/, "").replace(/<a\b[^>]*id="btn-add-calendar"[\s\S]*?<\/a>/i, " ");
  const alineas = h.replace(/\s+/g, " ")
    // Een tabelrij wordt één regel met de cellen naast elkaar, zodat oud en nieuw tarief bij elkaar blijven.
    .replace(/<tr\b[^>]*>(.*?)<\/tr>/gi, (_, r: string) => `\n${r.split(/<\/t[dh]>/i).map((c) => kaal(c.replace(/<[^>]+>/g, " "))).filter(Boolean).join(" | ")}\n`)
    .replace(/<li\b[^>]*>/gi, "\n- ").replace(/<(?:br|\/p|\/li|\/ul|\/ol|\/tr|\/h[1-6]|\/caption|\/div|div|p|h[1-6]|table|ul|ol)\b[^>]*>/gi, "\n")
    .split("\n").map(kaal).filter((r) => r && r !== "-");
  let tekst = "", afgekapt = false;
  for (const a of alineas) {
    if (tekst.length + a.length > maxTekens) { afgekapt = true; break; }
    tekst += (tekst ? "\n" : "") + a;
  }
  // Een overzicht ("Ce qui change en janvier") is een rij links naar andere actualiteiten.
  return tekst ? { titel, tekst, gepubliceerd, bijgewerkt: datum("mise a jour"), overzicht: links >= 5, afgekapt, links: verwijzingen } : null;
}

export async function haalPaginaServicePublic(url: string, fetchFn: typeof fetch = fetch): Promise<Pagina> {
  const r = await fetchFn(url, { signal: AbortSignal.timeout(9000), redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; Nieuwsvoorziening/1.0; +https://nieuws.infofrankrijk.com/werkwijze)", accept: "text/html" } });
  if (!r.ok) throw new Error(`pagina niet te lezen (HTTP ${r.status})`);
  const p = leesPagina(await r.text());
  if (!p) throw new Error("pagina niet te lezen (opmaak herkend noch gedateerd)");
  return p;
}

// ---- Het oordeel ----------------------------------------------------------------------------------------------------------------------
export const EISEN = ["nieuws", "datum", "particulier", "merkbaar"] as const;
type Eis = (typeof EISEN)[number];
export const THEMAS = ["belasting", "stemmen", "zorg", "uitkering", "nationaliteit", "overig"] as const;
export type Thema = (typeof THEMAS)[number];
export interface Oordeel {
  ja: boolean; reden: string; kern: string; datum: string | null; citaten: Partial<Record<Eis, string>>;
  soort: "verandering" | "termijn"; thema: Thema;
}

export const SYSTEEM_OORDEEL = `Je beoordeelt of een pagina van de Franse overheid nieuws is voor Nederlanders en Belgen die in Frankrijk wonen of er een (tweede) huis hebben. De meesten wonen er vast: het zijn huiseigenaren, huurders, verhuurders, werkenden, gepensioneerden en ouders. Anderen hebben er alleen een tweede huis. Het is genoeg als het één van die groepen raakt: wijs nooit iets af omdat bezitters van een tweede huis het niet merken, en ook niet omdat vaste bewoners het niet merken.
Zoek op de pagina het ene punt dat voor deze lezers het belangrijkst is en beoordeel alleen dat punt; "kern", "dag" en de citaten gaan alle over dat ene punt, nooit over twee punten samen. Noemt een pagina meer termijnen of regels, kies dan het punt dat huiseigenaren, verhuurders of gewone inwoners geld of een plicht kost. Een uiterste betaaldatum gaat voor op een datum om een betaalwijze te kiezen. Een nieuwe plicht of betaaldatum halverwege of onderaan de pagina gaat voor op het hoofdonderwerp als dat maar in enkele plaatsen geldt.
Vier eisen, alle vier nodig. Geef per eis true of false en een citaat dat het bewijst: letterlijk en ononderbroken overgenomen uit de paginatekst (15 tot 200 tekens, in het Frans, niets weglaten of verbeteren; kies een stuk zonder dubbele aanhalingstekens). Vind je geen letterlijk bewijs, dan is de eis false.
1. nieuws: er begint, stopt of verandert iets (zet "soort" op "verandering"), of er loopt een termijn af om te betalen, aangifte te doen of iets te melden voor huiseigenaren, verhuurders of inwoners (zet "soort" op "termijn"; dan hoeft er niets te veranderen). Uitleg van regels die al golden, een advies, een rapport, een hulpmiddel op een site, een kalender met uitbetaaldagen of een rechterlijke uitspraak in één zaak telt niet.
2. datum: de dag waarop dat ingaat of uiterlijk moet, met die dag in het citaat. De dag waarop een regeling later afloopt is het niet. Zet hem ook in "dag" als jjjj-mm-dd (noemt de pagina alleen een maand, dan de eerste dag daarvan; alleen een jaar, dan 1 januari). De datum van publicatie van de pagina of van een decreet is niet de ingangsdatum, tenzij de pagina zegt dat het toen inging.
3. particulier: het geldt voor particulieren, en niet alleen voor bedrijven, werkgevers, ambtenaren, één beroep, studenten of scholieren, en niet alleen in één stad of regio. Eigenaren en verhuurders van een woning zijn particulieren.
4. merkbaar: iemand uit de doelgroep merkt het in zijn gewone leven: aan wat hij betaalt of krijgt (energie, post, winkelprijzen, tabak, vervoer, belasting, verzekering, loon, pensioen), aan een plicht of termijn, aan een dienst die verandert, of bij reizen, stemmen, winkelen of zijn huis. Het bedrag mag klein zijn en niet iedereen hoeft ermee te maken te hebben, zolang het om iets alledaags gaat voor veel huishoudens. Een regeling die alleen voor de laagste inkomens is, voor ontvangers van een bepaalde uitkering of voor een zeldzame situatie, telt niet.
"thema": belasting (ook aftrek, korting en krediet), stemmen (alles over verkiezingen), zorg, uitkering (ook pensioen en werkloosheid), nationaliteit (ook verblijf en papieren) of overig. "verkiezingen": alleen bij thema stemmen, de lijst van alle verkiezingen waar het punt over gaat, in het Frans zoals op de pagina.
Zet "overzicht" op true als de pagina alleen losse onderwerpen of verwijzingen opsomt en er geen punt is dat op zichzelf een bericht waard is, en "tijdloos" op true als het gekozen punt alleen uitlegt hoe iets werkt.
"kern": het gekozen punt in één Nederlandse zin van hoogstens 15 woorden. "reden": in één Nederlandse zin waarom wel of niet.
Antwoord uitsluitend met JSON: {"kern":"","soort":"verandering","thema":"overig","verkiezingen":[],"nieuws":{"ja":false,"citaat":""},"datum":{"ja":false,"citaat":"","dag":""},"particulier":{"ja":false,"citaat":""},"merkbaar":{"ja":false,"citaat":""},"overzicht":false,"tijdloos":false,"reden":""}`;

const vlak = (t: string) => normaliseer(t).replace(/[’‘`´]/g, "'").replace(/[«»"“”]/g, "").replace(/[\s\u00a0\u202f]+/g, " ").replace(/ ([.,;:!?)%€])/g, "$1").trim();
/** Staat het citaat letterlijk op de pagina? Alleen spaties, aanhalingstekens, accenten en hoofdletters mogen verschillen. */
export function citaatStaatErin(citaat: string, pagina: Pick<Pagina, "titel" | "tekst">): boolean {
  const c = vlak(citaat);
  return c.length >= 15 && vlak(`${pagina.titel}\n${pagina.tekst}`).includes(c);
}

/** Staat er in de alinea van dit citaat (met de opsomming die eronder hangt) een datum? Voor een oude, bijgewerkte pagina: de verandering zelf moet in de tekst gedateerd zijn. */
export const alineaHeeftDatum = (citaat: string, p: Pick<Pagina, "titel" | "tekst">): boolean =>
  franseDatums(citaat).length > 0 || p.tekst.replace(/\n- /g, " - ").split("\n").some((a) => vlak(a).includes(vlak(citaat)) && franseDatums(a).some((d) => d.d));

/** Het oordeel van het model, nagekeken in code: zonder letterlijk citaat of met een datum buiten het venster telt een eis niet. Null bij een onbruikbaar antwoord. */
export function leesOordeel(ruw: string, p: Pagina, nu: number): Oordeel | null {
  const j = haalJson<Record<string, unknown>>(ruw);
  if (!j || Array.isArray(j) || EISEN.some((e) => !j[e] || typeof (j[e] as { ja?: unknown }).ja !== "boolean")) return null;
  const eis = (e: Eis) => j[e] as { ja: boolean; citaat?: unknown; dag?: unknown };
  const citaten: Oordeel["citaten"] = {};
  const kern = String(j.kern || "").trim().slice(0, 200), modelReden = String(j.reden || "").trim().slice(0, 300);
  const dag = /^\d{4}-\d{2}-\d{2}$/.test(String(eis("datum").dag || "")) ? String(eis("datum").dag) : null;
  const soort = j.soort === "termijn" ? "termijn" : "verandering";
  const over = [kern, ...EISEN.map((e) => String(eis(e).citaat ?? ""))].join(" ");
  // Verkiezingen herkent de code ook zelf, zodat een verkeerd thema de stemregel niet omzeilt.
  const thema: Thema = /verkiezing|stemm|stembus|volmacht|election|electeur|electora|scrutin|procuration de vote/.test(normaliseer(over)) ? "stemmen" : (THEMAS as readonly string[]).includes(String(j.thema)) ? (j.thema as Thema) : "overig";
  const nee = (reden: string): Oordeel => ({ ja: false, reden: modelReden ? `${reden} (model: ${modelReden})` : reden, kern, datum: dag, citaten, soort, thema });
  for (const e of EISEN) if (eis(e).citaat) citaten[e] = String(eis(e).citaat).slice(0, 600);
  if (j.overzicht === true) return nee("overzichtslijst");
  for (const e of EISEN) if (!eis(e).ja) return nee(`eis "${e}" niet gehaald`);
  if (j.tijdloos === true) return nee("tijdloze uitleg");
  for (const e of EISEN) if (!citaatStaatErin(citaten[e] || "", p)) return nee(`eis "${e}": citaat staat niet letterlijk op de pagina`);
  if (!dag || !Number.isFinite(Date.parse(dag))) return nee("geen bruikbare datum");
  if (!datumInCitaat(dag, citaten.datum!)) return nee(`datum ${dag} staat niet in het citaat`);
  if (thema === "stemmen") {
    const lijst = Array.isArray(j.verkiezingen) ? j.verkiezingen.map((x) => normaliseer(String(x))) : [];
    if (!lijst.length || lijst.some((x) => !/municipal|communal|europeen|gemeenteraad|europese/.test(x))) return nee("stemnieuws: alleen bij gemeenteraads- of Europese verkiezingen mogen Nederlanders en Belgen stemmen");
  }
  if (soort === "termijn") {
    if (Date.parse(dag) < Date.parse(new Date(nu).toISOString().slice(0, 10))) return nee(`termijn ${dag} is al voorbij`);
    if (Date.parse(dag) > nu + TERMIJN_DAGEN * DAG) return nee(`termijn ${dag} is meer dan zes weken weg`);
  }
  const eind = new Date(nu);
  eind.setUTCMonth(eind.getUTCMonth() + DATUM_VOORUIT_MAANDEN);
  if (Date.parse(dag) < Date.parse(dagStart(nu)) - DATUM_TERUG_DAGEN * DAG) return nee(`datum ${dag} is langer dan ${DATUM_TERUG_DAGEN} dagen voorbij`);
  if (Date.parse(dag) > eind.getTime()) return nee(`datum ${dag} is meer dan ${DATUM_VOORUIT_MAANDEN} maanden weg`);
  return { ja: true, reden: modelReden, kern, datum: dag, citaten, soort, thema };
}

// ---- Voor wie geldt het ---------------------------------------------------------------------------------------------------------------
/** Bij deze thema's is onzeker niet plaatsen: daar verschilt het recht of de plicht naar woonplaats of nationaliteit. */
const GEVOELIG: readonly Thema[] = ["belasting", "stemmen", "zorg", "uitkering", "nationaliteit"];
/** Vaste pagina's per thema, naast de links op de pagina zelf. Aanleiding: het voorschot op aftrekposten is er in beginsel niet voor niet-ingezetenen (keuring 30-12-2026). */
const VASTE_PAGINAS: Partial<Record<Thema, string[]>> = { belasting: ["https://www.impots.gouv.fr/international-particulier/questions/mes-charges-reductions-et-credits-dimpots-sont-ils-pris-en"] };
export const MAX_BEWIJSPAGINAS = 4;
export const GROEPEN = ["inwoner", "niet_ingezetene"] as const;
type Groep = (typeof GROEPEN)[number];
export interface Lezers {
  ok: boolean; reden: string;
  groepen: Record<Groep, { uitkomst: "ja" | "nee" | "onzeker"; uitleg: string; bron: string | null; citaat: string }>;
}
export interface Bewijs { url: string; titel: string; tekst: string }

export const SYSTEEM_LEZERS = `Je controleert voor wie een maatregel van de Franse overheid geldt. De lezers zijn Nederlanders en Belgen zonder Franse nationaliteit, in twee groepen:
- inwoner: woont vast in Frankrijk en is daar fiscaal inwoner.
- niet_ingezetene: woont in Nederland of België en heeft een tweede huis in Frankrijk (soms verhuurd).
Je krijgt het nieuws, de pagina (bron 0) en soms andere officiële pagina's (bron 1 en verder). Bepaal per groep: "ja" (het geldt voor een gewoon lid van die groep, of voor het deel dat aan de genoemde voorwaarde voldoet), "nee" (het geldt niet voor die groep, of alleen in een uitzondering) of "onzeker" (de bronnen zeggen het niet en het volgt ook niet uit de aard van de maatregel). Een prijs in een winkel of een tarief geldt voor iedereen die het koopt. Bij belasting, aftrek, zorg, uitkeringen, stemmen en papieren hangt het vaak af van woonplaats, verzekering of nationaliteit: zeg daar alleen ja of nee als een zin uit de bronnen het laat zien, en geef die zin als citaat. Bij twijfel altijd "onzeker".
"citaat": letterlijk en ononderbroken uit de bron met dat nummer (15 tot 250 tekens, Frans, zonder dubbele aanhalingstekens); leeg als er geen is. "uitleg": hoogstens 20 Nederlandse woorden, met de voorwaarde of uitzondering die de lezer moet kennen; alleen wat in de bronnen staat, niets uit eigen kennis.
Antwoord uitsluitend met JSON: {"inwoner":{"uitkomst":"onzeker","bron":0,"citaat":"","uitleg":""},"niet_ingezetene":{"uitkomst":"onzeker","bron":0,"citaat":"","uitleg":""}}`;

/** Leest de lezerscontrole en kijkt haar na: bij een gevoelig thema wordt ja of nee zonder letterlijk citaat "onzeker". Null bij een onbruikbaar antwoord. */
export function leesLezers(ruw: string, thema: Thema, bronnen: Bewijs[]): Lezers | null {
  const j = haalJson<Record<string, Record<string, unknown>>>(ruw);
  if (!j || GROEPEN.some((g) => !["ja", "nee", "onzeker"].includes(String(j[g]?.uitkomst)))) return null;
  const gevoelig = GEVOELIG.includes(thema);
  const groepen = {} as Lezers["groepen"];
  for (const g of GROEPEN) {
    const x = j[g], bron = bronnen[Number(x.bron)] as Bewijs | undefined, citaat = String(x.citaat || "").slice(0, 600);
    const bewezen = !!bron && citaatStaatErin(citaat, bron);
    groepen[g] = { uitkomst: gevoelig && !bewezen ? "onzeker" : (x.uitkomst as "ja" | "nee" | "onzeker"), uitleg: String(x.uitleg || "").slice(0, 300), bron: bewezen ? bron!.url : null, citaat: bewezen ? citaat : "" };
  }
  const onzeker = GROEPEN.filter((g) => groepen[g].uitkomst === "onzeker");
  if (gevoelig && onzeker.length) return { ok: false, groepen, reden: `voor wie: onzeker voor ${onzeker.map((g) => GROEP_NAAM[g]).join(" en ")} (${thema})` };
  if (!GROEPEN.some((g) => groepen[g].uitkomst === "ja")) return { ok: false, groepen, reden: "voor wie: geldt voor geen van beide lezersgroepen zeker" };
  return { ok: true, groepen, reden: "" };
}
const GROEP_NAAM: Record<Groep, string> = { inwoner: "wie vast in Frankrijk woont", niet_ingezetene: "wie in Nederland of België woont en een tweede huis in Frankrijk heeft" };

/** Zegt een zin in de tekst dat het voor deze groep niet geldt? */
function sluitUit(tekst: string, g: Groep): boolean {
  const wie = g === "niet_ingezetene" ? /tweede (?:huis|woning)|niet-ingezeten|(?:buiten|niet (?:vast )?in) frankrijk|in nederland|in belgie|fiscaal inwoner|hoofdverblijf/ : /hoofdverblijf|vast in frankrijk|woon|inwoner/;
  return tekst.split(/(?<=[.!?])\s+|\n+/).map(normaliseer).some((z) => wie.test(z) && /\b(?:niet|geen|alleen|uitsluitend)\b/.test(z));
}
const OVERZEE = /outre-mer|guadeloupe|martinique|guyane|reunion|mayotte|saint-pierre|saint-martin|saint-barth/;
/** Vaste controles in code voor een overheidsbericht: lengte, vasteland, overzee en de groep waarvoor het niet geldt. */
export function berichtControle(p: Pick<Pagina, "tekst">, l: Lezers, thema: Thema): (s: { kop: string; samenvatting: string; tekst: string }) => string[] {
  const bron = normaliseer(p.tekst);
  // Een eigen datum of bedrag voor overzee, met de opsomming eronder.
  const eigenOverzee = bron.replace(/\n- /g, " - ").split("\n").some((a) => OVERZEE.test(a) && (franseDatums(a).some((d) => d.d) || /\d ?(?:€|%)/.test(a) || /dates differentes|baisse|specifique/.test(a)));
  return (s) => {
    const uit: string[] = [], alles = normaliseer(`${s.kop}\n${s.samenvatting}\n${s.tekst}`);
    const n = s.tekst.split(/\s+/).filter(Boolean).length;
    if (s.kop.length > MAX_KOP) uit.push(`kop telt ${s.kop.length} tekens, hoogstens ${MAX_KOP}: maak er een kop van vijf of zes woorden van`);
    if (n < WOORDEN[0] || n > WOORDEN[1]) uit.push(`tekst telt ${n} woorden, moet ${WOORDEN[0]} tot ${WOORDEN[1]} zijn${n > WOORDEN[1] ? `: schrap minstens ${n - WOORDEN[1] + 10} woorden door hele zinnen weg te laten, eerst achtergrond, bijzaken en uitzonderingen die bijna niemand raken` : ""}`);
    if (/vasteland|moederland/.test(alles) && !/continental/.test(bron)) uit.push("schrijf niet vasteland of moederland maar Europees Frankrijk (met Corsica)");
    if (eigenOverzee && !/overzee|guadeloupe|martinique|guyana|reunion|mayotte|saint-/.test(alles)) uit.push("de pagina maakt onderscheid met de overzeese gebieden: noem dat in één zin");
    for (const g of GROEPEN) if (l.groepen[g].uitkomst === "nee" && !sluitUit(`${s.samenvatting}\n${s.tekst}`, g)) uit.push(`zeg in de tekst dat het niet geldt voor ${GROEP_NAAM[g]}`);
    if (thema === "belasting" && l.groepen.niet_ingezetene.uitkomst !== "ja" && /\bbelastingplichtig/.test(alles)) uit.push("schrijf niet belastingplichtig: ook iemand zonder woonplaats in Frankrijk kan dat zijn");
    return uit;
  };
}

/** Schrijfregels voor een kort overheidsbericht; ze gaan voor op de algemene opdracht. */
export function schrijfOpdracht(o: Pick<Oordeel, "kern" | "soort" | "thema">, l: Lezers): string {
  // Geldt het gewoon voor iedereen (een winkelprijs), dan hoeft de tekst daar niets over te zeggen: elke toevoeging staat niet in de bron.
  const iedereen = !GEVOELIG.includes(o.thema) && GROEPEN.every((g) => l.groepen[g].uitkomst === "ja");
  const wie = iedereen ? "- het geldt voor iedereen; zeg niets over nationaliteit, woonplaats of een tweede huis" : GROEPEN.map((g) => `- ${GROEP_NAAM[g]}: ${l.groepen[g].uitkomst === "ja" ? "geldt" : l.groepen[g].uitkomst === "nee" ? "geldt NIET" : "staat niet vast, beweer hier niets over"}${l.groepen[g].uitleg ? ` (${l.groepen[g].uitleg})` : ""}`).join("\n");
  return `VOOR DIT BERICHT GELDEN DEZE REGELS; ze gaan voor op de regels hierboven:
a. Schrijf alleen over dit punt: ${o.kern} Andere onderwerpen op de pagina laat je weg.
b. De tekst heeft zes of zeven korte zinnen in twee alinea's, samen 100 tot 150 woorden; mik op 120. Kies wat telt en laat de rest weg, ook als het op de pagina staat. De kop telt vijf of zes woorden en hoogstens ${MAX_KOP} tekens.
c. Begin met wat de lezer merkt of moet doen, met ${o.soort === "termijn" ? "de uiterste datum" : "de datum"} en het bedrag als die er zijn. Volg niet de volgorde van de pagina. Geen slotalinea "Wat betekent dit voor jou". Laat achtergrond, toezicht, geschiedenis van de wet en herhaling weg.
d. Voor wie het geldt, nagekeken in officiële bronnen:
${wie}
${iedereen ? "" : "Zeg in de eerste of tweede alinea voor wie het niet geldt. "} Schrijf nooit alsof iets voor iedereen geldt ("wie belasting betaalt", "wie in Frankrijk ...") als dat hierboven niet staat.
e. "France métropolitaine" of "métropole" is Europees Frankrijk met Corsica, nooit het vasteland. Heeft de pagina andere data of bedragen voor overzeese gebieden of enkele departementen, zeg dat dan in één zin.
f. "Jusqu'au 10" is tot en met de tiende. Bij "à minuit" schrijf je tot het einde van die dag. De naam van een menu, formulier of dienst geef je ook in het Frans, hoogstens twee keer. Schrijf nooit een webadres: impots.gouv.fr heet "de site van de Franse belastingdienst".`;
}

// ---- Dubbel ---------------------------------------------------------------------------------------------------------------------------
/** Woorden die bij elke prijsverhoging of nieuwe regel horen en dus niets zeggen over het onderwerp. */
const ALGEMEEN = /^(?:prix|prijs|prijzen|tarif|tarieven?|hausse|baisse|augment|duurder|goedkoper|stijg|daal|verhoog|omhoog|omlaag|nouve|nieuw|change|verander|wijzig|regle|regel|partir|vanaf|janvier|januari|fevrier|februari|mars|maart|avril|april|juin|juni|juillet|juli|aout|augustus|septemb|octobre|oktober|novemb|decemb|france|frans|frankrijk|francais|annee|jaar|euro|procent|entree?|vigueur|geldt|gaat|gaan|komt|komen|krijg|meer|minder|quel|comment|desormais|wanneer|date|datum|data|mois|maand|week|semaine|service|public|officiel)/;
const onderwerpen = (t: string) => new Set([...kernwoorden(t), ...normaliseer(t).split(/[^a-z0-9]+/).filter((w) => ["gaz", "gas", "tva", "btw", "dpe", "aow"].includes(w))].filter((w) => !/^\d+$/.test(w) && !ALGEMEEN.test(w)));
/** Delen twee teksten een woord dat het onderwerp noemt? "Tabak duurder per 1 januari" en "gas duurder per 1 januari" delen er geen. */
export function deeltOnderwerp(a: string, b: string): boolean {
  const B = [...onderwerpen(b)];
  return [...onderwerpen(a)].some((w) => B.some((x) => x === w || (Math.min(x.length, w.length) >= 3 && (x.startsWith(w) || w.startsWith(x)))));
}

/** Een geplaatst bericht: `tekst` is de samenvatting, `koppen` de originele bronkoppen (alleen om het onderwerp te herkennen). */
export interface Bekend { kop: string; tekst: string; koppen?: string; datum?: string }
export const SYSTEEM_DUBBEL = `Je krijgt een nieuw overheidsbericht en een paar berichten die al op onze site staan en een woord delen. Vertelt een daarvan de lezer al hetzelfde nieuws: dezelfde maatregel, verandering of prijsstijging van hetzelfde? Een andere bewoording of meer details maakt het geen ander nieuws: "gasprijs stijgt 3,9% in januari" en "referentieprijs voor gas 3,9 procent hoger per 1 januari" zijn hetzelfde.
Ander nieuws is het wel als het over iets anders gaat (tabak duurder en gas duurder), als het eerdere bericht alleen een plan, overleg of verwachting meldde en er nu een besluit is ("datum opnieuw bespreekbaar" en "datum vervroegd"), of als het eerdere bericht het onderwerp maar zijdelings noemt.
Noem het bericht dat er het dichtst bij komt en zeg hoe het zich verhoudt: "hetzelfde" (de lezer weet dit al), "plan" (toen alleen een plan, overleg, voorstel of verwachting, of nog met de oude datum of het oude bedrag; nu is het besloten) of "anders" (iets anders).
Antwoord uitsluitend met JSON: {"kop": "<de kop van dat bericht, letterlijk overgenomen>", "verhouding": "hetzelfde"} of, als niets in de buurt komt, {"kop": null, "verhouding": "anders"}.`;
/** Hooguit zoveel berichten met een gedeeld onderwerpwoord gaan naar het model, nieuwste eerst. */
const MAX_LIJKEND = 30;
/**
 * Kop van het geplaatste bericht met hetzelfde nieuws, of null. De code kiest eerst de berichten die een onderwerpwoord delen: tabak komt zo nooit naast gas te
 * liggen. Alleen daarover oordeelt het schrijfmodel, met de letterlijke kop als antwoord (in de proef van 30-12-2026 kreeg het goedkope model alle koppen met een
 * nummer en verdween de tabaksprijs achter een bericht over voedselprijzen). Een modelfout gaat omhoog: het item blijft dan open.
 */
export async function zoekDubbel(nieuws: { titel: string; kern: string }, bekend: Bekend[], client: ModelClient): Promise<string | null> {
  const lijkend = bekend.filter((b) => deeltOnderwerp(`${nieuws.kern} ${nieuws.titel}`, `${b.kop} ${b.tekst} ${b.koppen ?? ""}`))
    .sort((a, b) => (b.datum ?? "").localeCompare(a.datum ?? "")).slice(0, MAX_LIJKEND);
  if (!lijkend.length) return null;
  const user = `Nieuw: ${nieuws.kern}\nFranse kop: ${nieuws.titel}\n\nAl op de site:\n${lijkend.map((b) => `- Kop: ${b.kop}\n  ${b.datum ? `(${b.datum.slice(0, 10)}) ` : ""}${b.tekst.slice(0, 240)}`).join("\n")}`;
  // Koppen met een aanhalingsteken breken de JSON; daarom geldt ook een bekende kop die gewoon in het antwoord staat.
  for (let n = 0; n < 2; n++) {
    const ruw = await client.tekst({ label: "dubbel", model: modelSynthese(), system: SYSTEEM_DUBBEL, user, maxTokens: 200 });
    const j = haalJson<{ kop?: unknown; verhouding?: unknown }>(ruw);
    if (j ? j.verhouding === "plan" || j.verhouding === "anders" : /"verhouding"\s*:\s*"(?:plan|anders)"/.test(ruw)) return null;
    if (j ? j.verhouding !== "hetzelfde" : !/"verhouding"\s*:\s*"hetzelfde"/.test(ruw)) continue;
    const b = lijkend.find((x) => vlak(j ? String(j.kop ?? "") : ruw).includes(vlak(x.kop)));
    if (b) return b.kop;
    if (j && typeof j.kop === "string" && j.kop) return null; // een kop die niet in de lijst staat
  }
  throw new Error("dubbelcontrole: onbruikbaar antwoord");
}

// ---- Bestaand bericht nakijken -------------------------------------------------------------------------------------------------------
export interface Afwijking { zin: string; pagina: string; nu: string }
export const SYSTEEM_BIJWERKEN = `Een pagina van de Franse overheid is bijgewerkt nadat wij er een bericht over schreven. Vergelijk ons bericht met de pagina van nu. Noem elke zin in ons bericht die volgens de pagina niet meer klopt: een andere datum, een ander bedrag, een andere voorwaarde, of iets dat is vervallen of besloten. Wat de pagina niet noemt telt niet, andere woorden voor hetzelfde ook niet, en een zin die nog waar is maar minder precies dan de pagina evenmin. Zet "nog_waar" op true als de zin op zichzelf nog klopt.
Antwoord uitsluitend met JSON: {"afwijkingen":[{"nog_waar":false,"zin":"de hele zin, letterlijk uit ons bericht","pagina":"de zin die nu op de pagina staat, letterlijk in het Frans, zonder dubbele aanhalingstekens","nu":"wat er nu geldt, in één Nederlandse zin"}]}. Klopt alles nog, geef dan een lege lijst.`;
/** De zinnen die niet meer kloppen; beide citaten zijn in code nagekeken. Een onbruikbaar antwoord is een fout, geen lege lijst. */
export async function vergelijkBericht(b: { kop: string; samenvatting: string; tekst: string }, p: Pagina, client: ModelClient): Promise<Afwijking[]> {
  const user = `ONS BERICHT\nKop: ${b.kop}\nSamenvatting: ${b.samenvatting}\nTekst:\n${b.tekst}\n\nPAGINA (bijgewerkt op ${p.bijgewerkt ?? p.gepubliceerd})\n${p.titel}\n${p.tekst}`;
  for (let n = 0; n < 2; n++) {
    const j = haalJson<{ afwijkingen?: unknown }>(await client.tekst({ label: "bijwerken", model: modelSynthese(), system: SYSTEEM_BIJWERKEN, user, maxTokens: 1500 }));
    if (!j || !Array.isArray(j.afwijkingen)) continue;
    const ons = { titel: `${b.kop}\n${b.samenvatting}`, tekst: b.tekst };
    return (j.afwijkingen as Record<string, unknown>[]).filter((x) => x?.nog_waar !== true).map((x) => ({ zin: String(x?.zin || ""), pagina: String(x?.pagina || ""), nu: String(x?.nu || "").slice(0, 300) }))
      .filter((x) => citaatStaatErin(x.zin, ons) && citaatStaatErin(x.pagina, p));
  }
  throw new Error("bijwerken: onbruikbaar antwoord");
}

// ---- De stap --------------------------------------------------------------------------------------------------------------------------
export const UITKOMSTEN = ["afgewezen", "al een bericht", "bestaand bericht bijwerken", "dubbel", "wacht", "geschreven", "tegengehouden", "fout"] as const;
/** Eén item in de stapdetails; hieruit leest een volgende ronde wat al behandeld is (er is geen tabel). */
export interface Regel {
  url: string; titel: string; feedDatum: string; uitkomst: (typeof UITKOMSTEN)[number]; reden: string;
  gepubliceerd?: string; bijgewerkt?: string | null; oordeel?: Oordeel; pogingen?: number; dollar?: number;
  bericht?: { kop: string; samenvatting: string; tekst: string; categorie: string; relevantie: number; bronregel: string };
  controle?: { poortEersteVersie: string[]; feiten: { ernstig: number; klein: number; punten: Feitfout[] }[]; slot: string[] };
  berichtId?: string;
  lezers?: Lezers;
  /** Alleen bij "bestaand bericht bijwerken": de zinnen die niet meer kloppen, met wat de pagina nu zegt. */
  bijwerken?: Afwijking[];
}
export interface Opties {
  opslag: Opslag; client: ModelClient | null; cfg: MotorConfig; nu: number;
  /** Items van deze oogst: hun feeddatum is nieuwer dan de bewaarde als de pagina is bijgewerkt. */
  vers: BronItem[];
  fetchFn?: typeof fetch;
  /** Poort, herkansing en feitencontrole uit motor.ts (daar staan ze al; hier niet nagebouwd). */
  controleer: (s: Synthese, c: Cluster, client: ModelClient) => Promise<{ s: Synthese; uitslag: PoortUitslag }>;
  /** Alleen bij stand aan: bewaart en publiceert het bericht en geeft het id. */
  plaats: (s: Synthese, c: Cluster) => Promise<string>;
  /** Wordt tussentijds gevuld, zodat bij een tijdafkap bewaard blijft wat al gedaan is. */
  regels?: Regel[];
  verlopen?: () => boolean;
}

const NL_MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
export function bronregel(p: Pick<Pagina, "gepubliceerd" | "bijgewerkt">): string {
  const [j, m, d] = (p.bijgewerkt ?? p.gepubliceerd).split("-").map(Number);
  return `Bron: Service-Public, bijgewerkt ${d} ${NL_MAAND[m - 1]} ${j}`;
}
const artikelId = (url: string) => (url.match(/\/actualites\/(A\d+)/) || [])[1] ?? null;
const aantalZinnen = (a: Afwijking[] | undefined) => (a?.length ? `${a.length} ${a.length === 1 ? "zin klopt" : "zinnen kloppen"} niet meer` : "geen zin gevonden die niet meer klopt");
const kort = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

/** Modelkosten van deze kalendermaand (Franse tijd) in dollar, uit de stap `verbruik` van de bewaarde rondes. */
export function maandkosten(runs: { gestartOp: string; stappen: unknown[] }[], nu: number): number {
  const maand = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }).slice(0, 7);
  let som = 0;
  for (const r of runs) {
    if (maand(Date.parse(r.gestartOp)) !== maand(nu)) continue;
    for (const s of r.stappen as StapResultaat[]) if (s?.stap === "verbruik") som += Number((s.detail as { dollar?: unknown } | undefined)?.dollar) || 0;
  }
  return Math.round(som * 1e4) / 1e4;
}

export async function draaiOverheidsbericht(o: Opties, stand: OverheidsberichtStand): Promise<StapResultaat> {
  const regels = o.regels ?? [];
  const detail: Record<string, unknown> = { stand, regels };
  const klaar = (over?: string): StapResultaat => ({ stap: STAP, ok: true, aantal: regels.filter((r) => r.uitkomst === "geschreven").length, detail: over ? { ...detail, overgeslagen: over } : detail });
  if (stand === "uit") return klaar("schakelaar staat op uit");
  if (!o.client) return klaar("geen model");
  const echt = o.client;
  const besteed = (alles = false) => Object.entries(echt.verbruikPerLabel ?? {}).reduce((t, [l, x]) => t + (alles || l.startsWith("overheid:") ? x.dollar : 0), 0);
  const { nu, opslag } = o;

  // Wat eerdere rondes al deden en kostten. Lukt dit lezen niet, dan stopt de stap (fout omhoog): zonder kostenstand wordt er niets uitgegeven.
  const runs = await opslag.stappenSinds(new Date(nu - 32 * DAG).toISOString());
  const maand = Math.round((maandkosten(runs, nu) + besteed(true)) * 1e4) / 1e4;
  detail.maandDollar = maand;
  if (maand > KOSTENSTOP_DOLLAR) return klaar(`kostenstop: ${maand} dollar deze maand, grens ${KOSTENSTOP_DOLLAR}`);
  const eerder = new Map<string, Regel>();
  const geschreven: Bekend[] = [];
  let vandaag = 0;
  for (const r of [...runs].sort((a, b) => a.gestartOp.localeCompare(b.gestartOp))) {
    for (const s of r.stappen as StapResultaat[]) {
      if (s?.stap !== STAP) continue;
      for (const x of ((s.detail as { regels?: Regel[] } | undefined)?.regels ?? [])) {
        eerder.set(x.url, x);
        // Een tegengehouden bericht telt mee voor de dag: het heeft evenveel gekost.
        if ((x.uitkomst === "geschreven" || x.uitkomst === "tegengehouden") && r.gestartOp >= dagStart(nu)) vandaag += 1;
        if (x.uitkomst === "geschreven" && x.bericht) geschreven.push({ kop: x.bericht.kop, tekst: x.bericht.samenvatting, koppen: x.titel, datum: r.gestartOp });
      }
    }
  }

  // De eigen rij: alleen Service-Public voor particulieren (de feed bevat ook pagina's voor ondernemers), bewaarde items plus de feed van nu.
  const vanaf = new Date(nu - WACHT_DAGEN * DAG).toISOString();
  const rij = new Map<string, BronItem>();
  for (const i of [...(await opslag.radarOverheidItems(vanaf)), ...o.vers]) {
    if (i.bronId !== BRON_ID || !/\/particuliers\/actualites\/A\d+/.test(i.url) || Date.parse(i.gepubliceerdOp) < Date.parse(vanaf) || Date.parse(i.gepubliceerdOp) > nu) continue;
    const b = rij.get(i.url);
    if (!b || Date.parse(b.gepubliceerdOp) < Date.parse(i.gepubliceerdOp)) rij.set(i.url, i);
  }
  const open = [...rij.values()].filter((i) => {
    const e = eerder.get(i.url);
    if (!e || Date.parse(e.feedDatum) < Date.parse(i.gepubliceerdOp)) return true;
    return e.uitkomst === "wacht" || (e.uitkomst === "fout" && (e.pogingen ?? 1) < MAX_POGINGEN);
  }).sort((a, b) => a.gepubliceerdOp.localeCompare(b.gepubliceerdOp));
  detail.open = open.length;
  if (!open.length) return klaar();

  const basis = metLabel(echt, "overheid");
  const client: ModelClient = { tekst: (a) => { if (o.verlopen?.()) throw new Error("tijdbudget op"); return basis.tekst(a); } };
  const inBeeld = (await opslag.berichtenVoorRedactie(new Date(nu - DUBBEL_DAGEN * DAG).toISOString(), 1000)).filter((b) => b.status === "gepubliceerd" && Date.parse(b.gepubliceerdOp) <= nu);
  const bekend: Bekend[] = [...inBeeld.map((b) => ({ kop: b.kop, tekst: b.samenvatting, koppen: b.bronnen.map((x) => x.origineleKop).join(" "), datum: b.gepubliceerdOp })), ...geschreven];
  const vanOns = await opslag.berichtenMetBronUrl(open.map((i) => artikelId(i.url)).filter((x): x is string => !!x));
  const keuze: { regel: Regel; pagina: Pagina; item: BronItem; bewijs: Bewijs[] }[] = [];

  const mislukt = (r: Regel, e: unknown) => {
    const tijd = kort(e) === "tijdbudget op", v = eerder.get(r.url);
    const eerst = v?.uitkomst === "fout" && v.feedDatum === r.feedDatum ? v.pogingen ?? 1 : 0;
    Object.assign(r, { uitkomst: "fout", reden: kort(e), pogingen: eerst + (tijd ? 0 : 1) });
  };
  for (const item of open.slice(0, MAX_BEOORDELEN_PER_RUN)) {
    if (o.verlopen?.()) break;
    const regel: Regel = { url: item.url, titel: item.titel, feedDatum: item.gepubliceerdOp, uitkomst: "fout", reden: "niet afgemaakt" };
    regels.push(regel);
    const zet = (uitkomst: Regel["uitkomst"], reden: string) => Object.assign(regel, { uitkomst, reden });
    const vooraf = besteed();
    try {
      const p = await haalPaginaServicePublic(item.url, o.fetchFn);
      Object.assign(regel, { titel: regel.titel || p.titel, gepubliceerd: p.gepubliceerd, bijgewerkt: p.bijgewerkt });
      const laatste = p.bijgewerkt ?? p.gepubliceerd;
      const eigen = vanOns.filter((b) => b.url.includes(`/actualites/${artikelId(item.url)}`) && Date.parse(b.gepubliceerdOp) <= nu);
      const live = eigen.find((b) => b.status === "gepubliceerd" && b.redactie !== "weg");
      if (live) {
        const nieuwer = Date.parse(laatste) > Date.parse(live.gepubliceerdOp);
        regel.berichtId = live.berichtId;
        if (nieuwer) {
          const b = await opslag.redactieBericht(live.berichtId);
          regel.bijwerken = b ? await vergelijkBericht(b, p, client) : [];
        }
        zet(nieuwer ? "bestaand bericht bijwerken" : "al een bericht", `"${live.kop}" is al geplaatst uit deze pagina${nieuwer ? `; de pagina is daarna bijgewerkt op ${laatste}, ${aantalZinnen(regel.bijwerken)}` : ""}`);
        continue;
      }
      if (eigen.some((b) => b.redactie === "weg")) { zet("afgewezen", "de redactie haalde een bericht over deze pagina weg"); continue; }
      const v = eerder.get(item.url);
      if (v?.uitkomst === "geschreven" || v?.uitkomst === "bestaand bericht bijwerken") {
        // Proefstand: het proefbericht staat niet op de site, maar zou er bij stand aan wel staan.
        if (v.bericht) {
          regel.bericht = v.bericht; // meenemen, zodat een volgende wijziging weer te vergelijken is
          regel.bijwerken = await vergelijkBericht(v.bericht, p, client);
        }
        zet("bestaand bericht bijwerken", `over deze pagina is al een proefbericht geschreven${v.bericht ? ` ("${v.bericht.kop}")` : ""}; de pagina is bijgewerkt op ${laatste}, ${aantalZinnen(regel.bijwerken)}`);
        continue;
      }
      const oud = Date.parse(p.gepubliceerd) < nu - OUD_DAGEN * DAG;
      if (oud && (!p.bijgewerkt || Date.parse(p.bijgewerkt) < nu - OUD_DAGEN * DAG)) { zet("afgewezen", `oude pagina (gepubliceerd ${p.gepubliceerd}), niet recent bijgewerkt`); continue; }
      if (p.overzicht) { zet("afgewezen", "overzichtslijst met links"); continue; }
      let oordeel: Oordeel | null = v?.uitkomst === "wacht" && v.oordeel?.ja && v.bijgewerkt === p.bijgewerkt ? v.oordeel : null;
      if (!oordeel) {
        const user = `Vandaag is het ${new Date(nu).toISOString().slice(0, 10)}. De pagina is gepubliceerd op ${p.gepubliceerd}${p.bijgewerkt ? ` en bijgewerkt op ${p.bijgewerkt}` : ""}.\n\nTitel: ${p.titel}\n\nPaginatekst:\n${p.tekst}`;
        // Eén herkansing: een aanhalingsteken in een citaat kan de JSON breken.
        for (let n = 0; n < 2 && !oordeel; n++) oordeel = leesOordeel(await client.tekst({ label: "oordeel", model: modelSynthese(), system: SYSTEEM_OORDEEL, user, maxTokens: 1500 }), p, nu);
        if (!oordeel) throw new Error("oordeel: onbruikbaar antwoord");
      }
      regel.oordeel = oordeel;
      if (!oordeel.ja) { zet("afgewezen", oordeel.reden); continue; }
      if (oud && !alineaHeeftDatum(oordeel.citaten.nieuws!, p)) { zet("afgewezen", `oude pagina (gepubliceerd ${p.gepubliceerd}): de verandering heeft in de tekst geen datum`); continue; }
      const dubbel = await zoekDubbel({ titel: p.titel, kern: oordeel.kern }, bekend, client);
      if (dubbel) { zet("dubbel", `staat al op de site: "${dubbel}"`); continue; }
      // Voor wie geldt het? Vóór het schrijven, met de officiële pagina's waar deze pagina naar verwijst.
      const bewijs: Bewijs[] = [{ url: item.url, titel: p.titel, tekst: p.tekst }];
      const adressen = [...(VASTE_PAGINAS[oordeel.thema] ?? []), ...p.links].slice(0, MAX_BEWIJSPAGINAS);
      for (const x of await Promise.all(adressen.map((u) => haalPagina(u, o.fetchFn).catch(() => null)))) if (x) bewijs.push({ url: x.url, titel: x.titel, tekst: x.tekst });
      let lezers: Lezers | null = oordeel === v?.oordeel && v.lezers?.ok ? v.lezers : null;
      const vraag = `Nieuws: ${oordeel.kern}\nBewijs op de pagina: ${Object.values(oordeel.citaten).join(" / ")}\n\n${bewijs.map((b, n) => `BRON ${n}: ${b.titel}\n${b.tekst}`).join("\n\n")}`;
      for (let n = 0; n < 2 && !lezers; n++) lezers = leesLezers(await client.tekst({ label: "lezers", model: modelControle(), system: SYSTEEM_LEZERS, user: vraag, maxTokens: 3000 }), oordeel.thema, bewijs);
      if (!lezers) throw new Error("lezerscontrole: onbruikbaar antwoord");
      regel.lezers = lezers;
      if (!lezers.ok) { zet("afgewezen", lezers.reden); continue; }
      zet("wacht", "gekozen, nog niet geschreven");
      keuze.push({ regel, pagina: p, item, bewijs });
    } catch (e) {
      mislukt(regel, e);
    } finally {
      regel.dollar = Math.round((besteed() - vooraf) * 1e4) / 1e4;
    }
  }

  // Schrijven: de dichtstbijzijnde datum eerst, hooguit één per dag. De rest wacht (tot WACHT_DAGEN).
  keuze.sort((a, b) => a.regel.oordeel!.datum!.localeCompare(b.regel.oordeel!.datum!));
  for (const k of keuze) {
    if (vandaag >= MAX_PER_DAG || o.verlopen?.()) break;
    const { regel, pagina, item, bewijs } = k, oordeel = regel.oordeel!, lezers = regel.lezers!;
    const vooraf = besteed();
    try {
      const c: Cluster = { sleutel: item.url, items: [{ ...item, titel: pagina.titel, samenvatting: ontsnap(ontsnap(item.samenvatting)), gepubliceerdOp: `${pagina.bijgewerkt ?? pagina.gepubliceerd}T08:00:00.000Z`, artikelTekst: pagina.tekst }], opdracht: schrijfOpdracht(oordeel, lezers), controle: berichtControle(pagina, lezers, oordeel.thema) };
      // De officiële pagina die bewijst voor wie het geldt hoort bij de bronnen, ook voor de feitencontrole.
      for (const b of bewijs.slice(1)) if (GROEPEN.some((g) => lezers.groepen[g].bron === b.url)) c.items.push({ ...c.items[0], url: b.url, bronNaam: b.url.includes("impots.gouv.fr") ? "impots.gouv.fr" : item.bronNaam, titel: b.titel, samenvatting: "", artikelTekst: b.tekst });
      let eerste = await synthetiseer(c, client);
      if (!eerste) { Object.assign(regel, { uitkomst: "afgewezen", reden: "schrijfmodel: te weinig inhoud of geen nieuwsfeit" }); continue; }
      const bericht = (s: Synthese) => ({ kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst, categorie: s.categorie, relevantie: s.relevantie, bronregel: bronregel(pagina) });
      regel.bericht = bericht(eerste);
      // De gewone score telt hier niet (één bron en een datum op middernacht halen de drempel nooit); de relevantie-eis wel.
      if (eerste.relevantie < o.cfg.minRelevantie) { Object.assign(regel, { uitkomst: "afgewezen", reden: `relevantie ${eerste.relevantie}, onder ${o.cfg.minRelevantie}` }); continue; }
      const vormEerste = kwaliteitsPoort(eerste, c, o.cfg).redenen;
      // Lengte en kop: gericht laten bijwerken met de eigen vorige versie erbij. De gewone herkansing schrijft opnieuw en komt weer te lang uit (gemeten 30-12-2026).
      for (let n = 0, punten = vormEerste; n < MAX_INKORTEN && punten.length; n++) {
        const beter = leesSynthese(await client.tekst({ label: "inkorten", model: modelSynthese(), system: systeemSynthese(c), user: `${bouwInvoer(c)}${verbeterOpdracht(eerste, punten, true)}`, maxTokens: 4000, bewaar: "systeem" }));
        if (!beter) break;
        eerste = { ...eerste, kop: beter.kop, samenvatting: beter.samenvatting, tekst: beter.tekst };
        punten = kwaliteitsPoort(eerste, c, o.cfg).redenen;
      }
      const feiten: NonNullable<Regel["controle"]>["feiten"] = [];
      const volg: ModelClient = { tekst: async (a) => {
        const t = await client.tekst(a);
        const f = a.label === "feitencontrole" ? leesFeiten(t, c.items.length) : null;
        if (f) feiten.push({ ernstig: f.fouten.filter((x) => x.ernst === "ernstig").length, klein: f.fouten.filter((x) => x.ernst === "klein").length, punten: f.fouten });
        return t;
      } };
      const { s, uitslag } = await o.controleer(eerste, c, volg);
      regel.bericht = bericht(s);
      regel.controle = { poortEersteVersie: vormEerste, feiten, slot: uitslag.redenen };
      vandaag += 1;
      // Zonder een geslaagde feitencontrole in deze ronde wordt er nooit geplaatst.
      if (!uitslag.ok || uitslag.redenen.length || !feiten.length) { Object.assign(regel, { uitkomst: "tegengehouden", reden: uitslag.redenen.join("; ") || "niet gecontroleerd" }); continue; }
      if (stand === "aan") {
        if (o.verlopen?.()) throw new Error("tijdbudget op");
        regel.berichtId = await o.plaats({ ...s, tekst: `${s.tekst}\n\n${bronregel(pagina)}.` }, c);
      }
      Object.assign(regel, { uitkomst: "geschreven", reden: stand === "aan" ? "geplaatst" : "proef: niet geplaatst" });
    } catch (e) {
      mislukt(regel, e);
    } finally {
      regel.dollar = Math.round(((regel.dollar ?? 0) + besteed() - vooraf) * 1e4) / 1e4;
    }
  }
  detail.dollar = Math.round(besteed() * 1e4) / 1e4;
  return klaar();
}

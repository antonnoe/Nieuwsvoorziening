// Overheidsbericht (30-12-2026, ontwerp en keuring "officiële bronnen"). Een eigen rij voor nieuws van Service-Public voor particulieren, los van de nieuwste
// artikelen: die pagina's komen op middernacht gedateerd en pas uren later binnen, en stonden daardoor altijd achter honderden persartikelen (130 van 196 nooit bekeken).
// Per nieuw item leest de motor de pagina zelf, toetst het schrijfmodel vier eisen met een letterlijk citaat (de citaten en de datum worden hier in code nagekeken),
// en schrijft hooguit één bericht per dag met de gewone schrijfopdracht, poort en feitencontrole.
// Stand (data/config.json, "overheidsbericht"): uit, proef (alles alleen in de stapdetails van nv_oogst_runs, niets in nv_berichten), voorstel (een concept dat
// alleen de beheerder ziet en plaatst) of aan (plaatst zelf; doet niets zolang VANZELF_PLAATSEN_BEVESTIGD hieronder false is).
import type { Keur } from "./keuring";
import { haalPagina } from "./artikel";
import { isOverheidsvoorstel, voorstelReden, type VoorstelGegevens } from "./overheidsvoorstel";
import { haalJson, metLabel, type ModelClient } from "./ai";
import { modelControle, modelSynthese, type MotorConfig, type OverheidsberichtStand } from "./config";
import { leesFeiten, verbeterOpdracht, type Feitfout } from "./feitencontrole";
import type { Opslag } from "./opslag";
import { kwaliteitsPoort, type PoortUitslag } from "./poort";
import { bouwInvoer, leesSynthese, synthetiseer, systeemSynthese } from "./synthese";
import { kernwoorden, normaliseer, ontsnap } from "./tekst";
import { dagStart } from "./tijd";
import type { BronItem, Cluster, StapResultaat, Synthese } from "./types";

/**
 * Tweede slot op de stand "aan". Twee onafhankelijke keuringen (30-12-2026) noemden vanzelf plaatsen onverantwoord: de feitencontrole vergelijkt alleen met de pagina
 * en ziet niet voor wie iets niet geldt. Alleen op true zetten na een nieuwe keuring en een uitdrukkelijk akkoord van de opdrachtgever.
 */
export const VANZELF_PLAATSEN_BEVESTIGD: boolean = false;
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
  /** Een termijn die nog meer dan zes weken weg is: dan opnieuw aanbieden. */
  teVroeg?: boolean;
}

export const SYSTEEM_OORDEEL = `Je beoordeelt of een pagina van de Franse overheid nieuws is voor Nederlanders en Belgen die in Frankrijk wonen of er een (tweede) huis hebben. De meesten wonen er vast: het zijn huiseigenaren, huurders, verhuurders, werkenden, gepensioneerden en ouders. Anderen hebben er alleen een tweede huis. Het is genoeg als het één van die groepen raakt: wijs nooit iets af omdat bezitters van een tweede huis het niet merken, en ook niet omdat vaste bewoners het niet merken.
Zoek op de pagina het ene punt dat voor deze lezers het belangrijkst is en beoordeel alleen dat punt; "kern", "dag" en de citaten gaan alle over dat ene punt, nooit over twee punten samen. Noemt een pagina meer termijnen of regels, kies dan het punt dat huiseigenaren, verhuurders of gewone inwoners geld of een plicht kost. Een uiterste betaaldatum gaat voor op een datum om een betaalwijze te kiezen. Een nieuwe plicht of betaaldatum halverwege of onderaan de pagina gaat voor op het hoofdonderwerp als dat maar in enkele plaatsen geldt.
Vier eisen, alle vier nodig. Geef per eis true of false en een citaat dat het bewijst: letterlijk en ononderbroken overgenomen uit de paginatekst (15 tot 200 tekens, in het Frans, niets weglaten of verbeteren; kies een stuk zonder dubbele aanhalingstekens). Vind je geen letterlijk bewijs, dan is de eis false.
1. nieuws: er begint, stopt of verandert iets (zet "soort" op "verandering"), of er loopt een termijn af om te betalen, aangifte te doen of iets te melden voor huiseigenaren, verhuurders of inwoners (zet "soort" op "termijn"; dan hoeft er niets te veranderen). Uitleg van regels die al golden, een advies, een rapport, een hulpmiddel op een site, een kalender met uitbetaaldagen, nieuwe tarieven waarvan de pagina geen bedrag en geen richting noemt, of een rechterlijke uitspraak in één zaak telt niet.
2. datum: de dag waarop dat ingaat of uiterlijk moet, met die dag in het citaat. De dag waarop een regeling later afloopt is het niet. Zet hem ook in "dag" als jjjj-mm-dd (noemt de pagina alleen een maand, dan de eerste dag daarvan; alleen een jaar, dan 1 januari). De datum van publicatie van de pagina of van een decreet is niet de ingangsdatum, tenzij de pagina zegt dat het toen inging.
3. particulier: het geldt voor particulieren, en niet alleen voor bedrijven, werkgevers, ambtenaren, één beroep, studenten of scholieren, en niet alleen in één stad of regio. Eigenaren en verhuurders van een woning zijn particulieren.
4. merkbaar: iemand uit de doelgroep merkt het in zijn gewone leven: aan wat hij betaalt of krijgt (energie, post, winkelprijzen, tabak, vervoer, belasting, verzekering, loon, pensioen), aan een plicht of termijn, aan een dienst die verandert, of bij reizen, stemmen, winkelen of zijn huis. Het bedrag mag klein zijn en niet iedereen hoeft ermee te maken te hebben, zolang het om iets alledaags gaat voor veel huishoudens. Zorg die de Franse zorgverzekering vergoedt en pensioenen van gewone werknemers tellen mee. Een regeling die alleen voor de laagste inkomens is, voor ontvangers van een bijstands- of werkloosheidsuitkering of voor een zeldzame situatie, telt niet.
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

/** Precies deze datum in de titel of in de alinea van het citaat: het model kiest soms een zin naast de zin met de dag (A17166, 1 oktober 2026 staat in de titel). */
const datumBijCitaat = (dag: string, citaat: string, p: Pick<Pagina, "titel" | "tekst">): boolean =>
  datumInCitaat(dag, citaat) || [p.titel, ...p.tekst.replace(/\n- /g, " - ").split("\n").filter((a) => vlak(a).includes(vlak(citaat)))]
    .some((a) => franseDatums(a).some((x) => x.d !== undefined && x.j !== undefined && dag === iso(x.j, x.m, x.d)));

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
  if (!datumBijCitaat(dag, citaten.datum!, p)) return nee(`datum ${dag} staat niet in het citaat`);
  if (thema === "stemmen") {
    const lijst = Array.isArray(j.verkiezingen) ? j.verkiezingen.map((x) => normaliseer(String(x))) : [];
    if (!lijst.length || lijst.some((x) => !/municipal|communal|europeen|gemeenteraad|europese/.test(x))) return nee("stemnieuws: alleen bij gemeenteraads- of Europese verkiezingen mogen Nederlanders en Belgen stemmen");
  }
  if (soort === "termijn") {
    if (Date.parse(dag) < Date.parse(new Date(nu).toISOString().slice(0, 10))) return nee(`termijn ${dag} is al voorbij`);
  }
  const eind = new Date(nu);
  eind.setUTCMonth(eind.getUTCMonth() + DATUM_VOORUIT_MAANDEN);
  if (Date.parse(dag) < Date.parse(dagStart(nu)) - DATUM_TERUG_DAGEN * DAG) return nee(`datum ${dag} is langer dan ${DATUM_TERUG_DAGEN} dagen voorbij`);
  if (Date.parse(dag) > eind.getTime()) return nee(`datum ${dag} is meer dan ${DATUM_VOORUIT_MAANDEN} maanden weg`);
  if (soort === "termijn" && Date.parse(dag) > nu + TERMIJN_DAGEN * DAG) return { ...nee(`termijn ${dag} is meer dan zes weken weg`), teVroeg: true };
  return { ja: true, reden: modelReden, kern, datum: dag, citaten, soort, thema };
}

// ---- Voor wie geldt het ---------------------------------------------------------------------------------------------------------------
/** Bij deze thema's is onzeker niet plaatsen: daar verschilt het recht of de plicht naar woonplaats of nationaliteit. */
const STRENG: readonly Thema[] = ["belasting", "stemmen", "nationaliteit"];
/** Hier beslist de aansluiting (ingeschreven bij de zorgverzekering, pensioen van een fonds), niet de woonplaats: ook wie in Nederland woont kan aangesloten zijn. */
const AANSLUITING: readonly Thema[] = ["zorg", "uitkering"];
const SP = "https://www.service-public.gouv.fr/particuliers/vosdroits/";
/** Vaste pagina's per thema, naast de links op de pagina zelf. Aanleiding: het voorschot op aftrekposten is er in beginsel niet voor niet-ingezetenen (keuring 30-12-2026). */
const VASTE_PAGINAS: Partial<Record<Thema, string[]>> = { belasting: ["https://www.impots.gouv.fr/international-particulier/questions/mes-charges-reductions-et-credits-dimpots-sont-ils-pris-en"] };
/** Vaste pagina's bij verhuur: F2042 (het verhuurverbod op energielabel geldt voor het hoofdverblijf van de huurder) en F1314 (huurbeperking, niet voor vakantieverhuur en niet in elke gemeente). */
export const VERHUUR_PAGINAS = [`${SP}F2042`, `${SP}F1314`];
const VERHUUR_BRON = /\b(?:location|loyers?|louer|loue|bailleurs?|locataires?)\b/;
export const gaatOverVerhuur = (p: Pick<Pagina, "titel" | "tekst">): boolean => VERHUUR_BRON.test(normaliseer(`${p.titel} ${p.tekst}`));
export const MAX_BEWIJSPAGINAS = 4;
export const GROEPEN = ["inwoner", "niet_ingezetene"] as const;
type Groep = (typeof GROEPEN)[number];
export interface Lezers {
  ok: boolean; reden: string;
  /** `voorwaarde` komt in de tekst en boven de knop; `woorden` moeten letterlijk in de tekst staan. */
  groepen: Record<Groep, { uitkomst: "ja" | "nee" | "onzeker"; voorwaarde: string; woorden: string[]; bron: string | null; citaat: string }>;
  /** Alleen bij zorg en uitkering: waar je bij aangesloten moet zijn. */
  aansluiting: { naam: string; bron: string; citaat: string } | null;
}
export interface Bewijs { url: string; titel: string; tekst: string }

/** Een uitlegpagina als bewijs: de eerste alinea's, plus bij verhuur de zinnen over hoofdverblijf, energielabel en vakantieverhuur die verderop staan. */
export async function haalBewijs(url: string, fetchFn: typeof fetch = fetch, zoek?: RegExp): Promise<Bewijs | null> {
  if (!zoek) {
    const p = await haalPagina(url, fetchFn);
    return p ? { url: p.url, titel: p.titel, tekst: schoonFiche(p.tekst) } : null;
  }
  try {
    const r = await fetchFn(url, { signal: AbortSignal.timeout(9000), redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; Nieuwsvoorziening/1.0; +https://nieuws.infofrankrijk.com/werkwijze)", accept: "text/html" } });
    return r.ok ? leesFiche(await r.text(), r.url || url, zoek) : null;
  } catch {
    return null;
  }
}
const schoonFiche = (t: string) => t.replace(/ ?: titleContent/g, "").replace(/ +([.,)])/g, "$1");
export function leesFiche(html: string, url: string, zoek: RegExp): Bewijs | null {
  const h = html.replace(/<!--[\s\S]*?-->|<(script|style|svg|nav|header|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const titel = kaal((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "");
  const regels = [...new Set([...h.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => schoonFiche(kaal(m[2].replace(/<[^>]+>/g, " ")))).filter((t) => t.length >= 60 && !/courriel|cookie|alertes/i.test(t)))];
  const begin: string[] = [], rest: string[] = [];
  let n = 0;
  for (const t of regels) (n + t.length <= 2500 ? (begin.push(t), (n += t.length)) : rest.push(t));
  let m = 0;
  const gevonden = rest.filter((t) => zoek.test(t) && (m += t.length) <= 3500);
  const tekst = [...begin, ...gevonden].join("\n");
  return titel && tekst ? { url, titel, tekst } : null;
}
const VERHUUR_ZOEK = /meublés? de tourisme|résidence principale|bail d['’]habitation|plupart des? (?:ces )?communes|classes? [A-G]\b/i;

export const SYSTEEM_LEZERS = `Je controleert voor wie een maatregel van de Franse overheid geldt. De lezers zijn Nederlanders en Belgen zonder Franse nationaliteit, in twee groepen:
- inwoner: woont vast in Frankrijk en is daar fiscaal inwoner.
- niet_ingezetene: woont in Nederland of België en heeft een tweede huis in Frankrijk (soms verhuurd).
Je krijgt het nieuws, de pagina (bron 0) en soms andere officiële pagina's (bron 1 en verder). Bepaal per groep: "ja" (het geldt voor een gewoon lid van die groep, of voor het deel dat aan de genoemde voorwaarde voldoet), "nee" (het geldt niet voor die groep, of alleen in een uitzondering) of "onzeker" (de bronnen zeggen het niet en het volgt ook niet uit de aard van de maatregel). Een prijs in een winkel of een tarief geldt voor iedereen die het koopt. Bij belasting, aftrek, zorg, uitkeringen, stemmen en papieren hangt het vaak af van woonplaats, verzekering of nationaliteit: zeg daar alleen ja of nee als een zin uit de bronnen het laat zien, en geef die zin als citaat. Bij twijfel altijd "onzeker".
"citaat": letterlijk en ononderbroken uit de bron met dat nummer (15 tot 250 tekens, Frans, zonder dubbele aanhalingstekens); leeg als er geen is.
"voorwaarde": wat de lezer moet weten om te zien of het voor hem geldt, in hoogstens 15 gewone Nederlandse woorden in de je-vorm (nooit u), beginnend met "als je", "alleen als" of "niet" (bijvoorbeeld "alleen als het het hoofdverblijf van de huurder is", "niet in elke gemeente met woningtekort"). Alleen wat in de bronnen staat. Laat leeg als er geen voorwaarde is of als die vanzelf spreekt ("als je tabak koopt").
"woorden": één of twee Nederlandse woorden of namen die letterlijk zo in je voorwaarde staan en de kern ervan zijn (bijvoorbeeld ["hoofdverblijf"] of ["niet in elke gemeente"], nooit een los "meeste" of "nooit"); ze moeten ook in het bericht komen; leeg bij een lege voorwaarde.
"aansluiting": alleen bij zorg, uitkering en pensioen. Waar moet je bij aangesloten zijn of van wie krijg je het geld ("Assurance maladie", "Agirc-Arrco")? "naam" is die naam, "bron" en "citaat" de zin waarin hij staat. Woonplaats is geen aansluiting.
Gaat het over huren, verhuren of een regel voor huurwoningen, zeg in de voorwaarde dan altijd om welke verhuur het gaat: als hoofdverblijf van de huurder (vast), gemeubileerd, of aan toeristen. Een pagina die te algemeen is ("mag niet meer worden verhuurd") verbeter je met de andere bronnen. Geldt een regel volgens een bron in de meeste maar niet in alle gemeenten, dan hoort dat ook in de voorwaarde.
Antwoord uitsluitend met JSON: {"inwoner":{"uitkomst":"onzeker","bron":0,"citaat":"","voorwaarde":"","woorden":[]},"niet_ingezetene":{"uitkomst":"onzeker","bron":0,"citaat":"","voorwaarde":"","woorden":[]},"aansluiting":{"naam":"","bron":0,"citaat":""}}`;

/** Leest de lezerscontrole en kijkt haar na: bij een thema waar het uitmaakt wordt ja of nee zonder letterlijk citaat "onzeker". Null bij een onbruikbaar antwoord. */
export function leesLezers(ruw: string, thema: Thema, bronnen: Bewijs[]): Lezers | null {
  const j = haalJson<Record<string, Record<string, unknown>>>(ruw);
  if (!j || GROEPEN.some((g) => !["ja", "nee", "onzeker"].includes(String(j[g]?.uitkomst)))) return null;
  const bewijs = (x: Record<string, unknown> | undefined) => {
    const bron = bronnen[Number(x?.bron)] as Bewijs | undefined, citaat = String(x?.citaat || "").slice(0, 600);
    return bron && citaatStaatErin(citaat, bron) ? { bron: bron.url, citaat } : null;
  };
  const groepen = {} as Lezers["groepen"];
  for (const g of GROEPEN) {
    const x = j[g], b = bewijs(x), voorwaarde = String(x.voorwaarde || "").trim().slice(0, 250);
    let woorden = (Array.isArray(x.woorden) ? x.woorden : []).map((w) => String(w).trim()).filter((w) => w.length >= 3 && normaliseer(voorwaarde).includes(normaliseer(w))).slice(0, 2);
    // Zonder opgegeven woorden toetst de code het langste woord van de voorwaarde.
    if (voorwaarde && !woorden.length) woorden = kernwoorden(voorwaarde).sort((a, c) => c.length - a.length).slice(0, 1);
    groepen[g] = { uitkomst: (STRENG.includes(thema) || AANSLUITING.includes(thema)) && !b ? "onzeker" : (x.uitkomst as "ja" | "nee" | "onzeker"), voorwaarde, woorden: voorwaarde ? woorden : [], bron: b?.bron ?? null, citaat: b?.citaat ?? "" };
  }
  const naam = String(j.aansluiting?.naam || "").trim().slice(0, 80), ba = bewijs(j.aansluiting);
  const aansluiting = AANSLUITING.includes(thema) && naam.length >= 3 && ba && normaliseer(ba.citaat).includes(normaliseer(naam)) ? { naam, ...ba } : null;
  const uit = (ok: boolean, reden = ""): Lezers => ({ ok, reden, groepen, aansluiting });
  if (AANSLUITING.includes(thema)) return aansluiting ? uit(true) : uit(false, `voor wie: geen aansluiting gevonden (${thema})`);
  const onzeker = GROEPEN.filter((g) => groepen[g].uitkomst === "onzeker");
  if (STRENG.includes(thema) && onzeker.length) return uit(false, `voor wie: onzeker voor ${onzeker.map((g) => GROEP_NAAM[g]).join(" en ")} (${thema})`);
  if (!GROEPEN.some((g) => groepen[g].uitkomst === "ja")) return uit(false, "voor wie: geldt voor geen van beide lezersgroepen zeker");
  return uit(true);
}
const GROEP_NAAM: Record<Groep, string> = { inwoner: "wie vast in Frankrijk woont", niet_ingezetene: "wie in Nederland of België woont en een tweede huis in Frankrijk heeft" };

/** Zegt een zin in de tekst dat het voor deze groep niet geldt? */
function sluitUit(tekst: string, g: Groep): boolean {
  const wie = g === "niet_ingezetene" ? /tweede (?:huis|woning)|niet-ingezeten|(?:buiten|niet (?:vast )?in) frankrijk|in nederland|in belgie|fiscaal inwoner|hoofdverblijf/ : /hoofdverblijf|vast in frankrijk|woon|inwoner/;
  return tekst.split(/(?<=[.!?])\s+|\n+/).map(normaliseer).some((z) => wie.test(z) && /\b(?:niet|geen|alleen|uitsluitend)\b/.test(z));
}
const OVERZEE = /outre-mer|guadeloupe|martinique|guyane|reunion|mayotte|saint-pierre|saint-martin|saint-barth/;
/** Vaste controles in code voor een overheidsbericht: lengte, vasteland, overzee en de groep waarvoor het niet geldt. */
const MAAND_NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const WOONCLAIM = /tweede (?:huis|woning)|\b(?:woon|woont|wonen|woonachtig)\b[^.]{0,40}\b(?:frankrijk|nederland|belgie)\b|\bin (?:frankrijk|nederland|belgie)[^.]{0,20}\b(?:woon|woont|wonen|woonachtig)\b/;
export function berichtControle(p: Pick<Pagina, "tekst">, l: Lezers, thema: Thema, termijn: string | null = null): (s: { kop: string; samenvatting: string; tekst: string }) => string[] {
  const bron = normaliseer(p.tekst);
  // Een eigen datum of bedrag voor overzee, met de opsomming eronder.
  const eigenOverzee = bron.replace(/\n- /g, " - ").split("\n").some((a) => OVERZEE.test(a) && (franseDatums(a).some((d) => d.d) || /\d ?(?:€|%)/.test(a) || /dates differentes|baisse|specifique/.test(a)));
  return (s) => {
    const uit: string[] = [], alles = normaliseer(`${s.kop}\n${s.samenvatting}\n${s.tekst}`);
    const n = s.tekst.split(/\s+/).filter(Boolean).length;
    if (s.kop.length > MAX_KOP) uit.push(`kop telt ${s.kop.length} tekens, hoogstens ${MAX_KOP}: maak er een kop van vijf of zes woorden van`);
    if (n < WOORDEN[0] || n > WOORDEN[1]) uit.push(`tekst telt ${n} woorden, moet ${WOORDEN[0]} tot ${WOORDEN[1]} zijn${n > WOORDEN[1] ? `: schrap minstens ${n - WOORDEN[1] + 10} woorden door hele zinnen weg te laten, eerst achtergrond, bijzaken en uitzonderingen die bijna niemand raken` : ""}`);
    // "Au plus tard le 15 décembre" is uiterlijk 15 december; "vóór 15 december" kost de lezer een dag (proef 3, A16903).
    if (termijn) { const dag = `${Number(termijn.slice(8))} ${MAAND_NL[Number(termijn.slice(5, 7)) - 1]}`; if (new RegExp(`\\bvoor ${dag}\\b`).test(alles)) uit.push(`schrijf "uiterlijk ${dag}", niet "vóór ${dag}": die dag zelf telt nog mee`); }
    if (/vasteland|moederland/.test(alles) && !/continental/.test(bron)) uit.push("schrijf niet vasteland of moederland maar Europees Frankrijk (met Corsica)");
    if (eigenOverzee && !/overzee|guadeloupe|martinique|guyana|reunion|mayotte|saint-/.test(alles)) uit.push("de pagina maakt onderscheid met de overzeese gebieden: noem dat in één zin");
    // Elke gevonden voorwaarde staat in de tekst, ook als het voor beide groepen geldt (keuring 2: de huurregel noemde het hoofdverblijf niet).
    for (const v of voorwaarden(l)) {
      const mist = v.woorden.filter((w) => !alles.includes(normaliseer(w)));
      if (mist.length) uit.push(`noem de voorwaarde in de tekst: ${v.voorwaarde} (met ${mist.map((w) => `"${w}"`).join(" en ")})`);
    }
    // De toetswoorden zelf horen niet als lijstje in de tekst (proef 3: "(wijziging, nooit)").
    const lijstje = [...s.tekst.matchAll(/\(([^()]{3,80})\)/g)].find((m) => { const d = m[1].split(",").map((x) => normaliseer(x).trim()); return GROEPEN.some((g) => l.groepen[g].woorden.length > 0 && d.every((x) => l.groepen[g].woorden.some((w) => normaliseer(w) === x))); });
    if (lijstje) uit.push(`haal "${lijstje[0]}" weg en zeg het in een gewone zin`);
    if (/verhuur/.test(alles)) {
      if (!/hoofdverblijf|vaste (?:verhuur|huurder)|gemeubileerd|vakantieverhuur|toeristische verhuur|verhuur(?:t|en)? aan (?:toeristen|vakantiegangers)/.test(alles)) uit.push("zeg om welke verhuur het gaat: vast (hoofdverblijf van de huurder), gemeubileerd of aan toeristen; over de andere soorten zeg je alleen iets als een bron dat zegt");
    }
    if (AANSLUITING.includes(thema)) {
      const begin = normaliseer(`${s.samenvatting}\n${s.tekst.split(/\n\s*\n/)[0]}`);
      if (l.aansluiting && !begin.includes(normaliseer(l.aansluiting.naam))) uit.push(`noem in de samenvatting of de eerste alinea de aansluiting: ${l.aansluiting.naam}`);
      if (WOONCLAIM.test(alles) && !GROEPEN.some((g) => l.groepen[g].uitkomst === "nee")) uit.push("zeg niets over woonplaats of een tweede huis: de aansluiting beslist");
      return uit;
    }
    for (const g of GROEPEN) if (l.groepen[g].uitkomst === "nee" && !sluitUit(`${s.samenvatting}\n${s.tekst}`, g)) uit.push(`zeg in de tekst dat het niet geldt voor ${GROEP_NAAM[g]}`);
    if (thema === "belasting" && l.groepen.niet_ingezetene.uitkomst !== "ja" && /\bbelastingplichtig/.test(alles)) uit.push("schrijf niet belastingplichtig: ook iemand zonder woonplaats in Frankrijk kan dat zijn");
    return uit;
  };
}

/** De voorwaarden bij de groepen waarvoor het geldt, dubbele samengevoegd. */
export function voorwaarden(l: Pick<Lezers, "groepen">): { voorwaarde: string; woorden: string[] }[] {
  const uit = new Map<string, { voorwaarde: string; woorden: string[] }>();
  for (const g of GROEPEN) if (l.groepen[g].uitkomst === "ja" && l.groepen[g].voorwaarde) uit.set(l.groepen[g].woorden.map(normaliseer).sort().join("|"), l.groepen[g]);
  return [...uit.values()].map(({ voorwaarde, woorden }) => ({ voorwaarde, woorden }));
}

/** Schrijfregels voor een kort overheidsbericht; ze gaan voor op de algemene opdracht. */
export function schrijfOpdracht(o: Pick<Oordeel, "kern" | "soort" | "thema">, l: Lezers): string {
  const eis = voorwaarden(l);
  const aansluiting = AANSLUITING.includes(o.thema) ? l.aansluiting : null;
  // Geldt het zonder voorwaarde voor iedereen (een winkelprijs), dan hoeft de tekst daar niets over te zeggen: elke toevoeging staat niet in de bron.
  const beide = GROEPEN.every((g) => l.groepen[g].uitkomst === "ja") && !STRENG.includes(o.thema);
  const wie = aansluiting
    ? `- het geldt voor wie is aangesloten bij of geld krijgt van ${aansluiting.naam}. Noem die naam in de samenvatting of de eerste alinea en leg hem kort uit. Zeg niets over woonplaats of een tweede huis: wie elders woont kan ook aangesloten zijn.`
    : beide ? "- het geldt voor beide lezersgroepen; zeg niets over nationaliteit, woonplaats of een tweede huis"
    : GROEPEN.map((g) => `- ${GROEP_NAAM[g]}: ${l.groepen[g].uitkomst === "ja" ? "geldt" : l.groepen[g].uitkomst === "nee" ? "geldt NIET" : "staat niet vast, beweer hier niets over"}${l.groepen[g].voorwaarde ? ` (${l.groepen[g].voorwaarde})` : ""}`).join("\n");
  const moet = eis.length ? `\nDeze voorwaarde MOET in de tekst staan, bij voorkeur in de eerste alinea, in een gewone zin en in de je-vorm. Zet nooit een lijstje van deze woorden tussen haakjes:\n${eis.map((v) => `- ${v.voorwaarde}; gebruik daarbij letterlijk ${v.woorden.map((w) => `"${w}"`).join(" en ")}`).join("\n")}` : "";
  return `VOOR DIT BERICHT GELDEN DEZE REGELS; ze gaan voor op de regels hierboven:
a. Schrijf alleen over dit punt: ${o.kern} Andere onderwerpen op de pagina laat je weg.
b. De tekst heeft zes of zeven korte zinnen in twee alinea's, samen 100 tot 150 woorden; mik op 120. Kies wat telt en laat de rest weg, ook als het op de pagina staat. De kop telt vijf of zes woorden en hoogstens ${MAX_KOP} tekens.
c. Begin met wat de lezer merkt of moet doen, met ${o.soort === "termijn" ? "de uiterste datum" : "de datum"} en het bedrag als die er zijn. Volg niet de volgorde van de pagina. Geen slotalinea "Wat betekent dit voor jou". Laat achtergrond, toezicht, geschiedenis van de wet en herhaling weg.
d. Voor wie het geldt, nagekeken in officiële bronnen:
${wie}${moet}
${beide || aansluiting ? "" : "Zeg in de eerste of tweede alinea voor wie het niet geldt. "} Schrijf nooit alsof iets voor iedereen geldt ("wie belasting betaalt", "wie in Frankrijk ...") als dat hierboven niet staat.
e. "France métropolitaine" of "métropole" is Europees Frankrijk met Corsica, nooit het vasteland. Heeft de pagina andere data of bedragen voor overzeese gebieden of enkele departementen, zeg dat dan in één zin.
f. "Jusqu'au 10" is tot en met de tiende. Bij "à minuit" schrijf je tot het einde van die dag. De naam van een menu, formulier of dienst geef je ook in het Frans, hoogstens twee keer. Schrijf "gemeente met woningtekort" voor zone tendue. Schrijf nooit een webadres: impots.gouv.fr heet "de site van de Franse belastingdienst".
g. Noem je huren of verhuren, zeg dan altijd om welke verhuur het gaat: vast (hoofdverblijf van de huurder), gemeubileerd of vakantieverhuur. Zeg alleen dat de regel voor een andere soort niet geldt als een bron dat met zoveel woorden zegt; staat het er niet, zeg er dan niets over, ook niet dat het onbekend is. Zegt de pagina "mag niet meer worden verhuurd" terwijl een andere bron dat beperkt tot het hoofdverblijf van de huurder, volg dan die andere bron. Is verhuur voor dit punt bijzaak, laat het dan helemaal weg.`;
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
export const UITKOMSTEN = ["afgewezen", "al een bericht", "bestaand bericht bijwerken", "dubbel", "wacht", "te vroeg", "geschreven", "tegengehouden", "fout"] as const;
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
/** Een termijn die te vroeg gemeld werd; zes weken vooraf komt de pagina vanzelf terug. */
export interface Bewaard { url: string; titel: string; kern: string; dag: string; feedDatum: string }
/**
 * De bewaarde termijnen uit de rondes (oudste eerst). Elke ronde schrijft de hele lijst opnieuw in zijn eigen stapdetails: zo overleeft hij de opruiming na 30 dagen,
 * ook als het bronitem al weg is. Een ronde die uitviel of afbrak schreef geen lijst; dan geldt de vorige, plus wat er in de losse regels van die ronde staat.
 */
export function leesBewaard(runs: { stappen: unknown[] }[]): Map<string, Bewaard> {
  let uit = new Map<string, Bewaard>();
  for (const r of runs) for (const s of r.stappen as StapResultaat[]) {
    if (s?.stap !== STAP) continue;
    const d = (s.detail ?? {}) as { bewaard?: Bewaard[]; regels?: Regel[] };
    if (Array.isArray(d.bewaard)) { uit = new Map(d.bewaard.map((b) => [b.url, b])); continue; }
    for (const x of d.regels ?? []) werkBewaardBij(uit, x);
  }
  return uit;
}
function werkBewaardBij(m: Map<string, Bewaard>, x: Regel) {
  if (x.uitkomst === "te vroeg" && x.oordeel?.datum) m.set(x.url, { url: x.url, titel: x.titel, kern: x.oordeel.kern, dag: x.oordeel.datum, feedDatum: x.feedDatum });
  else if (x.uitkomst !== "wacht" && !(x.uitkomst === "fout" && (x.pogingen ?? 1) < MAX_POGINGEN)) m.delete(x.url);
}

export interface Opties {
  /** Alleen voor tests: het tweede slot op stand aan. */
  bevestigd?: boolean;
  opslag: Opslag; client: ModelClient | null; cfg: MotorConfig; nu: number;
  /** Items van deze oogst: hun feeddatum is nieuwer dan de bewaarde als de pagina is bijgewerkt. */
  vers: BronItem[];
  fetchFn?: typeof fetch;
  /** Poort, herkansing en feitencontrole uit motor.ts (daar staan ze al; hier niet nagebouwd). */
  controleer: (s: Synthese, c: Cluster, client: ModelClient) => Promise<{ s: Synthese; uitslag: PoortUitslag }>;
  /** Bewaart het bericht en geeft het id: met `voorstel` als concept met die reden, zonder als gepubliceerd bericht. Alleen bij stand voorstel en aan. */
  plaats: (s: Synthese, c: Cluster, voorstel: string | null, keur: Keur) => Promise<string>;
  /** Wordt tussentijds gevuld, zodat bij een tijdafkap bewaard blijft wat al gedaan is. */
  regels?: Regel[];
  verlopen?: () => boolean;
}

const NL_MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
export function bronregel(p: Pick<Pagina, "gepubliceerd" | "bijgewerkt">): string {
  const [j, m, d] = (p.bijgewerkt ?? p.gepubliceerd).split("-").map(Number);
  return `Bron: Service-Public, bijgewerkt ${d} ${NL_MAAND[m - 1]} ${j}`;
}
/** Wat de beheerder boven de knop ziet. Bij zorg en pensioen is de aansluiting de voorwaarde. */
export function gegevensVoorstel(l: Lezers, p: Pick<Pagina, "gepubliceerd" | "bijgewerkt">, url: string): VoorstelGegevens {
  const bij = l.aansluiting ? `als je bent aangesloten bij ${l.aansluiting.naam}` : "";
  return { bronregel: bronregel(p), url, geldt: GROEPEN.map((g) => ({ groep: g, uitkomst: l.groepen[g].uitkomst, voorwaarde: [bij, l.groepen[g].voorwaarde].filter((x, i, a) => x && a.indexOf(x) === i).join(", ") })) };
}
const artikelId = (url: string) => (url.match(/\/actualites\/(A\d+)/) || [])[1] ?? null;
/** Poortreden: na het klaarzetten is de overheidspagina veranderd. */
export const VEROUDERD = "overheidspagina bijgewerkt";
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
  if (stand === "aan" && !(o.bevestigd ?? VANZELF_PLAATSEN_BEVESTIGD)) return klaar("stand aan is niet bevestigd in de code (VANZELF_PLAATSEN_BEVESTIGD)");
  if (!o.client) return klaar("geen model");
  const echt = o.client;
  const besteed = (alles = false) => Object.entries(echt.verbruikPerLabel ?? {}).reduce((t, [l, x]) => t + (alles || l.startsWith("overheid:") ? x.dollar : 0), 0);
  const { nu, opslag } = o;

  // Wat eerdere rondes al deden en kostten. Lukt dit lezen niet, dan stopt de stap (fout omhoog): zonder kostenstand wordt er niets uitgegeven.
  const runs = await opslag.stappenSinds(new Date(nu - 32 * DAG).toISOString());
  const oplopend = [...runs].sort((a, b) => a.gestartOp.localeCompare(b.gestartOp));
  const vandaagDag = new Date(nu).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const bewaard = leesBewaard(oplopend);
  for (const [u, b] of bewaard) if (b.dag < vandaagDag) bewaard.delete(u);
  // Meteen doorgeven, ook als de stap hierna stopt (kostenstop) of niets te doen heeft.
  const noteerBewaard = () => { detail.bewaard = [...bewaard.values()].sort((a, b) => a.dag.localeCompare(b.dag)); };
  noteerBewaard();
  const maand = Math.round((maandkosten(runs, nu) + besteed(true)) * 1e4) / 1e4;
  detail.maandDollar = maand;
  if (maand > KOSTENSTOP_DOLLAR) return klaar(`kostenstop: ${maand} dollar deze maand, grens ${KOSTENSTOP_DOLLAR}`);
  const eerder = new Map<string, Regel>();
  const geschreven: Bekend[] = [];
  let vandaag = 0;
  for (const r of oplopend) {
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
  // Bewaarde termijnen die nu binnen zes weken vallen doen weer mee, ook als het bronitem allang is opgeruimd.
  const terug = new Set<string>();
  for (const b of bewaard.values()) {
    if (Date.parse(b.dag) > nu + TERMIJN_DAGEN * DAG) continue;
    terug.add(b.url);
    if (!rij.has(b.url)) rij.set(b.url, { url: b.url, titel: b.titel, samenvatting: "", gepubliceerdOp: b.feedDatum, bronId: BRON_ID, bronNaam: "Service-Public — particuliers", regime: "overheid", groep: "overheid", taal: "fr", land: "FR" });
  }
  const open = [...rij.values()].filter((i) => {
    const e = eerder.get(i.url);
    if (!e || Date.parse(e.feedDatum) < Date.parse(i.gepubliceerdOp)) return true;
    if (terug.has(i.url) && e.uitkomst === "te vroeg") return true;
    return e.uitkomst === "wacht" || (e.uitkomst === "fout" && (e.pogingen ?? 1) < MAX_POGINGEN);
  }).sort((a, b) => Number(terug.has(b.url)) - Number(terug.has(a.url)) || a.gepubliceerdOp.localeCompare(b.gepubliceerdOp));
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
        // Een voorstel dat nog niet geplaatst is en waarin een zin niet meer klopt, mag niet meer geplaatst worden.
        const concept = eigen.find((b) => b.status === "concept");
        if (concept && regel.bijwerken?.length) {
          const b = await opslag.redactieBericht(concept.berichtId);
          if (b && isOverheidsvoorstel(b)) {
            await opslag.zetBlokkadeRedenen(b.id, [...b.blokkadeRedenen.filter((r) => !r.startsWith(VEROUDERD)), `${VEROUDERD} op ${laatste}: "${regel.bijwerken[0].zin}" klopt niet meer. ${regel.bijwerken[0].nu}`]);
            regel.berichtId = b.id;
          }
        }
        zet("bestaand bericht bijwerken", `over deze pagina is al een proefbericht geschreven${v.bericht ? ` ("${v.bericht.kop}")` : ""}; de pagina is bijgewerkt op ${laatste}, ${aantalZinnen(regel.bijwerken)}`);
        continue;
      }
      const oud = Date.parse(p.gepubliceerd) < nu - OUD_DAGEN * DAG;
      if (oud && !terug.has(item.url) && (!p.bijgewerkt || Date.parse(p.bijgewerkt) < nu - OUD_DAGEN * DAG)) { zet("afgewezen", `oude pagina (gepubliceerd ${p.gepubliceerd}), niet recent bijgewerkt`); continue; }
      if (p.overzicht) { zet("afgewezen", "overzichtslijst met links"); continue; }
      let oordeel: Oordeel | null = v?.uitkomst === "wacht" && v.oordeel?.ja && v.bijgewerkt === p.bijgewerkt ? v.oordeel : null;
      if (!oordeel) {
        const user = `Vandaag is het ${new Date(nu).toISOString().slice(0, 10)}. De pagina is gepubliceerd op ${p.gepubliceerd}${p.bijgewerkt ? ` en bijgewerkt op ${p.bijgewerkt}` : ""}.\n\nTitel: ${p.titel}\n\nPaginatekst:\n${p.tekst}`;
        // Eén herkansing: een aanhalingsteken in een citaat kan de JSON breken.
        for (let n = 0; n < 2 && !oordeel; n++) oordeel = leesOordeel(await client.tekst({ label: "oordeel", model: modelSynthese(), system: SYSTEEM_OORDEEL, user, maxTokens: 1500 }), p, nu);
        if (!oordeel) throw new Error("oordeel: onbruikbaar antwoord");
      }
      regel.oordeel = oordeel;
      if (oordeel.teVroeg) { zet("te vroeg", `${oordeel.reden}; komt vanzelf terug`); continue; }
      if (!oordeel.ja) { zet("afgewezen", oordeel.reden); continue; }
      if (oud && !(terug.has(item.url) && oordeel.soort === "termijn") && !alineaHeeftDatum(oordeel.citaten.nieuws!, p)) { zet("afgewezen", `oude pagina (gepubliceerd ${p.gepubliceerd}): de verandering heeft in de tekst geen datum`); continue; }
      const dubbel = await zoekDubbel({ titel: p.titel, kern: oordeel.kern }, bekend, client);
      if (dubbel) { zet("dubbel", `staat al op de site: "${dubbel}"`); continue; }
      // Voor wie geldt het? Vóór het schrijven, met de officiële pagina's waar deze pagina naar verwijst.
      const bewijs: Bewijs[] = [{ url: item.url, titel: p.titel, tekst: p.tekst }];
      const verhuur = gaatOverVerhuur(p) ? VERHUUR_PAGINAS : [];
      const adressen = [...new Set([...verhuur, ...(VASTE_PAGINAS[oordeel.thema] ?? []), ...p.links])].slice(0, MAX_BEWIJSPAGINAS + verhuur.length);
      for (const x of await Promise.all(adressen.map((u) => haalBewijs(u, o.fetchFn, verhuur.includes(u) ? VERHUUR_ZOEK : undefined).catch(() => null)))) if (x) bewijs.push(x);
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
      const c: Cluster = { sleutel: item.url, items: [{ ...item, titel: pagina.titel, samenvatting: ontsnap(ontsnap(item.samenvatting)), gepubliceerdOp: `${pagina.bijgewerkt ?? pagina.gepubliceerd}T08:00:00.000Z`, artikelTekst: pagina.tekst }], opdracht: schrijfOpdracht(oordeel, lezers), controle: berichtControle(pagina, lezers, oordeel.thema, oordeel.soort === "termijn" ? oordeel.datum : null) };
      // De officiële pagina die bewijst voor wie het geldt hoort bij de bronnen, ook voor de feitencontrole.
      for (const b of bewijs.slice(1)) if (GROEPEN.some((g) => lezers.groepen[g].bron === b.url) || lezers.aansluiting?.bron === b.url || (VERHUUR_PAGINAS.includes(b.url) && gaatOverVerhuur(pagina))) c.items.push({ ...c.items[0], url: b.url, bronNaam: b.url.includes("impots.gouv.fr") ? "impots.gouv.fr" : item.bronNaam, titel: b.titel, samenvatting: "", artikelTekst: b.tekst });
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
        if (!f) return t;
        feiten.push({ ernstig: f.fouten.filter((x) => x.ernst === "ernstig").length, klein: f.fouten.filter((x) => x.ernst === "klein").length, punten: f.fouten });
        // De bewijspagina's koos de code zelf; die houden een bericht niet tegen als "vreemde bron". De pagina zelf wel.
        return JSON.stringify({ fouten: f.fouten, vreemde_bronnen: f.vreemd.filter((n) => n === 1) });
      } };
      let { s, uitslag } = await o.controleer(eerste, c, volg);
      // Een verbeterronde maakt de tekst soms weer te lang of een kop één teken te lang: dan nog één gerichte vormronde, met daarna opnieuw de hele controle.
      const vorm = c.controle!(s);
      if (!uitslag.ok && vorm.length && uitslag.redenen.every((x) => vorm.includes(x))) {
        const beter = leesSynthese(await client.tekst({ label: "inkorten", model: modelSynthese(), system: systeemSynthese(c), user: `${bouwInvoer(c)}${verbeterOpdracht(s, vorm, true)}`, maxTokens: 4000, bewaar: "systeem" }));
        if (beter) ({ s, uitslag } = await o.controleer({ ...eerste, kop: beter.kop, samenvatting: beter.samenvatting, tekst: beter.tekst }, c, volg));
      }
      regel.bericht = bericht(s);
      regel.controle = { poortEersteVersie: vormEerste, feiten, slot: uitslag.redenen };
      vandaag += 1;
      // Zonder een geslaagde feitencontrole in deze ronde wordt er nooit geplaatst.
      if (!uitslag.ok || !uitslag.keur || uitslag.redenen.length || !feiten.length) { Object.assign(regel, { uitkomst: "tegengehouden", reden: uitslag.redenen.join("; ") || "niet gecontroleerd" }); continue; }
      if (stand === "aan" || stand === "voorstel") {
        if (o.verlopen?.()) throw new Error("tijdbudget op");
        regel.berichtId = await o.plaats({ ...s, tekst: `${s.tekst}\n\n${bronregel(pagina)}.` }, c, stand === "voorstel" ? voorstelReden(gegevensVoorstel(lezers, pagina, item.url)) : null, uitslag.keur);
      }
      Object.assign(regel, { uitkomst: "geschreven", reden: stand === "aan" ? "geplaatst" : stand === "voorstel" ? "klaargezet als voorstel" : "proef: niet geplaatst" });
    } catch (e) {
      mislukt(regel, e);
    } finally {
      regel.dollar = Math.round(((regel.dollar ?? 0) + besteed() - vooraf) * 1e4) / 1e4;
    }
  }
  for (const r of regels) werkBewaardBij(bewaard, r);
  noteerBewaard();
  detail.dollar = Math.round(besteed() * 1e4) / 1e4;
  return klaar();
}

// PROEF (31-12-2026, tak proef/officiele-toets): toetst een persbericht over geld, belasting, wetten en regels aan de officiële Franse bron.
// De motor roept dit bestand nergens aan. Vier stappen: zeef (code), zoeken (goedkoop model met web_search op vaste domeinen), lezen (eigen code),
// toets (controlemodel) en daarna een controle in code: zonder letterlijk citaat van een gelezen pagina telt geen enkel oordeel.
import type Anthropic from "@anthropic-ai/sdk";
import { denkConfig, haalJson, kosten, type ModelClient, type Verbruik } from "./ai";
import { isVerbodenBron, modelControle, modelGoedkoop } from "./config";
import { normaliseer, ontsnap } from "./tekst";

// ---- Domeinen -------------------------------------------------------------------------------------------------------------------------
/** Site gehackt (30-12-2026): nooit bezoeken en nooit als bron, ook niet na een doorverwijzing. */
const GEBLOKKEERD = ["assemblee-nationale.fr", "assemblee-nationale.gouv.fr"];
/** Vaste lijst voor de zoekfunctie; subdomeinen tellen vanzelf mee. */
export const OFFICIEEL = [
  "legifrance.gouv.fr", "service-public.gouv.fr", "service-public.fr", "impots.gouv.fr", "bofip.impots.gouv.fr", "economie.gouv.fr", "budget.gouv.fr",
  "conseil-constitutionnel.fr", "conseil-etat.fr", "vie-publique.fr", "info.gouv.fr", "elysee.fr", "interieur.gouv.fr", "senat.fr", "urssaf.fr", "ameli.fr",
  "sante.gouv.fr", "solidarites.gouv.fr", "handicap.gouv.fr", "travail-emploi.gouv.fr", "securite-sociale.fr", "caf.fr", "msa.fr", "lassuranceretraite.fr",
  "info-retraite.fr", "francetravail.fr", "insee.fr", "banque-france.fr", "ecb.europa.eu", "ecologie.gouv.fr", "georisques.gouv.fr", "securite-routiere.gouv.fr",
  "douane.gouv.fr", "entreprises.gouv.fr", "cre.fr", "anah.gouv.fr", "pour-les-personnes-agees.gouv.fr", "education.gouv.fr", "ccomptes.fr", "hcfp.fr",
];
/**
 * Gemeten vanaf Vercel op 31-12-2026: deze sites weigeren onze lezer (403, een robotcontrole of een verbroken verbinding). We omzeilen dat niet. Ze blijven officieel,
 * maar de zoekfunctie slaat ze over: een treffer die we niet kunnen lezen, kan nooit bewijs zijn en verdringt een pagina die we wel kunnen lezen.
 */
export const WEIGERT = ["legifrance.gouv.fr", "economie.gouv.fr", "info.gouv.fr", "interieur.gouv.fr", "ameli.fr", "education.gouv.fr", "vie-publique.fr", "budget.gouv.fr",
  "travail-emploi.gouv.fr", "bofip.impots.gouv.fr", "urssaf.fr", "pour-les-personnes-agees.gouv.fr", "securite-routiere.gouv.fr", "francetravail.fr"];
export const ZOEKDOMEINEN = OFFICIEEL.filter((d) => !WEIGERT.includes(d));
const host = (url: string): string => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase().replace(/\.$/, "") : ""; } catch { return ""; } };
const hoort = (h: string, d: string) => h === d || h.endsWith(`.${d}`);
export function isGeblokkeerd(url: string): boolean {
  const h = host(url);
  return !h || h.includes("assemblee-nationale") || GEBLOKKEERD.some((d) => hoort(h, d)) || isVerbodenBron(url);
}
/** Mag onze code deze pagina ophalen en als bewijs gebruiken? */
export const isOfficieel = (url: string): boolean => !isGeblokkeerd(url) && [...OFFICIEEL, "gouv.fr"].some((d) => hoort(host(url), d));

// ---- 1. Zeef --------------------------------------------------------------------------------------------------------------------------
export interface ProefBericht { id: string; kop: string; samenvatting: string; tekst: string; soort?: string | null; portemonnee?: boolean; signaal?: string | null; gepubliceerdOp: string; bronnen?: { naam?: string; origineleKop?: string; datum?: string }[] }
const REGEL = /\b(?:wet(?:ten|sontwerp|svoorstel|telijke?)?|decreet|decreten|arrete|ministerieel besluit|ministeriele regeling|journal officiel|conseil constitutionnel|artikel 49\.3|begroting(?:en|swet)?|belasting\w*|fiscus|inkomstenbelasting|taxe \w+|heffing\w*|premies?|ziektekostenverzekering|assurance maladie|basispensioen\w*|pensioenaftrek|uitkering(?:en)?|toeslag(?:en)?|livret a|natuurramp|catastrophe naturelle|verhuurverbod|energielabel|referentietarief|winterkoopjes|soldes|presidentsverkiezing|betalingssystemen)\b/g;
const KERN = /\b(?:wet(?:ten|sontwerp)?|decreet|besluit|begroting(?:en)?|belasting\w*|afvalbelasting|fiscus|taxe|pensioen\w*|vergoed\w*|vergoeding|uitkering\w*|aah|ass|livret|natuurramp|verhuur\w*|energielabel|winterkoopjes|koopjes|presidentsverkiezing|overschrijvingen|prijzen stijgen|tarie\w+)\b/;
/** Bedrijfsprijzen, buitenland en incidenten: daar hoort geen Franse regel bij die je kunt opzoeken. */
const NIET = /\b(?:cyberaanval\w*|datalek\w*|hackers?|hack|gehackt|terugroep\w*|storm|google|trump|tgv|betoging\w*|protest\w*|manifestatie\w*|presidentsrace|peiling|warenhuis|medicijn|kankermedicijn|pil)\b/;
export function zeef(b: ProefBericht): { door: boolean; reden: string } {
  if (b.soort === "overheid") return { door: false, reden: "komt al van de overheid" };
  const kop = normaliseer(b.kop), begin = normaliseer(`${b.kop} ${b.samenvatting}`), alles = normaliseer(`${b.kop} ${b.samenvatting} ${b.tekst}`);
  if (NIET.test(kop)) return { door: false, reden: "bedrijf, incident of buitenland" };
  const regels = new Set(alles.match(REGEL) ?? []).size;
  if (!KERN.test(begin)) return { door: false, reden: "kop en samenvatting gaan niet over een regel of bedrag" };
  if (b.portemonnee || b.signaal) return regels >= 1 ? { door: true, reden: `geld of signaal, ${regels} regeltermen` } : { door: false, reden: "geen regelterm" };
  // Zonder merkteken voor geld moet de kop zelf over een regel gaan.
  return KERN.test(kop) && regels >= 1 ? { door: true, reden: `${regels} regeltermen` } : { door: false, reden: "te weinig regeltermen" };
}

const DAG = 86_400_000;
// ---- 2. Zoeken ------------------------------------------------------------------------------------------------------------------------
export const ZOEK_PRIJS = 0.01; // dollar per zoekactie (platform.claude.com, web search tool, gelezen 31-12-2026)
export const MAX_ZOEKACTIES = 3;
export interface Treffer { url: string; titel: string; leeftijd: string | null }
export interface Zoekuitslag { treffers: Treffer[]; keuze: string[]; vragen: string[]; /** Franse vakwoorden per bewering, om in een lange pagina de goede alinea te vinden. */ termen: string[]; dollar: number; zoekacties: number; fouten: string[] }
type Sdk = { messages: { create(p: Record<string, unknown>): Promise<Anthropic.Message> } };

/** Service-Public geeft ook vertaalde pagina's (?lang=en): het bewijs komt van de Franse. */
const zonderTaal = (url: string) => url.replace(/\?lang=[a-z]{2}$/, "");
/** "8 days ago" uit de zoekresultaten naar een datum; alleen gebruikt als de pagina zelf geen datum geeft. */
export function datumUitLeeftijd(l: string | null, nu = Date.now()): string | null {
  const m = String(l ?? "").match(/^(\d+) (hour|day|week)s? ago$/);
  if (m) return new Date(nu - Number(m[1]) * { hour: 1 / 24, day: 1, week: 7 }[m[2] as "hour"] * DAG).toISOString().slice(0, 10);
  const d = Date.parse(String(l ?? ""));
  return Number.isNaN(d) ? null : new Date(d).toISOString().slice(0, 10);
}
export const SYSTEEM_ZOEK = `Je zoekt met web_search de officiële Franse bron bij een Nederlands nieuwsbericht. Zoek altijd, ook als je denkt het antwoord te weten. Bepaal eerst welke twee of drie feiten voor de lezer het zwaarst wegen (een bedrag, percentage, datum, wie eronder valt, of hoever een wet is) en zoek daarna de pagina van de overheid waar die feiten staan: de wet, het decreet of besluit zelf, de beslissing van de Conseil constitutionnel, of de uitleg van Service-Public, impots.gouv.fr, ameli.fr of het ministerie.
Zoek in het Frans, met de Franse vaktermen, het onderwerp en het jaar waarin het geldt. Zet een bedrag of datum uit het bericht niet als enige zoekwoord in de vraag: het bericht kan fout zijn. Zegt het bericht hoever een wet is (aangenomen, afgekondigd, in werking), dan gaat één zoekvraag daarover: het dossier législatif van die wet. Elke zoekvraag gaat over een ander feit; hoogstens ${MAX_ZOEKACTIES} zoekvragen.
Kies daarna hoogstens zes pagina's, de beste eerst: een pagina die precies over deze regel gaat en van na het besluit is, gaat voor op een algemene of oude pagina. Een pagina over een vorig jaar bewijst niets over nu. Liefst van verschillende sites, want sommige sites laten zich niet lezen.
Antwoord na het zoeken uitsluitend met JSON: {"paginas":["https://..."],"termen":["abattement pensions plafond foyer"]}. "paginas": alleen adressen die in de zoekresultaten stonden; past er niets, geef dan een lege lijst. "termen": voor elk van de acht belangrijkste beweringen in het bericht twee tot vijf Franse vakwoorden die op een officiële pagina bij die bewering staan, zonder getallen.`;

export async function zoekOfficieel(b: ProefBericht, sdk: Sdk): Promise<Zoekuitslag> {
  const uit: Zoekuitslag = { treffers: [], keuze: [], vragen: [], termen: [], dollar: 0, zoekacties: 0, fouten: [] };
  const model = modelGoedkoop(), thinking = denkConfig(model);
  const messages: unknown[] = [{ role: "user", content: `Datum van het bericht: ${b.gepubliceerdOp.slice(0, 10)}\nKop: ${b.kop}\nSamenvatting: ${b.samenvatting}\nTekst:\n${b.tekst}` }];
  let tekst = "";
  for (let beurt = 0; beurt < 4; beurt++) {
    const r = await sdk.messages.create({ model, max_tokens: 2000, system: SYSTEEM_ZOEK, messages, ...(thinking ? { thinking } : {}),
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: MAX_ZOEKACTIES, allowed_domains: ZOEKDOMEINEN, user_location: { type: "approximate", country: "FR", timezone: "Europe/Paris" } }] });
    const v: Verbruik = { [model]: { aanroepen: 1, in: r.usage?.input_tokens ?? 0, uit: r.usage?.output_tokens ?? 0, schrijf: r.usage?.cache_creation_input_tokens ?? 0, lees: r.usage?.cache_read_input_tokens ?? 0 } };
    const n = r.usage?.server_tool_use?.web_search_requests ?? 0;
    uit.zoekacties += n;
    uit.dollar += kosten(v).dollar + n * ZOEK_PRIJS;
    tekst = "";
    for (const blok of r.content as unknown as Record<string, unknown>[]) {
      if (blok.type === "text") tekst += String(blok.text);
      if (blok.type === "server_tool_use") uit.vragen.push(String((blok.input as { query?: string })?.query ?? ""));
      if (blok.type !== "web_search_tool_result") continue;
      if (!Array.isArray(blok.content)) { uit.fouten.push(String((blok.content as { error_code?: string })?.error_code ?? "onbekend")); continue; }
      for (const t of blok.content as { url: string; title: string; page_age?: string | null }[]) {
        const url = zonderTaal(t.url);
        if (isOfficieel(url) && !WEIGERT.some((d) => hoort(host(url), d)) && !/\.pdf(?:$|\?)|\/export\/pdf|download_pdf|\/jopdf\//i.test(url) && !uit.treffers.some((x) => x.url === url)) uit.treffers.push({ url, titel: t.title, leeftijd: t.page_age ?? null });
      }
    }
    if (r.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: r.content }); continue; }
    // Het goedkope model geeft soms meteen een lege lijst zonder te zoeken (proef r0, 2 van 3): dan één keer aandringen.
    if (uit.vragen.length || beurt > 1) break;
    messages.push({ role: "assistant", content: r.content }, { role: "user", content: "Je hebt nog niet gezocht. Gebruik nu eerst web_search, met minstens twee zoekvragen in het Frans, en geef daarna de JSON." });
  }
  const j = haalJson<{ paginas?: unknown }>(tekst.slice(Math.max(0, tekst.lastIndexOf('{"paginas"'))));
  const gekozen = Array.isArray(j?.paginas) ? j.paginas.map(String).map(zonderTaal).filter((u) => uit.treffers.some((t) => t.url === u)) : [];
  uit.termen = Array.isArray((j as { termen?: unknown } | null)?.termen) ? (j as { termen: unknown[] }).termen.map(String).slice(0, 10) : [];
  uit.keuze = [...new Set([...gekozen, ...uit.treffers.map((t) => t.url)])];
  return uit;
}

// ---- 3. Lezen -------------------------------------------------------------------------------------------------------------------------
export const MAX_PAGINAS = 4;
export const TEKENS_PER_PAGINA = 4500;
export interface Pagina { url: string; titel: string; datum: string | null; tekst: string; ingekort: boolean }
export interface Leespoging { url: string; status: string; eind?: string }

const MAANDEN = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
/** Jongste datum die de pagina over zichzelf geeft (bijgewerkt, gepubliceerd, van de wet of beslissing). */
export function paginaDatum(html: string, tekst: string, nu = Date.now()): string | null {
  const uit: string[] = [];
  for (const m of html.matchAll(/(?:article:(?:modified|published)_time|dateModified|datePublished|dcterms\.(?:modified|date)|og:updated_time)["'][^>\d]{0,40}(\d{4}-\d{2}-\d{2})/gi)) uit.push(m[1]);
  const t = normaliseer(tekst.slice(0, 4000));
  for (const m of t.matchAll(/(?:publiee?|mise? a jour|verifiee?|modifiee?|actualisee?|jorf n\S* du|(?:loi|decret|arrete|decision|communique)[^.]{0,40}? du)\s*(?:le\s*)?:?\s*(?:lundi |mardi |mercredi |jeudi |vendredi |samedi |dimanche )?(\d{1,2})(?:er)? ([a-z]+) (\d{4})/g)) {
    const mnd = MAANDEN.indexOf(m[2]);
    if (mnd >= 0) uit.push(`${m[3]}-${String(mnd + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  }
  for (const m of t.matchAll(/(?:publiee?|mise? a jour|verifiee?|modifiee?)\s*(?:le\s*)?:?\s*(\d{2})\/(\d{2})\/(\d{4})/g)) uit.push(`${m[3]}-${m[2]}-${m[1]}`);
  // Een dossierpagina krijgt telkens nieuwe regels zonder zelf een datum te noemen ("Mercredi 16 décembre 2026, l'Assemblée a adopté"): wat erop staat als
  // gebeurd, is er na die dag op gezet. De dag van vandaag telt niet (die staat soms gewoon in de kop), een datum in de toekomst ook niet.
  const vandaag = new Date(nu).toISOString().slice(0, 10);
  if (uit.length) for (const m of normaliseer(tekst).matchAll(/\b(\d{1,2})(?:er)? ([a-z]+) (20\d\d)\b/g)) {
    const mnd = MAANDEN.indexOf(m[2]), d = `${m[3]}-${String(mnd + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (mnd >= 0 && d < vandaag) uit.push(d);
  }
  return uit.filter((d) => d <= vandaag).sort().at(-1) ?? null;
}
const ACCENT: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", cedil: "\u0327", tilde: "\u0303" };
const LETTER: Record<string, string> = { laquo: "«", raquo: "»", euro: "€", ndash: "-", mdash: "-", hellip: "...", lsquo: "'", ldquo: '"', rdquo: '"', deg: "°", oelig: "œ", OElig: "Œ", ordm: "º", sup2: "²", thinsp: " " };
/** Sommige overheidssites schrijven accenten als &eacute;. */
const entiteiten = (t: string) => t.replace(/&([a-zA-Z])(acute|grave|circ|uml|cedil|tilde);/g, (_, l: string, a: string) => (l + ACCENT[a]).normalize("NFC")).replace(/&([a-zA-Z0-9]+);/g, (h, n: string) => LETTER[n] ?? h);
const kaal = (t: string) => ontsnap(entiteiten(t.replace(/<[^>]+>/g, " "))).replace(/\s+/g, " ").trim();
export function htmlNaarRegels(html: string): string[] {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript|nav|footer|template|iframe)\b[\s\S]*?<\/\1>/gi, " ").replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/\s+/g, " ")
    .replace(/<tr\b[^>]*>(.*?)<\/tr>/gi, (_, r: string) => `\n${r.split(/<\/t[dh]>/i).map(kaal).filter(Boolean).join(" | ")}\n`)
    .replace(/<\/?(?:p|br|li|ul|ol|div|section|article|h[1-6]|table|caption|dt|dd|blockquote|header|main)\b[^>]*>/gi, "\n")
    .split("\n").map(kaal).filter((r, n, a) => r.length > 1 && r !== a[n - 1]);
}
const cijfers = (t: string): string[] => [...new Set((t.replace(/(\d)[.\s\u00a0\u202f](?=\d{3}\b)/g, "$1").match(/\d+(?:,\d+)?/g) ?? []))];
/** Een lange pagina (een wet, een beslissing) wordt ingekort tot het begin plus de alinea's die over het bericht gaan: gedeelde getallen en woorden uit de zoekvragen. */
export function kiesPassages(regels: string[], bericht: string, vragen: string[], max = TEKENS_PER_PAGINA): { tekst: string; ingekort: boolean } {
  const alles = regels.join("\n");
  if (alles.length <= max) return { tekst: alles, ingekort: false };
  const getal = new Set(cijfers(bericht).filter((c) => (c.length >= 3 || c.includes(",")) && !/^20\d\d$/.test(c)));
  const woorden = (t: string) => normaliseer(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !/^20\d\d$/.test(w)).map((w) => w.slice(0, 9));
  const stukken = regels.flatMap((r) => Array.from({ length: Math.ceil(r.length / 1200) }, (_, k) => r.slice(k * 1200, (k + 1) * 1200))).map((t, n) => ({ n, t, kl: normaliseer(t), s: n < 4 ? 1 : 0 }));
  // Een woord dat bijna nergens staat wijst de goede alinea beter aan dan een woord dat overal staat.
  const gewicht = new Map([...new Set(woorden(vragen.join(" ")))].map((w) => [w, Math.log((stukken.length + 1) / (stukken.filter((x) => x.kl.includes(w)).length + 0.5))]));
  for (const x of stukken) x.s += cijfers(x.t).filter((c) => getal.has(c)).length * 3 + [...gewicht].reduce((t, [w, g]) => t + (x.kl.includes(w) ? Math.max(0, g) : 0), 0);
  // Per groep termen (een bewering) eerst de beste alinea, zodat één onderwerp de hele ruimte niet opeist.
  const beste = vragen.map((v) => { const w = [...new Set(woorden(v))]; const punt = (x: { kl: string }) => w.reduce((t, y) => t + (x.kl.includes(y) ? Math.max(0, gewicht.get(y) ?? 0) : 0), 0); const top = stukken.reduce((p, x) => (punt(x) > punt(p) ? x : p), stukken[0]); return punt(top) > 0 && w.filter((y) => top.kl.includes(y)).length >= 2 ? top.n : -1; }).filter((n) => n >= 0);
  const neem = new Set<number>(); let lengte = 0;
  const pak = (n: number) => { const s = stukken[n]; if (!s || neem.has(n) || lengte + s.t.length > max) return; neem.add(n); lengte += s.t.length + 1; };
  for (const n of beste) { pak(n); pak(n + 1); }
  for (const s of [...stukken].sort((a, b) => b.s - a.s || a.n - b.n)) { if (s.s < 1) break; pak(s.n); pak(s.n - 1); pak(s.n + 1); }
  const op = [...neem].sort((a, b) => a - b);
  return { tekst: op.map((n, i) => (i && op[i - 1] !== n - 1 ? "[...]\n" : "") + stukken[n].t).join("\n"), ingekort: true };
}

/** Haalt één pagina op. Elke doorverwijzing wordt zelf gevolgd en eerst getoetst: een geblokkeerd of niet-officieel adres wordt nooit opgevraagd. */
export async function leesOfficieel(url: string, bericht: string, vragen: string[], fetchFn: typeof fetch = fetch): Promise<{ poging: Leespoging; pagina: Pagina | null }> {
  let nu = url;
  const mis = (status: string) => ({ poging: { url, status, ...(nu !== url ? { eind: nu } : {}) }, pagina: null });
  try {
    for (let hop = 0; hop < 6; hop++) {
      if (!isOfficieel(nu)) return mis(isGeblokkeerd(nu) ? "geblokkeerd" : "niet officieel");
      const r = await fetchFn(nu, { redirect: "manual", signal: AbortSignal.timeout(12_000), headers: { "user-agent": "Mozilla/5.0 (compatible; Nieuwsvoorziening/1.0; +https://nieuws.infofrankrijk.com/werkwijze)", accept: "text/html" } });
      const naar = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
      if (naar) { nu = new URL(naar, nu).toString(); continue; }
      if (!r.ok) return mis(`HTTP ${r.status}`);
      const type = r.headers.get("content-type") || "";
      if (type && !type.includes("html")) return mis(`geen html (${type.split(";")[0]})`);
      const html = await r.text(), regels = htmlNaarRegels(html), heel = regels.join("\n");
      if (heel.length < 400) return mis("geen leesbare tekst");
      const { tekst, ingekort } = kiesPassages(regels, bericht, vragen);
      return { poging: { url, status: "gelezen", ...(nu !== url ? { eind: nu } : {}) }, pagina: { url: nu, titel: kaal((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ""), datum: paginaDatum(html, heel), tekst, ingekort } };
    }
    return mis("te veel doorverwijzingen");
  } catch (e) { return mis(`fout: ${e instanceof Error ? (e.cause as { code?: string } | undefined)?.code ?? e.name : "onbekend"}`); }
}

// ---- 4. Toets -------------------------------------------------------------------------------------------------------------------------
export type Oordeel = "bevestigd" | "weersproken" | "oudere stand" | "niet zeker" | "niet te vinden";
export interface Bewering { bewering: string; soort: string; oordeel: Oordeel; citaat: string; url: string; datum: string | null; uitleg: string; beter: string; ernst: "ernstig" | "klein"; /** Waarom de code het oordeel van het model verlaagde. */ verlaagd?: string }
/** Eén reden om een mens te laten kijken. Er bestaat bewust geen "goedgekeurd": zonder waarschuwing is een bericht niet bewezen juist. */
export interface Waarschuwing { soort: "tegenspraak" | "stand" | "ingangsdatum" | "datum"; bewering: string; citaat: string; url: string; datum: string | null; beter: string; uitleg: string }
export type Uitslag = "waarschuwing" | "geen waarschuwing";
export const STANDEN = ["voorstel", "aangenomen", "afgekondigd", "in werking"] as const;
export type Stand = (typeof STANDEN)[number] | "onbekend";
export interface StandOordeel { bericht: Stand; officieel: Stand; citaat: string; url: string; vanafBericht: string; vanafOfficieel: string; vanafCitaat: string; vanafUrl: string }

export const SYSTEEM_TOETS = `Je toetst een Nederlands nieuwsbericht aan officiële Franse pagina's. Het bericht komt uit kranten en kan fout of achterhaald zijn. Gebruik alleen de pagina's hieronder, nooit je eigen kennis.
Kies de vijf of zes beweringen die voor de lezer het zwaarst wegen: bedragen, percentages, data, wie eronder valt, en hoever een wet is (voorstel, aangenomen, goedgekeurd, afgekondigd, in werking). Staat dezelfde bewering vaker in het bericht, noem haar dan één keer. Geef per bewering een oordeel:
- "bevestigd": het citaat zelf zegt hetzelfde als de hele bewering: dezelfde regel, dezelfde groep en elk getal en elke datum uit de bewering. Dekt het citaat maar een deel, of staat er alleen iets wat zou kunnen (pourrait, devrait, serait), kies dan een kortere bewering of "niet te vinden".
- "weersproken": een pagina zegt over precies dezelfde regel, groep en periode iets anders, en beide kunnen niet waar zijn. Lees de zin in het bericht eerst nog eens: een afronding, een weglating, een andere rekenwijze, een algemene regel tegenover een uitzondering of een woordkeus is geen tegenspraak.
- "oudere stand": de pagina is van vóór het besluit of beschrijft een voorstel, een vorig jaar of de regel die nu juist verandert. Dat weerlegt niets. Maar noemt een oudere pagina de regel of het tarief dat op de datum van het bericht gold, met de datum vanaf wanneer, en geeft het bericht daarvoor iets anders, dan is dat wel "weersproken".
- "niet te vinden": de pagina's zeggen er niets over. Dat is geen fout van het bericht. Twijfel je, kies dan dit.
Let op de tijd: het bericht beschrijft de stand op zijn eigen datum. Is een wet daarna afgekondigd of een regel daarna ingegaan, dan is het bericht niet fout.
"bewering" is een letterlijk en ononderbroken stuk uit het bericht (kop, samenvatting of tekst). "citaat" is een letterlijk en ononderbroken stuk van de pagina, 15 tot 250 tekens, in het Frans, zonder iets weg te laten of te verbeteren, met daarin het bedrag, de datum of het woord waar het om gaat; kies een stuk zonder dubbele aanhalingstekens. Bij "niet te vinden" geef je alleen "bewering" en "oordeel". "ernst": "ernstig" als de lezer door de fout iets verkeerds gelooft over zijn geld, rechten, plichten of een datum, anders "klein". "beter": alleen bij "weersproken", de woorden die "bewering" in het bericht precies vervangen, in het Nederlands. "uitleg": één korte zin, alleen bij "weersproken" en "oudere stand".
Beantwoord daarnaast altijd de vaste vraag "stand" over de belangrijkste wet of regel in het bericht. "bericht": hoever die is volgens het bericht op zijn eigen datum: "voorstel" (nog in behandeling), "aangenomen" (door het parlement, nog niet afgekondigd), "afgekondigd" (gepubliceerd, geldt nog niet), "in werking" (geldt al) of "onbekend". "officieel": hetzelfde volgens de pagina's, op de datum van het bericht, met "pagina" en een letterlijk "citaat" dat dat bewijst. "vanaf_bericht" en "vanaf_officieel": de dag waarop de regel ingaat volgens het bericht en volgens de pagina's, als jjjj-mm-dd, met "vanaf_pagina" en een letterlijk "vanaf_citaat" waar die dag in staat. Laat leeg wat er niet staat; gaat het bericht niet over een regel, laat dan alles leeg.
Antwoord uitsluitend met JSON: {"beweringen":[{"bewering":"","soort":"bedrag|percentage|datum|wie|status|anders","oordeel":"","pagina":1,"citaat":"","ernst":"klein","beter":"","uitleg":""}],"stand":{"bericht":"","officieel":"","pagina":1,"citaat":"","vanaf_bericht":"","vanaf_officieel":"","vanaf_pagina":1,"vanaf_citaat":""}}`;

const vlak = (t: string) => normaliseer(t).replace(/[’‘`´]/g, "'").replace(/[«»"“”]/g, "").replace(/[\s\u00a0\u202f]+/g, " ").replace(/ ([.,;:!?)%€])/g, "$1").trim();
export const citaatOpPagina = (citaat: string, p: Pagina): boolean => { const c = vlak(citaat); return c.length >= 15 && vlak(`${p.titel}\n${p.tekst.replace(/\n(?!\[)/g, " ")}`).includes(c); };
/** Een tegenspraak telt alleen van een pagina die niet ouder is dan dit aantal dagen vóór het bericht: anders kan het de oude regel zijn. */
export const MAX_OUD_DAGEN = 60;

const MND_NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const TEL_NL: Record<string, number> = { twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19, twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60 };
const TEL_FR: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
/** Elk getal en elke datum in een tekst, vergelijkbaar tussen Nederlands en Frans: "1 januari 2027" en "1er janvier 2027" geven allebei 1, m1 en 2027. */
export function feitgetallen(t: string, taal: "nl" | "fr"): Set<string> {
  const n = normaliseer(t).replace(/(\d+) ?er\b/g, "$1").replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_, d: string, m: string, j: string) => `${Number(d)} ${(taal === "nl" ? MND_NL : MAANDEN)[Number(m) - 1] ?? ""} ${j}`);
  const uit = new Set(cijfers(n).map((c) => c.replace(/^0+(?=\d)/, "").replace(/,0+$/, "").replace(/(,\d*?)0+$/, "$1")));
  for (const w of n.split(/[^a-z]+/)) {
    const m = (taal === "nl" ? MND_NL : MAANDEN).indexOf(w), k = (taal === "nl" ? TEL_NL : TEL_FR)[w];
    if (m >= 0) uit.add(`m${m + 1}`);
    if (k) uit.add(String(k));
  }
  return uit;
}
/** Voorwaardelijke wijs (pourrait, devrait, serait, seraient): een mogelijkheid bewijst geen feit. */
export const isVoorwaardelijk = (citaat: string): boolean => normaliseer(citaat).split(/[^a-z]+/).some((w) => /r(?:ait|aient)$/.test(w) && !/^(?:trait|retrait|extrait|portrait|attrait|abstrait|distrait|entrait|entraient|montrait|montraient|ouvrait|offrait|couvrait|rentrait)$/.test(w));
/** Staat elk getal en elke datum uit de bewering in het citaat zelf? Geeft wat er ontbreekt. */
export const ontbreektInCitaat = (bewering: string, citaat: string): string[] => { const c = feitgetallen(citaat, "fr"); return [...feitgetallen(bewering, "nl")].filter((g) => !c.has(g)); };

/** Een oudere pagina telt toch als het citaat zelf zegt vanaf wanneer de regel geldt, in het jaar van het bericht of later ("1,7 % depuis le 1er août 2026"). */
export function noemtGeldigheid(citaat: string, datum: string): boolean {
  return [...normaliseer(citaat).matchAll(/(?:depuis|a compter du|a partir du|des|au|en vigueur) (?:le )?1 ?er [a-z]+ (20\d\d)/g)].some((m) => Number(m[1]) >= Number(datum.slice(0, 4)));
}

/** Leest het antwoord en kijkt elk oordeel in code na. Null bij een onbruikbaar antwoord. */
export function leesToets(ruw: string, b: ProefBericht, paginas: Pagina[]): Bewering[] | null {
  const j = haalJson<{ beweringen?: unknown }>(ruw);
  if (!j || !Array.isArray(j.beweringen)) return null;
  const bericht = vlak(`${b.kop}\n${b.samenvatting}\n${b.tekst}`);
  const uit: Bewering[] = [];
  for (const x of j.beweringen as Record<string, unknown>[]) {
    if (!x || typeof x.bewering !== "string") return null;
    const p = paginas[Number(x.pagina) - 1];
    const r: Bewering = { bewering: x.bewering, soort: String(x.soort ?? ""), oordeel: (["bevestigd", "weersproken", "oudere stand"] as const).find((o) => o === x.oordeel) ?? "niet te vinden", citaat: String(x.citaat ?? ""), url: p?.url ?? "", datum: p?.datum ?? null, uitleg: String(x.uitleg ?? ""), beter: String(x.beter ?? ""), ernst: x.ernst === "ernstig" ? "ernstig" : "klein" };
    const verlaag = (o: Oordeel, reden: string) => { r.verlaagd = `${r.oordeel}: ${reden}`; r.oordeel = o; };
    if (r.oordeel !== "niet te vinden") {
      if (!p || !citaatOpPagina(r.citaat, p)) verlaag("niet te vinden", "citaat staat niet op de gelezen pagina");
      else if (!bericht.includes(vlak(r.bewering))) verlaag("niet te vinden", "bewering staat niet letterlijk in het bericht");
      else if (isVoorwaardelijk(r.citaat)) verlaag("niet zeker", "het citaat noemt alleen een mogelijkheid");
      else if (r.oordeel === "bevestigd") {
        const mist = ontbreektInCitaat(r.bewering, r.citaat);
        if (mist.length) verlaag("niet zeker", `niet in het citaat: ${mist.join(", ")}`);
      } else if (r.oordeel === "weersproken") {
        const inCitaat = feitgetallen(r.citaat, "fr"), nieuweFeiten = [...feitgetallen(r.beter, "nl")].filter((g) => !feitgetallen(r.bewering, "nl").has(g));
        const nieuw = cijfers(r.beter).filter((c) => !cijfers(r.bewering).includes(c));
        const oud = p.datum ? (Date.parse(b.gepubliceerdOp) - Date.parse(p.datum)) / DAG : Infinity;
        if (!r.beter.trim() || vlak(r.beter) === vlak(r.bewering)) verlaag("niet te vinden", "geen verbetering gegeven");
        else if (oud > MAX_OUD_DAGEN && !noemtGeldigheid(r.citaat, b.gepubliceerdOp)) verlaag("oudere stand", p.datum ? `pagina van ${p.datum}` : "pagina zonder datum");
        else if (nieuw.some((c) => !cijfers(p.tekst).includes(c))) verlaag("niet te vinden", "nieuw getal staat niet op de pagina");
        else if (nieuweFeiten.length && !nieuweFeiten.some((g) => inCitaat.has(g))) verlaag("niet zeker", "nieuw getal staat niet in het citaat");
      }
    }
    uit.push(r);
  }
  return uit;
}
const isoDag = (x: unknown): string => (/^20\d\d-\d\d-\d\d$/.test(String(x ?? "")) ? String(x) : "");
/** De vaste vraag naar de wetsstatus en de ingangsdatum, nagekeken in code. Null als er niets bruikbaars staat. */
export function leesStand(ruw: string, paginas: Pagina[]): StandOordeel | null {
  const x = haalJson<{ stand?: Record<string, unknown> }>(ruw)?.stand;
  if (!x || typeof x !== "object") return null;
  const st = (v: unknown): Stand => STANDEN.find((s) => s === v) ?? "onbekend";
  const bewijs = (n: unknown, c: unknown) => { const p = paginas[Number(n) - 1], citaat = String(c ?? ""); return p && citaatOpPagina(citaat, p) && !isVoorwaardelijk(citaat) ? { citaat, url: p.url } : { citaat: "", url: "" }; };
  const a = bewijs(x.pagina, x.citaat), v = bewijs(x.vanaf_pagina, x.vanaf_citaat);
  return { bericht: st(x.bericht), officieel: a.citaat ? st(x.officieel) : "onbekend", citaat: a.citaat, url: a.url, vanafBericht: isoDag(x.vanaf_bericht), vanafOfficieel: v.citaat ? isoDag(x.vanaf_officieel) : "", vanafCitaat: v.citaat, vanafUrl: v.url };
}
const dagNl = (d: string) => `${Number(d.slice(8))} ${MND_NL[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export function standWaarschuwingen(s: StandOordeel | null, b: ProefBericht, paginas: Pagina[]): Waarschuwing[] {
  if (!s) return [];
  const uit: Waarschuwing[] = [], dag = b.gepubliceerdOp.slice(0, 10), datumVan = (u: string) => paginas.find((p) => p.url === u)?.datum ?? null;
  const rang = (x: Stand) => STANDEN.indexOf(x as (typeof STANDEN)[number]);
  const d = datumVan(s.url);
  // Een pagina van vóór het bericht kan achterlopen. Ze telt als ze hooguit twee weken ouder is, of zelf een stap noemt die na het bericht nog moet komen.
  const later = franseDagen(s.citaat).some((x) => x > dag);
  if (s.bericht !== "onbekend" && s.officieel !== "onbekend" && rang(s.bericht) > rang(s.officieel) && (later || (d && Date.parse(dag) - Date.parse(d) <= 14 * DAG))) uit.push({ soort: "stand", bewering: `het bericht zegt: ${s.bericht}`, citaat: s.citaat, url: s.url, datum: d, beter: s.officieel, uitleg: `Volgens de officiële pagina is de regel nog niet verder dan "${s.officieel}".` });
  const v = datumVan(s.vanafUrl), dagen = franseDagen(s.vanafCitaat);
  if (s.vanafBericht && s.vanafOfficieel && s.vanafBericht !== s.vanafOfficieel && dagen.includes(s.vanafOfficieel) && !dagen.includes(s.vanafBericht) && ((v && Date.parse(dag) - Date.parse(v) <= MAX_OUD_DAGEN * DAG) || s.vanafOfficieel.slice(0, 4) >= dag.slice(0, 4))) uit.push({ soort: "ingangsdatum", bewering: `gaat in op ${dagNl(s.vanafBericht)}`, citaat: s.vanafCitaat, url: s.vanafUrl, datum: v, beter: dagNl(s.vanafOfficieel), uitleg: "De officiële pagina noemt een andere ingangsdatum." });
  return uit;
}
function franseDagen(t: string): string[] {
  return [...normaliseer(t).matchAll(/\b(\d{1,2})(?: ?er)? ([a-z]+) (20\d\d)\b/g)].filter((m) => MAANDEN.includes(m[2])).map((m) => `${m[3]}-${String(MAANDEN.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`);
}

const WEEKDAG = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const GEBEURD = /\b(?:verscheen|verschenen|gepubliceerd|bekendgemaakt|maakte|aangenomen|ingestemd|goedgekeurd|keurde|afgekondigd|ondertekend|kondigde|stemde|nam|besloot|bevestigde)\b/;
const NOG_NIET = /\b(?:wordt|worden|zal|zullen|moet|moeten|verwacht|verwachting|gepland|zou|zouden)\b/;
/** Gratis controle zonder model en zonder zoeken: een bron of besluit van na de berichtdatum, of een weekdag die niet bij de datum hoort. */
export function datumWaarschuwingen(b: ProefBericht): Waarschuwing[] {
  const uit: Waarschuwing[] = [], pub = Date.parse(b.gepubliceerdOp), dag = b.gepubliceerdOp.slice(0, 10);
  const meld = (bewering: string, uitleg: string) => uit.push({ soort: "datum", bewering, citaat: "", url: "", datum: null, beter: "", uitleg });
  const laat = (b.bronnen ?? []).filter((x) => x.datum && Date.parse(x.datum) > pub + DAG);
  if (laat.length) meld(laat.map((x) => `${x.naam ?? "bron"} van ${dagNl(x.datum!.slice(0, 10))}`).join("; "), `Het bericht is van ${dagNl(dag)}, maar heeft bronnen van later: woorden als "dinsdag" of "vandaag" kloppen dan niet meer.`);
  for (const zin of `${b.kop}. ${b.samenvatting} ${b.tekst}`.split(/(?<=[.!?])\s+/)) {
    const z = normaliseer(zin);
    for (const m of z.matchAll(/(?:\b(zondag|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag) )?\b(\d{1,2}) (januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)(?: (20\d\d))?/g)) {
      const mnd = MND_NL.indexOf(m[3]);
      // Zonder jaar: het jaar waarin de datum het dichtst bij het bericht ligt.
      const jaren = m[4] ? [Number(m[4])] : [-1, 0, 1].map((k) => Number(dag.slice(0, 4)) + k);
      const t = jaren.map((j) => Date.UTC(j, mnd, Number(m[2]))).sort((x, y) => Math.abs(x - pub) - Math.abs(y - pub))[0];
      if (m[1] && WEEKDAG[new Date(t).getUTCDay()] !== m[1]) meld(m[0], `${m[2]} ${m[3]} is een ${WEEKDAG[new Date(t).getUTCDay()]}.`);
      if (new Date(t).toISOString().slice(0, 10) > dag && t - pub < 60 * DAG && GEBEURD.test(z) && !NOG_NIET.test(z) && /^[^,;]{0,60}$/.test(tussen(z, m.index!, m[0].length))) meld(m[0], `Dit staat er als gebeurd, maar ligt na de datum van het bericht (${dagNl(dag)}).`);
    }
  }
  return uit;
}
/** De tekst tussen de datum en het dichtstbijzijnde woord dat zegt dat iets gebeurd is. */
function tussen(z: string, op: number, lengte: number): string {
  let beste = z;
  for (const m of z.matchAll(new RegExp(GEBEURD.source, "g"))) { const t = m.index! < op ? z.slice(m.index! + m[0].length, op) : z.slice(op + lengte, m.index!); if (t.length < beste.length) beste = t; }
  return beste;
}

export function waarschuwingenVan(l: Bewering[], stand: StandOordeel | null, b: ProefBericht, paginas: Pagina[]): Waarschuwing[] {
  return [...datumWaarschuwingen(b), ...l.filter((x) => x.oordeel === "weersproken").map((x) => ({ soort: "tegenspraak" as const, bewering: x.bewering, citaat: x.citaat, url: x.url, datum: x.datum, beter: x.beter, uitleg: x.uitleg })), ...standWaarschuwingen(stand, b, paginas)];
}

export async function toets(b: ProefBericht, paginas: Pagina[], client: ModelClient): Promise<{ beweringen: Bewering[]; stand: StandOordeel | null }> {
  if (!paginas.length) return { beweringen: [], stand: null };
  const user = `BERICHT van ${b.gepubliceerdOp.slice(0, 10)}\nKop: ${b.kop}\nSamenvatting: ${b.samenvatting}\nTekst:\n${b.tekst}\n\nOFFICIËLE PAGINA'S\n${paginas.map((p, n) => `=== Pagina ${n + 1}: ${p.titel}\nAdres: ${p.url}\nDatum van de pagina: ${p.datum ?? "onbekend"}${p.ingekort ? "\n(ingekort, [...] is weggelaten tekst)" : ""}\n${p.tekst}`).join("\n\n")}`;
  const ruw = await client.tekst({ label: "officieel:toets", model: modelControle(), system: SYSTEEM_TOETS, user, maxTokens: 5000, bewaar: "systeem" });
  const beweringen = leesToets(ruw, b, paginas);
  if (!beweringen) throw new Error("Officiële toets: onbruikbaar antwoord.");
  return { beweringen, stand: leesStand(ruw, paginas) };
}

export interface ProefUitkomst { uitslag: Uitslag; waarschuwingen: Waarschuwing[]; stand: StandOordeel | null; beweringen: Bewering[]; zoek: Zoekuitslag; pogingen: Leespoging[]; paginas: Pagina[] }
export async function toetsAanOfficieel(b: ProefBericht, sdk: Sdk, client: ModelClient, fetchFn: typeof fetch = fetch): Promise<ProefUitkomst> {
  const zoek = await zoekOfficieel(b, sdk);
  const pogingen: Leespoging[] = [], paginas: Pagina[] = [], bericht = `${b.kop} ${b.samenvatting} ${b.tekst}`;
  // Twee keer zes tegelijk: weigeren er veel, dan komen de volgende treffers aan de beurt.
  for (let k = 0; k < Math.min(12, zoek.keuze.length) && paginas.length < MAX_PAGINAS; k += 6) {
    for (const r of await Promise.all(zoek.keuze.slice(k, k + 6).map((u) => leesOfficieel(u, bericht, [...zoek.termen, ...zoek.vragen], fetchFn)))) {
      pogingen.push(r.poging);
      if (r.pagina) r.pagina.datum ??= datumUitLeeftijd(zoek.treffers.find((t) => t.url === r.poging.url)?.leeftijd ?? null);
      if (r.pagina && paginas.length < MAX_PAGINAS && !paginas.some((p) => p.url === r.pagina!.url)) paginas.push(r.pagina);
    }
  }
  const { beweringen, stand } = await toets(b, paginas, client);
  const waarschuwingen = waarschuwingenVan(beweringen, stand, b, paginas);
  return { uitslag: waarschuwingen.length ? "waarschuwing" : "geen waarschuwing", waarschuwingen, stand, beweringen, zoek, pogingen, paginas };
}

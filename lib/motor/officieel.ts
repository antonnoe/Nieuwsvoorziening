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
export interface ProefBericht { id: string; kop: string; samenvatting: string; tekst: string; soort?: string | null; portemonnee?: boolean; signaal?: string | null; gepubliceerdOp: string; bronnen?: { origineleKop?: string }[] }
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
export const MAX_ZOEKACTIES = 4;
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
    if (uit.vragen.length || beurt > 0) break;
    messages.push({ role: "assistant", content: r.content }, { role: "user", content: "Je hebt nog niet gezocht. Gebruik nu eerst web_search, met minstens twee zoekvragen in het Frans, en geef daarna de JSON." });
  }
  const j = haalJson<{ paginas?: unknown }>(tekst.slice(Math.max(0, tekst.lastIndexOf('{"paginas"'))));
  const gekozen = Array.isArray(j?.paginas) ? j.paginas.map(String).map(zonderTaal).filter((u) => uit.treffers.some((t) => t.url === u)) : [];
  uit.termen = Array.isArray((j as { termen?: unknown } | null)?.termen) ? (j as { termen: unknown[] }).termen.map(String).slice(0, 10) : [];
  uit.keuze = [...new Set([...gekozen, ...uit.treffers.map((t) => t.url)])];
  return uit;
}

// ---- 3. Lezen -------------------------------------------------------------------------------------------------------------------------
export const MAX_PAGINAS = 5;
export const TEKENS_PER_PAGINA = 7000;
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
export type Oordeel = "bevestigd" | "weersproken" | "oudere stand" | "niet te vinden";
export interface Bewering { bewering: string; soort: string; oordeel: Oordeel; citaat: string; url: string; datum: string | null; uitleg: string; beter: string; ernst: "ernstig" | "klein"; /** Waarom de code het oordeel van het model verlaagde. */ verlaagd?: string }
export type Uitslag = "bevestigd" | "fout gevonden" | "geen officiële bron";

export const SYSTEEM_TOETS = `Je toetst een Nederlands nieuwsbericht aan officiële Franse pagina's. Het bericht komt uit kranten en kan fout of achterhaald zijn. Gebruik alleen de pagina's hieronder, nooit je eigen kennis.
Kies de vijf tot acht beweringen die voor de lezer het zwaarst wegen: bedragen, percentages, data, wie eronder valt, en hoever een wet is (voorstel, aangenomen, goedgekeurd, afgekondigd, in werking). Staat dezelfde bewering vaker in het bericht, noem haar dan één keer. Geef per bewering een oordeel:
- "bevestigd": een pagina zegt hetzelfde, over dezelfde regel, dezelfde groep en hetzelfde jaar.
- "weersproken": een pagina zegt over precies dezelfde regel, groep en periode iets anders, en beide kunnen niet waar zijn. Lees de zin in het bericht eerst nog eens: een afronding, een weglating, een andere rekenwijze, een algemene regel tegenover een uitzondering of een woordkeus is geen tegenspraak.
- "oudere stand": de pagina is van vóór het besluit of beschrijft een voorstel, een vorig jaar of de regel die nu juist verandert. Dat weerlegt niets. Maar noemt een oudere pagina de regel of het tarief dat op de datum van het bericht gold, met de datum vanaf wanneer, en geeft het bericht daarvoor iets anders, dan is dat wel "weersproken".
- "niet te vinden": de pagina's zeggen er niets over. Dat is geen fout van het bericht. Twijfel je, kies dan dit.
Let op de tijd: het bericht beschrijft de stand op zijn eigen datum. Is een wet daarna afgekondigd of een regel daarna ingegaan, dan is het bericht niet fout.
"bewering" is een letterlijk en ononderbroken stuk uit het bericht (kop, samenvatting of tekst). "citaat" is een letterlijk en ononderbroken stuk van de pagina, 15 tot 250 tekens, in het Frans, zonder iets weg te laten of te verbeteren, met daarin het bedrag, de datum of het woord waar het om gaat; kies een stuk zonder dubbele aanhalingstekens. Bij "niet te vinden" geef je alleen "bewering" en "oordeel". "ernst": "ernstig" als de lezer door de fout iets verkeerds gelooft over zijn geld, rechten, plichten of een datum, anders "klein". "beter": alleen bij "weersproken", de woorden die "bewering" in het bericht precies vervangen, in het Nederlands. "uitleg": één korte zin.
Antwoord uitsluitend met JSON: {"beweringen":[{"bewering":"","soort":"bedrag|percentage|datum|wie|status|anders","oordeel":"","pagina":1,"citaat":"","ernst":"klein","beter":"","uitleg":""}]}`;

const vlak = (t: string) => normaliseer(t).replace(/[’‘`´]/g, "'").replace(/[«»"“”]/g, "").replace(/[\s\u00a0\u202f]+/g, " ").replace(/ ([.,;:!?)%€])/g, "$1").trim();
export const citaatOpPagina = (citaat: string, p: Pagina): boolean => { const c = vlak(citaat); return c.length >= 15 && vlak(`${p.titel}\n${p.tekst.replace(/\n(?!\[)/g, " ")}`).includes(c); };
/** Een tegenspraak telt alleen van een pagina die niet ouder is dan dit aantal dagen vóór het bericht: anders kan het de oude regel zijn. */
export const MAX_OUD_DAGEN = 60;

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
      else if (r.oordeel === "weersproken") {
        const nieuw = cijfers(r.beter).filter((c) => !cijfers(r.bewering).includes(c));
        const oud = p.datum ? (Date.parse(b.gepubliceerdOp) - Date.parse(p.datum)) / DAG : Infinity;
        if (!r.beter.trim() || vlak(r.beter) === vlak(r.bewering)) verlaag("niet te vinden", "geen verbetering gegeven");
        else if (oud > MAX_OUD_DAGEN && !noemtGeldigheid(r.citaat, b.gepubliceerdOp)) verlaag("oudere stand", p.datum ? `pagina van ${p.datum}` : "pagina zonder datum");
        else if (nieuw.some((c) => !cijfers(p.tekst).includes(c))) verlaag("niet te vinden", "nieuw getal staat niet op de pagina");
      }
    }
    uit.push(r);
  }
  return uit;
}
export function uitslagVan(l: Bewering[]): Uitslag {
  if (l.some((x) => x.oordeel === "weersproken")) return "fout gevonden";
  return l.some((x) => x.oordeel === "bevestigd") ? "bevestigd" : "geen officiële bron";
}

export async function toets(b: ProefBericht, paginas: Pagina[], client: ModelClient): Promise<Bewering[]> {
  if (!paginas.length) return [];
  const user = `BERICHT van ${b.gepubliceerdOp.slice(0, 10)}\nKop: ${b.kop}\nSamenvatting: ${b.samenvatting}\nTekst:\n${b.tekst}\n\nOFFICIËLE PAGINA'S\n${paginas.map((p, n) => `=== Pagina ${n + 1}: ${p.titel}\nAdres: ${p.url}\nDatum van de pagina: ${p.datum ?? "onbekend"}${p.ingekort ? "\n(ingekort, [...] is weggelaten tekst)" : ""}\n${p.tekst}`).join("\n\n")}`;
  const r = leesToets(await client.tekst({ label: "officieel:toets", model: modelControle(), system: SYSTEEM_TOETS, user, maxTokens: 8000 }), b, paginas);
  if (!r) throw new Error("Officiële toets: onbruikbaar antwoord.");
  return r;
}

export interface ProefUitkomst { uitslag: Uitslag; beweringen: Bewering[]; zoek: Zoekuitslag; pogingen: Leespoging[]; paginas: Pagina[] }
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
  const beweringen = await toets(b, paginas, client);
  return { uitslag: uitslagVan(beweringen), beweringen, zoek, pogingen, paginas };
}

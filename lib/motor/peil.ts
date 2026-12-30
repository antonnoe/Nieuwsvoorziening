// PEIL-koppeling: raakt een bericht een parameter, en meldt het mogelijk een
// gewijzigde waarde? Eerst voorselectie op trefwoorden, dan twee onafhankelijke controles
// (goedkoop model en synthesemodel, besluit 26-11-2026 "PEIL streng"); zekerheid in peilbeoordeling.ts. PEIL zelf wordt NOOIT aangepast: alleen lezen en een signaal
// in nv_peil_signalen. Model naar het voorbeeld van nlfr-menu lib/selectie/kern.js.
import { haalJson, type ModelClient } from "./ai";
import { modelGoedkoop, modelSynthese, PEIL_URL } from "./config";
import { beoordeel, leesControle, ontbreektSleutel, type Controle } from "./peilbeoordeling";
import { kernwoorden, normaliseer } from "./tekst";
import type { PeilKoppeling, PeilParameter, PeilSignaalNieuw } from "./types";

const PEIL_STOP = new Set(
  ("tarief tarieven bedrag percentage procent regel regels belasting belastingen drempel drempels maximum minimum jaar jaren aangifte " +
    "maximale minimale totaal korting partner bedragen frankrijk nederland franse nederlandse wet wetten").split(" ")
);

/** Termen uit de naam van een parameter (zwaar) en uit de trefwoorden (licht). Afkortingen van drie letters in de naam (DPE, SMIC, CSG) tellen mee. */
export function peilTermenGewogen(p: PeilParameter): { naam: string[]; tref: string[] } {
  const tref = kernwoorden(p.trefwoorden || "").filter((w) => w.length >= 3 && !PEIL_STOP.has(w));
  // kernwoorden filtert < 4; trefwoorden mogen korte afkortingen (cak, aow, csg) hebben.
  const kort = normaliseer(p.trefwoorden || "").split(/[^a-z0-9]+/).filter((w) => w.length === 3 && !PEIL_STOP.has(w));
  const naamTekst = `${p.naam || ""} ${p.naam_fr || ""}`;
  const afkortingen = (naamTekst.match(/\b[A-Z]{3,5}\b/g) || []).map((w) => normaliseer(w)).filter((w) => !PEIL_STOP.has(w));
  const naam = kernwoorden(naamTekst).filter((w) => w.length >= 5 && !PEIL_STOP.has(w));
  const naamSet = new Set([...naam, ...afkortingen]);
  return { naam: [...naamSet], tref: [...new Set([...tref, ...kort])].filter((w) => !naamSet.has(w)) };
}

export function peilTermen(p: PeilParameter): string[] {
  const t = peilTermenGewogen(p);
  return [...new Set([...t.tref, ...t.naam])];
}

/** Familie van een parameter: het id tot de laatste punt (p.fr.dpe.klassegrenzen wordt p.fr.dpe). */
export function peilFamilie(id: string): string {
  const i = id.lastIndexOf(".");
  return i > 0 ? id.slice(0, i) : id;
}

/** Hooguit zoveel kandidaten uit dezelfde familie, zodat één onderwerp (bijvoorbeeld DPE) de lijst niet vult. */
export const MAX_PER_FAMILIE = 2;

/**
 * Rangschikt op zeldzaamheid van de gevonden termen; door bij één zeldzame term of twee termen.
 * Termen uit de parameternaam wegen zwaarder dan trefwoorden; een term die in de naam staat en bij precies één parameter voorkomt krijgt een bonus.
 * Hooguit MAX_PER_FAMILIE kandidaten per familie.
 */
export function peilVoorselectie(tekst: string, parameters: PeilParameter[], max = 8): PeilParameter[] {
  const woorden = new Set(normaliseer(tekst).replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean));
  const n = normaliseer(tekst);
  const gewogen = parameters.map(peilTermenGewogen);
  const df = new Map<string, number>();
  for (const t of gewogen) for (const x of new Set([...t.naam, ...t.tref])) df.set(x, (df.get(x) || 0) + 1);
  const scores: { p: PeilParameter; score: number }[] = [];
  parameters.forEach((p, i) => {
    let score = 0;
    let raak = 0;
    let zeldzaam = false;
    const tel = (t: string, gewicht: number, inNaam: boolean) => {
      if (!(woorden.has(t) || (t.length >= 7 && n.includes(t)))) return;
      const d = df.get(t) || 1;
      raak += 1;
      if (d <= 8) zeldzaam = true;
      score += gewicht * Math.log(1 + parameters.length / d);
      if (inNaam && d === 1) score += 3;
    };
    for (const t of gewogen[i].tref) tel(t, 1, false);
    for (const t of gewogen[i].naam) tel(t, 2, true);
    if (zeldzaam || raak >= 2) scores.push({ p, score });
  });
  scores.sort((a, b) => b.score - a.score);
  const perFamilie = new Map<string, number>();
  const uit: PeilParameter[] = [];
  for (const x of scores) {
    const f = peilFamilie(x.p.id);
    if ((perFamilie.get(f) || 0) >= MAX_PER_FAMILIE) continue;
    perFamilie.set(f, (perFamilie.get(f) || 0) + 1);
    uit.push(x.p);
    if (uit.length >= max) break;
  }
  return uit;
}

/** Eén regel per parameter voor een modelopdracht: id | naam | naam_fr. De hele lijst (zonder afkapping) gaat mee. */
export const peilLijstRegel = (p: PeilParameter) => `${p.id} | ${p.naam}${p.naam_fr ? ` | ${p.naam_fr}` : ""}`;
export const peilLijst = (parameters: PeilParameter[]) => parameters.map(peilLijstRegel).join("\n");

/** Voorselectie met het goedkope model (08-12-2026): de woordvergelijking miste de juiste parameter vaak (bronkop "l'abattement plafonné",
 *  "hausse du prix du gaz"). Eén aanroep per bericht met de volledige lijst; de strenge controle daarna blijft ongewijzigd. */
export const SYSTEEM_VOORSELECTIE = `Je kiest kandidaten uit het register PEIL (tarieven, drempels en regels voor Nederlanders in Frankrijk) bij een nieuwsbericht. Je krijgt het bericht (met de kopjes van de bronnen, vaak in het Frans) en daarna de hele lijst, één parameter per regel: id | naam | naam in het Frans.
Kies hooguit {MAX} parameters waarvan de grootheid of regel in het bericht voorkomt of waar het bericht over gaat, ook als het bericht andere woorden gebruikt dan de naam (Frans of Nederlands: "hausse du prix du gaz" is de gasprijs, "l'abattement plafonné à 1 000 euros" is een aftrek). Kijk ook naar de bronkoppen. Ruim kiezen mag, een strenge controle volgt; een verwant onderwerp zonder dezelfde grootheid hoort er niet bij. Zet de beste eerst. Past niets, geef dan een lege lijst. Gebruik alleen ids uit de lijst.
Antwoord uitsluitend met JSON: {"ids":["p.fr...."]}`;

/** Leest het antwoord van de voorselectie. null = onbruikbaar (dan de terugval). Een geldige maar lege lijst is een echt antwoord. */
export function leesVoorselectie(j: unknown, parameters: PeilParameter[], max: number): PeilParameter[] | null {
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const ids = (j as { ids?: unknown }).ids;
  if (!Array.isArray(ids)) return null;
  const perId = new Map(parameters.map((p) => [p.id, p]));
  const perFamilie = new Map<string, number>();
  const uit: PeilParameter[] = [];
  for (const x of ids) {
    const p = typeof x === "string" ? perId.get(x.trim()) : undefined;
    if (!p || uit.includes(p)) continue;
    const f = peilFamilie(p.id);
    if ((perFamilie.get(f) || 0) >= MAX_PER_FAMILIE) continue;
    perFamilie.set(f, (perFamilie.get(f) || 0) + 1);
    uit.push(p);
    if (uit.length >= max) break;
  }
  if (ids.length > 0 && uit.length === 0) return null; // alleen verzonnen ids: onbruikbaar
  return uit;
}

let cache: { op: number; parameters: PeilParameter[] } | null = null;

export async function laadPeil(ttlMin = 360, fetchFn: typeof fetch = fetch, nu = Date.now()): Promise<PeilParameter[]> {
  if (cache && nu - cache.op < ttlMin * 60_000) return cache.parameters;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetchFn(PEIL_URL, { signal: ctl.signal, headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`PEIL HTTP ${r.status}`);
    const d = (await r.json()) as { parameters?: PeilParameter[] };
    const parameters = Array.isArray(d.parameters) ? d.parameters.filter((p) => p && p.id) : [];
    if (!parameters.length) throw new Error("PEIL leeg");
    cache = { op: nu, parameters };
    return parameters;
  } finally {
    clearTimeout(t);
  }
}
export function wisPeilCache() {
  cache = null;
}

const leeg = (): PeilKoppeling => ({ raakt: [], mogelijkGewijzigd: [] });

/** Budget per model per bericht: het goedkope model hooguit 8 kandidaten, het synthesemodel hooguit 3; de controle op "ontbreekt in PEIL" heeft een eigen aanroep per model, buiten dit budget. */
export const MAX_GOEDKOOP_AANROEPEN = 8;
export const MAX_SYNTHESE_AANROEPEN = 3;
/** De voorselectie met het goedkope model: één aanroep per bericht, buiten het budget hierboven. */
export const MAX_VOORSELECTIE_AANROEPEN = 1;
/** Absolute bovengrens per bericht: 1 (voorselectie) + 8 + 3 + 2 (ontbreekt). */
export const MAX_PEIL_AANROEPEN = MAX_VOORSELECTIE_AANROEPEN + MAX_GOEDKOOP_AANROEPEN + MAX_SYNTHESE_AANROEPEN + 2;

const REGELS = `Je bent een STRENGE controleur. Je beoordeelt of een nieuwsbericht precies over de grootheid of regel van één parameter uit het register PEIL gaat (een tarief, drempel, termijn of regel voor Nederlanders in Frankrijk).
- raakt: alleen true als het bericht precies over de grootheid of regel van déze parameter gaat, voor dezelfde doelgroep. Een verwant onderwerp, een ander onderdeel van dezelfde wet, een los woord of een algemeen verband is NIET genoeg. Voorbeeld: een bericht over het tijdpad van een verhuurverbod voor slecht geïsoleerde woningen gaat niet over de klassegrenzen van het energielabel. Twijfel je, zeg dan false.
- soort: "wijziging" als het bericht een nieuwe waarde of regel noemt of aankondigt, anders "alleen_raakt".
- nieuweWaarde: de nieuwe waarde zoals het bericht die noemt (kort, met eenheid), anders null. Verzin niets.
- ingangsdatum: de datum waarop de wijziging ingaat, als JJJJ-MM-DD (of JJJJ-MM of JJJJ), anders null. Verzin nooit een jaar of datum die niet in het bericht staat; gebruik de publicatiedatum bovenaan als houvast.
- definitief: true als het bericht de wijziging als vaststaand beschrijft (aangenomen, gepubliceerd, ingegaan), false bij een voorstel, plan, raming of discussie, null bij geen wijziging.
- citaat: een LETTERLIJK stuk (hooguit 25 woorden, niet herschreven) uit het bericht of de brongegevens dat laat zien dat het bericht precies hierover gaat. Kun je geen letterlijk citaat geven, zeg dan raakt=false.
- titel: de zaak in gewone Nederlandse taal, hooguit 7 woorden, zonder afkortingen, ids of Franse woorden.`;

const SYSTEEM_PARAMETER = `${REGELS}
Antwoord uitsluitend met JSON: {"raakt":true|false,"soort":"wijziging"|"alleen_raakt","nieuweWaarde":null,"ingangsdatum":null,"definitief":null,"citaat":"","titel":""}`;

/**
 * Controle "ontbreekt in PEIL". Eigen opdracht (08-12-2026), niet meer op de regels van de parametercontrole: die zijn gebouwd op "twijfel je, zeg false"
 * en "precies dezelfde grootheid", wat voor deze vraag altijd tot nee leidde (nooit een signaal in 14 dagen). De lijst gaat nu volledig mee
 * (id, naam, naam in het Frans; vroeger alleen de namen, afgekapt op 8000 van 16.400 tekens, dus de helft van PEIL was onzichtbaar).
 */
const SYSTEEM_ONTBREEKT = `Je controleert of PEIL een onderwerp mist. PEIL is een register van financiële parameters voor Nederlanders in Frankrijk: tarieven, drempels, bedragen, termijnen en regels waarmee iemand iets kan uitrekenen. Je krijgt een nieuwsbericht en de hele lijst met parameters die PEIL al kent (id | naam | naam in het Frans).
Werk in twee stappen.
1. Welke grootheid of regel noemt het bericht waarmee een lezer iets financieels zou uitrekenen of plannen (een bedrag, percentage, grens, indexering, termijn, aftrek, premie, belastingregel)? Gaat het bericht over weer, sport, een uitspraak of een politieke strijd zonder zo'n grootheid, dan is het antwoord ontbreekt=false.
2. Dekt een parameter in de lijst precies diezelfde grootheid of regel, onder welke naam ook (ook Franse namen tellen)? Zet dan "bestaand" op het id van die parameter en ontbreekt=false. Een parameter over een verwant onderwerp dekt het niet: de aftrek op pensioeninkomen is niet de jaarlijkse indexering van pensioenen, de pensioenleeftijd is niet de hoogte van een pensioen, en een tarief voor het ene onderdeel van een wet is niet de regel van een ander onderdeel.
Staat er geen parameter die de grootheid of regel dekt, dan is ontbreekt=true. Wees concreet maar niet bang: een duidelijk genoemde regel die in de lijst niet voorkomt is precies wat we willen weten.
- soort: "wijziging" als het bericht een nieuwe waarde of regel noemt of aankondigt, anders "alleen_raakt".
- nieuweWaarde: de waarde of regel zoals het bericht die noemt (kort, met eenheid), anders null. Verzin niets.
- ingangsdatum: JJJJ-MM-DD (of JJJJ-MM of JJJJ) als het bericht die noemt, anders null. Verzin nooit een datum; de publicatiedatum bovenaan is alleen houvast.
- definitief: true bij een vaststaande regel, false bij een voorstel, plan of voorwaardelijke maatregel, anders null.
- citaat: een LETTERLIJK stuk (hooguit 25 woorden, niet herschreven) uit het bericht of de brongegevens waarin de grootheid of regel staat.
- titel: de grootheid of regel in gewone Nederlandse taal, hooguit 7 woorden, zonder afkortingen, ids of Franse woorden.
Antwoord uitsluitend met JSON: {"ontbreekt":true|false,"bestaand":null,"soort":"wijziging"|"alleen_raakt","nieuweWaarde":null,"ingangsdatum":null,"definitief":null,"citaat":"","titel":""}`;

export interface PeilOpties {
  /** Publicatiedatum van het bericht (ISO); voor de jaar- en verledencontrole. */
  publicatie?: string;
  bronUrl?: string | null;
  /** Ook controleren of het bericht een parameter noemt die in PEIL ontbreekt (alleen zinvol bij berichten die de portemonnee raken). */
  ontbreekt?: boolean;
}

/** Korte logregel per kandidaat voor de stapdetails: wie zei wat, en de uitkomst. Geen brontekst, geen sleutels. */
export interface PeilOordeelLog {
  /** PEIL-id, of "ontbreekt" voor de controle op parameters die PEIL mist. */
  p: string;
  /** goedkoop model: ja, nee of fout */
  a: "ja" | "nee" | "fout" | "-";
  /** synthesemodel: ja, nee, fout of "-" (niet gevraagd omdat het eerste model nee zei) */
  b: "ja" | "nee" | "fout" | "-";
  /** "overgeslagen": het budget van een model was op voordat deze kandidaat aan de beurt kwam (a of b is dan "-") */
  uitkomst: "groen" | "oranje" | "niets" | "overgeslagen";
  problemen?: string[];
  /** Alleen bij "ontbreekt": een model wees een bestaande parameter aan, dus er ontbreekt niets. */
  bestaand?: string;
}

export interface PeilToets {
  /** Per kandidaat wat de twee modellen zeiden en de uitkomst (voor de stapdetails). */
  oordelen: PeilOordeelLog[];
  koppeling: PeilKoppeling;
  /** Signalen voor de redactie (groen of oranje); nog zonder berichtId. */
  signalen: PeilSignaalNieuw[];
  kandidaten: PeilParameter[];
  /** Hoe de kandidaten gekozen zijn: met het goedkope model, of (terugval, geen model of modelfout) met de woordvergelijking. */
  voorselectie: "model" | "woorden";
  /** Waarom de voorselectie op de woordvergelijking terugviel (alleen informatie; geen reden om het bericht uit te stellen). */
  voorselectieFout?: string;
  aanroepen: number;
  fout?: string;
}

/**
 * Twee onafhankelijke controles per kandidaat: het goedkope model eerst; alleen bij "ja" daarna het synthesemodel.
 * Koppeling (voor lezers) alleen bij zekerheid groen; oranje wordt een signaal voor de redactie; verder niets.
 * Bij een modelfout geen koppeling en geen signaal (fail closed).
 */
export async function peilKoppeling(
  bericht: { kop: string; samenvatting?: string; tekst: string },
  bronTekst: string,
  parameters: PeilParameter[],
  client: ModelClient | null,
  max = MAX_GOEDKOOP_AANROEPEN,
  opties: PeilOpties = {}
): Promise<PeilToets> {
  const maxKand = Math.min(max, MAX_GOEDKOOP_AANROEPEN);
  const woorden = () => peilVoorselectie(`${bericht.kop} ${bericht.tekst}`, parameters, maxKand);
  const uit: PeilToets = { koppeling: leeg(), signalen: [], kandidaten: [], voorselectie: "woorden", aanroepen: 0, oordelen: [] };
  if (!client) {
    uit.kandidaten = woorden();
    return uit;
  }
  const fouten: string[] = [];
  // Voorselectie: één aanroep van het goedkope model met de volledige lijst; bij een modelfout of onbruikbaar antwoord de woordvergelijking.
  if (parameters.length) {
    uit.aanroepen += 1;
    try {
      const invoer = `PUBLICATIEDATUM: ${(opties.publicatie || new Date().toISOString()).slice(0, 10)}\n\nBERICHT\n${bericht.kop}\n${bericht.samenvatting || ""}\n${bericht.tekst.slice(0, 3000)}\n\nBRONKOPPEN EN BRONGEGEVENS\n${bronTekst.slice(0, 1500)}\n\nPARAMETERS IN PEIL (id | naam | naam in het Frans)\n${peilLijst(parameters)}`;
      const j = haalJson<unknown>(await client.tekst({ label: "peil", model: modelGoedkoop(), system: SYSTEEM_VOORSELECTIE.replace("{MAX}", String(maxKand)), user: invoer, maxTokens: 300 }));
      const gekozen = leesVoorselectie(j, parameters, maxKand);
      if (!gekozen) throw new Error("PEIL-voorselectie is geen bruikbare JSON");
      uit.kandidaten = gekozen;
      uit.voorselectie = "model";
    } catch (e) {
      uit.voorselectieFout = e instanceof Error ? e.message.slice(0, 120) : String(e).slice(0, 120);
      uit.kandidaten = woorden();
    }
  }
  const kandidaten = uit.kandidaten;
  if (!kandidaten.length && !opties.ontbreekt) return uit;
  const publicatie = opties.publicatie || new Date().toISOString();
  const tekst = `${bericht.kop} ${bericht.samenvatting || ""} ${bericht.tekst} ${bronTekst}`;
  const bericht_ = `PUBLICATIEDATUM: ${publicatie.slice(0, 10)}\n\nBERICHT\n${bericht.kop}\n${bericht.samenvatting || ""}\n${bericht.tekst}\n\nBRONGEGEVENS\n${bronTekst.slice(0, 1500)}`;
  let goedkoop = 0, synthese = 0, ontbreektGoedkoop = 0, ontbreektSynthese = 0;
  const vraag = async (model: string, system: string, user: string, sleutel: "raakt" | "ontbreekt", soort: "g" | "s"): Promise<Controle | null> => {
    uit.aanroepen += 1;
    if (sleutel === "ontbreekt") (soort === "g" ? ontbreektGoedkoop++ : ontbreektSynthese++);
    else (soort === "g" ? goedkoop++ : synthese++);
    try {
      const j = haalJson<unknown>(await client.tekst({ label: sleutel === "ontbreekt" ? "peil_ontbreekt" : "peil", model, system, user, maxTokens: 500 }));
      const c = leesControle(j, sleutel);
      if (!c) throw new Error("PEIL-controle is geen bruikbare JSON");
      // "Ontbreekt in PEIL": wijst het model een bestaande parameter aan (het id moet in de lijst staan), dan ontbreekt er niets.
      if (sleutel === "ontbreekt" && c.raakt && c.bestaand && parameters.some((p) => p.id === c.bestaand)) c.raakt = false;
      else if (sleutel === "ontbreekt") c.bestaand = null;
      return c;
    } catch (e) {
      if (fouten.length < 3) fouten.push(e instanceof Error ? e.message.slice(0, 120) : String(e));
      return null;
    }
  };
  /** Beide controles; de tweede alleen als de eerste "ja" zegt. `log` krijgt wat elk model zei. */
  const tweeControles = async (system: string, user: string, sleutel: "raakt" | "ontbreekt", log: PeilOordeelLog): Promise<[Controle, Controle] | null> => {
    const eigen = sleutel === "ontbreekt";
    if ((eigen ? ontbreektGoedkoop >= 1 : goedkoop >= MAX_GOEDKOOP_AANROEPEN)) { log.a = "-"; log.uitkomst = "overgeslagen"; return null; }
    const a = await vraag(modelGoedkoop(), system, user, sleutel, "g");
    log.a = !a ? "fout" : a.raakt ? "ja" : "nee";
    if (a?.bestaand) log.bestaand = a.bestaand;
    if (!a || !a.raakt) return null;
    if ((eigen ? ontbreektSynthese >= 1 : synthese >= MAX_SYNTHESE_AANROEPEN)) { log.uitkomst = "overgeslagen"; return null; }
    const b = await vraag(modelSynthese(), system, user, sleutel, "s");
    log.b = !b ? "fout" : b.raakt ? "ja" : "nee";
    if (b?.bestaand) log.bestaand = b.bestaand;
    return b && b.raakt ? [a, b] : null;
  };
  const nieuwLog = (p: string): PeilOordeelLog => ({ p, a: "nee", b: "-", uitkomst: "niets" });

  for (const p of kandidaten) {
    const user = `${bericht_}\n\nPARAMETER\nnaam: ${p.naam}\ntrefwoorden: ${p.trefwoorden || ""}\nhuidige waarde in PEIL: ${String(p.waarde_weergave || "").slice(0, 240)}`;
    const log = nieuwLog(p.id);
    uit.oordelen.push(log);
    const t = await tweeControles(SYSTEEM_PARAMETER, user, "raakt", log);
    if (!t) continue;
    const [a, b] = t;
    const o = beoordeel(a, b, { tekst, publicatie });
    if (!o) continue;
    log.uitkomst = o.zekerheid === "groen" || o.soort === "wijziging" ? o.zekerheid : "niets"; // oranje zonder wijziging levert niets op
    if (o.problemen.length) log.problemen = o.problemen.slice(0, 4).map((x) => x.slice(0, 120));
    if (o.zekerheid === "groen") {
      uit.koppeling.raakt.push({ id: p.id, naam: p.naam, bronUrl: p.bron_url || null, tools: (p.tools || []).filter((x) => x && x.naam).map((x) => ({ naam: String(x.naam), url: x.url || null })), zekerheid: "groen" });
      if (o.soort === "wijziging") uit.koppeling.mogelijkGewijzigd.push({ id: p.id, naam: p.naam, toelichting: `${b.nieuweWaarde || "nieuwe waarde"}${b.ingangsdatum ? `, vanaf ${b.ingangsdatum}` : ""}`.slice(0, 300) });
    }
    // Een signaal alleen bij een wijziging (groen of oranje); "alleen raakt" met twijfel krijgt niets.
    if (o.soort === "wijziging") {
      uit.signalen.push({
        parameterId: p.id, parameterNaam: p.naam, soort: "wijziging", zekerheid: o.zekerheid, titel: b.titel || a.titel || p.naam,
        toelichting: (o.twijfel || `Het bericht noemt ${b.nieuweWaarde || "een nieuwe waarde"}.`).slice(0, 300),
        nieuweWaarde: b.nieuweWaarde, huidigeWaarde: String(p.waarde_weergave || "").slice(0, 240) || null, vanaf: b.ingangsdatum, definitief: b.definitief,
        twijfel: o.twijfel, citaat: b.citaat || null, bronUrl: opties.bronUrl ?? null,
      });
    }
  }

  // Ontbreekt in PEIL: alleen als er geen groene koppeling is en er nog ruimte in het aanroepbudget is.
  if (opties.ontbreekt && !uit.koppeling.raakt.length) {
    const namen = peilLijst(parameters);
    const log = nieuwLog("ontbreekt");
    uit.oordelen.push(log);
    const t = await tweeControles(SYSTEEM_ONTBREEKT, `${bericht_}\n\nPARAMETERS DIE PEIL AL KENT (id | naam | naam in het Frans)\n${namen}`, "ontbreekt", log);
    if (t) {
      const [a, b] = t;
      const titel = b.titel || a.titel;
      const o = titel ? beoordeel(a, b, { tekst, publicatie, ontbreekt: true }) : null;
      if (o && titel) {
        log.uitkomst = o.zekerheid;
        if (o.problemen.length) log.problemen = o.problemen.slice(0, 4).map((x) => x.slice(0, 120));
        uit.signalen.push({
          parameterId: ontbreektSleutel(titel), parameterNaam: titel, soort: "ontbreekt", zekerheid: o.zekerheid, titel,
          toelichting: (o.twijfel || "Het bericht noemt een grootheid die PEIL nog niet kent.").slice(0, 300),
          nieuweWaarde: b.nieuweWaarde, huidigeWaarde: null, vanaf: b.ingangsdatum, definitief: b.definitief, twijfel: o.twijfel, citaat: b.citaat || null, bronUrl: opties.bronUrl ?? null,
        });
      }
    }
  }
  if (fouten.length) uit.fout = fouten.join("; ");
  return uit;
}

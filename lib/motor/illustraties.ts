// Eigen illustraties (Communities Abroad) als terugval achter Unsplash (besluit 28-11-2026).
// De lijst staat op één plek: public/illustraties/index.json. Faalt het lezen of is de lijst
// leeg, dan zijn er geen illustraties en geeft `kiesIllustratie` null: nooit een kapotte pagina.
// Keuze zonder modelaanroep: categorie, binding (nl of fr), trefwoorden, langst niet gebruikt.
import indexJson from "../../public/illustraties/index.json";
import type { BeeldCredit, Categorie } from "./types";
import { haalJson, type ModelClient } from "./ai";
import { modelGoedkoop, modelSynthese } from "./config";

export interface Illustratie {
  id: string;
  categorie: string;
  naam: string;
  /** Subcategorie (bijv. steden, justitie), vooral voor AI-agents die het meest geschikte beeld zoeken. Optioneel. */
  groep?: string;
  /** Eén zin: wat staat erop en waar past het bij. Optioneel. */
  beschrijving?: string;
  binding: "fr" | "nl";
  /** "band" is een brede strook (904 x 200), bijvoorbeeld een regioband. Nooit een nieuwsbeeld. "icoon" is een vierkant pictogram (Kalender Frankrijk), ook nooit een nieuwsbeeld. */
  formaat?: "band" | "icoon";
  /** Dagbanner op een vaste dag, elk jaar: lijst van "MM-DD" (maand-dag). */
  dagen?: string[];
  /** Dagbanner op een wisselende dag: de regel in gewone woorden. Zonder dagen en wanneer hoort de banner bij een seizoen. */
  wanneer?: string;
  trefwoorden: string[];
  svg: string;
  png: string;
}

export interface IllustratieLijst {
  afkomst: string;
  beelden: Illustratie[];
}

/** Maakt van onbekende invoer een geldige lijst; ongeldige beelden vallen af, bij een fout is de lijst leeg. */
export function leesIllustraties(ruw: unknown): IllustratieLijst {
  try {
    const r = ruw as { afkomst?: unknown; beelden?: unknown } | null;
    const lijst = Array.isArray(r?.beelden) ? (r!.beelden as unknown[]) : [];
    const beelden: Illustratie[] = [];
    for (const x of lijst) {
      const b = x as Partial<Illustratie> | null;
      if (!b || typeof b.id !== "string" || typeof b.categorie !== "string" || typeof b.naam !== "string" || typeof b.svg !== "string" || typeof b.png !== "string") continue;
      if (!b.svg.startsWith("/") || !b.png.startsWith("/")) continue;
      beelden.push({
        id: b.id, categorie: b.categorie, naam: b.naam,
        ...(typeof b.groep === "string" && b.groep ? { groep: b.groep } : {}),
        ...(typeof b.beschrijving === "string" && b.beschrijving ? { beschrijving: b.beschrijving } : {}),
        binding: b.binding === "nl" ? "nl" : "fr",
        ...(b.formaat === "band" || b.formaat === "icoon" ? { formaat: b.formaat as "band" | "icoon" } : {}),
        ...(Array.isArray(b.dagen) && b.dagen.length && b.dagen.every((x) => /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(x))) ? { dagen: b.dagen } : {}),
        ...(typeof b.wanneer === "string" && b.wanneer ? { wanneer: b.wanneer } : {}),
        trefwoorden: Array.isArray(b.trefwoorden) ? b.trefwoorden.filter((t): t is string => typeof t === "string") : [],
        svg: b.svg, png: b.png,
      });
    }
    return { afkomst: typeof r?.afkomst === "string" ? r.afkomst : "Illustratie door Communities Abroad", beelden };
  } catch {
    return { afkomst: "Illustratie door Communities Abroad", beelden: [] };
  }
}

/** Blijft in de beeldbank, maar komt nooit meer bij een nieuwsbericht (eigenaar 30-12-2026: de oude kerststal klopt niet). */
const NOOIT_NIEUWS = new Set(["toerisme-kerststal-santons-fr"]);
export const magNieuwsbeeld = (i: Illustratie): boolean => !i.formaat && !NOOIT_NIEUWS.has(i.id);

export const ILLUSTRATIES: IllustratieLijst = leesIllustraties(indexJson);

/** Kleine letters, zonder accenten, voor het vergelijken van tekst en trefwoorden. */
export function normaal(t: string): string {
  return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** True als kop of samenvatting over Nederlanders of Nederland gaat. */
export function gaatOverNederland(tekst: string): boolean {
  return /(^|[^a-z])(nederland|nederlander|nl([^a-z]|$))/.test(normaal(tekst));
}

function basisUrl(): string {
  return (process.env.NIEUWS_BASIS_URL || "https://nieuws.infofrankrijk.com").replace(/\/+$/, "");
}

/** Aantal nieuwste zichtbare berichten waarvan het beeld liever niet terugkomt. Sinds 30-12-2026 in de motor alleen een voorkeur tussen beelden die passen (`kiesAfwisselend`); `kiesIllustratie` zelf sluit ze nog hard uit. */
export const HARDE_UITSLUITING = 13;

export const pad = (u: string) => {
  try {
    return new URL(u).pathname;
  } catch {
    return String(u || "").split("?")[0];
  }
};

export interface IllustratieInvoer {
  kop: string;
  samenvatting: string;
  categorie: Categorie | string;
}

type Kandidaat = { i: Illustratie; s: number; eigen: number; bind: number; g: number };

/** Score per beeld en de volgorde-regels; gedeeld door `kiesIllustratie` en de kandidatenlijst voor het model. */
function maakKandidaten(b: IllustratieInvoer, recent: string[], lijst: IllustratieLijst, uitsluit?: string[]) {
  // Harde uitsluiting: de illustraties van de 13 nieuwste zichtbare berichten (`recent[0..12]`, of de expliciete lijst `uitsluit`).
  // Blijft er niets over (kleine set), dan vervalt de uitsluiting: liever een herhaling dan geen beeld.
  const uit = new Set((uitsluit ?? recent.slice(0, HARDE_UITSLUITING)).map(pad));
  const bruikbaar = lijst.beelden.filter((i) => magNieuwsbeeld(i));
  const vrij = bruikbaar.filter((i) => !uit.has(pad(i.svg)));
  const alle = vrij.length ? vrij : bruikbaar;
  const tekst = `${b.kop || ""} ${b.samenvatting || ""}`;
  const voorkeur = gaatOverNederland(tekst) ? "nl" : "fr";
  const schoon = (t: string) => ` ${normaal(t).replace(/[^a-z0-9]+/g, " ")} `;
  const kopTekst = schoon(b.kop || "");
  const samTekst = schoon(b.samenvatting || "");
  // Trefwoord in de kop 2 punten, in de samenvatting 1; elk trefwoord telt hooguit één keer, met het hoogste gewicht.
  const score = (i: Illustratie) => {
    let s = 0;
    for (const t of i.trefwoorden) {
      const n = normaal(t).replace(/[^a-z0-9]+/g, " ").trim();
      if (!n) continue;
      if (kopTekst.includes(` ${n}`)) s += 2;
      else if (samTekst.includes(` ${n}`)) s += 1;
    }
    // Nederland-onderwerp: een nl-beeld met minstens 1 treffer krijgt +3 (voorrang, geen tiebreak).
    return voorkeur === "nl" && i.binding === "nl" && s > 0 ? s + 3 : s;
  };
  const gebruikPlek = new Map<string, number>(); // pad -> plaats in `recent` (0 = nieuwste)
  recent.forEach((u, n) => {
    const p = pad(u);
    if (!gebruikPlek.has(p)) gebruikPlek.set(p, n);
  });
  const geleden = (i: Illustratie) => gebruikPlek.get(pad(i.svg)) ?? Infinity;
  // Volgorde: hoogste score, eigen categorie, nl-voorrang (binding), langst niet gebruikt; daarna de vaste volgorde (eerste wint).
  const kandidaten: Kandidaat[] = alle.map((i) => ({ i, s: score(i), eigen: i.categorie === b.categorie ? 1 : 0, bind: i.binding === voorkeur ? 1 : 0, g: geleden(i) }));
  const beter = (x: Kandidaat, y: Kandidaat) =>
    x.s !== y.s ? x.s > y.s : x.eigen !== y.eigen ? x.eigen > y.eigen : x.bind !== y.bind ? x.bind > y.bind : x.g > y.g;
  const pak = (pool: Kandidaat[]) => pool.reduce<Kandidaat | null>((m, k) => (!m || beter(k, m) ? k : m), null);
  return { kandidaten, voorkeur, beter, pak };
}

/**
 * Kiest een illustratie (besluit 28-11-2026): trefwoord in de kop 2 punten, in de samenvatting 1 (per trefwoord hooguit één keer);
 * de hoogste score over de hele set wint; bij gelijke score de eigen categorie, dan binding nl bij Nederland-onderwerpen (anders fr),
 * dan het langst niet gebruikt (`recent` = beeld-urls, nieuwste eerst; nooit gebruikt telt als het langst geleden), dan de vaste volgorde.
 * Gaat het bericht over Nederland, dan krijgt een nl-beeld met minstens 1 treffer +3 punten; zijn alle scores 0, dan gaat een nl-beeld voor (eigen categorie eerst, anders de hele set).
 * Is de hoogste score 0, dan de keuze in de eigen categorie.
 */
export function kiesIllustratie(b: IllustratieInvoer, recent: string[] = [], lijst: IllustratieLijst = ILLUSTRATIES, uitsluit?: string[]): Illustratie | null {
  try {
    if (!lijst.beelden.length) return null;
    const { kandidaten, voorkeur, pak } = maakKandidaten(b, recent, lijst, uitsluit);
    const top = pak(kandidaten);
    if (top && top.s > 0) return top.i;
    // Alles 0: de bestaande keuze in de eigen categorie (heeft die geen beelden, dan de hele set).
    const eigenPool = kandidaten.filter((k) => k.eigen === 1);
    const nlEigen = voorkeur === "nl" ? eigenPool.filter((k) => k.bind === 1) : [];
    const nlAlle = voorkeur === "nl" ? kandidaten.filter((k) => k.bind === 1) : [];
    if (nlEigen.length) return pak(nlEigen)!.i;
    if (nlAlle.length) return pak(nlAlle)!.i;
    const metVoorkeur = (eigenPool.length ? eigenPool : kandidaten).filter((k) => k.bind === 1);
    return (pak(metVoorkeur.length ? metVoorkeur : eigenPool.length ? eigenPool : kandidaten) ?? top)?.i ?? null;
  } catch {
    return null;
  }
}

export const MAX_MODEL_KANDIDATEN = 12;

/**
 * De best passende beelden op trefwoorden (sinds 30-12-2026 alleen nog voor de keuzelijst van de redactie; het model krijgt de hele beeldbank): de 12 hoogste op trefwoordscore (inclusief Nederland-voorrang, score > 0);
 * zijn het er minder dan 12, dan aangevuld met beelden uit de eigen categorie van het bericht (zelfde volgorde-regels).
 */
export function modelKandidaten(b: IllustratieInvoer, recent: string[] = [], lijst: IllustratieLijst = ILLUSTRATIES, uitsluit?: string[]): Illustratie[] {
  try {
    if (!lijst.beelden.length) return [];
    const { kandidaten, beter } = maakKandidaten(b, recent, lijst, uitsluit);
    const gesorteerd = [...kandidaten].sort((x, y) => (beter(x, y) ? -1 : beter(y, x) ? 1 : 0));
    const uit = gesorteerd.filter((k) => k.s > 0).slice(0, MAX_MODEL_KANDIDATEN);
    if (uit.length < MAX_MODEL_KANDIDATEN) {
      for (const k of gesorteerd) {
        if (uit.length >= MAX_MODEL_KANDIDATEN) break;
        if (k.eigen === 1 && !uit.includes(k)) uit.push(k);
      }
    }
    return uit.map((k) => k.i);
  } catch {
    return [];
  }
}

/** Zo dicht bij elkaar (berichten ernaast in de lijst) liever niet hetzelfde beeld, zolang er een ander beeld is dat ook past. */
export const VLAK_NAAST = 3;
/** Neutrale beelden (de krant op tafel, de radio, bladen): zeggen alleen "nieuws" en suggereren geen ander onderwerp. Voor als niets past. */
export const NEUTRALE_BEELDEN = ["algemeen-krantenstapel-fr", "algemeen-radio-fr", "algemeen-tijdschrift-fr"];
/** Religieuze beelden (besluit 02-12-2026): nooit bij nieuws over bijvoorbeeld laïcité, alleen als een van hun smalle trefwoorden in het bericht staat. */
const ALLEEN_MET_TREFWOORD = new Set(["toerisme-processie-straat-fr"]);

const opdrachten = new WeakMap<IllustratieLijst, string>();
/** De vaste opdracht met de HELE beeldbank (30-12-2026). Altijd dezelfde tekst, dus binnen een ronde uit de prompt cache. */
export function beeldOpdracht(lijst: IllustratieLijst = ILLUSTRATIES): string {
  let t = opdrachten.get(lijst);
  if (!t) {
    const regels = lijst.beelden.filter((i) => magNieuwsbeeld(i)).map((i) => `${i.id} | ${i.naam} | ${i.beschrijving || "-"}`).join("\n");
    t = `Je kiest een illustratie bij een nieuwsbericht over Frankrijk. Je krijgt kop en samenvatting. Hieronder staat de hele beeldbank: id | naam | wat erop staat en waar het bij past. Een id op -nl of -be hoort bij Nederlanders of Belgen.

Maak een ruime voorselectie: de 12 beelden die het dichtst bij het hoofdonderwerp liggen, het beste eerst. Kijk naar het onderwerp zelf, de plek, de dienst en het voorwerp waar het bericht om draait, niet naar bijzaken. Iemand anders maakt daarna de strenge keuze.
Antwoord met alleen de id's, een per regel, zonder uitleg.

BEELDBANK
${regels}`;
    opdrachten.set(lijst, t);
  }
  return t;
}

/**
 * Afwisseling, alleen tussen beelden die passen (beste eerst): het eerste dat niet bij de 13 nieuwste berichten staat, anders het langst geleden gebruikte
 * dat niet vlak ernaast staat, anders gewoon een herhaling. Een herhaling is altijd beter dan een beeld dat iets anders suggereert.
 */
export function kiesAfwisselend(passend: Illustratie[], recent: string[], vlak: string[] = recent.slice(0, VLAK_NAAST)): Illustratie | null {
  const paden = recent.map(pad), naast = new Set(vlak.map(pad));
  const plek = (i: Illustratie) => { const n = paden.indexOf(pad(i.svg)); return n < 0 ? Infinity : n; };
  const vrij = passend.filter((i) => !naast.has(pad(i.svg)));
  return vrij.find((i) => plek(i) >= HARDE_UITSLUITING) ?? (vrij.length ? vrij : passend).reduce<Illustratie | null>((m, i) => (!m || plek(i) > plek(m) ? i : m), null);
}

/** Stap 2: het schrijfmodel kiest streng uit de korte lijst. Kort gehouden: samen met stap 1 onder 0,003 dollar per bericht. */
export const SYSTEEM_KEUZE = `Je kiest streng het beeld bij een nieuwsbericht. Toets per beeld: zou een lezer die alleen dit beeld met zijn naam ziet het onderwerp van de kop raden, of iets anders denken? Bij iets anders valt het af: een energiemeter bij een belasting, een perron bij een ziekte, een open slot of alarm bij contant geld, een file bij treinen.
Het beeld toont het hoofdonderwerp van de kop, niet een bijzaak, en klopt met het nieuws (geen dalende lijn bij groei, geen dichte winkels bij koopjes).
"beste": het id van het beste beeld, of null als geen enkel beeld slaagt. Null is een goed antwoord: dan komt er een neutraal beeld. "evengoed": alleen beelden die net zo goed passen als het beste, meestal geen.
Overleg in stilte en begin je antwoord direct met {. Geen toelichting, alleen JSON: {"beste":"id","evengoed":[]}`;

const kortOf = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, "")}` : t);
/** Het laatste geldige JSON-object: een model dat zichzelf verbetert schrijft zijn goede antwoord als laatste. */
function laatsteJson(t: string): Record<string, unknown> | null {
  for (const m of [...t.matchAll(/\{[^{}]*\}/g)].reverse()) { const j = haalJson<Record<string, unknown>>(m[0]); if (j && "beste" in j) return j; }
  return null;
}
export const MAX_VOORSELECTIE = 12;
export const MAX_TREFWOORD_ERBIJ = 3;

/**
 * Kiest een illustratie in twee stappen (30-12-2026): het goedkope model maakt uit de hele beeldbank een ruime voorselectie, aangevuld met de beste trefwoordtreffers;
 * daarna kiest het schrijfmodel daaruit streng wat echt past, of niets. `keuze`: "model", "neutraal" (niets past) of "trefwoord" (geen model, een fout of een onbruikbaar
 * antwoord: voorlopig een neutraal beeld, stap 6b probeert het de volgende ronde opnieuw). `vlak` zijn de beelden die direct naast dit bericht staan.
 */
export async function kiesIllustratieMetModel(
  b: IllustratieInvoer, client: ModelClient | null, recent: string[] = [], lijst: IllustratieLijst = ILLUSTRATIES, vlak?: string[],
): Promise<{ illustratie: Illustratie; keuze: "model" | "trefwoord" | "neutraal" } | null> {
  const neutraal = (keuze: "neutraal" | "trefwoord") => {
    const i = kiesAfwisselend(NEUTRALE_BEELDEN.flatMap((id) => illustratieMetId(id, lijst) ?? []), recent, vlak) ?? kiesIllustratie(b, recent, lijst, []);
    return i ? { illustratie: i, keuze } : null;
  };
  if (!client) return neutraal("trefwoord");
  try {
    const { kandidaten, beter } = maakKandidaten(b, [], lijst, []);
    const treffers = kandidaten.filter((k) => k.s > 0).sort((x, y) => (beter(x, y) ? -1 : 1)).map((k) => k.i);
    const mag = (i: Illustratie | null): i is Illustratie => !!i && (!ALLEEN_MET_TREFWOORD.has(i.id) || treffers.includes(i));
    const bericht = `Kop: ${b.kop}\nSamenvatting: ${b.samenvatting}`;
    const ruw = await client.tekst({ label: "beeld", model: modelGoedkoop(), maxTokens: 400, system: beeldOpdracht(lijst), user: bericht, bewaar: "systeem" });
    // Elk bekend id in het antwoord telt, hoe het ook is opgemaakt; een verzonnen id valt vanzelf af.
    const voor = [...new Set(ruw.match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) ?? [])].map((id) => illustratieMetId(id, lijst)).filter(mag).slice(0, MAX_VOORSELECTIE);
    const korte = [...new Set([...voor, ...treffers.filter((i) => !voor.includes(i)).slice(0, MAX_TREFWOORD_ERBIJ)])];
    if (!korte.length) return neutraal("trefwoord");
    const j = laatsteJson(await client.tekst({
      label: "beeldkeuze", model: modelSynthese(), maxTokens: 1000, // ruim: schrijft het toch eerst een toelichting, dan mag het antwoord niet afgekapt worden (proef beeld-2: 60% onbruikbaar bij 200)
      system: SYSTEEM_KEUZE,
      user: `${bericht}\n\nBeelden:\n${korte.map((i) => `${i.id}: ${kortOf(i.beschrijving || i.naam, 110)}`).join("\n")}`,
    }));
    if (!j) return neutraal("trefwoord");
    if (j.beste === null) return neutraal("neutraal");
    const beste = korte.find((i) => i.id === j.beste);
    if (!beste) return neutraal("trefwoord");
    const even = (Array.isArray(j.evengoed) ? j.evengoed : []).flatMap((id) => korte.find((i) => i.id === id && i !== beste) ?? []);
    return { illustratie: kiesAfwisselend([beste, ...even], recent, vlak)!, keuze: "model" };
  } catch {
    return neutraal("trefwoord");
  }
}

/** Resultaat voor opslag: absolute SVG-url en bronvermelding met categorie, naam en PNG-url. Null zonder illustratie. */
export function illustratieResultaat(b: IllustratieInvoer, recent: string[] = [], lijst: IllustratieLijst = ILLUSTRATIES, uitsluit?: string[]): { url: string; credit: BeeldCredit } | null {
  const i = kiesIllustratie(b, recent, lijst, uitsluit);
  if (!i) return null;
  const basis = basisUrl();
  return {
    url: `${basis}${i.svg}`,
    credit: { bron: "Illustratie", maker: "Communities Abroad", categorie: i.categorie, naam: i.naam, png: `${basis}${i.png}`, keuze: "trefwoord" },
  };
}

/** Als `illustratieResultaat`, maar met de modelkeuze (`kiesIllustratieMetModel`); `credit.keuze` is "model", "neutraal" of "trefwoord". */
export async function illustratieResultaatMetModel(b: IllustratieInvoer, client: ModelClient | null, recent: string[] = [], lijst: IllustratieLijst = ILLUSTRATIES, vlak?: string[]): Promise<{ url: string; credit: BeeldCredit } | null> {
  const k = await kiesIllustratieMetModel(b, client, recent, lijst, vlak);
  if (!k) return null;
  const i = k.illustratie;
  const basis = basisUrl();
  return {
    url: `${basis}${i.svg}`,
    credit: { bron: "Illustratie", maker: "Communities Abroad", categorie: i.categorie, naam: i.naam, png: `${basis}${i.png}`, keuze: k.keuze },
  };
}

/** Het resultaat voor een beeld dat de redactie uit de beeldbank koos: `keuze` is "redactie" en blijft dus buiten de automatische herkeuze (stap 6b). */
export function illustratieKeuzeRedactie(i: Illustratie): { url: string; credit: BeeldCredit } {
  const basis = basisUrl();
  return { url: `${basis}${i.svg}`, credit: { bron: "Illustratie", maker: "Communities Abroad", categorie: i.categorie, naam: i.naam, png: `${basis}${i.png}`, keuze: "redactie" } };
}

/** Zoekt een nieuwsbeeld uit de beeldbank op id (voor de redactie); null als het niet bestaat of een band is. */
export function illustratieMetId(id: string, lijst: IllustratieLijst = ILLUSTRATIES): Illustratie | null {
  return lijst.beelden.find((i) => i.id === id && magNieuwsbeeld(i)) ?? null;
}

/**
 * Dubbelen vlak naast elkaar: `berichten` zijn de nieuwste zichtbare berichten (nieuwste eerst). Geeft per beeld dat al bij een
 * nieuwer bericht binnen VLAK_NAAST plaatsen staat het oudere bericht terug, tenzij dat een handmatige keuze heeft (redactie of getekend); dan het nieuwere,
 * tenzij dat ook handmatig is. Alleen eigen illustraties (Unsplash-foto's worden elders ontdubbeld).
 */
export function dubbeleBeelden<T extends { id: string; beeldUrl: string | null; beeldCredit?: BeeldCredit | null }>(berichten: T[]): T[] {
  const handmatig = (b: T) => b.beeldCredit?.keuze === "redactie" || b.beeldCredit?.keuze === "getekend";
  const vorige = new Map<string, { b: T; n: number }>();
  const uit: T[] = [];
  for (const [n, b] of berichten.entries()) {
    if (!b.beeldUrl || b.beeldCredit?.bron !== "Illustratie") continue;
    const p = pad(b.beeldUrl);
    const eerder = vorige.get(p);
    vorige.set(p, { b, n });
    if (!eerder || n - eerder.n > VLAK_NAAST) continue;
    const voor = eerder.b;
    const kies = !handmatig(b) ? b : !handmatig(voor) ? voor : null;
    if (kies && !uit.includes(kies)) uit.push(kies);
  }
  return uit;
}

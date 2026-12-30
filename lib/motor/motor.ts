// De motor: oogst, groeperen, synthese, poort, score, PEIL, beeld, opslag.
// Elke stap faalt netjes: een fout wordt vastgelegd en de volgende stap gaat door
// met wat er wel is.
import { haalJson, kosten, metLabel, type ModelClient } from "./ai";
import { laadConfig, MIN_PERSBRONNEN, modelSynthese, REGELVERSIE, MAX_HERSCHRIJVEN_PER_RUN, MAX_GEMARKEERD_HERSCHRIJVEN_PER_RUN, EENMALIGE_PEIL_HERTOETS, SIGNAAL_NALOOP_DAGEN, MAX_SIGNAAL_NALOOP_PER_RUN, type MotorConfig } from "./config";
import { aantalBronnen, clusterItems, clusterSleutel } from "./cluster";
import { koppelKanttekeningen, splitsKanttekeningen } from "./kanttekening";
import { oogstBronnen, type OogstBronResultaat } from "./feeds";
import { schoneZoektermen, beeldResultaat, fotoSleutel, type BeeldGenerator, actieveGenerator } from "./beeld";
import "./beeld-unsplash";
import { lijkendeKoppen, nieuweItems, isVervolg, MAX_VERVOLG_PER_RUN } from "./vervolg";
import { illustratieResultaatMetModel, dubbeleBeelden, pad, HARDE_UITSLUITING, VLAK_NAAST } from "./illustraties";

/** Stap 6b: hooguit zoveel dubbele illustraties op de eerste pagina per run herkiezen. */
export const MAX_DUBBEL_HERSTELLEN_PER_RUN = 3;
/** Stap 6b: hooguit zoveel berichten per run krijgen een nieuw beeld (Unsplash of trefwoordkeuze vervangen door modelkeuze). */
export const MAX_BEELD_HERKIEZEN_PER_RUN = 25;
export const BEELD_HERKIES_DAGEN = 30;
import type { Opslag, RunRecord, PeilSignaalIn, OpgeslagenBericht, BerichtHerschreven } from "./opslag";
import { laadPeil, peilKoppeling, type PeilOordeelLog } from "./peil";
import { kwaliteitsPoort, type PoortUitslag } from "./poort";
import { berekenScore, clusterRegime } from "./score";
import { synthetiseer, systeemSynthese, bouwInvoer, leesSynthese, namenRegel } from "./synthese";
import { controleerFeiten, FEITEN_OPEN, MAX_VERBETERRONDES, MAX_VORMRONDES, pasTaalToe, verbeterOpdracht } from "./feitencontrole";
import { controleerBronnen } from "./bronnencontrole";
import { verrijkMetArtikelen } from "./artikel";
import { modelGoedkoop } from "./config";
import { GEEN_ZIN, hashOmschrijving, maakLezerszin } from "./lezerszin";

export const MAX_LEZERSZINNEN_PER_RUN = 60;
export const MAX_LEZERSZIN_POGINGEN = 120;
import { overlap, hashId } from "./tekst";
import { kiesKandidaten } from "./kandidaten";
import { overheidPoort } from "./overheidpoort";
import { dagStart } from "./tijd";
import { leesSignaal, type Bericht, type Bron, type Cluster, type PeilParameter, type PeilSignaalNieuw, type StapResultaat, type Synthese } from "./types";
import { beoordeelSignaal } from "./signaal";
import { draaiRadar, herkoppelOpenTips, sluitGepubliceerdeTips, RADAR_BEWAAR_DAGEN } from "./radar";
import { laadBronnenLijst, kiesOogstBronnen, actieveRadarBronnen, GEEN_ACTIEVE_BRONNEN_MELDING } from "./bronnenlijst";
import { isVerbodenBron } from "./config";
import { draaiOverheidKort, OVERHEIDKORT_BEWAAR_DAGEN } from "./overheidkort";
import { herstelKop } from "./kopcorrectie";
import { aantalMedia, DRIE_BRONNEN_SINDS, keurmerk, ONGECONTROLEERD, type Keur } from "./keuring";
import { draaiOverheidsbericht, BUDGET_MS as OVERHEID_BUDGET_MS, STAP as OVERHEID_STAP, type Regel as OverheidRegel } from "./overheidsbericht";

export interface RunOpties {
  opslag: Opslag;
  client: ModelClient | null;
  droog?: boolean; // droog = niets naar Supabase (opslag is dan een geheugenopslag)
  nu?: number;
  config?: MotorConfig;
  bronnen?: Bron[];
  fetchFn?: typeof fetch;
  peil?: PeilParameter[] | null; // voor tests; anders gelezen van PEIL_URL
  generator?: BeeldGenerator | null;
  /** Tijdbudget (ms) voor het schrijven van kandidaten; daarna stopt de lus netjes (rest komt in de volgende run). */
  kandidaatBudgetMs?: number;
}

export interface RunUitslag {
  stappen: StapResultaat[];
  aantallen: Record<string, number>;
  berichten: Bericht[];
  fouten: string[];
}

const ZOEKTERMEN_SYSTEEM = `Geef een JSON-lijst van 3 Engelse zoektermen van 2 tot 4 woorden om een foto te zoeken die zichtbaar bij dit nieuwsbericht past, van specifiek naar algemeen. Zoek het onderwerp zelf, letterlijk en concreet (bijvoorbeeld "flooded street", "airplane factory", "fuel pump prices"), niet de streek of een beroemde plek. Nooit een persoon of naam. Alleen de JSON-lijst.`;

/**
 * Poort met één herkansing (met de redenen erbij), daarna de feitencontrole. Geeft de beste synthese en haar uitslag. `controleer` zegt of de (dure)
 * feitencontrole nodig is; is het antwoord nee, dan staat FEITEN_OPEN bij de uitslag en volgt de controle pas als iemand het bericht wil plaatsen.
 * Dan wordt ook geen herkansing gekocht: FEITEN_OPEN zorgt dat poort en feitencontrole bij Plaatsen alsnog draaien (feitenMetVerbetering begint met de poort).
 */
export async function poortMetHerkansing(s: Synthese, c: Cluster, client: ModelClient, cfg: MotorConfig, controleer: (s: Synthese) => boolean = () => true): Promise<{ s: Synthese; uitslag: PoortUitslag }> {
  const alsnog = { ok: true, redenen: [FEITEN_OPEN] };
  if (!controleer(s)) return { s, uitslag: alsnog };
  let uitslag = kwaliteitsPoort(s, c, cfg);
  if (!uitslag.ok) {
    try {
      const antw = await client.tekst({
        label: "herkansing", model: modelSynthese(), system: systeemSynthese(c), maxTokens: 4000, bewaar: "systeem",
        user: `${bouwInvoer(c)}${namenRegel(c)}\n\nJe vorige versie werd afgekeurd om deze redenen: ${uitslag.redenen.join("; ")}. Schrijf opnieuw en vermijd precies deze fouten.`,
      });
      const s2 = leesSynthese(antw);
      if (s2) {
        const u2 = kwaliteitsPoort(s2, c, cfg);
        if (u2.ok || u2.redenen.length < uitslag.redenen.length) ((s = s2), (uitslag = u2));
      }
    } catch { /* eerste uitslag blijft staan */ }
  }
  if (!uitslag.ok) return { s, uitslag };
  return controleer(s) ? feitenMetVerbetering(s, c, client, cfg) : { s, uitslag: alsnog };
}

/**
 * Feitencontrole met hooguit MAX_VERBETERRONDES verbeteringen. Elke verbeterde versie gaat opnieuw door de poort en de controle. Keurt de poort een versie af
 * ("in de bronnen"), dan gaan haar redenen mee in een aparte herstelronde (hooguit MAX_VORMRONDES), ook na de laatste feitenronde. Blijft er een poortreden
 * staan, dan wordt het bericht nooit geplaatst. Kleine punten die na een
 * verbetering overblijven houden het bericht niet tegen, een ernstige fout of een vreemde bron wel. Een modelfout gaat omhoog: dan wordt er niets geplaatst.
 */
export async function feitenMetVerbetering(eerste: Synthese, c: Cluster, client: ModelClient, cfg: MotorConfig): Promise<{ s: Synthese; uitslag: PoortUitslag }> {
  const invoer = bouwInvoer(c);
  let s = eerste;
  for (let feitRondes = 0, vormRondes = 0; ; ) {
    const poort = kwaliteitsPoort(s, c, cfg);
    let punten = poort.redenen;
    if (!poort.ok) {
      if (vormRondes >= MAX_VORMRONDES) return { s, uitslag: poort };
      vormRondes += 1;
    } else {
      const f = await controleerFeiten(s, c, client, invoer);
      if (f.vreemd.length) return { s, uitslag: { ok: false, redenen: [`feitencontrole: bron past niet bij het bericht (${f.vreemd.map((n) => c.items[n - 1].titel.slice(0, 80)).join("; ")})`] } };
      // Taalpunten verbetert de code zelf met de woorden van de controleur: geen extra modelaanroep. Alleen wat zo niet lukt gaat mee in een verbeterronde.
      const taal = pasTaalToe(s, f.fouten, (x) => kwaliteitsPoort(x, c, cfg).ok);
      s = taal.s;
      punten = taal.over.map((x) => `"${x.citaat}": ${x.uitleg}`);
      const ernstig = f.fouten.filter((x) => x.ernst === "ernstig").map((x) => `feitencontrole: ${x.uitleg.slice(0, 200)}`);
      if (!punten.length || (feitRondes + vormRondes > 0 && !ernstig.length)) return { s, uitslag: { ...poort, keur: keurmerk(s) } };
      if (feitRondes >= MAX_VERBETERRONDES) return { s, uitslag: { ok: false, redenen: ernstig } };
      feitRondes += 1;
    }
    const beter = leesSynthese(await client.tekst({ label: "verbeteren", model: modelSynthese(), system: systeemSynthese(c), user: `${invoer}${namenRegel(c)}${verbeterOpdracht(s, punten, !poort.ok)}`, maxTokens: 4000, bewaar: "systeem" }));
    if (!beter) return { s, uitslag: { ok: false, redenen: ["feitencontrole: verbeteren niet gelukt"] } };
    s = { ...eerste, kop: beter.kop, samenvatting: beter.samenvatting, tekst: beter.tekst };
  }
}

/** De opgeslagen bronnen van een bericht als cluster (naam, originele kop, url, datum); de omschrijving is niet bewaard. */
/** Het land van een bron uit de url, voor een herschreven bericht (de opgeslagen bronnen hebben geen land): .nl en .be, anders onbekend. */
const landVanUrl = (url: string) => (/^https?:\/\/[^/]*\.nl(?:[:/]|$)/i.test(url) ? "NL" : /^https?:\/\/[^/]*\.be(?:[:/]|$)/i.test(url) ? "BE" : "");

export function clusterUitBericht(b: OpgeslagenBericht): Cluster {
  return {
    sleutel: b.id,
    items: b.bronnen.map((x) => ({
      url: x.url, bronId: x.naam, bronNaam: x.naam, regime: b.regime, groep: b.regime === "overheid" ? "overheid" : "fr_pers",
      taal: "", land: landVanUrl(x.url), titel: x.origineleKop, samenvatting: "", gepubliceerdOp: x.datum || b.gepubliceerdOp,
    })),
  };
}

const VENSTER_HERSCHRIJVEN_UREN = 48;

const fout = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

/**
 * Herschrijven: gemarkeerde berichten (regelversie 0, ook concepten en oudere) en, zonder `alleenGemarkeerd`, geplaatste berichten van de laatste 48 uur zonder het
 * bewijsmerk (hooguit MAX_HERSCHRIJVEN_PER_RUN). Opnieuw geschreven uit de opgeslagen bronnen, met alle controles en een nieuwe beeldkeuze (niet bij redactie of
 * getekend). Zelfde id en bronnen. Doorstaat het de controles niet: status concept met de reden. Een fout bij model of opslag laat het bericht staan voor een volgende
 * ronde. Elk bericht wordt eerst geclaimd in de database, dus twee rondes (oogst en verzamel) werken nooit aan hetzelfde bericht.
 */
export async function herschrijfBerichten(o: {
  opslag: Opslag; client: ModelClient; cfg: MotorConfig; nu: number; tijdOver: () => boolean; max: number; alleenGemarkeerd?: boolean; tegelijk?: number; fetchFn?: typeof fetch; recent?: string[];
}): Promise<{ stappen: StapResultaat[]; aantallen: Record<string, number>; gevonden: number }> {
  const stappen: StapResultaat[] = [];
  let herschreven = 0, naarConcept = 0, mislukt = 0, vanzelf = 0;
  try {
    // Een momentopname: de claim hieronder vergelijkt met de regelversie van nu.
    const lijst = (await o.opslag.teHerschrijven(new Date(o.nu - VENSTER_HERSCHRIJVEN_UREN * 3600_000).toISOString(), o.alleenGemarkeerd ? 1 : REGELVERSIE, o.max)).map((b) => ({ ...b }));
    const eenmalig = metLabel(o.client, "herschrijven");
    const recent = o.recent ?? (lijst.length ? await o.opslag.recenteBeeldUrls(100).catch(() => [] as string[]) : []);
    const doe = async (b: OpgeslagenBericht) => {
      const oud = b.regelversie ?? ONGECONTROLEERD, gemarkeerd = oud <= 0;
      if (b.handmatigOp) return; // een correctie van de beheerder gaat voor: nooit herschrijven
      if (!gemarkeerd && vanzelf++ >= MAX_HERSCHRIJVEN_PER_RUN) return;
      try {
        if (!(await o.opslag.claimHerschrijven(b.id, oud))) return; // een andere ronde is er al mee bezig
      } catch (e) {
        mislukt += 1;
        stappen.push({ stap: "herschrijf_bericht", ok: false, fout: fout(e) });
        return;
      }
      try {
        const c = clusterUitBericht(b);
        if (!c.items.length) throw new Error(`geen bronnen bij ${b.id.slice(0, 8)}`);
        // De korte omschrijving uit de feed staat nog bij het item (30 dagen); nodig als een artikelpagina niet te lezen is.
        const bekend = new Map((await o.opslag.radarItemsPerUrl(c.items.map((i) => i.url)).catch(() => [])).map((i) => [i.url, i.samenvatting]));
        for (const i of c.items) i.samenvatting = bekend.get(i.url) || i.samenvatting;
        let v: BerichtHerschreven = { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, categorie: b.categorie, portemonnee: b.portemonnee === true, status: "concept", blokkadeRedenen: [] };
        let keur: Keur | undefined;
        // Bericht van na de regel van drie bronnen: drie; ouder materiaal minstens twee (akkoord opdrachtgever 30-12-2026).
        const nodig = b.regime === "overheid" ? 1 : b.gepubliceerdOp >= DRIE_BRONNEN_SINDS ? MIN_PERSBRONNEN : 2;
        if (aantalMedia(b) < nodig) v.blokkadeRedenen = ["te weinig verschillende bronnen"];
        else {
          await verrijkMetArtikelen(c, o.fetchFn ?? fetch).catch(() => 0);
          const eerste = await synthetiseer(c, eenmalig);
          if (!eerste) v.blokkadeRedenen = ["herschrijven: model gaf geen bericht (publiceren=false)"];
          else {
            // Een geplaatst bericht dat uitdrukkelijk is gemarkeerd, verdwijnt niet alsnog op relevantie; de controles blijven gelden.
            const mag = (x: Synthese) => x.relevantie >= o.cfg.minRelevantie || (gemarkeerd && b.status === "gepubliceerd");
            const { s, uitslag } = await poortMetHerkansing(eerste, c, eenmalig, o.cfg, mag);
            const goed = uitslag.ok && !!uitslag.keur && mag(s);
            keur = uitslag.keur;
            v = {
              kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst, categorie: s.categorie, portemonnee: s.portemonnee === true, digitaal: s.digitaal === true, signaal: leesSignaal(s.signaal), signaalBeoordeeld: true,
              status: goed ? "gepubliceerd" : "concept",
              blokkadeRedenen: uitslag.ok ? (goed ? [] : [`herschrijven: relevantie ${s.relevantie} onder ${o.cfg.minRelevantie}`, ...uitslag.redenen]) : uitslag.redenen,
            };
          }
        }
        await o.opslag.werkBerichtBij(b.id, v, keur);
        if (v.status !== "gepubliceerd") { naarConcept += 1; return; }
        herschreven += 1;
        if (b.beeldCredit?.keuze === "redactie" || b.beeldCredit?.keuze === "getekend") return;
        try {
          const r = await illustratieResultaatMetModel(v, eenmalig, recent.filter((u) => pad(u) !== pad(b.beeldUrl || "")));
          if (!r || (r.credit.keuze === "trefwoord" && b.beeldUrl)) return;
          await o.opslag.zetBeeld(b.id, r.url, r.credit);
          recent.unshift(r.url);
        } catch (e) {
          stappen.push({ stap: "herschrijf_beeld", ok: false, fout: fout(e) }); // de tekst staat er al; het oude beeld blijft
        }
      } catch (e) {
        mislukt += 1;
        stappen.push({ stap: "herschrijf_bericht", ok: false, fout: fout(e) });
        await o.opslag.geefVrij(b.id, oud < 0 ? 0 : oud).catch(() => {}); // lukt dit niet, dan vervalt de claim vanzelf na CLAIM_MINUTEN
      }
    };
    const rij = [...lijst];
    await Promise.all(Array.from({ length: Math.max(1, o.tegelijk ?? 1) }, async () => { for (let b = rij.shift(); b && o.tijdOver(); b = rij.shift()) await doe(b); }));
    stappen.push({ stap: "herschrijven", ok: true, aantal: herschreven, detail: { teHerschrijven: lijst.length, naarConcept, mislukt } });
    return { stappen, aantallen: { herschreven, herschrevenNaarConcept: naarConcept, herschrijfMislukt: mislukt }, gevonden: lijst.length };
  } catch (e) {
    stappen.push({ stap: "herschrijven", ok: false, fout: fout(e) });
    return { stappen, aantallen: { herschreven, herschrevenNaarConcept: naarConcept, herschrijfMislukt: mislukt }, gevonden: 0 };
  }
}

/** Tijdsbudget van een run: de functie mag 800 s duren; na dit budget slaan de optionele stappen (6a, 6b, 6c) over, zodat de run altijd wordt opgeslagen. */
export const RUN_BUDGET_MS = 480_000;
/**
 * Tijdbudget voor de kandidatenlus (besluit 26-11-2026, plafond per run 10). De functie mag 800 s duren (maxDuration);
 * gemeten kost een run met 6 kandidaten ongeveer 2 minuten in totaal (docs/drempelanalyse.md), dus circa 15 tot 20 s
 * per kandidaat. Bij 10 kandidaten is dat ruim onder het budget; een trage dag (herkansing, artikelen, Unsplash) breekt
 * de lus na dit budget netjes af. Wat niet is verwerkt blijft open en komt in de volgende run terug. De optionele
 * stappen 6a, 6b en 6c houden zo minstens RUN_BUDGET_MS min dit budget over.
 */
export const KANDIDAAT_BUDGET_MS = 330_000;
/** Bij 6 uur zijn er tot 15 kandidaten, na een uitgevallen ronde tot 20; de functie mag 800 s duren, dus ook dan blijft er ruim 3 minuten over om af te ronden. */
export const KANDIDAAT_BUDGET_LANG_MS = 500_000;
export const RUN_BUDGET_LANG_MS = 600_000;
/** De functie mag 800 s duren; de stap overheidsbericht moet dan al ruim gestopt en de ronde bewaard zijn. */
export const OVERHEID_UITERLIJK_MS = 740_000;
/** Hoeveel keer 4 uur (waarop de grenzen in data/config.json zijn afgesteld) er sinds de vorige ronde voorbij is: 1 tot 3. Onbekend of nooit gedraaid: 1. */
export function gatFactor(vorigeStart: string | undefined, nu: number): number {
  const uren = (nu - Date.parse(vorigeStart || "")) / 3600_000;
  return Number.isFinite(uren) ? Math.max(1, Math.min(3, uren / 4)) : 1;
}

export async function draaiOogst(o: RunOpties): Promise<RunUitslag> {
  const nu = o.nu ?? Date.now();
  const startTijd = Date.now();
  const cfg = o.config ?? laadConfig();
  const stappen: StapResultaat[] = [];
  const aantallen: Record<string, number> = {};
  const berichten: Bericht[] = [];
  const fouten: string[] = [];
  const gestart = new Date(nu).toISOString();
  const noteer = (s: StapResultaat) => {
    stappen.push(s);
    if (!s.ok && s.fout) fouten.push(`${s.stap}: ${s.fout}`);
  };

  // Ruimte naar de tijd sinds de vorige ronde (30-12-2026: vier rondes per dag, dus gewoonlijk 6 uur en factor 1,5; na een uitgevallen ronde vanzelf meer).
  const vorigeRun = await o.opslag.laatsteRun().catch(() => null);
  const gat = gatFactor(vorigeRun?.gestartOp, nu);
  const maxKandidaten = Math.round(cfg.maxSynthesesPerRun * Math.min(2, gat));
  if (gat > 1) aantallen.langGat = Math.round(gat * 10) / 10;
  const tijdOver = () => Date.now() - startTijd < (gat > 1.25 ? RUN_BUDGET_LANG_MS : RUN_BUDGET_MS);

  // 0. Bronnenlijst (28-11-2026): uit de tabel nv_bronnen, anders (tabel ontbreekt, leeg of storing) uit data/bronnen.json.
  // Deze stap zet ook de radardomeinen, zodat een radardomein nooit als nieuwsbron kan worden geoogst.
  const lijst = await laadBronnenLijst(o.opslag);
  if (!lijst.uitTabel) aantallen.bronnenUitTerugval = 1;

  // 1. Oogst
  let items: Awaited<ReturnType<typeof oogstBronnen>>["items"] = [];
  let bronResultaten: OogstBronResultaat[] = [];
  try {
    const gekozen = o.bronnen ? { bronnen: o.bronnen, terugval: false } : kiesOogstBronnen(lijst);
    const bronnen = gekozen.bronnen;
    if (gekozen.terugval) {
      aantallen.bronnenUitTerugval = 1;
      noteer({ stap: "bronnen", ok: false, fout: GEEN_ACTIEVE_BRONNEN_MELDING });
    }
    const r = await oogstBronnen(bronnen, { nu, maxPerBron: Math.round(cfg.maxItemsPerBron * gat), fetchFn: o.fetchFn });
    items = r.items;
    bronResultaten = r.resultaten;
    const geweerd: Record<string, number> = {};
    for (const b of r.resultaten) for (const [k, v] of Object.entries(b.geweerd)) geweerd[k] = (geweerd[k] || 0) + v;
    aantallen.bronnen = bronnen.length;
    aantallen.bronnenOk = r.resultaten.filter((x) => x.ok).length;
    aantallen.itemsGelezen = r.resultaten.reduce((a, b) => a + b.gelezen, 0);
    aantallen.itemsNaZeef = items.length;
    const mislukt = r.resultaten.filter((x) => !x.ok);
    aantallen.bronnenMislukt = mislukt.length;
    noteer({ stap: "oogst", ok: true, aantal: items.length, detail: { geweerd, mislukteBronnen: mislukt.map((x) => `${x.bronId}: ${x.fout}`) } });
    // Leesresultaat per bron bewaren voor het scherm Bronnen (kleur, laatste leesmoment); een storing of ontbrekende tabel breekt niets.
    if (lijst.uitTabel && !gekozen.terugval) {
      const gelezenOp = new Date(nu).toISOString();
      await o.opslag.bronGelezen(r.resultaten.map((x) => ({ id: x.bronId, gelezenOp, items: x.ok && x.gelezen > 0, fout: x.ok ? null : x.fout ?? "Onbekende fout" }))).catch(() => {});
    }
    if (mislukt.length) noteer({ stap: "bronnen_mislukt", ok: false, aantal: mislukt.length, fout: mislukt.map((x) => `${x.bronId} (${x.fout})`).join(", ").slice(0, 400) });
  } catch (e) {
    noteer({ stap: "oogst", ok: false, fout: fout(e) });
  }

  // 2. Opslaan van ruwe items (ontdubbeld op url)
  try {
    const nieuw = await o.opslag.upsertItems(items);
    aantallen.itemsNieuw = nieuw;
    noteer({ stap: "bewaar_items", ok: true, aantal: nieuw });
  } catch (e) {
    noteer({ stap: "bewaar_items", ok: false, fout: fout(e) });
  }

  // 2b. Radar (28-11-2026): onderwerpsignalen uit de nieuws-sitemap van een Engelstalig medium. UITSLUITEND signaal, nooit bron:
  // alleen titels gaan naar het goedkope model, er wordt geen artikel opgehaald, niets komt in items, bronnen of publicaties.
  // Een signaal dat bij een Franse overheidsbron in onze eigen opslag past, geeft dat overheidsonderwerp voorrang in stap 5.
  // Faalt de radar (of ontbreekt de tabel nv_radar), dan gaat de motor gewoon door.
  const voorrang = new Set<string>();
  try {
    const r = await draaiRadar({ opslag: o.opslag, client: o.client, fetchFn: o.fetchFn, nu, radarBronnen: actieveRadarBronnen(lijst.rijen), bronnenUitTabel: lijst.uitTabel });
    for (const u of r.voorrangUrls) voorrang.add(u);
    aantallen.radarNieuw = r.nieuw;
    noteer({ stap: "radar", ok: r.ok, aantal: r.nieuw, fout: r.fout, detail: r.detail });
  } catch (e) {
    noteer({ stap: "radar", ok: false, fout: fout(e) });
  }

  // 2c. Overheidskort (28-11-2026): per nieuw item van een actieve overheidsbron een korte Nederlandse kaart (goedkoop model, eigen
  // tijdbudget van 60 s, hooguit 20 per run). Zonder de tabel nv_overheid_kort of zonder modelsleutel slaat de stap over.
  try {
    const actief = o.bronnen ?? kiesOogstBronnen(lijst).bronnen;
    const r = await draaiOverheidKort({ opslag: o.opslag, client: o.client, bronIds: actief.filter((b) => b.regime === "overheid").map((b) => b.id), nu });
    aantallen.overheidKorten = r.gemaakt;
    noteer({ stap: "overheidkort", ok: r.ok, aantal: r.gemaakt, fout: r.fout, detail: r.detail });
  } catch (e) {
    noteer({ stap: "overheidkort", ok: false, fout: fout(e) });
  }

  // 2d. Eenmalige herkoppeling (28-11-2026): open tips met status "handmatige broncheck vereist" krijgen één kans met de modelkoppeling
  // (overheidsitems, terugval persbronnen). Hooguit 20 per run; een behandelde tip krijgt beoordeeld_op = nu en komt niet terug.
  if (o.client) {
    try {
      const r = await herkoppelOpenTips({ opslag: o.opslag, client: o.client, nu });
      if (r.bekeken) noteer({ stap: "radar_herkoppel", ok: true, aantal: r.overheid + r.pers, detail: r });
    } catch (e) {
      noteer({ stap: "radar_herkoppel", ok: false, fout: fout(e) });
    }
  }

  // 2e. Open tips die al als bericht live staan, sluiten (zelfde bron of zelfde Nederlandse werktitel; geen model).
  try {
    const r = await sluitGepubliceerdeTips({ opslag: o.opslag, nu });
    if (r.bekeken) noteer({ stap: "radar_gepubliceerd", ok: true, aantal: r.gesloten, detail: r });
  } catch (e) {
    noteer({ stap: "radar_gepubliceerd", ok: false, fout: fout(e) });
  }

  // 3. Open pool binnen het venster
  const sinds = new Date(nu - cfg.venstersUren * 3600_000).toISOString();
  let pool = items;
  try {
    pool = await o.opslag.openItems(sinds);
    aantallen.poolOpen = pool.length;
  } catch (e) {
    noteer({ stap: "lees_pool", ok: false, fout: `${fout(e)} (terugval: alleen items van deze run)` });
  }
  // Kanttekeningen (NL/BE-items over de EU of de grens zonder Frankrijk-link) zijn geen eigen onderwerp: ze blijven buiten de clustering
  // en worden na stap 4 alleen aan een passend cluster gekoppeld.
  const gesplitst = splitsKanttekeningen(pool);
  const volleVoorraad = gesplitst.hoofd;
  pool = gesplitst.hoofd.slice(0, Math.round(cfg.maxClusterItems * gat));
  const kanttekeningen = gesplitst.kanttekeningen;
  aantallen.kanttekeningenOpen = kanttekeningen.length;

  // 4. Groeperen
  let clusters: Cluster[] = [];
  try {
    const r = await clusterItems(pool, o.client);
    clusters = r.clusters;
    aantallen.clusters = clusters.length;
    // NL/BE-kijk: alleen bij clusters met minstens 2 Franse of overheidsbronnen en een Europees of grensoverschrijdend onderwerp.
    try {
      const k = await koppelKanttekeningen(clusters, kanttekeningen, o.client);
      clusters = k.clusters;
      aantallen.kanttekeningGekoppeld = k.gekoppeld;
      if (kanttekeningen.length) noteer({ stap: "kanttekening", ok: true, aantal: k.gekoppeld, detail: { open: kanttekeningen.length, clustersInAanmerking: k.inAanmerking, modelAanroepen: k.aanroepen } });
    } catch (e) {
      noteer({ stap: "kanttekening", ok: false, fout: fout(e) });
    }
    noteer({ stap: "clusteren", ok: !r.fout, aantal: clusters.length, fout: r.fout, detail: { model: r.gebruiktModel } });
  } catch (e) {
    noteer({ stap: "clusteren", ok: false, fout: fout(e) });
  }

  // 5. Kandidaten: genoeg bronnen, geen dubbel van een recent bericht, ruimte per dag
  let kandidaten: Cluster[] = [];
  try {
    const bronKoppen = await o.opslag.recenteBronKoppenMetDatum(new Date(nu - 48 * 3600_000).toISOString()).catch(() => [] as { kop: string; datum: string }[]);
    const heeftGenoeg = (c: Cluster) => (clusterRegime(c) === "overheid" ? aantalBronnen(c) >= cfg.minBronnenOverheid : aantalBronnen(c) >= cfg.minBronnenPers);
    // Met een model gaan ook clusters met één bron te weinig de bronnencontrole in: die zoekt in de hele voorraad naar een passende extra bron.
    let genoegBronnen = clusters.filter((c) => heeftGenoeg(c) || (!!o.client && aantalBronnen(c) >= Math.max(2, cfg.minBronnenPers - 1)));
    aantallen.clustersVoorControle = genoegBronnen.length;
    const vandaag = await o.opslag.telGepubliceerdSinds(dagStart(nu)).catch(() => 0);
    const ruimte = Math.max(0, cfg.maxBerichtenPerDag - vandaag);
    // Kosten (30-12-2026): wat zeker geen bericht wordt gaat niet langs de dure controle. Is de dag vol, dan niets.
    if (!ruimte) genoegBronnen = [];
    // Lijkt ELK item op zichzelf al op een recent bericht en is er te weinig nieuws voor een vervolg, dan blijft het dubbel welke items de controle ook weghaalt.
    // Zit er één afwijkend item in, dan gaat het cluster gewoon langs de controle: een vreemd artikel mag een nieuw onderwerp niet laten verdwijnen.
    const zekerDubbel = genoegBronnen.filter((c) => {
      const lijkend = c.items.map((i) => lijkendeKoppen({ sleutel: "", items: [i] }, bronKoppen));
      return lijkend.every((l) => l.length) && aantalBronnen({ sleutel: "", items: nieuweItems(c, lijkend.flat()) }) < cfg.minBronnenPers - 1;
    });
    for (const c of zekerDubbel) await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), null, "dubbel").catch(() => {});
    genoegBronnen = genoegBronnen.filter((c) => !zekerDubbel.includes(c));
    aantallen.zekerDubbel = zekerDubbel.length;
    // Op volgorde van verwachte relevantie: de dure controle geldt voor hooguit twee keer zoveel clusters als er geschreven kan worden, de rest blijft open.
    genoegBronnen = kiesKandidaten(genoegBronnen, genoegBronnen.length, genoegBronnen.length, voorrang);
    // 30-12-2026: horen de bronnen echt bij elkaar? Vóór de dubbelcontrole, zodat een vreemd artikel ook niet als "dubbel" verdwijnt.
    if (o.client && genoegBronnen.length) {
      const b = await controleerBronnen(genoegBronnen, volleVoorraad, o.client, heeftGenoeg, (vorigeRun?.stappen.find((x) => (x as StapResultaat).stap === "bronnencontrole") as StapResultaat | undefined)?.detail as { afgekeurd?: string[][] } | undefined, 2 * Math.min(maxKandidaten, ruimte));
      genoegBronnen = b.clusters;
      aantallen.bronnenAfgevallen = b.afgevallen;
      noteer({ stap: "bronnencontrole", ok: !b.fout, aantal: b.clusters.length, fout: b.fout, detail: { gecontroleerd: b.gecontroleerd, afgevallen: b.afgevallen, toegevoegd: b.toegevoegd, terugval: b.terugval, kansloos: b.kansloos, eerderAfgekeurd: b.eerderAfgekeurd, voorafAf: b.voorafAf, bovenPlafond: b.bovenPlafond, afgekeurd: b.afgekeurd } });
    }
    aantallen.clustersGenoegBronnen = genoegBronnen.length;
    // Overheidsstroom: Nederlands binnenlands bestuur (R17) en Caribisch Nederland komen niet door, vóór de synthese.
    const genoeg: Cluster[] = [];
    let r17 = 0, caribisch = 0;
    for (const c of genoegBronnen) {
      const u = overheidPoort(c);
      if (u.door) { genoeg.push(c); continue; }
      if (u.reden === "caribisch") caribisch += 1; else r17 += 1;
      await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), null, u.reden as string).catch(() => {});
    }
    aantallen.overheidR17 = r17;
    aantallen.overheidCaribisch = caribisch;
    const nietDubbel: Cluster[] = [];
    let vervolgAanroepen = 0, vervolg = 0;
    for (const c of genoeg) {
      const lijkend = lijkendeKoppen(c, bronKoppen);
      if (!lijkend.length) { nietDubbel.push(c); continue; }
      // 01-12-2026: lijkt op een recent bericht, maar is het een nieuwe ontwikkeling (uitspraak, besluit, uitslag)? Dan een eigen bericht uit de nieuwe items.
      const nieuw = nieuweItems(c, lijkend);
      const vc: Cluster = { sleutel: clusterSleutel(nieuw), items: nieuw };
      if (o.client && nieuw.length && aantalBronnen(vc) >= cfg.minBronnenPers && vervolgAanroepen < Math.round(MAX_VERVOLG_PER_RUN * gat)) {
        vervolgAanroepen += 1;
        if (await isVervolg(o.client, lijkend.map((k) => k.kop), nieuw.map((i) => i.titel))) {
          vervolg += 1;
          nietDubbel.push(vc);
          continue;
        }
      }
      await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), null, "dubbel").catch(() => {});
    }
    aantallen.vervolg = vervolg;
    aantallen.vervolgAanroepen = vervolgAanroepen;
    // Volgorde op verwachte relevantie (niet meer alleen op aantal bronnen), binnen de ruimte van vandaag.
    kandidaten = kiesKandidaten(nietDubbel, maxKandidaten, ruimte, voorrang);
    aantallen.radarVoorrang = kandidaten.filter((c) => c.items.some((i) => voorrang.has(i.url))).length;
    aantallen.kandidaten = kandidaten.length;
    noteer({ stap: "selecteer", ok: true, aantal: kandidaten.length, detail: { vandaagGepubliceerd: vandaag, ruimte } });
  } catch (e) {
    noteer({ stap: "selecteer", ok: false, fout: fout(e) });
  }

  // 6. Synthese, poort, score, PEIL, beeld, opslag
  const beeldGen = o.generator === undefined ? actieveGenerator() : o.generator;
  beeldGen?.startRun?.(); // Unsplash-aanvraagbudget per run
  // Nooit dezelfde foto bij twee berichten: de foto's van de laatste 60 berichten worden vermeden, ook binnen deze run.
  const vermijd = new Set<string>();
  // Recente beeld-urls, nieuwste eerst: voor "langst niet gebruikt" bij de eigen illustraties (hergebruik is toegestaan).
  const recent: string[] = [];
  try {
    const urls = await o.opslag.recenteBeeldUrls(100);
    recent.push(...urls);
    for (const u of urls.slice(0, 60)) vermijd.add(fotoSleutel(u));
  } catch (e) {
    noteer({ stap: "beeld_vermijden", ok: false, fout: fout(e) });
  }
  if (!o.client) {
    noteer({ stap: "synthese", ok: true, aantal: 0, detail: { overgeslagen: "geen ANTHROPIC_API_KEY (synthese ongetest in deze run)" } });
  } else if (kandidaten.length) {
    let peil: PeilParameter[] = o.peil ?? [];
    if (!o.peil) {
      try {
        peil = await laadPeil(cfg.peilCacheMinuten, o.fetchFn);
        aantallen.peilParameters = peil.length;
      } catch (e) {
        noteer({ stap: "peil_laden", ok: false, fout: fout(e) });
      }
    }
    const generator = o.generator === undefined ? actieveGenerator() : o.generator;
    let gepubliceerd = 0, geblokkeerd = 0, concept = 0, mislukt = 0, signalenAantal = 0, artikelen = 0, peilAanroepen = 0;
    const kandidaatBudget = o.kandidaatBudgetMs ?? (gat > 1.25 ? KANDIDAAT_BUDGET_LANG_MS : KANDIDAAT_BUDGET_MS);
    let overgeslagenTijd = 0;
    for (const c of kandidaten) {
      if (Date.now() - startTijd >= kandidaatBudget) { overgeslagenTijd += 1; continue; }
      try {
        artikelen += await verrijkMetArtikelen(c, o.fetchFn ?? fetch).catch(() => 0);
        let s: Synthese | null = await synthetiseer(c, o.client);
        let uitslag: PoortUitslag;
        if (!s) {
          await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), null, "te_weinig_inhoud");
          continue;
        }
        // 30-12-2026 (kosten): alleen wat geplaatst wordt gaat langs de feitencontrole; een concept pas als iemand op Plaatsen tikt.
        const haaltDrempel = (x: Synthese) => berekenScore(c, x.relevantie, nu) >= cfg.publiceerDrempel && x.relevantie >= cfg.minRelevantie;
        ({ s, uitslag } = await poortMetHerkansing(s, c, o.client, cfg, haaltDrempel));
        const regime = clusterRegime(c);
        const score = berekenScore(c, s.relevantie, nu);
        const bronnen = [...new Map(c.items.map((i) => [i.url, i])).values()]
          .sort((a, b) => a.gepubliceerdOp.localeCompare(b.gepubliceerdOp))
          .filter((i) => !isVerbodenBron(i.url)) // harde regel: een verboden brondomein staat nooit in het bronnenblok
          .map((i) => ({ naam: i.bronNaam, origineleKop: i.titel, datum: i.gepubliceerdOp, url: i.url }));
        const status: Bericht["status"] = !uitslag.ok ? "geblokkeerd" : uitslag.keur && haaltDrempel(s) ? "gepubliceerd" : "concept";
        let koppeling = { raakt: [], mogelijkGewijzigd: [] } as Bericht["peil"];
        let peilSignalen: PeilSignaalNieuw[] = [];
        let peilLog: PeilOordeelLog[] = [];
        let peilVoorsel: { voorselectie: string; voorselectieFout?: string; kandidaten?: string[] } = { voorselectie: "-" };
        if (status === "gepubliceerd" && peil.length) {
          const p = await peilKoppeling({ kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst }, c.items.map((i) => `${i.titel} ${i.samenvatting}`).join("\n"), peil, o.client, cfg.peilKandidatenPerBericht, {
            publicatie: new Date(nu).toISOString(), bronUrl: bronnen[0]?.url ?? null, ontbreekt: s.portemonnee === true,
          });
          koppeling = p.koppeling;
          peilSignalen = p.signalen;
          peilAanroepen += p.aanroepen;
          peilLog = p.oordelen;
          peilVoorsel = { voorselectie: p.voorselectie, kandidaten: p.kandidaten.map((k) => k.id), ...(p.voorselectieFout ? { voorselectieFout: p.voorselectieFout } : {}) };
          if (p.fout) noteer({ stap: "peil_oordeel", ok: false, fout: p.fout });
        }
        const beeld = status === "gepubliceerd" ? await beeldResultaat({ kop: s.kop, samenvatting: s.samenvatting, categorie: s.categorie, zoektermen: s.beeldZoektermen, zoekterm: s.beeldZoekterm, client: o.client, vermijd, recent }, generator) : null;
        const beeldUrl = beeld?.url ?? null;
        const beeldCredit = beeld?.credit ?? null;
        const bericht: Bericht = {
          soort: regime, kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst, categorie: s.categorie, score, regime, status,
          blokkadeRedenen: uitslag.redenen, portemonnee: s.portemonnee === true, digitaal: s.digitaal === true, signaal: leesSignaal(s.signaal), signaalBeoordeeld: true, beeldUrl, beeldCredit, peil: koppeling, bronnen, gepubliceerdOp: new Date(nu).toISOString(),
          sleutel: hashId(c.items.map((i) => i.url).sort().join("|")),
        };
        const id = await o.opslag.slaBerichtOp(bericht, uitslag.keur);
        bericht.id = id;
        berichten.push(bericht);
        await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), id, status);
        if (peilLog.length || peilVoorsel.voorselectie !== "-") noteer({ stap: "peil_oordeel", ok: true, detail: { bericht: id.slice(0, 8), kop: bericht.kop.slice(0, 70), ...peilVoorsel, kandidaten: peilVoorsel.kandidaten ?? peilLog.filter((l) => l.p !== "ontbreekt").map((l) => l.p), oordelen: peilLog } });
        const signalen: PeilSignaalIn[] = peilSignalen.map((x) => ({ ...x, berichtId: id }));
        if (signalen.length) signalenAantal += await o.opslag.slaPeilSignalenOp(signalen).catch((e) => (noteer({ stap: "peil_signaal", ok: false, fout: fout(e) }), 0));
        if (status === "gepubliceerd") gepubliceerd += 1;
        else if (status === "geblokkeerd") geblokkeerd += 1;
        else concept += 1;
      } catch (e) {
        mislukt += 1;
        noteer({ stap: "synthese_cluster", ok: false, fout: fout(e) });
      }
    }
    Object.assign(aantallen, { gepubliceerd, geblokkeerd, concept, syntheseMislukt: mislukt, peilSignalen: signalenAantal, peilModelAanroepen: peilAanroepen, artikelenGelezen: artikelen, kandidatenTijdOvergeslagen: overgeslagenTijd });
    noteer({ stap: "synthese", ok: true, aantal: berichten.length, detail: { gepubliceerd, geblokkeerd, concept, mislukt, ...(overgeslagenTijd ? { tijdbudgetBereikt: overgeslagenTijd } : {}) } });
  } else {
    noteer({ stap: "synthese", ok: true, aantal: 0, detail: { reden: "geen kandidaten" } });
  }

  // 6a. Herschrijven: zie herschrijfBerichten.
  if (o.client) {
    const h = await herschrijfBerichten({ opslag: o.opslag, client: o.client, cfg, nu, tijdOver, max: MAX_GEMARKEERD_HERSCHRIJVEN_PER_RUN, fetchFn: o.fetchFn, recent });
    Object.assign(aantallen, h.aantallen);
    h.stappen.forEach(noteer);
  }

  // 6b. Beeld aanvullen: gepubliceerde berichten zonder beeld krijgen er alsnog een (hooguit 10 per run;
  // de generator bewaakt zelf het aanvraagbudget en stopt netjes bij een uitgeputte limiet).
  {
    const generator = o.generator === undefined ? actieveGenerator() : o.generator;
    {
      try {
        let aangevuld = 0;
        for (const b of await o.opslag.zonderBeeld(10)) {
          if (!tijdOver()) break;
          let zoektermen: string[] | undefined;
          if (o.client && generator) {
            const antw = await o.client
              .tekst({ label: "beeld", model: modelGoedkoop(), maxTokens: 100, system: ZOEKTERMEN_SYSTEEM, user: `${b.kop}\n${b.samenvatting}` })
              .catch(() => "");
            zoektermen = schoneZoektermen(haalJson<unknown>(antw) ?? []);
          }
          const r = await beeldResultaat({ kop: b.kop, samenvatting: b.samenvatting, categorie: b.categorie, zoektermen, client: o.client, vermijd, recent }, generator);
          if (r) (await o.opslag.zetBeeld(b.id, r.url, r.credit ?? null), (aangevuld += 1));
        }
        aantallen.beeldAangevuld = aangevuld;
        // Herkiezen (besluit 28-11-2026): Unsplash-foto's en illustraties zonder modelkeuze, laatste 30 dagen, nieuwste eerst.
        let herkozen = 0;
        for (const b of await o.opslag.teHerkiezenBeeld(new Date(nu - BEELD_HERKIES_DAGEN * 864e5).toISOString(), MAX_BEELD_HERKIEZEN_PER_RUN)) {
          if (!tijdOver()) break;
          try {
            const r = await illustratieResultaatMetModel({ kop: b.kop, samenvatting: b.samenvatting, categorie: b.categorie }, o.client, recent);
            // Zonder modelkeuze blijft een bestaande illustratie staan; de volgende ronde probeert het opnieuw.
            if (!r || (r.credit.keuze === "trefwoord" && b.beeldUrl && b.beeldCredit?.bron === "Illustratie")) continue;
            await o.opslag.zetBeeld(b.id, r.url, r.credit);
            recent.unshift(r.url);
            herkozen += 1;
          } catch (e) {
            noteer({ stap: "beeld_herkiezen", ok: false, fout: fout(e) });
          }
        }
        aantallen.beeldHerkozen = herkozen;
        // Dezelfde illustratie vlak naast elkaar (VLAK_NAAST) bij de 13 nieuwste berichten: het oudere bericht krijgt een ander beeld, maar alleen als
        // het model er nog een vindt dat ook past. Anders blijft de herhaling staan (30-12-2026). Handmatige keuzes blijven staan.
        let dubbelHersteld = 0;
        try {
          const eerste = await o.opslag.berichten({ limiet: HARDE_UITSLUITING });
          for (const b of dubbeleBeelden(eerste).slice(0, MAX_DUBBEL_HERSTELLEN_PER_RUN)) {
            if (!tijdOver()) break;
            const plek = eerste.findIndex((x) => x.id === b.id);
            const vlak = eerste.filter((x, n) => x.id !== b.id && x.beeldUrl && Math.abs(n - plek) <= VLAK_NAAST).map((x) => x.beeldUrl as string);
            const r = await illustratieResultaatMetModel({ kop: b.kop, samenvatting: b.samenvatting, categorie: b.categorie }, o.client, recent, undefined, vlak);
            if (!r || r.credit.keuze !== "model" || vlak.some((u) => pad(u) === pad(r.url)) || pad(r.url) === pad(b.beeldUrl || "")) continue;
            await o.opslag.zetBeeld(b.id, r.url, r.credit);
            recent.unshift(r.url);
            dubbelHersteld += 1;
          }
        } catch (e) {
          noteer({ stap: "beeld_dubbel", ok: false, fout: fout(e) });
        }
        aantallen.beeldDubbelHersteld = dubbelHersteld;
        noteer({ stap: "beeld_aanvullen", ok: true, aantal: aangevuld, detail: { herkozen, dubbelHersteld } });
      } catch (e) {
        noteer({ stap: "beeld_aanvullen", ok: false, fout: fout(e) });
      }
    }
  }

  // 6c. Leesbare zinnen voor de aangekondigde PEIL-wijzigingen. Plafond: 60 gelukte zinnen per run (een zin of GEEN);
  // een modelfout of afkeuring telt daar niet voor mee (anders blokkeren steeds dezelfde mislukkingen het werk), maar er is
  // wel een harde bovengrens van 120 modelaanroepen per run. Redenen van afkeuring komen in de stapdetails (zonder sleutelwaarden).
  if (o.client) {
    try {
      const parameters = o.peil ?? (await laadPeil(cfg.peilCacheMinuten, o.fetchFn));
      const bestaand = await o.opslag.lezerszinnen();
      // Een omschrijving die in de vorige ronde werd afgekeurd wordt niet elke ronde opnieuw geprobeerd, alleen in de eerste ronde van de dag (UTC).
      const vorige = new Date(nu).getUTCHours() < 4 ? undefined : vorigeRun?.stappen.find((x) => (x as StapResultaat).stap === "peil_lezerszinnen") as StapResultaat | undefined;
      const eerder = new Set((vorige?.detail as { afgekeurdHashes?: string[] } | undefined)?.afgekeurdHashes ?? []);
      const afgekeurdHashes: string[] = [];
      let gemaakt = 0, geen = 0, afgekeurd = 0, pogingen = 0;
      const redenen: string[] = [];
      for (const p of parameters) {
        if (!tijdOver()) break;
        const om = p.aangekondigd?.omschrijving;
        if (!om) continue;
        const h = hashOmschrijving(om);
        if (bestaand.get(p.id)?.hash === h) continue;
        if (eerder.has(`${p.id}:${h}`)) { afgekeurdHashes.push(`${p.id}:${h}`); continue; }
        if (gemaakt + geen >= MAX_LEZERSZINNEN_PER_RUN || pogingen >= MAX_LEZERSZIN_POGINGEN) break;
        pogingen += 1;
        const u = await maakLezerszin(p.naam, om, o.client, p.aangekondigd?.datum ?? null);
        if (u.zin === null) {
          afgekeurd += 1;
          afgekeurdHashes.push(`${p.id}:${h}`);
          if (redenen.length < 30) redenen.push(`${p.id}: ${u.reden}`);
          continue;
        }
        await o.opslag.zetLezerszin(p.id, h, u.zin, u.titel);
        if (u.zin === GEEN_ZIN) geen += 1;
        else gemaakt += 1;
      }
      aantallen.lezerszinnen = gemaakt;
      noteer({ stap: "peil_lezerszinnen", ok: true, aantal: gemaakt, detail: { geenGevolg: geen, afgekeurd, pogingen, redenen, afgekeurdHashes } });
    } catch (e) {
      noteer({ stap: "peil_lezerszinnen", ok: false, fout: fout(e) });
    }
  }

  // 6d. Eenmalig: oude PEIL-koppelingen (zonder zekerheid, van vóór "PEIL streng", 26-11-2026) van de laatste 14 dagen
  // opnieuw toetsen met twee controles; hooguit 10 berichten per run. Faalt een controle door een modelfout, dan blijft het
  // bericht staan voor de volgende run (lezers zien oude koppelingen sowieso niet meer). Oude signalen worden gesloten.
  if (o.client) {
    try {
      const parameters = o.peil ?? (await laadPeil(cfg.peilCacheMinuten, o.fetchFn));
      const lijst = await o.opslag.teToetsenPeil(new Date(nu - 14 * 86400_000).toISOString(), 10, EENMALIGE_PEIL_HERTOETS);
      let getoetst = 0, behouden = 0, gewist = 0, uitgesteld = 0, signalen = 0;
      const perBericht: Record<string, unknown>[] = [];
      for (const b of lijst) {
        if (!tijdOver()) break;
        // Zoals de gewone oogst: bronkop en bronsamenvatting (de samenvatting komt uit de opgeslagen bronitems, voor zover die er nog zijn).
        const samenv = await o.opslag.bronSamenvattingen(b.bronnen.map((x) => x.url)).catch(() => new Map<string, string>());
        const t = await peilKoppeling({ kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst }, b.bronnen.map((x) => `${x.origineleKop} ${samenv.get(x.url) || ""}`.trim()).join("\n"), parameters, o.client, cfg.peilKandidatenPerBericht, {
          publicatie: b.gepubliceerdOp, bronUrl: b.bronnen[0]?.url ?? null, ontbreekt: false,
        });
        perBericht.push({ bericht: b.id.slice(0, 8), voorselectie: t.voorselectie, ...(t.voorselectieFout ? { voorselectieFout: t.voorselectieFout } : {}), kandidaten: t.kandidaten.map((k) => k.id), oordelen: t.oordelen, ...(t.fout ? { uitgesteld: true } : {}) });
        if (t.fout) { uitgesteld += 1; noteer({ stap: "peil_hertoets_fout", ok: false, fout: t.fout }); continue; }
        await o.opslag.zetPeilKoppeling(b.id, t.koppeling);
        await o.opslag.sluitOudePeilSignalen(b.id);
        if (t.signalen.length) signalen += await o.opslag.slaPeilSignalenOp(t.signalen.map((x) => ({ ...x, berichtId: b.id })));
        getoetst += 1;
        if (t.koppeling.raakt.length) behouden += 1;
        else gewist += 1;
      }
      Object.assign(aantallen, { peilHertoetst: getoetst, peilSignalenHertoets: signalen, peilSignalen: Number(aantallen.peilSignalen || 0) + signalen });
      noteer({ stap: "peil_hertoets", ok: true, aantal: getoetst, detail: { teToetsen: lijst.length, behouden, gewist, uitgesteld, signalen, berichten: perBericht } });
    } catch (e) {
      noteer({ stap: "peil_hertoets", ok: false, fout: fout(e) });
    }
  }

  // 6e. Eenmalige nalooprun signaal (27-11-2026): gepubliceerde berichten van de laatste 14 dagen zonder signaal-oordeel
  // (kolom signaal_beoordeeld) laat het goedkope model beoordelen op kop, samenvatting en tekst; hooguit 15 per run.
  // Bij een modelfout wordt niets gezet en komt het bericht de volgende run opnieuw aan de beurt. Zonder de signaalkolommen
  // (migratie nog niet toegepast) levert de opslag een lege lijst en gebeurt er niets.
  if (o.client) {
    try {
      const lijst = await o.opslag.teBeoordelenSignaal(new Date(nu - SIGNAAL_NALOOP_DAGEN * 86400_000).toISOString(), MAX_SIGNAAL_NALOOP_PER_RUN);
      let beoordeeld = 0, metSignaal = 0, uitgesteld = 0;
      for (const b of lijst) {
        if (!tijdOver()) break;
        const r = await beoordeelSignaal(b, o.client);
        if (!r) { uitgesteld += 1; continue; }
        await o.opslag.zetSignaal(b.id, r.signaal);
        beoordeeld += 1;
        if (r.signaal) metSignaal += 1;
      }
      Object.assign(aantallen, { signaalBeoordeeld: beoordeeld, signaalGezet: metSignaal });
      if (lijst.length) noteer({ stap: "signaal_naloop", ok: true, aantal: beoordeeld, detail: { teBeoordelen: lijst.length, metSignaal, uitgesteld } });
    } catch (e) {
      noteer({ stap: "signaal_naloop", ok: false, fout: fout(e) });
    }
  }

  // 6f. Taalherstel van koppen (30-11-2026): gepubliceerde berichten waarvan kop of samenvatting een bijvoeglijk naamwoord
  // van herkomst zonder -e voor een de-woord heeft ("Frans economie") worden hersteld (`herstelKop`, geen model). Idempotent:
  // na het herstel is er niets meer te doen. Een fout laat de rest van de run ongemoeid.
  try {
    const lijst = await o.opslag.berichten({ limiet: 300 });
    let hersteld = 0;
    for (const b of lijst) {
      if (!tijdOver()) break;
      const kop = herstelKop(b.kop), sam = herstelKop(b.samenvatting);
      if (kop === b.kop && sam === b.samenvatting) continue;
      await o.opslag.zetKopSamenvatting(b.id, kop, sam);
      hersteld += 1;
    }
    aantallen.koppenHersteld = hersteld;
    if (hersteld) noteer({ stap: "kopherstel", ok: true, aantal: hersteld });
  } catch (e) {
    noteer({ stap: "kopherstel", ok: false, fout: fout(e) });
  }

  // 7. Opruimen: ruwe items ouder dan 30 dagen
  try {
    const n = await o.opslag.opruimen(new Date(nu - cfg.ruweItemsBewaarDagen * 86400_000).toISOString());
    aantallen.opgeruimd = n;
    noteer({ stap: "opruimen", ok: true, aantal: n });
    // Radarsignalen ouder dan 30 dagen (ontbreekt de tabel, dan 0).
    aantallen.radarOpgeruimd = await o.opslag.radarOpruimen(new Date(nu - RADAR_BEWAAR_DAGEN * 86400_000).toISOString()).catch(() => 0);
    // Overheidskorten ouder dan 60 dagen (ontbreekt de tabel, dan 0).
    aantallen.overheidKortOpgeruimd = await o.opslag.overheidKortOpruimen(new Date(nu - OVERHEIDKORT_BEWAAR_DAGEN * 86400_000).toISOString()).catch(() => 0);
  } catch (e) {
    noteer({ stap: "opruimen", ok: false, fout: fout(e) });
  }

  // 8. Overheidsbericht (30-12-2026): eigen rij voor Service-Public, na al het gewone werk en met een eigen tijdbudget. In stand "proef" komt het resultaat
  // alleen in de stapdetails: niets in nv_berichten, geen item gemarkeerd. In stand "voorstel" wordt het een concept dat alleen de beheerder ziet. Een fout of tijdafkap breekt de ronde nooit; wat al gedaan is blijft in de details.
  const overheidStand = cfg.overheidsbericht ?? "uit";
  if (overheidStand !== "uit") {
    const regels: OverheidRegel[] = [];
    const budget = Math.min(OVERHEID_BUDGET_MS, OVERHEID_UITERLIJK_MS - (Date.now() - startTijd));
    const tot = Date.now() + budget;
    let gestopt = false, klok: ReturnType<typeof setTimeout> | undefined;
    try {
      if (budget < 60_000) noteer({ stap: OVERHEID_STAP, ok: true, aantal: 0, detail: { stand: overheidStand, overgeslagen: "geen tijd meer in deze ronde", regels } });
      else noteer(await Promise.race([
        draaiOverheidsbericht({
          opslag: o.opslag, client: o.client, cfg, nu, vers: items, fetchFn: o.fetchFn, regels,
          // Na 80% van het budget begint er geen nieuwe modelaanroep meer; de harde afkap hieronder is het vangnet.
          verlopen: () => gestopt || Date.now() > tot - budget * 0.2,
          controleer: (s, c, client) => poortMetHerkansing(s, c, client, cfg),
          plaats: async (s, c, voorstel, keur) => {
            if (voorstel === null && (await o.opslag.telGepubliceerdSinds(dagStart(nu))) >= cfg.maxBerichtenPerDag) throw new Error("dag vol");
            const beeld = await beeldResultaat({ kop: s.kop, samenvatting: s.samenvatting, categorie: s.categorie, zoektermen: s.beeldZoektermen, zoekterm: s.beeldZoekterm, client: o.client, vermijd, recent }, beeldGen).catch(() => null);
            const b: Bericht = {
              soort: "overheid", regime: "overheid", kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst, categorie: s.categorie, score: berekenScore(c, s.relevantie, nu), status: voorstel === null ? "gepubliceerd" : "concept",
              blokkadeRedenen: voorstel === null ? [] : [voorstel], portemonnee: s.portemonnee === true, digitaal: s.digitaal === true, signaal: leesSignaal(s.signaal), signaalBeoordeeld: true, beeldUrl: beeld?.url ?? null, beeldCredit: beeld?.credit ?? null,
              peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: c.items.map((i) => ({ naam: i.bronNaam, origineleKop: i.titel, datum: i.gepubliceerdOp, url: i.url })), gepubliceerdOp: new Date(nu).toISOString(),
              sleutel: hashId(c.items.map((i) => i.url).sort().join("|")),
            };
            if (gestopt) throw new Error("tijdbudget op");
            const id = await o.opslag.slaBerichtOp(b, keur);
            berichten.push({ ...b, id });
            // Ook een voorstel is verwerkt: anders maakt de gewone rij er een tweede bericht van met dezelfde sleutel.
            await o.opslag.markeerVerwerkt(c.items.map((i) => i.url), id, b.status).catch(() => {});
            return id;
          },
        }, overheidStand),
        new Promise<StapResultaat>((klaar) => { klok = setTimeout(() => klaar({ stap: OVERHEID_STAP, ok: true, detail: { stand: overheidStand, tijdafkap: true, regels: structuredClone(regels) } }), budget); }),
      ]));
    } catch (e) {
      noteer({ stap: OVERHEID_STAP, ok: false, fout: fout(e), detail: { stand: overheidStand, regels } });
    } finally {
      gestopt = true;
      clearTimeout(klok);
    }
  }

  // Verbruik van deze ronde, zodat de kosten gemeten zijn en niet geschat.
  if (o.client?.verbruik) {
    const k = kosten(o.client.verbruik);
    noteer({ stap: "verbruik", ok: true, detail: { dollar: k.dollar, modellen: structuredClone(o.client.verbruik), stappen: structuredClone(o.client.verbruikPerLabel ?? {}), ...(k.onbekend.length ? { prijsOnbekend: k.onbekend } : {}) } });
  }

  const run: RunRecord = { gestartOp: gestart, klaarOp: new Date().toISOString(), droog: o.droog ?? o.opslag.naam !== "supabase", stappen, aantallen, fouten };
  try {
    await o.opslag.slaRunOp({ ...run, stappen: stappen.map((s) => ({ ...s })) });
  } catch (e) {
    fouten.push(`bewaar_run: ${fout(e)}`);
  }
  void bronResultaten;
  return { stappen, aantallen, berichten, fouten };
}

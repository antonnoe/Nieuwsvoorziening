// Bronnencontrole (30-12-2026, akkoord opdrachtgever: "belangrijk dat dit robuust is"). Aanleiding: bij het bericht over afgekondigde wetten stond als
// tweede bron een artikel over een belastingaanslag. Het groeperen (cluster.ts) laat het goedkope model in een lijst van 120 koppen nummers noemen en
// dat verwisselt nummers; daardoor telde een vreemd artikel als "tweede onafhankelijke bron". Daarom gaat elk cluster vóór de keuze en de synthese
// langs een tweede controle op een korte lijst met kop én omschrijving. Wat er niet bij hoort valt af en blijft open voor een volgende run.
import { haalJson, type ModelClient } from "./ai";
import { clusterHeuristisch, clusterSleutel } from "./cluster";
import { modelGoedkoop, modelSynthese } from "./config";
import { isKanttekeningItem } from "./kanttekening";
import { hashId, overlap } from "./tekst";
import type { BronItem, Cluster } from "./types";

/** Hooguit zoveel items uit de open voorraad worden per cluster als mogelijke extra bron voorgelegd. */
export const MAX_EXTRA_PER_CLUSTER = 8;
/** Hooguit zoveel items per controle: een langere lijst wordt weer onbetrouwbaar. */
export const MAX_ITEMS_PER_CONTROLE = 30;
const TEGELIJK = 5;

export const SYSTEEM_BRONNENCONTROLE = `Je controleert of nieuwsartikelen echt over hetzelfde gaan, zodat ze samen de bronnen van één nieuwsbericht mogen zijn. Je krijgt een korte genummerde lijst met kop en omschrijving.
Zet artikelen alleen samen in een groep als ze over dezelfde gebeurtenis, hetzelfde besluit, dezelfde maatregel of dezelfde publicatie gaan. Een artikel dat over één onderdeel van zo'n gebeurtenis of besluit gaat hoort er ook bij. Hetzelfde thema is niet genoeg: twee verschillende terugroepacties, twee verschillende ongelukken, twee verschillende gemeenten of twee verschillende bedrijven horen niet bij elkaar. Een artikel dat nergens bij hoort laat je weg. Bij twijfel hoort het er niet bij.
Antwoord uitsluitend met JSON: {"groepen":[{"onderwerp":"korte omschrijving","nummers":[1,3]}]}. Neem alleen groepen van minstens twee artikelen op en zet elk nummer hooguit in één groep. Is er geen groep, antwoord dan {"groepen":[]}.`;

/** Leest het antwoord; null als het onbruikbaar is (onbekend of dubbel nummer telt als onbruikbaar, want dan is de rest ook niet te vertrouwen). */
export function leesGroepen(ruw: string, aantal: number): number[][] | null {
  const j = haalJson<{ groepen?: unknown }>(ruw);
  if (!j || !Array.isArray(j.groepen)) return null;
  const gezien = new Set<number>();
  const uit: number[][] = [];
  for (const g of j.groepen) {
    const nrs = g && typeof g === "object" ? (g as { nummers?: unknown }).nummers : null;
    if (!Array.isArray(nrs)) return null;
    for (const n of nrs) {
      if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > aantal || gezien.has(n)) return null;
      gezien.add(n);
    }
    if (nrs.length >= 2) uit.push((nrs as number[]).map((n) => n - 1));
  }
  return uit;
}

/** Terugval zonder bruikbaar antwoord: alleen items waarvan de koppen genoeg kernwoorden delen blijven bij elkaar. */
function groepenOpWoorden(items: BronItem[]): number[][] {
  const u = clusterHeuristisch(items);
  const m = new Map<number, number[]>();
  items.forEach((_, i) => { const r = u.zoek(i); m.set(r, [...(m.get(r) || []), i]); });
  const groepen = [...m.values()].filter((g) => g.length >= 2);
  // Een kanttekening (NL/BE-item) is al apart door het model aan dit onderwerp gekoppeld en is anderstalig: die gaat mee met de grootste groep.
  const grootste = [...groepen].sort((a, b) => b.length - a.length)[0];
  if (grootste) items.forEach((x, i) => { if (isKanttekeningItem(x) && !groepen.some((g) => g.includes(i))) grootste.push(i); });
  return groepen;
}

const alles = (i: BronItem) => `${i.titel} ${i.samenvatting || ""}`;

/** Losse items uit de open voorraad die op woorden bij dit cluster lijken; het model beslist daarna of ze erbij horen. */
export function extraKandidaten(c: Cluster, los: BronItem[]): BronItem[] {
  const urls = new Set(c.items.map((i) => i.url));
  return los
    .filter((x) => !urls.has(x.url))
    .map((x) => ({ x, g: Math.max(...c.items.map((i) => overlap(alles(i), alles(x)).gedeeld)) }))
    .filter((r) => r.g >= 3)
    .sort((a, b) => b.g - a.g || b.x.gepubliceerdOp.localeCompare(a.x.gepubliceerdOp))
    .slice(0, MAX_EXTRA_PER_CLUSTER)
    .map((r) => r.x);
}

export interface BronnenControle { clusters: Cluster[]; gecontroleerd: number; afgevallen: number; toegevoegd: number; terugval: number; kansloos: number; eerderAfgekeurd: number; voorafAf: number; bovenPlafond: number; /** Lijsten (hash per url) waaruit geen bericht kwam; de volgende ronde hoeft die niet opnieuw te betalen. */ afgekeurd: string[][]; fout?: string }

/**
 * Controleert elk cluster met meer dan één item. Eén cluster kan in meer groepen uiteenvallen; elke groep met genoeg bronnen wordt een eigen cluster.
 * Kosten (30-12-2026): eerst wat zonder geld kan (te weinig verschillende bronnen, of alle artikelen zaten al in een lijst die de vorige ronde niets
 * opleverde), dan het goedkope model. Ziet dat niet eens twee bronnen die bij elkaar horen, dan stopt het daar; al het andere beoordeelt het schrijfmodel.
 * Een cluster van één item (overheidsbron) gaat ongewijzigd door. `voorraad` is alles wat open staat; items die al in een ander cluster met genoeg
 * bronnen zitten worden niet als extra voorgelegd.
 */
export async function controleerBronnen(clusters: Cluster[], voorraad: BronItem[], client: ModelClient, genoeg: (c: Cluster) => boolean, vorige?: { afgekeurd?: string[][] }, maxDuur = Infinity): Promise<BronnenControle> {
  const bezet = new Set(clusters.flatMap((c) => c.items.map((i) => i.url)));
  const los = voorraad.filter((i) => !bezet.has(i.url));
  const r: BronnenControle = { clusters: [], gecontroleerd: 0, afgevallen: 0, toegevoegd: 0, terugval: 0, kansloos: 0, eerderAfgekeurd: 0, voorafAf: 0, bovenPlafond: 0, afgekeurd: [] };
  const eerder = (vorige?.afgekeurd ?? []).filter(Array.isArray).map((l) => new Set(l));
  let duur = 0;
  const gebruikt = new Set<string>();
  const uitkomst: { c: Cluster; items: BronItem[]; groepen: number[][] }[] = [];
  for (let s = 0; s < clusters.length; s += TEGELIJK) {
    uitkomst.push(...await Promise.all(clusters.slice(s, s + TEGELIJK).map(async (c) => {
      if (c.items.length < 2) return { c, items: c.items, groepen: [[0]] };
      const eigen = c.items.slice(0, MAX_ITEMS_PER_CONTROLE);
      const items = [...eigen, ...extraKandidaten({ ...c, items: eigen }, los)];
      // Zelfs met alle extra kandidaten samen te weinig verschillende bronnen: elke groep daaruit ook, dus geen aanroep (een overheidsbron kan alleen staan).
      if (!items.some((i) => i.regime === "overheid") && !genoeg({ sleutel: "", items })) { r.kansloos += 1; return { c, items, groepen: [] }; }
      const hashes = items.map((i) => hashId(i.url));
      if (eerder.some((l) => hashes.every((h) => l.has(h)))) { r.eerderAfgekeurd += 1; r.afgekeurd.push(hashes); return { c, items, groepen: [] }; }
      const lijst = items.map((i, n) => `${n + 1}. ${i.titel.slice(0, 200)}\n   ${(i.samenvatting || "(geen omschrijving)").slice(0, 250)}`).join("\n");
      let groepen: number[][] | null = null;
      try {
        const vooraf = items.some((i) => i.regime === "overheid") ? null : leesGroepen(await client.tekst({ label: "bronnencontrole_vooraf", model: modelGoedkoop(), system: SYSTEEM_BRONNENCONTROLE, user: lijst, maxTokens: 800 }).catch(() => ""), items.length);
        if (vooraf && !vooraf.some((g) => new Set(g.map((n) => items[n].bronId)).size >= 2)) { r.voorafAf += 1; groepen = []; }
        else if (duur >= maxDuur) { r.bovenPlafond += 1; return { c, items, groepen: [] }; }
        else {
          duur += 1;
          groepen = leesGroepen(await client.tekst({ label: "bronnencontrole", model: modelSynthese(), system: SYSTEEM_BRONNENCONTROLE, user: lijst, maxTokens: 800 }), items.length);
          if (!groepen) r.fout = "Bronnencontrole: onbruikbaar antwoord.";
        }
        if (groepen && !items.some((i) => i.regime === "overheid") && !groepen.some((g) => genoeg({ sleutel: "", items: g.map((n) => items[n]) }))) r.afgekeurd.push(hashes);
      } catch (e) {
        r.fout = (e instanceof Error ? e.message : String(e)).slice(0, 160);
      }
      if (!groepen) { r.terugval += 1; groepen = groepenOpWoorden(items); }
      return { c, items, groepen };
    })));
  }
  for (const { c, items, groepen } of uitkomst) {
    if (c.items.length < 2) { r.clusters.push(c); continue; }
    r.gecontroleerd += 1;
    const eigen = new Set(c.items.map((i) => i.url));
    const over = new Set<string>();
    for (const g of groepen) {
      const its = g.map((n) => items[n]).filter((i) => !gebruikt.has(i.url));
      // Een groep van alleen toegevoegde items is geen onderwerp van dit cluster.
      if (!its.some((i) => eigen.has(i.url))) continue;
      const nieuw: Cluster = { sleutel: clusterSleutel(its), items: its };
      if (!genoeg(nieuw)) continue;
      for (const i of its) { gebruikt.add(i.url); over.add(i.url); if (!eigen.has(i.url)) r.toegevoegd += 1; }
      r.clusters.push(nieuw);
    }
    // Een overheidsbericht mag op één bron staan: valt het cluster uiteen, dan blijven de losse overheidsitems over.
    for (const i of c.items) {
      if (over.has(i.url) || gebruikt.has(i.url)) continue;
      const alleen: Cluster = { sleutel: clusterSleutel([i]), items: [i] };
      if (i.regime === "overheid" && genoeg(alleen)) { gebruikt.add(i.url); r.clusters.push(alleen); } else r.afgevallen += 1;
    }
  }
  return r;
}

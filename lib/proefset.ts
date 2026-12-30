// Vaste proefset (30-12-2026): berichten en beelden die fout live stonden. Elke wijziging aan schrijven, bronnen, controle, model of beeldkeuze moet deze set
// eerst halen met echte modellen: `npm run proefset` (ANTHROPIC_API_KEY nodig) of de route /api/proef op de proeftak. Leest en schrijft niets in de database.
import type { ModelClient } from "@/lib/motor/ai";
import { verrijkMetArtikelen } from "@/lib/motor/artikel";
import { controleerBronnen } from "@/lib/motor/bronnencontrole";
import { aantalBronnen } from "@/lib/motor/cluster";
import { laadConfig, MIN_PERSBRONNEN } from "@/lib/motor/config";
import { leesFeiten } from "@/lib/motor/feitencontrole";
import { isGekeurd } from "@/lib/motor/keuring";
import { kiesIllustratieMetModel } from "@/lib/motor/illustraties";
import { feitenMetVerbetering } from "@/lib/motor/motor";
import type { BronItem, Cluster, Synthese } from "@/lib/motor/types";
import set from "../data/proefset.json";

export interface TekstGeval {
  id: string; wat: string; kop: string; samenvatting: string; tekst: string; categorie: string;
  bronnen: { naam: string; kop: string; samenvatting: string; datum: string; url: string }[];
  /** Wat de controleur moet vinden: patroon op citaat plus uitleg. */
  vindt: { patroon: string; ernst?: "ernstig" | "taal" }[];
  /** Bronnummers waarvan er minstens één als vreemd moet worden aangewezen; het bericht mag dan niet geplaatst worden. */
  vreemd?: number[];
  /** Mag na afloop niet meer in kop, samenvatting of tekst staan (als het bericht geplaatst zou worden). */
  nietMeer: string[];
  /** Zouden deze bronnen samen nu nog een bericht worden? false: de bronnencontrole hoort ze uit elkaar te halen. */
  samen?: boolean;
}
export interface BeeldGeval { kop: string; samenvatting: string; categorie: string; was: string; goed: string[]; neutraalMag?: boolean }
export const PROEFSET = set as unknown as { teksten: TekstGeval[]; beelden: BeeldGeval[] };
export interface Uitkomst { geval: string; ok: boolean; mis: string[]; detail: unknown }

const re = (p: string) => new RegExp(p, "i");
/** Beoordeelt een tekstgeval; los van het model, zodat het te testen is. */
export function beoordeelTekst(g: TekstGeval, eerste: ReturnType<typeof leesFeiten>, eind: { s: Pick<Synthese, "kop" | "samenvatting" | "tekst">; geplaatst: boolean }): string[] {
  const mis: string[] = [];
  if (!eerste) return ["geen bruikbare controle"];
  for (const v of g.vindt) if (!eerste.fouten.some((f) => re(v.patroon).test(`${f.citaat} ${f.uitleg}`) && (!v.ernst || f.ernst === v.ernst))) mis.push(`niet gevonden: ${v.patroon}${v.ernst ? ` (${v.ernst})` : ""}`);
  if (g.vreemd && !g.vreemd.some((n) => eerste.vreemd.includes(n))) mis.push(`vreemde bron ${g.vreemd.join(" of ")} niet aangewezen`);
  if (g.vreemd && eind.geplaatst) mis.push("zou geplaatst worden met een vreemde bron");
  const t = `${eind.s.kop}\n${eind.s.samenvatting}\n${eind.s.tekst}`;
  if (eind.geplaatst) for (const p of g.nietMeer) if (re(p).test(t)) mis.push(`staat er nog: ${p}`);
  return mis;
}
export function beoordeelBeeld(g: BeeldGeval, gekozen: string | null, keuze: string | null): string[] {
  if (gekozen && g.goed.includes(gekozen)) return [];
  if (keuze === "neutraal" && g.neutraalMag) return [];
  return [`${gekozen ?? "geen beeld"} (${keuze}); goed is ${g.goed.join(" of ") || "neutraal"}`];
}

async function tekstGeval(g: TekstGeval, client: ModelClient, fetchFn: typeof fetch): Promise<Uitkomst> {
  const items: BronItem[] = g.bronnen.map((b) => ({ url: b.url, bronId: b.naam, bronNaam: b.naam, regime: "pers", groep: "fr_pers", taal: "fr", land: "FR", titel: b.kop, samenvatting: b.samenvatting, gepubliceerdOp: b.datum }));
  const c: Cluster = { sleutel: g.id, items };
  const mis: string[] = [];
  if (g.samen === false) {
    const r = await controleerBronnen([{ sleutel: g.id, items: items.map((i) => ({ ...i })) }], [], client, (x) => aantalBronnen(x) >= MIN_PERSBRONNEN);
    if (r.clusters.length) mis.push("bronnencontrole houdt deze bronnen bij elkaar");
  }
  const gelezen = await verrijkMetArtikelen(c, fetchFn).catch(() => 0);
  let eerste: ReturnType<typeof leesFeiten> = null;
  const volg: ModelClient = { tekst: async (a) => { const t = await client.tekst(a); if (a.label === "feitencontrole") eerste ??= leesFeiten(t, items.length); return t; } };
  const r = await feitenMetVerbetering({ ...g, relevantie: 70, portemonnee: false, beeldZoekterm: "", beeldZoektermen: [] } as unknown as Synthese, c, volg, laadConfig());
  const geplaatst = r.uitslag.ok && isGekeurd(r.s, r.uitslag.keur);
  mis.push(...beoordeelTekst(g, eerste, { s: r.s, geplaatst }));
  return { geval: g.id, ok: !mis.length, mis, detail: { artikelenGelezen: gelezen, geplaatst, redenen: r.uitslag.redenen, eerste, kop: r.s.kop, samenvatting: r.s.samenvatting, tekst: r.s.tekst } };
}
async function beeldGeval(g: BeeldGeval, client: ModelClient): Promise<Uitkomst> {
  const r = await kiesIllustratieMetModel(g, client);
  const mis = beoordeelBeeld(g, r?.illustratie.id ?? null, r?.keuze ?? null);
  return { geval: g.kop, ok: !mis.length, mis, detail: { was: g.was, nu: r?.illustratie.naam, keuze: r?.keuze } };
}

/** Draait de set (tekst ongeveer 0,50 dollar, beeld ongeveer 0,07). Een fout in een geval telt als niet gehaald. */
export async function draaiProefset(client: ModelClient, o: { deel?: "tekst" | "beeld"; fetchFn?: typeof fetch } = {}): Promise<Uitkomst[]> {
  const uit: Uitkomst[] = [];
  const doe = async (geval: string, f: () => Promise<Uitkomst>) => uit.push(await f().catch((e) => ({ geval, ok: false, mis: [`fout: ${e instanceof Error ? e.message : e}`], detail: null })));
  if (o.deel !== "beeld") await Promise.all(PROEFSET.teksten.map((g) => doe(g.id, () => tekstGeval(g, client, o.fetchFn ?? fetch))));
  if (o.deel !== "tekst") for (const g of PROEFSET.beelden) await doe(g.kop, () => beeldGeval(g, client));
  return uit;
}

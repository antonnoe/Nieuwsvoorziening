// ALLEEN op de testtak, nooit samenvoegen met main. Speelt de stap overheidsbericht terug op echte items; leest echt, schrijft alleen in nv_proef.
import { after } from "next/server";
import { maakModelClient, type ModelClient } from "@/lib/motor/ai";
import { laadConfig } from "@/lib/motor/config";
import { poortMetHerkansing } from "@/lib/motor/motor";
import { maakOpslag, type Opslag } from "@/lib/motor/opslag";
import { BRON_ID, deeltOnderwerp, draaiOverheidsbericht, maandkosten, zoekDubbel, STAP, type Regel } from "@/lib/motor/overheidsbericht";
import type { BronItem, StapResultaat } from "@/lib/motor/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
const GRENS = 3.6;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); };

async function doe(naam: string, alleen: string[] | null) {
  const echt = maakOpslag()!, cfg = laadConfig();
  const items = new Map<string, BronItem>();
  const maak = (url: string, titel: string, samenvatting: string, d: string): BronItem => ({ url, titel, samenvatting, bronId: BRON_ID, bronNaam: "Service-Public — particuliers", regime: "overheid", groep: "overheid", taal: "fr", land: "FR", gepubliceerdOp: new Date(d).toISOString() });
  for (const k of await lees("nv_overheid_kort?item_url=like.*service-public.gouv.fr/particuliers*&select=item_url,titel,datum&order=datum.asc")) items.set(k.item_url, maak(k.item_url, `[kort] ${k.titel}`, "", k.datum));
  for (const i of await lees(`nv_bron_items?bron_id=eq.${BRON_ID}&url=like.*/particuliers/*&select=url,titel,samenvatting,gepubliceerd_op`)) items.set(i.url, maak(i.url, i.titel, i.samenvatting, i.gepubliceerd_op));
  const alle = await echt.berichtenVoorRedactie("2026-10-01T00:00:00Z", 1000);
  const lijst = [...items.values()].filter((i) => !alleen || alleen.some((a) => i.url.endsWith(a))).sort((a, b) => a.gepubliceerdOp.localeCompare(b.gepubliceerdOp));
  const totaal = new Map<string, number>(); let som = 0;
  // Elk item als eigen dag: geen daglimiet, "nu" is de avond van zijn feeddag. Een later bijgewerkte pagina krijgt een tweede beurt op de dag van de wijziging.
  const speel = async (item: BronItem, eerdere: { gestartOp: string; stappen: unknown[] }[], beurt: string) => {
    const nu = Date.parse(item.gepubliceerdOp) + 18 * 36e5;
    const client = maakModelClient(120_000)!;
    const tel = () => Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
    const volg: ModelClient = { verbruik: client.verbruik, verbruikPerLabel: client.verbruikPerLabel, tekst: async (a) => { if (som > GRENS) throw new Error("proefgrens bereikt"); const v = tel(); try { return await client.tekst(a); } finally { som += tel() - v; } } };
    const opslag = new Proxy(echt, { get(doel, p: string) {
      if (p === "radarOverheidItems") return async () => [item];
      if (p === "stappenSinds") return async () => eerdere;
      if (p === "berichtenVoorRedactie") return async (s: string) => alle.filter((b) => b.gepubliceerdOp >= s);
      if (p === "berichtenMetBronUrl") return doel.berichtenMetBronUrl.bind(doel);
      return () => { throw new Error(`proef: ${p} mag niet`); };
    } }) as Opslag;
    const stap = await draaiOverheidsbericht({ opslag, client: volg, cfg, nu, vers: [], controleer: (s, c, k) => poortMetHerkansing(s, c, k, cfg), plaats: async () => { throw new Error("proef plaatst nooit"); } }, "proef").catch((e) => ({ stap: STAP, ok: false, fout: String(e) }) as StapResultaat);
    for (const [l, x] of Object.entries(client.verbruikPerLabel!)) totaal.set(l, (totaal.get(l) ?? 0) + x.dollar);
    await bewaar(`${naam}-item`, { beurt, nu: new Date(nu).toISOString(), stap });
    return { nu, stap };
  };
  const rij = [...lijst];
  await Promise.all([1, 2, 3, 4, 5].map(async () => {
    for (let i = rij.shift(); i; i = rij.shift()) {
      const { nu, stap } = await speel(i, [], "eerste");
      const r = ((stap.detail as { regels?: Regel[] })?.regels ?? [])[0];
      if (r?.bijgewerkt && Date.parse(r.bijgewerkt) > Date.parse(i.gepubliceerdOp) + 26 * 36e5) await speel({ ...i, gepubliceerdOp: `${r.bijgewerkt}T00:00:00.000Z` }, [{ gestartOp: new Date(nu).toISOString(), stappen: [stap] }], "na wijziging");
    }
  }));
  const runs = await echt.stappenSinds(new Date(Date.now() - 32 * 864e5).toISOString());
  await bewaar(`${naam}-klaar`, { runs: runs.length, maand: maandkosten(runs, Date.now()), items: lijst.length, dollar: som, labels: Object.fromEntries(totaal) });
}

/** Dubbelcontrole apart, elk geval vier keer, met de berichten zoals ze op dat moment op de site stonden. */
const DUBBEL: [string, string, string, string][] = [
  ["gas", "2026-12-10T17:00", "Le prix repère de vente de gaz va augmenter de 3,9 % TTC au 1er janvier 2027", "De referentieprijs voor gas stijgt per 1 januari 2027 met 3,9 procent."],
  ["tabak", "2026-12-12T17:00", "Les prix du tabac vont augmenter au 1er janvier 2027", "Tabaksprijzen stijgen per 1 januari 2027, tot 1,40 euro per pakje sigaretten."],
  ["post", "2026-12-08T17:00", "Quels tarifs pour les timbres et les colis en 2027 ?", "Postzegels en pakketten worden per 1 januari 2027 gemiddeld 6,73 procent duurder."],
  ["soldes-voor", "2026-12-23T18:00", "Quelles sont les dates des soldes d'hiver 2027 ?", "Winteruitverkoop 2027 duurt uitzonderlijk vijf weken, van 6 januari tot 9 februari."],
  ["soldes-na", "2026-12-29T18:00", "Quelles sont les dates des soldes d'hiver 2027 ?", "Winteruitverkoop 2027 duurt uitzonderlijk vijf weken, van 6 januari tot 9 februari."],
  ["verkiezing-voor", "2026-12-23T17:00", "Les nouvelles dates de l'élection présidentielle de 2027 sont annoncées", "Presidentsverkiezing vervroegd: eerste ronde 11 april, tweede ronde 25 april 2027."],
  ["verkiezing-na", "2026-12-23T20:00", "Les nouvelles dates de l'élection présidentielle de 2027 sont annoncées", "Presidentsverkiezing vervroegd: eerste ronde 11 april, tweede ronde 25 april 2027."],
  ["smic", "2026-11-27T17:00", "Le Smic augmente de 1,6 % au 1er décembre 2026", "Het Franse minimumloon stijgt per 1 december 2026 met 1,6 procent."],
  ["volmacht", "2026-12-23T20:00", "Une date limite est instaurée pour le dépôt des demandes de procuration", "Stemvolmacht moet vanaf april 2027 uiterlijk de vrijdag voor de stemming zijn aangevraagd."],
];
async function dubbel(naam: string) {
  const alle = (await maakOpslag()!.berichtenVoorRedactie("2026-10-01T00:00:00Z", 1000)).filter((b) => b.status === "gepubliceerd");
  const client = maakModelClient(120_000)!;
  const uit = await Promise.all(DUBBEL.map(async ([id, op, titel, kern]) => {
    const nu = Date.parse(`${op}:00Z`);
    const bekend = alle.filter((b) => Date.parse(b.gepubliceerdOp) <= nu && Date.parse(b.gepubliceerdOp) >= nu - 21 * 864e5).map((b) => ({ kop: b.kop, tekst: b.samenvatting, koppen: b.bronnen.map((x) => x.origineleKop).join(" "), datum: b.gepubliceerdOp }));
    return { id, bekend: bekend.length, lijkend: bekend.filter((b) => deeltOnderwerp(`${kern} ${titel}`, `${b.kop} ${b.tekst} ${b.koppen}`)).length, uitkomst: await Promise.all([1, 2, 3, 4].map(() => zoekDubbel({ titel, kern }, bekend, client).catch(String))) };
  }));
  await bewaar(`${naam}-klaar`, { uit, labels: client.verbruikPerLabel });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, "");
  if (!naam || !maakModelClient()) return Response.json({ fout: "naam of model ontbreekt" }, { status: 400 });
  // Een naam draait één keer: een herhaald verzoek start niets.
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  await bewaar(`${naam}-start`, null);
  after(async () => { try { if (naam.startsWith("dub")) await dubbel(naam); else await doe(naam, q.get("alleen")?.split(",") ?? null); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam });
}

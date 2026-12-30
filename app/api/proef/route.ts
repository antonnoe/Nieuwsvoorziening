// ALLEEN op de testtak, nooit samenvoegen met main. Speelt de stap overheidsbericht terug op echte items; leest echt, schrijft alleen in nv_proef.
import { after } from "next/server";
import { maakModelClient, type ModelClient } from "@/lib/motor/ai";
import { laadConfig } from "@/lib/motor/config";
import { poortMetHerkansing } from "@/lib/motor/motor";
import { maakOpslag, type Opslag } from "@/lib/motor/opslag";
import { BRON_ID, draaiOverheidsbericht, maandkosten, STAP, type Regel } from "@/lib/motor/overheidsbericht";
import toets from "./toets.json";
import type { BronItem, StapResultaat } from "@/lib/motor/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
const GRENS = 1.5;
/** Vooraf vastgelegd: bij dit bedrag begint er geen nieuw item meer. */
const STOP = 1.35;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); };

async function doe(naam: string, alleen: string[] | null) {
  const echt = maakOpslag()!, cfg = laadConfig();
  const items = new Map<string, BronItem>();
  const maak = (url: string, titel: string, samenvatting: string, d: string): BronItem => ({ url, titel, samenvatting, bronId: BRON_ID, bronNaam: "Service-Public — particuliers", regime: "overheid", groep: "overheid", taal: "fr", land: "FR", gepubliceerdOp: new Date(d).toISOString() });
  // Nieuwe testset: pagina's van eerder in 2026 (aanvulling, omdat de eerste 88 minder dan tien berichten gaven), nooit eerder gebruikt en sinds publicatie niet bijgewerkt. "Nu" is de avond van de publicatiedag.
  for (const [a, g] of toets as [string, string][]) { const url = `https://www.service-public.gouv.fr/particuliers/actualites/${a}`; items.set(url, maak(url, "", "", `${g}T00:00:00+01:00`)); }
  const alle = await echt.berichtenVoorRedactie("2026-10-01T00:00:00Z", 1000);
  const lijst = [...items.values()].filter((i) => !alleen || alleen.some((a) => i.url.endsWith(a))).sort((a, b) => b.gepubliceerdOp.localeCompare(a.gepubliceerdOp));
  const totaal = new Map<string, number>(); let som = 0;
  // Elk item als eigen dag: geen daglimiet, "nu" is de avond van zijn feeddag. Een later bijgewerkte pagina krijgt een tweede beurt op de dag van de wijziging.
  const speel = async (item: BronItem, eerdere: { gestartOp: string; stappen: unknown[] }[], beurt: string, later?: number) => {
    const nu = later ?? Date.parse(item.gepubliceerdOp) + 18 * 36e5;
    const client = maakModelClient(120_000)!;
    const tel = () => Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
    const volg: ModelClient = { verbruik: client.verbruik, verbruikPerLabel: client.verbruikPerLabel, tekst: async (a) => { if (som > GRENS) throw new Error("proefgrens bereikt"); const v = tel(); try { return await client.tekst(/overheid:(oordeel|lezers)/.test(a.label ?? "") ? { ...a, bewaar: "systeem" } : a); } finally { som += tel() - v; } } };
    const opslag = new Proxy(echt, { get(doel, p: string) {
      if (p === "radarOverheidItems") return async () => (later ? [] : [item]);
      if (p === "stappenSinds") return async () => eerdere;
      if (p === "berichtenVoorRedactie") return async (s: string) => alle.filter((b) => b.gepubliceerdOp >= s);
      if (p === "berichtenMetBronUrl") return doel.berichtenMetBronUrl.bind(doel);
      if (p === "redactieBericht") return doel.redactieBericht.bind(doel);
      return () => { throw new Error(`proef: ${p} mag niet`); };
    } }) as Opslag;
    const stap = await draaiOverheidsbericht({ opslag, client: volg, cfg, nu, vers: [], controleer: (s, c, k) => poortMetHerkansing(s, c, k, cfg), plaats: async () => { throw new Error("proef plaatst nooit"); } }, "proef").catch((e) => ({ stap: STAP, ok: false, fout: String(e) }) as StapResultaat);
    for (const [l, x] of Object.entries(client.verbruikPerLabel!)) totaal.set(l, (totaal.get(l) ?? 0) + x.dollar);
    await bewaar(`${naam}-item`, { beurt, nu: new Date(nu).toISOString(), stap });
    return { nu, stap };
  };
  const rij = [...lijst];
  await Promise.all([1, 2, 3, 4, 5].map(async () => {
    for (let i = rij.shift(); i; i = som < STOP ? rij.shift() : undefined) {
      const { nu, stap } = await speel(i, [], "eerste");
      const r = ((stap.detail as { regels?: Regel[] })?.regels ?? [])[0];
      // Te vroege termijn: het bronitem is dan al weg, alleen de bewaarde lijst uit de vorige ronde is er nog. "Nu" is 40 dagen voor de termijn.
      if (r?.uitkomst === "te vroeg") { await speel(i, [{ gestartOp: new Date(nu).toISOString(), stappen: [stap] }], "teruggekomen", Date.parse(r.oordeel!.datum!) - 40 * 864e5 + 17 * 36e5); continue; }
      if (r?.bijgewerkt && Date.parse(r.bijgewerkt) > Date.parse(i.gepubliceerdOp) + 26 * 36e5) await speel({ ...i, gepubliceerdOp: `${r.bijgewerkt}T00:00:00.000Z` }, [{ gestartOp: new Date(nu).toISOString(), stappen: [stap] }], "na wijziging");
    }
  }));
  const runs = await echt.stappenSinds(new Date(Date.now() - 32 * 864e5).toISOString());
  await bewaar(`${naam}-klaar`, { runs: runs.length, koppen: (await echt.recenteBronKoppenMetDatum(new Date(Date.now() - 48 * 36e5).toISOString())).length, maand: maandkosten(runs, Date.now()), items: lijst.length, over: rij.length, dollar: som, labels: Object.fromEntries(totaal) });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, "");
  if (!naam || !maakModelClient()) return Response.json({ fout: "naam of model ontbreekt" }, { status: 400 });
  // Een naam draait één keer: een herhaald verzoek start niets.
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  await bewaar(`${naam}-start`, null);
  after(async () => { try { await doe(naam, q.get("alleen")?.split(",") ?? null); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam });
}

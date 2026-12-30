// ALLEEN op de testtak, nooit samenvoegen met main. Speelt beeldkeuze en feitencontrole na op echte berichten met echte modellen; leest echt, schrijft alleen in nv_proef.
//   /api/proef?naam=beeld-1&deel=beeld   : beeldkeuze voor de 100 nieuwste berichten, oud naast nieuw (ongeveer 0,05 dollar)
//   /api/proef?naam=taal-1&deel=taal     : het foute bericht 33c9ae92 door de controle en opnieuw geschreven, plus 10 gewone berichten (grens 1,50 dollar)
import { after } from "next/server";
import { maakModelClient, type ModelClient } from "@/lib/motor/ai";
import { verrijkMetArtikelen } from "@/lib/motor/artikel";
import { laadConfig } from "@/lib/motor/config";
import { controleerFeiten } from "@/lib/motor/feitencontrole";
import { kiesIllustratieMetModel } from "@/lib/motor/illustraties";
import { clusterUitBericht, feitenMetVerbetering, poortMetHerkansing } from "@/lib/motor/motor";
import { maakOpslag, type OpgeslagenBericht } from "@/lib/motor/opslag";
import { bouwInvoer, synthetiseer } from "@/lib/motor/synthese";
import type { Synthese } from "@/lib/motor/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
const GRENS = 1.5;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { const r = await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); if (!r.ok) throw new Error(`nv_proef ${r.status}`); };
const kort = (s: Pick<Synthese, "kop" | "samenvatting" | "tekst">) => ({ kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst });

const FOUT = {
  kop: "Franse Covid long-platform komt er eindelijk",
  samenvatting: "Een decreet van 29 december maakt een gratis plek mogelijk waar mensen met aanhoudende klachten na Covid-19 zich kunnen laten registreren, vijf jaar na de wet.",
  slot: "Wat betekent dit voor jou: heb je langdurige klachten na Covid-19, dan kun je je voortaan gratis laten registreren.",
};

async function doe(naam: string, deel: string) {
  const opslag = maakOpslag()!, cfg = laadConfig(), client = maakModelClient(120_000)!;
  const som = () => Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
  const berichten = await opslag.berichten({ limiet: 100 });
  if (deel === "beeld") {
    // Oudste eerst, zodat elk bericht de nieuwe keuzes van zijn voorgangers als "recent" ziet, net als in de motor.
    const recent: string[] = [], uit: unknown[] = [];
    for (const b of [...berichten].reverse()) {
      if (som() > GRENS) break;
      let ruw = "";
      const volg: ModelClient = { tekst: async (a) => (ruw = await client.tekst(a)) };
      const hand = b.beeldCredit?.keuze === "redactie" || b.beeldCredit?.keuze === "getekend";
      const r = hand ? null : await kiesIllustratieMetModel(b, volg, recent);
      recent.unshift(r ? r.illustratie.svg : b.beeldUrl ?? "");
      uit.push({ id: b.id, kop: b.kop, oud: b.beeldCredit?.naam, nieuw: r?.illustratie.naam ?? "(handmatig, blijft)", keuze: r?.keuze, model: ruw });
    }
    await bewaar(`${naam}-klaar`, { dollar: som(), labels: client.verbruikPerLabel, berichten: uit.reverse() });
    return;
  }
  const maak = async (b: OpgeslagenBericht) => {
    const c = clusterUitBericht(b);
    const bekend = new Map((await opslag.radarItemsPerUrl(c.items.map((i) => i.url))).map((i) => [i.url, i.samenvatting]));
    for (const i of c.items) i.samenvatting = bekend.get(i.url) || i.samenvatting;
    await verrijkMetArtikelen(c, fetch).catch(() => 0);
    return c;
  };
  const [rij] = (await lees("nv_berichten?gepubliceerd_op=gte.2026-12-29T22:00:00Z&gepubliceerd_op=lte.2026-12-30T00:00:00Z&select=id,kop")).filter((r: { id: string }) => r.id.startsWith("33c9ae92"));
  const b = rij ? await opslag.redactieBericht(rij.id) : null;
  if (b) {
    const c = await maak(b);
    const alineas = b.tekst.split(/\n\s*\n/).slice(0, -1);
    const oud = { ...b, kop: FOUT.kop, samenvatting: FOUT.samenvatting, tekst: [...alineas, FOUT.slot].join("\n\n") } as unknown as Synthese;
    const oordeel = await controleerFeiten(oud, c, client, bouwInvoer(c));
    const verbeterd = await feitenMetVerbetering(oud, c, client, cfg);
    const vers = await synthetiseer(c, client);
    const eind = vers ? await poortMetHerkansing(vers, c, client, cfg) : null;
    await bewaar(`${naam}-covid`, { oordeel, verbeterd: { ...kort(verbeterd.s), uitslag: verbeterd.uitslag }, eersteVersie: vers && kort(vers), eindversie: eind && { ...kort(eind.s), uitslag: eind.uitslag } });
  }
  // Tien gewone berichten: hoeveel gaan er in een extra verbeterronde, en waarom?
  for (const x of berichten.filter((y) => y.id !== b?.id && y.bronnen.length >= 3).slice(0, 10)) {
    if (som() > GRENS) break;
    const vol = await opslag.redactieBericht(x.id);
    if (!vol) continue;
    const c = await maak(vol);
    const teller: Record<string, number> = {}; const oordelen: string[] = [];
    const volg: ModelClient = { tekst: async (a) => { const t = await client.tekst(a); teller[a.label ?? "?"] = (teller[a.label ?? "?"] ?? 0) + 1; if (a.label === "feitencontrole") oordelen.push(t); return t; } };
    const r = await feitenMetVerbetering(vol as unknown as Synthese, c, volg, cfg).catch((e) => ({ s: vol, uitslag: { ok: false, redenen: [String(e)] } }));
    await bewaar(`${naam}-gewoon`, { id: x.id, voor: { kop: vol.kop, samenvatting: vol.samenvatting }, na: { kop: r.s.kop, samenvatting: r.s.samenvatting }, uitslag: r.uitslag, aanroepen: teller, oordelen });
  }
  await bewaar(`${naam}-klaar`, { covidGevonden: !!b, dollar: som(), labels: client.verbruikPerLabel });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, ""), deel = q.get("deel") ?? "";
  if (!naam || !["beeld", "taal"].includes(deel) || !maakModelClient()) return Response.json({ fout: "naam, deel (beeld of taal) of model ontbreekt" }, { status: 400 });
  // Een naam draait één keer: een herhaald verzoek start niets.
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  await bewaar(`${naam}-start`, null);
  after(async () => { try { await doe(naam, deel); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam });
}

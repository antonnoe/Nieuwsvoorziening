// ALLEEN op de proeftak, nooit samenvoegen met main. Leest echte berichten, gebruikt echte modellen, schrijft alleen in nv_proef.
//   ?naam=set-1&deel=set               : de vaste proefset, tekst en beeld (ongeveer 0,70 dollar); &alleen=tekst of &alleen=beeld kan ook
//   ?naam=beeld-2&deel=beeld           : beeldkeuze voor de 100 nieuwste berichten, oud naast nieuw (ongeveer 0,30 dollar)
//   ?naam=herschrijf-1&deel=herschrijf : 5 berichten volledig herschreven zoals in de verzamelronde, zonder op te slaan (ongeveer 0,70 dollar); &ids=8 tekens,8 tekens kiest zelf
import { after } from "next/server";
import { maakModelClient } from "@/lib/motor/ai";
import { laadConfig, REGELVERSIE } from "@/lib/motor/config";
import { kiesIllustratieMetModel } from "@/lib/motor/illustraties";
import { isGekeurd } from "@/lib/motor/keuring";
import { herschrijfBerichten } from "@/lib/motor/motor";
import { maakOpslag, type BerichtHerschreven, type Opslag, type OpgeslagenBericht } from "@/lib/motor/opslag";
import { draaiProefset } from "@/lib/proefset";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
/** Vooraf vastgelegd: boven dit bedrag begint er geen nieuw bericht meer. */
const GRENS = 1.5;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { const r = await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); if (!r.ok) throw new Error(`nv_proef ${r.status}`); };

async function doe(naam: string, deel: string, q: URLSearchParams) {
  const client = maakModelClient(120_000)!;
  const som = () => Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
  const slot = () => ({ dollar: som(), labels: client.verbruikPerLabel });
  if (deel === "set") {
    const alleen = q.get("alleen");
    const uit = await draaiProefset(client, { deel: alleen === "tekst" || alleen === "beeld" ? alleen : undefined });
    return bewaar(`${naam}-klaar`, { ...slot(), gehaald: uit.filter((u) => u.ok).length, van: uit.length, nietGehaald: uit.filter((u) => !u.ok), alles: uit });
  }
  const echt = maakOpslag()!;
  const berichten = await echt.berichten({ limiet: 100 });
  if (deel === "beeld") {
    // Oudste eerst, zodat elk bericht de nieuwe keuzes van zijn voorgangers als "recent" ziet, net als in de motor.
    const recent: string[] = [], uit: unknown[] = [];
    for (const b of [...berichten].reverse()) {
      if (som() > GRENS) break;
      const hand = b.beeldCredit?.keuze === "redactie" || b.beeldCredit?.keuze === "getekend";
      const antwoorden: string[] = [];
      const r = hand ? null : await kiesIllustratieMetModel(b, { tekst: async (a) => { const t = await client.tekst(a); antwoorden.push(t); return t; } }, recent);
      recent.unshift(r ? r.illustratie.svg : b.beeldUrl ?? "");
      uit.push({ id: b.id, kop: b.kop, oud: b.beeldCredit?.naam, nieuw: r?.illustratie.naam ?? "(handmatig, blijft)", keuze: r?.keuze, antwoorden });
    }
    return bewaar(`${naam}-klaar`, { ...slot(), berichten: uit.reverse() });
  }
  const ids = (q.get("ids") ?? "").split(",").filter(Boolean);
  const kies = (ids.length ? berichten.filter((b) => ids.some((i) => b.id.startsWith(i))) : berichten.filter((b) => !b.handmatigOp && b.bronnen.length >= 3)).slice(0, 5);
  const lijst = (await Promise.all(kies.map((b) => echt.redactieBericht(b.id)))).filter((b): b is OpgeslagenBericht => !!b).map((b) => ({ ...b, regelversie: 0, handmatigOp: null }));
  const uit = new Map<string, Record<string, unknown>>(lijst.map((b) => [b.id, { id: b.id, voor: { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, beeld: b.beeldCredit?.naam } }]));
  // Een opslag die leest uit de echte, en alles wat geschreven zou worden alleen onthoudt.
  const opslag = new Proxy(echt, { get(d, p: string) {
    if (p === "teHerschrijven") return async () => lijst;
    if (p === "claimHerschrijven") return async () => true;
    if (p === "geefVrij") return async () => {};
    if (p === "werkBerichtBij") return async (id: string, v: BerichtHerschreven, keur?: never) => { Object.assign(uit.get(id)!, { na: { kop: v.kop, samenvatting: v.samenvatting, tekst: v.tekst }, status: v.status, redenen: v.blokkadeRedenen, bewijsmerk: isGekeurd(v, keur) ? REGELVERSIE : 1 }); };
    if (p === "zetBeeld") return async (id: string, _u: string, c: { naam?: string; keuze?: string } | null) => { Object.assign(uit.get(id)!, { beeld: c?.naam, beeldKeuze: c?.keuze }); };
    if (p === "radarItemsPerUrl") return d.radarItemsPerUrl.bind(d);
    if (p === "recenteBeeldUrls") return d.recenteBeeldUrls.bind(d);
    return () => { throw new Error(`proef: ${p} mag niet`); };
  } }) as Opslag;
  const start = Date.now();
  const r = await herschrijfBerichten({ opslag, client, cfg: laadConfig(), nu: start, max: 5, tegelijk: 3, alleenGemarkeerd: true, tijdOver: () => som() < GRENS && Date.now() - start < 540_000 });
  return bewaar(`${naam}-klaar`, { ...slot(), seconden: Math.round((Date.now() - start) / 1000), aantallen: r.aantallen, stappen: r.stappen, berichten: [...uit.values()] });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, ""), deel = q.get("deel") ?? "";
  if (!naam || !["set", "beeld", "herschrijf"].includes(deel) || !maakModelClient()) return Response.json({ fout: "naam, deel (set, beeld of herschrijf) of model ontbreekt" }, { status: 400 });
  // Een naam draait één keer: een herhaald verzoek start niets.
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  await bewaar(`${naam}-start`, {});
  after(async () => { try { await doe(naam, deel, q); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam });
}

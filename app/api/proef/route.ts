// ALLEEN op de proeftak, nooit samenvoegen met main. Leest echte berichten, gebruikt echte modellen, schrijft alleen in nv_proef.
//   ?naam=off-zeef&deel=zeef                    : welke persberichten van 14 dagen komen door de zeef (gratis)
//   ?naam=off-lees&deel=lees                    : welke officiële sites zijn vanaf Vercel te lezen (gratis)
//   ?naam=off-r1&deel=toets&ids=8 tekens,f01,.. : volledige toets; f01 tot en met f14 zijn kopieën met een ingebouwde fout
import { after } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { maakModelClient } from "@/lib/motor/ai";
import { leesOfficieel, OFFICIEEL, toetsAanOfficieel, zeef, type ProefBericht } from "@/lib/motor/officieel";
import { maakOpslag } from "@/lib/motor/opslag";
import { FOUTEN, foutGevonden, metFout } from "@/lib/proef-officieel";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
/** Plafond voor de hele proef, alle rondes samen, inclusief zoekacties. Er blijft ruimte voor wat al loopt. */
const GRENS = 6, RESERVE = 0.17, TEGELIJK = 3;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { const r = await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); if (!r.ok) throw new Error(`nv_proef ${r.status}`); };
const PROEFPADEN = ["https://www.legifrance.gouv.fr/", "https://www.service-public.gouv.fr/particuliers/vosdroits/F415", "https://www.impots.gouv.fr/", "https://bofip.impots.gouv.fr/", "https://www.conseil-constitutionnel.fr/", "https://www.vie-publique.fr/"];

async function toetsRonde(naam: string, ids: string[]) {
  const sleutel = process.env.ANTHROPIC_API_KEY!;
  const sdk = new Anthropic({ apiKey: sleutel, timeout: 180_000, maxRetries: 1 }) as unknown as Parameters<typeof toetsAanOfficieel>[1];
  const eerder = ((await lees("nv_proef?naam=like.off-*&select=dollar:uitslag->>dollar")) as { dollar: string | null }[]).reduce((t, x) => t + Number(x.dollar ?? 0), 0);
  const berichten = (await maakOpslag()!.berichten({ limiet: 150 })) as unknown as ProefBericht[];
  let nu = 0, bezig = 0;
  const rij = [...ids];
  const werk = async () => {
    for (let id = rij.shift(); id; id = rij.shift()) {
      if (eerder + nu + bezig * RESERVE + RESERVE > GRENS) { await bewaar(`${naam}-${id}`, { id, gestopt: "kostenplafond", dollar: 0 }); continue; }
      bezig += 1;
      const client = maakModelClient(240_000)!, start = Date.now(), f = FOUTEN.find((x) => x.naam === id);
      let zoekDollar = 0;
      // Telt de zoekkosten ook mee als de toets daarna mislukt.
      const teller: typeof sdk = { messages: { create: async (p) => { const r = await sdk.messages.create(p); zoekDollar += (r.usage?.server_tool_use?.web_search_requests ?? 0) * 0.01 + ((r.usage?.input_tokens ?? 0) * 0.1 + (r.usage?.output_tokens ?? 0) * 0.5) / 1e6; return r; } } };
      const dollar = () => zoekDollar + Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
      try {
        const basis = berichten.find((b) => b.id.startsWith(f?.basis ?? id));
        if (!basis) throw new Error("bericht niet gevonden");
        const b = f ? metFout(basis, f) : basis;
        const r = await toetsAanOfficieel(b, teller, client);
        await bewaar(`${naam}-${id}`, { id, dollar: dollar(), dollarZoek: zoekDollar, verbruik: client.verbruik, seconden: Math.round((Date.now() - start) / 1000), ...(f ? { fout: f.wat, foutGevonden: foutGevonden(f, r.beweringen) } : {}), bericht: { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, datum: b.gepubliceerdOp }, ...r });
      } catch (e) { await bewaar(`${naam}-${id}`, { id, dollar: dollar(), mislukt: String(e instanceof Error ? e.message : e).slice(0, 500) }); }
      nu += dollar(); bezig -= 1;
    }
  };
  await Promise.all(Array.from({ length: TEGELIJK }, werk));
  await bewaar(`${naam}-klaar`, { totaal: eerder + nu });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, ""), deel = q.get("deel") ?? "";
  if (!/^off-/.test(naam) || !["zeef", "lees", "toets"].includes(deel) || !process.env.ANTHROPIC_API_KEY) return Response.json({ fout: "naam (off-...), deel of model ontbreekt" }, { status: 400 });
  if (deel === "zeef") {
    const l = ((await maakOpslag()!.berichten({ limiet: 200 })) as unknown as ProefBericht[]).filter((b) => Date.parse(b.gepubliceerdOp) > Date.now() - 14 * 86_400_000);
    return Response.json({ totaal: l.length, pers: l.filter((b) => b.soort !== "overheid").length, lijst: l.map((b) => ({ id: b.id.slice(0, 8), kop: b.kop, ...zeef(b) })) });
  }
  if (deel === "lees") {
    const urls = [...new Set([...PROEFPADEN, ...OFFICIEEL.map((d) => `https://${/^(bofip)/.test(d) ? "" : "www."}${d}/`), ...q.getAll("url")])];
    return Response.json(await Promise.all(urls.map(async (u) => { const r = await leesOfficieel(u, "", []); return { ...r.poging, tekens: r.pagina?.tekst.length }; })));
  }
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  const ids = (q.get("ids") ?? "").split(",").filter((x) => /^[a-f0-9]{8}$|^f\d\d$/.test(x));
  await bewaar(`${naam}-start`, { ids });
  after(async () => { try { await toetsRonde(naam, ids); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam, ids });
}

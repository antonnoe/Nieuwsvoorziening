// ALLEEN op de proeftak, nooit samenvoegen met main. Leest echte berichten, gebruikt echte modellen, schrijft alleen in nv_proef.
//   ?naam=off-zeef&deel=zeef                    : welke persberichten van 14 dagen komen door de zeef (gratis)
//   ?naam=off-lees&deel=lees                    : welke officiële sites zijn vanaf Vercel te lezen (gratis)
//   ?naam=off-r1&deel=toets&ids=8 tekens,f01,.. : volledige toets; f01-f14 en n01-n08 zijn kopieën met een ingebouwde fout, f01+f14 zijn er twee in één bericht
//   ?naam=off-datum&deel=datum                  : de gratis datumcontrole over de laatste 400 berichten
import { after } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { maakModelClientVan } from "@/lib/motor/ai";
import { datumWaarschuwingen, leesOfficieel, OFFICIEEL, toetsAanOfficieel, zeef, type ProefBericht } from "@/lib/motor/officieel";
import { maakOpslag } from "@/lib/motor/opslag";
import { FOUTEN, foutGevonden, metFout } from "@/lib/proef-officieel";

export const dynamic = "force-dynamic";
export const maxDuration = 800;
/** Harde stop voor ronde 3 (akkoord eigenaar 31-12-2026: hooguit 2 dollar extra), over alle rondes en alle gelijktijdige verzoeken samen. */
const GRENS = 2, RESERVE = 0.19, TEGELIJK = 2;
const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { const r = await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); if (!r.ok) throw new Error(`nv_proef ${r.status}`); };
const PROEFPADEN = ["https://www.legifrance.gouv.fr/", "https://www.service-public.gouv.fr/particuliers/vosdroits/F415", "https://www.impots.gouv.fr/", "https://bofip.impots.gouv.fr/", "https://www.conseil-constitutionnel.fr/", "https://www.vie-publique.fr/"];

/**
 * Kasboek in nv_proef (naam off-kas-...). Eerst schrijft een onderdeel zijn reservering weg, dan pas telt het alles op: van twee gelijktijdige starters ziet er
 * altijd minstens één de ander. Past het niet, dan gaat de reservering naar 0 en begint er niets. Een afgebroken onderdeel houdt zijn volle reservering.
 */
async function reserveer(id: string): Promise<{ ok: boolean; zet: (d: number) => Promise<void> }> {
  const naam = `off-kas-${id}-${crypto.randomUUID()}`;
  await bewaar(naam, { dollar: RESERVE });
  const zet = async (dollar: number) => { const r = await fetch(`${U}/rest/v1/nv_proef?naam=eq.${naam}`, { method: "PATCH", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ uitslag: { dollar } }) }); if (!r.ok) throw new Error(`kas ${r.status}`); };
  const som = ((await lees("nv_proef?naam=like.off-kas-*&select=dollar:uitslag->>dollar")) as { dollar: string }[]).reduce((s, x) => s + Number(x.dollar), 0);
  if (som > GRENS) { await zet(0); return { ok: false, zet }; }
  return { ok: true, zet };
}

async function toetsRonde(naam: string, ids: string[]) {
  // Geen herhalingen door de SDK: een afgebroken verzoek zou dan dubbel tellen zonder dat we het zien.
  const sdk = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY!, timeout: 240_000, maxRetries: 0 }) as unknown as Parameters<typeof toetsAanOfficieel>[1];
  const opslag = maakOpslag()!, berichten = (await opslag.berichten({ limiet: 400 })) as unknown as ProefBericht[];
  const rij = [...ids];
  const werk = async () => {
    for (let id = rij.shift(); id; id = rij.shift()) {
      const kas = await reserveer(id);
      if (!kas.ok) { await bewaar(`${naam}-${id}`, { id, gestopt: "kostenplafond" }); continue; }
      const start = Date.now(), fouten = id.split("+").map((x) => FOUTEN.find((f) => f.naam === x)).filter((f) => !!f);
      let zoekDollar = 0, toetsen = 0;
      const teller: typeof sdk = { messages: { create: async (p) => { if (zoekDollar > 0.06) throw new Error("zoekkosten te hoog"); const r = await sdk.messages.create(p); zoekDollar += (r.usage?.server_tool_use?.web_search_requests ?? 0) * 0.01 + ((r.usage?.input_tokens ?? 0) * 0.1 + (r.usage?.output_tokens ?? 0) * 0.5) / 1e6; return r; } } };
      // Eén toets per bericht: een tweede poging met dubbele ruimte past niet in de reservering.
      const client = maakModelClientVan({ messages: { create: (p) => { if (++toetsen > 1) throw new Error("tweede toets niet toegestaan"); return sdk.messages.create(p); } } });
      const dollar = () => zoekDollar + Object.values(client.verbruikPerLabel!).reduce((t, x) => t + x.dollar, 0);
      try {
        // De oude fouten zitten in de tekst zoals die in ronde 1 was: de echte berichten zijn sindsdien deels met de hand verbeterd.
        const oud = fouten[0]?.naam.startsWith("f") ? (await lees(`nv_proef?naam=eq.off-r1-${fouten[0].basis}&select=uitslag`))[0]?.uitslag.bericht : null;
        const basis = oud ? ({ ...oud, id, gepubliceerdOp: oud.datum } as ProefBericht) : berichten.find((b) => b.id.startsWith(fouten[0]?.basis ?? id!));
        if (!basis) throw new Error("bericht niet gevonden");
        const b = fouten.length ? metFout(basis, ...fouten) : basis;
        const r = await toetsAanOfficieel(b, teller, client);
        await kas.zet(dollar());
        await bewaar(`${naam}-${id}`, { id, dollar: dollar(), dollarZoek: zoekDollar, verbruik: client.verbruik, seconden: Math.round((Date.now() - start) / 1000), fouten: fouten.map((f) => ({ naam: f.naam, wat: f.wat, gevonden: foutGevonden(f, r.waarschuwingen) })), bericht: { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, datum: b.gepubliceerdOp }, ...r });
      } catch (e) { await bewaar(`${naam}-${id}`, { id, dollar: dollar(), mislukt: String(e instanceof Error ? e.message : e).slice(0, 500) }); }
    }
  };
  await Promise.all(Array.from({ length: TEGELIJK }, werk));
  await bewaar(`${naam}-klaar`, {});
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, naam = (q.get("naam") ?? "").replace(/[^a-z0-9-]/g, ""), deel = q.get("deel") ?? "";
  if (!/^off-/.test(naam) || !["zeef", "lees", "datum", "toets"].includes(deel) || !process.env.ANTHROPIC_API_KEY) return Response.json({ fout: "naam (off-...), deel of model ontbreekt" }, { status: 400 });
  if (deel === "zeef") {
    const l = ((await maakOpslag()!.berichten({ limiet: 200 })) as unknown as ProefBericht[]).filter((b) => Date.parse(b.gepubliceerdOp) > Date.now() - 14 * 86_400_000);
    return Response.json({ totaal: l.length, pers: l.filter((b) => b.soort !== "overheid").length, lijst: l.map((b) => ({ id: b.id.slice(0, 8), kop: b.kop, ...zeef(b) })) });
  }
  if (deel === "datum") {
    const l = (await maakOpslag()!.berichten({ limiet: 400 })) as unknown as ProefBericht[];
    return Response.json({ totaal: l.length, meldingen: l.map((b) => ({ id: b.id.slice(0, 8), datum: b.gepubliceerdOp.slice(0, 10), w: datumWaarschuwingen(b).map((w) => `${w.bewering} | ${w.uitleg}`) })).filter((x) => x.w.length) });
  }
  if (deel === "lees") {
    const urls = [...new Set([...PROEFPADEN, ...OFFICIEEL.map((d) => `https://${/^(bofip)/.test(d) ? "" : "www."}${d}/`), ...q.getAll("url")])];
    return Response.json(await Promise.all(urls.map(async (u) => { const r = await leesOfficieel(u, "", []); return { ...r.poging, tekens: r.pagina?.tekst.length }; })));
  }
  if ((await lees(`nv_proef?naam=eq.${naam}-start&select=id`)).length) return Response.json({ fout: "draait al of is klaar" }, { status: 409 });
  const ids = (q.get("ids") ?? "").split(",").map((x) => x.replace(/ /g, "+")).filter((x) => /^[a-f0-9]{8}$|^[fn]\d\d(?:\+[fn]\d\d)*$/.test(x));
  await bewaar(`${naam}-start`, { ids });
  after(async () => { try { await toetsRonde(naam, ids); } catch (e) { await bewaar(`${naam}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: naam, ids });
}

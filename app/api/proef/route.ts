// ALLEEN op de testtak, nooit samenvoegen met main. Generale repetitie: leest echt, schrijft niets behalve het verslag in nv_proef.
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { maakModelClient, haalJson, type ModelAanroep, type ModelClient } from "@/lib/motor/ai";
import { controleerBronnen } from "@/lib/motor/bronnencontrole";
import { draaiOogst } from "@/lib/motor/motor";
import { maakOpslag, type Opslag } from "@/lib/motor/opslag";
import type { BronItem } from "@/lib/motor/types";

export const dynamic = "force-dynamic";
export const maxDuration = 800;

const U = process.env.SUPABASE_URL!, K = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const H = { apikey: K, authorization: `Bearer ${K}`, "content-type": "application/json" };
const lees = async (p: string) => { const r = await fetch(`${U}/rest/v1/${p}`, { headers: H, cache: "no-store" }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const bewaar = async (naam: string, uitslag: unknown) => { await fetch(`${U}/rest/v1/nv_proef`, { method: "POST", headers: { ...H, prefer: "return=minimal" }, body: JSON.stringify({ naam, uitslag }) }); };

const LEZEN = new Set(["naam", "openItems", "recenteBronKoppen", "recenteBronKoppenMetDatum", "peilSignalen", "peilSignaal", "teToetsenPeil", "bronSamenvattingen", "telGepubliceerdSinds", "laatsteRun", "zonderBeeld", "teHerkiezenBeeld", "recenteBeeldUrls", "teHerschrijven", "teBeoordelenSignaal", "lezerszinnen", "berichten", "bericht", "redactieBericht", "berichtenVoorRedactie", "tellingenSinds", "berichtenVoorBeheer", "recenteRuns", "aantallen", "radarBekend", "radarOverheidItems", "radarPersItems", "radarItemsPerUrl", "radarHerkoppelTe", "radarOpen", "radarRij", "bronnenLijst", "overheidKortTeMaken", "overheidKortLijst", "overheidKortOud"]);

const FEITEN = `Je bent een strenge feitencontroleur. Je krijgt bronnen en een nieuwsbericht dat daaruit is geschreven. Controleer elke bewering in kop, samenvatting en tekst: staat die in de bronnen? Let op verzonnen of verschoven cijfers, data, namen, oorzaken, stelligheid ("is" waar de bron "zou" zegt) en op stukken over een ander onderwerp dan de kop. Gewone uitleg van een Frans begrip is geen fout als die klopt.
Beoordeel ook per bron of die over het onderwerp van het bericht gaat.
Antwoord uitsluitend met JSON: {"beweringen":<aantal gecontroleerd>,"fouten":[{"citaat":"letterlijk uit het bericht","ernst":"ernstig|klein","uitleg":"kort"}],"vreemde_bronnen":[<nummers>]}`;

async function ronde(client: ModelClient, vanaf: number) {
  const echt = maakOpslag()!;
  const nieuweItems = new Map<string, BronItem>();
  const tegengehouden: Record<string, number> = {};
  const uit: { soort: string; id: string; bericht: Record<string, unknown>; invoer: string; stappen: string[] }[] = [];
  let laatste = ""; let stappen: string[] = [];
  const opslag = new Proxy(echt, {
    get(doel, p: string) {
      const w = (doel as unknown as Record<string, unknown>)[p];
      if (p === "openItems" && !vanaf) return async (s: string) => { const r = await doel.openItems(s); const h = new Set(r.map((i) => i.url)); return [...r, ...[...nieuweItems.values()].filter((i) => !h.has(i.url) && i.gepubliceerdOp >= s)].sort((a, b) => b.gepubliceerdOp.localeCompare(a.gepubliceerdOp)); };
      if (p === "teHerschrijven") return async (a: string, v: number) => (await doel.teHerschrijven(a, v, 20)).slice(vanaf, vanaf + 7);
      if (vanaf && p === "openItems") return async () => [];
      if (LEZEN.has(p)) return typeof w === "function" ? (w as (...a: unknown[]) => unknown).bind(doel) : w;
      return async (...a: unknown[]) => {
        tegengehouden[p] = (tegengehouden[p] || 0) + 1;
        if (p === "upsertItems") { const its = a[0] as BronItem[]; const b = new Set((await doel.radarItemsPerUrl(its.map((i) => i.url))).map((i) => i.url)); for (const i of its) if (!b.has(i.url)) nieuweItems.set(i.url, i); return nieuweItems.size; }
        if (p === "slaBerichtOp") { const id = randomUUID(); uit.push({ soort: "nieuw", id, bericht: a[0] as Record<string, unknown>, invoer: laatste, stappen }); stappen = []; return id; }
        if (p === "werkBerichtBij") { uit.push({ soort: "herschreven", id: String(a[0]), bericht: a[1] as Record<string, unknown>, invoer: laatste, stappen }); stappen = []; return; }
        return 0;
      };
    },
  }) as Opslag;
  const volg: ModelClient = { async tekst(a: ModelAanroep) { if (a.system.includes("eindredacteur")) { laatste = a.user.split("\n\nJe vorige versie")[0]; stappen.push("schrijf"); } if (a.system.startsWith("Je bent een strenge feiten")) { const r = await client.tekst(a); stappen.push(r.slice(0, 1500)); return r; } return client.tekst(a); } };
  const r = await draaiOogst({ opslag, client: volg });
  await bewaar(`v2-ruw-${vanaf}`, { aantallen: r.aantallen, stappen: r.stappen, fouten: r.fouten, tegengehouden, berichten: uit.map((u) => ({ ...u, invoer: undefined })) });
  const controle = await Promise.all(uit.map(async (u) => {
    const b = u.bericht;
    try {
      const t = await client.tekst({ model: "claude-opus-5-6", system: FEITEN, user: `BRONNEN\n${u.invoer}\n\nBERICHT\nKop: ${b.kop}\nSamenvatting: ${b.samenvatting}\nTekst: ${b.tekst}`, maxTokens: 8000 });
      return { id: u.id, soort: u.soort, kop: b.kop, status: b.status, oordeel: haalJson(t) ?? t.slice(0, 300), invoerTekens: u.invoer.length };
    } catch (e) { return { id: u.id, kop: b.kop, fout: String(e).slice(0, 200) }; }
  }));
  await bewaar(`v2-feiten-${vanaf}`, controle);
}

async function oud(client: ModelClient) {
  const rijen = (await lees("nv_herstel_20261230?select=bericht_id,bericht,bronnen&limit=1000")) as { bericht_id: string; bericht: { kop: string; soort: string }; bronnen: { id: number; url: string; originele_kop: string; bron_naam: string }[] }[];
  const opslag = maakOpslag()!;
  const items = new Map((await opslag.radarItemsPerUrl(rijen.flatMap((r) => r.bronnen.map((b) => b.url)))).map((i) => [i.url, i]));
  const uit: unknown[] = [];
  const pers = rijen.filter((r) => r.bronnen.length >= 2);
  for (let s = 0; s < pers.length; s += 10) {
    uit.push(...await Promise.all(pers.slice(s, s + 10).map(async (r) => {
      const its = r.bronnen.map((b) => ({ ...(items.get(b.url) ?? { url: b.url, bronId: b.bron_naam, bronNaam: b.bron_naam, regime: "pers", groep: "fr_pers", taal: "fr", land: "FR", samenvatting: "", gepubliceerdOp: "2026-12-01T00:00:00Z" }), titel: b.originele_kop }) as BronItem);
      const k = await controleerBronnen([{ sleutel: r.bericht_id, items: its }], [], client, () => true);
      const id = (u: string) => r.bronnen.find((b) => b.url === u)!.id;
      return { m: r.bericht_id.slice(0, 8), groepen: k.clusters.map((c) => c.items.map((i) => id(i.url))), alle: r.bronnen.map((b) => b.id), terugval: k.terugval, fout: k.fout };
    })));
  }
  await bewaar("oud", uit);
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const deel = new URL(req.url).searchParams.get("deel");
  const client = maakModelClient(120_000);
  if (!client || (deel !== "oud" && deel !== "ronde")) return Response.json({ fout: "deel ontbreekt" }, { status: 400 });
  after(async () => { try { await (deel === "oud" ? oud(client) : ronde(client, Number(new URL(req.url).searchParams.get("vanaf") || 0))); } catch (e) { await bewaar(`${deel}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: deel });
}

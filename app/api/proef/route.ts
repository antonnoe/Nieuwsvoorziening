// ALLEEN op de testtak, nooit samenvoegen met main. Generale repetitie: leest echt, schrijft niets behalve het verslag in nv_proef.
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { maakModelClient, haalJson, type ModelAanroep, type ModelClient } from "@/lib/motor/ai";
import { controleerBronnen } from "@/lib/motor/bronnencontrole";
import { draaiOogst } from "@/lib/motor/motor";
import { maakOpslag, type Opslag } from "@/lib/motor/opslag";
import { voorzeefOordeel } from "@/lib/motor/voorzeef";
import { controleerFeiten } from "@/lib/motor/feitencontrole";
import { bouwInvoer } from "@/lib/motor/synthese";
import { verrijkMetArtikelen } from "@/lib/motor/artikel";
import { clusterUitBericht } from "@/lib/motor/motor";
import type { BronItem, Synthese } from "@/lib/motor/types";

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
  await bewaar(`v4-ruw-${vanaf}`, { aantallen: r.aantallen, stappen: r.stappen, fouten: r.fouten, tegengehouden, berichten: uit.map((u) => ({ ...u, invoer: undefined })) });
}

async function oud(client0: ModelClient, naam: string, model: string) {
  const client: ModelClient = { tekst: (a) => client0.tekst({ ...a, model }) };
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
  await bewaar(naam, uit); await bewaar(`${naam}-kosten`, client0.verbruikPerLabel);
}


async function zeef(client: ModelClient) {
  const sinds = new Date(Date.now() - 21 * 864e5).toISOString();
  type R = { url: string; bron_id: string; bron_naam: string; regime: string; groep: string; taal: string; land: string; titel: string; samenvatting: string; gepubliceerd_op: string; verwerkt_op: string; verwerking: string; bericht_id: string | null };
  const rijen: R[] = [];
  for (let o = 0; ; o += 1000) { const d = await lees(`nv_bron_items?verwerkt_op=gte.${encodeURIComponent(sinds)}&verwerking=in.(concept,gepubliceerd,te_weinig_inhoud,geblokkeerd)&order=verwerkt_op,url&limit=1000&offset=${o}`); rijen.push(...d); if (d.length < 1000) break; }
  const g = new Map<string, R[]>();
  for (const r of rijen) { const k = r.bericht_id ?? r.verwerkt_op; g.set(k, [...(g.get(k) ?? []), r]); }
  const uit: unknown[] = []; const l = [...g.entries()];
  for (let s = 0; s < l.length; s += 15) uit.push(...await Promise.all(l.slice(s, s + 15).map(async ([k, rs]) => {
    const items = rs.map((r) => ({ url: r.url, bronId: r.bron_id, bronNaam: r.bron_naam, regime: r.regime, groep: r.groep, taal: r.taal, land: r.land, titel: r.titel, samenvatting: r.samenvatting, gepubliceerdOp: r.gepubliceerd_op })) as BronItem[];
    const o = await voorzeefOordeel({ sleutel: k, items }, client).catch((e) => ({ fout: String(e).slice(0, 100) }));
    return { k, v: rs[0].verwerking, b: rs[0].bericht_id, nb: new Set(rs.map((r) => r.bron_id)).size, t: rs[0].titel.slice(0, 90), o };
  })));
  await bewaar("voorzeef", uit); await bewaar("voorzeef-kosten", client.verbruikPerLabel);
}

// Berichten met een bekende ernstige fout (oordeel Opus 30-12-2026, nagelezen). "zin" wordt als alinea teruggezet in de eindversie; zonder zin staat de fout er nog in.
const GEVALLEN: { rij: string; id: string; zin?: string; kop?: string; sam?: string }[] = [
  { rij: "ronde-ruw", id: "2eabb865" }, { rij: "ronde-ruw", id: "7bbbc242" }, { rij: "ronde-ruw", id: "20da28bd" }, { rij: "v2-ruw-14", id: "79ccae62" },
  { rij: "v3-ruw-14", id: "bbd69651", zin: "Heb je drie of meer kinderen, of heb je kinderen minstens negen jaar opgevoed vóór hun zestiende verjaardag, dan houd je recht op de opslag van 10 procent." },
  { rij: "v3-ruw-14", id: "09a1026c", zin: "Wie een kuur in Frankrijk overweegt, houdt tot het advies van de Haute Autorité de santé dezelfde vergoeding." },
  { rij: "v3-ruw-14", id: "6dc8877c", kop: "Lecornu ontloopt val na akkoord met RN over begroting" },
  { rij: "v3-ruw-7", id: "03839fb4", zin: "Het Franse parlement stemde in met een eenmalige vervroegde opname van maximaal 7.500 euro." },
  { rij: "v3-ruw-0", id: "3a132a24", zin: "Faustine Bollaert, in 2025 de eerste vrouw op de hoogste plek, is nu negende." },
  { rij: "v3-ruw-0", id: "c210038d", sam: " Een piek wordt verwacht in januari." },
  { rij: "v3-ruw-0", id: "3dc84d13", zin: "Op zaterdagavond kwamen windstoten lokaal tot 100 km/u, van het zuiden van Bretagne tot Aquitaine en in Normandië. Aan de Vendeese kust bij Les Sables-d'Olonne rukte de brandweer op zaterdag dertien keer uit." },
];
async function feiten(client: ModelClient) {
  const opslag = maakOpslag()!;
  const ruw = new Map(((await lees("nv_proef?naam=like.*-ruw*&select=naam,uitslag")) as { naam: string; uitslag: { berichten: { id: string; soort: string; bericht: Record<string, unknown> }[] } }[]).map((r) => [r.naam, r.uitslag.berichten]));
  const uit = await Promise.all(GEVALLEN.map(async (g) => {
    try {
      const m = ruw.get(g.rij)!.find((x) => x.id.startsWith(g.id))!;
      const b = { ...m.bericht } as Record<string, any>;
      const bron = b.bronnen?.length ? { ...b, id: m.id, regime: "pers" } : await opslag.bericht(m.id);
      const c = clusterUitBericht(bron as never);
      const bekend = new Map((await opslag.radarItemsPerUrl(c.items.map((i) => i.url))).map((i) => [i.url, i.samenvatting]));
      for (const i of c.items) i.samenvatting = bekend.get(i.url) || i.samenvatting;
      await verrijkMetArtikelen(c);
      if (g.kop) b.kop = g.kop;
      if (g.sam) b.samenvatting += g.sam;
      if (g.zin) { const a = String(b.tekst).split(/\n\s*\n/); a.splice(Math.max(1, a.length - 1), 0, g.zin); b.tekst = a.join("\n\n"); }
      const met = async (model: string) => controleerFeiten(b as unknown as Synthese, c, { tekst: (a) => client.tekst({ ...a, model, label: `feiten-${model}` }) }, bouwInvoer(c)).catch((e) => String(e).slice(0, 150));
      const [opus, s1, s2] = await Promise.all([met("claude-opus-5-6"), met("claude-sonnet-5-6"), met("claude-sonnet-5-6")]);
      return { ...g, tekst: b.tekst, kopNu: b.kop, samNu: b.samenvatting, artikelen: c.items.filter((i) => i.artikelTekst).length, bronnen: c.items.length, opus, s1, s2 };
    } catch (e) { return { ...g, fout: String(e).slice(0, 200) }; }
  }));
  await bewaar("feiten-sonnet", uit); await bewaar("feiten-sonnet-kosten", client.verbruikPerLabel);
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV === "production") return Response.json({ fout: "alleen in de testomgeving" }, { status: 404 });
  const q = new URL(req.url).searchParams, deel = q.get("deel") ?? "";
  const client = maakModelClient(120_000);
  const doe: Record<string, () => Promise<void>> = {
    haiku1: () => oud(client!, "oud-haiku1", "claude-haiku-5-5"), haiku2: () => oud(client!, "oud-haiku2", "claude-haiku-5-5"),
    zeef: () => zeef(client!), feiten: () => feiten(client!), ronde: () => ronde(client!, Number(q.get("vanaf") || 0)),
  };
  if (!client || !doe[deel]) return Response.json({ fout: "deel ontbreekt" }, { status: 400 });
  after(async () => { try { await doe[deel](); } catch (e) { await bewaar(`${deel}-fout`, String(e instanceof Error ? e.stack : e).slice(0, 1500)); } });
  return Response.json({ gestart: deel });
}

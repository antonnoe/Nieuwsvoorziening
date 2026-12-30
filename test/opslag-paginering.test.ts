// Betrouwbaar lezen (03-12-2026): PostgREST geeft hooguit 1000 rijen per aanvraag; een `limit=2000` werd stil afgekapt, waardoor de items van
// de tip "taxe foncière verhoogd in 2027" (26 en 27-11) niet meer gevonden werden. Nep-Supabase die net zo afkapt, geen netwerk.
import test from "node:test";
import assert from "node:assert/strict";
import { SupabaseOpslag } from "../lib/motor/opslag";
import { koppelBronnen, laadKoppelGegevens, persVensterSinds, SYSTEEM_RADAR_PERSKEUZE, SYSTEEM_RADAR_ZOEKTERMEN, type KoppelContext } from "../lib/motor/radar";
import { maakBerichtUitTip, MELDING_PERSBRONNEN_WEG } from "../lib/redactie-maak-bericht";
import type { ModelClient } from "../lib/motor/ai";

const NU = Date.parse("2026-12-03T09:00:00.000Z");
const ID = "b7f87679-0000-4000-8000-000000000001";
type R = Record<string, unknown>;
const rij = (bron: string, naam: string, url: string, datum: string, titel: string, sam = ""): R =>
  ({ id: url, url, bron_id: bron, bron_naam: naam, regime: "pers", groep: "fr_pers", taal: "fr", land: "FR", titel, samenvatting: sam, gepubliceerd_op: datum });

const MIDI = rij("midilibre", "Midi Libre", "https://midilibre.test/a", "2026-11-26T08:00:00.000Z", "Taxe foncière : les propriétaires doivent s'attendre à une hausse", "La revalorisation de la taxe foncière.");
const SUD = rij("sudouest", "Sud Ouest", "https://sudouest.test/a", "2026-11-27T08:00:00.000Z", "Taxe foncière 2027 : elle augmentera d'au moins 3,2 % selon l'Insee", "La taxe foncière augmentera.");
const FIG = rij("lefigaro", "Le Figaro", "https://lefigaro.test/a", "2026-11-27T09:00:00.000Z", "Taxe foncière : la hausse confirmée pour les propriétaires", "La taxe foncière augmente.");
// 1500 nieuwere items (1 december, ander onderwerp): de nieuwste 1000 liggen allemaal na de items van de tip.
const VULLING: R[] = Array.from({ length: 1500 }, (_, n) => rij(`bron${n % 7}`, `Bron ${n % 7}`, `https://v.test/${n}`, new Date(Date.parse("2026-12-01T00:00:00.000Z") + n * 60_000).toISOString(), `Voetbal uitslag ${n}`));
const TABEL: R[] = [MIDI, SUD, FIG, ...VULLING];

/** Nep-PostgREST: filtert op gepubliceerd_op en url, sorteert, past offset toe en kapt af op 1000 rijen, zoals Supabase. */
function nepSupabase(opslagTip: R) {
  const verzoeken: string[] = [];
  const fetchFn = (async (u: string) => {
    const url = new URL(u);
    const tabel = url.pathname.split("/").pop()!;
    verzoeken.push(`${tabel}?${url.searchParams.toString()}`);
    let rijen: R[] = [];
    if (tabel === "nv_radar") rijen = [opslagTip];
    if (tabel === "nv_bron_items") {
      rijen = TABEL.filter((r) => String(r.regime) === (url.searchParams.get("regime")?.replace("eq.", "") ?? String(r.regime)));
      for (const g of url.searchParams.getAll("gepubliceerd_op")) {
        if (g.startsWith("gte.")) rijen = rijen.filter((r) => String(r.gepubliceerd_op) >= g.slice(4));
        if (g.startsWith("lt.")) rijen = rijen.filter((r) => String(r.gepubliceerd_op) < g.slice(3));
      }
      const inUrl = url.searchParams.get("url");
      if (inUrl?.startsWith("in.(")) {
        const set = new Set([...inUrl.slice(4, -1).matchAll(/"([^"]*)"/g)].map((m) => m[1]));
        rijen = rijen.filter((r) => set.has(String(r.url)));
      }
      rijen = [...rijen].sort((a, b) => String(b.gepubliceerd_op).localeCompare(String(a.gepubliceerd_op)));
    }
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Math.min(1000, Number(url.searchParams.get("limit") ?? 1000));
    return new Response(JSON.stringify(rijen.slice(offset, offset + limit)), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { opslag: new SupabaseOpslag("https://nep.test", "geheim", fetchFn), verzoeken };
}
const tipRij = (extra: R = {}): R => ({
  id: ID, signaal_url: "https://x.test/tip", signaal_datum: "2026-11-27T10:00:00.000Z", werktitel: "taxe foncière verhoogd in 2027", categorie: "Belastingen",
  relevantie: "Raakt huiseigenaren.", status: "klaar voor redactie", primaire_bron: null, bericht_id: null, beoordeeld_op: "2026-12-01T10:00:00.000Z", besluit: null, besluit_op: null, ...extra,
});

test("radarPersItems: meer dan 1000 items in het venster komen allemaal binnen, ook de oudste", async () => {
  const { opslag, verzoeken } = nepSupabase(tipRij());
  const items = await opslag.radarPersItems("2026-11-22T00:00:00.000Z");
  assert.equal(items.length, 1503);
  assert.ok(items.some((i) => i.url === MIDI.url) && items.some((i) => i.url === SUD.url));
  assert.ok(verzoeken.length >= 2);
});

test("radarItemsPerUrl: de items van een tip per url, zonder venster", async () => {
  const { opslag } = nepSupabase(tipRij());
  const items = await opslag.radarItemsPerUrl([String(SUD.url), String(MIDI.url), "https://onbekend.test/x"]);
  assert.deepEqual(items.map((i) => i.url).sort(), [String(MIDI.url), String(SUD.url)].sort());
});

test("een limit boven 1000 wordt gepagineerd, niet stil afgekapt", async () => {
  const { opslag } = nepSupabase(tipRij());
  const lees = (opslag as unknown as { lees(p: string): Promise<R[]> }).lees.bind(opslag);
  const rijen = await lees("nv_bron_items?regime=eq.pers&order=gepubliceerd_op.desc&limit=2000");
  assert.equal(rijen.length, 1503);
});

test("koppeling: met 1500 nieuwere items vindt de koppeling toch Sud Ouest en Midi Libre", async () => {
  const { opslag } = nepSupabase(tipRij());
  const sinds = persVensterSinds("2026-11-27T10:00:00.000Z", NU);
  const gegevens = await laadKoppelGegevens(opslag, NU, sinds);
  assert.ok(gegevens.pers.some((i) => i.url === SUD.url) && gegevens.pers.some((i) => i.url === MIDI.url));
  const idVan = (user: string, deel: string) => user.split("\n").find((r) => r.includes(deel))!.split(" | ")[0];
  const client: ModelClient = {
    async tekst(a) {
      if (a.system === SYSTEEM_RADAR_ZOEKTERMEN) return JSON.stringify({ zoektermen: ["taxe foncière"] });
      if (a.system === SYSTEEM_RADAR_PERSKEUZE) return JSON.stringify({ ids: [idVan(a.user, "3,2 %"), idVan(a.user, "doivent s'attendre"), idVan(a.user, "la hausse confirmée")] });
      return '{"id": null}';
    },
  };
  const ctx: KoppelContext = { client, ...gegevens, klaar: () => false, budget: { bevestig: 3, bronkeuze: 1, perskeuze: 3 }, gebruikt: { bevestig: 0, bronkeuze: 0, perskeuze: 0 } };
  const k = await koppelBronnen({ werktitel: "taxe foncière verhoogd in 2027", zoektermen: [], persSinds: sinds }, ctx);
  assert.deepEqual(k.pers.map((i) => i.bronNaam).sort(), ["Le Figaro", "Midi Libre", "Sud Ouest"]);
});

test("Maak bericht: persbronnen van de tip die ouder zijn dan de nieuwste 1000 items geven niet 'niet meer beschikbaar'", async () => {
  const bron = [{ naam: "Sud Ouest", url: SUD.url, datum: SUD.gepubliceerd_op }, { naam: "Midi Libre", url: MIDI.url, datum: MIDI.gepubliceerd_op }, { naam: "Le Figaro", url: FIG.url, datum: FIG.gepubliceerd_op }];
  const { opslag } = nepSupabase(tipRij({ status: "klaar voor redactie", primaire_bron: { persbronnen: bron } }));
  const client: ModelClient = { async tekst() { return "geen json"; } };
  const u = await maakBerichtUitTip({ opslag, client, fetchFn: (async () => { throw new Error("geen net"); }) as unknown as typeof fetch, nu: NU, peil: [], generator: null }, ID);
  assert.notEqual((u as { melding?: string }).melding, MELDING_PERSBRONNEN_WEG);
});

// Filter "Digitale veiligheid" (30-12-2026).
import test from "node:test";
import assert from "node:assert/strict";
import { leesSynthese, SYSTEEM_SYNTHESE } from "../lib/motor/synthese";
import { publiekBericht } from "../lib/motor/api";
import { GeheugenOpslag, SupabaseOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import { heeftDigitaal, laadVoorpagina } from "../lib/site";

const tekst = Array(60).fill("woord").join(" ");
const synth = (x: object) => leesSynthese(JSON.stringify({ publiceren: true, kop: "Kop", samenvatting: "S", tekst, categorie: "algemeen", relevantie: 80, ...x }))!;
const b = (id: string, o: Partial<OpgeslagenBericht> = {}): OpgeslagenBericht => ({
  id, kop: id, samenvatting: "S", tekst: "T", categorie: "algemeen", score: 70, regime: "pers", status: "gepubliceerd", blokkadeRedenen: [], beeldUrl: null,
  gepubliceerdOp: new Date().toISOString(), peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: [], ...o,
});

test("synthese: digitaal alleen true als het model dat zegt", () => {
  assert.equal(synth({ digitaal: true }).digitaal, true);
  assert.equal(synth({ digitaal: "true" }).digitaal, true);
  assert.equal(synth({ digitaal: false }).digitaal, false);
  assert.equal(synth({}).digitaal, false);
  assert.ok(SYSTEEM_SYNTHESE.includes('"digitaal":false') && SYSTEEM_SYNTHESE.includes("contant geld"));
});

test("filter: over rubrieken heen, nooit weggehaalde berichten; de rubriek van een bericht blijft", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(b("kadaster", { digitaal: true }), b("boetes", { digitaal: true, categorie: "reizen en verkeer" }), b("weer"), b("weg", { digitaal: true, redactie: "weg" }));
  assert.deepEqual((await o.berichten({ digitaal: true, limiet: 10 })).map((x) => x.id).sort(), ["boetes", "kadaster"]);
  assert.equal((await o.berichten({ categorie: "reizen en verkeer", limiet: 10 }))[0].id, "boetes");
  const v = await laadVoorpagina({ digitaal: true, pagina: 1, opslag: o });
  assert.equal([v.uitgelicht, ...v.kaarten].length, 2);
  assert.equal((await laadVoorpagina({ pagina: 1, opslag: o })).kaarten.length, 2);
});

test("knop: verdwijnt als er 30 dagen niets is, en bij een storing", async () => {
  const o = new GeheugenOpslag();
  assert.equal(await heeftDigitaal(o), false);
  o.berichtenLijst.push(b("oud", { digitaal: true, gepubliceerdOp: new Date(Date.now() - 31 * 86400_000).toISOString() }));
  assert.equal(await heeftDigitaal(o), false);
  o.berichtenLijst.push(b("nieuw", { digitaal: true }));
  assert.equal(await heeftDigitaal(o), true);
  assert.equal(await heeftDigitaal({ berichten: async () => { throw new Error("weg"); } } as never), false);
});

test("Supabase: filter in de vraag, veld gelezen, API-veld achteraan", async () => {
  const urls: string[] = [];
  const rij = { id: "x", kop: "k", categorie: "algemeen", status: "gepubliceerd", digitaal: true, gepubliceerd_op: new Date().toISOString() };
  const o = new SupabaseOpslag("https://p.supabase.co", "k", (async (u: string) => { urls.push(String(u)); return new Response(JSON.stringify([rij])); }) as unknown as typeof fetch);
  const l = await o.berichten({ digitaal: true, limiet: 5 });
  assert.ok(urls[0].includes("&digitaal=eq.true"));
  await o.berichten({ limiet: 5 });
  assert.ok(!urls[1].includes("digitaal"));
  const p = publiekBericht(l[0], false);
  assert.equal(p.digitaal, true);
  assert.equal(Object.keys(p).at(-1), "digitaal");
});

// Borging 30-12-2026: niets komt op "gepubliceerd" zonder geslaagde controle van precies die tekst. Faalt een test hier omdat er een nieuwe plek bij komt:
// laat die plek via feitenMetVerbetering of feitenVoorPlaatsen gaan, en zet haar pas daarna in de lijst.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { ModelClient } from "../lib/motor/ai";
import { laadConfig, REGELVERSIE } from "../lib/motor/config";
import { controleStand, isGekeurd, keurmerk, ONGECONTROLEERD } from "../lib/motor/keuring";
import { GeheugenOpslag, SupabaseOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import { herschrijfBerichten } from "../lib/motor/motor";
import { herschrijfGemarkeerd } from "../lib/motor/verzamel";
import { voerActieUit } from "../lib/redactie-acties";
import { beeldAntwoord } from "./helpers";

const ID = (n: number) => `${String(n).padStart(8, "0")}-1111-1111-1111-111111111111`;
const alinea = "De afvalophaal in Marseille ligt sinds maandag stil door een staking van de vuilnismensen en op straat stapelen de zakken zich op in de drukke wijken bij de haven. ";
const tekst = `${alinea.repeat(3).trim()}\n\n${alinea.trim()}`;
const b = (n: number, o: Partial<OpgeslagenBericht> = {}): OpgeslagenBericht => ({
  id: ID(n), soort: "pers", kop: "Vuilnisstaking in Marseille", samenvatting: "De vuilnisophaal in Marseille ligt stil door een staking.", tekst, categorie: "algemeen", score: 80, regime: "pers", status: "concept",
  blokkadeRedenen: [], portemonnee: false, signaal: null, signaalBeoordeeld: true, beeldUrl: "https://nieuws.infofrankrijk.com/illustraties/verkeer-tolpoort-fr.svg", beeldCredit: { bron: "Illustratie", maker: "Communities Abroad", keuze: "model" },
  peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: ["Krant A", "Krant B", "Krant C"].map((naam, i) => ({ naam, origineleKop: "Grève des éboueurs à Marseille", datum: "2026-12-30T08:00:00.000Z", url: `https://${"abc"[i]}.test/${n}` })),
  gepubliceerdOp: new Date(Date.now() - 3600_000).toISOString(), regelversie: ONGECONTROLEERD, ...o,
} as OpgeslagenBericht);
const nieuw = JSON.stringify({ publiceren: true, kop: "Vuilnisstaking legt Marseille lam", samenvatting: "De vuilnisophaal in Marseille ligt stil door een staking en de afvalbergen groeien.", tekst, categorie: "algemeen", relevantie: 80 });
const SCHOON = '{"fouten":[],"vreemde_bronnen":[]}', FOUT = '{"fouten":[{"citaat":"sinds maandag","ernst":"ernstig","uitleg":"de bron zegt dinsdag"}],"vreemde_bronnen":[]}';
function model(controle: string) {
  const labels: string[] = [];
  const client: ModelClient = { async tekst(a) { const l = a.label!.replace(/^.*:/, ""); labels.push(l); return beeldAntwoord(a, ["algemeen-functie-bouwvakker-fr"]) ?? (l === "feitencontrole" ? controle : nieuw); } };
  return { client, labels };
}
const geenNet = (async () => { throw new Error("geen netwerk"); }) as unknown as typeof fetch;

test("wie mag het keurmerk uitgeven, en wie schrijft een geplaatst bericht: een nieuwe plek laat deze test falen", () => {
  const bestanden = (map: string): string[] => readdirSync(map).flatMap((n) => { const p = join(map, n); return statSync(p).isDirectory() ? bestanden(p) : /\.tsx?$/.test(p) ? [p] : []; });
  const bron = [...bestanden("lib"), ...bestanden("app")].map((p) => ({ p, t: readFileSync(p, "utf8") }));
  const tel = (re: RegExp) => Object.fromEntries(bron.flatMap(({ p, t }) => { const n = (t.match(re) ?? []).length; return n ? [[p, n]] : []; }));
  assert.deepEqual(tel(/(?<!function )\bkeurmerk\(/g), { "lib/motor/keuring.ts": 1, "lib/motor/motor.ts": 1, "lib/redactie-feiten.ts": 1 });
  assert.deepEqual(tel(/\bkeurVanBewijs\(/g), { "lib/redactie-feiten.ts": 1 });
  assert.deepEqual(tel(/\.(?:slaBerichtOp|werkBerichtBij|zetStatus)\(/g), { "lib/motor/motor.ts": 3, "lib/redactie-acties.ts": 1, "lib/redactie-feiten.ts": 2, "lib/redactie-maak-bericht.ts": 1, "app/api/redactie/route.ts": 1 });
  // Alleen de opslag praat met de tabel zelf.
  assert.deepEqual(bron.filter(({ t }) => /nv_berichten\?|["'`]nv_berichten["'`]/.test(t)).map((x) => x.p), ["lib/motor/opslag.ts"]);
});
test("opslag (geheugen en Supabase): plaatsen zonder keurmerk, met een nagemaakt of met dat van een andere tekst geeft een fout en schrijft niets", async () => {
  const ander = keurmerk({ kop: "x", samenvatting: "y", tekst: "z" });
  const nagemaakt = { afdruk: keurmerk(b(1)).afdruk };
  let geschreven = 0;
  const sb = new SupabaseOpslag("https://p.supabase.co", "sleutel", (async (_u: string, i?: RequestInit) => { if (i?.method && i.method !== "GET") geschreven += 1; return new Response(JSON.stringify([{ kop: b(1).kop, samenvatting: b(1).samenvatting, tekst }])); }) as unknown as typeof fetch);
  const g = new GeheugenOpslag();
  g.berichtenLijst.push(b(1));
  for (const o of [g, sb]) for (const k of [undefined, ander, nagemaakt]) {
    await assert.rejects(o.slaBerichtOp({ ...b(1), sleutel: "s", status: "gepubliceerd" }, k), /controles niet doorstaan/);
    await assert.rejects(o.werkBerichtBij(ID(1), { ...b(1), portemonnee: false, status: "gepubliceerd" }, k), /controles niet doorstaan/);
    await assert.rejects(o.zetStatus(ID(1), "gepubliceerd", k as never), /controles niet doorstaan/);
  }
  assert.equal(geschreven, 0);
  assert.equal(g.berichtenLijst[0].status, "concept");
  await g.zetStatus(ID(1), "gepubliceerd", keurmerk(b(1)));
  assert.deepEqual([g.berichtenLijst[0].status, g.berichtenLijst[0].regelversie], ["gepubliceerd", REGELVERSIE]);
  assert.ok(isGekeurd({ ...b(1), tekst: `${tekst}\n\nBron: Service-Public, bijgewerkt 30 december 2026.` }, keurmerk(b(1))), "de vaste bronregel hoort erbij");
});
test("een concept zonder bewijsmerk gaat bij Plaatsen altijd langs de controle, ook zonder de oude markering; na een aanpassing opnieuw", async () => {
  const o = new GeheugenOpslag(), plaats = (n: number, client: ModelClient) => voerActieUit(o, { rol: "redacteur", naam: "x" } as never, { actie: "plaats", id: ID(n), terug: "/redactie" }, geenNet, { client });
  o.berichtenLijst.push(b(1), b(2, { regelversie: REGELVERSIE }), b(3, { bronnen: b(3).bronnen.slice(0, 2) }));
  assert.equal((await plaats(1, model(FOUT).client)).ok, false);
  const gekeurd = model(SCHOON);
  await o.bewerkBericht(ID(2), { kop: "Door iemand aangepaste kop" });
  assert.equal(o.berichtenLijst[1].regelversie, ONGECONTROLEERD);
  assert.equal((await plaats(2, model(FOUT).client)).ok, false);
  assert.equal((await plaats(2, gekeurd.client)).ok, true);
  assert.equal(gekeurd.labels.filter((l) => l === "feitencontrole").length, 1);
  assert.equal((await plaats(3, model(SCHOON).client)).ok, false, "twee bronnen");
});
test("een weggehaald ongecontroleerd bericht terugzetten laat het meteen nakijken", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(b(1, { status: "gepubliceerd", redactie: "weg", regelversie: 2 }), b(2, { status: "gepubliceerd", redactie: "weg", regelversie: REGELVERSIE }));
  for (const n of [1, 2]) await voerActieUit(o, { rol: "redacteur", naam: "x" } as never, { actie: "terug", id: ID(n), terug: "/redactie" }, geenNet, {});
  assert.deepEqual(o.berichtenLijst.map((x) => x.regelversie), [0, REGELVERSIE]);
});
test("stand voor /api/status: alleen getallen; handmatig telt niet als ongecontroleerd, oud materiaal niet als te weinig bronnen", async () => {
  const twee = b(1).bronnen.slice(0, 2), live = { status: "gepubliceerd" as const };
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(b(1, { ...live, regelversie: 3 }), b(2, { ...live, regelversie: 2 }), b(3, { ...live, regelversie: 0 }), b(4, { ...live, regelversie: 2, handmatigOp: "2026-12-30T10:00:00Z" }), b(5, { ...live, regelversie: 0, redactie: "weg" }), b(6));
  assert.deepEqual(await o.controleStand(7), { dagen: 7, gepubliceerd: 4, ongecontroleerd: 2, minderDanDrieBronnen: 0, gemarkeerd: 1 });
  const s = controleStand([b(1, { bronnen: twee, gepubliceerdOp: "2026-12-30T08:36:00.000Z" }), b(2, { bronnen: twee, gepubliceerdOp: "2026-12-30T08:38:00.000Z" }), b(3, { bronnen: twee.slice(0, 1), regime: "overheid", gepubliceerdOp: "2026-12-30T09:00:00.000Z" })], 7);
  assert.equal(s.minderDanDrieBronnen, 1);
});

// ---- herschrijven in de verzamelronde ----
const gemarkeerd = (n: number, o: Partial<OpgeslagenBericht> = {}) => b(n, { status: "gepubliceerd", regelversie: 0, kop: `Oud ${n}`, ...o });
test("verzamel herschrijft gemarkeerde berichten met controle en nieuw beeld (niet bij redactie of getekend), logt het verbruik en telt niet als ronde", async () => {
  const o = new GeheugenOpslag();
  await o.slaRunOp({ gestartOp: "2026-12-30T15:00:00.000Z", droog: false, stappen: [], aantallen: {}, fouten: [] } as never);
  o.berichtenLijst.push(gemarkeerd(1), gemarkeerd(2, { beeldCredit: { bron: "Illustratie", maker: "x", keuze: "getekend" } }), b(3, { status: "gepubliceerd", regelversie: 2, kop: "Niet gemarkeerd" }));
  const m = model(SCHOON);
  const r = await herschrijfGemarkeerd(o, m.client, { fetchFn: geenNet });
  assert.deepEqual([r.gevonden, r.aantallen.herschreven, r.fouten], [2, 2, []]);
  assert.deepEqual(o.berichtenLijst.map((x) => [x.kop, x.regelversie]), [["Vuilnisstaking legt Marseille lam", 3], ["Vuilnisstaking legt Marseille lam", 3], ["Niet gemarkeerd", 2]]);
  assert.match(o.berichtenLijst[0].beeldUrl!, /bouwvakker/);
  assert.match(o.berichtenLijst[1].beeldUrl!, /tolpoort/);
  assert.equal(o.runs.length, 2);
  assert.ok((o.runs[1].stappen as { stap: string }[]).some((s) => s.stap === "verbruik"));
  assert.equal((await o.laatsteRun())!.gestartOp, "2026-12-30T15:00:00.000Z", "de tijd sinds de vorige ronde klopt nog");
  // Niets meer gemarkeerd: geen aanroep, geen regel.
  const leeg = model(SCHOON);
  assert.equal((await herschrijfGemarkeerd(o, leeg.client, { fetchFn: geenNet })).gevonden, 0);
  assert.deepEqual([leeg.labels.length, o.runs.length], [0, 2]);
});
test("faalt de controle, dan concept met reden; een modelfout laat het bericht gemarkeerd staan", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(gemarkeerd(1));
  await herschrijfGemarkeerd(o, model(FOUT).client, { fetchFn: geenNet });
  assert.deepEqual([o.berichtenLijst[0].status, o.berichtenLijst[0].regelversie], ["concept", ONGECONTROLEERD]);
  assert.match(o.berichtenLijst[0].blokkadeRedenen[0], /dinsdag/);
  const p = new GeheugenOpslag();
  p.berichtenLijst.push(gemarkeerd(1));
  const r = await herschrijfGemarkeerd(p, { async tekst() { throw new Error("overbelast"); } }, { fetchFn: geenNet });
  assert.deepEqual([p.berichtenLijst[0].status, p.berichtenLijst[0].regelversie, r.fouten.length], ["gepubliceerd", 0, 1]);
});
test("twee rondes tegelijk: elk bericht wordt door precies één herschreven; een vergeten claim vervalt na een half uur", async () => {
  const o = new GeheugenOpslag();
  for (let n = 1; n <= 6; n++) o.berichtenLijst.push(gemarkeerd(n));
  const m = model(SCHOON), basis = { opslag: o, client: m.client, cfg: laadConfig(), nu: Date.now(), max: 10, tijdOver: () => true, fetchFn: geenNet };
  const [x, y] = await Promise.all([herschrijfBerichten({ ...basis, tegelijk: 3, alleenGemarkeerd: true }), herschrijfBerichten(basis)]);
  assert.equal(x.aantallen.herschreven + y.aantallen.herschreven, 6);
  assert.equal(m.labels.filter((l) => l === "synthese").length, 6);
  const min = Math.floor(Date.now() / 60_000);
  o.berichtenLijst.push(gemarkeerd(7, { regelversie: -min }), gemarkeerd(8, { regelversie: -(min - 31) }));
  assert.deepEqual((await o.teHerschrijven("2020-01-01", 1, 10)).map((q) => q.id), [ID(8)]);
});
test("Supabase: claimen is een vergelijk-en-zet in de database, en verzamelrondes tellen niet als laatste ronde", async () => {
  const log: { u: string; m?: string; body?: string }[] = [];
  const s = new SupabaseOpslag("https://p.supabase.co", "sleutel", (async (u: string, i?: RequestInit) => { log.push({ u: decodeURIComponent(String(u)), m: i?.method, body: String(i?.body ?? "") }); return new Response("[]"); }) as unknown as typeof fetch);
  assert.equal(await s.claimHerschrijven(ID(1), 0), false, "geen rij terug: een ander was eerder");
  assert.match(log[0].u, /regelversie=eq\.0&handmatig_op=is\.null/);
  assert.ok(JSON.parse(log[0].body!).regelversie < 0);
  await s.laatsteRun();
  assert.match(log[1].u, /aantallen->>verzamel=is\.null/);
  await s.teHerschrijven("2026-12-29T00:00:00Z", 1, 5);
  assert.match(log[2].u, /regelversie\.gt\.0,regelversie\.lt\.1/);
});

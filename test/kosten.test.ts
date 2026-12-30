// Kosten van de motor omlaag (30-12-2026): labels, prompt cache, minder dure controles, vier rondes met een lang gat, en de vormfout in de verbeterronde.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kosten, maakModelClientVan, metLabel, type ModelAanroep, type ModelClient } from "../lib/motor/ai";
import { controleerBronnen } from "../lib/motor/bronnencontrole";
import { aantalBronnen, clusterItems } from "../lib/motor/cluster";
import { laadConfig } from "../lib/motor/config";
import { FEITEN_OPEN } from "../lib/motor/feitencontrole";
import { draaiOogst, gatFactor, poortMetHerkansing } from "../lib/motor/motor";
import { GeheugenOpslag } from "../lib/motor/opslag";
import { kwaliteitsPoort } from "../lib/motor/poort";
import { verzamel } from "../lib/motor/verzamel";
import type { BronItem, Cluster, Synthese } from "../lib/motor/types";
import { bron, item, rss } from "./helpers";

const uur = 3600_000;
const nep = (f: (a: ModelAanroep) => string) => {
  const a: ModelAanroep[] = [];
  return { a, tekst: async (x: ModelAanroep) => { a.push(x); return f(x); } } as ModelClient & { a: ModelAanroep[] };
};

test("client: label, prompt cache en dollars per stap", async () => {
  const p: Record<string, any>[] = [];
  const cl = maakModelClientVan({ messages: { async create(x) { p.push(x); return { content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", usage: { input_tokens: 100, output_tokens: 10, cache_creation_input_tokens: p.length === 1 ? 1000 : 0, cache_read_input_tokens: p.length === 1 ? 0 : 1000 } } as never; } } });
  const vraag = { model: "claude-opus-5-6", system: "S", user: "bronnen|bericht", maxTokens: 10, bewaar: 7, label: "feitencontrole" };
  await cl.tekst(vraag);
  await metLabel(cl, "herschrijven").tekst(vraag);
  assert.deepEqual(p[0].messages[0].content, [{ type: "text", text: "bronnen", cache_control: { type: "ephemeral" } }, { type: "text", text: "|bericht" }]);
  assert.equal(p[0].system[0].text, "S");
  assert.deepEqual(cl.verbruik, { "claude-opus-5-6": { aanroepen: 2, in: 200, uit: 20, schrijf: 1000, lees: 1000 } });
  // (200 + 1000 * 1,25 + 1000 * 0,05) * 4 + 20 * 20, per miljoen
  assert.equal(kosten(cl.verbruik!).dollar, 0.0064);
  assert.deepEqual(cl.verbruikPerLabel, { feitencontrole: { aanroepen: 1, dollar: 0.0056 }, "herschrijven:feitencontrole": { aanroepen: 1, dollar: 0.0008 } });
  await cl.tekst({ model: "claude-haiku-5-5", system: "S", user: "u", maxTokens: 1 });
  assert.equal(p[2].messages[0].content, "u", "zonder bewaar verandert er niets aan de aanvraag");
});

// ---- Vormfout in de verbeterronde: bericht d4e34658 (btw op betaaltelevisie) viel van de site omdat na de laatste verbetering "in de bronnen" in de tekst stond.
const vul = "De btw op abonnementen voor betaaltelevisie gaat in Frankrijk omhoog, en aanbieders rekenen die verhoging vanaf januari door aan hun klanten thuis. ";
const s0 = { kop: "Betaaltelevisie wordt duurder", samenvatting: "Abonnementen worden duurder door een hogere btw.", tekst: `${vul.repeat(3)}\n\nHet tarief stijgt voor iedereen. ${vul}`, categorie: "algemeen", relevantie: 70, portemonnee: true, beeldZoekterm: "", beeldZoektermen: [] } as unknown as Synthese;
const c: Cluster = { sleutel: "x", items: ["a", "b", "c"].map((x) => item({ url: `https://${x}.test/1`, bronId: x, bronNaam: `Krant ${x}` })) };
const antw = (tekst: string) => JSON.stringify({ publiceren: true, kop: s0.kop, samenvatting: s0.samenvatting, tekst, categorie: "algemeen", relevantie: 70 });
const FOUT = '{"fouten":[{"citaat":"voor iedereen","ernst":"ernstig","uitleg":"alleen voor nieuwe klanten"}],"vreemde_bronnen":[]}', SCHOON = '{"fouten":[],"vreemde_bronnen":[]}';
const meta = s0.tekst.replace("voor iedereen", "voor nieuwe klanten, zo staat in de bronnen"), goed = s0.tekst.replace("voor iedereen", "voor nieuwe klanten");
const ronde = (oordelen: string[], teksten: string[]) => nep((a) => (a.label === "feitencontrole" ? oordelen.shift() ?? SCHOON : antw(teksten.length > 1 ? teksten.shift()! : teksten[0])));

test("een vormfout na de laatste feitenronde gaat met reden terug, wordt hersteld en opnieuw gecontroleerd", async () => {
  const m = ronde([FOUT, FOUT, SCHOON], [s0.tekst, meta, goed]);
  const r = await poortMetHerkansing(s0, c, m, laadConfig());
  assert.equal(r.uitslag.ok, true, r.uitslag.redenen.join(";"));
  assert.equal(kwaliteitsPoort(r.s, c, laadConfig()).ok, true);
  assert.match(m.a.filter((a) => a.label === "verbeteren")[2].user, /vormcontrole keurde[\s\S]*in de bronnen/);
  assert.equal(m.a.at(-1)!.label, "feitencontrole", "ook de herstelde versie gaat langs de feitencontrole");
});
test("blijft de vormfout staan, dan komt het bericht nooit op de site", async () => {
  const m = ronde([FOUT], [meta]);
  const r = await poortMetHerkansing(s0, c, m, laadConfig());
  assert.equal(r.uitslag.ok, false);
  assert.match(r.uitslag.redenen.join(), /praat over invoer/);
  assert.equal(m.a.filter((a) => a.label === "verbeteren").length, 3);
});
test("een voorstel krijgt geen dure vervolgstap, ook niet met een vormfout; die volgt bij Plaatsen", async () => {
  const m = ronde([], [goed]);
  const r = await poortMetHerkansing({ ...s0, tekst: meta }, c, m, laadConfig(), () => false);
  assert.deepEqual([r.uitslag.ok, r.uitslag.redenen, m.a.length], [true, [FEITEN_OPEN], 0]);
});

// ---- Bronnencontrole
const it = (b: string, titel: string, o: Partial<BronItem> = {}) => item({ url: `https://${b}.test/${titel.replace(/\W/g, "")}`, bronId: b, bronNaam: b, titel, samenvatting: titel, ...o });
const cl = (...items: BronItem[]): Cluster => ({ sleutel: "", items });
const drie = (x: Cluster) => aantalBronnen(x) >= (x.items.every((i) => i.regime === "overheid") ? 1 : 3);
const G = (n: number[]) => JSON.stringify({ groepen: n.length ? [{ onderwerp: "x", nummers: n }] : [] });

test("bronnencontrole: kansloos zonder aanroep, vooraf goedkoop, eerder afgekeurd niet opnieuw", async () => {
  const twee = cl(it("a", "Prix du gaz en hausse"), it("b", "Prix du gaz en hausse janvier"));
  const m0 = nep(() => G([1, 2]));
  assert.deepEqual([(await controleerBronnen([twee], [], m0, drie)).kansloos, m0.a.length], [1, 0]);

  const c3 = cl(it("a", "Prix du gaz"), it("b", "Loto du jour"), it("c", "Horoscope du jour"));
  const m1 = nep(() => G([]));
  const r1 = await controleerBronnen([c3], [], m1, drie);
  assert.deepEqual([r1.clusters.length, r1.voorafAf, m1.a.map((a) => a.label)], [0, 1, ["bronnencontrole_vooraf"]]);

  const m2 = nep(() => G([1, 2, 3]));
  assert.deepEqual([(await controleerBronnen([c3], [], m2, drie, { afgekeurd: r1.afgekeurd })).eerderAfgekeurd, m2.a.length], [1, 0]);
  // Komt er een artikel bij, dan wordt het onderwerp gewoon opnieuw beoordeeld.
  const r3 = await controleerBronnen([cl(...c3.items, it("d", "Prix du gaz, suite"))], [], nep(() => G([1, 2, 3, 4])), drie, { afgekeurd: r1.afgekeurd });
  assert.equal(r3.clusters.length, 1);
  // Het plafond geldt voor dure controles; wat erboven komt blijft open en wordt niet als afgekeurd onthouden.
  const rp = await controleerBronnen([c3], [], nep(() => G([1, 2, 3])), drie, undefined, 0);
  assert.deepEqual([rp.bovenPlafond, rp.clusters.length, rp.afgekeurd], [1, 0, []]);
  // Een storing van het goedkope model houdt niets tegen, en het laatste woord blijft bij het schrijfmodel.
  const m4 = nep((a) => (a.label === "bronnencontrole_vooraf" ? "stuk" : G([1, 2, 3])));
  assert.equal((await controleerBronnen([c3], [], m4, drie)).clusters.length, 1);
  assert.match(m4.a[1].model, /sonnet/);
});

// ---- Vier rondes per dag
const nu = Date.parse("2026-12-30T03:00:00Z");
const run = (uren: number) => ({ gestartOp: new Date(nu - uren * uur).toISOString(), droog: false, stappen: [], aantallen: {}, fouten: [] });

test("gatFactor: 1,5 bij het rooster van 6 uur, 3 na een uitgevallen ronde, nooit meer", () => {
  assert.deepEqual([4, 1, 6, 12, 40].map((u) => gatFactor(run(u).gestartOp, nu)), [1, 1, 1.5, 3, 3]);
  assert.equal(gatFactor(undefined, nu), 1);
});

test("clusteren: bij meer dan 150 items ziet het model ze allemaal, in overlappende lijsten van hooguit 120", async () => {
  const items = Array.from({ length: 300 }, (_, i) => it(`b${i}`, `kop${i} woord${i}`, { gepubliceerdOp: new Date(nu - i * 60_000).toISOString() }));
  const m = nep(() => '{"groepen":[]}');
  await clusterItems(items, m);
  assert.deepEqual(m.a.map((a) => a.user.split("\n").length), [120, 120, 120, 120]);
  assert.ok(m.a.at(-1)!.user.includes("kop299 "));
  const kort = nep(() => '{"groepen":[]}');
  await clusterItems(items.slice(0, 150), kort);
  assert.equal(kort.a.length, 1);
});

const onderwerpen = ["marseille éboueurs grève ordures", "carburant essence hausse station", "inondation Gard pluie", "retraite réforme trimestres", "sncf cheminots retard", "canicule chaleur orange", "arnaque téléphone démarchage", "aéroport contrôleurs annulés", "logement loyer encadrement", "électricité facture hiver", "douane colis taxe", "passeport mairie délai", "péage autoroute tarif", "vaccin grippe pharmacie"];
const tekst = "De afvalophaal in Marseille ligt sinds maandag stil door een staking van de vuilnismensen. Op straat stapelen de zakken zich op en het gemeentebestuur zoekt naar een oplossing met de vakbonden. Bewoners en toeristen in de havenstad merken het vooral in de drukke wijken bij de haven, waar de hoeveelheid afval snel toeneemt. Wie er verblijft, kan het best de aanwijzingen van de gemeente volgen.";
const synthese = JSON.stringify({ publiceren: true, kop: "Staking vuilnisophaal legt Marseille lam", samenvatting: "De vuilnisophaal in Marseille ligt stil door een staking en de afvalbergen groeien snel.", tekst, categorie: "algemeen", relevantie: 80 });
const antwoord = (a: ModelAanroep) => (a.label === "feitencontrole" ? SCHOON : a.system.includes("groepeert") ? '{"groepen":[]}' : a.system.startsWith("Je controleert of nieuwsartikelen") ? G([1, 2, 3]) : synthese);
const kranten = ["a", "b", "c"];
const bronnen = kranten.map((k) => bron({ id: k, naam: `Krant ${k}`, feed: `https://${k}.test/feed` }));
// De feeds bevatten alleen de laatste uren: ouder nieuws moet door het verzamelen al zijn bewaard.
const feed = (moment: number, lijst: string[]) => (async (u: string) => new Response(rss(lijst.map((t, n) => ({ titel: `${t} ${new URL(u).hostname[0]}`, url: `https://${new URL(u).hostname}/${t.replace(/\W/g, "")}`, datum: new Date(moment - uur - n * 60_000), omschrijving: t }))))) as unknown as typeof fetch;

async function ronde6(vorige: number) {
  const opslag = new GeheugenOpslag(), m = nep(antwoord);
  await opslag.slaRunOp(run(vorige) as never);
  const v = await verzamel(opslag, { nu: nu - 3 * uur, bronnen, fetchFn: feed(nu - 3 * uur, onderwerpen) });
  assert.equal(v.nieuw, 42);
  assert.equal(opslag.runs.length, 1, "verzamelen is geen ronde: de status en het gat blijven kloppen");
  const r = await draaiOogst({ opslag, client: m, nu, config: laadConfig(), bronnen, fetchFn: feed(nu, []), peil: [], generator: null });
  return { r, opslag };
}
test("een ronde pakt ook het nieuws dat de feeds al niet meer hebben, en mag na 6 uur meer schrijven dan na 4", async () => {
  const lang = await ronde6(6), gewoon = await ronde6(4);
  assert.equal(lang.r.aantallen.langGat, 1.5);
  assert.equal(lang.r.aantallen.kandidaten, 14);
  assert.equal(gewoon.r.aantallen.langGat, undefined);
  assert.equal(gewoon.r.aantallen.kandidaten, 10);
});
test("vercel.json: vier rondes, en verzamelen er middenin", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.deepEqual(crons, [{ path: "/api/cron/oogst", schedule: "0 3,9,15,21 * * *" }, { path: "/api/cron/verzamel", schedule: "0 0,6,12,18 * * *" }]);
});

test("zeker dubbel gaat niet langs de controle, maar een vreemd artikel laat een nieuw onderwerp niet verdwijnen", async () => {
  const K = "Prix du gaz : forte hausse au premier janvier";
  const maak = async (derde: string) => {
    const opslag = new GeheugenOpslag();
    opslag.berichtenLijst.push({ id: "1", kop: "Gas duurder", samenvatting: "", tekst: "", status: "gepubliceerd", gepubliceerdOp: new Date(nu - 2 * uur).toISOString(), bronnen: [{ naam: "x", origineleKop: K, datum: new Date(nu - 2 * uur).toISOString(), url: "https://x.test/1" }], blokkadeRedenen: [], beeldUrl: "x", peil: { raakt: [], mogelijkGewijzigd: [] }, regelversie: 3 } as never);
    await opslag.upsertItems([it("a", `${K} 2027`), it("b", `${K} en France`), it("c", derde)].map((i) => ({ ...i, gepubliceerdOp: new Date(nu - 3 * uur).toISOString() })));
    const cluster = (a: ModelAanroep) => (a.system.includes("groepeert") ? '{"groepen":[[1,2,3]]}' : antwoord(a));
    const m2 = nep(cluster);
    const r = await draaiOogst({ opslag, client: m2, nu, config: laadConfig(), bronnen, fetchFn: feed(nu, []), peil: [], generator: null });
    return { r, controles: m2.a.filter((a) => a.label?.startsWith("bronnencontrole")).length };
  };
  const dubbel = await maak(`${K} annoncé`);
  assert.deepEqual([dubbel.r.aantallen.zekerDubbel, dubbel.controles], [1, 0]);
  const vreemd = await maak("Tempête en Bretagne ce soir");
  assert.equal(vreemd.r.aantallen.zekerDubbel, 0);
  assert.ok(vreemd.controles > 0);
});

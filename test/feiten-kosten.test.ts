import test from "node:test";
import assert from "node:assert/strict";
import { kosten, maakModelClientVan, type ModelClient } from "../lib/motor/ai";
import { laadConfig } from "../lib/motor/config";
import { FEITEN_OPEN } from "../lib/motor/feitencontrole";
import { poortMetHerkansing } from "../lib/motor/motor";
import { GeheugenOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import type { Cluster, Synthese } from "../lib/motor/types";
import { voerActieUit } from "../lib/redactie-acties";
import { MELDING_FEITEN_FOUT, MELDING_FEITEN_NIET_GELUKT } from "../lib/redactie-feiten";
import { magTochPlaatsen } from "../lib/redactie-vandaag";
import { redenTekst } from "../lib/redactie";
import { item } from "./helpers";

const vul = "De Europese verordening tegen ontbossing geldt sinds woensdag voor grote bedrijven, en voor kleinere ondernemingen pas vanaf de zomer van volgend jaar. ";
const s0 = { kop: "Europese ontbossingswet gaat in", samenvatting: "De regels gelden nu voor grote bedrijven.", tekst: `${vul.repeat(3)}\n\nLeer is na protest van de lijst gehaald. ${vul}`, categorie: "algemeen", relevantie: 20, portemonnee: false, beeldZoekterm: "", beeldZoektermen: [] } as unknown as Synthese;
const c: Cluster = { sleutel: "x", items: [item({ url: "https://a.test/1" }), item({ url: "https://b.test/1", bronNaam: "Sud Ouest" }), item({ url: "https://c.test/1", bronNaam: "actu.fr" })] };
const beter = JSON.stringify({ publiceren: true, kop: s0.kop, samenvatting: s0.samenvatting, tekst: s0.tekst.replace("na protest", "ondanks protest"), categorie: "algemeen", relevantie: 10 });
const FOUT = '{"fouten":[{"citaat":"na protest","ernst":"ernstig","uitleg":"bron zegt ondanks"}],"vreemde_bronnen":[]}';
const SCHOON = '{"fouten":[],"vreemde_bronnen":[]}';
function nep(oordelen: string[]) {
  let n = 0;
  const client: ModelClient = { async tekst(a) { return a.system.includes("feitencontroleur") ? oordelen[Math.min(n++, oordelen.length - 1)] : beter; } };
  return { client, aantal: () => n };
}
const id = "00000000-0000-0000-0000-000000000001";
const concept = (o: Partial<OpgeslagenBericht> = {}) => ({
  id, soort: "pers", kop: s0.kop, samenvatting: s0.samenvatting, tekst: s0.tekst, categorie: "algemeen", score: 40, regime: "pers", status: "concept", blokkadeRedenen: [FEITEN_OPEN], portemonnee: false,
  beeldUrl: "https://nieuws.infofrankrijk.com/illustraties/x.svg", beeldCredit: null, peil: { raakt: [], mogelijkGewijzigd: [] }, regelversie: 2, gepubliceerdOp: "2026-12-30T10:00:00.000Z",
  bronnen: ["ici", "Sud Ouest", "actu.fr"].map((naam, i) => ({ naam, origineleKop: "Déforestation", datum: "2026-12-30T08:00:00.000Z", url: `https://${"abc"[i]}.test/1` })), ...o,
}) as OpgeslagenBericht;
const geenNet = (async () => { throw new Error("geen netwerk"); }) as unknown as typeof fetch;
const plaats = (o: GeheugenOpslag, client: ModelClient | null) => voerActieUit(o, { rol: "redacteur", naam: "x" } as never, { actie: "plaats", id, terug: "/redactie" }, geenNet, { client });

test("wat niet geplaatst wordt gaat niet langs het dure model, en is als zodanig gemerkt", async () => {
  const m = nep([SCHOON]);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig(), (s) => s.relevantie >= 50);
  assert.deepEqual([r.uitslag.ok, r.uitslag.redenen, m.aantal()], [true, [FEITEN_OPEN], 0]);
});
test("een ongecontroleerd concept blijft een voorstel; Plaatsen controleert, verbetert en plaatst", async () => {
  const o = new GeheugenOpslag(), m = nep([FOUT, SCHOON]);
  o.berichtenLijst.push(concept());
  assert.equal(magTochPlaatsen(o.berichtenLijst[0]), true);
  assert.equal(redenTekst(o.berichtenLijst[0]), "Te weinig van belang voor onze lezers.");
  assert.equal((await plaats(o, m.client)).ok, true);
  assert.deepEqual([o.berichtenLijst[0].status, o.berichtenLijst[0].blokkadeRedenen, m.aantal()], ["gepubliceerd", [], 2]);
  assert.match(o.berichtenLijst[0].tekst, /ondanks protest/);
});
test("blijft de fout of lukt de controle niet, dan wordt er niet geplaatst", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(concept());
  assert.equal((await plaats(o, null)).melding, MELDING_FEITEN_NIET_GELUKT);
  assert.equal((await plaats(o, nep(["geen json"]).client)).melding, MELDING_FEITEN_NIET_GELUKT);
  assert.equal(o.berichtenLijst[0].status, "concept");
  assert.equal((await plaats(o, nep([FOUT]).client)).melding, MELDING_FEITEN_FOUT);
  assert.equal(magTochPlaatsen(o.berichtenLijst[0]), false);
});
test("een tekst die een mens aanpaste wordt gecontroleerd maar nooit herschreven", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(concept({ handmatigOp: "2026-12-30T11:00:00.000Z" }));
  assert.match((await plaats(o, nep([FOUT]).client)).melding, /bron zegt ondanks/);
  assert.equal((await plaats(o, nep([SCHOON]).client)).ok, true);
  assert.equal(o.berichtenLijst[0].tekst, s0.tekst);
});
test("het verbruik wordt per model geteld en in dollars omgerekend", async () => {
  const cl = maakModelClientVan({ messages: { async create() { return { content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 100 } } as never; } } });
  await cl.tekst({ model: "claude-opus-5-6", system: "", user: "", maxTokens: 10 });
  await cl.tekst({ model: "claude-opus-5-6", system: "", user: "", maxTokens: 10 });
  assert.deepEqual(cl.verbruik, { "claude-opus-5-6": { aanroepen: 2, in: 2000, uit: 200 } });
  assert.deepEqual(kosten(cl.verbruik!), { dollar: 0.012, onbekend: [] });
  assert.deepEqual(kosten({ x: { aanroepen: 1, in: 1, uit: 1 } }), { dollar: 0, onbekend: ["x"] });
});

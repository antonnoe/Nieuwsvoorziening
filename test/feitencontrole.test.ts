import test from "node:test";
import assert from "node:assert/strict";
import { poortMetHerkansing } from "../lib/motor/motor";
import { laadConfig } from "../lib/motor/config";
import { leesFeiten } from "../lib/motor/feitencontrole";
import { item } from "./helpers";
import type { ModelClient } from "../lib/motor/ai";
import type { Cluster, Synthese } from "../lib/motor/types";

// Echte fout uit de proefronde van 30-12-2026: de bron zei "malgré" (ondanks), het bericht "na protest".
const zin = "Leer is na protest van milieuorganisaties van de lijst gehaald. ";
const vul = "De Europese verordening tegen ontbossing geldt sinds woensdag voor grote bedrijven, en voor kleinere ondernemingen pas vanaf de zomer van volgend jaar. ";
const s0 = { kop: "Europese ontbossingswet gaat in", samenvatting: "De regels gelden nu voor grote bedrijven.", tekst: `${vul.repeat(3)}\n\n${zin}${vul}`, categorie: "economie en ondernemen", relevantie: 70, portemonnee: true, beeldZoekterm: "", beeldZoektermen: [] } as unknown as Synthese;
const goed = { publiceren: true, kop: s0.kop, samenvatting: s0.samenvatting, tekst: s0.tekst.replace("na protest", "ondanks protest"), categorie: "algemeen", relevantie: 10 };
const c: Cluster = { sleutel: "x", items: [item({ url: "https://a.test/1", titel: "Déforestation: le cuir retiré malgré les ONG" }), item({ url: "https://b.test/1", bronNaam: "Sud Ouest" }), item({ url: "https://c.test/1", bronNaam: "actu.fr" })] };
const fout = (ernst: string) => JSON.stringify({ fouten: [{ citaat: "na protest", ernst, uitleg: "bron zegt ondanks protest" }], vreemde_bronnen: [] });
const schoon = '{"fouten":[],"vreemde_bronnen":[]}';

function nep(controle: string[], schrijf = JSON.stringify(goed)) {
  const users: string[] = []; let n = 0;
  const client: ModelClient = { async tekst(a) { if (a.system.includes("feitencontroleur")) { assert.match(a.model, /opus/); return controle[Math.min(n++, controle.length - 1)]; } users.push(a.user); return schrijf; } };
  return { client, users, aantal: () => n };
}

test("een ernstige fout wordt verbeterd en opnieuw gecontroleerd; relevantie en categorie blijven", async () => {
  const m = nep([fout("ernstig"), schoon]);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig());
  assert.equal(r.uitslag.ok, true, r.uitslag.redenen.join(";"));
  assert.match(r.s.tekst, /ondanks protest/);
  assert.equal(r.s.relevantie, 70);
  assert.match(m.users[0], /bron zegt ondanks protest/);
  assert.equal(m.aantal(), 2);
});
test("blijft er een ernstige fout, dan wordt het bericht niet geplaatst", async () => {
  const m = nep([fout("ernstig")]);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig());
  assert.equal(r.uitslag.ok, false);
  assert.match(r.uitslag.redenen[0], /^feitencontrole: /);
  assert.equal(m.aantal(), 3);
});
test("een klein punt wordt één keer verbeterd en houdt daarna niet tegen", async () => {
  const m = nep([fout("klein")]);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig());
  assert.equal(r.uitslag.ok, true);
  assert.equal(m.users.length, 1);
});
test("een vreemde bron of een mislukte controle laat niets door", async () => {
  const r = await poortMetHerkansing(s0, c, nep(['{"fouten":[],"vreemde_bronnen":[2]}']).client, laadConfig());
  assert.equal(r.uitslag.ok, false);
  await assert.rejects(poortMetHerkansing(s0, c, nep(["geen json"]).client, laadConfig()), /niet geplaatst/);
});
test("leesFeiten: onbekende ernst telt als ernstig, onbekend bronnummer is onbruikbaar", () => {
  assert.equal(leesFeiten('{"fouten":[{"citaat":"a","uitleg":"b"}],"vreemde_bronnen":[]}', 3)?.fouten[0].ernst, "ernstig");
  assert.equal(leesFeiten('{"fouten":[],"vreemde_bronnen":[4]}', 3), null);
  assert.equal(leesFeiten('{"publiceren":true}', 3), null);
});
import { kwaliteitsPoort } from "../lib/motor/poort";
test("poort: actu.fr als naam in de bronvermeldingszin is geen link, een echt webadres wel; 'volgens een bron' mag niet", () => {
  const t = (b: string) => kwaliteitsPoort({ ...s0, tekst: `${b} ${s0.tekst}` }, c, laadConfig()).redenen;
  assert.deepEqual(t("Sud Ouest en actu.fr melden dat de regels nu gelden."), []);
  assert.ok(t("Kijk op ameli.fr voor de regels.").some((r) => /link of domeinnaam/.test(r)));
  assert.ok(t("Volgens één bron gelden de regels nu.").some((r) => /praat over invoer/.test(r)));
});

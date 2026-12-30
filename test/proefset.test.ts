// De proefset zelf draait met echte modellen (npm run proefset); hier alleen dat hij heel is en streng beoordeelt.
import test from "node:test";
import assert from "node:assert/strict";
import { ILLUSTRATIES } from "../lib/motor/illustraties";
import { beoordeelBeeld, beoordeelTekst, draaiProefset, PROEFSET } from "../lib/proefset";
import type { ModelClient } from "../lib/motor/ai";

test("de vier foute berichten en de foute beelden staan erin; elk doelbeeld bestaat en is nooit het foute van toen", () => {
  assert.deepEqual(PROEFSET.teksten.map((t) => t.id), ["33c9ae92", "9b105a8e", "ab8739d6", "a082891d"]);
  for (const t of PROEFSET.teksten) {
    assert.ok(t.bronnen.length >= 3 && t.vindt.length && t.tekst.length > 500, t.id);
    for (const p of t.nietMeer) assert.match(`${t.kop}\n${t.samenvatting}\n${t.tekst}`, new RegExp(p, "i"), `${t.id}: de fout staat in de oude tekst`);
  }
  assert.ok(PROEFSET.beelden.length >= 25);
  const naam = new Map(ILLUSTRATIES.beelden.map((i) => [i.id, i.naam]));
  for (const b of PROEFSET.beelden) for (const id of b.goed) assert.ok(naam.has(id), id);
});
test("beoordeling: gemiste fout, geplaatst met vreemde bron en een fout die blijft staan tellen alle drie", () => {
  const [covid, prijzen] = PROEFSET.teksten;
  assert.ok(beoordeelTekst(covid, { fouten: [], vreemd: [] }, { s: covid, geplaatst: true }).length >= covid.vindt.length + covid.nietMeer.length);
  assert.deepEqual(beoordeelTekst(prijzen, { fouten: [{ citaat: "oude papieren invaliditeitskaarten", ernst: "ernstig", uitleg: "x" }], vreemd: [5] }, { s: prijzen, geplaatst: false }), []);
  assert.equal(beoordeelTekst(prijzen, { fouten: [{ citaat: "invaliditeitskaarten", ernst: "klein", uitleg: "x" }], vreemd: [] }, { s: prijzen, geplaatst: true }).length, 3);
  const zalm = PROEFSET.beelden[0];
  assert.deepEqual(beoordeelBeeld(zalm, zalm.goed[0], "model"), []);
  assert.equal(beoordeelBeeld(zalm, "algemeen-krantenstapel-fr", "neutraal").length, 1);
  assert.deepEqual(beoordeelBeeld({ ...zalm, neutraalMag: true }, "algemeen-krantenstapel-fr", "neutraal"), []);
  assert.equal(beoordeelBeeld({ ...zalm, neutraalMag: true }, "algemeen-krantenstapel-fr", "trefwoord").length, 1, "een modelfout is geen goede uitkomst");
});
test("een storing telt als niet gehaald", async () => {
  const stuk: ModelClient = { async tekst() { throw new Error("overbelast"); } };
  const uit = await draaiProefset(stuk, { fetchFn: (async () => { throw new Error("geen net"); }) as unknown as typeof fetch });
  assert.equal(uit.length, PROEFSET.teksten.length + PROEFSET.beelden.length);
  assert.ok(uit.every((u) => !u.ok));
});

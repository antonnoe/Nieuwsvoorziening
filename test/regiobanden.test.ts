import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ILLUSTRATIES, kiesIllustratie, modelKandidaten, illustratieMetId } from "../lib/motor/illustraties";
import { CATEGORIEEN } from "../lib/motor/types";

const banden = ILLUSTRATIES.beelden.filter((i) => i.id.startsWith("toerisme-regio-"));
// Andere banden (28-12-2026): Handige sites (scripts/illustraties/band_handige_sites.py), de feestbanners van het Winterdorp (feestbanners.py)
// en de paginabanden Verenigingen, Kalender, Over ons en Adverteren (band_paginas.py).
const overigeBanden = [
  "algemeen-handige-sites-nl",
  "toerisme-winterdorp-kerst-nl",
  "toerisme-winterdorp-nieuwjaar-nl",
  "toerisme-verenigingen-feest-nl",
  "toerisme-kalender-dorpsplein-nl",
  "algemeen-over-ons-brug-nl",
  "algemeen-adverteren-straat-nl",
];
const alleBanden = ILLUSTRATIES.beelden.filter((i) => i.formaat === "band");
const pub = (p: string) => join(process.cwd(), "public", p);

test("elk band-item heeft formaat band, een hele svg en een png van 1808 x 400, zonder tekst", () => {
  assert.equal(banden.length, 22);
  for (const i of alleBanden) {
    assert.equal(i.formaat, "band", i.id);
    assert.ok(existsSync(pub(i.svg)) && existsSync(pub(i.png)), i.id);
    const svg = readFileSync(pub(i.svg), "utf8");
    assert.match(svg, /viewBox="0 0 904 200"/, i.id);
    assert.ok(!/<text|<tspan|slice/.test(svg), i.id);
    const png = readFileSync(pub(i.png));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1808, 400], i.id);
  }
});

test("de bandlijst is precies de 22 regiobanden plus Handige sites, de twee feestbanners en de vier paginabanden (los van de dagbanners)", () => {
  assert.deepEqual(alleBanden.filter((i) => i.groep !== "dagbanners").map((i) => i.id).sort(), [...banden.map((i) => i.id), ...overigeBanden].sort());
});

test("de motor kiest nooit een band, ook niet als de kop precies op de regio past", () => {
  const koppen = [
    "Bretagne: storm treft de kust van Finistère, vuurtoren beschadigd",
    "Elzas: ooievaars keren vroeg terug in de vakwerkdorpen",
    "Wijngaarden in Bourgogne lijden onder late vorst",
    "Vulkanen van Auvergne trekken recordaantal wandelaars",
    "Flamingo's in de lagunes van Languedoc-Roussillon",
    "Koeien in de Creuse en Corrèze lijden onder de droogte",
    "Parijs sluit de kades langs de Seine na hoogwater",
    "Lavendel in de Provence bloeit drie weken te vroeg",
    "Zeehonden in de baai van de Somme",
    "Corsica: veerboten uitgevallen door harde wind",
    "Nederlanders in de Dordogne kopen minder tweede huizen",
    "Handige sites en handige websites voor Nederlanders in Frankrijk",
    "Winterdorp kerstbanner: feestbanner kerst en feestbanner nieuwjaar",
    "Verenigingsbanner, kalenderbanner, banner over ons en adverteerbanner",
  ];
  const recent: string[] = [];
  for (const kop of koppen) {
    for (const categorie of CATEGORIEEN) {
      const b = { kop, samenvatting: kop, categorie };
      const gekozen = kiesIllustratie(b, recent);
      assert.ok(gekozen && gekozen.formaat !== "band", `${categorie}: ${kop} -> ${gekozen?.id}`);
      assert.ok(modelKandidaten(b, recent).every((i) => i.formaat !== "band"), `${categorie}: ${kop}`);
    }
  }
  for (const i of alleBanden) assert.equal(illustratieMetId(i.id), null);
});

test("ook met alleen banden in de lijst komt er geen band uit", () => {
  const lijst = { afkomst: "x", beelden: alleBanden };
  const b = { kop: "Bretagne", samenvatting: "", categorie: "toerisme en evenementen" };
  assert.equal(kiesIllustratie(b, [], lijst), null);
  assert.deepEqual(modelKandidaten(b, [], lijst), []);
});

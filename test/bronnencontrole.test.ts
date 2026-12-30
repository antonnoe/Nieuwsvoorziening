// Bronnencontrole (30-12-2026) met echte koppen uit nv_berichten waar een vreemde bron in het bronnenblok stond.
import test from "node:test";
import assert from "node:assert/strict";
import { aantalBronnen } from "../lib/motor/cluster";
import { controleerBronnen, extraKandidaten, leesGroepen } from "../lib/motor/bronnencontrole";
import { clusterSleutel } from "../lib/motor/cluster";
import type { BronItem, Cluster } from "../lib/motor/types";
import { item, klein } from "./helpers";

const it = (bronId: string, titel: string, samenvatting = "", o: Partial<BronItem> = {}) => item({ url: `https://${bronId}.test/${titel.length}-${titel.slice(0, 9).replace(/\W/g, "")}`, bronId, bronNaam: bronId, titel, samenvatting, ...o });
const cl = (...items: BronItem[]): Cluster => ({ sleutel: clusterSleutel(items), items });
const genoeg = (c: Cluster) => aantalBronnen(c) >= (c.items.every((i) => i.regime === "overheid") ? 1 : 2);

const LOIS = it("sud-ouest", "Devoir conjugal, titres-restaurant, forces de l'ordre... Plusieurs lois promulguées au Journal officiel ce jeudi", "Plusieurs textes législatifs majeurs adoptés récemment par le Parlement entrent en vigueur ce jeudi");
const FISC = it("midi-libre", "Il a travaillé à l’étranger toute sa vie : le fisc réclame à Philippe plus de 34 000 euros d’impôts à cause d’un simple oubli", "À Martelange, le frontalier belge Philippe Schroeder conteste une réclamation fiscale.");
const TITRES = it("midi-libre", "Les règles des titres-restaurant changent : voici ce que six millions de salariés pourront acheter à partir de 2028", "La loi pérennisant l’usage des titres-restaurant au supermarché a été promulguée jeudi 24 décembre au Journal officiel.");

test("wettenbericht: het belastingartikel valt af en het juiste artikel uit de voorraad komt erbij", async () => {
  assert.deepEqual(extraKandidaten(cl(LOIS, FISC), [TITRES, it("x", "Météo : retour du froid")]).map((i) => i.url), [TITRES.url]);
  const m = klein(['{"groepen":[{"onderwerp":"afgekondigde wetten","nummers":[1,3]}]}']);
  const r = await controleerBronnen([cl(LOIS, FISC)], [LOIS, FISC, TITRES], m, genoeg);
  assert.equal(r.clusters.length, 1);
  assert.deepEqual(r.clusters[0].items.map((i) => i.url), [LOIS.url, TITRES.url]);
  assert.equal(r.afgevallen, 1);
  assert.equal(r.toegevoegd, 1);
  assert.ok(m.aanroepen[0].user.includes("promulguée jeudi 24 décembre"), "de omschrijving gaat mee");
});

test("geen tweede echte bron: geen cluster, dus geen bericht", async () => {
  const r = await controleerBronnen([cl(LOIS, FISC)], [LOIS, FISC], klein(['{"groepen":[]}']), genoeg);
  assert.equal(r.clusters.length, 0);
  assert.equal(r.afgevallen, 2);
});

test("modelfout of onbruikbaar antwoord: alleen koppen met gedeelde kernwoorden blijven bij elkaar", async () => {
  const a = it("franceinfo", "La grippe, le Covid-19 et la bronchiolite continuent de monter avant les fêtes");
  const b = it("sud-ouest", "Épidémies : grippe, Covid et bronchiolite progressent avant les fêtes, comme en 2025");
  const c = it("actu", "Haut-Rhin : Mulhouse et Colmar perdent des habitants malgré un léger rebond");
  for (const antw of ["geen json", '{"groepen":[{"onderwerp":"x","nummers":[1,9]}]}', () => { throw new Error("storing"); }]) {
    const r = await controleerBronnen([cl(a, b, c)], [a, b, c], klein([antw]), genoeg);
    assert.equal(r.terugval, 1);
    assert.ok(r.fout);
    assert.deepEqual(r.clusters.map((x) => x.items.map((i) => i.bronId)), [["franceinfo", "sud-ouest"]]);
  }
});

test("één cluster met twee onderwerpen wordt gesplitst; een artikel staat nooit in twee berichten", async () => {
  const a1 = it("figaro", "Bébés défenestrés à Pantin : un des deux nourrissons est décédé"), a2 = it("midi-libre", "Bébés de trois mois défenestrés en Île-de-France : l’une des jumelles est morte");
  const b1 = it("midi-libre", "À quelle heure ferment les magasins pour Noël ?"), b2 = it("actu", "Noël : les horaires d'ouverture des supermarchés le 24 décembre");
  const antw = '{"groepen":[{"onderwerp":"a","nummers":[1,2]},{"onderwerp":"b","nummers":[3,4]}]}';
  const r = await controleerBronnen([cl(a1, a2, b1, b2), cl(a1, a2)], [], klein([antw, '{"groepen":[{"onderwerp":"a","nummers":[1,2]}]}']), genoeg);
  assert.equal(r.clusters.length, 2);
  const urls = r.clusters.flatMap((c) => c.items.map((i) => i.url));
  assert.equal(new Set(urls).size, urls.length);
});

test("overheid: één bron gaat zonder modelaanroep door, en blijft over als het cluster uiteenvalt", async () => {
  const o = it("bison-fute", "Bison Futé, prévisions de circulation", "", { regime: "overheid" });
  const m = klein(['{"groepen":[]}']);
  assert.equal((await controleerBronnen([cl(o)], [], m, genoeg)).clusters.length, 1);
  assert.equal(m.aanroepen.length, 0);
  const r = await controleerBronnen([cl(o, it("em", "Loto du 16 décembre 2026 : le jackpot reste en jeu"))], [], m, genoeg);
  assert.deepEqual(r.clusters.map((c) => c.items.map((i) => i.bronId)), [["bison-fute"]]);
});

test("leesGroepen weigert onbekende en dubbele nummers", () => {
  assert.deepEqual(leesGroepen('{"groepen":[{"onderwerp":"x","nummers":[1,2]}]}', 2), [[0, 1]]);
  assert.equal(leesGroepen('{"groepen":[{"nummers":[1,3]}]}', 2), null);
  assert.equal(leesGroepen('{"groepen":[{"nummers":[1,2]},{"nummers":[2,3]}]}', 3), null);
  assert.equal(leesGroepen("[]", 3), null);
});

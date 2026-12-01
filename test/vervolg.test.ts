// 01-12-2026: echte koppen uit nv_bron_items en nv_bronnen_per_bericht (zaak-Sarkozy, 29 en 30 november).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lijkendeKoppen, nieuweItems, isVervolg, SYSTEEM_VERVOLG } from "../lib/motor/vervolg";
import type { BronItem, Cluster } from "../lib/motor/types";
import type { ModelClient } from "../lib/motor/ai";

const item = (bronId: string, bronNaam: string, titel: string, op: string): BronItem =>
  ({ url: `https://${bronId}.test/${encodeURIComponent(titel).slice(0, 40)}`, bronId, bronNaam, regime: "pers", groep: "fr_pers", taal: "fr", land: "FR", titel, samenvatting: "", gepubliceerdOp: op }) as BronItem;

// Bronnen van het bericht "Hof van beroep beslist over Sarkozy" (30-11, 04:00)
const OUD = [
  { kop: "VIDÉO. Financement libyen de la campagne de 2007 : avec la décision d’appel, Nicolas Sarkozy face à son destin", datum: "2026-11-29T17:39:58Z" },
  { kop: "Financement libyen : la cour d'appel rend sa décision, Nicolas Sarkozy joue sa liberté", datum: "2026-11-30T00:09:04Z" },
];
const UITSPRAAK: Cluster = { sleutel: "x", items: [
  item("lefigaro", "Le Figaro", "Financement libyen : Nicolas Sarkozy fixé sur son sort ce lundi", "2026-11-30T06:09:12Z"),
  item("franceinfo", "Franceinfo", "Nicolas Sarkozy condamné en appel à cinq ans de prison ferme pour association de malfaiteurs dans l'affaire des soupçons", "2026-11-30T14:45:03Z"),
  item("midilibre", "Midi Libre", "Affaire du financement libyen : Nicolas Sarkozy condamné à 5 ans de prison ferme", "2026-11-30T14:46:41Z"),
  item("publicsenat", "Public Sénat", "Affaire du financement libyen : condamné à cinq ans de prison en appel, Nicolas Sarkozy se pourvoit en cassation", "2026-11-30T14:14:04Z"),
] };

test("vervolg: de uitspraak lijkt op het bestaande bericht (oude regel: dubbel)", () => {
  assert.equal(lijkendeKoppen(UITSPRAAK, OUD).length, 2);
});

test("vervolg: alleen artikelen minstens 3 uur na de nieuwste bron van het bericht tellen als nieuw", () => {
  const n = nieuweItems(UITSPRAAK, OUD);
  assert.deepEqual(n.map((i) => i.bronNaam).sort(), ["Franceinfo", "Le Figaro", "Midi Libre", "Public Sénat"]);
  assert.equal(nieuweItems(UITSPRAAK, [{ kop: "x", datum: "2026-11-30T14:00:00Z" }]).length, 0);
});

test("vervolg: model ja geeft vervolg, nee of fout geeft dubbel", async () => {
  const m = (antw: string | Error): ModelClient => ({ async tekst(a) { assert.equal(a.system, SYSTEEM_VERVOLG); if (antw instanceof Error) throw antw; return antw; } });
  const nieuw = nieuweItems(UITSPRAAK, OUD).map((i) => i.titel);
  assert.equal(await isVervolg(m('{"vervolg": true}'), OUD.map((k) => k.kop), nieuw), true);
  assert.equal(await isVervolg(m('{"vervolg": false}'), OUD.map((k) => k.kop), nieuw), false);
  assert.equal(await isVervolg(m(new Error("x")), OUD.map((k) => k.kop), nieuw), false);
});

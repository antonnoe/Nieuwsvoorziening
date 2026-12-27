// Wisselend blok "Belangrijk voor jou?" (/inbed/zijbalk en /inbed/peil), besluit eigenaar 27-12-2026.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DAGEN_NA_INGANG, ingegaanUit, kiesWisselend, zinKloptNog } from "../lib/peil-rouleren";
import { kiesAankondigingen, type Ruw } from "../lib/peilvak";
import { peilStatus } from "../app/inbed/PeilBlok";
import { hashOmschrijving } from "../lib/motor/lezerszin";

const dagNa = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const p = (id: string, datum: string | null, o: Partial<Ruw> & { tool?: string; om?: string; definitief?: boolean | null; status?: string } = {}): Ruw => ({
  id: `p.fr.${id}.x`, naam: id, tools: o.tool ? [{ naam: o.tool, url: "https://t.example" }] : [],
  aangekondigd: { datum, omschrijving: o.om ?? `Wijziging ${id}`, definitief: o.definitief ?? false, status: o.status ?? "Aangekondigd" },
});
const zinnenVoor = (ps: Ruw[], zin = (id: string) => `Leesbare zin over ${id}.`) =>
  new Map(ps.map((x) => [x.id!, { hash: hashOmschrijving(x.aangekondigd?.omschrijving || ""), zin: zin(x.id!), titel: `Titel ${x.id}` }]));
const kies = (ps: Ruw[], vandaag: string, max = 4, vers: string[] = [], zinnen = zinnenVoor(ps)) => kiesWisselend(ps, vandaag, max, zinnen, new Map(), new Set(vers));
const ids = (l: { id: string }[]) => l.map((a) => a.id);

const START = "2026-12-27";
const voorraad = [
  ...Array.from({ length: 9 }, (_, i) => p(`o${i}`, `2027-0${(i % 8) + 1}-01`)),
  p("t1", "2027-02-01", { tool: "Kompas" }), p("t2", "2027-02-02", { tool: "Kompas" }),
  p("d1", null, { om: "Nog in discussie" }), p("d2", null, { om: "Een voorstel" }),
];

test("alle onderwerpen komen binnen een ronde aan de beurt; opeenvolgende dagen verschillen; nooit dubbele tool of twee in discussie", () => {
  const gezien = new Set<string>();
  let vorige = "";
  for (let n = 0; n < 40; n++) {
    const l = kies(voorraad, dagNa(START, n));
    assert.equal(l.length, 4);
    assert.equal(new Set(ids(l)).size, 4);
    assert.ok(l.filter((a) => a.inDiscussie).length <= 1);
    assert.ok(l.filter((a) => a.tools.some((t) => t.naam === "Kompas")).length <= 1);
    const nu = ids(l).join();
    assert.notEqual(nu, vorige);
    vorige = nu;
    if (n < voorraad.length) ids(l).forEach((i) => gezien.add(i));
  }
  assert.equal(gezien.size, voorraad.length);
});

test("nieuwsonderwerp staat voorop, de rest rouleert volledig; zelfde onderwerp (familie) nooit twee keer op een dag", () => {
  const vers = [voorraad[3].id!];
  const gezien = new Set<string>();
  for (let n = 0; n < voorraad.length; n++) {
    const l = kies(voorraad, dagNa(START, n), 4, vers);
    assert.equal(l[0].id, vers[0]);
    ids(l).forEach((i) => gezien.add(i));
  }
  assert.equal(gezien.size, voorraad.length);
  const fam = [{ ...p("g", "2027-01-01"), id: "p.fr.don.a" }, { ...p("h", "2027-01-01"), id: "p.fr.don.b" }];
  assert.equal(kies(fam, START).length, 1);
});

test("verder dan een jaar vooruit alleen als aanvulling", () => {
  const dichtbij = [p("a", "2027-01-01"), p("b", "2027-02-01"), p("c", "2027-03-01"), p("d", "2027-04-01")];
  const ver = p("ver", "2029-01-01");
  for (let n = 0; n < 5; n++) assert.ok(!ids(kies([ver, ...dichtbij], dagNa(START, n))).includes(ver.id!));
  assert.deepEqual(ids(kies([ver, dichtbij[0]], START)), [dichtbij[0].id, ver.id]);
});

test("na de ingangsdatum 30 dagen 'Geldt sinds', alleen als vastgesteld; een voorstel na de datum nooit", () => {
  const vast = p("v", "2027-01-01", { definitief: true, status: "Vastgesteld" });
  for (const n of [0, DAGEN_NA_INGANG - 1]) {
    const [a] = kies([vast], dagNa("2027-01-01", n));
    assert.equal(a.ingegaan, true);
    assert.equal(peilStatus(a), "Geldt sinds 1 jan 2027");
  }
  assert.deepEqual(kies([vast], dagNa("2027-01-01", DAGEN_NA_INGANG)), []);
  assert.equal(kies([vast], "2026-12-31")[0].ingegaan, undefined);
  for (const o of [{}, { status: "Vastgesteld in de officiële tekst; controle door Peil loopt." }, { definitief: null, status: "Volgens Peil ongewijzigd" }]) {
    for (const d of ["2027-01-01", "2027-01-02"]) assert.deepEqual(kies([p("v", "2027-01-01", o)], d), []);
  }
  const raming = p("r", "2027-01-01", { definitief: true, om: "Bedrag 5 (raming)" });
  assert.deepEqual(kies([raming], "2027-01-02"), []);
});

test("aankondiging weg uit PEIL: bewaarde zin alleen als de nu geldende waarde erin staat en niets onzeker is", () => {
  const na: Ruw = { id: "p.fr.x.y", naam: "x", geldig_van: "2027-01-01", waarde_weergave: "1,7 (factor)", aangekondigd: null };
  const zinnen = (zin: string) => new Map([["p.fr.x.y", { hash: "oud", zin, titel: "Energiefactor verandert" }]]);
  const goed = "De factor gaat van 1,9 naar 1,7 per 1 januari 2027.";
  assert.equal(ingegaanUit(na, "2027-01-02", zinnen(goed), new Map())?.ingegaan, true);
  assert.equal(ingegaanUit({ ...na, waarde_weergave: "1,9" }, "2027-01-02", zinnen(goed), new Map()), null, "oude waarde geldt nog");
  assert.equal(ingegaanUit(na, "2027-02-01", zinnen(goed), new Map()), null, "ouder dan 30 dagen");
  assert.equal(ingegaanUit(na, "2027-01-02", zinnen("De regering wil de factor van 1,9 naar 1,7 brengen."), new Map()), null);
  assert.equal(ingegaanUit(na, "2027-01-02", zinnen("De factor werd in 2025 1,7."), new Map()), null, "zin van een eerdere wijziging");
  assert.equal(zinKloptNog("Het plafond gaat van 4.439 naar 1.000 euro.", "Plafond", "4.439 euro"), false);
  assert.equal(zinKloptNog("Het plafond gaat van 4.439 naar 1.000 euro.", "Plafond", "1.000 euro"), true);
  assert.equal(zinKloptNog("Het wordt 50.000 euro in plaats van 31.865 euro.", "Vrijstelling", "31.865 euro"), false);
  assert.equal(zinKloptNog("De grens is 119.122 euro, eerder 146.011 euro.", "Grens", "146.011 euro"), false);
  assert.equal(zinKloptNog("De factor is 0,8148 (2026: 0,8304).", "Factor", "0,8304"), false);
  assert.equal(zinKloptNog("De factor is 0,8148 (2026: 0,8304).", "Factor", "0,8148"), true);
  assert.equal(zinKloptNog("De grens is 158.748 euro, tegen 184.633 euro eerder.", "Grens", "184.633 euro"), false);
  assert.equal(zinKloptNog("Op 1 januari verandert de regeling.", "Regeling", "1 maand"), false, "een datum is geen waarde");
});

test("lege of kapotte gegevens geven een leeg blok zonder fout", () => {
  for (const x of [[], [null], [{}], [{ id: "p.fr.a.b", naam: "a", tools: "kapot", aangekondigd: { datum: "2027-01-01", omschrijving: "x" } }], undefined]) {
    assert.deepEqual(kiesWisselend(x as never, START, 4), []);
  }
  assert.deepEqual(kies(voorraad, START, 0), []);
});

test("echte export: nooit meer dan het gevraagde, en kiesAankondigingen (voorpagina, /api/peil) blijft gelijk", () => {
  const ps = (JSON.parse(readFileSync("test/fixtures/peil-export-2026-12-08.json", "utf8")) as { parameters: Ruw[] }).parameters;
  const zinnen = zinnenVoor(ps.filter((x) => x.aangekondigd?.omschrijving));
  for (const d of [START, "2027-01-02", "2027-01-15"]) assert.ok(kiesWisselend(ps, d, 4, zinnen).length <= 4);
  const { lijst } = kiesAankondigingen(ps, "2027-01-01", 4, zinnen);
  assert.ok(lijst.every((a) => a.ingegaan === undefined && (a.datum === null || a.datum >= "2027-01-01")));
});

// Wisselend blok "Belangrijk voor jou?" (/inbed/zijbalk en /inbed/peil), besluit eigenaar 27-12-2026.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DAGEN_NA_INGANG, UITGESLOTEN, ingegaanUit, kiesWisselend, zinKloptNog } from "../lib/peil-rouleren";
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
const nieuwsOp = (vers: string[], vandaag: string) => new Map(vers.map((i) => [i, [vandaag]]));
const kies = (ps: Ruw[], vandaag: string, max = 4, vers: string[] = [], zinnen = zinnenVoor(ps)) => kiesWisselend(ps, vandaag, max, zinnen, new Map(), nieuwsOp(vers, vandaag));
const ids = (l: { id: string }[]) => l.map((a) => a.id);

const START = "2026-12-27";
const voorraad = [
  ...Array.from({ length: 9 }, (_, i) => p(`o${i}`, `2027-0${(i % 8) + 1}-01`)),
  p("t1", "2027-02-01", { tool: "Kompas" }), p("t2", "2027-02-02", { tool: "Kompas" }),
  p("d1", null, { om: "Nog in discussie" }), p("d2", null, { om: "Een voorstel" }),
];

// Momentopname 27-12-2026: echte PEIL-export en de zinnen uit nv_peil_lezerszin (deels ingekort).
const echt = JSON.parse(readFileSync("test/fixtures/peil-rouleren-2026-12-27.json", "utf8")) as { parameters: Ruw[]; zinnen: Record<string, { zin: string; titel: string }> };
const echteZinnen = new Map(echt.parameters.map((x) => [x.id!, { hash: hashOmschrijving(x.aangekondigd?.omschrijving || ""), ...echt.zinnen[x.id!] }]));
const familie = (i: string) => i.slice(0, i.lastIndexOf("."));

for (const [naam, inNieuws] of [["zonder nieuws", []], ["één nieuwsonderwerp", ["p.fr.ir.schijven"]], ["drie nieuwsonderwerpen", ["p.fr.ir.schijven", "p.fr.tva.regime_drempels", "p.nl.zvw.percentage_laag"]]] as const) {
  test(`60 dagen vanaf 27-12-2026, ${naam}: vol, wisselend, iedereen aan de beurt, helft Geldt sinds, ver alleen als nodig`, () => {
    // Het nieuws blijft in deze toets de hele periode actueel.
    const nieuws = new Map<string, string[]>(inNieuws.map((i) => [i, Array.from({ length: 70 }, (_, n) => dagNa(START, n))]));
    const geschiktOp = (d: string) => echt.parameters.filter((x) => !UITGESLOTEN[x.id!] && !/bron nog niet gelezen/.test(x.aangekondigd?.status || "")).filter((x) => ingegaanUit(x, d, echteZinnen, new Map()) || (x.aangekondigd && (x.aangekondigd.datum == null || x.aangekondigd.datum > d))).map((x) => x.id!);
    const laatst = new Map<string, number>();
    let vorige: string[] = [];
    for (let n = 0; n < 60; n++) {
      const d = dagNa(START, n);
      const l = kiesWisselend(echt.parameters, d, 4, echteZinnen, new Map(), nieuws);
      const geschikt = geschiktOp(d);
      assert.equal(l.length, 4, d);
      assert.equal(new Set(l.map((a) => familie(a.id))).size, 4, d);
      assert.ok(l.filter((a) => a.datum === null).length <= 1, d);
      // Wisselen kan alleen met dichtbije onderwerpen; van die zonder datum past er één per dag.
      const gegevens = geschikt.map((i) => echt.parameters.find((x) => x.id === i)!);
      const metDatum = gegevens.filter((x) => { const dt = x.aangekondigd?.datum; return !x.aangekondigd || (dt && Date.parse(dt) - Date.parse(d) <= 365 * 86400000); }).length;
      if (metDatum + (gegevens.some((x) => x.aangekondigd && !x.aangekondigd.datum) ? 1 : 0) >= 8) assert.ok(ids(l).filter((i) => vorige.includes(i)).length <= 1, `${d}: ${ids(l)} na ${vorige}`);
      const sinds = geschikt.filter((i) => ingegaanUit(echt.parameters.find((x) => x.id === i)!, d, echteZinnen, new Map()));
      if (sinds.length >= 4) assert.ok(l.filter((a) => a.ingegaan).length >= 2, `${d}: te weinig Geldt sinds`);
      assert.ok(l.every((a) => !a.datum || Date.parse(a.datum) - Date.parse(d) <= 365 * 86400000), `${d}: verder dan een jaar`);
      // Iedereen die dichtbij en geschikt is komt binnen een ronde voorbij (broers van het nieuwsonderwerp wachten).
      // "In discussie" heeft hooguit één plek per dag, dus die rij is zo lang als het aantal zulke onderwerpen.
      const zonderDatum = geschikt.filter((i) => !echt.parameters.find((x) => x.id === i)!.aangekondigd?.datum && echt.parameters.find((x) => x.id === i)!.aangekondigd).length;
      const ronde = Math.max(Math.ceil(geschikt.length / 2), zonderDatum) + 2;
      const bezet = new Set(inNieuws.map(familie));
      for (const i of geschikt) {
        const x = echt.parameters.find((y) => y.id === i)!;
        const datum = x.aangekondigd?.datum;
        if ((bezet.has(familie(i)) && !inNieuws.includes(i as never)) || (datum && Date.parse(datum) - Date.parse(d) > 365 * 86400000)) continue;
        if (!laatst.has(i) || !geschikt.includes(i)) laatst.set(i, laatst.get(i) ?? n);
        if (ids(l).includes(i)) laatst.set(i, n);
        assert.ok(n - laatst.get(i)! <= ronde, `${d}: ${i} al ${n - laatst.get(i)!} dagen niet getoond`);
      }
      vorige = ids(l);
    }
  });
}

test("dezelfde tool is een voorkeur: liever een volle dag dan een lege plek", () => {
  const ps = ["a", "b", "c", "d"].map((i) => p(i, "2027-03-01", { tool: "Kompas" }));
  assert.equal(kies(ps, START).length, 4);
});

test("nieuwsonderwerp staat voorop; zelfde onderwerp (familie) nooit twee keer op een dag", () => {
  const ps = Array.from({ length: 10 }, (_, i) => p(`o${i}`, `2027-0${(i % 8) + 1}-01`));
  for (let n = 0; n < 5; n++) assert.equal(kies(ps, dagNa(START, n), 4, [ps[3].id!])[0].id, ps[3].id);
  const fam = [{ ...p("g", "2027-03-01"), id: "p.fr.don.a" }, { ...p("h", "2027-03-01"), id: "p.fr.don.b" }];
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
  const ok = (zin: string, waarde: string) => zinKloptNog(zin, "Titel", waarde, "2027-01-01");
  assert.equal(ok("Het plafond gaat van 4.439 naar 1.000 euro.", "4.439 euro"), false);
  assert.equal(ok("Het plafond gaat van 4.439 naar 1.000 euro.", "1.000 euro"), true);
  assert.equal(ok("Het wordt 50.000 euro in plaats van 31.865 euro.", "31.865 euro"), false);
  assert.equal(ok("De grens is 119.122 euro, eerder 146.011 euro.", "146.011 euro"), false);
  assert.equal(ok("De factor voor 2027 is 0,8148 (2026: 0,8304).", "0,8304"), false);
  assert.equal(ok("De factor voor 2027 is 0,8148 (2026: 0,8304).", "0,8148"), true);
  assert.equal(ok("De grens is 158.748 euro, tegen 184.633 euro eerder.", "184.633 euro"), false);
  assert.equal(ok("Op 1 januari verandert de regeling.", "1 maand"), false, "een datum is geen waarde");
});

test("streng: twee van vier schijfgrenzen anders vastgesteld, dan niets", () => {
  const zin = "Voor inkomsten 2027 zijn de schijfgrenzen 11.844, 30.200, 86.353 en 185.737 euro.";
  assert.equal(zinKloptNog(zin, "Nieuwe schijfgrenzen", "11.844, 30.200, 86.353 en 185.737 euro", "2027-01-01"), true);
  assert.equal(zinKloptNog(zin, "Nieuwe schijfgrenzen", "11.844, 30.150, 86.353 en 185.000 euro", "2027-01-01"), false);
});

test("streng: nieuwe gasprijs in februari met gelijk abonnement geeft geen 'januari'-zin; procent van verandering niet in de waarde", () => {
  const zin = "De prijs in januari 2027 is 0,17708 euro per kWh, plus 360,79 euro abonnement. Dat is 4,8 procent hoger.";
  assert.equal(zinKloptNog(zin, "Gasprijs januari stijgt met 4,8%", "0,18 euro per kWh; abonnement 360,79 euro", "2027-02-01"), false);
  assert.equal(zinKloptNog(zin, "Gasprijs januari", "0,17708 euro per kWh; abonnement 360,79 euro", "2027-01-01"), false, "4,8 staat niet in de waarde");
  assert.equal(zinKloptNog("Per 1 januari 2027 is het 0,17708 euro.", "Gasprijs", "0,17708 euro", "2027-02-01"), false, "datum past niet");
});

test("energielabel A0 (niets verandert, bron niet gelezen): niet in het blok en nooit Geldt sinds", () => {
  const id = "p.fr.dpe.klassegrenzen_klein_en_hoog";
  const x = echt.parameters.find((y) => y.id === id)!;
  for (const d of [START, "2027-01-02"]) assert.deepEqual(kiesWisselend([x], d, 4, echteZinnen), []);
  const na: Ruw = { ...x, aangekondigd: null, geldig_van: "2027-01-01" };
  assert.deepEqual(kiesWisselend([na], "2027-01-02", 4, echteZinnen), []);
  assert.deepEqual(kiesWisselend([{ ...x, aangekondigd: { ...x.aangekondigd!, status: "Vastgesteld", definitief: true } }], "2027-01-02", 4, echteZinnen), [], "ongewijzigd");
});

test("label 'Verwacht' vooraf alleen bij verwacht zonder definitief, niet in het vak voor /api/peil", () => {
  const x = p("v", "2027-03-01");
  x.aangekondigd!.verwacht = true;
  assert.equal(peilStatus(kies([x], START)[0]), "Verwacht 1 mrt 2027");
  x.aangekondigd!.definitief = true;
  assert.equal(peilStatus(kies([x], START)[0]), "1 mrt 2027");
  assert.equal("verwacht" in kiesAankondigingen([x], START, 4, zinnenVoor([x])).lijst[0], false);
});

test("geldschenking met 6%-tarief heet in de bewaarde titel 'vrijstelling': uitgesloten", () => {
  const x = echt.parameters.find((y) => y.id === "p.fr.don.voorwaarden_geldschenking")!;
  assert.deepEqual(kiesWisselend([x], START, 4, echteZinnen), []);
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

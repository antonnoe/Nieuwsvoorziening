// Herstel 08-12-2026: PEIL-voorselectie met het goedkope model, de controle "ontbreekt in PEIL" en uitleg buiten de categorie politiek.
// Echte berichtteksten (nv_berichten en nv_bronnen_per_bericht, SELECT 08-12-2026), de echte PEIL-export (https://communitiesabroad.com/manifest/peil-zoek.json,
// versie 1.18.29, 319 parameters) en het echte register van France Politique (registerVersie 1.5.0, via /politiek/api/v1/context).
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { peilKoppeling, peilLijst, leesVoorselectie, MAX_PEIL_AANROEPEN, MAX_GOEDKOOP_AANROEPEN, SYSTEEM_VOORSELECTIE } from "../lib/motor/peil";
import { leesControle } from "../lib/motor/peilbeoordeling";
import { kiesUitleg, valideerRegister, laadUitlegIds, wisRegisterGeheugen, type BerichtVoorUitleg } from "../lib/uitleg";
import type { PeilParameter } from "../lib/motor/types";
import type { ModelClient } from "../lib/motor/ai";

const lees = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8"));
const PEIL = (lees("peil-export-2026-12-08.json") as { parameters: PeilParameter[] }).parameters;
type B = BerichtVoorUitleg & { tekst: string; portemonnee: boolean; gepubliceerdOp: string; bronnen: { naam: string; origineleKop: string }[] };
const BER = lees("echte-berichten-peil-uitleg-2026-12-08.json") as Record<string, B>;
const PENSIOEN = BER["eff01f0d-2765-49b9-b86f-4951a23fd5fb"], WINSTDELING = BER["54f1ad65-defd-4447-90f1-35669a8b3c2f"];
const GAS = BER["0db7f437-e167-4bbe-87c0-28843237b8e7"], SNEEUW = BER["6d964578-b451-4f39-84ed-90ce8104a8fe"];
const bronTekst = (b: B) => b.bronnen.map((x) => x.origineleKop).join("\n");
const invoer = (b: B) => ({ kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst });
const isVoorsel = (a: { system: string }) => a.system.startsWith("Je kiest kandidaten uit het register PEIL");
const nee = { raakt: false, soort: "alleen_raakt", nieuweWaarde: null, ingangsdatum: null, definitief: null, citaat: "", titel: "" };

test("fixtures: echte export (319 parameters) en echte berichten", () => {
  assert.equal(PEIL.length, 319);
  for (const id of ["p.fr.ir.abattement_pensioen", "p.fr.energie.prijs_gas_prix_repere", "p.fr.sociaal.smic"]) assert.ok(PEIL.some((p) => p.id === id), id);
  assert.equal(Object.keys(BER).length, 4);
});

// ---------------------------------------------------------------------------------------------------- deel 1
function voorselModel(ids: unknown, controle: (a: { system: string; user: string; model: string }) => Record<string, unknown> = () => nee) {
  const calls: { system: string; user: string; model: string }[] = [];
  const client: ModelClient = { async tekst(a) { calls.push(a); return isVoorsel(a) ? (typeof ids === "string" ? ids : JSON.stringify({ ids })) : JSON.stringify(controle(a)); } };
  return { client, calls };
}

test("voorselectie met model: eff01f0d krijgt abattement_pensioen, 0db7f437 de gasprijs, en de prompt bevat de volledige lijst en de bronkop", async () => {
  const m = voorselModel(["p.fr.ir.abattement_pensioen", "p.fr.csg.tarief_per_regime"]);
  const r = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, m.client, 8, { publicatie: PENSIOEN.gepubliceerdOp });
  assert.equal(r.voorselectie, "model");
  assert.deepEqual(r.kandidaten.map((p) => p.id), ["p.fr.ir.abattement_pensioen", "p.fr.csg.tarief_per_regime"]);
  const v = m.calls.filter(isVoorsel);
  assert.equal(v.length, 1, "precies één voorselectie-aanroep");
  assert.ok(v[0].model.includes("haiku"), "het goedkope model");
  assert.ok(v[0].user.includes("l’abattement plafonné à 1 000 euros"), "de bronkop gaat mee");
  for (const p of PEIL) assert.ok(v[0].user.includes(`${p.id} | ${p.naam}`), `${p.id} ontbreekt in de lijst`);
  assert.ok(v[0].user.includes("p.fr.ir.abattement_pensioen | Abattement 10 procent op pensioen: minimum en maximum (inkomstenjaar 2025, aangifte 2026) | Abattement de 10 pour cent sur les pensions"), "id | naam | naam_fr");
  // de strenge controle draait daarna per gekozen kandidaat (hier zegt het nepmodel overal nee)
  assert.deepEqual(r.oordelen.map((o) => o.p), ["p.fr.ir.abattement_pensioen", "p.fr.csg.tarief_per_regime"]);
  assert.equal(r.aanroepen, 1 + 2);

  const g = voorselModel(["p.fr.energie.prijs_gas_prix_repere", "p.fr.sociaal.smic"]);
  const rg = await peilKoppeling(invoer(GAS), bronTekst(GAS), PEIL, g.client, 8, { publicatie: GAS.gepubliceerdOp });
  assert.deepEqual(rg.kandidaten.map((p) => p.id), ["p.fr.energie.prijs_gas_prix_repere", "p.fr.sociaal.smic"]);
});

test("de strenge controle na de voorselectie is ongewijzigd: groen alleen met twee keer ja, letterlijk citaat, gelijke waarde en datum", async () => {
  const ja = { raakt: true, soort: "wijziging", nieuweWaarde: "begrensd op 1.000 euro", ingangsdatum: "2027-01-01", definitief: false, citaat: "de fiscale aftrek van 10 procent op pensioeninkomen wordt begrensd op 1.000 euro", titel: "Aftrek op pensioeninkomen" };
  const m = voorselModel(["p.fr.ir.abattement_pensioen"], () => ja);
  const r = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, m.client, 8, { publicatie: PENSIOEN.gepubliceerdOp });
  // definitief false (aan 49.3 gekoppeld): oranje, dus geen koppeling voor lezers maar wel een signaal voor de redactie
  assert.equal(r.koppeling.raakt.length, 0);
  assert.equal(r.signalen.length, 1);
  assert.equal(r.signalen[0].zekerheid, "oranje");
  assert.equal(r.signalen[0].parameterId, "p.fr.ir.abattement_pensioen");
});

test("terugval op de woordvergelijking bij modelfout, onzin, alleen verzonnen ids of zonder model", async () => {
  const kapot: ModelClient = { async tekst(a) { if (isVoorsel(a)) throw new Error("storing"); return JSON.stringify(nee); } };
  const a = await peilKoppeling(invoer(GAS), bronTekst(GAS), PEIL, kapot, 8, { publicatie: GAS.gepubliceerdOp });
  assert.equal(a.voorselectie, "woorden");
  assert.ok(a.voorselectieFout?.includes("storing"));
  assert.equal(a.fout, undefined, "een gevallen voorselectie is geen reden om het bericht uit te stellen");
  assert.ok(a.kandidaten.some((p) => p.id === "p.fr.energie.prijs_gas_prix_repere"), "woordvergelijking vindt het gas hier zelf");
  for (const ruw of ["geen json", JSON.stringify({ iets: 1 }), JSON.stringify({ ids: ["p.bestaat.niet"] })]) {
    const b = await peilKoppeling(invoer(GAS), bronTekst(GAS), PEIL, voorselModel(ruw).client, 8, { publicatie: GAS.gepubliceerdOp });
    assert.equal(b.voorselectie, "woorden", ruw);
    assert.ok(b.kandidaten.length > 0);
  }
  const zonder = await peilKoppeling(invoer(GAS), bronTekst(GAS), PEIL, null, 8, { publicatie: GAS.gepubliceerdOp });
  assert.equal(zonder.voorselectie, "woorden");
  assert.equal(zonder.aanroepen, 0);
});

test("een lege lijst is een echt antwoord: geen kandidaten, één aanroep, geen controle", async () => {
  const m = voorselModel([]);
  const r = await peilKoppeling(invoer(SNEEUW), bronTekst(SNEEUW), PEIL, m.client, 8, { publicatie: SNEEUW.gepubliceerdOp });
  assert.equal(r.voorselectie, "model");
  assert.equal(r.kandidaten.length, 0);
  assert.equal(r.aanroepen, 1);
  assert.equal(r.signalen.length, 0);
});

test("leesVoorselectie: onbekende en dubbele ids vallen af, hooguit 2 per familie, hooguit max", () => {
  const ids = ["p.fr.dpe.klassegrenzen", "p.fr.dpe.klassegrenzen", "p.fr.dpe.nog_iets", "p.fr.sociaal.smic", "p.bestaat.niet", "p.fr.ir.abattement_pensioen"];
  const dpe = PEIL.filter((p) => p.id.startsWith("p.fr.dpe.")).map((p) => p.id);
  assert.ok(dpe.length >= 3);
  const uit = leesVoorselectie({ ids: [dpe[0], dpe[0], dpe[1], dpe[2], "p.fr.sociaal.smic", "x"] }, PEIL, 8)!.map((p) => p.id);
  assert.deepEqual(uit, [dpe[0], dpe[1], "p.fr.sociaal.smic"]);
  assert.equal(leesVoorselectie({ ids }, PEIL, 2)!.length, 2);
  assert.equal(leesVoorselectie({ ids: [] }, PEIL, 8)!.length, 0);
  assert.equal(leesVoorselectie({ ids: ["x"] }, PEIL, 8), null);
  assert.equal(leesVoorselectie(null, PEIL, 8), null);
  assert.ok(SYSTEEM_VOORSELECTIE.includes("{MAX}"));
});

test("budget: precies één aanroep erbij, nooit boven MAX_PEIL_AANROEPEN", async () => {
  const veel = PEIL.slice(0, 12).map((p) => p.id);
  const ja = { raakt: true, soort: "wijziging", nieuweWaarde: "x", ingangsdatum: null, definitief: true, citaat: "Pensioenen 2027", titel: "t" };
  const m = voorselModel(veel, () => ja);
  const r = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, m.client, 8, { publicatie: PENSIOEN.gepubliceerdOp, ontbreekt: true });
  assert.ok(r.aanroepen <= MAX_PEIL_AANROEPEN);
  assert.equal(MAX_PEIL_AANROEPEN, 1 + 8 + 3 + 2);
  assert.ok(r.kandidaten.length <= MAX_GOEDKOOP_AANROEPEN);
});

// ---------------------------------------------------------------------------------------------------- deel 2
/** Nepmodel voor "ontbreekt": zegt alleen ja als de hele PEIL-lijst in de prompt zit (de laatste parameter erbij) en het bericht over pensioenindexering gaat. */
function ontbreektModel(antwoord: (b: B) => Record<string, unknown>) {
  const calls: { system: string; user: string; model: string }[] = [];
  const laatste = PEIL[PEIL.length - 1].id;
  const client: ModelClient = {
    async tekst(a) {
      calls.push(a);
      if (isVoorsel(a)) return JSON.stringify({ ids: [] });
      const vol = a.user.includes(laatste) && a.user.includes(PEIL[0].id);
      const b = Object.values(BER).find((x) => a.user.includes(x.kop))!;
      return JSON.stringify(vol ? antwoord(b) : { ontbreekt: false, soort: "alleen_raakt", nieuweWaarde: null, ingangsdatum: null, definitief: null, citaat: "", titel: "" });
    },
  };
  return { client, calls };
}
const pensioenJa = () => ({ ontbreekt: true, bestaand: null, soort: "wijziging", nieuweWaarde: "alle pensioenen met de inflatie", ingangsdatum: "2027-01-01", definitief: false, citaat: "alle Franse pensioenen in 2027 worden geïndexeerd op de inflatie", titel: "Jaarlijkse indexering van pensioenen" });

test("ontbreekt: eff01f0d (indexering van alle pensioenen) levert een signaal soort ontbreekt; de prompt bevat de volledige lijst, niet afgekapt", async () => {
  const m = ontbreektModel(pensioenJa);
  const r = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, m.client, 8, { publicatie: PENSIOEN.gepubliceerdOp, ontbreekt: PENSIOEN.portemonnee });
  const s = r.signalen.filter((x) => x.soort === "ontbreekt");
  assert.equal(s.length, 1, JSON.stringify(r.oordelen));
  assert.equal(s[0].titel, "Jaarlijkse indexering van pensioenen");
  assert.ok(s[0].zekerheid === "groen" || s[0].zekerheid === "oranje");
  assert.ok(s[0].parameterId.startsWith("ontbreekt:"));
  const o = m.calls.filter((a) => !isVoorsel(a));
  assert.equal(o.length, 2, "goedkoop en synthese, elk één aanroep");
  assert.ok(o[0].user.length > 41000, "volledige lijst (41.700 tekens), niet de oude 8000");
  assert.ok(/\bbestaand\b/.test(o[0].system) && !/Twijfel je, zeg dan false/.test(o[0].system), "eigen opdracht, niet die van de parametercontrole");
  assert.ok(r.oordelen.find((x) => x.p === "ontbreekt")?.uitkomst !== "niets");
});

test("ontbreekt: wijst een model een bestaande parameter aan, dan ontbreekt er niets (en het id komt in het log)", async () => {
  const m = ontbreektModel(() => ({ ...pensioenJa(), bestaand: "p.fr.ir.abattement_pensioen" }));
  const r = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, m.client, 8, { publicatie: PENSIOEN.gepubliceerdOp, ontbreekt: true });
  assert.equal(r.signalen.length, 0);
  const l = r.oordelen.find((x) => x.p === "ontbreekt")!;
  assert.equal(l.bestaand, "p.fr.ir.abattement_pensioen");
  assert.equal(l.uitkomst, "niets");
  // een verzonnen id telt niet als aanwijzing
  const v = ontbreektModel(() => ({ ...pensioenJa(), bestaand: "p.fr.bestaat.niet" }));
  const rv = await peilKoppeling(invoer(PENSIOEN), bronTekst(PENSIOEN), PEIL, v.client, 8, { publicatie: PENSIOEN.gepubliceerdOp, ontbreekt: true });
  assert.equal(rv.signalen.filter((x) => x.soort === "ontbreekt").length, 1);
});

test("ontbreekt: een bericht zonder financiële parameter (6d964578, sneeuw en ijzel) blijft zonder signaal; zonder portemonnee zelfs zonder controle", async () => {
  const nietJa = () => ({ ontbreekt: false, bestaand: null, soort: "alleen_raakt", nieuweWaarde: null, ingangsdatum: null, definitief: null, citaat: "", titel: "" });
  const m = ontbreektModel(nietJa);
  const r = await peilKoppeling(invoer(SNEEUW), bronTekst(SNEEUW), PEIL, m.client, 8, { publicatie: SNEEUW.gepubliceerdOp, ontbreekt: SNEEUW.portemonnee });
  assert.equal(SNEEUW.portemonnee, false);
  assert.equal(r.signalen.length, 0);
  assert.equal(m.calls.length, 1, "alleen de voorselectie; geen ontbreekt-controle bij portemonnee=false");
});

test("leesControle: bestaand alleen bij ontbreekt, 'null' en leeg tellen niet", () => {
  assert.equal(leesControle({ ontbreekt: true, bestaand: " p.fr.x " }, "ontbreekt")?.bestaand, "p.fr.x");
  assert.equal(leesControle({ ontbreekt: true, bestaand: "null" }, "ontbreekt")?.bestaand, null);
  assert.equal(leesControle({ ontbreekt: true, bestaand: "" }, "ontbreekt")?.bestaand, null);
  assert.equal(leesControle({ raakt: true, bestaand: "p.fr.x" })?.bestaand, undefined);
});

test("lijst: peilLijst heeft één regel per parameter", () => {
  assert.equal(peilLijst(PEIL).split("\n").length, 319);
});

// ---------------------------------------------------------------------------------------------------- deel 3
const REG = lees("fp-context-2026-12-08.json");
const reg = () => valideerRegister(REG)!;
beforeEach(() => wisRegisterGeheugen());
const VOOR = (b: B): BerichtVoorUitleg => ({ id: b.id, categorie: b.categorie, kop: b.kop, samenvatting: b.samenvatting, bronnen: b.bronnen, gepubliceerdOp: b.gepubliceerdOp });

test("register 08-12-2026: 16 actieve items (12 begrippen en instituten, 4 dossiers), het dossier financieringswet sociale zekerheid 2027 is actief", () => {
  assert.equal(reg().length, 16);
  assert.ok(reg().some((i) => i.id === "DLR5L17N54951" && i.type === "dossier"));
});
test("eff01f0d (economie, geen politiek) krijgt het begrip artikel 49.3: geen dossier-term komt overeen", () => {
  const t = kiesUitleg(VOOR(PENSIOEN), reg());
  assert.equal(t?.item.id, "artikel-49-3");
  assert.equal(t?.item.type, "begrip");
});
test("54f1ad65: met het huidige register geen treffer (de termen ontbreken); met 'budget de la sécurité sociale' in het register het dossier", () => {
  assert.equal(kiesUitleg(VOOR(WINSTDELING), reg()), null);
  const mijn = JSON.parse(JSON.stringify(REG));
  const d = mijn.items.find((i: { id: string }) => i.id === "DLR5L17N54951");
  d.herkenningstermen.fr.push("budget de la Sécurité sociale");
  const t = kiesUitleg(VOOR(WINSTDELING), valideerRegister(mijn)!);
  assert.equal(t?.item.id, "DLR5L17N54951");
  assert.equal(t?.item.type, "dossier");
  // ook met alleen "PLFSS" (zoals de tekst zegt) zou het niet werken: de lopende tekst wordt niet doorzocht
  const plfss = JSON.parse(JSON.stringify(REG));
  plfss.items.find((i: { id: string }) => i.id === "DLR5L17N54951").herkenningstermen.fr.push("PLFSS");
  assert.equal(kiesUitleg(VOOR(WINSTDELING), valideerRegister(plfss)!), null);
});
test("een niet-politiek bericht dat alleen Sénat of président noemt krijgt niets; binnen politiek wel", () => {
  const b = { id: "x1", categorie: "economie en ondernemen", kop: "Sénat en président de la République spreken over de Franse premier", samenvatting: "Assemblée nationale", bronnen: [{ origineleKop: "Le Sénat vote" }] };
  assert.equal(kiesUitleg(b, reg()), null);
  assert.ok(kiesUitleg({ ...b, categorie: "politiek" }, reg()));
  // een dossier wint buiten politiek nog steeds van een instituut in dezelfde kop
  assert.equal(kiesUitleg({ ...b, kop: `${b.kop} en de loi de finances pour 2027` }, reg())?.item.type, "dossier");
});
test("echte berichten gas (0db7f437) en sneeuw (6d964578) krijgen geen uitleg", () => {
  assert.equal(kiesUitleg(VOOR(GAS), reg()), null);
  assert.equal(kiesUitleg(VOOR(SNEEUW), reg()), null);
});
test("laadUitlegIds geeft het label ook buiten politiek, met één registeraanvraag", async () => {
  let n = 0;
  const haal = (async () => { n++; return new Response(JSON.stringify(REG), { status: 200 }); }) as unknown as typeof fetch;
  const ids = await laadUitlegIds([PENSIOEN, WINSTDELING, GAS, SNEEUW].map(VOOR), { haal });
  assert.deepEqual([...ids], [PENSIOEN.id]);
  assert.equal(n, 1);
});

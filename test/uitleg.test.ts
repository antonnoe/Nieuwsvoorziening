// France Politique (T4): blok "Uitleg" onder politieke berichten. Echte berichtteksten (live 04-12-2026) en een momentopname van
// https://france-politique.vercel.app/api/v1/context waarin het woondossier actief is gezet (zoals het wordt zodra T3 het activeert).
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STAND_MAX, uitlegTekst, kiesUitleg, laadUitleg, laadRegister, uitlegLink, valideerRegister, termKomtVoor, normaliseer, wisRegisterGeheugen, FP_VERS_MS, FP_VERLOOP_MS, type BerichtVoorUitleg } from "../lib/uitleg";

const REG = JSON.parse(readFileSync(new URL("./fixtures/fp-context-2026-12-04.json", import.meta.url), "utf8"));
const B = JSON.parse(readFileSync(new URL("./fixtures/echte-berichten-politiek-2026-12.json", import.meta.url), "utf8")) as Record<string, BerichtVoorUitleg & { kop: string }>;
const WONEN_ID = "55fdeaca-d7e7-4973-bb23-e4086fbbd107";
const KERN_ID = "fc58e379-be9d-4ffa-a187-54a20395df5d";
const SENAAT_ID = "aa465b99-a397-4a9f-99d4-2ed51fb09154";
const wonen = B[WONEN_ID], kern = B[KERN_ID], senaat = B[SENAAT_ID];
const items = () => valideerRegister(REG)!;
const antwoord = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
beforeEach(() => wisRegisterGeheugen());

test("verhuurverbod (55fdeaca) matcht op het woondossier zodra dat actief is, via de Franse bronkop", () => {
  const t = kiesUitleg(wonen, items());
  assert.equal(t?.item.id, "DLR5L17N54608");
  assert.equal(t?.item.type, "dossier");
});
test("zolang het woondossier inactief is: geen dossier (alleen actieve items tellen)", () => {
  const live = JSON.parse(JSON.stringify(REG)); live.items.forEach((i: { id: string; actief: boolean }) => { if (i.id === "DLR5L17N54608") i.actief = false; });
  assert.equal(items().length, 12);
  assert.equal(valideerRegister(live)!.length, 11);
  assert.notEqual(kiesUitleg(wonen, valideerRegister(live))?.item.type, "dossier");
});
test("kernreactoren (fc58e379) matcht niet op een dossier", () => {
  const t = kiesUitleg(kern, items());
  assert.ok(!t || t.item.type !== "dossier");
});
test("buiten politiek (08-12-2026): wel een dossier of begrip, nooit een instituut", () => {
  assert.equal(kiesUitleg({ ...wonen, categorie: "economie en ondernemen" }, items())?.item.type, "dossier");
  const inst = { id: "x9", categorie: "economie en ondernemen", kop: "De Senaat en de président de la République overleggen", samenvatting: "Assemblée nationale", bronnen: [] };
  assert.equal(kiesUitleg(inst, items()), null);
  assert.equal(kiesUitleg({ ...inst, categorie: "politiek" }, items())?.item.type, "instituut", "binnen politiek blijft alles zoals voorheen");
});
test("rangorde dossier, begrip, instelling: overleg 'in de Senaat' (aa465b99) krijgt het begrip verkiezingen, niet de Senaat", () => {
  assert.ok(senaat, "fixture aa465b99 ontbreekt");
  assert.ok(/Senaat/.test(senaat.samenvatting));
  const t = kiesUitleg(senaat, items());
  assert.equal(t?.item.id, "verkiezingen");
  assert.notEqual(t?.item.type, "instituut");
});
test("een bericht met alleen een instelling krijgt die instelling nog wel", () => {
  const b = { id: "x3", categorie: "politiek", kop: "De Senaat stemt over de tekst", samenvatting: "", bronnen: [] };
  assert.equal(kiesUitleg(b, items())?.item.id, "senat");
});
test("dossier gaat voor begrip, begrip voor instelling; hooguit één treffer", () => {
  const b = { id: "x1", categorie: "politiek", kop: "Assemblée nationale stemt over motion de censure en loi logement", samenvatting: "", bronnen: [] };
  assert.equal(kiesUitleg(b, items())?.item.type, "dossier");
  const c = { ...b, kop: "Assemblée nationale stemt over motion de censure" };
  assert.equal(kiesUitleg(c, items())?.item.id, "motie");
  assert.equal(kiesUitleg({ ...c, kop: "Assemblée nationale stemt vandaag" }, items())?.item.id, "assemblee");
  assert.equal(kiesUitleg({ ...c, kop: "Een motie van wantrouwen dient zich aan" }, items())?.item.id, "motie");
});
test("woordgrenzen, hoofdletters en accenten", () => {
  assert.ok(termKomtVoor(normaliseer("Le SENAT vote"), "Sénat"));
  assert.ok(termKomtVoor(normaliseer("assemblée nationale"), "Assemblee nationale"));
  assert.ok(!termKomtVoor(normaliseer("Senaten en senaatsleden"), "Senaat"));
  assert.ok(!termKomtVoor(normaliseer("bedrag 149.35 euro"), "49.3"));
  assert.ok(termKomtVoor(normaliseer("via artikel 49.3, dus"), "49.3"));
  assert.ok(termKomtVoor(normaliseer("l’Assemblée nationale"), "l'assemblée nationale"));
});
test("geen treffer is geen blok", () => {
  assert.equal(kiesUitleg({ id: "x2", categorie: "politiek", kop: "Staking bij de spoorwegen", samenvatting: "Treinen rijden niet.", bronnen: [] }, items()), null);
});

test("link: relatieve bestemmingen, anker na de query, ongeldig id of bestemming geeft niets", () => {
  assert.equal(uitlegLink("/dossier/DLR5L17N54608", WONEN_ID), `https://nieuws.infofrankrijk.com/politiek/dossier/DLR5L17N54608?bericht=${WONEN_ID}`);
  assert.equal(uitlegLink("/#instituties/conseil", "abc-1"), "https://nieuws.infofrankrijk.com/politiek?bericht=abc-1#instituties/conseil");
  assert.equal(uitlegLink("https://kwaad.example/x", "abc"), null);
  assert.equal(uitlegLink("//kwaad.example", "abc"), null);
  assert.equal(uitlegLink("/dossier/x", "a b&c"), null);
});

test("schema: onbekende versie of vorm geeft null, ongeldige en inactieve items vallen af", () => {
  assert.equal(valideerRegister({ version: 2, items: [] }), null);
  assert.equal(valideerRegister({ version: 1 }), null);
  assert.equal(valideerRegister("x"), null);
  const r = valideerRegister({ version: 1, items: [{ id: "a", titel: "A", type: "begrip", herkenningstermen: { fr: ["x"], nl: [] }, bestemming: "/a", actief: true }, { id: "b", titel: "B", type: "begrip", herkenningstermen: "kapot", bestemming: "/b", actief: true }, { id: "c", titel: "C", type: "begrip", herkenningstermen: { fr: ["c"], nl: [] }, bestemming: "http://x.nl", actief: true }, { id: "d", titel: "D", type: "begrip", herkenningstermen: { fr: ["d"], nl: [] }, bestemming: "/d", actief: false }] });
  assert.deepEqual(r?.map((i) => i.id), ["a"]);
});

test("registerstoring: geen blok, geen uitzondering (timeout, 500, kapot schema, onzin)", async () => {
  const fouten: typeof fetch[] = [
    (async () => { throw new Error("timeout"); }) as unknown as typeof fetch,
    antwoord({}, 500), antwoord({ version: 2, items: [] }), (async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch,
  ];
  for (const haal of fouten) { wisRegisterGeheugen(); assert.equal(await laadUitleg(wonen, { haal }), null); }
});
test("register werkt: blok met link voor het woonbericht", async () => {
  const u = await laadUitleg(wonen, { haal: antwoord(REG), aan: true });
  assert.equal(u?.href, `https://nieuws.infofrankrijk.com/politiek/dossier/DLR5L17N54608?bericht=${WONEN_ID}`);
  assert.match(u!.kop, /parlement/);
});
test("laatste goede stand blijft bij uitval bruikbaar, tot 24 uur", async () => {
  const nu = 1_000_000_000_000;
  assert.ok(await laadRegister({ nu, haal: antwoord(REG) }));
  const kapot = antwoord({}, 503);
  assert.ok(await laadRegister({ nu: nu + FP_VERS_MS + 1, haal: kapot }));
  assert.equal(await laadRegister({ nu: nu + FP_VERLOOP_MS + 1, haal: kapot }), null);
});

test("hoofdschakelaar: zonder aan geen blok, ook bij een treffer", async () => {
  wisRegisterGeheugen();
  assert.equal(await laadUitleg(wonen, { haal: antwoord(REG), aan: false }), null);
});

test("stand: korte string van het register komt in het blok, anders de ondertitel", async () => {
  const mk = (stand: unknown) => { const r = JSON.parse(JSON.stringify(REG)); r.items.find((i: { id: string }) => i.id === "DLR5L17N54608").stand = stand; return r; };
  const metStand = await laadUitleg(wonen, { haal: antwoord(mk("Nog geen wet: nieuwe lezing in de Nationale Assemblee")), aan: true });
  assert.equal(metStand?.stand, "Nog geen wet: nieuwe lezing in de Nationale Assemblee");
  for (const slecht of [undefined, 42, "", "   ", "x".repeat(STAND_MAX + 1), ["a"]]) {
    wisRegisterGeheugen();
    const u = await laadUitleg(wonen, { haal: antwoord(mk(slecht)), aan: true });
    assert.equal(u?.stand, undefined);
    assert.match(u!.sub, /Waar het dossier/);
  }
  assert.equal(uitlegTekst(items().find((i) => i.type === "begrip")!).stand, undefined);
});

test("registerwijziging wordt binnen 10 minuten opgepikt: geen langere versheid, geen Next data cache", async () => {
  assert.ok(FP_VERS_MS <= 5 * 60 * 1000);
  const nu = 2_000_000_000_000;
  const oud = JSON.parse(JSON.stringify(REG)); oud.items.find((i: { id: string }) => i.id === "DLR5L17N54608").actief = false;
  let opties: RequestInit | undefined;
  const haalOud = (async (_u: unknown, o: RequestInit) => { opties = o; return new Response(JSON.stringify(oud)); }) as unknown as typeof fetch;
  assert.equal((await laadUitleg(wonen, { nu, haal: haalOud, aan: true }))?.href.includes("/dossier/"), false);
  assert.equal(opties?.cache, "no-store");
  assert.equal((await laadUitleg(wonen, { nu: nu + 10 * 60 * 1000, haal: antwoord(REG), aan: true }))?.href.includes("/dossier/DLR5L17N54608"), true);
});

// ---- laatsteStapDatum: "sinds dit bericht is de stand veranderd" (04-12-2026) ----
const metStap = (datum: unknown) => { const r = JSON.parse(JSON.stringify(REG)); r.items.find((i: { id: string }) => i.id === "DLR5L17N54608").laatsteStapDatum = datum; return r; };
const PUB = "2026-11-24T08:00:00Z";
test("laatsteStapDatum later dan plaatsing: ingehaald (woondossier, bericht 55fdeaca van 24 november)", async () => {
  const u = await laadUitleg({ ...wonen, gepubliceerdOp: PUB }, { haal: antwoord(metStap("2026-12-04")), aan: true });
  assert.equal(u?.ingehaald, true);
});
test("zonder veld, ongeldig veld, eerdere of dezelfde dag: niet ingehaald", async () => {
  for (const d of [undefined, "ooit", "2026-11-20", "2026-11-24"]) {
    wisRegisterGeheugen();
    const u = await laadUitleg({ ...wonen, gepubliceerdOp: PUB }, { haal: antwoord(metStap(d)), aan: true });
    assert.ok(u, "blok blijft");
    assert.equal(u!.ingehaald, undefined);
  }
});
test("zonder publicatiedatum nooit ingehaald; niet-politiek zonder dossier of begrip geeft geen blok", async () => {
  assert.equal((await laadUitleg(wonen, { haal: antwoord(metStap("2026-12-04")), aan: true }))?.ingehaald, undefined);
  wisRegisterGeheugen();
  assert.equal(await laadUitleg({ id: "x9", categorie: "economie en ondernemen", kop: "Overleg in de Senaat", samenvatting: "", bronnen: [], gepubliceerdOp: PUB }, { haal: antwoord(metStap("2026-12-04")), aan: true }), null);
});

test("buitenlandse politiek krijgt geen Franse uitleg (echt bericht 11-12-2026), een Franse vermelding ernaast wel", () => {
  const b = (kop: string, samenvatting: string, ...koppen: string[]) => ({ id: "x", categorie: "politiek", kop, samenvatting, bronnen: koppen.map((origineleKop) => ({ origineleKop })) });
  const eis = b("Eisenkot nieuwe premier van Israël, Macron feliciteert", "De oud-stafchef kreeg het vertrouwen van het parlement met 58 tegen 50 stemmen. Macron hoopt op een nieuw hoofdstuk in de betrekkingen tussen Frankrijk en Israël.",
    "Eisenkot nouveau premier ministre d’Israël : Macron adresse ses «félicitations», l’Autorité palestinienne espère «bâtir une “paix des braves”»",
    "Emmanuel Macron félicite le nouveau Premier ministre d'Israël Gadi Eisenkot, l'Autorité palestinienne espère qu'il sera un \"véritable partenaire\"");
  assert.equal(kiesUitleg(eis, items()), null);
  for (const kop of ["Amerikaanse presidentsverkiezingen", "Presidentsverkiezingen in Polen", "Senaat van de VS stemt", "Le Premier ministre belge à Paris", "Motie van wantrouwen in België"]) assert.equal(kiesUitleg(b(kop, ""), items()), null, kop);
  assert.equal(kiesUitleg(b("Macron vraagt Trump zich niet te mengen in Franse presidentsverkiezing", ""), items())?.item.id, "verkiezingen");
  assert.equal(kiesUitleg(b("Amerikaanse president reageert op motie van wantrouwen in Frankrijk", ""), items())?.item.id, "motie");
  assert.equal(kiesUitleg(b("Franse regering schrapt plan", ""), items())?.item.id, "premier");
});

test("afgekondigde wetten krijgen 'Hoe een wet tot stand komt' (echt bericht 9db783d3 van 24-12-2026, register 1.6.0); buitenlandse wetten en besluiten niet", () => {
  const reg = valideerRegister(JSON.parse(readFileSync(new URL("./fixtures/fp-context-2026-12-30.json", import.meta.url), "utf8")))!;
  const b = (kop: string, samenvatting = "", ...koppen: string[]) => ({ id: "x", categorie: "politiek", kop, samenvatting, bronnen: koppen.map((origineleKop) => ({ origineleKop })) });
  const LOIS = "Devoir conjugal, titres-restaurant, forces de l'ordre... Plusieurs lois promulguées au Journal officiel ce jeudi";
  assert.equal(kiesUitleg(b("Nieuwe Franse wetten bekendgemaakt, ook over maaltijdcheques", "Op 24 december zijn meerdere wetten gepubliceerd.", LOIS), reg)?.item.id, "wet-totstandkoming");
  // Ook zonder de Nederlandse kop, alleen op de bronkop.
  assert.equal(kiesUitleg(b("Maaltijdcheques blijven geldig", "", LOIS, "Les règles des titres-restaurant changent"), reg)?.item.id, "wet-totstandkoming");
  for (const kop of ["Nederlandse wet bekendgemaakt", "Belgische wetten afgekondigd", "Loi allemande promulguée", "Besluit gepubliceerd in het Journal officiel", "Decreet over minimumloon bekendgemaakt"]) assert.equal(kiesUitleg(b(kop), reg), null, kop);
  // Een dossier blijft voorgaan.
  assert.equal(kiesUitleg(b("Franse begrotingswet 2027: wet afgekondigd"), reg)?.item.type, "dossier");
});

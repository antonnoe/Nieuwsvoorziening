// Eigen rij voor Service-Public (30-12-2026). Pagina's zijn echte momentopnamen van 30-12-2026, koppen van berichten komen uit nv_berichten.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ModelAanroep, ModelClient } from "../lib/motor/ai";
import { laadConfig } from "../lib/motor/config";
import { draaiOogst } from "../lib/motor/motor";
import { GeheugenOpslag } from "../lib/motor/opslag";
import * as ob from "../lib/motor/overheidsbericht";
import type { Bericht, StapResultaat } from "../lib/motor/types";
import { bron, item } from "./helpers";

const html = (a: string) => readFileSync(new URL(`./fixtures/service-public/${a}.html`, import.meta.url), "utf8");
const pagina = (a: string) => ob.leesPagina(html(a))!;
const url = (a: string) => `https://www.service-public.gouv.fr/particuliers/actualites/${a}`;
const NU = Date.parse("2026-12-10T15:00:00Z");
const sp = (a: string, titel: string, datum = "2026-12-08T23:00:00.000Z", o = {}) => item({ url: url(a), bronId: ob.BRON_ID, bronNaam: "Service-Public — particuliers", regime: "overheid", groep: "overheid", titel, samenvatting: "", gepubliceerdOp: datum, ...o });
const TABAK = "Les prix du tabac vont augmenter au 1er janvier 2027";
const zin = (a: string, re: RegExp) => { const m = pagina(a).tekst.split("\n").find((r) => re.test(r)); assert.ok(m, `${a}: ${re}`); return m; };
const oordeel = (a: string, o: Record<string, unknown> = {}, datum = /1er janvier/, dag = "2027-01-01") => {
  const c = zin(a, datum);
  return { nieuws: { ja: true, citaat: c }, datum: { ja: true, citaat: c, dag }, soort: "verandering", thema: "overig", particulier: { ja: true, citaat: c }, merkbaar: { ja: true, citaat: c }, overzicht: false, tijdloos: false, kern: "Tabak duurder per 1 januari 2027", reden: "Prijs stijgt.", ...o };
};
const SYNTHESE = { publiceren: true, kop: "Sigaretten duurder vanaf januari", samenvatting: "Vanaf 1 januari betaal je in Frankrijk voor sommige merken sigaretten en shag meer dan nu.", tekst: `${"Wie in Frankrijk rookt, betaalt vanaf begin januari voor een aantal merken een hoger bedrag. ".repeat(5)}\n\n${"De nieuwe prijzen gelden in alle tabakswinkels en worden daar duidelijk opgehangen door de winkelier. ".repeat(3)}`, categorie: "economie en ondernemen", relevantie: 70, portemonnee: true, signaal: null, digitaal: false, beeldZoektermen: [] };

const groep = (uitkomst: string, citaat = "", bron = 0) => ({ uitkomst, bron, citaat, uitleg: "" });
const LEZERS = { inwoner: groep("ja"), niet_ingezetene: groep("ja") };
type Antw = { lezers?: unknown; bijwerken?: unknown; oordeel?: (a: ModelAanroep) => unknown; dubbel?: unknown; synthese?: unknown; feiten?: unknown };
/** Nepmodel dat ook de kosten per label bijhoudt, zoals de echte client. */
const model = (x: Antw, prijs = 0.01) => {
  const labels: string[] = [];
  const perLabel: Record<string, { aanroepen: number; dollar: number }> = {};
  const client: ModelClient = { verbruik: {}, verbruikPerLabel: perLabel, async tekst(a) {
    labels.push(a.label!);
    (perLabel[a.label!] ??= { aanroepen: 0, dollar: 0 }).aanroepen += 1; perLabel[a.label!].dollar += prijs;
    const r = a.system === ob.SYSTEEM_LEZERS ? x.lezers ?? LEZERS : a.system === ob.SYSTEEM_BIJWERKEN ? x.bijwerken ?? { afwijkingen: [] } : a.system === ob.SYSTEEM_OORDEEL ? x.oordeel?.(a) : a.system === ob.SYSTEEM_DUBBEL ? x.dubbel ?? { kop: null, verhouding: "anders" } : a.system.startsWith("Je bent een strenge feiten") ? x.feiten ?? { fouten: [], vreemde_bronnen: [] } : a.system.startsWith("Je bent eindredacteur") ? x.synthese ?? SYNTHESE : "";
    if (r instanceof Error) throw r;
    return typeof r === "string" ? r : JSON.stringify(r ?? {});
  } };
  return { client, labels };
};
const fetchPagina = (extra: Record<string, string> = {}) => (async (u: string | URL | Request) => {
  const a = (String(u).match(/\/(A\d+)$/) || [])[1];
  return a ? new Response(extra[a] ?? html(a), { status: 200, headers: { "content-type": "text/html" } }) : new Response("<rss><channel></channel></rss>", { status: 200 });
}) as typeof fetch;
const ronde = async (opslag: GeheugenOpslag, x: Antw, o: { stand?: "uit" | "proef" | "aan"; nu?: number; extra?: Record<string, string>; prijs?: number } = {}) => {
  const { client, labels } = model(x, o.prijs);
  const r = await draaiOogst({ opslag, client, nu: o.nu ?? NU, config: { ...laadConfig(), overheidsbericht: o.stand ?? "proef", maxSynthesesPerRun: 0 }, bronnen: [bron()], peil: [], generator: null, fetchFn: fetchPagina(o.extra) });
  const stap = r.stappen.find((s) => s.stap === ob.STAP) as StapResultaat | undefined;
  return { r, stap, labels: labels.filter((l) => l.startsWith("overheid:")), regels: ((stap?.detail as { regels?: ob.Regel[] })?.regels ?? []) as ob.Regel[] };
};
const geplaatst = (kop: string, koppen: string[], o: Partial<Bericht> = {}): Bericht => ({ kop, samenvatting: kop, tekst: "x", categorie: "algemeen", score: 80, regime: "pers", status: "gepubliceerd", blokkadeRedenen: [], beeldUrl: "x", peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: koppen.map((k, n) => ({ naam: "x", origineleKop: k, datum: "2026-12-10T08:00:00Z", url: `https://x.test/${kop.length}/${n}` })), gepubliceerdOp: "2026-12-10T08:00:00.000Z", sleutel: kop, regelversie: 2, ...o });

test("schakelaar: de repo staat op proef of uit, nooit op aan; onbekend is uit", () => {
  assert.notEqual(laadConfig().overheidsbericht, "aan");
});

test("pagina lezen: datums, eigen tekst zonder nieuwsbrief en agenda, tabelrijen heel, overzicht herkend", () => {
  const s = pagina("A17952");
  assert.deepEqual([s.gepubliceerd, s.bijgewerkt, s.overzicht], ["2026-12-09", "2026-12-23", false]);
  assert.match(s.tekst, /du mercredi 6 janvier 2027, à 8 heures/);
  assert.match(s.tekst, /- Guadeloupe \(971\) : samedi 2 janvier 2027/);
  assert.doesNotMatch(s.tekst, /courriel|Ajouter à mon calendrier|Publié le|Agenda|<|href/);
  assert.match(pagina("A17915").tekst, /Lettre verte \(20 g\) \| 1,52 € \| 1,67 €/);
  assert.equal(pagina("A18706").overzicht, true);
  assert.equal(pagina("A16993").bijgewerkt, null);
  assert.equal(ob.leesPagina("<html><h1>Andere opmaak</h1></html>"), null);
  assert.equal(ob.bronregel(s), "Bron: Service-Public, bijgewerkt 23 december 2026");
});

test("datums in een citaat", () => {
  assert.ok(ob.datumInCitaat("2027-01-01", "à compter du 1er janvier 2027"));
  assert.ok(ob.datumInCitaat("2027-01-01", "à partir de janvier 2027"));
  assert.ok(ob.datumInCitaat("2027-04-25", "les dimanches 11 et 25 avril 2027"));
  assert.ok(!ob.datumInCitaat("2027-01-01", "le décret du 22 décembre 2026"));
  assert.ok(!ob.datumInCitaat("2027-01-01", "au 1er janvier 2026"));
  assert.ok(!ob.datumInCitaat("2027-01-05", "en janvier 2027"));
});

test("oordeel: elk citaat moet letterlijk op de pagina staan en de datum binnen het venster vallen", () => {
  const p = pagina("A16993"), lees = (o: Record<string, unknown>, nu = NU) => ob.leesOordeel(JSON.stringify(oordeel("A16993", o)), p, nu)!;
  assert.equal(lees({}).ja, true);
  assert.match(lees({ merkbaar: { ja: true, citaat: "Les fumeurs paieront tous beaucoup plus cher" } }).reden, /"merkbaar": citaat staat niet letterlijk/);
  assert.match(lees({ particulier: { ja: true, citaat: "" } }).reden, /"particulier": citaat/);
  assert.match(lees({ particulier: { ja: true, citaat: "tabac" } }).reden, /"particulier": citaat/, "een los woord is geen bewijs");
  assert.match(lees({ merkbaar: { ja: false, citaat: "" } }).reden, /"merkbaar" niet gehaald/);
  assert.match(lees({ tijdloos: true }).reden, /tijdloze uitleg/);
  assert.match(lees({ overzicht: true }).reden, /overzichtslijst/);
  assert.match(lees({ datum: { ja: true, citaat: zin("A16993", /1er janvier/), dag: "2027-02-01" } }).reden, /staat niet in het citaat/);
  assert.match(lees({}, Date.parse("2027-01-20T12:00:00Z")).reden, /dagen voorbij/);
  assert.equal(lees({}, Date.parse("2027-01-15T12:00:00Z")).ja, true, "14 dagen terug mag nog");
  assert.match(lees({}, Date.parse("2025-12-20T12:00:00Z")).reden, /maanden weg/);
  assert.equal(ob.leesOordeel("geen json", p, NU), null);
});

test("dubbel: tabak duurder is niet gas duurder, ook niet als het model zich vergist (echte koppen)", async () => {
  const gas = { kop: "Gasprijs Frankrijk stijgt 3,9% in januari", tekst: "Le prix de référence du gaz augmentera de 3,9% en janvier, une hausse de plus de 56% sur un an Tarifs du gaz : le prix de référence va de nouveau augmenter au 1er janvier 2027" };
  const accijns = { kop: "EU verhoogt accijns op tabak en vapes", tekst: "La hausse de cette taxe sur le tabac, décidée par l’Union européenne" };
  const voedsel = { kop: "Minister waarschuwt: voedselprijzen in Frankrijk stijgen begin 2027 met circa 4 procent", tekst: "Hausse des prix alimentaires" };
  const zoek = (n: { titel: string; kern: string }, kop: string | null) => ob.zoekDubbel(n, [gas, accijns, voedsel], model({ dubbel: { kop, verhouding: kop ? "hetzelfde" : "anders" } }).client);
  // Zo ging het mis in de proef van 30-12-2026.
  assert.equal(await zoek({ titel: TABAK, kern: "Tabaksprijzen stijgen op 1 januari 2027, tot 1,40 euro per pakje sigaretten." }, voedsel.kop), null);
  assert.equal(await zoek({ titel: TABAK, kern: "Tabak duurder" }, "Een kop die niet bestaat over tabak"), null);
  assert.equal(await zoek({ titel: TABAK, kern: "Tabak duurder per 1 januari 2027" }, gas.kop), null, "geen gedeeld onderwerp: het model wordt overstemd");
  assert.equal(await zoek({ titel: TABAK, kern: "Tabak duurder per 1 januari 2027" }, null), null, "zelfde thema, ander nieuws: het model zegt nee");
  assert.equal(await zoek({ titel: "Le prix repère de vente de gaz va augmenter de 3,9 % TTC au 1er janvier 2027", kern: "Gas 3,9 procent duurder per 1 januari 2027" }, gas.kop), gas.kop);
  assert.ok(!ob.deeltOnderwerp("Quels tarifs pour les timbres et les colis en 2027 ? Postzegels duurder per 1 januari 2027", `${gas.kop} ${gas.tekst}`));
  assert.ok(ob.deeltOnderwerp("Quelles sont les dates des soldes d'hiver 2027 ?", "Winteruitverkoop in Frankrijk duurt een week langer Les soldes d’hiver seront prolongés d’une semaine"));
  const citaat = { kop: 'Macron: "gas" blijft duur', tekst: "" };
  assert.equal(await ob.zoekDubbel({ titel: "gaz", kern: "Gas duurder" }, [citaat], model({ dubbel: '{"kop": "Macron: "gas" blijft duur", "verhouding": "hetzelfde"}' }).client), citaat.kop, "kapotte JSON door een aanhalingsteken");
  const datum = { kop: "Datum presidentsverkiezing opnieuw bespreekbaar", tekst: "Minister overlegt over de verkiezingsdata" };
  const verkiezing = { titel: "Les nouvelles dates de l'élection présidentielle de 2027 sont annoncées", kern: "Presidentsverkiezing vervroegd naar 11 en 25 april 2027" };
  assert.equal(await ob.zoekDubbel(verkiezing, [datum], model({ dubbel: { kop: datum.kop, verhouding: "plan" } }).client), null, "eerder overleg is geen dubbel van het besluit");
  assert.equal(await ob.zoekDubbel(verkiezing, [datum], model({ dubbel: { kop: datum.kop, verhouding: "hetzelfde" } }).client), datum.kop);
  const m = model({ dubbel: { kop: gas.kop, verhouding: "hetzelfde" } });
  assert.equal(await ob.zoekDubbel({ titel: TABAK, kern: "Tabak duurder per 1 januari 2027" }, [gas, voedsel], m.client), null);
  assert.deepEqual(m.labels, [], "geen gedeeld onderwerp: het model komt er niet aan te pas");
  await assert.rejects(ob.zoekDubbel({ titel: TABAK, kern: "x" }, [accijns], model({ dubbel: "weet niet" }).client), "onbruikbaar antwoord is geen dubbel en geen vrijbrief");
});

test("proef: kiest en schrijft, bewaart alles in de stapdetails en niets in de berichten", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK, "2026-12-08T23:00:00.000Z"), item({ ...sp("A19165", "Ondernemers"), url: "https://entreprendre.service-public.gouv.fr/actualites/A19165" })]);
  await opslag.slaBerichtOp(geplaatst("Gasprijs Frankrijk stijgt 3,9% in januari", ["Le prix du gaz augmente encore au 1er janvier 2027"]));
  const { r, stap, regels, labels } = await ronde(opslag, { oordeel: () => oordeel("A16993"), dubbel: { kop: "Gasprijs Frankrijk stijgt 3,9% in januari", verhouding: "hetzelfde" } });
  assert.equal(stap?.ok, true);
  assert.equal(regels.length, 1, "alleen de pagina voor particulieren");
  assert.equal(regels[0].uitkomst, "geschreven", regels[0].reden);
  assert.equal(regels[0].bericht?.kop, SYNTHESE.kop);
  assert.equal(regels[0].bericht?.bronregel, "Bron: Service-Public, bijgewerkt 9 december 2026");
  assert.deepEqual([regels[0].gepubliceerd, regels[0].bijgewerkt], ["2026-12-09", null]);
  assert.deepEqual(regels[0].controle?.feiten, [{ ernstig: 0, klein: 0, punten: [] }]);
  assert.deepEqual(labels, ["overheid:oordeel", "overheid:lezers", "overheid:synthese", "overheid:feitencontrole"]);
  assert.ok(Math.abs(regels[0].dollar! - 0.04) < 1e-6);
  assert.equal((await opslag.berichten({ limiet: 50 })).length, 1, "alleen het gasbericht dat er al stond");
  assert.equal(r.berichten.length, 0);
  assert.ok((await opslag.openItems("2026-12-01")).some((i) => i.url === url("A16993")), "item niet gemarkeerd");
  assert.doesNotMatch(JSON.stringify(r.aantallen), /overheidsbericht/i, "de openbare status verraadt niets");
  assert.ok(r.stappen.findIndex((s) => s.stap === "verbruik") > r.stappen.findIndex((s) => s.stap === ob.STAP), "kosten tellen mee in verbruik");
  // Volgende ronde: al behandeld, geen modelaanroep.
  assert.deepEqual((await ronde(opslag, {}, { nu: NU + 6 * 36e5 })).labels, []);
});

test("hooguit één per dag; de rest wacht en komt de volgende dag zonder nieuw oordeel", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK), sp("A19181", "Le prix repère de vente de gaz", "2026-12-09T23:00:00.000Z")]);
  const x: Antw = { oordeel: (a) => (a.user.includes("tabac") ? oordeel("A16993") : oordeel("A19181", { kern: "Gas duurder per 1 januari 2027" })) };
  const een = await ronde(opslag, x);
  assert.deepEqual(een.regels.map((r) => r.uitkomst).sort(), ["geschreven", "wacht"]);
  assert.deepEqual((await ronde(opslag, x, { nu: NU + 6 * 36e5 })).regels.map((r) => r.uitkomst), ["wacht"], "zelfde dag: niets erbij");
  const morgen = await ronde(opslag, x, { nu: NU + 24 * 36e5 });
  assert.deepEqual(morgen.regels.map((r) => r.uitkomst), ["geschreven"]);
  assert.ok(!morgen.labels.includes("overheid:oordeel"));
});

test("oude pagina, overzicht, bijgewerkte pagina en een bericht dat al bestaat", async () => {
  const met = async (a: string, x: Antw, o: { voor?: Bericht; extra?: Record<string, string>; nu?: number; datum?: string } = {}) => {
    const opslag = new GeheugenOpslag();
    await opslag.upsertItems([sp(a, a, o.datum)]);
    if (o.voor) await opslag.slaBerichtOp(o.voor);
    const r = await ronde(opslag, x, { extra: o.extra, nu: o.nu });
    return { regel: r.regels[0], labels: r.labels };
  };
  const oud = html("A16993").replace("Publié le 09 décembre 2026", "Publié le 01 octobre 2026");
  let u = await met("A16993", {}, { extra: { A16993: oud } });
  assert.match(u.regel.reden, /oude pagina/); assert.deepEqual(u.labels, [], "geen modelkosten");
  u = await met("A18706", {});
  assert.match(u.regel.reden, /overzichtslijst/); assert.deepEqual(u.labels, []);
  // A17915: gepubliceerd in juli, bijgewerkt op 8 december, verandering met datum in de tekst: mag.
  const post = () => oordeel("A17915", { kern: "Postzegels duurder per 1 januari 2027" });
  assert.equal((await met("A17915", { oordeel: post, synthese: { ...SYNTHESE, tekst: `${SYNTHESE.tekst} Voor overzeese gebieden gelden andere tarieven.` } })).regel.uitkomst, "geschreven");
  const zonder = () => ({ ...post(), nieuws: { ja: true, citaat: zin("A17915", /imprimer vos timbres/) } });
  assert.match((await met("A17915", { oordeel: zonder })).regel.reden, /heeft in de tekst geen datum/);
  // Al een bericht uit dezelfde pagina: nooit een tweede, wel een aantekening als de pagina daarna is bijgewerkt.
  const eigen = geplaatst("Winteruitverkoop begint 6 januari", ["Soldes"], { gepubliceerdOp: "2026-12-10T08:00:00.000Z" });
  eigen.bronnen[0].url = url("A17952");
  u = await met("A17952", {}, { voor: eigen, nu: Date.parse("2026-12-23T19:00:00Z"), datum: "2026-12-22T23:00:00.000Z" });
  assert.equal(u.regel.uitkomst, "bestaand bericht bijwerken"); assert.deepEqual(u.labels, ["overheid:bijwerken"]);
  assert.equal((await met("A17952", {}, { voor: { ...eigen, redactie: "weg" } })).regel.uitkomst, "afgewezen");
  const tabak = geplaatst("Sigaretten duurder", ["Tabac"]);
  tabak.bronnen[0].url = url("A16993");
  assert.equal((await met("A16993", {}, { voor: tabak })).regel.uitkomst, "al een bericht");
});

test("ernstige fout houdt tegen; relevantie te laag en publiceren=false ook; nooit plaatsen", async () => {
  const doe = async (x: Antw, stand: "proef" | "aan" = "aan") => {
    const opslag = new GeheugenOpslag();
    await opslag.upsertItems([sp("A16993", TABAK)]);
    const r = await ronde(opslag, { oordeel: () => oordeel("A16993"), ...x }, { stand });
    return { regel: r.regels[0], berichten: await opslag.berichten({ limiet: 9 }) };
  };
  const fout = { fouten: [{ citaat: "x", ernst: "ernstig", uitleg: "klopt niet" }], vreemde_bronnen: [] };
  let u = await doe({ feiten: fout });
  assert.equal(u.regel.uitkomst, "tegengehouden"); assert.equal(u.berichten.length, 0);
  assert.equal(u.regel.controle?.feiten[0].ernstig, 1);
  u = await doe({ synthese: { ...SYNTHESE, relevantie: 40 } });
  assert.match(u.regel.reden, /relevantie 40/); assert.equal(u.berichten.length, 0);
  u = await doe({ synthese: { publiceren: false } });
  assert.equal(u.regel.uitkomst, "afgewezen"); assert.equal(u.berichten.length, 0);
});

test("stand aan plaatst één overheidsbericht met bronregel; stand uit doet niets", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const uit = await ronde(opslag, {}, { stand: "uit" });
  assert.equal(uit.stap, undefined); assert.deepEqual(uit.labels, []);
  const { regels } = await ronde(opslag, { oordeel: () => oordeel("A16993") }, { stand: "aan" });
  const b = await opslag.berichten({ limiet: 9 });
  assert.equal(b.length, 1);
  assert.equal(b[0].id, regels[0].berichtId);
  assert.equal(b[0].soort, "overheid");
  assert.ok(b[0].tekst.endsWith("\n\nBron: Service-Public, bijgewerkt 9 december 2026."));
  assert.doesNotMatch(b[0].tekst, /officieel/i);
});

test("kostenstop: boven 50 dollar in deze kalendermaand doet de stap niets en zegt dat", async () => {
  const run = (op: string, dollar: number) => ({ gestartOp: op, droog: false, stappen: [{ stap: "verbruik", ok: true, detail: { dollar } }], aantallen: {}, fouten: [] });
  const doe = async (runs: ReturnType<typeof run>[]) => {
    const opslag = new GeheugenOpslag();
    await opslag.upsertItems([sp("A16993", TABAK)]);
    for (const r of runs) await opslag.slaRunOp(r);
    return ronde(opslag, { oordeel: () => oordeel("A16993") });
  };
  const stop = await doe([run("2026-12-02T03:00:00.000Z", 30), run("2026-12-05T03:00:00.000Z", 20.5)]);
  assert.match(String(stop.stap?.detail?.overgeslagen), /kostenstop: 50\.5/); assert.deepEqual(stop.labels, []);
  assert.equal((await doe([run("2026-11-28T03:00:00.000Z", 60), run("2026-12-05T03:00:00.000Z", 20)])).regels[0].uitkomst, "geschreven", "vorige maand telt niet mee");
});

test("een fout in de stap breekt de ronde niet; na drie storingen blijft het item liggen", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const kapot: Antw = { oordeel: () => new Error("overbelast") };
  for (let n = 1; n <= 3; n++) {
    const u = await ronde(opslag, kapot, { nu: NU + n * 6 * 36e5 });
    assert.equal(u.regels[0].uitkomst, "fout"); assert.equal(u.regels[0].pogingen, n);
    assert.ok(u.r.stappen.some((s) => s.stap === "verbruik"));
  }
  assert.deepEqual((await ronde(opslag, kapot, { nu: NU + 24 * 36e5 })).labels, []);
  const stuk = new GeheugenOpslag();
  stuk.stappenSinds = async () => { throw new Error("database weg"); };
  await stuk.upsertItems([sp("A16993", TABAK)]);
  const u = await ronde(stuk, {});
  assert.equal(u.stap?.ok, false); assert.deepEqual(u.labels, [], "zonder kostenstand geen uitgaven");
  assert.ok((await stuk.laatsteRun())?.stappen.some((s) => (s as StapResultaat).stap === "verbruik"));
});

test("termijn: ook zonder verandering, alleen binnen zes weken en niet voorbij", () => {
  const p = { titel: "Impôts", tekst: "La date limite de paiement est le 15 décembre si vous n’utilisez pas un moyen de paiement dématérialisé." };
  const c = p.tekst;
  const lees = (nu: string) => ob.leesOordeel(JSON.stringify({ kern: "Taxe d'habitation tweede huis uiterlijk 15 december", soort: "termijn", thema: "belasting", nieuws: { ja: true, citaat: c }, datum: { ja: true, citaat: c, dag: "2026-12-15" }, particulier: { ja: true, citaat: c }, merkbaar: { ja: true, citaat: c }, overzicht: false, tijdloos: false, reden: "" }), p as ob.Pagina, Date.parse(nu))!;
  assert.equal(lees("2026-11-27T17:00:00Z").ja, true);
  assert.equal(lees("2026-12-15T17:00:00Z").ja, true, "op de dag zelf");
  assert.match(lees("2026-12-16T05:00:00Z").reden, /al voorbij/);
  assert.match(lees("2026-10-20T05:00:00Z").reden, /zes weken/);
  assert.ok(ob.datumInCitaat("2027-01-01", "les propriétaires devront dès 2027 déclarer"));
});

test("stemnieuws: alleen gemeenteraads- of Europese verkiezingen, ook als het model het thema mist", () => {
  const p = { titel: "Procuration", tekst: "Une date limite pour le dépôt des demandes de procuration a été instituée au 1er avril 2027 pour les électeurs." };
  const lees = (thema: string, verkiezingen: string[]) => ob.leesOordeel(JSON.stringify(oordeel("A16993", { kern: "Volmacht heeft een deadline", thema, verkiezingen, ...Object.fromEntries(ob.EISEN.map((e) => [e, { ja: true, citaat: p.tekst, dag: "2027-04-01" }])) })), p as ob.Pagina, NU)!;
  assert.match(lees("stemmen", ["élection présidentielle", "élections municipales"]).reden, /stemnieuws/);
  assert.match(lees("overig", []).reden, /stemnieuws/);
  assert.equal(lees("stemmen", ["élections municipales", "élections européennes"]).ja, true);
});

test("lezerscontrole: bij belasting telt alleen een letterlijk bewijs, onzeker is niet plaatsen", () => {
  const bron = [{ url: "a", titel: "Avance", tekst: "Une avance de 60 % du montant vous sera versée en janvier 2027." }, { url: "b", titel: "Non-résident", tekst: "Les personnes non-résidentes ne bénéficient en principe d'aucune réduction ni crédit d'impôt." }];
  const lees = (x: unknown, thema: ob.Thema = "belasting") => ob.leesLezers(JSON.stringify(x), thema, bron)!;
  const ja = groep("ja", "Une avance de 60 % du montant vous sera versée");
  const u = lees({ inwoner: ja, niet_ingezetene: groep("nee", "Les personnes non-résidentes ne bénéficient en principe d'aucune réduction", 1) });
  assert.equal(u.ok, true); assert.equal(u.groepen.niet_ingezetene.bron, "b");
  assert.match(lees({ inwoner: ja, niet_ingezetene: groep("nee", "Zinnen die er niet staan, verzonnen", 1) }).reden, /onzeker voor wie in Nederland/);
  assert.equal(lees({ inwoner: ja, niet_ingezetene: groep("onzeker") }).ok, false);
  assert.equal(lees({ inwoner: groep("ja"), niet_ingezetene: groep("onzeker") }, "overig").ok, true, "een winkelprijs mag, de tekst beweert er dan niets over");
  assert.equal(lees({ inwoner: groep("nee"), niet_ingezetene: groep("onzeker") }, "overig").ok, false);
  assert.equal(ob.leesLezers('{"inwoner":{}}', "overig", bron), null);

  const kijk = ob.berichtControle({ tekst: bron[0].tekst }, u, "belasting");
  const tekst = (zin: string) => ({ kop: "Voorschot nog aan te passen", samenvatting: "x", tekst: `${"woord ".repeat(110)}. ${zin}` });
  assert.match(kijk(tekst("Je krijgt 60 procent.")).join(), /niet geldt voor wie in Nederland/);
  assert.deepEqual(kijk(tekst("Woon je in Nederland en heb je alleen een tweede huis, dan krijg je het niet.")), []);
  assert.match(kijk({ ...tekst("x"), kop: "Voorschot belastingvoordeel nog tot 10 december aan te passen" }).join(), /kop telt 61 tekens, hoogstens 55/);
  assert.match(kijk({ ...tekst("x"), tekst: "te kort" }).join(), /telt 2 woorden/);
});

test("overzee en vasteland: alleen als de pagina het onderscheid maakt", () => {
  const l = ob.leesLezers(JSON.stringify(LEZERS), "overig", [])!;
  const s = (zin: string) => ({ kop: "Koopjes beginnen", samenvatting: "x", tekst: `${"woord ".repeat(110)}. ${zin}` });
  const soldes = ob.berichtControle(pagina("A17952"), l, "overig"), gas = ob.berichtControle(pagina("A19181"), l, "overig");
  assert.match(soldes(s("Op het vasteland begint het op 6 januari.")).join(), /vasteland/);
  assert.match(soldes(s("Het begint op 6 januari.")).join(), /overzeese gebieden/);
  assert.deepEqual(soldes(s("In overzeese gebieden gelden andere data.")), []);
  assert.deepEqual(gas(s("Het gaat om gas.")), []);
});

test("bijwerken: noemt de zin die niet meer klopt, met de zin van de pagina; verzonnen citaten vallen af", async () => {
  const b = { kop: "Winteruitverkoop begint 6 januari", samenvatting: "Vier weken koopjes.", tekst: "De koopjes beginnen op 6 januari. Ze duren tot en met 2 februari." };
  const paginaZin = "la durée des soldes d’hiver 2027 à 5 semaines";
  const x = { afwijkingen: [{ zin: "Ze duren tot en met 2 februari.", pagina: paginaZin, nu: "Ze duren tot en met 9 februari." }, { nog_waar: true, zin: "De koopjes beginnen op 6 januari.", pagina: paginaZin, nu: "x" }, { zin: "Deze zin schreven wij nooit.", pagina: paginaZin, nu: "x" }] };
  const u = await ob.vergelijkBericht(b, pagina("A17952"), model({ bijwerken: x }).client);
  assert.deepEqual(u, [x.afwijkingen[0]]);
  await assert.rejects(ob.vergelijkBericht(b, pagina("A17952"), model({ bijwerken: "geen json" }).client));
});

test("lezerscontrole houdt het bericht tegen vóór het schrijven", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const { regels, labels } = await ronde(opslag, { oordeel: () => oordeel("A16993", { thema: "belasting" }), lezers: { inwoner: groep("ja"), niet_ingezetene: groep("onzeker") } });
  assert.match(regels[0].reden, /voor wie: onzeker/);
  assert.deepEqual(labels, ["overheid:oordeel", "overheid:lezers"]);
});

test("schrijfopdracht: eigen lengte vervangt de algemene, uitsluiting staat erin, gewone berichten blijven gelijk", async () => {
  const { systeemSynthese, SYSTEEM_SYNTHESE } = await import("../lib/motor/synthese");
  assert.equal(systeemSynthese({ sleutel: "", items: [item()] }), SYSTEEM_SYNTHESE);
  const l = ob.leesLezers(JSON.stringify({ inwoner: groep("ja"), niet_ingezetene: { ...groep("nee"), uitleg: "Kost $1 minder" } }), "overig", [])!;
  const t = systeemSynthese({ sleutel: "", items: [item()], opdracht: ob.schrijfOpdracht({ kern: "Iets.", soort: "verandering", thema: "overig" }, l) });
  assert.doesNotMatch(t, /200 tot 300 woorden|sluit dan af met een alinea/);
  assert.match(t, /geldt NIET \(Kost \$1 minder\)/);
  assert.match(t, /Schrijf Franse eigennamen/, "de rest van regel 4 blijft staan");
  assert.match(t, /Antwoord uitsluitend met JSON: \{"publiceren"/);
});

test("te lang: gericht inkorten met de vorige versie erbij, daarna pas de feitencontrole", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  let n = 0;
  const lang = { ...SYNTHESE, tekst: `${SYNTHESE.tekst}\n\n${"Nog een zin over de achtergrond van de wet die niemand nodig heeft. ".repeat(8)}` };
  const { client, labels } = model({ oordeel: () => oordeel("A16993") });
  const c2: ModelClient = { ...client, async tekst(a) { if (a.system.startsWith("Je bent eindredacteur")) { labels.push(a.label!); if (a.label!.endsWith("inkorten")) assert.match(a.user, /Je vorige versie/); return JSON.stringify(n++ ? SYNTHESE : lang); } return client.tekst(a); } };
  const r = await draaiOogst({ opslag, client: c2, nu: NU, config: { ...laadConfig(), overheidsbericht: "proef", maxSynthesesPerRun: 0 }, bronnen: [bron()], peil: [], generator: null, fetchFn: fetchPagina() });
  const regel = (r.stappen.find((s) => s.stap === ob.STAP)!.detail as { regels: ob.Regel[] }).regels[0];
  assert.equal(regel.uitkomst, "geschreven", regel.reden);
  assert.match(regel.controle!.poortEersteVersie.join(), /schrap minstens/);
  assert.deepEqual(labels, ["overheid:oordeel", "overheid:lezers", "overheid:synthese", "overheid:inkorten", "overheid:feitencontrole"]);
});

// Eigen rij voor Service-Public (30-12-2026). Pagina's zijn echte momentopnamen van 30-12-2026, koppen van berichten komen uit nv_berichten.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ModelAanroep, ModelClient } from "../lib/motor/ai";
import { laadConfig, leesOverheidsberichtStand } from "../lib/motor/config";
import { draaiOogst, poortMetHerkansing } from "../lib/motor/motor";
import { GeheugenOpslag } from "../lib/motor/opslag";
import * as ob from "../lib/motor/overheidsbericht";
import { isOverheidsvoorstel, leesVoorstel, voorstelReden } from "../lib/motor/overheidsvoorstel";
import type { Bericht, Cluster, StapResultaat, Synthese } from "../lib/motor/types";
import { poortBlokkade, redenTekst } from "../lib/redactie";
import { magBijBericht, voerActieUit } from "../lib/redactie-acties";
import type { Toegang } from "../lib/redactie-toegang";
import { magTochPlaatsen, overheidEerst, zichtbaarVoor } from "../lib/redactie-vandaag";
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

const groep = (uitkomst: string, citaat = "", bron = 0, voorwaarde = "", woorden: string[] = []) => ({ uitkomst, bron, citaat, voorwaarde, woorden });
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
const ronde = async (opslag: GeheugenOpslag, x: Antw, o: { stand?: "uit" | "proef" | "voorstel" | "aan"; nu?: number; extra?: Record<string, string>; prijs?: number } = {}) => {
  const { client, labels } = model(x, o.prijs);
  const r = await draaiOogst({ opslag, client, nu: o.nu ?? NU, config: { ...laadConfig(), overheidsbericht: o.stand ?? "proef", maxSynthesesPerRun: 0 }, bronnen: [bron()], peil: [], generator: null, fetchFn: fetchPagina(o.extra) });
  const stap = r.stappen.find((s) => s.stap === ob.STAP) as StapResultaat | undefined;
  return { r, stap, labels: labels.filter((l) => l.startsWith("overheid:")), regels: ((stap?.detail as { regels?: ob.Regel[] })?.regels ?? []) as ob.Regel[] };
};
const geplaatst = (kop: string, koppen: string[], o: Partial<Bericht> = {}): Bericht => ({ kop, samenvatting: kop, tekst: "x", categorie: "algemeen", score: 80, regime: "pers", status: "gepubliceerd", blokkadeRedenen: [], beeldUrl: "x", peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: koppen.map((k, n) => ({ naam: "x", origineleKop: k, datum: "2026-12-10T08:00:00Z", url: `https://x.test/${kop.length}/${n}` })), gepubliceerdOp: "2026-12-10T08:00:00.000Z", sleutel: kop, regelversie: 2, ...o });

test("schakelaar: de repo staat nooit op aan", () => {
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
  // De dag staat in de titel en niet in de gekozen zin (A17166): goed, maar alleen met precies die datum.
  const los = { ...p, titel: "Les plafonds augmentent dès le 1er janvier 2027" }, zonder = p.tekst.split("\n").find((a) => a.length > 40 && !ob.franseDatums(a).length)!.slice(0, 120).trim();
  const met = (dag: string) => ob.leesOordeel(JSON.stringify(oordeel("A16993", { datum: { ja: true, citaat: zonder, dag } })), los, NU)!;
  assert.equal(met("2027-01-01").ja, true); assert.match(met("2027-01-02").reden, /staat niet in het citaat/);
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
  const doe = async (x: Antw, stand: "proef" | "voorstel" = "voorstel") => {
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

test("stand voorstel: een concept voor de beheerder, nergens zichtbaar, persnieuws wordt er niet door verdrongen", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const lezers = { inwoner: groep("ja", "", 0, "alleen voor bepaalde merken", ["merken"]), niet_ingezetene: groep("ja", "", 0, "alleen voor bepaalde merken", ["merken"]) };
  const { regels, r } = await ronde(opslag, { oordeel: () => oordeel("A16993"), lezers }, { stand: "voorstel" });
  assert.equal(regels[0].uitkomst, "geschreven", regels[0].reden); assert.equal(regels[0].reden, "klaargezet als voorstel");
  const b = (await opslag.redactieBericht(regels[0].berichtId!))!;
  assert.deepEqual([b.status, b.soort], ["concept", "overheid"]);
  assert.ok(b.tekst.endsWith("\n\nBron: Service-Public, bijgewerkt 9 december 2026.")); assert.doesNotMatch(b.tekst, /officieel/i);
  assert.deepEqual(leesVoorstel(b), { bronregel: "Bron: Service-Public, bijgewerkt 9 december 2026", url: url("A16993"), geldt: [{ groep: "inwoner", uitkomst: "ja", voorwaarde: "alleen voor bepaalde merken" }, { groep: "niet_ingezetene", uitkomst: "ja", voorwaarde: "alleen voor bepaalde merken" }] });
  assert.equal(poortBlokkade(b), false); assert.equal(magTochPlaatsen(b), true);
  // Nergens zichtbaar zolang het een concept is.
  assert.equal((await opslag.berichten({ limiet: 9 })).length, 0); assert.equal(await opslag.bericht(b.id), null);
  assert.deepEqual(await opslag.tellingenSinds("2026-01-01"), {}); assert.equal(await opslag.telGepubliceerdSinds("2026-01-01"), 0);
  assert.equal((await opslag.berichten({ limiet: 9, kanaal: "zijbalk" })).length, 0);
  assert.doesNotMatch(JSON.stringify(r.aantallen), /voorstel/i);
  assert.deepEqual(await opslag.recenteBronKoppenMetDatum("2026-01-01"), []);
  assert.ok(!(await opslag.openItems("2026-12-01")).some((i) => i.url === url("A16993")), "de gewone rij maakt er geen tweede bericht van");
});

test("voorstel: alleen de beheerder ziet en plaatst het, ook server-side", async () => {
  const opslag = new GeheugenOpslag();
  const id = "11111111-1111-4111-8111-111111111111";
  const reden = voorstelReden({ geldt: [], bronregel: "Bron: Service-Public, bijgewerkt 9 december 2026", url: url("A16993") });
  await opslag.slaBerichtOp({ ...geplaatst("Tabak duurder", ["Tabac"], { regime: "overheid", soort: "overheid", status: "concept", blokkadeRedenen: [reden], beeldUrl: "https://nieuws.infofrankrijk.com/x.svg" }), id });
  const lijst = await opslag.berichtenVoorRedactie("2026-01-01", 9);
  assert.equal(zichtbaarVoor(lijst, false).length, 0); assert.equal(zichtbaarVoor(lijst, true).length, 1);
  const vrijwilliger: Toegang = { rol: "redacteur", naam: "V", id: "r1" } as Toegang, beheerder = { rol: "beheerder", naam: "B" } as Toegang;
  for (const actie of ["plaats", "weg", "bewerk", "kanalen", "beeld"]) assert.equal((await voerActieUit(opslag, vrijwilliger, { actie, id, kop: "Andere kop", samenvatting: "Lange genoeg samenvatting" }, fetch, { client: null })).melding, "Dit bericht bestaat niet.", actie);
  assert.equal(await magBijBericht(opslag, vrijwilliger, id), false);
  assert.equal((await opslag.redactieBericht(id))!.status, "concept");
  const u = await voerActieUit(opslag, beheerder, { actie: "plaats", id }, fetch, { client: null });
  assert.equal(u.ok, true, u.melding);
  const b = (await opslag.redactieBericht(id))!;
  assert.equal(b.status, "gepubliceerd"); assert.equal(isOverheidsvoorstel(b), false);
  assert.equal(await magBijBericht(opslag, vrijwilliger, id), true, "eenmaal geplaatst is het een gewoon bericht");
  // Een voorstel staat bovenaan.
  const oud = { ...b, id: "x", status: "concept" as const, blokkadeRedenen: [], regime: "pers" as const };
  assert.equal(overheidEerst([oud, { ...b, status: "concept" }])[0].id, id);
});

test("voorstel: verandert de pagina en klopt een zin niet meer, dan kan het niet meer geplaatst worden", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const een = await ronde(opslag, { oordeel: () => oordeel("A16993") }, { stand: "voorstel" });
  const id = een.regels[0].berichtId!;
  const nieuw = html("A16993").replace("Publié le 09 décembre 2026", "Publié le 09 décembre 2026 - Mise à jour le 11 décembre 2026");
  await opslag.opruimen("2099-01-01"); await opslag.upsertItems([sp("A16993", TABAK, "2026-12-10T23:00:00.000Z")]);
  const zinNu = zin("A16993", /1er janvier/);
  const twee = await ronde(opslag, { bijwerken: { afwijkingen: [{ zin: SYNTHESE.samenvatting, pagina: zinNu, nu: "De prijzen gaan op 1 februari omhoog." }] } }, { stand: "voorstel", nu: NU + 24 * 36e5, extra: { A16993: nieuw } });
  assert.equal(twee.regels[0].uitkomst, "bestaand bericht bijwerken", twee.regels[0].reden);
  const b = (await opslag.redactieBericht(id))!;
  assert.equal(magTochPlaatsen(b), false); assert.equal(isOverheidsvoorstel(b), true);
  assert.match(redenTekst(b)!, /^De overheidspagina bijgewerkt op 2026-12-11: .* 1 februari/);
});

test("stand aan werkt niet zonder de aparte bevestiging in de code; stand uit doet niets; onbekend is uit", async () => {
  assert.equal(ob.VANZELF_PLAATSEN_BEVESTIGD, false);
  assert.deepEqual(["uit", "proef", "voorstel", "aan", "AAN", null, true].map(leesOverheidsberichtStand), ["uit", "proef", "voorstel", "aan", "uit", "uit", "uit"]);
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  assert.equal((await ronde(opslag, {}, { stand: "uit" })).stap, undefined);
  const aan = await ronde(opslag, { oordeel: () => oordeel("A16993") }, { stand: "aan" });
  assert.match(String(aan.stap?.detail?.overgeslagen), /niet bevestigd/); assert.deepEqual(aan.labels, []);
  assert.equal((await opslag.berichtenVoorRedactie("2026-01-01", 9)).length, 0);
  // Met de bevestiging erbij plaatst hij wel, zonder voorstelreden.
  const gezien: (string | null)[] = [];
  const o = { opslag, client: model({ oordeel: () => oordeel("A16993") }).client, cfg: laadConfig(), nu: NU, vers: [], fetchFn: fetchPagina(), controleer: (s: Synthese, c: Cluster, k: ModelClient) => poortMetHerkansing(s, c, k, laadConfig()), plaats: async (_s: Synthese, _c: Cluster, v: string | null) => (gezien.push(v), "id") };
  await ob.draaiOverheidsbericht({ ...o, bevestigd: true }, "aan");
  assert.deepEqual(gezien, [null]);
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
  assert.equal(lees("2026-10-20T05:00:00Z").teVroeg, true); assert.equal(lees("2026-10-20T05:00:00Z").ja, false);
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
  assert.equal(lees({ inwoner: ja, niet_ingezetene: groep("onzeker") }, "nationaliteit").ok, false);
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
  const l = ob.leesLezers(JSON.stringify({ inwoner: groep("ja"), niet_ingezetene: { ...groep("nee"), voorwaarde: "Kost $1 minder" } }), "overig", [])!;
  const t = systeemSynthese({ sleutel: "", items: [item()], opdracht: ob.schrijfOpdracht({ kern: "Iets.", soort: "verandering", thema: "overig" }, l) });
  assert.doesNotMatch(t, /200 tot 300 woorden|sluit dan af met een alinea/);
  assert.match(t, /geldt NIET \(Kost \$1 minder\)/);
  assert.match(t, /Schrijf Franse eigennamen/, "de rest van regel 4 blijft staan");
  assert.match(t, /Antwoord uitsluitend met JSON: \{"publiceren"/);
});

test("na het verbeteren weer te lang: nog één vormronde en daarna opnieuw de hele controle", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const lang = { ...SYNTHESE, tekst: `${SYNTHESE.tekst}\n\n${"Nog een zin over de achtergrond van de wet die niemand nodig heeft. ".repeat(8)}` };
  const { client, labels } = model({ oordeel: () => oordeel("A16993") });
  let f = 0;
  const c2: ModelClient = { ...client, async tekst(a) {
    if (a.system.startsWith("Je bent een strenge feiten")) { labels.push(a.label!); return JSON.stringify({ fouten: f++ ? [] : [{ citaat: "alle tabakswinkels", uitleg: "staat er niet", ernst: "ernstig" }], vreemde_bronnen: [] }); }
    if (a.system.startsWith("Je bent eindredacteur")) { labels.push(a.label!); return JSON.stringify(a.label!.endsWith("verbeteren") ? lang : SYNTHESE); }
    return client.tekst(a);
  } };
  const r = await draaiOogst({ opslag, client: c2, nu: NU, config: { ...laadConfig(), overheidsbericht: "proef", maxSynthesesPerRun: 0 }, bronnen: [bron()], peil: [], generator: null, fetchFn: fetchPagina() });
  const regel = (r.stappen.find((x) => x.stap === ob.STAP)!.detail as { regels: ob.Regel[] }).regels[0];
  assert.equal(regel.uitkomst, "geschreven", regel.reden);
  assert.deepEqual(labels.slice(-2), ["overheid:inkorten", "overheid:feitencontrole"]);
  assert.equal(labels.filter((l) => l === "overheid:inkorten").length, 1);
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

// ---- Laatste herstelronde (30-12-2026): voorwaarden, verhuur, aansluiting, bewaarde termijnen
const kort = (zinnen: string) => ({ kop: "Een korte kop", samenvatting: "Een samenvatting.", tekst: `${"woord ".repeat(100)}.\n\n${zinnen}` });

test("verhuur, geval DPE: verhuurverbod zonder te zeggen welke verhuur houdt het bericht tegen", () => {
  const dpe = { titel: "Nouveau calcul du DPE", tekst: "Depuis le 1er janvier 2025, les logements classés G ne peuvent plus être proposés à la location." };
  assert.equal(ob.gaatOverVerhuur(dpe), true); assert.equal(ob.gaatOverVerhuur(pagina("A16993")), false);
  const l = ob.leesLezers(JSON.stringify(LEZERS), "overig", [])!, kijk = ob.berichtControle(dpe, l, "overig");
  const fout = kijk(kort("Sinds 1 januari 2025 mogen woningen met label G niet meer worden verhuurd.")).join();
  assert.match(fout, /hoofdverblijf van de huurder/);
  // Over vakantieverhuur zegt de tekst alleen iets als een bron dat zegt (proef 3: de feitencontrole vond geen bron voor "geldt niet voor vakantieverhuur").
  assert.deepEqual(kijk(kort("Een woning met label G mag je niet meer verhuren als hoofdverblijf van de huurder.")), []);
  assert.deepEqual(kijk(kort("De nieuwe berekening kan je label verbeteren.")), [], "verhuur weglaten mag");
});

test("voorwaarde, geval huurverhoging: gaat naar de schrijver en moet in de tekst staan, ook als het voor beide groepen geldt", () => {
  const v = "alleen als hoofdverblijf van de huurder, niet in elke gemeente met woningtekort";
  const l = ob.leesLezers(JSON.stringify({ inwoner: groep("ja", "", 0, v, ["hoofdverblijf", "niet in elke gemeente"]), niet_ingezetene: groep("ja", "", 0, v, ["hoofdverblijf", "niet in elke gemeente"]) }), "overig", [])!;
  assert.deepEqual(ob.voorwaarden(l), [{ voorwaarde: v, woorden: ["hoofdverblijf", "niet in elke gemeente"] }]);
  const o = ob.schrijfOpdracht({ kern: "Huurbeperking verlengd.", soort: "verandering", thema: "overig" }, l);
  assert.match(o, /MOET in de tekst staan/); assert.ok(o.includes(v));
  const kijk = ob.berichtControle({ tekst: "x" }, l, "overig");
  assert.match(kijk(kort("Wie vast verhuurt mag de huur beperkt verhogen; vakantieverhuur valt erbuiten.")).join(), /noem de voorwaarde.*"hoofdverblijf" en "niet in elke gemeente"/);
  assert.deepEqual(kijk(kort("Dit geldt bij verhuur als hoofdverblijf, niet voor vakantieverhuur. Het geldt niet in elke gemeente met woningtekort.")), []);
  // Toetswoorden als lijstje tussen haakjes (proef 3) komen er niet door; een gewone uitleg tussen haakjes wel.
  assert.match(kijk(kort("Dit geldt bij hoofdverblijf, niet in elke gemeente (hoofdverblijf, niet in elke gemeente).")).join(), /haal "\(hoofdverblijf, niet in elke gemeente\)" weg/);
  assert.deepEqual(kijk(kort("Dit geldt bij hoofdverblijf, niet in elke gemeente (zone tendue).")), []);
  assert.doesNotMatch(o, /\(hoofdverblijf, /);
  // Zonder opgegeven woorden kiest de code er zelf een.
  assert.deepEqual(ob.leesLezers(JSON.stringify({ inwoner: groep("ja", "", 0, "alleen bij winterbanden"), niet_ingezetene: groep("ja") }), "overig", [])!.groepen.inwoner.woorden, ["winterbanden"]);
});

test("verhuur: F2042 en F1314 worden altijd gelezen, met de zinnen die verderop staan", async () => {
  const fiche = `<h1>Encadrement des loyers</h1><p>${"Une première phrase générale sur le logement et son bail, sans rien de précis. ".repeat(2)}</p>${Array.from({ length: 20 }, (_, n) => `<p>Paragraphe numéro ${n} avec une longue explication qui ne concerne pas du tout notre question ici, vraiment.</p>`).join("")}<p>Les logements sociaux, les meublés de tourisme : titleContent et les sous-locations sont soumis à d'autres règles.</p>`;
  const f = ob.leesFiche(fiche, "u", /meublés de tourisme/)!;
  assert.match(f.tekst, /les meublés de tourisme et les sous-locations/);
  assert.ok(f.tekst.length < 6100);
  const opslag = new GeheugenOpslag(), gelezen: string[] = [];
  await opslag.upsertItems([sp("A16993", TABAK)]);
  const huur = html("A16993").replace('data-test="contenu-texte">', 'data-test="contenu-texte">Les bailleurs peuvent réviser le loyer de leur logement une fois par an. ');
  const f2 = (async (u: string) => (gelezen.push(String(u)), /vosdroits/.test(String(u)) ? new Response(fiche, { status: 200 }) : fetchPagina({ A16993: huur })(u))) as typeof fetch;
  await draaiOogst({ opslag, client: model({ oordeel: () => oordeel("A16993") }).client, nu: NU, config: { ...laadConfig(), overheidsbericht: "proef", maxSynthesesPerRun: 0 }, bronnen: [bron()], peil: [], generator: null, fetchFn: f2 });
  for (const u of ob.VERHUUR_PAGINAS) assert.ok(gelezen.includes(u), u);
});

test("zorg en pensioen: de aansluiting beslist, niet de woonplaats; belasting blijft streng", () => {
  const bron = [{ url: "a", titel: "Franchises médicales", tekst: "Le plafond annuel des franchises passe de 100 à 140 euros pour les assurés de l'Assurance maladie." }];
  const lees = (aansluiting: unknown, thema: ob.Thema = "zorg") => ob.leesLezers(JSON.stringify({ inwoner: groep("onzeker"), niet_ingezetene: groep("onzeker"), aansluiting }), thema, bron)!;
  const goed = { naam: "Assurance maladie", bron: 0, citaat: "pour les assurés de l'Assurance maladie" };
  const l = lees(goed);
  assert.equal(l.ok, true); assert.equal(l.aansluiting?.naam, "Assurance maladie");
  assert.equal(lees({ naam: "Assurance maladie", bron: 0, citaat: "een zin die er niet staat" }).ok, false);
  assert.equal(lees({ naam: "Agirc-Arrco", bron: 0, citaat: goed.citaat }).ok, false, "de naam moet in het citaat staan");
  assert.equal(lees(goed, "belasting").ok, false, "aansluiting helpt niet bij belasting");
  const kijk = ob.berichtControle({ tekst: bron[0].tekst }, l, "zorg");
  assert.match(kijk(kort("Het plafond gaat omhoog.")).join(), /noem in de samenvatting of de eerste alinea de aansluiting/);
  const s = { ...kort("Het plafond gaat omhoog."), samenvatting: "Dit geldt als je bent ingeschreven bij de Assurance maladie." };
  assert.deepEqual(kijk(s), []);
  assert.match(kijk({ ...s, tekst: `${s.tekst} Dit geldt alleen als je in Frankrijk woont.` }).join(), /niets over woonplaats/);
  assert.match(ob.schrijfOpdracht({ kern: "x", soort: "verandering", thema: "zorg" }, l), /aangesloten bij of geld krijgt van Assurance maladie/);
  assert.equal(ob.gegevensVoorstel(l, pagina("A16993"), url("A16993")).geldt[1].voorwaarde, "als je bent aangesloten bij Assurance maladie");
});

test("termijn te vroeg (A16903, taxe d'habitation): bewaard, ook na 30 dagen opruimen en een uitgevallen ronde, en zes weken vooraf terug", async () => {
  const D = "La taxe d'habitation sur les résidences secondaires doit être payée au plus tard le 15 décembre 2026.";
  const thrs = `<h1 id="titlePage" data-test="titre-page">Taxe d'habitation sur les résidences secondaires</h1><p data-test="date-page">Publié le 07 octobre 2026 - Service Public</p><p data-test="contenu-texte">${D}</p><footer id="footer">`;
  const termijn = () => ({ kern: "Taxe d'habitation tweede huis uiterlijk 15 december", soort: "termijn", thema: "overig", nieuws: { ja: true, citaat: D }, datum: { ja: true, citaat: D, dag: "2026-12-15" }, particulier: { ja: true, citaat: D }, merkbaar: { ja: true, citaat: D }, overzicht: false, tijdloos: false, reden: "" });
  const extra = { A16903: thrs }, x: Antw = { oordeel: termijn, dubbel: { kop: null, verhouding: "anders" } };
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([sp("A16903", "Taxe d'habitation", "2026-10-06T22:00:00.000Z")]);
  const bewaard = (s: StapResultaat | undefined) => ((s?.detail as { bewaard: ob.Bewaard[] }).bewaard).map((b) => `${b.url.slice(-6)} ${b.dag}`);
  const een = await ronde(opslag, x, { extra, nu: Date.parse("2026-10-07T17:00:00Z") });
  assert.equal(een.regels[0].uitkomst, "te vroeg"); assert.deepEqual(bewaard(een.stap), ["A16903 2026-12-15"]);
  // Volgende ronde: geen nieuw oordeel, wel doorgegeven. Het bronitem en de eerste ronde worden daarna opgeruimd.
  const twee = await ronde(opslag, x, { extra, nu: Date.parse("2026-10-20T17:00:00Z") });
  assert.deepEqual(twee.labels, []); assert.deepEqual(bewaard(twee.stap), ["A16903 2026-12-15"]);
  await opslag.opruimen("2099-01-01"); opslag.runs = opslag.runs.slice(-1);
  // Een ronde die afbrak schreef geen lijst; die telt niet als lege lijst.
  await opslag.slaRunOp({ gestartOp: "2026-10-25T03:00:00.000Z", droog: false, stappen: [{ stap: ob.STAP, ok: false, fout: "x", detail: { stand: "proef", regels: [] } }], aantallen: {}, fouten: [] });
  // Kostenstop: niets te doen, maar de lijst gaat mee.
  await opslag.slaRunOp({ gestartOp: "2026-10-31T03:00:00.000Z", droog: false, stappen: [{ stap: "verbruik", ok: true, detail: { dollar: 60 } }], aantallen: {}, fouten: [] });
  const stop = await ronde(opslag, x, { extra, nu: Date.parse("2026-10-31T17:00:00Z") });
  assert.match(String(stop.stap?.detail?.overgeslagen), /kostenstop/); assert.deepEqual(bewaard(stop.stap), ["A16903 2026-12-15"]);
  const terug = await ronde(opslag, x, { extra, nu: Date.parse("2026-11-04T17:00:00Z") });
  assert.equal(terug.regels[0]?.uitkomst, "geschreven", terug.regels[0]?.reden);
  assert.deepEqual(bewaard(terug.stap), [], "afgehandeld: van de lijst");
  assert.deepEqual((await ronde(opslag, x, { extra, nu: Date.parse("2026-11-05T17:00:00Z") })).labels, []);
});

test("bewaarde termijnen (A17346, woningaangifte): een regel uit een afgebroken ronde telt mee; een afgehandelde gaat eraf", () => {
  const regel = (uitkomst: ob.Regel["uitkomst"]) => ({ url: url("A17346"), titel: "Déclaration de biens immobiliers", feedDatum: "2026-04-20T00:00:00.000Z", uitkomst, reden: "", oordeel: { ja: false, reden: "", kern: "Bewoning opgeven uiterlijk 30 juni", datum: "2026-06-30", citaten: {}, soort: "termijn", thema: "belasting", teVroeg: true } }) as ob.Regel;
  const run = (detail: unknown) => ({ stappen: [{ stap: ob.STAP, ok: true, detail }] });
  assert.equal(ob.leesBewaard([run({ regels: [regel("te vroeg")] })]).get(url("A17346"))?.dag, "2026-06-30");
  assert.equal(ob.leesBewaard([run({ regels: [regel("te vroeg")] }), run({ regels: [regel("wacht")] })]).size, 1);
  assert.equal(ob.leesBewaard([run({ regels: [regel("te vroeg")] }), run({ regels: [regel("geschreven")] })]).size, 0);
  assert.equal(ob.leesBewaard([run({ regels: [], bewaard: [] })]).size, 0);
});

test("termijn (A16903): uiterlijk 15 december is niet vóór 15 december", () => {
  const l = ob.leesLezers(JSON.stringify(LEZERS), "overig", [])!, kijk = ob.berichtControle({ tekst: "x" }, l, "overig", "2026-12-15");
  assert.match(kijk({ ...kort("Je betaalt uiterlijk op tijd."), kop: "Taxe d'habitation tweede woning vóór 15 december" }).join(), /schrijf "uiterlijk 15 december"/);
  assert.deepEqual(kijk(kort("Je betaalt uiterlijk 15 december 2026.")), []);
  assert.deepEqual(ob.berichtControle({ tekst: "x" }, l, "overig")(kort("Dit gold al voor 15 december.")), [], "alleen bij een termijn");
});

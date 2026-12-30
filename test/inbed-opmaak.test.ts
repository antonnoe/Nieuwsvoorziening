// Opmaak /inbed (30-11-2026): datumregel, activiteitsdatum, afzendernamen, kopcorrectie en tekeningen bij elke tegel.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { datumTegel, activiteitsDatum, activiteitVoorbij, datumActiviteit } from "../lib/inbed-datum";
import { afzenderNaam } from "../lib/afzenders";
import { herstelKop } from "../lib/motor/kopcorrectie";
import { leesSynthese } from "../lib/motor/synthese";
import { kiesBeelden } from "../lib/inbed-beeld";
import { ILLUSTRATIES } from "../lib/motor/illustraties";
import { NETWERK_BRONNEN } from "../lib/netwerk";
import { GeheugenOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import { laadOverheidItems, laadNlfr, wisNlfrCache } from "../lib/inbed";
import { wisNetwerkCache } from "../lib/netwerk";

// Maandag 30 november 2026, 10:00 in Parijs (09:00 UTC).
const NU = Date.parse("2026-11-30T09:00:00Z");

test("datum: vandaag met tijd in Parijs, gisteren, ouder in korte vorm", () => {
  assert.deepEqual(datumTegel("2026-11-30T08:40:00Z", NU), { tekst: "Vandaag 09.40", vandaag: true }); // 08:40 UTC is 09:40 in Parijs
  assert.deepEqual(datumTegel("2026-11-29T20:00:00Z", NU), { tekst: "Gisteren", vandaag: false });
  assert.deepEqual(datumTegel("2026-11-27T11:00:00Z", NU), { tekst: "Vr 27 nov", vandaag: false });
  assert.deepEqual(datumTegel("2026-11-01T11:00:00Z", NU), { tekst: "Zo 1 nov", vandaag: false });
  assert.equal(datumTegel("onzin", NU), null);
});

test("datum: de dag volgt Parijs, niet UTC", () => {
  const laat = Date.parse("2026-11-30T23:30:00Z"); // 00:30 op 1 december in Parijs
  assert.equal(datumTegel("2026-11-30T22:30:00Z", laat)!.tekst, "Gisteren"); // 23:30 Parijs op 30 november
  assert.equal(datumTegel("2026-11-30T23:10:00Z", laat)!.tekst, "Vandaag 00.10");
});

test("activiteit: 'Zondag 21 februari, Kerkdienst' wordt Zo 21 feb, ook al kwam het bericht op 21 november binnen", () => {
  const ms = activiteitsDatum("Zondag 21 februari, Kerkdienst (Kerk+YouTube)", "ERN Paris nodigt uit", "2026-11-21T10:00:00Z", NU);
  assert.ok(ms !== null);
  assert.equal(datumActiviteit(ms!, NU).tekst, "Zo 21 feb");
  assert.equal(activiteitVoorbij(ms!, NU), false);
});

test("activiteit: verlopen verdwijnt, vandaag blijft, datum in de samenvatting telt alleen bij een activiteit", () => {
  const voorbij = activiteitsDatum("Kerkdienst op 22 november", "", "2026-11-15T10:00:00Z", NU)!;
  assert.equal(activiteitVoorbij(voorbij, NU), true);
  const vandaag = activiteitsDatum("Borrel op 30 november", "", "2026-11-20T10:00:00Z", NU)!;
  assert.equal(activiteitVoorbij(vandaag, NU), false);
  assert.equal(datumActiviteit(vandaag, NU).tekst, "Vandaag");
  assert.equal(activiteitsDatum("Nieuwe regels voor huurders", "De wet geldt sinds 12 november", "2026-11-20T10:00:00Z", NU), null);
  const sam = activiteitsDatum("Uitnodiging voor de borrel", "Kom op 12 december naar het café", "2026-11-20T10:00:00Z", NU)!;
  assert.equal(datumActiviteit(sam, NU).tekst, "Za 12 dec");
  // Een reeks: de eerstvolgende dag die nog niet voorbij is.
  const reeks = activiteitsDatum("Kerstmarkt van 5 t/m 6 december", "", "2026-11-20T10:00:00Z", NU)!;
  assert.equal(datumActiviteit(reeks, NU).tekst, "Za 5 dec");
});

test("afzendernamen: kort en Nederlands, vaste lijst met terugval", () => {
  assert.equal(afzenderNaam("Insee - publications conjoncturelles"), "Insee");
  assert.equal(afzenderNaam("Service-Public — particuliers"), "Service-Public");
  assert.equal(afzenderNaam("Service-Public — professionnels"), "Service-Public");
  assert.equal(afzenderNaam("vie-publique.fr"), "vie-publique");
  assert.equal(afzenderNaam("Nieuwe bron — rubriek"), "Nieuwe bron"); // terugval: deel voor het streepje
  assert.equal(afzenderNaam("voorbeeld.fr"), "voorbeeld");
  assert.equal(afzenderNaam(""), "");
  assert.doesNotMatch(Object.values({ a: afzenderNaam("Insee - publications conjoncturelles") }).join(" "), /conjoncturelles/);
});

test("kopcorrectie: Frans economie wordt Franse economie; het-woorden en goede koppen blijven staan", () => {
  assert.equal(herstelKop("Frans economie krimpt in derde kwartaal 2026"), "Franse economie krimpt in derde kwartaal 2026");
  assert.equal(herstelKop("Frans bedrijf kondigt ontslagen aan"), "Frans bedrijf kondigt ontslagen aan");
  assert.equal(herstelKop("Franse economie krimpt"), "Franse economie krimpt");
  assert.equal(herstelKop("Europees regeling voor grenscontroles"), "Europese regeling voor grenscontroles");
  assert.equal(herstelKop("Duits regering en Belgisch overheid"), "Duitse regering en Belgische overheid");
});

test("kopcorrectie zit in de synthese: kop en samenvatting worden hersteld", () => {
  const s = leesSynthese(JSON.stringify({ publiceren: true, kop: "Frans economie krimpt in derde kwartaal 2026", samenvatting: "De Frans economie kromp.", tekst: "Tekst.", categorie: "economie en ondernemen", relevantie: 70 }));
  assert.equal(s!.kop, "Franse economie krimpt in derde kwartaal 2026");
  assert.equal(s!.samenvatting, "De Franse economie kromp.");
});

test("tekeningen: elke tegel krijgt er een, voorbeelden uit de opdracht kiezen het verwachte beeld, geen dubbelen binnen de lijst", () => {
  const v = (kop: string, categorie: string, nederlanders = false) => ({ kop, samenvatting: "", categorie, nederlanders });
  const r = kiesBeelden([
    v("Belastingbrief: nieuwe aanslag", "economie en ondernemen"),
    v("Kinderbijslag van de CAF", "algemeen"),
    v("Pensioen voor gepensioneerden in twee landen", "algemeen"),
    v("Economische krimp en recessie", "economie en ondernemen"),
    v("Zondag 21 februari, Kerkdienst (Kerk+YouTube)", "toerisme en evenementen", true),
    v("Boekenmarkt in Montpellier", "toerisme en evenementen", true),
    v("Kerstmarkt van de vereniging", "toerisme en evenementen", true),
    v("Zoom-sessie over de belastingaangifte", "toerisme en evenementen", true),
    v("Nieuwjaarsborrel", "toerisme en evenementen", true),
    v("Informatieavond over zorg", "toerisme en evenementen", true),
    v("Wijn en kunst", "toerisme en evenementen", true),
    v("Wandeling door de Dordogne", "toerisme en evenementen", true),
    v("Iets zonder herkenbaar onderwerp", "toerisme en evenementen", true),
  ]).map((x) => x?.split("/").pop()?.replace(".svg", ""));
  assert.ok(r.every(Boolean));
  assert.deepEqual(r.slice(0, 4), ["economie-belastingbrief-fr", "algemeen-caf-loket-fr", "economie-pensioenbrief-twee-landen-nl", "economie-dalende-grafiek-fr"]);
  assert.deepEqual(r.slice(4, 12), ["toerisme-kerkdienst-nl", "toerisme-boekenmarkt-nl", "toerisme-kerstmarkt-nl", "toerisme-online-bijeenkomst-nl", "toerisme-borrel-vereniging-nl", "toerisme-lezing-informatieavond-nl", "toerisme-wijn-kunst-nl", "toerisme-wandeling-uitstapje-nl"]);
  assert.equal(new Set(r).size, r.length);
});

test("verenigingsreeks: 32 beelden (10 + 22 van 02-12-2026) met svg en png, groep, beschrijving, geen tekst in de svg", () => {
  const nieuw = ILLUSTRATIES.beelden.filter((i) => i.groep === "verenigingsleven" && i.formaat !== "band"); // de paginaband Verenigingen (28-12-2026) telt niet mee
  assert.equal(nieuw.length, 32);
  for (const i of nieuw) {
    assert.equal(i.binding, "nl");
    assert.ok(i.beschrijving && i.trefwoorden.length >= 3, i.id);
    for (const f of [i.svg, i.png]) assert.ok(existsSync(new URL(`../public${f}`, import.meta.url)), f);
    assert.doesNotMatch(readFileSync(new URL(`../public${i.svg}`, import.meta.url), "utf8"), /<text|<tspan/);
  }
});

const bericht = (n: number, o: Partial<OpgeslagenBericht> = {}): OpgeslagenBericht => ({
  id: `id-${n}`, soort: "overheid", kop: `Kop ${n}`, samenvatting: `Samenvatting ${n}`, tekst: "t", categorie: "algemeen", score: 80, regime: "overheid", status: "gepubliceerd", blokkadeRedenen: [],
  portemonnee: false, signaal: null, signaalBeoordeeld: true, beeldUrl: null, beeldCredit: null, peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: [{ naam: "Service-Public — particuliers", url: "https://service-public.gouv.fr/x", datum: "2026-11-29" }],
  gepubliceerdOp: new Date(Date.UTC(2026, 10, 29, 10, n)).toISOString(), regelversie: 3, ...o,
} as OpgeslagenBericht);

beforeEach(() => { wisNlfrCache(); wisNetwerkCache(); });

test("tab Overheid: korten en berichten hebben tekening, datum bovenaan en onderregel 'Afzender · Thema' zonder 'publications conjoncturelles'", async () => {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push(bericht(1));
  await o.overheidKortOpslaan([
    { itemUrl: "https://www.insee.fr/fr/statistiques/1", bronNaam: "Insee - publications conjoncturelles", bronDomein: "insee.fr", datum: "2026-11-30T08:40:00Z", titel: "Frans economie krimpt", samenvatting: "Het bbp kromp in het derde kwartaal.", thema: "economie", relevant: true, reden: null, gemaaktOp: "2026-11-30T08:50:00Z" },
    { itemUrl: "https://www.service-public.gouv.fr/2", bronNaam: "Service-Public — professionnels", bronDomein: "service-public.gouv.fr", datum: "2026-11-27T10:00:00Z", titel: "Belastingkalender", samenvatting: "Wanneer je belasting betaalt.", thema: "geld-belasting", relevant: true, reden: null, gemaaktOp: "2026-11-27T10:50:00Z" },
  ]);
  const items = (await laadOverheidItems(o, (c) => c, NU))!;
  assert.equal(items.length, 3);
  assert.ok(items.every((i) => i.beeld && i.datumTekst));
  assert.deepEqual(items.map((i) => i.datumTekst), ["Vandaag 09.40", "Gisteren", "Vr 27 nov"]);
  assert.deepEqual(items.map((i) => i.label), ["Insee · Economie", "Service-Public · algemeen", "Service-Public · Geld en belasting"]);
  assert.ok(items.every((i) => !/conjoncturelles/.test(i.label)));
  assert.ok(items.every((i) => !i.label.includes("Service-Public — ")));
  assert.equal(items[0].datumVandaag, true);
  assert.equal(items[0].titel, "Franse economie krimpt"); // kopcorrectie ook bij bestaande korten
});

test("tab NL'ers in FR: tekening en datum bij elke tegel, kerkdienst toont de datum van de dienst, afzender kort", async () => {
  const fx = (n: string) => readFileSync(new URL(`./fixtures/netwerk/${n}`, import.meta.url), "utf8");
  const bestand: Record<string, string> = { infofrankrijk: "infofrankrijk.xml", "verenigingen-kalender": "verenigingen.json", nihb: "nihb.xml", "stichting-goed": "goed.xml" };
  const f = (async (u: string) => new Response(fx(bestand[NETWERK_BRONNEN.find((x) => x.feed === u)!.id]), { status: 200 })) as unknown as typeof fetch;
  const r = (await laadNlfr(f, Date.parse("2026-11-28T19:00:00Z")))!;
  assert.ok(r.length > 5);
  assert.ok(r.every((i) => i.beeld && i.datumTekst && i.label.includes(" · ")));
  const kerk = r.find((i) => /Kerkdienst/.test(i.titel))!;
  assert.equal(kerk.datumTekst, "Zo 21 feb");
  assert.equal(kerk.label, "ERN Paris · Verenigingsleven");
  assert.equal(kerk.beeld, "/illustraties/toerisme-kerkdienst-nl.svg");
  assert.deepEqual(r.map((i) => i.datum), [...r.map((i) => i.datum)].sort().reverse()); // nieuwste bovenaan
});

test("tab NL'ers in FR: een verlopen activiteit verdwijnt uit de lijst", async () => {
  const fx = (n: string) => readFileSync(new URL(`./fixtures/netwerk/${n}`, import.meta.url), "utf8");
  const bestand: Record<string, string> = { infofrankrijk: "infofrankrijk.xml", "verenigingen-kalender": "verenigingen.json", nihb: "nihb.xml", "stichting-goed": "goed.xml" };
  const f = (async (u: string) => new Response(fx(bestand[NETWERK_BRONNEN.find((x) => x.feed === u)!.id]), { status: 200 })) as unknown as typeof fetch;
  const r = (await laadNlfr(f, Date.parse("2027-02-22T10:00:00Z")))!;
  assert.ok(!r || !r.some((i) => /Kerkdienst/.test(i.titel)));
});

test("tab Overheid: rubricering naar dienst telt per afzender, korte namen, meest voorkomend eerst; één dienst geeft geen knoppen", async () => {
  const { overheidDiensten } = await import("../lib/inbed");
  const i = (afzender: string) => ({ sleutel: afzender + Math.random(), titel: "t", samenvatting: "", url: "u", datum: "", label: "", afzender });
  assert.deepEqual(overheidDiensten([i("Insee"), i("Service-Public"), i("Service-Public")]), [{ naam: "Service-Public", aantal: 2 }, { naam: "Insee", aantal: 1 }]);
  assert.deepEqual(overheidDiensten([i("Insee"), i("Insee")]), []);
});

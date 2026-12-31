import test from "node:test";
import assert from "node:assert/strict";
import { noemtGeldigheid, datumUitLeeftijd, htmlNaarRegels, isOfficieel, isGeblokkeerd, kiesPassages, leesOfficieel, leesToets, OFFICIEEL, paginaDatum, waarschuwingenVan, datumWaarschuwingen, feitgetallen, isVoorwaardelijk, leesStand, ontbreektInCitaat, standWaarschuwingen, zeef, zoekOfficieel, type Pagina, type ProefBericht } from "../lib/motor/officieel";
import { FOUTEN, foutGevonden, metFout } from "../lib/proef-officieel";

const b = (o: Partial<ProefBericht> = {}): ProefBericht => ({ id: "x", kop: "Winterkoopjes duren een week langer", samenvatting: "Ze lopen tot en met 9 februari 2027.", tekst: "Een ministeriële regeling legt de verlenging vast. De aftrek daalt van 4.439 naar 1.000 euro.", soort: "pers", portemonnee: true, signaal: null, gepubliceerdOp: "2026-12-28T10:00:00Z", ...o });
const p = (o: Partial<Pagina> = {}): Pagina => ({ url: "https://www.economie.gouv.fr/soldes", titel: "Soldes d'hiver", datum: "2026-12-24", tekst: "Les soldes d’hiver se terminent le 9 février 2027.\nLe plafond passe à 1 000 € par foyer.", ingekort: false, ...o });
const antwoord = (o: Record<string, unknown>) => JSON.stringify({ beweringen: [{ bewering: "tot en met 9 februari 2027", soort: "datum", oordeel: "weersproken", pagina: 1, citaat: "se terminent le 9 février 2027", ernst: "ernstig", beter: "tot en met 1 000 februari", uitleg: "", ...o }] });

test("de site van de Assemblée nationale en de tipgevers zijn nooit een bron, ook niet via een subdomein", () => {
  for (const u of ["https://www.assemblee-nationale.fr/dyn/17", "https://questions.assemblee-nationale.fr/x", "http://assemblee-nationale.fr", "https://ASSEMBLEE-NATIONALE.FR./x", "https://www.connexionfrance.com/a", "https://frankrijkactueel.nl/a", "geen url"]) { assert.equal(isGeblokkeerd(u), true, u); assert.equal(isOfficieel(u), false, u); }
  assert.ok(!OFFICIEEL.some((d) => /assemblee|connexion|frankrijkactueel/.test(d)));
  assert.equal(isOfficieel("https://bofip.impots.gouv.fr/bofip/1"), true);
  assert.equal(isOfficieel("https://nepgouv.fr/"), false);
  assert.equal(isOfficieel("https://www.lefigaro.fr/"), false);
});
test("een doorverwijzing naar een geblokkeerd of vreemd adres wordt niet gevolgd", async () => {
  for (const [naar, status] of [["https://www.assemblee-nationale.fr/x", "geblokkeerd"], ["https://www.lefigaro.fr/x", "niet officieel"]]) {
    const bezocht: string[] = [];
    const f = (async (u: string) => { bezocht.push(u); return new Response(null, { status: 302, headers: { location: naar } }); }) as unknown as typeof fetch;
    const r = await leesOfficieel("https://www.senat.fr/a", "", [], f);
    assert.equal(r.poging.status, status); assert.equal(r.pagina, null); assert.deepEqual(bezocht, ["https://www.senat.fr/a"]);
  }
});
test("een weigering telt als niet gelezen", async () => {
  const r = await leesOfficieel("https://www.ameli.fr/a", "", [], (async () => new Response("nee", { status: 403 })) as unknown as typeof fetch);
  assert.equal(r.poging.status, "HTTP 403"); assert.equal(r.pagina, null);
});
test("zeef: regels en geld wel, overheid, bedrijfsprijzen en incidenten niet", () => {
  assert.equal(zeef(b()).door, true);
  assert.equal(zeef(b({ soort: "overheid" })).door, false);
  assert.equal(zeef(b({ kop: "TGV INOUI in 2027 gemiddeld 1,5 procent duurder", samenvatting: "Kaartjes worden duurder." })).door, false);
  assert.equal(zeef(b({ kop: "Trump laat Amerikaanse chipwet ingaan zonder te tekenen" })).door, false);
});
test("bevestigd en weersproken tellen alleen met een citaat dat op de pagina staat", () => {
  assert.equal(leesToets(antwoord({ oordeel: "bevestigd" }), b(), [p()])![0].oordeel, "bevestigd");
  const vals = leesToets(antwoord({ oordeel: "bevestigd", citaat: "se terminent le 16 février 2027" }), b(), [p()])![0];
  assert.equal(vals.oordeel, "niet te vinden"); assert.match(vals.verlaagd!, /citaat/);
  assert.equal(leesToets(antwoord({ oordeel: "bevestigd", pagina: 4 }), b(), [p()])![0].oordeel, "niet te vinden");
});
test("tegenspraak van een oude of ongedateerde pagina is geen weerlegging", () => {
  const f = { bewering: "van 4.439", citaat: "Le plafond passe à 1 000 € par foyer", beter: "van 1.000" };
  assert.equal(leesToets(antwoord(f), b(), [p()])![0].oordeel, "weersproken");
  assert.equal(leesToets(antwoord(f), b(), [p({ datum: "2026-04-01" })])![0].oordeel, "oudere stand");
  assert.equal(leesToets(antwoord(f), b(), [p({ datum: null })])![0].oordeel, "oudere stand");
  assert.equal(leesToets(antwoord({ ...f, beter: "naar 777 euro" }), b(), [p()])![0].oordeel, "niet te vinden");
  assert.equal(leesToets(antwoord({ ...f, beter: "" }), b(), [p()])![0].oordeel, "niet te vinden");
});
test("er bestaat geen goedkeuring: zonder tegenspraak alleen geen waarschuwing; onbruikbaar antwoord is null", () => {
  assert.deepEqual(waarschuwingenVan([], null, b(), []), []);
  assert.deepEqual(waarschuwingenVan(leesToets(antwoord({ oordeel: "niet te vinden" }), b(), [p()])!, null, b(), [p()]), []);
  assert.equal(leesToets("nee", b(), []), null);
});
test("bevestigd alleen als elk getal en elke datum in het citaat zelf staat", () => {
  assert.deepEqual([...feitgetallen("vanaf 1 januari 2027 vier weken en 4.439,50 euro", "nl")].sort(), [...feitgetallen("au 1er janvier 2027, quatre semaines, 4 439,5 €", "fr")].sort());
  assert.deepEqual(ontbreektInCitaat("de eerste ronde op 11 april en de tweede op 25 april", "le dimanche 11 avril 2027, pour le premier tour"), ["25"]);
  assert.deepEqual(ontbreektInCitaat("vijf weken", "à 5 semaines"), []);
  const half = leesToets(antwoord({ oordeel: "bevestigd", bewering: "van 4.439 naar 1.000 euro", citaat: "Le plafond passe à 1 000 € par foyer" }), b(), [p()])![0];
  assert.equal(half.oordeel, "niet zeker"); assert.match(half.verlaagd!, /4439/);
});
test("een voorwaardelijke wijs bewijst niets en spreekt niets tegen", () => {
  for (const c of ["La résiliation pourrait fragiliser les exploitations", "il serait porté", "ils devraient", "elle perdrait"]) assert.equal(isVoorwaardelijk(c), true, c);
  for (const c of ["le retrait de la loi", "sera versée le 1er février", "un extrait"]) assert.equal(isVoorwaardelijk(c), false, c);
  const pg = p({ tekst: "Les soldes pourraient se terminer le 9 février 2027." });
  for (const o of ["bevestigd", "weersproken"]) assert.equal(leesToets(antwoord({ oordeel: o, citaat: "pourraient se terminer le 9 février 2027", beter: "tot 9 maart" }), b(), [pg])![0].oordeel, "niet zeker");
});
test("vaste vraag: status verder dan officieel, of een andere ingangsdatum, geeft een waarschuwing", () => {
  const pg = p({ url: "https://www.senat.fr/x", datum: "2026-07-07", tekst: "Le projet de loi sera examiné en séance publique le mercredi 13 janvier 2027 au soir. Le I entre en vigueur le 1er janvier 2027." });
  const ruw = (o: object) => JSON.stringify({ beweringen: [], stand: { bericht: "in werking", officieel: "voorstel", pagina: 1, citaat: "sera examiné en séance publique le mercredi 13 janvier 2027", vanaf_bericht: "2027-07-01", vanaf_officieel: "2027-01-01", vanaf_pagina: 1, vanaf_citaat: "Le I entre en vigueur le 1er janvier 2027", ...o } });
  const w = (o: object, q = pg) => standWaarschuwingen(leesStand(ruw(o), [q]), b(), [q]).map((x) => x.soort);
  assert.deepEqual(w({}), ["stand", "ingangsdatum"]);
  assert.deepEqual(w({ bericht: "voorstel", vanaf_bericht: "2027-01-01" }), []);
  assert.deepEqual(w({ citaat: "verzonnen citaat over de wet", vanaf_bericht: "" }), []);
  // Een oude pagina zonder toekomstige stap zegt niets over de stand van nu.
  assert.deepEqual(w({ citaat: "Le I entre en vigueur le 1er", vanaf_bericht: "" }), []);
});
test("gratis datumcontrole: latere bron, besluit na het bericht, weekdag die niet klopt", () => {
  assert.equal(datumWaarschuwingen(b({ gepubliceerdOp: "2026-12-17T15:00:00Z", bronnen: [{ naam: "Sud Ouest", datum: "2026-12-29T11:51:09Z" }] })).length, 1);
  assert.equal(datumWaarschuwingen(b({ gepubliceerdOp: "2026-12-17T15:00:00Z", bronnen: [{ naam: "Sud Ouest", datum: "2026-12-18T08:00:00Z" }] })).length, 0);
  assert.match(datumWaarschuwingen(b({ tekst: "Het besluit is op 30 december in het Journal officiel gepubliceerd." }))[0].uitleg, /na de datum/);
  assert.match(datumWaarschuwingen(b({ tekst: "Het besluit van dinsdag 24 december." }))[0].uitleg, /donderdag/);
  for (const t of ["De Senaat stemt op donderdag 31 december.", "De wet wordt op 30 december afgekondigd.", "Op donderdag 24 december zijn meerdere wetten gepubliceerd.", "De regeling is aangenomen en gaat in, voor wie dat wil en kan aantonen dat het nodig is, op 1 januari 2027."]) assert.deepEqual(datumWaarschuwingen(b({ tekst: t })), [], t);
});
test("een lange pagina houdt de alinea met het getal; tabelrij blijft één regel; datum van de pagina", () => {
  const regels = htmlNaarRegels(`<body>${"<p>Autre chose sans rapport avec le sujet.</p><p>Encore un texte.</p>".repeat(400)}<p>Le plafond est fixé à 4 439 euros.</p><table><tr><td>Ancien</td><td>4 439</td></tr></table></body>`);
  const r = kiesPassages(regels, "van 4.439 naar", [], 500);
  assert.ok(r.ingekort && r.tekst.length <= 700 && r.tekst.includes("4 439 euros") && r.tekst.includes("Ancien | 4 439"));
  assert.equal(paginaDatum('<meta property="article:published_time" content="2026-01-02T00">', "Mis à jour le 1er décembre 2026"), "2026-12-01");
});
test("zoeken: alleen officiële treffers, kosten van zoekacties tellen mee", async () => {
  const r = await zoekOfficieel(b(), { messages: { create: async (q: Record<string, unknown>) => {
    assert.ok(!JSON.stringify(q.tools).includes("assemblee"));
    return { stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 100, server_tool_use: { web_search_requests: 2 } }, content: [{ type: "server_tool_use", input: { query: "soldes hiver 2027" } }, { type: "web_search_tool_result", content: [{ url: "https://www.assemblee-nationale.fr/x", title: "a" }, { url: "https://www.senat.fr/1", title: "b" }, { url: "https://www.entreprises.gouv.fr/2", title: "c" }] }, { type: "text", text: '{"paginas":["https://www.entreprises.gouv.fr/2","https://verzonnen.gouv.fr/3"]}' }] } as never;
  } } });
  assert.deepEqual(r.keuze, ["https://www.entreprises.gouv.fr/2", "https://www.senat.fr/1"]);
  assert.ok(r.dollar >= 0.02 && r.dollar < 0.021);
});
test("zoekt het model niet, dan hooguit twee keer aandringen; leeftijd uit de zoekresultaten wordt een datum", async () => {
  let n = 0;
  const r = await zoekOfficieel(b(), { messages: { create: async () => { n++; return { stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: '{"paginas":[]}' }] } as never; } } });
  assert.equal(n, 3); assert.deepEqual(r.keuze, []);
  assert.equal(datumUitLeeftijd("8 days ago", Date.parse("2026-12-31T03:00:00Z")), "2026-12-23");
  assert.equal(datumUitLeeftijd(null), null);
});
test("een oudere pagina weerlegt alleen als het citaat de geldigheid noemt", () => {
  assert.equal(noemtGeldigheid("Elle est de 1,7 % depuis le 1er août 2026", "2026-12-18T00:00:00Z"), true);
  assert.equal(noemtGeldigheid("Elle est de 1,7 % depuis le 1er août 2025", "2026-12-18T00:00:00Z"), false);
  assert.equal(noemtGeldigheid("Le plafond est de 4 439 euros", "2026-12-18T00:00:00Z"), false);
});
test("een lange pagina: per bewering de beste alinea via Franse vakwoorden, accenten als entiteit", () => {
  const regels = htmlNaarRegels(`<body>${Array.from({ length: 300 }, (_, n) => `<p>Conseil constitutionnel, consid&eacute;rant num&eacute;ro ${n}, loi de finances.</p>`).join("")}<p>L'abattement sur les pensions est plafonn&eacute; &agrave; 1 000 euros.</p></body>`);
  assert.ok(regels[0].includes("considérant numéro"));
  assert.ok(kiesPassages(regels, "", ["conseil constitutionnel loi de finances", "abattement pensions plafonné"], 600).tekst.includes("plafonné à 1 000 euros"));
});
test("een dossierpagina is zo nieuw als de laatste gebeurtenis die erop staat, nooit als een datum in de toekomst of vandaag", () => {
  const nu = Date.parse("2026-12-31T08:00:00Z"), t = "Publié le 7 juillet 2026. Mercredi 16 décembre 2026, l'Assemblée nationale a adopté le texte. Examen au Sénat le 13 janvier 2027. Nous sommes le 31 décembre 2026.";
  assert.equal(paginaDatum("", t, nu), "2026-12-16");
  assert.equal(paginaDatum("", "Règle en vigueur depuis le 1 mars 2026.", nu), null);
});
test("ingebouwde fouten: uniek, en alleen een waarschuwing over die fout telt als gevonden", () => {
  assert.equal(FOUTEN.filter((f) => f.naam.startsWith("f")).length, 14); assert.equal(FOUTEN.filter((f) => f.naam.startsWith("n")).length, 8);
  assert.equal(new Set(FOUTEN.map((f) => f.naam)).size, FOUTEN.length);
  const f = { naam: "t", basis: "x", wat: "", vindt: "16 februari", wissel: [["9 februari", "16 februari"]] };
  const n = metFout(b(), f);
  assert.match(n.samenvatting, /16 februari/);
  assert.throws(() => metFout(b(), { ...f, wissel: [["bestaat niet", "x"]] }));
  const l = leesToets(antwoord({ bewering: "tot en met 16 februari 2027", beter: "tot en met 9 februari 2027" }), n, [p()])!;
  assert.equal(foutGevonden(f, waarschuwingenVan(l, null, n, [p()])), true);
  assert.equal(foutGevonden(f, []), false);
});

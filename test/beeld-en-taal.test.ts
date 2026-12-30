// Klacht eigenaar 30-12-2026: beelden die een ander onderwerp suggereren en het bericht "Franse Covid long-platform komt er eindelijk".
// Echte koppen, samenvattingen en beelden van nieuws.infofrankrijk.com (test/fixtures/beelden-live-2026-12-30.json). Het model is nagebootst:
// deze tests bewaken wat de code met een goed antwoord doet, niet of het echte model zo antwoordt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ModelClient } from "../lib/motor/ai";
import { laadConfig } from "../lib/motor/config";
import { pasTaalToe, leesFeiten, SYSTEEM_FEITENCONTROLE } from "../lib/motor/feitencontrole";
import { beeldOpdracht, ILLUSTRATIES, kiesAfwisselend, kiesIllustratieMetModel, NEUTRALE_BEELDEN, VLAK_NAAST } from "../lib/motor/illustraties";
import { zonderMening } from "../lib/motor/kopcorrectie";
import { poortMetHerkansing } from "../lib/motor/motor";
import { SYSTEEM_SYNTHESE } from "../lib/motor/synthese";
import type { Cluster, Synthese } from "../lib/motor/types";
import { beeldAntwoord, item } from "./helpers";

type Live = { id: string; kop: string; samenvatting: string; categorie: string; beeldUrl: string; naam: string };
const live = JSON.parse(readFileSync(new URL("./fixtures/beelden-live-2026-12-30.json", import.meta.url), "utf8")) as Live[];
const nep = (passend: string[]): ModelClient => ({ async tekst(a) { return beeldAntwoord(a, passend)!; } });
const url = (id: string) => `https://nieuws.infofrankrijk.com/illustraties/${id}.svg`;

// Per bericht: het foute beeld van toen en wat een mens uit de beeldbank zou kiezen (leeg: er is niets passends).
const GEVALLEN: [string, string, string[]][] = [
  ["8da51756", "Huisarts", ["economie-supermarkt-fr", "economie-vismarkt-fr"]],
  ["ab8739d6", "Tolpoort", ["verkeer-perron-tgv-fr"]],
  ["da9179a3", "Stoplicht", ["verkeer-perron-tgv-fr"]],
  ["3ad11675", "Kok", ["economie-supermarkt-fr"]],
  ["9e287c06", "Belastingkantoor", ["economie-supermarkt-fr", "economie-speelgoed-fr"]],
  ["66b3b5bf", "France Travail", ["algemeen-huisarts-fr", "algemeen-functie-verpleegkundige-fr"]],
  ["dcb70f28", "Energiemeter", ["economie-centrale-bank-fr"]],
  ["a22255e6", "Beursgrafiek", ["economie-centrale-bank-fr"]],
  ["9b105a8e", "Postkantoor in het dorp", []],
  ["f6ed0a67", "Rotonde", ["verkeer-metro-staking-fr"]],
  ["20da28bd", "Chalets met lichtjes in de sneeuw", ["toerisme-feestverlichting-straat-fr"]],
];
for (const [id, fout, passend] of GEVALLEN) {
  const n = live.findIndex((b) => b.id.startsWith(id)), b = live[n];
  test(`beeld bij "${b.kop}": nooit meer ${fout}`, async () => {
    assert.equal(b.naam, fout);
    assert.ok(passend.every((p) => beeldOpdracht().includes(`\n${p} | `)), "het passende beeld staat nu altijd in de lijst van het model");
    const recent = live.slice(n + 1).map((x) => x.beeldUrl);
    const r = await kiesIllustratieMetModel(b, nep(passend), recent);
    assert.ok((passend.length ? passend : NEUTRALE_BEELDEN).includes(r!.illustratie.id), r!.illustratie.id);
    assert.equal(r!.keuze, passend.length ? "model" : "neutraal");
    // Ook als het enige passende beeld bij alle buren staat: liever een herhaling.
    if (passend.length === 1) assert.equal((await kiesIllustratieMetModel(b, nep(passend), Array(13).fill(url(passend[0]))))!.illustratie.id, passend[0]);
    // Zonder model is het nooit het foute beeld uit de aanvulling op alfabet.
    if (fout !== "Huisarts") assert.notEqual((await kiesIllustratieMetModel(b, null, recent))!.illustratie.naam, fout);
  });
}
test("afwisseling alleen tussen passende beelden: eerst niet bij de 13 nieuwste, dan niet vlak ernaast, dan herhalen", () => {
  const [a, b, c] = ["verkeer-perron-tgv-fr", "verkeer-metro-staking-fr", "algemeen-stad-parijs-fr"].map((id) => ILLUSTRATIES.beelden.find((i) => i.id === id)!);
  const vul = (n: number) => Array.from({ length: n }, (_, i) => url(`vulling-${i}`));
  assert.equal(kiesAfwisselend([a, b], [])!.id, a.id);
  assert.equal(kiesAfwisselend([a, b, c], [...vul(5), a.svg])!.id, b.id);
  assert.equal(kiesAfwisselend([a, b], [a.svg, ...vul(4), b.svg])!.id, b.id);
  assert.equal(kiesAfwisselend([a], [...vul(VLAK_NAAST), a.svg])!.id, a.id);
  assert.equal(kiesAfwisselend([a], [a.svg])!.id, a.id);
});
test("religieus beeld alleen met een eigen trefwoord in het bericht, ook als het model het kiest", async () => {
  const k: ModelClient = { async tekst(a) { return a.label === "beeld" ? "toerisme-kerststal-santons-fr\npolitiek-rechtszaal-fr" : a.user.includes("santons-fr") ? '{"beste":"toerisme-kerststal-santons-fr"}' : '{"beste":null}'; } };
  assert.equal((await kiesIllustratieMetModel({ kop: "Rechter verbiedt kerststal in gemeentehuis", samenvatting: "", categorie: "politiek" }, k))!.keuze, "neutraal");
  assert.notEqual((await kiesIllustratieMetModel({ kop: "Santons te zien in Aubagne", samenvatting: "", categorie: "toerisme en evenementen" }, k))!.illustratie.id, "toerisme-kerststal-santons-fr"); // sinds 30-12-2026 nooit meer een nieuwsbeeld
});

// ---- taal en stelligheid: het echte bericht 33c9ae92 ----
const vul = "Mensen met aanhoudende klachten na een besmetting kunnen straks een vragenlijst invullen, en die gegevens helpen onderzoekers om de ziekte beter te begrijpen. ";
const s0 = {
  kop: "Franse Covid long-platform komt er eindelijk",
  samenvatting: "Een decreet van 29 december maakt een gratis plek mogelijk waar mensen met aanhoudende klachten na Covid-19 zich kunnen laten registreren, vijf jaar na de wet.",
  tekst: `${vul.repeat(2)}\n\nWat betekent dit voor jou: heb je klachten, dan kun je je voortaan gratis laten registreren.`, categorie: "algemeen", relevantie: 70, portemonnee: false, beeldZoekterm: "", beeldZoektermen: [],
} as unknown as Synthese;
const c: Cluster = { sleutel: "x", items: [item({ url: "https://a.test/1", titel: "Covid long: le décret du 29 décembre 2026 crée la plateforme", samenvatting: "Loi du 24 janvier 2022, Covid-19" }), item({ url: "https://b.test/1", bronNaam: "Sud Ouest" }), item({ url: "https://c.test/1", bronNaam: "actu.fr" })] };
const TAAL = [
  { citaat: "Franse Covid long-platform komt er eindelijk", ernst: "taal", uitleg: "half Frans en een mening", beter: "Online meldpunt voor long covid komt er" },
  { citaat: "een gratis plek", ernst: "taal", uitleg: "het is een website", beter: "een gratis online meldpunt" },
];
function controle(rondes: unknown[][], schrijf = "") {
  let n = 0; const geschreven: string[] = [];
  const client: ModelClient = { async tekst(a) { if (a.system === SYSTEEM_FEITENCONTROLE) return JSON.stringify({ fouten: rondes[Math.min(n++, rondes.length - 1)], vreemde_bronnen: [] }); geschreven.push(a.user); return schrijf; } };
  return { client, geschreven, controles: () => n };
}
test("alleen taalpunten: door de code verbeterd, zonder herschrijven en zonder tweede controle", async () => {
  const m = controle([TAAL]);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig());
  assert.deepEqual([r.uitslag.ok, m.controles(), m.geschreven.length], [true, 1, 0], r.uitslag.redenen.join(";"));
  assert.equal(r.s.kop, "Online meldpunt voor long covid komt er");
  assert.match(r.s.samenvatting, /een gratis online meldpunt mogelijk/);
});
test("'voortaan' terwijl het nog niet open is: ernstig, wordt herschreven en daarna geplaatst", async () => {
  const goed = JSON.stringify({ ...s0, publiceren: true, tekst: s0.tekst.replace("dan kun je je voortaan gratis laten registreren", "dan kun je je straks gratis melden, de begindatum is nog niet bekend") });
  const m = controle([[...TAAL, { citaat: "voortaan", ernst: "ernstig", uitleg: "het decreet noemt geen begindatum" }], []], goed);
  const r = await poortMetHerkansing(s0, c, m.client, laadConfig());
  assert.deepEqual([r.uitslag.ok, m.controles(), m.geschreven.length], [true, 2, 1]);
  assert.match(r.s.tekst, /begindatum is nog niet bekend/);
  assert.doesNotMatch(m.geschreven[0], /half Frans/, "het taalpunt is al verbeterd en gaat niet nog eens mee");
});
test("een taalpunt houdt een bericht nooit tegen, ook niet als het niet te verbeteren is", async () => {
  const over = [{ citaat: "staat er niet", ernst: "taal", uitleg: "x", beter: "y" }];
  const m = controle([over], JSON.stringify({ ...s0, publiceren: true }));
  assert.equal((await poortMetHerkansing(s0, c, m.client, laadConfig())).uitslag.ok, true);
  assert.equal(m.geschreven.length, 1, "hooguit één verbeterronde");
});
test("pasTaalToe: geen nieuw getal, geen lap tekst, niets wat de poort afkeurt, feitfouten blijven over", () => {
  const f = (beter: string, ernst: "taal" | "klein" = "taal") => pasTaalToe(s0, [{ citaat: "een gratis plek", ernst, uitleg: "x", beter }], (x) => !x.samenvatting.includes("Le Monde")).over.length;
  assert.deepEqual([f("een website"), f("3 websites"), f("x".repeat(80)), f("Le Monde"), f("een website", "klein"), f("")], [0, 1, 1, 1, 1, 1]);
  assert.equal(leesFeiten(JSON.stringify({ fouten: TAAL, vreemde_bronnen: [] }), 3)!.fouten[0].beter, TAAL[0].beter);
});
test("gevoelswoord uit een nieuwe kop; aan het begin of als citaat blijft het staan", () => {
  assert.equal(zonderMening(s0.kop), "Franse Covid long-platform komt er");
  assert.equal(zonderMening("Trein rijdt helaas niet"), "Trein rijdt niet");
  for (const k of ["Eindelijk krijgt Lyon regen", "Minister: 'eindelijk rust'", "Online meldpunt voor long covid in Frankrijk"]) assert.equal(zonderMening(k), k);
});
test("de opdrachten noemen de vijf fouten uit dit bericht", () => {
  for (const t of [SYSTEEM_SYNTHESE, SYSTEEM_FEITENCONTROLE]) for (const w of ["eindelijk", "voortaan", "plek", "vijf"]) assert.ok(t.includes(w), w);
});

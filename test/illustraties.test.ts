import indexRuwJson from "../public/illustraties/index.json";
import { wanneerTekst } from "../lib/beeldmateriaal";
import { magNieuwsbeeld } from "../lib/motor/illustraties";
const indexRuw = indexRuwJson as { beelden: { dagen?: string[] }[] };
import test from "node:test";
import assert from "node:assert/strict";
import { ILLUSTRATIES, kiesIllustratie, illustratieResultaat, leesIllustraties, gaatOverNederland, NEUTRALE_BEELDEN, type IllustratieLijst } from "../lib/motor/illustraties";
import { beeldResultaat, type BeeldGenerator } from "../lib/motor/beeld";
import { maakUnsplashGenerator } from "../lib/motor/beeld-unsplash";
import { CATEGORIEEN } from "../lib/motor/types";
import { publiekBericht } from "../lib/motor/api";
import type { OpgeslagenBericht } from "../lib/motor/opslag";
import type { ModelClient } from "../lib/motor/ai";

const beeld = (id: string, categorie: string, binding: "fr" | "nl", trefwoorden: string[]) => ({ id, categorie, naam: id, binding, trefwoorden, svg: `/illustraties/${id}.svg`, png: `/illustraties/${id}.png` });
const lijst: IllustratieLijst = {
  afkomst: "x",
  beelden: [
    beeld("v-tol-fr", "reizen en verkeer", "fr", ["tol", "péage", "snelweg"]),
    beeld("v-trein-fr", "reizen en verkeer", "fr", ["trein", "sncf"]),
    beeld("v-fiets-nl", "reizen en verkeer", "nl", ["fiets", "paspoort"]),
    beeld("v-bus-nl", "reizen en verkeer", "nl", ["bus"]),
    beeld("e-markt-fr", "economie en ondernemen", "fr", ["markt"]),
  ],
};
const b = (kop: string, samenvatting = "", categorie = "reizen en verkeer") => ({ kop, samenvatting, categorie });

test("keuze op categorie: alleen beelden van de categorie van het bericht", () => {
  assert.equal(kiesIllustratie(b("Iets over de markt", "", "economie en ondernemen"), [], lijst)?.id, "e-markt-fr");
  for (const i of [b("Tol omhoog"), b("Trein staakt")]) assert.equal(kiesIllustratie(i, [], lijst)?.categorie, "reizen en verkeer");
});

test("onbekende categorie: toch een beeld uit de hele set, nooit null", () => {
  assert.ok(kiesIllustratie(b("x", "y", "bestaat niet"), [], lijst));
});

test("nl-voorrang bij Nederland, Nederlander, Nederlandse en NL; anders fr-voorrang", () => {
  for (const kop of ["Nederlanders in Frankrijk krijgen een brief", "Nederlandse pensioenen", "Nieuws over Nederland", "Regels voor NL-inwoners"]) {
    assert.equal(kiesIllustratie(b(kop), [], lijst)?.binding, "nl", kop);
  }
  assert.equal(kiesIllustratie(b("Het verkeer rijdt weer"), [], lijst)?.binding, "fr");
  assert.ok(!gaatOverNederland("Senegal en Anjou"));
});

test("trefwoordscore: accent- en hoofdletterongevoelig, de meeste treffers winnen", () => {
  assert.equal(kiesIllustratie(b("TOL en Péage op de snelweg", "De trein rijdt"), [], lijst)?.id, "v-tol-fr");
  assert.equal(kiesIllustratie(b("Staking bij SNCF", "De trein"), [], lijst)?.id, "v-trein-fr");
  assert.equal(kiesIllustratie(b("Nederlanders", "Paspoort en fiets"), [], lijst)?.id, "v-fiets-nl");
  assert.equal(kiesIllustratie(b("Nederlanders", "Een bus"), [], lijst)?.id, "v-bus-nl");
  const accent: IllustratieLijst = { afkomst: "x", beelden: [beeld("a-fr", "algemeen", "fr", ["pharmacie"]), beeld("b-fr", "algemeen", "fr", ["boulangerie"])] };
  assert.equal(kiesIllustratie(b("Pharmacíe sluit", "", "algemeen"), [], accent)?.id, "a-fr");
});

test("gelijke stand: het langst niet gebruikte beeld (buiten de 13 nieuwste), nooit gebruikt telt als langst, daarna vaste volgorde", () => {
  const u = (id: string) => `https://nieuws.infofrankrijk.com/illustraties/${id}.svg`;
  const vul = Array.from({ length: 13 }, (_, n) => u(`vulling-${n}`)); // de 13 nieuwste berichten staan met andere beelden
  assert.equal(kiesIllustratie(b("Neutraal"), [], lijst)?.id, "v-tol-fr", "vaste volgorde");
  assert.equal(kiesIllustratie(b("Neutraal"), [...vul, u("v-tol-fr")], lijst)?.id, "v-trein-fr", "nooit gebruikt gaat voor");
  assert.equal(kiesIllustratie(b("Neutraal"), [...vul, u("v-tol-fr"), u("v-trein-fr")], lijst)?.id, "v-trein-fr", "trein is langer geleden dan tol");
  // trefwoorden gaan voor recentheid
  assert.equal(kiesIllustratie(b("Tol"), [...vul, u("v-trein-fr")], lijst)?.id, "v-tol-fr");
});

test("resultaat: absolute SVG-url, credit met bron, maker, categorie, naam en PNG; basis uit NIEUWS_BASIS_URL", () => {
  const r = illustratieResultaat(b("Tol"), [], lijst)!;
  assert.equal(r.url, "https://nieuws.infofrankrijk.com/illustraties/v-tol-fr.svg");
  assert.deepEqual(r.credit, { bron: "Illustratie", maker: "Communities Abroad", categorie: "reizen en verkeer", naam: "v-tol-fr", png: "https://nieuws.infofrankrijk.com/illustraties/v-tol-fr.png", keuze: "trefwoord" });
  const oud = process.env.NIEUWS_BASIS_URL;
  process.env.NIEUWS_BASIS_URL = "https://test.example/";
  try {
    assert.equal(illustratieResultaat(b("Tol"), [], lijst)!.url, "https://test.example/illustraties/v-tol-fr.svg");
  } finally {
    if (oud === undefined) delete process.env.NIEUWS_BASIS_URL;
    else process.env.NIEUWS_BASIS_URL = oud;
  }
});

test("de echte set: elke categorie geeft altijd een beeld, bestanden bestaan", async () => {
  const { existsSync } = await import("node:fs");
  assert.ok(ILLUSTRATIES.beelden.length >= 70);
  for (const c of CATEGORIEEN) {
    for (const kop of ["Gewoon nieuws", "Qqqq", "Zzzz Nederland"]) {
      const i = kiesIllustratie({ kop, samenvatting: "", categorie: c });
      assert.ok(i && i.categorie === c, `${c}: ${kop}`);
      assert.ok(existsSync(`public${i.svg}`) && existsSync(`public${i.png}`), i.id);
    }
  }
});

test("faalt de lijst, dan geen illustratie en geen fout", () => {
  assert.deepEqual(leesIllustraties(null).beelden, []);
  assert.deepEqual(leesIllustraties({ beelden: "kapot" }).beelden, []);
  assert.deepEqual(leesIllustraties({ beelden: [{ id: 1 }, null, 5] }).beelden, []);
  assert.equal(kiesIllustratie(b("x"), [], { afkomst: "x", beelden: [] }), null);
});

const gen = (r: unknown): BeeldGenerator => ({ naam: "t", genereer: async () => r as never });

test("Unsplash met goede pasvorm gaat voor; zonder resultaat, fout of generator een illustratie", async () => {
  const inv = { kop: "Tol", samenvatting: "x", categorie: "reizen en verkeer" as const };
  const foto = await beeldResultaat(inv, gen({ url: "https://images.unsplash.com/a1", credit: { bron: "Unsplash", maker: "M" } }));
  assert.equal(foto?.url, "https://images.unsplash.com/a1");
  for (const g of [gen(null), { naam: "k", genereer: async () => { throw new Error("stuk"); } }, null]) {
    const r = await beeldResultaat(inv, g);
    assert.equal(r?.credit?.bron, "Illustratie");
    assert.match(r!.url, /^https:\/\/nieuws\.infofrankrijk\.com\/illustraties\/.+\.svg$/);
  }
});

test("Unsplash 403, 429 en zonder model: illustratie; recent wordt bijgewerkt", async () => {
  const mkFetch = (status: number) => (async () => new Response("", { status })) as unknown as typeof fetch;
  const inv = { kop: "Tol", samenvatting: "x", categorie: "reizen en verkeer" as const, zoektermen: ["toll road", "highway toll"] };
  for (const status of [403, 429]) {
    const recent: string[] = [];
    const r = await beeldResultaat({ ...inv, recent, client: { tekst: async () => '{"keuze":1,"cijfer":9}' } as ModelClient }, maakUnsplashGenerator(mkFetch(status), () => "k"));
    assert.equal(r?.credit?.bron, "Illustratie", String(status));
    assert.equal(recent[0], r!.url);
  }
  const r = await beeldResultaat({ ...inv, client: null }, maakUnsplashGenerator((async () => new Response(JSON.stringify({ results: [] }), { status: 200 })) as unknown as typeof fetch, () => "k"));
  assert.equal(r?.credit?.bron, "Illustratie");
});

test("zonder model en zonder treffer: neutrale beelden om de beurt, nooit een willekeurig beeld uit de categorie", async () => {
  const recent: string[] = [];
  const ids: string[] = [];
  for (let k = 0; k < 6; k++) ids.push((await beeldResultaat({ kop: "Zomaar iets", samenvatting: "", categorie: "algemeen", recent }, null))!.url.replace(/^.*\/|\.svg$/g, ""));
  assert.deepEqual(ids, [...NEUTRALE_BEELDEN, ...NEUTRALE_BEELDEN]);
});

test("publieke API: beeldPng achteraan voor illustraties, null voor foto's", () => {
  const basis: OpgeslagenBericht = { id: "i", kop: "K", samenvatting: "S", tekst: "T", categorie: "algemeen", score: 80, regime: "pers", status: "gepubliceerd", blokkadeRedenen: [], beeldUrl: null, gepubliceerdOp: "2026-11-28T08:00:00.000Z", peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: [] };
  const r = illustratieResultaat(b("Tol"), [], lijst)!;
  const p = publiekBericht({ ...basis, beeldUrl: r.url, beeldCredit: r.credit }, false) as Record<string, unknown>;
  assert.equal(p.beeldPng, "https://nieuws.infofrankrijk.com/illustraties/v-tol-fr.png");
  assert.equal(p.beeldUrl, r.url);
  assert.deepEqual(p.beeldCredit, r.credit);
  assert.equal(Object.keys(p).at(-1), "digitaal"); // beeldPng staat er vlak voor
  const f = publiekBericht({ ...basis, beeldUrl: "https://images.unsplash.com/a", beeldCredit: { bron: "Unsplash", maker: "M", makerUrl: "u", bronUrl: "b" } }, false) as Record<string, unknown>;
  assert.equal(f.beeldPng, null);
  assert.equal((publiekBericht(basis, false) as Record<string, unknown>).beeldPng, null);
});

test("0 treffers in de eigen categorie: hoogste trefwoordscore over de hele set (echte berichten)", () => {
  const a9 = kiesIllustratie({ kop: "Vrachtwagen belandt op middenberm A9 bij Gigean, verkeer richting Montpellier verstoord", samenvatting: "", categorie: "algemeen" });
  assert.equal(a9?.id, "verkeer-snelweg-file-fr");
  const tanker = kiesIllustratie({ kop: "Gekapseisde tanker bij Ibiza wordt naar Cartagena gesleept", samenvatting: "De tanker wordt naar de Spaanse haven Cartagena gesleept.", categorie: "natuur en rampen" });
  assert.equal(tanker?.id, "natuur-gestrand-schip-fr");
  // alles 0: blijft in de eigen categorie
  assert.equal(kiesIllustratie({ kop: "Qqqq", samenvatting: "", categorie: "politiek" })?.categorie, "politiek");
});

test("onderschrift: illustratie zonder categorie en link, Unsplash met fotograaf en bron", async () => {
  const { onderschrift } = await import("../lib/site");
  assert.deepEqual(onderschrift({ bron: "Illustratie", maker: "Communities Abroad", naam: "Markthal" }), { soort: "illustratie", tekst: "Markthal · illustratie Communities Abroad" });
  assert.deepEqual(onderschrift({ bron: "Illustratie" }), { soort: "illustratie", tekst: "illustratie Communities Abroad" });
  assert.deepEqual(onderschrift({ bron: "Unsplash", maker: "Marie Dupont" }), { soort: "foto", maker: "Marie Dupont", bron: "Unsplash" });
  assert.equal(onderschrift(null), null);
});

test("scoreregel: kop telt 2, samenvatting 1, trefwoord hooguit één keer; hoogste score over de hele set, dan eigen categorie", () => {
  const l: IllustratieLijst = { afkomst: "x", beelden: [
    beeld("a-fr", "algemeen", "fr", ["oorlog"]),
    beeld("n-fr", "natuur en rampen", "fr", ["honger", "droogte"]),
  ] };
  assert.equal(kiesIllustratie(b("Honger door oorlog", "droogte", "algemeen"), [], l)?.id, "n-fr"); // 2+1 tegen 2
  assert.equal(kiesIllustratie(b("Honger en honger", "honger", "algemeen"), [], l)?.id, "n-fr"); // niet dubbel geteld
  // gelijke score: eigen categorie gaat voor
  assert.equal(kiesIllustratie(b("Oorlog en honger", "", "algemeen"), [], l)?.id, "a-fr");
  assert.equal(kiesIllustratie(b("Oorlog en honger", "", "natuur en rampen"), [], l)?.id, "n-fr");
});

test("echte koppen kiezen de passende illustratie", () => {
  const k = (kop: string, categorie: string, samenvatting = "") => kiesIllustratie({ kop, samenvatting, categorie })?.id;
  assert.ok(["natuur-voedselhulp-zakken-fr", "natuur-lege-kom-droog-land-fr"].includes(k("VN-organisaties waarschuwen voor toenemende honger in 16 regio's door oorlog en El Niño", "algemeen", "Honger neemt toe.")!));
  assert.equal(k("Sarkozy, Bruni en Marchand in 2027 voor de rechter", "politiek"), "politiek-rechtszaal-fr");
  assert.equal(k("Macron reist naar China voor staatsbezoek", "politiek"), "politiek-presidentsvliegtuig-rode-loper-fr");
  assert.equal(k("Cyberaanval treft Frans persbureau, platform voor foto's en video's offline", "algemeen"), "algemeen-laptop-slot-cyber-fr");
  assert.equal(k("Gestrand vrachtschip bij Lit-et-Mixe moet dinsdag vlot worden getrokken", "natuur en rampen"), "natuur-gestrand-schip-fr");
});

test("alle illustraties in de index hebben een bestaand svg- en png-bestand", async () => {
  const { existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  assert.equal(ILLUSTRATIES.beelden.length, 439); // 30-12-2026: + Saint-Sylvestre; 30-12-2026: + 12 dagelijks nieuws; 30-12-2026: + 18 extra dagbanners; 30-12-2026: + 32 dagbanners februari tot en met december; 30-12-2026: + 13 dagbanners januari; 30-12-2026: + 9 Digitale veiligheid; 28-12-2026: + Handige sites, twee feestbanners en vier paginabanden (banden)
  assert.equal(new Set(ILLUSTRATIES.beelden.map((i) => i.id)).size, 439);
  for (const i of ILLUSTRATIES.beelden) {
    assert.ok(existsSync(join(process.cwd(), "public", i.svg)), i.svg);
    assert.ok(existsSync(join(process.cwd(), "public", i.png)), i.png);
  }
});

test("Nederland-onderwerp: nl-beeld met treffer krijgt +3, bij alles 0 gaat een nl-beeld voor (echte koppen)", () => {
  const k = (kop: string, categorie: string) => kiesIllustratie({ kop, samenvatting: "", categorie })?.id;
  assert.equal(k("Nederlanders in Frankrijk moeten pensioenbrief uit twee landen controleren", "economie en ondernemen"), "economie-pensioenbrief-twee-landen-nl");
  assert.equal(k("Nederlandse kampeerders met caravan vast op de A7", "reizen en verkeer"), "verkeer-caravan-geel-kenteken-nl");
  assert.equal(k("Nederlanders vieren Koningsdag op een terras in de Dordogne", "merkwaardig"), "merkwaardig-oranje-terras-nl");
  assert.equal(k("Sarkozy, Bruni en Marchand in 2027 voor de rechter", "politiek"), "politiek-rechtszaal-fr");
  const l: IllustratieLijst = { afkomst: "x", beelden: [beeld("a-fr", "algemeen", "fr", ["storm"]), beeld("b-nl", "economie en ondernemen", "nl", ["svb"])] };
  assert.equal(kiesIllustratie(b("Nederlanders zonder treffer", "", "algemeen"), [], l)?.id, "b-nl"); // alles 0: nl uit de hele set
  assert.equal(kiesIllustratie(b("Storm bij Nederland en svb", "", "algemeen"), [], l)?.id, "b-nl"); // 3+2 tegen 2
  assert.equal(kiesIllustratie(b("Storm", "", "algemeen"), [], l)?.id, "a-fr"); // geen Nederland: ongewijzigd
});

test("nieuwe reeksen: echte koppen kiezen het passende beeld", () => {
  const k = (kop: string, categorie: string) => kiesIllustratie({ kop, samenvatting: "", categorie });
  assert.ok(["natuur-overstroming-dorp-fr", "algemeen-stad-nice-fr"].includes(k("Overstromingen in Nice: Promenade des Anglais afgesloten", "natuur en rampen")!.id));
  assert.equal(k("Nieuwe regels voor de DPE: verhuurverbod voor slecht geïsoleerde woningen uitgesteld", "politiek")?.id, "algemeen-klus-energielabel-dpe-fr");
  assert.equal(k("Ma Prime Rénov: minder subsidie voor warmtepompen in 2027", "economie en ondernemen")?.id, "algemeen-klus-warmtepomp-fr");
  assert.equal(k("Overvolle gevangenissen: recordaantal gedetineerden", "algemeen")?.id, "algemeen-gevangenis-fr");
  assert.ok(["algemeen-sport-wielrennen-fr", "algemeen-stad-lille-fr"].includes(k("Tour de France 2027 start in Lille", "algemeen")!.id));
  assert.equal(k("Elfstedentocht? Nederlanders in Frankrijk missen het natuurijs", "merkwaardig")?.id, "algemeen-schaatsers-ijs-nl");
  const be = k("Belgen in Frankrijk: Brussel past regels voor kinderbijslag aan", "algemeen")!;
  assert.ok(be.binding === "nl" || be.id === "algemeen-caf-loket-fr", be.id);
  assert.equal(k("CAF verhoogt de huurtoeslag (APL) per 1 januari", "economie en ondernemen")?.id, "algemeen-caf-loket-fr");
  assert.notEqual(k("Inflatie daalt in november", "economie en ondernemen")?.id, "natuur-rivierdal-fr");
});

test("index: geen dubbele id's en geen verboden korte trefwoorden (woordbegin-matches)", () => {
  const verboden = new Set(["weg", "dal", "ai", "top", "wet", "bos", "vis", "ov", "app", "eu", "gas", "lek", "ev", "x", "lot", "caf", "pers", "nederland"]);
  const ids = ILLUSTRATIES.beelden.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const i of ILLUSTRATIES.beelden) {
    for (const t of i.trefwoorden) assert.ok(!verboden.has(t.toLowerCase().trim()), `${i.id}: ${t}`);
  }
});

test("loon en krimp: de minimumloon-kop en de recessie-kop kiezen de nieuwe economiebeelden", () => {
  const k = (kop: string, samenvatting: string) => kiesIllustratie({ kop, samenvatting, categorie: "economie en ondernemen" })?.id;
  assert.equal(k("Minimumloon in Frankrijk stijgt op 1 december", "Het smic gaat omhoog voor werknemers."), "economie-loonstrook-fr");
  assert.equal(k("Frankrijk officieel in recessie na tweede kwartaal met krimp", "Het bbp krimpt."), "economie-dalende-grafiek-fr");
});

test("agenda-reeks (02-12-2026): groepen brocante, markt, kerstmarkt, concert en feest zijn gevuld", () => {
  const per = new Map<string, number>();
  for (const i of ILLUSTRATIES.beelden) per.set(i.groep ?? "", (per.get(i.groep ?? "") ?? 0) + 1);
  for (const g of ["brocante", "markt", "kerstmarkt", "concert", "feest"]) assert.ok((per.get(g) ?? 0) >= 2, g);
  const k = (kop: string, samenvatting = "", categorie = "toerisme en evenementen") => kiesIllustratie({ kop, samenvatting, categorie })?.id;
  assert.equal(k("Grote brocante en vide-grenier op het dorpsplein", "Rommelmarkt met tweedehands spullen."), "toerisme-brocante-plein-platanen-fr");
});

test("kerststal en processie (bewuste uitzondering, 02-12-2026): smalle trefwoorden, nooit gekozen voor een nieuwskop over het verbod op een kerststal in een gemeentehuis", () => {
  for (const id of ["toerisme-processie-straat-fr"]) {
    const i = ILLUSTRATIES.beelden.find((b) => b.id === id)!;
    assert.equal(i.groep, "feest");
    assert.ok(i.trefwoorden.length <= 4, id);
    assert.ok(!i.trefwoorden.includes("kerststal") && !i.trefwoorden.includes("crèche"), id);
  }
  const kop = "Mairie moet kerststal weghalen na rechterlijke uitspraak over laïcité";
  const samenvattingen = ["", "Een rechter oordeelt dat de kerststal in het gemeentehuis in strijd is met de laïcité; de crèche moet weg.", "De burgemeester moet de crèche de Noël uit de mairie halen."];
  for (const categorie of ["politiek", "algemeen", "toerisme en evenementen", "merkwaardig"])
    for (const s of samenvattingen) assert.notEqual(kiesIllustratie({ kop, samenvatting: s, categorie })?.id, "toerisme-kerststal-santons-fr", `${categorie} / ${s}`);
});

test("verenigingsreeks 2 en cultuur (02-12-2026): 26 beelden, geen tekst in de SVG, typische koppen kiezen het verwachte beeld", async () => {
  const { readFileSync } = await import("node:fs");
  const nieuw = ILLUSTRATIES.beelden.filter((i) => i.id.startsWith("toerisme-") && (i.groep === "verenigingsleven" || i.groep === "cultuur"));
  assert.ok(nieuw.length >= 26);
  for (const i of nieuw) assert.ok(!/<text[\s>]/i.test(readFileSync(`public${i.svg}`, "utf8")), `tekst in ${i.id}`);
  const k = (kop: string, samenvatting = "", categorie = "toerisme en evenementen") => kiesIllustratie({ kop, samenvatting, categorie })?.id;
  assert.equal(k("Koningsdag in Frankrijk"), "toerisme-koningsdag-nl");
  assert.equal(k("Bridgemiddag van de vereniging"), "toerisme-bridge-kaartmiddag-nl");
  assert.equal(k("Sinterklaas komt aan met de stoomboot"), "toerisme-sinterklaas-stoomboot-nl");
  assert.equal(k("Pakjesavond voor de kinderen"), "toerisme-pakjesavond-nl");
  assert.ok(["toerisme-nieuwjaarsreceptie-nl", "toerisme-borrel-vereniging-nl"].includes(k("Nieuwjaarsreceptie in Frankrijk")!)); // beide passen, de borrel had dit trefwoord al
  assert.equal(k("Vernissage in de galerie d'art"), "toerisme-vernissage-galerie-fr");
  assert.equal(k("Straattheater in Aurillac"), "toerisme-straattheater-fr");
  assert.equal(k("Oldtimershow bij het kasteel"), "toerisme-oldtimershow-nl");
});

test("verenigingsreeks 2: algemene nieuwskoppen kiezen nooit een verenigingsbeeld", () => {
  const k = (kop: string, categorie: string) => kiesIllustratie({ kop, samenvatting: "", categorie })?.id;
  const nieuw = new Set(ILLUSTRATIES.beelden.filter((i) => i.groep === "verenigingsleven" && i.id.endsWith("-nl")).map((i) => i.id));
  const echte: [string, string][] = [
    ["Golf van hitte treft Zuid-Frankrijk", "natuur en rampen"], ["Koorts bij kinderen: artsen waarschuwen", "algemeen"],
    ["Galeries Lafayette sluit winkels", "economie en ondernemen"], ["Barbecue verboden vanwege bosbrandgevaar", "natuur en rampen"],
    ["Macron houdt nieuwjaarstoespraak", "politiek"], ["Fietsen op de snelweg verboden", "reizen en verkeer"],
    ["Rit naar de rechter: Franse spoorstaking", "reizen en verkeer"], ["Frankrijk in recessie", "economie en ondernemen"],
  ];
  for (const [kop, cat] of echte) assert.ok(!nieuw.has(k(kop, cat)!), `${kop} -> ${k(kop, cat)}`);
});

test("kerkconcert (02-12-2026): kerkelijke concertkoppen kiezen dit beeld, gewone koppen niet", () => {
  const cat = "toerisme en evenementen";
  for (const kop of ["Orgelconcert in de kathedraal", "Kerkconcert met gospel in Bergerac"]) {
    assert.equal(kiesIllustratie(b(kop, "", cat), [], ILLUSTRATIES)?.id, "toerisme-kerkconcert-fr", kop);
  }
  for (const kop of ["Staking bij de SNCF", "Nieuwe regels voor de belasting op tweede woningen", "Gospel van de dag in de Assemblée"]) {
    assert.notEqual(kiesIllustratie(b(kop, "", "algemeen"), [], ILLUSTRATIES)?.id, "toerisme-kerkconcert-fr", kop);
  }
});

test("digitale veiligheid: echte koppen krijgen elk een eigen beeld (30-12-2026)", () => {
  const koppen: [string, string, string, string][] = [
    ["Boetes online betalen tijdelijk niet mogelijk", "Na een vermoedelijke cyberaanval is de site voor Franse verkeersboetes opgeschort.", "reizen en verkeer", "verkeer-boetesite-dicht-fr"],
    ["Cyberaanvallen: gegevens gestolen, oplichters actief", "Na een hack bij een goudhandelaar bellen oplichters klanten als nepgendarmes.", "algemeen", "algemeen-nepagent-telefoon-fr"],
    ["Cyberaanval bij Binnenlandse Zaken, boetesite dicht", "Ook een mailsysteem van het ministerie van Binnenlandse Zaken is getroffen.", "algemeen", "politiek-ministerie-op-slot-fr"],
    ["Golf van cyberaanvallen treft Frankrijk", "Bedrijven, een ziekenhuis en mediasites zijn de afgelopen dagen gehackt.", "algemeen", "algemeen-serverruimte-alarm-fr"],
    ["Datalek bij laboratoriumketen Cerballiance", "Een netwerk van 700 medische laboratoria waarschuwt patiënten.", "algemeen", "algemeen-laboratorium-datalek-fr"],
    ["Datalek ziekenhuis Bordeaux treft bijna 4 miljoen mensen", "Het ziekenhuis waarschuwt patiënten voor verdachte berichten.", "algemeen", "algemeen-patientendossier-gelekt-fr"],
  ];
  for (const [kop, samenvatting, categorie, id] of koppen) assert.equal(kiesIllustratie({ kop, samenvatting, categorie: categorie as never }, [])?.id, id, kop);
  // Gewoon nieuws over dezelfde winkels, ziekenhuizen en boetes krijgt nooit een hackplaatje.
  const digitaal = new Set(ILLUSTRATIES.beelden.filter((i) => i.groep === "digitale veiligheid").map((i) => i.id));
  for (const kop of ["Ziekenhuis Lyon opent nieuwe spoedafdeling voor patiënten", "Ikea opent winkel in Nice", "Leclerc verlaagt brandstofprijzen", "Laboratorium vindt nieuw medicijn", "Hogere boetes voor te hard rijden", "Minister van Binnenlandse Zaken bezoekt Calais"])
    assert.ok(!digitaal.has(kiesIllustratie({ kop, samenvatting: "", categorie: "algemeen" as never }, [])!.id), kop);
});

test("reeks dagelijks nieuws (30-12-2026): koppen kiezen het bedoelde beeld, gewone koppen worden niet gekaapt", async () => {
  const { readFileSync } = await import("node:fs");
  const koppen: [string, string, string, string][] = [
    ["Terugroepactie gerookte zalm bij Intermarché", "Een partij gerookte zalm is teruggeroepen wegens listeria.", "algemeen", "economie-terugroepactie-levensmiddelen-fr"],
    ["Terugroepacties speelgoed en bocalgerechten", "Een houten speelgoedpanda met verstikkingsgevaar.", "algemeen", "economie-terugroepactie-speelgoed-fr"],
    ["ECB raadt contant geld in huis aan bij cyberaanvallen", "Het aantal ict-incidenten bij banken is verdubbeld, meldt een toezichthouder van de ECB.", "economie en ondernemen", "economie-contant-geld-fr"],
    ["Winteruitverkoop in Frankrijk duurt een week langer", "De winterkoopjes beginnen op 6 januari.", "economie en ondernemen", "economie-uitverkoop-etalage-fr"],
    ["Franse prijzen en regels veranderen op 1 januari 2027", "Onder meer de gasprijs en verzekeringen stijgen.", "economie en ondernemen", "algemeen-nieuwe-regels-januari-fr"],
    ["Treinkaartjes worden duurder", "De SNCF verhoogt de treintarieven.", "reizen en verkeer", "verkeer-treinkaartje-tarieven-fr"],
    ["Nachtbus Parijs rijdt vaker", "De Noctilien krijgt extra ritten.", "reizen en verkeer", "verkeer-nachtbus-halte-fr"],
    ["Vaccinatie tegen mazelen verplicht voor zorgpersoneel", "", "algemeen", "algemeen-vaccinatie-prikboekje-fr"],
    ["Mon espace santé: je medisch dossier online", "", "algemeen", "algemeen-online-zorgdossier-fr"],
    ["Afvalbelasting 26 procent hoger dan in 2020", "De huisvuilbelasting TEOM is in vijf jaar tijd gestegen.", "economie en ondernemen", "algemeen-afvalcontainers-fr"],
    ["Frankrijk veroordeeld om nitraat in drinkwater", "", "algemeen", "algemeen-drinkwater-kraan-fr"],
    ["Livret A mogelijk naar 2,5 % rente in februari", "De rente op het populaire Franse spaarboekje kan stijgen.", "economie en ondernemen", "economie-spaarpot-spaarrente-fr"],
  ];
  for (const [kop, samenvatting, categorie, id] of koppen) {
    assert.equal(kiesIllustratie({ kop, samenvatting, categorie: categorie as never }, [])?.id, id, kop);
    assert.ok(!/<text[\s>]/i.test(readFileSync(`public/illustraties/${id}.svg`, "utf8")), id);
  }
  const reeks = new Set(koppen.map((k) => k[3]));
  for (const [kop, categorie] of [["Speelgoedwinkel sluit deuren in Lyon", "economie en ondernemen"], ["Overstroming in de Var: water staat in de straten", "natuur en rampen"], ["Staking bij de SNCF, treinen rijden niet", "reizen en verkeer"],
    ["Containers in brand in de haven van Le Havre", "economie en ondernemen"], ["Busongeluk op de A7", "reizen en verkeer"], ["ECB verlaagt de rente", "economie en ondernemen"], ["Politiek dossier over Macron", "politiek"], ["Huisarts moeilijk te vinden op het platteland", "algemeen"], ["Prijzen in de supermarkt stijgen", "economie en ondernemen"]])
    assert.ok(!reeks.has(kiesIllustratie({ kop, samenvatting: "", categorie: categorie as never }, [])!.id), kop);
});

test("dagbanners: datumtag klopt, nooit dagen en wanneer samen, geen dag dubbel; oude kerststal nooit een nieuwsbeeld", () => {
  const dag = ILLUSTRATIES.beelden.filter((b) => b.groep === "dagbanners");
  const ruw = indexRuw.beelden.filter((b) => b.dagen);
  assert.equal(dag.filter((b) => b.dagen).length, ruw.length);
  assert.ok(dag.every((b) => !(b.dagen && b.wanneer)));
  const dagen = dag.flatMap((b) => b.dagen ?? []);
  assert.equal(new Set(dagen).size, dagen.length);
  assert.deepEqual(dag.filter((b) => b.dagen?.includes("01-06")).map((b) => b.id), ["toerisme-dag-driekoningen-fr"]);
  assert.equal(wanneerTekst(dag.find((b) => b.id === "toerisme-dag-driekoningen-fr")!), "6 januari, elk jaar");
  assert.equal(wanneerTekst(dag.find((b) => b.id === "politiek-dag-prinsjesdag-nl")!), "derde dinsdag van september");
  assert.equal(magNieuwsbeeld(ILLUSTRATIES.beelden.find((b) => b.id === "toerisme-kerststal-santons-fr")!), false);
  assert.notEqual(kiesIllustratie({ kop: "Santons en crèche de Noël in Aubagne", samenvatting: "", categorie: "toerisme en evenementen" })?.id, "toerisme-kerststal-santons-fr");
});

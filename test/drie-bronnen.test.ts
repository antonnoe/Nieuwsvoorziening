// Besluit opdrachtgever 30-12-2026 (auteursrecht): een persbericht komt ALTIJD uit minstens drie verschillende, bij naam genoemde bronnen.
import test from "node:test";
import assert from "node:assert/strict";
import { MIN_PERSBRONNEN, laadConfig } from "../lib/motor/config";
import { draaiOogst } from "../lib/motor/motor";
import { GeheugenOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import { verrijkMetArtikelen } from "../lib/motor/artikel";
import { genoegBronnen, redenTekst } from "../lib/redactie";
import { magTochPlaatsen } from "../lib/redactie-vandaag";
import { bron, item, klein, rss } from "./helpers";

const nu = Date.now();
const NAMEN = ["Midi Libre", "Sud Ouest", "Le Figaro"];
const TEKST = "De prijzen van brandstof stijgen deze week in heel Frankrijk. Automobilisten betalen aan de pomp meer dan een week geleden, zowel voor diesel als voor benzine. De stijging hangt samen met de hogere olieprijs op de wereldmarkt.\n\nWie een lange rit door het land maakt, doet er goed aan de prijzen langs de route te vergelijken. Tankstations bij supermarkten zijn doorgaans goedkoper dan die langs de snelweg. De komende weken blijft de prijs naar verwachting hoog.";
const synthese = JSON.stringify({ publiceren: true, kop: "Brandstof wordt deze week duurder", samenvatting: "Automobilisten in Frankrijk betalen deze week meer voor diesel en benzine dan vorige week.", tekst: TEKST, categorie: "economie en ondernemen", relevantie: 90 });
async function run(aantal: number) {
  const bronnen = NAMEN.slice(0, aantal).map((naam, n) => bron({ id: `b${n}`, naam, feed: `https://b${n}.test/feed` }));
  const fetchFn = (async (u: string) => {
    const m = /b(\d)\.test\/feed/.exec(String(u));
    return m ? new Response(rss([{ titel: "Prix du carburant : forte hausse du gazole et de l'essence cette semaine", url: `https://b${m[1]}.test/a`, datum: new Date(nu - 3600_000), omschrijving: "Le prix du gazole augmente partout en France." }])) : new Response("x", { status: 404 });
  }) as unknown as typeof fetch;
  const groep = JSON.stringify({ groepen: [{ onderwerp: "brandstof", nummers: NAMEN.slice(0, aantal).map((_, n) => n + 1) }] });
  const client = klein([(a) => (a.system.startsWith("Je controleert of nieuwsartikelen") ? groep : a.system.startsWith("Je groepeert") ? '{"groepen":[]}' : synthese)]);
  return draaiOogst({ opslag: new GeheugenOpslag(), client, nu, config: laadConfig(), bronnen, fetchFn, peil: [], generator: null });
}

test("twee persbronnen: geen bericht; drie: wel, met alle drie de namen en links in het bronnenblok", async () => {
  assert.equal(MIN_PERSBRONNEN, 3);
  assert.equal((await run(2)).berichten.length, 0);
  const r = await run(3);
  assert.equal(r.berichten.length, 1, r.fouten.join(";"));
  assert.equal(r.berichten[0].status, "gepubliceerd", r.berichten[0].blokkadeRedenen.join(";"));
  assert.deepEqual(r.berichten[0].bronnen.map((b) => b.naam).sort(), [...NAMEN].sort());
  assert.ok(r.berichten[0].bronnen.every((b) => b.url.startsWith("https://")));
});

test("redactie: een concept met twee media (ook drie artikelen) kan niet geplaatst worden; overheid valt erbuiten", () => {
  const b = (regime: "pers" | "overheid", ...namen: string[]) => ({ status: "concept", redactie: null, blokkadeRedenen: [], regime, bronnen: namen.map((naam) => ({ naam, origineleKop: "x", datum: "", url: "https://x.test" })) }) as unknown as OpgeslagenBericht;
  assert.equal(magTochPlaatsen(b("pers", "Midi Libre", "Midi Libre", "Sud Ouest")), false);
  assert.equal(redenTekst(b("pers", "Midi Libre", "Sud Ouest")), "Minder dan drie bronnen gevonden.");
  assert.equal(magTochPlaatsen(b("pers", ...NAMEN)), true);
  assert.equal(genoegBronnen(b("overheid", "vie-publique.fr")), true);
});

test("artikelteksten komen eerst van verschillende media", async () => {
  const c = { sleutel: "x", items: ["a", "a", "a", "a", "b", "c"].map((id, n) => item({ bronId: id, url: `https://${id}.test/${n}` })) };
  const gelezen: string[] = [];
  await verrijkMetArtikelen(c, (async (u: string) => { gelezen.push(new URL(String(u)).hostname[0]); return new Response("x", { status: 404 }); }) as unknown as typeof fetch);
  assert.deepEqual([...new Set(gelezen)].sort(), ["a", "b", "c"]);
});

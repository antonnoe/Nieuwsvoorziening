// Persvenster per tip (03-12-2026): echte situatie van de tip "taxe foncière verhoogd in 2027" (signaal 27-11-2026), zoekmoment 03-12-2026.
// Midi Libre (26-11) en Sud Ouest (27-11) vielen bij het herkoppelen op 01-12 buiten het venster van 3 dagen vanaf nu. Nep-model, geen netwerk.
import test from "node:test";
import assert from "node:assert/strict";
import { GeheugenOpslag } from "../lib/motor/opslag";
import { herkoppelOpenTips, persVensterSinds, SYSTEEM_RADAR_PERSKEUZE, SYSTEEM_RADAR_ZOEKTERMEN, RADAR_HERKOPPEL_VOOR, RADAR_PERS_DAGEN } from "../lib/motor/radar";
import { maakBerichtUitTip, MELDING_GEEN_BRON } from "../lib/redactie-maak-bericht";
import { item } from "./helpers";
import type { ModelClient } from "../lib/motor/ai";
import type { BronItem, RadarRij } from "../lib/motor/types";

const NU = Date.parse("2026-12-03T09:00:00.000Z");
const ID = "b7f87679-0000-4000-8000-000000000001";
const WERKTITEL = "taxe foncière verhoogd in 2027";
const pers = (bronId: string, naam: string, datum: string, titel: string, samenvatting: string): BronItem =>
  item({ url: `https://${bronId}.test/${datum}`, bronId, bronNaam: naam, regime: "pers", groep: "fr_pers", titel, samenvatting, gepubliceerdOp: `${datum}T08:00:00.000Z` });
const MIDI = pers("midilibre", "Midi Libre", "2026-11-26", "Taxe foncière : les propriétaires doivent s'attendre à une hausse", "L'indice des prix sert de base à la revalorisation de la taxe foncière.");
const SUD = pers("sudouest", "Sud Ouest", "2026-11-27", "Taxe foncière 2027 : elle augmentera d'au moins 3,2 % selon l'Insee", "La taxe foncière augmentera l'an prochain selon l'Insee.");
const FIGARO = pers("lefigaro", "Le Figaro", "2026-12-01", "Taxe foncière : la hausse confirmée pour les propriétaires", "Les propriétaires verront leur taxe foncière augmenter.");
const SPORT = pers("lequipe", "L'Équipe", "2026-11-28", "Football : résultats de la semaine", "Les matchs du week-end.");

const tip = (o: Partial<RadarRij> = {}): RadarRij => ({
  id: ID, signaalUrl: "https://x.test/tip", signaalDatum: "2026-11-27T10:00:00.000Z", werktitel: WERKTITEL, categorie: "Belastingen", relevantie: "Raakt huiseigenaren.",
  status: "handmatige broncheck vereist", primaireBron: null, berichtId: null, beoordeeldOp: new Date(Date.parse(RADAR_HERKOPPEL_VOOR) - 3600_000).toISOString(), besluit: null, besluitOp: null, ...o,
});
const idVan = (user: string, deel: string) => user.split("\n").find((r) => r.includes(deel))!.split(" | ")[0];
const model = (f: (a: { system: string; user: string }) => string): ModelClient & { aanroepen: { system: string; user: string }[] } => {
  const aanroepen: { system: string; user: string }[] = [];
  return { aanroepen, async tekst(a) { if (a.system.startsWith("Je bent een strenge feitencontroleur")) return '{"fouten":[],"vreemde_bronnen":[]}'; aanroepen.push({ system: a.system, user: a.user }); return f(a); } };
};
const zoeker = () => model((a) => {
  if (a.system === SYSTEEM_RADAR_ZOEKTERMEN) return JSON.stringify({ zoektermen: ["taxe foncière", "hausse taxe foncière"] });
  if (a.system === SYSTEEM_RADAR_PERSKEUZE) return JSON.stringify({ ids: [idVan(a.user, "3,2 %"), idVan(a.user, "doivent s'attendre"), idVan(a.user, "la hausse confirmée")] });
  return '{"id": null}';
});

test("persVensterSinds: signaaldatum min 5 dagen, hooguit 14 dagen terug, zonder datum 3 dagen", () => {
  assert.equal(persVensterSinds("2026-11-27T10:00:00.000Z", NU), "2026-11-22T10:00:00.000Z");
  assert.equal(persVensterSinds("2026-11-01T10:00:00.000Z", NU), new Date(NU - 14 * 86400_000).toISOString());
  assert.equal(persVensterSinds("onzin", NU), new Date(NU - RADAR_PERS_DAGEN * 86400_000).toISOString());
  // Het oude venster (3 dagen vanaf nu) zou Midi Libre en Sud Ouest missen; het nieuwe heeft ze.
  assert.ok(MIDI.gepubliceerdOp < new Date(NU - 3 * 86400_000).toISOString() && SUD.gepubliceerdOp < new Date(NU - 3 * 86400_000).toISOString());
  assert.ok(MIDI.gepubliceerdOp >= persVensterSinds("2026-11-27T10:00:00.000Z", NU));
});

test("herkoppelen van de taxe foncière-tip vindt minstens Sud Ouest en Midi Libre", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([MIDI, SUD, FIGARO, SPORT]);
  opslag.radarRijen.push(tip());
  const r = await herkoppelOpenTips({ opslag, client: zoeker(), nu: NU });
  assert.deepEqual(r, { bekeken: 1, overheid: 0, pers: 1, geen: 0 });
  const t = opslag.radarRijen[0];
  assert.equal(t.status, "klaar voor redactie");
  const urls = new Set((t.persBronnen ?? []).map((b) => b.url));
  assert.ok(urls.has(SUD.url) && urls.has(MIDI.url), "Sud Ouest en Midi Libre gevonden");
});

test("persvenster per tip: een tip van 01-12 ziet een item van 26-11 niet (buiten signaal min 5 dagen)", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([MIDI, SUD, FIGARO]);
  opslag.radarRijen.push(tip({ signaalDatum: "2026-12-02T10:00:00.000Z" }));
  const c = model((a) => (a.system === SYSTEEM_RADAR_ZOEKTERMEN ? JSON.stringify({ zoektermen: ["taxe foncière"] }) : '{"ids": []}'));
  await herkoppelOpenTips({ opslag, client: c, nu: NU });
  const perskeuze = c.aanroepen.find((a) => a.system === SYSTEEM_RADAR_PERSKEUZE);
  assert.ok(!perskeuze, "met minder dan twee items in het venster geen perskeuze");
});

const TEKST = "De taxe foncière, de jaarlijkse belasting voor eigenaren van een woning, gaat volgens de nieuwste berekeningen van het statistiekbureau weer omhoog. De verhoging volgt de prijsontwikkeling van het afgelopen jaar en geldt voor alle eigenaren, ook voor wie een tweede huis in Frankrijk bezit. Hoeveel het precies wordt, hangt af van de gemeente en van de waarde die de gemeente aan de woning toekent, maar de richting is duidelijk. Eigenaren moeten er dus rekening mee houden dat de rekening die in het najaar volgt hoger uitvalt dan een jaar eerder.\n\nDe verhoging komt bovenop de besluiten die gemeenten zelf nemen over hun tarief. Sommige gemeenten laten dat tarief ongemoeid, andere verhogen het ook nog eens. Wie wil weten wat hem te wachten staat, kan het beste kijken naar de aanslag van dit jaar en daar de verwachte stijging bij optellen. Voor wie een woning verhuurt, is het verstandig om te bekijken of de kosten in de huurprijs kunnen worden doorberekend. Eigenaren die in het buitenland wonen, krijgen de aanslag meestal op het adres in Frankrijk of via de belastingdienst online toegestuurd.";
const SYNTHESE = JSON.stringify({ publiceren: true, kop: "Taxe foncière gaat omhoog", samenvatting: "Eigenaren van een woning in Frankrijk betalen volgend jaar meer onroerendgoedbelasting.", tekst: TEKST, categorie: "economie en ondernemen", relevantie: 80 });
const GEEN_NET = (async () => new Response("x", { status: 404 })) as unknown as typeof fetch;

test("Maak bericht bij een tip zonder bronnen: eerst live zoeken, persbronnen bij de tip bewaren en doorgaan", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([MIDI, SUD, FIGARO, SPORT]);
  opslag.radarRijen.push(tip({ beoordeeldOp: new Date(NU - 86400_000).toISOString() })); // geen bronnen, niet eenmalig herkoppeld
  const c = model((a) => {
    if (a.system === SYSTEEM_RADAR_ZOEKTERMEN) return JSON.stringify({ zoektermen: ["taxe foncière", "hausse taxe foncière"] });
    if (a.system === SYSTEEM_RADAR_PERSKEUZE) return JSON.stringify({ ids: [idVan(a.user, "3,2 %"), idVan(a.user, "doivent s'attendre"), idVan(a.user, "la hausse confirmée")] });
    if (a.system.includes("groepeert")) return '{"groepen":[]}';
    return SYNTHESE;
  });
  const u = await maakBerichtUitTip({ opslag, client: c, fetchFn: GEEN_NET, nu: NU, peil: [], generator: null }, ID);
  assert.ok(u.ok, u.ok ? "" : u.melding);
  if (!u.ok) return;
  const t = opslag.radarRijen[0];
  assert.ok((t.persBronnen ?? []).length >= 3, "persbronnen bij de tip bewaard (of tip al gekoppeld)");
  const b = await opslag.redactieBericht(u.berichtId);
  assert.deepEqual(new Set(b?.bronnen.map((x) => x.url)), new Set([SUD.url, MIDI.url, FIGARO.url]));
  const invoer = c.aanroepen.filter((a) => a.system !== SYSTEEM_RADAR_ZOEKTERMEN && a.system !== SYSTEEM_RADAR_PERSKEUZE).map((a) => `${a.system}\n${a.user}`).join("\n");
  assert.ok(!invoer.includes(WERKTITEL), "werktitel gaat niet naar de synthese");
  assert.ok(!/connexion|frankrijkactueel/i.test(invoer));
});

test("Maak bericht bij een tip zonder bronnen: vindt het niets (of maar één bron), dan de nieuwe melding en blijft de tip open", async () => {
  const opslag = new GeheugenOpslag();
  await opslag.upsertItems([SUD, SPORT]); // één bron over het onderwerp
  opslag.radarRijen.push(tip());
  const c = model((a) => (a.system === SYSTEEM_RADAR_ZOEKTERMEN ? JSON.stringify({ zoektermen: ["taxe foncière"] }) : '{"ids": []}'));
  const u = await maakBerichtUitTip({ opslag, client: c, fetchFn: GEEN_NET, nu: NU, peil: [], generator: null }, ID);
  assert.deepEqual(u, { ok: false, melding: MELDING_GEEN_BRON });
  assert.equal(MELDING_GEEN_BRON, "Er zijn geen drie onafhankelijke nieuwsbronnen over dit onderwerp gevonden. Plak een link van een overheidspagina, of wijs de tip af.");
  assert.equal(opslag.radarRijen[0].besluit, null);
  assert.equal(opslag.berichtenLijst.length, 0);
});

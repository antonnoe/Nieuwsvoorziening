// Label "Met uitleg" (05-12-2026): kaarten, /inbed en zijbalk gebruiken dezelfde voorwaarde als het uitlegblok op de berichtpagina.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { laadUitleg, laadUitlegIds, metUitlegHref, wisRegisterGeheugen, type BerichtVoorUitleg, laadUitlegLinks, kiesUitleg, valideerRegister } from "../lib/uitleg";
import { metUitlegRegel } from "../lib/inbed";

const REG = JSON.parse(readFileSync(new URL("./fixtures/fp-context-2026-12-04.json", import.meta.url), "utf8"));
const B = JSON.parse(readFileSync(new URL("./fixtures/echte-berichten-politiek-2026-12.json", import.meta.url), "utf8")) as Record<string, BerichtVoorUitleg>;
const WONEN = "55fdeaca-d7e7-4973-bb23-e4086fbbd107", KERN = "fc58e379-be9d-4ffa-a187-54a20395df5d";
const wonen = B[WONEN], kern = B[KERN];
beforeEach(() => wisRegisterGeheugen());
const teller = () => { let n = 0; const haal = (async () => { n++; return new Response(JSON.stringify(REG), { status: 200 }); }) as unknown as typeof fetch; return { haal, aantal: () => n }; };

test("55fdeaca krijgt het label, fc58e379 en een niet-politiek bericht met alleen een instelling niet; het register wordt één keer geladen", async () => {
  const t = teller();
  const niet = { id: "niet-politiek", categorie: "economie en ondernemen", kop: "Overleg in de Senaat", samenvatting: "", bronnen: [] };
  const metDossier = { ...wonen, id: "niet-politiek-dossier", categorie: "economie en ondernemen" };
  const ids = await laadUitlegIds([wonen, kern, niet, metDossier], { haal: t.haal });
  assert.ok(ids.has(WONEN));
  assert.ok(!ids.has("niet-politiek"));
  assert.ok(ids.has("niet-politiek-dossier"), "buiten politiek krijgt een dossiertreffer wel het label");
  assert.equal(t.aantal(), 1);
});
test("het label volgt exact laadUitleg: per bericht hetzelfde antwoord", async () => {
  const t = teller();
  const ids = await laadUitlegIds(Object.values(B), { haal: t.haal });
  for (const b of Object.values(B)) assert.equal(ids.has(b.id), (await laadUitleg(b, { haal: t.haal })) !== null, b.id);
});
test("zonder berichten geen registeraanvraag; bij een storing of uitgeschakeld geen label", async () => {
  const t = teller();
  assert.equal((await laadUitlegIds([], { haal: t.haal })).size, 0);
  assert.equal(t.aantal(), 0);
  const kapot = (async () => { throw new Error("uit"); }) as unknown as typeof fetch;
  assert.equal((await laadUitlegIds([wonen], { haal: kapot })).size, 0);
  wisRegisterGeheugen();
  assert.equal((await laadUitlegIds([wonen], { haal: t.haal, aan: false })).size, 0);
});
test("link en onderregel", () => {
  assert.equal(metUitlegHref(WONEN), `/bericht/${WONEN}#uitleg`);
  assert.equal(metUitlegRegel("Politiek", true), "Politiek · met uitleg");
  assert.equal(metUitlegRegel("Politiek", false), "Politiek");
  assert.equal(metUitlegRegel("Afzender · Politiek", true), "Afzender · Politiek · met uitleg");
});
test("uitleglinks voor de API: zelfde ids als het label, met titel, soort en link; bij storing leeg", async () => {
  const t = teller();
  const links = await laadUitlegLinks(Object.values(B), { haal: t.haal });
  assert.deepEqual([...links.keys()].sort(), [...(await laadUitlegIds(Object.values(B), { haal: t.haal }))].sort());
  assert.equal(links.get(WONEN)!.type, "dossier");
  assert.equal(links.get(WONEN)!.url, (await laadUitleg(wonen, { haal: t.haal }))!.href);
  wisRegisterGeheugen();
  const kapot = (async () => { throw new Error("uit"); }) as unknown as typeof fetch;
  assert.equal((await laadUitlegLinks([wonen], { haal: kapot })).size, 0);
});
test("één losse bronkop bepaalt de uitleg niet: kernreactoren krijgen geen presidentsverkiezingen", () => {
  const items = valideerRegister(REG)!;
  const b = JSON.parse(readFileSync(new URL("./fixtures/echt-bericht-kernreactoren-2026-12-08.json", import.meta.url), "utf8")) as BerichtVoorUitleg;
  assert.equal(kiesUitleg(b, items), null);
  const verkiezing = { ...b, bronnen: [{ origineleKop: "Présidentielle 2027 : les candidats" }, { origineleKop: "Les candidats en campagne" }] };
  assert.equal(kiesUitleg(verkiezing, items)?.item.id, "verkiezingen");
});

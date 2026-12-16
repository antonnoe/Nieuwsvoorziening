// Eén adres voor de redactie (16-12-2026): Café Jeudi, kop en samenvatting verbeteren, en waar een bericht staat. Geen netwerk.
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { GeheugenOpslag, type OpgeslagenBericht } from "../lib/motor/opslag";
import { voerActieUit } from "../lib/redactie-acties";
import { CJ_STORING, leesCafeJeudi } from "../lib/cafejeudi";
import { leesKanalen } from "../lib/motor/types";
import type { Toegang } from "../lib/redactie-toegang";

const ID = "11111111-1111-1111-1111-111111111111";
const baas = { rol: "beheerder", naam: "Beheerder" } as Toegang, hulp = { rol: "redacteur", naam: "Vrijwilliger" } as Toegang;
const oud = process.env.REDACTIE_SECRET;
afterEach(() => { if (oud === undefined) delete process.env.REDACTIE_SECRET; else process.env.REDACTIE_SECRET = oud; });
const nep = (status: number, body: unknown) => {
  const gezien: { url: string; init?: RequestInit }[] = [];
  const f = (async (url: string, init?: RequestInit) => { gezien.push({ url: String(url), init }); return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;
  return { f, gezien };
};
function opslagMet() {
  const o = new GeheugenOpslag();
  o.berichtenLijst.push({
    id: ID, soort: "pers", kop: "Nieuwe regels voor huurders", samenvatting: "Huiseigenaren krijgen andere verplichtingen.", tekst: "Eerste alinea.\n\nTweede alinea.", categorie: "politiek", score: 80, regime: "pers",
    status: "gepubliceerd", blokkadeRedenen: [], portemonnee: false, signaal: null, signaalBeoordeeld: true, beeldUrl: null, beeldCredit: null, peil: { raakt: [], mogelijkGewijzigd: [] }, bronnen: [], gepubliceerdOp: new Date().toISOString(), regelversie: 2,
  } as unknown as OpgeslagenBericht);
  return { o, id: ID };
}

test("Café Jeudi ja en nee: sleutel mee naar nlfr-menu, melding met de datum", async () => {
  process.env.REDACTIE_SECRET = "geheim";
  const n = nep(200, { ok: true, aan: true, datum: "2026-12-17" });
  const u = await voerActieUit(new GeheugenOpslag(), baas, { actie: "cj-ja", terug: "/redactie/cafejeudi" }, n.f);
  assert.deepEqual([u.ok, u.terug], [true, "/redactie/cafejeudi"]);
  assert.match(u.melding, /donderdag 17 december/);
  assert.equal(n.gezien[0].url, "https://nlfr-menu.vercel.app/api/cafejeudi");
  assert.equal((n.gezien[0].init!.headers as Record<string, string>).authorization, "Bearer geheim");
  assert.deepEqual(JSON.parse(String(n.gezien[0].init!.body)), { actie: "zet", ja: true });
});
test("Café Jeudi: een vrijwilliger mag niets, zonder sleutel of bij een storing een nette melding", async () => {
  process.env.REDACTIE_SECRET = "geheim";
  const n = nep(200, { ok: true });
  for (const actie of ["cj-ja", "cj-nee", "cj-banner"]) assert.equal((await voerActieUit(new GeheugenOpslag(), hulp, { actie }, n.f)).ok, false);
  assert.equal(n.gezien.length, 0);
  assert.equal((await voerActieUit(new GeheugenOpslag(), baas, { actie: "cj-nee" }, nep(401, {}).f)).melding, CJ_STORING);
  const fout = await voerActieUit(new GeheugenOpslag(), baas, { actie: "cj-banner", begin: "20:00" }, nep(400, { fout: "De eindtijd moet na de begintijd liggen." }).f);
  assert.equal(fout.melding, "Niet bewaard. De eindtijd moet na de begintijd liggen.");
});
test("stand lezen: de vorm van /api/banner, en null bij een storing", async () => {
  const c = await leesCafeJeudi(nep(200, { aan: true, datum: "2026-12-17", volgende: "2026-12-17", titel: "Café Jeudi", uitleg: "x", wekelijks: { begin: "18:00", eind: "19:30" }, kleur: "#2f6b3a", knop: { tekst: "ENTREZ", url: "https://a.b" } }).f);
  assert.deepEqual([c!.aan, c!.datum, c!.begin, c!.knopTekst], [true, "2026-12-17", "18:00", "ENTREZ"]);
  assert.equal(await leesCafeJeudi(nep(500, {}).f), null);
});
test("kop en samenvatting verbeteren, ook door een vrijwilliger; een te korte kop wordt geweigerd", async () => {
  const { o, id } = opslagMet();
  const u = await voerActieUit(o, hulp, { actie: "bewerk", id, kop: "Andere kop voor huurders", samenvatting: "Een verbeterde samenvatting.", categorie: "algemeen", terug: `/redactie/bericht/${id}` });
  assert.equal(u.ok, true);
  const b = (await o.redactieBericht(id))!;
  assert.deepEqual([b.kop, b.categorie], ["Andere kop voor huurders", "algemeen"]);
  assert.ok(b.handmatigOp);
  assert.equal((await voerActieUit(o, hulp, { actie: "bewerk", id, kop: "x", samenvatting: "Een verbeterde samenvatting." })).ok, false);
  assert.equal((await voerActieUit(o, hulp, { actie: "bewerk", id: ID.replace(/1/g, "2"), kop: "Goede kop", samenvatting: "Een goede samenvatting." })).ok, false);
});
test("waar staat dit bericht: een uitgezet vinkje zet alleen dat kanaal uit", async () => {
  const { o, id } = opslagMet();
  await voerActieUit(o, hulp, { actie: "kanalen", id, "kanaal-actueel": "1", "kanaal-infopoche": "1", "kanaal-zijbalk": "1", "kanaal-infofrankrijk": "1" });
  assert.deepEqual(leesKanalen((await o.redactieBericht(id))!.kanalen), { actueel: true, nieuwsbrief: false, infopoche: true, zijbalk: true, infofrankrijk: true });
});

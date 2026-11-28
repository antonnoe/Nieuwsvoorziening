// Rubrieken van het eigen netwerk (lib/netwerk.ts): echte momentopnamen van de vier feeds (28-11-2026), zeef en vorm.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NETWERK_BRONNEN, bouwLevering, laadNetwerk, leesRss, leesVerenigingenJson, schoon, teaser, uitgesloten, verenigingDoorlaat, verstreken, wisNetwerkCache, zeefItems } from "../lib/netwerk";

const fx = (n: string) => readFileSync(new URL(`./fixtures/netwerk/${n}`, import.meta.url), "utf8");
const BESTAND: Record<string, string> = { infofrankrijk: "infofrankrijk.xml", "verenigingen-kalender": "verenigingen.json", nihb: "nihb.xml", "stichting-goed": "goed.xml" };
const NU = Date.parse("2026-11-28T19:00:00Z");
const nepFetch = (weg: string[] = []) => (async (u: string) => {
  const b = NETWERK_BRONNEN.find((x) => x.feed === u);
  if (!b || weg.includes(b.id)) return new Response("nee", { status: 503 });
  return new Response(fx(BESTAND[b.id]), { status: 200 });
}) as unknown as typeof fetch;
beforeEach(() => wisNetwerkCache());

test("echte feeds: twee tegels in de vorm van nlfr-menu, met teksten per sleutel <tegel>/<id>", async () => {
  const lev = (await laadNetwerk(nepFetch(), NU))!;
  assert.deepEqual(lev.tegels.map((t) => t.soort), ["infofrankrijk", "verenigingen"]);
  const info = lev.tegels[0];
  assert.equal(info.label, "Laatste updates op Infofrankrijk");
  assert.ok(info.artikelen.length >= 1);
  for (const t of lev.tegels) for (const a of t.artikelen) {
    assert.ok(a.url.startsWith("https://"));
    assert.ok(a.titel);
    assert.equal(a.id, `${t.soort === "infofrankrijk" ? "if" : "ver"}-${a.url}`);
    const tk = lev.artikelen[`${t.soort}/${a.id}`];
    assert.ok(tk, "tekst bij elk artikel");
    assert.equal(tk.bronnen[0].url, a.url);
    assert.doesNotMatch(`${a.titel} ${a.summary} ${tk.tekst}`, /[–—]/, "geen lange streep");
    assert.doesNotMatch(tk.tekst, /verscheen eerst op/);
    assert.doesNotMatch(`${a.titel} ${tk.tekst} ${a.url}`.toLowerCase(), /facebook|goedinfrankrijk|frankrijkactueel/);
  }
  const datums = lev.tegels[1].artikelen.map((a) => a.bronMeta.datum);
  assert.deepEqual(datums, [...datums].sort().reverse(), "nieuwste eerst");
});

test("een bron die faalt telt niet mee; alles weg geeft de laatste goede stand, zonder stand null", async () => {
  const deel = (await laadNetwerk(nepFetch(["infofrankrijk"]), NU))!;
  assert.deepEqual(deel.tegels.map((t) => t.soort), ["verenigingen"]);
  assert.equal(await laadNetwerk(nepFetch(NETWERK_BRONNEN.map((b) => b.id)), NU + 16 * 60_000), deel);
  wisNetwerkCache();
  assert.equal(await laadNetwerk(nepFetch(NETWERK_BRONNEN.map((b) => b.id)), NU), null);
});

test("cache van 15 minuten", async () => {
  let n = 0;
  const f = (async (u: string, i?: RequestInit) => { n++; return nepFetch()(u, i); }) as unknown as typeof fetch;
  await laadNetwerk(f, NU); await laadNetwerk(f, NU + 14 * 60_000);
  assert.equal(n, NETWERK_BRONNEN.length);
  await laadNetwerk(f, NU + 16 * 60_000);
  assert.equal(n, 2 * NETWERK_BRONNEN.length);
});

test("zeef verenigingen: verstreken activiteit, Facebook, concurrent, zelfpromotie en venster", () => {
  const b = NETWERK_BRONNEN[1];
  const it = (titel: string, samenvatting = "", datum = "2026-11-20T00:00:00Z", url = "https://v.test/x") => ({ soort: "verenigingen" as const, bron: "V", titel, url, datum, samenvatting, type: b.type });
  const nu = Date.parse("2026-11-28T12:00:00Z");
  assert.equal(verstreken("Kerstmarkt op 22 november", "", nu, Date.parse("2026-11-20")), true);
  assert.equal(verstreken("Kerstmarkt 5 december", "", nu, Date.parse("2026-11-20")), false);
  assert.equal(verstreken("Geen datum", "", nu, nu), false);
  assert.equal(uitgesloten("Kijk op Facebook", "", ""), "genoemd: facebook");
  assert.equal(verenigingDoorlaat("Klusbedrijf biedt korting"), false);
  const uit = zeefItems([it("Expositie 1 tot 31 december"), it("Bijeenkomst 3 november"), it("Zie facebook.com/club"), it("Te koop: fiets"), it("Oud", "", "2026-09-01T00:00:00Z"), it("Expositie 1 tot 31 december")], b, nu);
  assert.deepEqual(uit.map((i) => i.titel), ["Expositie 1 tot 31 december"]);
});

test("tekst: lange streep wordt komma, WordPress-slot weg; teaser liever leeg dan half", () => {
  assert.equal(schoon("Kerstmarkten – 2026 en 1–3 mei"), "Kerstmarkten, 2026 en 1-3 mei");
  assert.equal(schoon("Tekst hier. Het bericht X verscheen eerst op Infofrankrijk."), "Tekst hier.");
  assert.equal(teaser("Voorganger: ds."), "");
  assert.equal(teaser("De markt begint vanmiddag. En nog een."), "De markt begint vanmiddag.");
});

test("NIHB en Stichting GOED tonen ook uitgeklapt alleen de aanhef (licentie niet vastgesteld)", () => {
  const nihb = NETWERK_BRONNEN.find((b) => b.id === "nihb")!;
  const items = leesRss(fx("nihb.xml"), nihb, NU);
  assert.ok(items.length > 0 && items.every((i) => i.alleenAanhef));
  const lev = bouwLevering(zeefItems(items, nihb, NU), NU);
  for (const t of lev.tegels) for (const a of t.artikelen) assert.ok(lev.artikelen[`${t.soort}/${a.id}`].tekst.length <= 151);
});

test("verenigingenkalender: JSON met bron_naam als bronnaam", () => {
  const items = leesVerenigingenJson(JSON.parse(fx("verenigingen.json")), NETWERK_BRONNEN[1]);
  assert.ok(items.length > 10);
  assert.ok(items.some((i) => i.bron === "LOTgenoten"));
});

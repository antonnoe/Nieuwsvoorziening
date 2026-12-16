// Bronnen aan- en uitzetten, en Bison Futé als gewone pagina (16-12-2026). Geen netwerk; de pagina's zijn echte momentopnamen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BISON_FUTE_PAGINA, eindDag, leesOverzicht } from "../lib/motor/bisonfute";
import { haalTekstUitHtml } from "../lib/motor/artikel";
import { bronKleur, foutTekst, statusTekst } from "../lib/motor/bronnenlijst";
import { leesBron, oogstBronnen } from "../lib/motor/feeds";
import { GeheugenOpslag } from "../lib/motor/opslag";
import { schakelBron } from "../lib/bronbeheer";
import { voerActieUit } from "../lib/redactie-acties";
import { bron, rss } from "./helpers";
import type { BronRij } from "../lib/motor/types";

const lees = (n: string) => readFileSync(new URL(`./fixtures/bison-fute/${n}`, import.meta.url), "utf8");
const OVERZICHT = lees("overzicht-2026-12-16.html");
const DETAIL = lees("detail-2026-12-18.html");
const DETAIL_URL = "https://www.bison-fute.gouv.fr/du-18-12-au-24-12.html";
const nu = Date.parse("2026-12-16T21:00:00Z");
const bf = bron({ id: "bison-fute", naam: "Bison Futé", feed: BISON_FUTE_PAGINA, domein: "bison-fute.gouv.fr", regime: "overheid", groep: "overheid" });
const rij = (o: Partial<BronRij> = {}): BronRij => ({ ...bron(), soort: "nieuws", actief: true, toegevoegdOp: null, toegevoegdDoor: null, laatstGelezen: null, laatstItems: null, laatsteFout: null, ...o });
const net = (kaart: Record<string, string | number>) => (async (u: string) => {
  const x = kaart[String(u)];
  if (x === undefined) throw new Error("fetch failed");
  return typeof x === "number" ? new Response("", { status: x }) : new Response(x, { status: 200 });
}) as unknown as typeof fetch;

test("Bison Futé: de echte pagina geeft één item met titel, algemeen beeld en url", async () => {
  assert.deepEqual(leesOverzicht(OVERZICHT), [{ titel: "Week-end 1 des vacances de Noël - du 18 au 24 décembre 2026", url: DETAIL_URL }]);
  assert.equal(eindDag(DETAIL), "2026-12-24");
  const r = await oogstBronnen([bf], { nu, fetchFn: net({ [BISON_FUTE_PAGINA]: OVERZICHT, [DETAIL_URL]: DETAIL }) });
  assert.equal(r.resultaten[0].ok, true);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].url, DETAIL_URL);
  assert.match(r.items[0].titel, /^Bison Futé, prévisions de circulation : Week-end 1/);
  assert.match(r.items[0].samenvatting, /vendredi 18, mercredi 23 et jeudi 24 décembre/);
  assert.match(haalTekstUitHtml(DETAIL), /Jeudi 24 décembre/, "de synthese krijgt ook de laatste dag");
});

test("Bison Futé: voorbije periode geen item, gewijzigde opmaak is een fout", async () => {
  const f = net({ [BISON_FUTE_PAGINA]: OVERZICHT, [DETAIL_URL]: DETAIL });
  assert.equal((await leesBron(bf, f, Date.parse("2026-12-25T08:00:00Z"))).length, 0);
  await assert.rejects(leesBron(bf, net({ [BISON_FUTE_PAGINA]: "<html>anders</html>" }), nu), /opmaak/);
});

test("Bison Futé blijft groen zonder nieuwe periode, een feed zonder items niet", () => {
  const r = { ...rij({ ...bf }), laatstGelezen: new Date(nu).toISOString(), laatstItems: new Date(nu - 20 * 86400_000).toISOString() };
  assert.equal(bronKleur(r, nu), "groen");
  assert.equal(bronKleur({ ...r, feed: "https://x.test/feed" }, nu), "rood");
});

test("aanzetten: eerst lezen; lukt het niet, dan blijft de bron uit met de reden erbij", async () => {
  const o = new GeheugenOpslag();
  o.bronnenRijen.push(rij({ id: "aan" }), rij({ id: "dicht", naam: "Ameli", feed: "https://a.test/f", domein: "a.test", status: "CONCEPT" }), rij({ id: "goed", naam: "Goed", feed: "https://g.test/f", domein: "g.test", status: "CONCEPT" }));
  const f = net({ "https://a.test/f": 403, "https://g.test/f": rss([{ titel: "Une nouvelle règle", url: "https://g.test/1", datum: new Date(nu) }]) });
  const per = (id: string) => o.bronnenRijen.find((x) => x.id === id)!;
  const a = await schakelBron(o, "dicht", true, f, nu);
  assert.deepEqual([a.ok, a.melding], [false, "Ameli blijft uit. De site laat onze nieuwsmotor niet toe."]);
  assert.equal(per("dicht").status, "CONCEPT");
  assert.equal(statusTekst(per("dicht"), bronKleur(per("dicht"), nu)), "Kan niet gelezen worden");
  const g = await voerActieUit(o, { rol: "beheerder", naam: "Anton" } as never, { actie: "bron-aan", id: "goed", terug: "/redactie/bronnen" }, f, { nu });
  assert.equal(g.ok, true);
  assert.equal(per("goed").status, "ACTIVE");
  assert.equal(bronKleur(per("goed"), nu), "groen");
  assert.equal((await schakelBron(o, "goed", false, f, nu)).melding, "Goed staat uit.");
  assert.equal(per("goed").actief, false);
  assert.equal((await schakelBron(o, "aan", false, f, nu)).ok, false, "de laatste bron blijft aan");
});

test("ici blijft bewust uit; een tipgever is hier niet te schakelen", async () => {
  const o = new GeheugenOpslag();
  o.bronnenRijen.push(rij({ id: "aan" }), rij({ id: "ici-france-bleu", naam: "ici", feed: "https://ici.test/f", domein: "ici.test", status: "CONCEPT" }), rij({ id: "tip", soort: "radar", feed: "https://t.test/f", domein: "t.test" }));
  const f = net({});
  assert.match((await schakelBron(o, "ici-france-bleu", true, f, nu)).melding, /hergebruik niet toe/);
  assert.equal((await schakelBron(o, "tip", false, f, nu)).ok, false);
  assert.equal(foutTekst("This operation was aborted"), "De site geeft geen antwoord.");
});

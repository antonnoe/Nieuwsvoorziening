// Sneak preview van de nieuwsbrief (2-12-2026): alleen de beheerder, korte ondertekende link, zonder sleutel geen link.
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { maakSneakToken, sneakLink, SNEAK_BASIS, SNEAK_GELDIG_SECONDEN } from "../lib/sneak";
import { maakBeheerderCookie, maakRedacteurCookie, wisRedactieRem } from "../lib/redactie-toegang";
import { GET as sneak } from "../app/redactie/sneak/route";
import { REDACTIE_COOKIE } from "../lib/redactie-toegang";
import { readFileSync } from "node:fs";

const omg = { r: process.env.REDACTIE_SECRET, v: process.env.VOORBEELD_SLEUTEL };
afterEach(() => {
  if (omg.r === undefined) delete process.env.REDACTIE_SECRET; else process.env.REDACTIE_SECRET = omg.r;
  if (omg.v === undefined) delete process.env.VOORBEELD_SLEUTEL; else process.env.VOORBEELD_SLEUTEL = omg.v;
  wisRedactieRem();
});

test("token: verloop plus hmac, vijf minuten, schema gelijk aan de nieuwsbrief", () => {
  const nu = 1_800_000_000_000;
  const t = maakSneakToken("geheim", nu);
  const [exp, mac] = t.split(".");
  assert.equal(Number(exp), Math.floor(nu / 1000) + SNEAK_GELDIG_SECONDEN);
  assert.equal(SNEAK_GELDIG_SECONDEN, 300);
  assert.equal(mac, createHmac("sha256", "geheim").update(`nb-voorbeeld:t:${exp}`).digest("hex"));
});

test("zonder sleutel geen link; met sleutel een link naar de nieuwsbrief zonder het geheim erin", () => {
  assert.equal(sneakLink({}), null);
  assert.equal(sneakLink({ VOORBEELD_SLEUTEL: "   " }), null);
  const l = sneakLink({ VOORBEELD_SLEUTEL: "supergeheim" }, 1_800_000_000_000)!;
  assert.ok(l.startsWith(`${SNEAK_BASIS}?t=`));
  assert.ok(!l.includes("supergeheim"));
});

test("route: zonder cookie naar inloggen, redacteur terug naar /redactie, beheerder naar de nieuwsbrief, zonder sleutel een melding", async () => {
  process.env.REDACTIE_SECRET = "redactiegeheim";
  const vraag = (cookie?: string) => new Request("https://nieuws.test/redactie/sneak", { headers: cookie ? { cookie: `${REDACTIE_COOKIE}=${cookie}` } : {} });
  assert.equal((await sneak(vraag())).headers.get("location"), "/redactie/inloggen");
  const b = maakBeheerderCookie()!;
  delete process.env.VOORBEELD_SLEUTEL;
  const zonder = await sneak(vraag(b));
  assert.equal(zonder.status, 303);
  assert.match(zonder.headers.get("location")!, /^\/redactie\?m=/);
  process.env.VOORBEELD_SLEUTEL = "voorbeeldgeheim";
  const mee = await sneak(vraag(b));
  assert.match(mee.headers.get("location")!, new RegExp(`^${SNEAK_BASIS.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\?t=\\d+\\.[0-9a-f]{64}$`));
  assert.equal(mee.headers.get("cache-control"), "no-store");
  // een redacteur (geen beheerder) krijgt geen link
  const rd = await sneak(vraag(maakRedacteurCookie("x".repeat(43))));
  assert.ok(!(rd.headers.get("location") ?? "").includes("nlfr-nieuwsbrief"));
});

test("de knop staat alleen voor de beheerder op het scherm Nieuws", () => {
  const bron = readFileSync(new URL("../app/redactie/page.tsx", import.meta.url), "utf8");
  assert.match(bron, /toegang\.rol === "beheerder" && \(\s*<>\s*<a className="sneak" href="\/redactie\/sneak"/);
  assert.match(bron, /Sneak preview van de nieuwsbrief/);
});

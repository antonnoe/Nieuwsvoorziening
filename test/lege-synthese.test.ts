// Herstel 8 december 2026: leeg modelantwoord (stop_reason=max_tokens). Nep-SDK, geen netwerk.
import test from "node:test";
import assert from "node:assert/strict";
import { maakModelClientVan, denkConfig } from "../lib/motor/ai";

const antwoord = (content: unknown[], stop_reason: string, output_tokens = 10) => ({ content, stop_reason, usage: { output_tokens } });
const nepSdk = (antw: unknown[]) => {
  const aanroepen: Record<string, unknown>[] = [];
  let n = 0;
  return { aanroepen, messages: { async create(p: Record<string, unknown>) { aanroepen.push(p); return antw[Math.min(n++, antw.length - 1)] as never; } } };
};
const aanvraag = { model: "claude-sonnet-5-5", system: "s", user: "u", maxTokens: 4000 };

test("normaal antwoord komt ongewijzigd terug, één aanroep", async () => {
  const sdk = nepSdk([antwoord([{ type: "text", text: " Hallo " }], "end_turn")]);
  assert.equal(await maakModelClientVan(sdk).tekst(aanvraag), "Hallo");
  assert.equal(sdk.aanroepen.length, 1);
  assert.equal(sdk.aanroepen[0].max_tokens, 4000);
});

test("zonder tekstblok en max_tokens: herkansing met dubbel max_tokens", async () => {
  const sdk = nepSdk([antwoord([{ type: "thinking", thinking: "..." }], "max_tokens", 4000), antwoord([{ type: "text", text: "ok" }], "end_turn")]);
  assert.equal(await maakModelClientVan(sdk).tekst(aanvraag), "ok");
  assert.deepEqual(sdk.aanroepen.map((a) => a.max_tokens), [4000, 8000]);
});

test("tweede lege antwoord geeft de uitgebreide foutmelding", async () => {
  const sdk = nepSdk([antwoord([{ type: "thinking", thinking: "..." }], "max_tokens", 4000)]);
  await assert.rejects(maakModelClientVan(sdk).tekst(aanvraag), /Leeg modelantwoord \(stop_reason=max_tokens, outputtokens=4000, blokken=thinking, na herkansing/);
  assert.equal(sdk.aanroepen.length, 2);
});

test("leeg antwoord met andere stop_reason: geen herkansing, wel uitgebreide melding", async () => {
  const sdk = nepSdk([antwoord([], "end_turn", 0)]);
  await assert.rejects(maakModelClientVan(sdk).tekst(aanvraag), /stop_reason=end_turn, outputtokens=0, blokken=geen\)/);
  assert.equal(sdk.aanroepen.length, 1);
});

test("denken: Sonnet 5.5 between_tools, oudere modellen niets", () => {
  assert.deepEqual(denkConfig("claude-sonnet-5-5"), { type: "between_tools" });
  assert.deepEqual(denkConfig("claude-sonnet-5"), { type: "disabled" });
  assert.equal(denkConfig("claude-haiku-4-5"), undefined);
});

test("thinking-parameter gaat mee bij sonnet-5-5 en ontbreekt bij haiku-4-5", async () => {
  const sdk = nepSdk([antwoord([{ type: "text", text: "x" }], "end_turn")]);
  const c = maakModelClientVan(sdk);
  await c.tekst(aanvraag);
  await c.tekst({ ...aanvraag, model: "claude-haiku-4-5" });
  assert.deepEqual(sdk.aanroepen[0].thinking, { type: "between_tools" });
  assert.equal("thinking" in sdk.aanroepen[1], false);
});

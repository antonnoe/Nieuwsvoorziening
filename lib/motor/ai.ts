// Dunne laag om het model heen: één functie, injecteerbaar in tests.
// Zonder ANTHROPIC_API_KEY is er geen client; elke stap die een model nodig
// heeft slaat dan netjes over (droge run).
import Anthropic from "@anthropic-ai/sdk";

export interface ModelAanroep {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
}
/** Verbruik per model: aantal aanroepen en tokens. */
export type Verbruik = Record<string, { aanroepen: number; in: number; uit: number }>;
export interface ModelClient {
  tekst(a: ModelAanroep): Promise<string>;
  /** Alles wat deze client tot nu toe verbruikte (alleen de echte client houdt dit bij). */
  verbruik?: Verbruik;
}

/** Prijs in dollar per miljoen tokens, invoer en uitvoer (platform.claude.com/docs/en/about-claude/pricing, gelezen 30-12-2026). Alleen voor de schatting in de rondes. */
const PRIJS: [RegExp, number, number][] = [[/haiku-5-5/, 0.1, 0.5], [/sonnet-5/, 2, 10], [/opus-5/, 4, 20]];
/** Kosten in dollar, op vier cijfers; een onbekend model telt niet mee en staat in `onbekend`. */
export function kosten(v: Verbruik): { dollar: number; onbekend: string[] } {
  let som = 0;
  const onbekend: string[] = [];
  for (const [m, t] of Object.entries(v)) {
    const p = PRIJS.find(([r]) => r.test(m));
    if (p) som += (t.in * p[1] + t.uit * p[2]) / 1e6; else onbekend.push(m);
  }
  return { dollar: Math.round(som * 1e4) / 1e4, onbekend };
}

/**
 * Denkinstelling per model (docs: platform.claude.com/docs/en/build-with-claude/thinking).
 * Sonnet 5.5 denkt standaard en weigert `disabled` (400); `between_tools` zet het denken vooraf uit.
 * Sonnet 5 en Haiku 5.5 accepteren `disabled`. Oudere modellen (zoals claude-haiku-4-5) denken niet
 * tenzij gevraagd: daar sturen we niets mee. Denktokens tellen mee in max_tokens.
 */
export function denkConfig(model: string): { type: "disabled" } | { type: "between_tools" } | undefined {
  if (/^claude-sonnet-5-5/.test(model)) return { type: "between_tools" };
  if (model === "claude-sonnet-5" || model === "claude-haiku-5-5") return { type: "disabled" };
  return undefined;
}

type SdkMessages = { messages: { create(p: Record<string, unknown>): Promise<Anthropic.Message> } };

/** Model-client rond een SDK-object (los van de sleutel, zodat het te testen is). */
export function maakModelClientVan(sdk: SdkMessages): ModelClient {
  const verbruik: Verbruik = {};
  const eenKeer = async (a: ModelAanroep, maxTokens: number) => {
    const thinking = denkConfig(a.model);
    const r = await sdk.messages.create({
      model: a.model,
      max_tokens: maxTokens,
      system: a.system,
      messages: [{ role: "user", content: a.user }],
      ...(thinking ? { thinking } : {}),
    });
    const t0 = (verbruik[a.model] ??= { aanroepen: 0, in: 0, uit: 0 });
    t0.aanroepen += 1;
    t0.in += r.usage?.input_tokens ?? 0;
    t0.uit += r.usage?.output_tokens ?? 0;
    if (r.stop_reason === "refusal") throw new Error("Model weigerde de aanvraag.");
    const t = r.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("")
      .trim();
    return { t, r };
  };
  return {
    verbruik,
    async tekst(a) {
      let { t, r } = await eenKeer(a, a.maxTokens);
      let herkansing = false;
      if (!t && r.stop_reason === "max_tokens") {
        herkansing = true;
        ({ t, r } = await eenKeer(a, a.maxTokens * 2));
      }
      if (!t) {
        const typen = r.content.map((b) => b.type).join(",") || "geen";
        throw new Error(`Leeg modelantwoord (stop_reason=${r.stop_reason}, outputtokens=${r.usage?.output_tokens ?? "?"}, blokken=${typen}${herkansing ? ", na herkansing met dubbel max_tokens" : ""}).`);
      }
      return t;
    },
  };
}

export function maakModelClient(timeoutMs = 45000): ModelClient | null {
  const sleutel = process.env.ANTHROPIC_API_KEY;
  if (!sleutel) return null;
  return maakModelClientVan(new Anthropic({ apiKey: sleutel, timeout: timeoutMs, maxRetries: 1 }) as unknown as SdkMessages);
}

/** Eerste JSON-object (of array) in een modelantwoord, ook als het in code-hekken staat. */
export function haalJson<T = unknown>(ruw: string): T | null {
  const s = String(ruw || "").replace(/```(?:json)?/gi, "").trim();
  const start = s.search(/[\[{]/);
  if (start < 0) return null;
  const open = s[start];
  const sluit = open === "{" ? "}" : "]";
  const eind = s.lastIndexOf(sluit);
  if (eind <= start) return null;
  try {
    return JSON.parse(s.slice(start, eind + 1)) as T;
  } catch {
    return null;
  }
}

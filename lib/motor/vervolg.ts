// Vervolg herkennen (01-12-2026). Aanleiding: op 30-11 stond 's ochtends een vooruitblik op de uitspraak in de zaak-Sarkozy;
// de 31 artikelen over de uitspraak zelf werden daarna als "dubbel" weggezet en er kwam nooit een bericht over de uitkomst.
// Een cluster dat lijkt op een recent bericht is nu alleen nog dubbel als het geen nieuwe ontwikkeling is.
import { haalJson, type ModelClient } from "./ai";
import { modelGoedkoop } from "./config";
import { overlap } from "./tekst";
import type { BronItem, Cluster } from "./types";

/** Hooguit zoveel vervolgcontroles (modelaanroepen) per run. */
export const MAX_VERVOLG_PER_RUN = 4;
/** Een item telt als nieuw als het minstens zoveel later verscheen dan de nieuwste bron van het bestaande bericht. */
export const VERVOLG_MARGE_MS = 3 * 3600_000;

export const SYSTEEM_VERVOLG = `Je krijgt de koppen van de bronnen van een bericht dat al gepubliceerd is, en de koppen van nieuwere artikelen over hetzelfde onderwerp.
Is er een nieuwe ontwikkeling die een eigen bericht verdient? Ja bij: een uitspraak of vonnis, een besluit, een stemming of uitslag, een aangenomen of verworpen maatregel, een nieuw feit dat de afloop verandert. Nee bij: dezelfde gebeurtenis opnieuw beschreven, achtergrond, analyse, commentaar of reacties zonder nieuw feit.
Antwoord uitsluitend met JSON: {"vervolg": true} of {"vervolg": false}.`;

/** Bronkoppen van recente berichten die lijken op dit cluster (zelfde regel als de oude dubbelcontrole). */
export function lijkendeKoppen(c: Cluster, koppen: { kop: string; datum: string }[]) {
  return koppen.filter((k) => c.items.some((i) => { const x = overlap(i.titel, k.kop); return x.gedeeld >= 2 && x.verhouding >= 0.5; }));
}

/** Items die duidelijk na de nieuwste bron van het bestaande bericht verschenen. */
export function nieuweItems(c: Cluster, lijkend: { kop?: string; datum: string }[]): BronItem[] {
  const laatste = Math.max(...lijkend.map((k) => Date.parse(k.datum)).filter((t) => Number.isFinite(t)));
  if (!Number.isFinite(laatste)) return [];
  return c.items.filter((i) => Date.parse(i.gepubliceerdOp) >= laatste + VERVOLG_MARGE_MS);
}

export async function isVervolg(client: ModelClient, oud: string[], nieuw: string[]): Promise<boolean> {
  const user = `Al gepubliceerd (bronkoppen):\n${oud.slice(0, 8).map((k) => `- ${k}`).join("\n")}\n\nNieuwere artikelen:\n${nieuw.slice(0, 12).map((k) => `- ${k}`).join("\n")}`;
  try {
    const o = haalJson<{ vervolg?: unknown }>(await client.tekst({ label: "vervolg", model: modelGoedkoop(), maxTokens: 40, system: SYSTEEM_VERVOLG, user }));
    return o?.vervolg === true;
  } catch {
    return false; // bij twijfel of fout: zoals vroeger, dubbel
  }
}

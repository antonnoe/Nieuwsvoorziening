// Feitencontrole (30-12-2026). De poort kijkt naar vorm en bedragen, niet of een bewering klopt. Gemeten in een proefronde: 14 berichten, ongeveer 350 beweringen,
// 3 ernstige fouten ("na protest" waar de bron "ondanks protest" zegt) en 29 kleine. Daarom leest een ander, sterker model elk bericht naast zijn bronnen,
// laat fouten verbeteren en controleert opnieuw. Blijft er een ernstige fout over, dan wordt het bericht niet geplaatst. Lukt de controle niet, dan ook niet.
import { haalJson, type ModelClient } from "./ai";
import { modelControle } from "./config";
import type { Cluster, Synthese } from "./types";

export const MAX_VERBETERRONDES = 2;
/** Vormfouten die de poort in een verbeterde tekst vindt ("in de bronnen", een krantennaam) krijgen eigen herstelrondes, los van de feitenrondes. */
export const MAX_VORMRONDES = 2;
/** Staat bij een concept dat nog niet langs de feitencontrole ging. Geen poortreden: het mag geplaatst worden, maar de controle volgt dan eerst. */
export const FEITEN_OPEN = "feiten nog niet gecontroleerd";
export interface Feitfout { citaat: string; ernst: "ernstig" | "klein"; uitleg: string }

export const SYSTEEM_FEITENCONTROLE = `Je bent een strenge feitencontroleur. Je krijgt bronnen en een nieuwsbericht dat daaruit is geschreven. Controleer elke bewering in kop, samenvatting en tekst: staat die in de bronnen? Let op verzonnen of verschoven cijfers, data, namen, oorzaken en verbanden, op stelligheid ("is" waar de bron "zou" zegt), op een uitspraak van één persoon of plaats die als algemeen feit wordt gebracht, op een mening of melding die aan de verkeerde bron wordt toegeschreven, en op stukken over een ander onderwerp dan de kop. Gewone uitleg van een Frans begrip is geen fout als die klopt.
Ernstig is een fout waardoor de lezer iets onjuists gelooft: een verkeerd feit, cijfer, verband, datum of gebied, of een vermoeden dat als feit wordt gebracht. Klein is een onnauwkeurigheid die het beeld niet verandert. Meld alleen echte afwijkingen van de bronnen, geen smaak of stijl.
Beoordeel ook per bron of die over het onderwerp van het bericht gaat.
Antwoord uitsluitend met JSON: {"fouten":[{"citaat":"letterlijk uit het bericht","ernst":"ernstig","uitleg":"kort, met wat de bron wel zegt"}],"vreemde_bronnen":[]}. "vreemde_bronnen" bevat de nummers van bronnen die nergens over dit onderwerp gaan. Klopt alles, geef dan lege lijsten.`;

/** Leest het oordeel; null als het onbruikbaar is (dan telt het bericht als niet gecontroleerd). */
export function leesFeiten(ruw: string, aantalBronnen: number): { fouten: Feitfout[]; vreemd: number[] } | null {
  const j = haalJson<{ fouten?: unknown; vreemde_bronnen?: unknown }>(ruw);
  if (!j || !Array.isArray(j.fouten) || !Array.isArray(j.vreemde_bronnen)) return null;
  const fouten: Feitfout[] = [];
  for (const f of j.fouten as Record<string, unknown>[]) {
    if (!f || typeof f !== "object" || typeof f.uitleg !== "string") return null;
    fouten.push({ citaat: String(f.citaat || ""), ernst: f.ernst === "klein" ? "klein" : "ernstig", uitleg: f.uitleg });
  }
  const vreemd = (j.vreemde_bronnen as unknown[]).map(Number);
  if (vreemd.some((n) => !Number.isInteger(n) || n < 1 || n > aantalBronnen)) return null;
  return { fouten, vreemd };
}

/** Leest het bericht naast zijn bronnen. Gooit een fout als de controle niet lukt: niet gecontroleerd is nooit goedgekeurd. */
export async function controleerFeiten(s: Synthese, c: Cluster, client: ModelClient, invoer: string): Promise<{ fouten: Feitfout[]; vreemd: number[] }> {
  const namen = c.items.map((i, n) => `Bron ${n + 1} = ${i.bronNaam.split(" — ")[0]}`).join(", ");
  // Na een verbetering volgt binnen 5 minuten dezelfde controle met dezelfde bronnen: opdracht en bronnen staan in de prompt cache.
  const vast = `BRONNEN (${namen})\n${invoer}`;
  const user = `${vast}\n\nBERICHT\nKop: ${s.kop}\nSamenvatting: ${s.samenvatting}\nTekst:\n${s.tekst}`;
  for (let poging = 0; poging < 2; poging++) {
    const r = leesFeiten(await client.tekst({ label: "feitencontrole", model: modelControle(), system: SYSTEEM_FEITENCONTROLE, user, maxTokens: 8000, bewaar: vast.length }), c.items.length);
    if (r) return r;
  }
  throw new Error("Feitencontrole: onbruikbaar antwoord, bericht niet geplaatst.");
}

/** De opdracht om alleen de gevonden fouten te verbeteren. */
export function verbeterOpdracht(s: Synthese, punten: string[], vorm = false): string {
  return `\n\nJe vorige versie:\n${JSON.stringify({ kop: s.kop, samenvatting: s.samenvatting, tekst: s.tekst })}\n\n${vorm ? "De automatische vormcontrole keurde deze versie af om deze redenen (alleen dit zinsdeel moet anders, de feiten kloppen)" : "Een feitencontroleur vond deze fouten"}:\n${punten.map((p, n) => `${n + 1}. ${p}`).join("\n")}\n\nVerbeter precies deze punten aan de hand van de bronnen en laat de rest van de tekst staan. Kun je een punt niet zeker verbeteren, laat de bewering dan weg. Neem een voorbehoud uit de bron over en noem de persoon, dienst of instantie van wie een uitspraak of verwachting komt, nooit een krant en nooit "een bron". Schrijf nergens over je invoer: geen "in de bronnen", "volgens de bron", "volgens een bron" of "het bericht noemt". Krantennamen staan alleen in de ene openingszin ("... melden dat"), en alleen van media die precies dat melden; zijn dat er minder dan twee, schrijf dan een openingszin zonder krantennamen. Geen link of webadres. Antwoord met dezelfde volledige JSON als gevraagd.`;
}

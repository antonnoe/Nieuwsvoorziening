import { keurmerk } from "../lib/motor/keuring";
import type { Opslag } from "../lib/motor/opslag";
import type { Bericht } from "../lib/motor/types";
import type { ModelClient } from "../lib/motor/ai";
import type { Bron, BronItem } from "../lib/motor/types";

export const bron = (o: Partial<Bron> = {}): Bron => ({
  id: "bron-a", naam: "Le Monde — À la une", feed: "https://voorbeeld.test/feed", domein: "voorbeeld.test", taal: "fr", land: "FR",
  groep: "fr_pers", regime: "pers", status: "ACTIVE", prioriteit: 1, frankrijkFilter: false, vensterUren: 48, ...o,
});

export const item = (o: Partial<BronItem> = {}): BronItem => ({
  url: "https://voorbeeld.test/a", bronId: "bron-a", bronNaam: "Le Monde — À la une", regime: "pers", groep: "fr_pers", taal: "fr", land: "FR",
  titel: "Prix du carburant: hausse de 5 centimes cette semaine", samenvatting: "Le litre de gazole grimpe de 5 centimes.",
  gepubliceerdOp: new Date().toISOString(), ...o,
});

export const klein = (antwoorden: (string | ((a: { system: string; user: string; model: string }) => string))[]): ModelClient & { aanroepen: { system: string; user: string; model: string }[] } => {
  const aanroepen: { system: string; user: string; model: string }[] = [];
  let n = 0;
  return {
    aanroepen,
    async tekst(a) {
      // De feitencontrole keurt in oudere tests alles goed; test/feitencontrole.test.ts toetst haar zelf.
      if (a.system.startsWith("Je bent een strenge feitencontroleur")) return '{"fouten":[],"vreemde_bronnen":[]}';
      // De goedkope controle vooraf laat in oudere tests alles door; test/kosten.test.ts toetst haar zelf.
      if (a.system.startsWith("Je controleert of nieuwsartikelen") && a.model.includes("haiku")) return "";
      aanroepen.push({ system: a.system, user: a.user, model: a.model });
      const x = antwoorden[Math.min(n, antwoorden.length - 1)];
      n += 1;
      return typeof x === "function" ? x(a) : x;
    },
  };
};

export const rss = (items: { titel: string; url: string; datum: Date; omschrijving?: string }[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${items
    .map((i) => `<item><title><![CDATA[${i.titel}]]></title><link>${i.url}?utm_source=x</link><pubDate>${i.datum.toUTCString()}</pubDate><description>${i.omschrijving || ""}</description></item>`)
    .join("")}</channel></rss>`;

/** Is dit de voorselectie-aanroep van peilKoppeling (08-12-2026)? Oude nepmodellen laten die onbeantwoord: de woordvergelijking is dan de terugval. */
export const isPeilVoorselectie = (a: { system: string }) => a.system.startsWith("Je kiest kandidaten uit het register PEIL");

/** Bewaart een testbericht met keurmerk: zo doet de motor het na een geslaagde controle. */
export const bewaar = (o: Opslag, b: Bericht): Promise<string> => o.slaBerichtOp(b, keurmerk(b));
/** Antwoord van een nagebootst model op de twee stappen van de beeldkeuze; null als de aanroep niet over beeld gaat. */
export function beeldAntwoord(a: { label?: string }, passend: string[]): string | null {
  const l = a.label?.replace(/^.*:/, "");
  return l === "beeld" ? passend.join("\n") : l === "beeldkeuze" ? JSON.stringify({ beste: passend[0] ?? null, evengoed: passend.slice(1) }) : null;
}

// Keuzes per wijziging in het blok "Belangrijk voor u?" (besluit opdrachtgever 04-12-2026).
// Volgorde: tool, Café Claude, Infofrankrijk, PEIL. Café Claude alleen als de parameter aan
// Café Claude gekoppeld is (data/cafeclaude-peil.json): niet alles zit in Café Claude.
import cafe from "@/data/cafeclaude-peil.json";
import { PEIL_URL } from "@/lib/site";

export type KeuzeSoort = "tool" | "cafe" | "infofrankrijk" | "peil";
export interface Keuze { soort: KeuzeSoort; tekst: string; url: string }
export type Vorm = "u" | "je";

const CAFE = cafe as { basis: string; domeinen: string[]; parameters: Record<string, string> };

/** Domein van Café Claude voor deze Peil-parameter, of null als Café Claude hem niet kent. */
export function cafeDomein(peilId: string): string | null {
  const d = CAFE.parameters[peilId];
  return d && CAFE.domeinen.includes(d) ? d : null;
}

export const INFOFRANKRIJK_ZOEK = "https://infofrankrijk.com/?s=";

export function keuzesVoor(a: { id: string; titel: string; tool: { naam: string; url: string | null } | null }, vorm: Vorm = "u"): Keuze[] {
  const uit: Keuze[] = [];
  if (a.tool?.url && /^https:\/\//.test(a.tool.url)) uit.push({ soort: "tool", tekst: `Reken het uit in ${a.tool.naam}`, url: a.tool.url });
  const d = cafeDomein(a.id);
  if (d) uit.push({ soort: "cafe", tekst: vorm === "je" ? "Jouw scenario via Café Claude" : "Uw scenario via Café Claude", url: `${CAFE.basis}?domain=${encodeURIComponent(d)}` });
  // "Lees meer in Infofrankrijk" is eruit (04-12-2026): de zoekpagina met de hele titel gaf "Geen resultaten gevonden"
  // (oogt als een 404). Pas terug met een echte artikelkoppeling per parameter.
  uit.push({ soort: "peil", tekst: "Verificatie in PEIL", url: PEIL_URL });
  return uit;
}

/** ?vorm=je spreekt de lezer aan met je (Infopoche); standaard u. */
export const peilVorm = (v?: string | null): Vorm => (v === "je" ? "je" : "u");

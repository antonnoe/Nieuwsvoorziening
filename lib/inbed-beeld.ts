// Tekening per tegel van /inbed (30-11-2026): dezelfde automatische keuze uit de beeldbank als bij Nieuws, nu ook voor
// overheidskorten en NL'ers in FR. Zonder modelaanroep (trefwoordscore, dan eigen thema), nooit een tegel zonder tekening
// zolang er illustraties zijn. Binnen één lijst krijgen tegels verschillende tekeningen zolang de beeldbank dat toelaat.
import { ILLUSTRATIES, kiesIllustratie, normaal, pad, type Illustratie } from "@/lib/motor/illustraties";
import type { OverheidThema } from "@/lib/motor/types";

/** Thema van een overheidskort naar de categorie van de beeldbank (de eigen categorie wint bij gelijke score). */
export const THEMA_CATEGORIE: Record<OverheidThema, string> = {
  "geld-belasting": "economie en ondernemen",
  praktisch: "algemeen",
  ondernemen: "economie en ondernemen",
  "sociale-zekerheid": "algemeen",
  douane: "reizen en verkeer",
  economie: "economie en ondernemen",
  wetgeving: "politiek",
  "natuur-milieu": "natuur en rampen",
};

export interface BeeldVraag { kop: string; samenvatting: string; categorie: string; beeld?: string | null; nederlanders?: boolean }

/** True als een trefwoord van het beeld (begin van een woord) in kop of samenvatting staat. */
export function heeftTreffer(i: Illustratie, tekst: string): boolean {
  const t = ` ${normaal(tekst).replace(/[^a-z0-9]+/g, " ")} `;
  return i.trefwoorden.some((w) => { const n = normaal(w).replace(/[^a-z0-9]+/g, " ").trim(); return n !== "" && t.includes(` ${n}`); });
}

/**
 * Wijst een tekening toe aan elke vraag zonder beeld; geeft per vraag het pad (/illustraties/...svg) of null als de beeldbank leeg is.
 * Binnen één lijst liefst verschillende tekeningen: een al gebruikt beeld wordt alleen vervangen door een ander beeld dat óók een
 * trefwoord raakt; anders blijft het passende beeld staan (een herhaling is beter dan een tekening die niet bij het bericht past).
 */
export function kiesBeelden(vragen: BeeldVraag[]): (string | null)[] {
  const gebruikt: string[] = [];
  for (const v of vragen) if (v.beeld) gebruikt.push(v.beeld);
  return vragen.map((v) => {
    if (v.beeld) return v.beeld;
    const invoer = { kop: v.kop, samenvatting: v.nederlanders ? `${v.samenvatting} Nederlanders in Frankrijk` : v.samenvatting, categorie: v.categorie };
    const tekst = `${invoer.kop} ${invoer.samenvatting}`;
    const recent = [...gebruikt].reverse();
    const vrij = kiesIllustratie(invoer, recent, ILLUSTRATIES, gebruikt);
    const beste = kiesIllustratie(invoer, recent, ILLUSTRATIES, []);
    const keuze = vrij && (!beste || vrij.svg === beste.svg || heeftTreffer(vrij, tekst) || !heeftTreffer(beste, tekst)) ? vrij : beste;
    if (!keuze) return null;
    gebruikt.push(keuze.svg);
    return keuze.svg;
  });
}
export { pad };

// Bij de proef: maakt kopieën van echte berichten met één ingebouwde fout. Het model krijgt niet te zien dat of waar er een fout in zit.
import type { Bewering, ProefBericht } from "@/lib/motor/officieel";
import fouten from "../data/proef-officieel.json";
export interface Fout { naam: string; basis: string; wat: string; vindt: string; wissel: string[][] }
export const FOUTEN = fouten as Fout[];
export function metFout(b: ProefBericht, f: Fout): ProefBericht {
  const n = { ...b, bronnen: [] };
  for (const [van, naar] of f.wissel) {
    if (![n.kop, n.samenvatting, n.tekst].some((t) => t.includes(van))) throw new Error(`${f.naam}: "${van}" staat niet in ${f.basis}`);
    for (const k of ["kop", "samenvatting", "tekst"] as const) n[k] = n[k].split(van).join(naar);
  }
  return n;
}
export const foutGevonden = (f: Fout, l: Bewering[]): boolean => l.some((x) => x.oordeel === "weersproken" && new RegExp(f.vindt, "i").test(x.bewering));

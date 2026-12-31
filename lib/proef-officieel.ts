// Bij de proef: maakt kopieën van echte berichten met ingebouwde fouten. Het model krijgt niet te zien dat of waar er een fout in zit.
// f01 tot en met f14 zijn de oude fouten; n01 tot en met n08 zijn vastgelegd vóór de meting van ronde 3 en er is niets op afgestemd.
import type { ProefBericht, Waarschuwing } from "@/lib/motor/officieel";
import fouten from "../data/proef-officieel.json";
export interface Fout { naam: string; basis: string; wat: string; vindt: string; /** Ook goed: een waarschuwing van deze soort (vaste vraag of datumcontrole). */ ook?: string; wissel: string[][] }
export const FOUTEN = fouten as Fout[];
export function metFout(b: ProefBericht, ...lijst: Fout[]): ProefBericht {
  const n = { ...b, bronnen: [] };
  for (const f of lijst) for (const [van, naar] of f.wissel) {
    if (![n.kop, n.samenvatting, n.tekst].some((t) => t.includes(van))) throw new Error(`${f.naam}: "${van}" staat niet in ${f.basis}`);
    for (const k of ["kop", "samenvatting", "tekst"] as const) n[k] = n[k].split(van).join(naar);
  }
  return n;
}
export const foutGevonden = (f: Fout, l: Waarschuwing[]): boolean => l.some((x) => new RegExp(f.vindt, "i").test(x.bewering) || (!!f.ook && x.soort === f.ook && x.soort !== "datum"));

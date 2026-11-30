// Datumweergave voor de tegels van /inbed (30-11-2026), alles in Europe/Paris.
// Vandaag: "Vandaag 09.40" (bordeaux), gisteren: "Gisteren", ouder: "Vr 27 nov" (grijs).
// Activiteiten (verenigingsagenda, kerkdienst, bijeenkomst): de datum van de activiteit zelf, niet van het bericht.
import { datumsIn, normaliseer } from "@/lib/netwerk";

export const INBED_TZ = "Europe/Paris";
const DAGEN = ["Zo", "Ma", "Di", "Wo", "Do", "Vr", "Za"];
const MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const DAG_MS = 86_400_000;

const onderdelen = new Intl.DateTimeFormat("en-GB", { timeZone: INBED_TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
function parijs(ms: number) {
  const o: Record<string, number> = {};
  for (const p of onderdelen.formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  const dagNr = Math.round(Date.UTC(o.year, o.month - 1, o.day) / DAG_MS);
  return { jaar: o.year, maand: o.month, dag: o.day, uur: o.hour, minuut: o.minute, dagNr, weekdag: new Date(Date.UTC(o.year, o.month - 1, o.day)).getUTCDay() };
}

export interface DatumTegel { tekst: string; vandaag: boolean }

/** Datumregel boven de kop. `metTijd` false (activiteit zonder tijdstip): vandaag wordt alleen "Vandaag". Geen geldige datum: null. */
export function datumTegel(iso: string | null | undefined, nu = Date.now(), metTijd = true): DatumTegel | null {
  const t = Date.parse(String(iso || ""));
  if (!Number.isFinite(t)) return null;
  const d = parijs(t);
  const n = parijs(nu);
  if (d.dagNr === n.dagNr) {
    const tijd = `${String(d.uur).padStart(2, "0")}.${String(d.minuut).padStart(2, "0")}`;
    return { tekst: metTijd ? `Vandaag ${tijd}` : "Vandaag", vandaag: true };
  }
  if (d.dagNr === n.dagNr - 1) return { tekst: "Gisteren", vandaag: false };
  return { tekst: `${DAGEN[d.weekdag]} ${d.dag} ${MAANDEN[d.maand - 1]}`, vandaag: false };
}

const ACTIVITEIT = /\b(kerkdienst|dienst|eredienst|viering|bijeenkomst|lezing|borrel|markt|concert|wandeling|uitstap|uitstapje|vergadering|activiteit|workshop|diner|lunch|festival|tentoonstelling|expositie|avond|ochtend|middag|opening|bingo|zoom|kerst|koffie|reunie|ontmoeting|agenda|excursie|cursus|toneel|film|expo)\b/;
const WEEKDAG_DATUM = /\b(zondag|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag)\s+\d{1,2}\s+[a-z]+/;

/**
 * Datum van de activiteit waar het bericht over gaat, als ms (middernacht UTC van die kalenderdag), of null.
 * Datums in de kop gaan voor (zoals "Zondag 21 februari, Kerkdienst"); in de samenvatting alleen bij een activiteitswoord of een weekdag voor de datum.
 * Meerdere datums (ook een reeks): de eerstvolgende die nog niet voorbij is; zijn ze allemaal voorbij, dan de laatste.
 */
export function activiteitsDatum(titel: string, samenvatting: string, publicatieIso: string, nu = Date.now()): number | null {
  const anker = Date.parse(publicatieIso);
  const ankerMs = Number.isFinite(anker) ? anker : nu;
  const vandaag = parijs(nu).dagNr * DAG_MS;
  const kies = (ds: number[]) => {
    if (!ds.length) return null;
    const toekomst = ds.filter((x) => x >= vandaag).sort((a, b) => a - b);
    return toekomst.length ? toekomst[0] : Math.max(...ds);
  };
  const inKop = kies(datumsIn(titel, ankerMs));
  if (inKop !== null) return inKop;
  const n = normaliseer(`${titel} ${samenvatting}`);
  if (ACTIVITEIT.test(n) || WEEKDAG_DATUM.test(n)) return kies(datumsIn(samenvatting, ankerMs));
  return null;
}

/** True als de activiteit voorbij is (de dag zelf telt nog mee). */
export const activiteitVoorbij = (ms: number, nu = Date.now()) => ms < parijs(nu).dagNr * DAG_MS;

/** Datumregel van een activiteit (kalenderdag in UTC-middernacht, dus geen tijdzonesprong). */
export function datumActiviteit(ms: number, nu = Date.now()): DatumTegel {
  const d = new Date(ms);
  const dagNr = Math.round(ms / DAG_MS);
  const n = parijs(nu);
  if (dagNr === n.dagNr) return { tekst: "Vandaag", vandaag: true };
  if (dagNr === n.dagNr - 1) return { tekst: "Gisteren", vandaag: false };
  return { tekst: `${DAGEN[d.getUTCDay()]} ${d.getUTCDate()} ${MAANDEN[d.getUTCMonth()]}`, vandaag: false };
}

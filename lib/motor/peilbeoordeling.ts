// PEIL streng (besluit 26-11-2026): twee onafhankelijke controles per kandidaat-koppeling en de
// zekerheid die daaruit volgt. Alleen "groen" (beide zeggen ja, letterlijk citaat, waarde en datum
// gelijk, geen datum in het verleden, definitief) wordt aan lezers getoond. Zuivere functies, getest.
import { kernwoorden, normaliseer, hashId } from "./tekst";

export interface Controle {
  raakt: boolean;
  soort: "wijziging" | "alleen_raakt";
  nieuweWaarde: string | null;
  ingangsdatum: string | null;
  definitief: boolean | null;
  citaat: string;
  titel: string;
  /** Alleen bij de controle "ontbreekt in PEIL": het id van een bestaande parameter die het onderwerp al dekt (dan ontbreekt er niets). */
  bestaand?: string | null;
}

const tekstOfNull = (v: unknown): string | null => {
  const t = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  return t && !/^(null|geen|onbekend|n\/a)$/i.test(t) ? t.slice(0, 240) : null;
};

/** Leest het JSON-antwoord van één controle. `sleutel` is "raakt" of "ontbreekt". Alleen een echte `true` telt als ja. */
export function leesControle(j: unknown, sleutel: "raakt" | "ontbreekt" = "raakt"): Controle | null {
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const o = j as Record<string, unknown>;
  if (typeof o[sleutel] !== "boolean") return null;
  return {
    raakt: o[sleutel] === true,
    soort: o.soort === "wijziging" ? "wijziging" : "alleen_raakt",
    nieuweWaarde: tekstOfNull(o.nieuweWaarde),
    ingangsdatum: tekstOfNull(o.ingangsdatum),
    definitief: typeof o.definitief === "boolean" ? o.definitief : null,
    citaat: typeof o.citaat === "string" ? o.citaat.trim().slice(0, 400) : "",
    titel: (tekstOfNull(o.titel) || "").slice(0, 120),
    ...(sleutel === "ontbreekt" ? { bestaand: typeof o.bestaand === "string" && o.bestaand.trim() && !/^(null|geen|onbekend|n\/a)$/i.test(o.bestaand.trim()) ? o.bestaand.trim().slice(0, 120) : null } : {}),
  };
}

const platte = (t: string) => normaliseer(t).replace(/[^a-z0-9]+/g, " ").trim();

/** Staat het citaat letterlijk (genormaliseerd: zonder hoofdletters, accenten en leestekens) in de tekst? Weglatingstekens splitsen het citaat. */
export function citaatAanwezig(citaat: string, tekst: string): boolean {
  const delen = String(citaat || "").split(/…|\.\.\./).map(platte).filter(Boolean);
  if (!delen.length) return false;
  const woorden = delen.reduce((n, d) => n + d.split(" ").length, 0);
  if (woorden < 3) return false;
  const h = ` ${platte(tekst)} `;
  return delen.every((d) => h.includes(` ${d} `));
}

/** Staat de ingangsdatum vóór de publicatiedatum? null = onleesbaar. Accepteert JJJJ-MM-DD, JJJJ-MM en JJJJ. */
export function datumInVerleden(datum: string, publicatieIso: string): boolean | null {
  const m = String(datum).trim().match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  const p = String(publicatieIso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m || !p) return null;
  const [y, mo, d] = [Number(m[1]), m[2] ? Number(m[2]) : 0, m[3] ? Number(m[3]) : 0];
  if ((mo && (mo < 1 || mo > 12)) || (d && (d < 1 || d > 31))) return null;
  const [py, pm, pd] = [Number(p[1]), Number(p[2]), Number(p[3])];
  if (y !== py) return y < py;
  if (!mo) return false;
  if (mo !== pm) return mo < pm;
  if (!d) return false;
  return d < pd;
}

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
export function datumNl(datum: string): string {
  const m = String(datum).match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return datum;
  return [m[3] ? String(Number(m[3])) : "", m[2] ? MAANDEN[Number(m[2]) - 1] || "" : "", m[1]].filter(Boolean).join(" ");
}

const SPATIES = "[ \\u00a0\\u202f\\u2009]";
const GETAL = new RegExp(`\\d{1,3}(?:${SPATIES}\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)*`, "g");

const schoon = (n: number): string => String(Math.round(n * 1e6) / 1e6);

/**
 * Leest één getal in Nederlandse, Franse of Engelse notatie. Geeft de mogelijke waarden: meestal één, twee bij een echt
 * dubbelzinnige schrijfwijze ("1,500": 1,5 of 1500). Spatie (ook niet-brekend of smal) is altijd duizendtal; "1.500" is 1500
 * (Nederlands), maar "0.500" is 0,5; punt én komma samen: de laatste is de decimaal ("1.897,35", "1,897.35").
 */
export function leesGetal(token: string): string[] {
  let t = token.replace(new RegExp(SPATIES, "g"), "");
  const metSpatie = t.length !== token.length;
  const punt = (t.match(/\./g) || []).length, komma = (t.match(/,/g) || []).length;
  const alsGetal = (x: string) => { const n = Number(x); return Number.isFinite(n) ? [schoon(n)] : []; };
  if (!punt && !komma) return alsGetal(t);
  if (metSpatie) return alsGetal(t.replace(",", "."));
  if (punt && komma) {
    const dec = t.lastIndexOf(",") > t.lastIndexOf(".") ? "," : ".";
    const dui = dec === "," ? "." : ",";
    return alsGetal(t.split(dui).join("").replace(dec, "."));
  }
  const sep = punt ? "." : ",";
  const delen = t.split(sep);
  if (delen.length > 2) return alsGetal(delen.join(""));
  const [kop, staart] = delen;
  if (staart.length === 3 && kop.length >= 1 && kop.length <= 3 && Number(kop) > 0) {
    const duizend = alsGetal(kop + staart), decimaal = alsGetal(`${kop}.${staart}`);
    return sep === "." ? duizend : [...decimaal, ...duizend];
  }
  return alsGetal(`${kop}.${staart}`);
}

/** Alle getallen in een tekst, elk met zijn mogelijke waarden. */
export function getallen(t: string): string[][] {
  return (String(t).match(GETAL) || []).map(leesGetal).filter((x) => x.length);
}

/** Komt elk getal van `klein` ook voor in `groot`? */
const bevatGetallen = (groot: string[][], klein: string[][]) => klein.every((k) => groot.some((g) => g.some((x) => k.includes(x))));

/**
 * Noemen beide controles dezelfde nieuwe waarde? Getallen worden eerst genormaliseerd (Nederlandse, Franse en Engelse notatie)
 * en gelden als gelijk als de getallen van de ene waarde allemaal in de andere voorkomen (een deelverzameling).
 * Zonder getallen volstaat gelijke tekst.
 */
export function waardenGelijk(a: string, b: string): boolean {
  const ga = getallen(a), gb = getallen(b);
  if (ga.length && gb.length) return bevatGetallen(ga, gb) || bevatGetallen(gb, ga);
  if (ga.length || gb.length) return false;
  return platte(a) === platte(b) || platte(a).includes(platte(b)) || platte(b).includes(platte(a));
}

export interface Beoordeling {
  zekerheid: "groen" | "oranje";
  soort: "wijziging" | "alleen_raakt";
  /** Eén zin gewone taal; null bij groen. */
  twijfel: string | null;
  problemen: string[];
}

/**
 * Combineert twee controles (a: goedkoop model, b: synthesemodel). null als niet allebei "ja" zeggen: dan
 * geen koppeling en geen signaal. Daarna "groen" of "oranje".
 */
export function beoordeel(a: Controle, b: Controle, ctx: { tekst: string; publicatie: string; ontbreekt?: boolean }): Beoordeling | null {
  if (!a.raakt || !b.raakt) return null;
  const problemen: string[] = [];
  const soort: Beoordeling["soort"] = ctx.ontbreekt || a.soort === "wijziging" || b.soort === "wijziging" ? "wijziging" : "alleen_raakt";
  if (!ctx.ontbreekt && a.soort !== b.soort) problemen.push("De twee controles zijn het er niet over eens of het om een wijziging gaat.");
  if (!citaatAanwezig(a.citaat, ctx.tekst) || !citaatAanwezig(b.citaat, ctx.tekst)) problemen.push("Het aangehaalde stuk staat niet letterlijk in het bericht.");
  if (soort === "wijziging") {
    if (!ctx.ontbreekt) {
      if (!a.nieuweWaarde || !b.nieuweWaarde) problemen.push("Er wordt geen nieuwe waarde genoemd.");
      else if (!waardenGelijk(a.nieuweWaarde, b.nieuweWaarde)) problemen.push("De twee controles noemen niet dezelfde nieuwe waarde.");
    }
    if (a.ingangsdatum !== b.ingangsdatum) problemen.push("De twee controles noemen niet dezelfde ingangsdatum.");
    for (const d of new Set([a.ingangsdatum, b.ingangsdatum])) {
      if (!d) continue;
      const v = datumInVerleden(d, ctx.publicatie);
      if (v === true) problemen.push(`De genoemde datum (${datumNl(d)}) ligt al in het verleden.`);
      else if (v === null) problemen.push(`De genoemde datum (${d}) is niet goed te lezen.`);
    }
  }
  if (a.definitief === false || b.definitief === false || (soort === "wijziging" && !ctx.ontbreekt && (a.definitief === null || b.definitief === null))) problemen.push("Het is nog niet zeker dat dit definitief is.");
  const uniek = [...new Set(problemen)];
  return { zekerheid: uniek.length ? "oranje" : "groen", soort, twijfel: uniek.length ? uniek.join(" ") : null, problemen: uniek };
}

/** Sleutel van een "ontbreekt"-onderwerp: de kernwoorden van de titel, gesorteerd. */
export const ontbreektSleutel = (titel: string) => `ontbreekt:${hashId([...new Set(kernwoorden(titel))].sort().join(" "))}`;

/** Zoekt een bestaand "ontbreekt"-signaal over hetzelfde onderwerp (zelfde sleutel, of titels die sterk overlappen). */
export function zoekSamenvoeging<T extends { titel?: string | null; parameterId?: string }>(titel: string, sleutel: string, bestaande: T[]): T | null {
  const mijn = new Set(kernwoorden(titel));
  for (const b of bestaande) {
    if (b.parameterId === sleutel) return b;
    const hun = new Set(kernwoorden(b.titel || ""));
    if (!mijn.size || !hun.size) continue;
    let g = 0;
    for (const w of mijn) if (hun.has(w)) g += 1;
    if (g >= 2 && g / Math.min(mijn.size, hun.size) >= 0.6) return b;
  }
  return null;
}

// Gegevens voor de pagina /beeldmateriaal: alle illustraties uit public/illustraties/index.json (één plek), per categorie.
import { ILLUSTRATIES, type Illustratie } from "./motor/illustraties";
import { CATEGORIEEN } from "./motor/types";

export interface BeeldGroep {
  groep: string;
  kop: string;
  beelden: Illustratie[];
}

export interface BeeldSectie {
  categorie: string;
  kop: string;
  beelden: Illustratie[];
  /** Onderverdeling per groep, in volgorde van eerste voorkomen; beelden zonder groep komen in "Overig". */
  groepen: BeeldGroep[];
}

/** Verdeelt beelden per groep in volgorde van eerste voorkomen; niets gaat verloren. */
export function groepeerPerGroep(beelden: Illustratie[]): BeeldGroep[] {
  const volgorde: string[] = [];
  for (const b of beelden) {
    const g = b.groep || "overig";
    if (!volgorde.includes(g)) volgorde.push(g);
  }
  return volgorde.map((groep) => ({ groep, kop: hoofdletter(groep), beelden: beelden.filter((b) => (b.groep || "overig") === groep) }));
}

export function hoofdletter(t: string): string {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** Groepeert per categorie in de vaste volgorde; onbekende categorieën komen erachter, niets gaat verloren. */
export function groepeerBeelden(beelden: Illustratie[]): BeeldSectie[] {
  const volgorde: string[] = [...CATEGORIEEN];
  for (const b of beelden) if (!volgorde.includes(b.categorie)) volgorde.push(b.categorie);
  return volgorde
    .map((categorie) => {
      const lijst = beelden.filter((b) => b.categorie === categorie);
      return { categorie, kop: hoofdletter(categorie), beelden: lijst, groepen: groepeerPerGroep(lijst) };
    })
    .filter((s) => s.beelden.length > 0);
}

export function beeldmateriaalSecties(): BeeldSectie[] {
  return groepeerBeelden(ILLUSTRATIES.beelden);
}

/** De rechtenzin op /beeldmateriaal en op elke detailpagina: één plek. */
export const RECHTEN_TEKST = "Alle illustraties zijn eigen werk van Communities Abroad. Ze zijn vrij te gebruiken op de eigen platforms van Communities Abroad: Nederlanders.fr, Infofrankrijk, nieuws.infofrankrijk.com en Infopoche. Gebruik door anderen is alleen toegestaan met schriftelijke toestemming. Vermeld bij gebruik: \u201cillustratie Communities Abroad\u201d.";

/** Een beeld voor de detailpagina /beeldmateriaal/[id]: server-side uit index.json; onbekend id geeft null (de pagina geeft dan 404). */
export function beeldDetail(id: string): (Illustratie & { categorieKop: string; groepKop: string }) | null {
  const b = ILLUSTRATIES.beelden.find((x) => x.id === id);
  if (!b) return null;
  return { ...b, categorieKop: hoofdletter(b.categorie), groepKop: hoofdletter(b.groep || "overig") };
}

/** Alle id's met een detailpagina (voor generateStaticParams en de sitemap). */
export const beeldIds = (): string[] => ILLUSTRATIES.beelden.map((b) => b.id);

// ---- Getekend door de redactie (besluit 29-11-2026): tekeningen uit de redactie-app staan in de beeldbank, in een eigen blok.
// Ze doen NIET mee in de automatische beeldkeuze van de motor (kiesIllustratie leest alleen index.json).
export interface Tekening { id: string; naam: string; svg: string; datum: string }
/** Alleen https-adressen van een .svg; zonder naam "Tekening van de redactie". */
export function leesTekeningen(rijen: { id?: string; url: string; naam: string; gemaaktOp: string }[]): Tekening[] {
  const uit: Tekening[] = [];
  for (const r of rijen) {
    let u: URL;
    try { u = new URL(r.url); } catch { continue; }
    if (u.protocol !== "https:" || !/\.svg$/i.test(u.pathname)) continue;
    uit.push({ id: `tekening-${r.id || uit.length}`, naam: (r.naam || "").trim() || "Tekening van de redactie", svg: u.toString(), datum: r.gemaaktOp });
  }
  return uit;
}

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
/** Wanneer een dagbanner te zien is: "6 januari, elk jaar", de regel bij een wisselende dag, of "in het seizoen". */
export function wanneerTekst(b: { groep?: string; dagen?: string[]; wanneer?: string }): string | null {
  if (b.groep !== "dagbanners") return null;
  if (b.dagen?.length) {
    const d = b.dagen.map((x) => `${Number(x.slice(3))} ${MAANDEN[Number(x.slice(0, 2)) - 1]}`);
    return `${d.length > 1 ? `${d.slice(0, -1).join(", ")} en ${d.at(-1)}` : d[0]}, elk jaar`;
  }
  return b.wanneer || "in het seizoen, geen vaste dag";
}

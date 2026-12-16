// Bison Futé (16-12-2026): geen nieuwsfeed, wel een officiële pagina met verkeersverwachtingen per drukke periode.
// Deze lezer maakt van elke periode op de overzichtspagina één BronItem. De pagina noemt geen publicatiedatum; net als bij een feed zonder
// datum telt het moment van lezen. Dat geeft geen dubbele items: de opslag bewaart per url alleen de eerste keer.
import { ontsnap } from "./tekst";
import type { Bron, BronItem } from "./types";

export const BISON_FUTE_PAGINA = "https://www.bison-fute.gouv.fr/previsions-detaillees,10740.html";
const HOST = "www.bison-fute.gouv.fr";
const MAX_PERIODES = 4;

/** Is dit een bron die als gewone pagina wordt gelezen in plaats van als feed? */
export const isPaginaBron = (feed: string): boolean => String(feed || "") === BISON_FUTE_PAGINA;

const plat = (h: string) => ontsnap(h.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Het tekstvak van een pagina, zonder menu en voet; null als de opmaak van de site veranderd is. */
function inhoud(html: string): string | null {
  const i = html.indexOf('class="contenu-article"');
  if (i < 0) return null;
  const rest = html.slice(i);
  const eind = rest.search(/<!-- Fin bloc article/);
  return eind > 0 ? rest.slice(0, eind) : rest;
}

/** De periodes op de overzichtspagina: titel en url, alleen op de eigen site. */
export function leesOverzicht(html: string): { titel: string; url: string }[] {
  const vak = inhoud(html);
  if (vak === null) throw new Error("opmaak van de pagina gewijzigd");
  const uit = new Map<string, string>();
  for (const m of vak.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u: URL;
    try { u = new URL(m[1], BISON_FUTE_PAGINA); } catch { continue; }
    const titel = plat(m[2]);
    if (u.protocol === "https:" && u.hostname === HOST && /\/du-[\d-]+-au-[\d-]+\.html$/.test(u.pathname) && titel) uit.set(u.origin + u.pathname, titel);
  }
  return [...uit].map(([url, titel]) => ({ url, titel })).slice(0, MAX_PERIODES);
}

/** Laatste dag van de periode (staat als opmerking in de pagina), als jjjj-mm-dd, of null. */
export function eindDag(html: string): string | null {
  const m = html.match(/metabfprevision\(\s*\d{2}\/\d{2}\/\d{4}\s*,\s*(\d{2})\/(\d{2})\/(\d{4})\s*\)/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** De eerste echte alinea: het algemene beeld van de periode. */
export function algemeenBeeld(html: string): string {
  for (const m of (inhoud(html) || "").matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = plat(m[1]);
    if (t.length >= 80) return t.slice(0, 500);
  }
  return "";
}

/** Leest het overzicht en de periodes die nog niet voorbij zijn. Een periode die niet te lezen is valt weg; het overzicht zelf moet lukken. */
export async function leesBisonFute(bron: Bron, haal: (url: string) => Promise<string>, nu = Date.now()): Promise<BronItem[]> {
  const periodes = leesOverzicht(await haal(BISON_FUTE_PAGINA));
  const vandaag = new Date(nu).toISOString().slice(0, 10);
  const items = await Promise.all(periodes.map(async (p): Promise<BronItem | null> => {
    const html = await haal(p.url).catch(() => "");
    const samenvatting = algemeenBeeld(html);
    const eind = eindDag(html);
    if (!samenvatting || (eind && eind < vandaag)) return null;
    return {
      url: p.url, bronId: bron.id, bronNaam: bron.naam, regime: bron.regime, groep: bron.groep, taal: bron.taal, land: bron.land,
      titel: `Bison Futé, prévisions de circulation : ${p.titel}`, samenvatting, gepubliceerdOp: new Date(nu).toISOString(), prioriteit: bron.prioriteit,
    };
  }));
  return items.filter((x): x is BronItem => x !== null);
}

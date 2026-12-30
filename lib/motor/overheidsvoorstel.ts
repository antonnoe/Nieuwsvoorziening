// Een overheidsbericht als voorstel (30-12-2026): een concept in nv_berichten dat alleen de beheerder ziet en plaatst. De gegevens voor boven de knop staan als
// één reden in blokkade_redenen (geen migratie), herkenbaar aan het voorvoegsel. Het is geen poortreden: het bericht mag geplaatst worden.
export const VOORSTEL_VOORVOEGSEL = "voorstel overheid: ";
export interface VoorstelGegevens {
  geldt: { groep: "inwoner" | "niet_ingezetene"; uitkomst: "ja" | "nee" | "onzeker"; voorwaarde: string }[];
  /** "Bron: Service-Public, bijgewerkt 9 december 2026". */
  bronregel: string;
  url: string;
}
type MetRedenen = { status: string; blokkadeRedenen: string[] };

export const voorstelReden = (g: VoorstelGegevens): string => VOORSTEL_VOORVOEGSEL + JSON.stringify(g);
export const isVoorstelReden = (r: string): boolean => r.startsWith(VOORSTEL_VOORVOEGSEL);
/** Een overheidsvoorstel dat (nog) niet geplaatst is, ook als het is weggehaald of daarna is tegengehouden: alleen voor de beheerder. */
export const isOverheidsvoorstel = (b: MetRedenen): boolean => b.status !== "gepubliceerd" && b.blokkadeRedenen.some(isVoorstelReden);

/** De gegevens bij het voorstel, of null (geen voorstel, of onleesbaar). Alleen een https-link naar Service-Public komt door. */
export function leesVoorstel(b: MetRedenen): VoorstelGegevens | null {
  const r = b.blokkadeRedenen.find(isVoorstelReden);
  if (!r || b.status === "gepubliceerd") return null;
  try {
    const g = JSON.parse(r.slice(VOORSTEL_VOORVOEGSEL.length)) as VoorstelGegevens;
    if (!Array.isArray(g.geldt) || typeof g.bronregel !== "string" || !/^https:\/\/www\.service-public\.gouv\.fr\//.test(g.url)) return null;
    return { bronregel: g.bronregel, url: g.url, geldt: g.geldt.map((x) => ({ groep: x.groep, uitkomst: x.uitkomst, voorwaarde: String(x.voorwaarde || "") })) };
  } catch {
    return null;
  }
}

const GROEP: Record<string, string> = { inwoner: "Je woont in Frankrijk", niet_ingezetene: "Je hebt er alleen een tweede huis" };
const UITKOMST: Record<string, string> = { ja: "ja", nee: "nee", onzeker: "niet zeker" };
/** Per lezersgroep één regel in gewone taal voor boven de knop. */
export const geldtVoorRegels = (g: VoorstelGegevens): { wie: string; uitkomst: string; voorwaarde: string }[] =>
  g.geldt.map((x) => ({ wie: GROEP[x.groep] ?? x.groep, uitkomst: UITKOMST[x.uitkomst] ?? "niet zeker", voorwaarde: x.voorwaarde }));

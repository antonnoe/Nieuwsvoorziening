// Afzendernamen op de pagina (30-11-2026): kort en in het Nederlands. EEN plek: voeg een nieuwe bron hier toe aan AFZENDER_NAMEN.
// Sleutel: de naam zoals die in de bronnenlijst staat (hoofdletter- en accentongevoelig, streepjes gelijk).
export const AFZENDER_NAMEN: Record<string, string> = {
  "Insee - publications conjoncturelles": "Insee",
  "Service-Public — particuliers": "Service-Public",
  "Service-Public — professionnels": "Service-Public",
  "vie-publique.fr": "vie-publique",
  "Bercy — Ministère de l'Économie": "Franse ministerie van Economie",
  "Douane — douane.gouv.fr": "Franse douane",
  "Rijksoverheid — Nieuws": "Rijksoverheid",
  "impots.gouv.fr": "Franse belastingdienst",
  "info.gouv.fr — Gouvernement": "Franse regering",
  "OFB — Office français de la biodiversité": "OFB",
  "Ameli.fr - Assurés": "Ameli",
  "Bison Futé": "Bison Futé",
  "BOSS — Bulletin Officiel de la Sécurité Sociale": "BOSS",
  "Nederland Wereldwijd - Frankrijk": "Nederland Wereldwijd",
  "RVO - Frankrijk": "RVO",
  "NIHB, Nederlanders in het Buitenland": "NIHB",
  "NL-verenigingen in Frankrijk": "Verenigingen",
};

const sleutel = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const LIJST = new Map(Object.entries(AFZENDER_NAMEN).map(([k, v]) => [sleutel(k), v]));

/** Korte naam van de afzender. Onbekende namen: het deel voor het eerste streepje, zonder .fr, .nl of .gouv.fr. */
export function afzenderNaam(naam: string | null | undefined): string {
  const ruw = String(naam || "").replace(/\s+/g, " ").trim();
  if (!ruw) return "";
  const vast = LIJST.get(sleutel(ruw));
  if (vast) return vast;
  const voor = ruw.split(/\s+[-–—]\s+/)[0].trim();
  return voor.replace(/\.gouv\.fr$/i, "").replace(/\.(fr|nl|com|be)$/i, "").trim() || ruw;
}

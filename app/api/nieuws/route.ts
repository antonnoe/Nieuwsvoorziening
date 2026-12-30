import { geenOpslag, geldigKanaal, geldigeCategorie, jsonAntwoord, leesOpslag, opties, publiekBericht } from "@/lib/motor/api";
import { laadUitlegLinks } from "@/lib/uitleg";

export const dynamic = "force-dynamic";
export const OPTIONS = (req: Request) => opties(req);

export async function GET(req: Request) {
  const opslag = leesOpslag();
  if (!opslag) return geenOpslag(req);
  const u = new URL(req.url);
  const catRuw = u.searchParams.get("categorie");
  const categorie = geldigeCategorie(catRuw);
  if (catRuw && !categorie) return jsonAntwoord(req, { fout: "Onbekende categorie." }, 400);
  const kanaalRuw = u.searchParams.get("kanaal");
  const kanaal = geldigKanaal(kanaalRuw);
  if (kanaalRuw && !kanaal) return jsonAntwoord(req, { fout: "Onbekend kanaal." }, 400);
  const limiet = Math.max(1, Math.min(100, Number(u.searchParams.get("limiet")) || 20));
  const peil = ["1", "true"].includes((u.searchParams.get("peil") || "").toLowerCase());
  const digitaal = ["1", "true"].includes((u.searchParams.get("digitaal") || "").toLowerCase());
  try {
    const lijst = await opslag.berichten({ categorie, limiet, peil, digitaal, kanaal });
    // `uitleg` (16-12-2026, alleen toegevoegd): link naar France Politique, of null. Bij een storing daar is het overal null.
    const uitleg = await laadUitlegLinks(lijst);
    return jsonAntwoord(req, { aantal: lijst.length, berichten: lijst.map((b) => ({ ...publiekBericht(b, false), uitleg: uitleg.get(b.id) ?? null })) });
  } catch {
    return jsonAntwoord(req, { fout: "Berichten konden niet worden gelezen." }, 502);
  }
}

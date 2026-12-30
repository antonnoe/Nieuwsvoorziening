import { geenOpslag, jsonAntwoord, leesOpslag, opties, publiekBericht } from "@/lib/motor/api";
import { laadUitlegLinks } from "@/lib/uitleg";

export const dynamic = "force-dynamic";
export const OPTIONS = (req: Request) => opties(req);

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const opslag = leesOpslag();
  if (!opslag) return geenOpslag(req);
  const { id } = await ctx.params;
  try {
    const b = await opslag.bericht(id);
    if (!b) return jsonAntwoord(req, { fout: "Bericht niet gevonden." }, 404);
    // `uitleg` (30-12-2026, alleen toegevoegd): zelfde veld als in de lijst, voor de berichtpagina op Nederlanders.fr. Null bij storing.
    const uitleg = (await laadUitlegLinks([b])).get(b.id) ?? null;
    return jsonAntwoord(req, { ...publiekBericht(b, true, b.signalen.map((s) => s.parameterId)), uitleg });
  } catch {
    return jsonAntwoord(req, { fout: "Bericht kon niet worden gelezen." }, 502);
  }
}

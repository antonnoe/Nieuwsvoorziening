import { jsonAntwoord, opties } from "@/lib/motor/api";
import { laadNetwerk } from "@/lib/netwerk";

export const dynamic = "force-dynamic";
export const OPTIONS = (req: Request) => opties(req);

/** Rubrieken van het eigen netwerk (Infofrankrijk, verenigingen) in de vorm van nlfr-menu /api/actueel, met de teksten erbij. */
export async function GET(req: Request) {
  const levering = await laadNetwerk();
  if (!levering) return jsonAntwoord(req, { fout: "De rubrieken zijn even niet beschikbaar." }, 502);
  return jsonAntwoord(req, levering, 200, 300);
}

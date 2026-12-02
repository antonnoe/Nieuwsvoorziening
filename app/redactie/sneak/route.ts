import { doorsturen, toegangVoor } from "@/lib/redactie-http";
import { TIJDELIJK_MELDING, logReden } from "@/lib/redactie-melding";
import { sneakLink } from "@/lib/sneak";

export const dynamic = "force-dynamic";

/** Alleen de beheerder: stuurt door naar de sneak preview van de nieuwsbrief met een korte ondertekende link (5 minuten). */
export async function GET(req: Request) {
  const toegang = await toegangVoor(req);
  if (!toegang) return doorsturen("/redactie/inloggen");
  if (toegang.rol !== "beheerder") return doorsturen("/redactie");
  const link = sneakLink();
  if (!link) {
    logReden("sneak preview", "VOORBEELD_SLEUTEL ontbreekt");
    return doorsturen(`/redactie?m=${encodeURIComponent(TIJDELIJK_MELDING)}`);
  }
  return doorsturen(link);
}

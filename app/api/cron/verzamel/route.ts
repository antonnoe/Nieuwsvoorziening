// Alleen verzamelen (30-12-2026), geen ronde: leest de feeds en bewaart de koppen, zonder model en dus zonder kosten, en plaatst niets.
// Nodig sinds er 6 uur tussen de rondes zit: Économie Matin, Sud Ouest en actu.fr houden overdag maar 4 tot 6 uur nieuws in hun feed (gemeten 30-12-2026).
import { cronToegestaan } from "@/lib/motor/cron-auth";
import { verzamel } from "@/lib/motor/verzamel";
import { maakOpslag } from "@/lib/motor/opslag";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!cronToegestaan(req)) return Response.json({ fout: "Niet toegestaan." }, { status: 401 });
  const opslag = maakOpslag();
  if (!opslag) return Response.json({ fout: "Opslag niet geconfigureerd." }, { status: 503 });
  try {
    return Response.json(await verzamel(opslag));
  } catch (e) {
    return Response.json({ fout: e instanceof Error ? e.message.slice(0, 200) : "Onbekende fout" }, { status: 500 });
  }
}

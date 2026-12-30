// Verzamelen (30-12-2026), geen ronde: leest de feeds en bewaart de koppen, zonder model. Maakt geen nieuwe berichten. Staan er berichten gemarkeerd om te
// herschrijven, dan doet hij die daarna, met alle controles; zonder markering kost hij niets.
// Nodig sinds er 6 uur tussen de rondes zit: Économie Matin, Sud Ouest en actu.fr houden overdag maar 4 tot 6 uur nieuws in hun feed (gemeten 30-12-2026).
import { cronToegestaan } from "@/lib/motor/cron-auth";
import { maakModelClient } from "@/lib/motor/ai";
import { herschrijfGemarkeerd, verzamel } from "@/lib/motor/verzamel";
import { maakOpslag } from "@/lib/motor/opslag";

export const dynamic = "force-dynamic";
export const maxDuration = 800;

export async function GET(req: Request) {
  if (!cronToegestaan(req)) return Response.json({ fout: "Niet toegestaan." }, { status: 401 });
  const opslag = maakOpslag();
  if (!opslag) return Response.json({ fout: "Opslag niet geconfigureerd." }, { status: 503 });
  try {
    const start = Date.now();
    // Een storing bij de feeds houdt het herschrijven niet tegen.
    const v = await verzamel(opslag).catch((e) => ({ fout: e instanceof Error ? e.message.slice(0, 200) : "Onbekende fout" }));
    const herschrijven = await herschrijfGemarkeerd(opslag, maakModelClient(120_000), { start });
    return Response.json({ ...v, herschrijven }, { status: "fout" in v ? 500 : 200 });
  } catch (e) {
    return Response.json({ fout: e instanceof Error ? e.message.slice(0, 200) : "Onbekende fout" }, { status: 500 });
  }
}

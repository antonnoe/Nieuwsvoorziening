// TIJDELIJK, alleen op de proeftak: BOSS vanuit Parijs met 25 s wachttijd. Schrijft niets.
import { laadBronnen } from "@/lib/motor/config";
import { haalFeed, leesFeed } from "@/lib/motor/feeds";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const preferredRegion = "cdg1";
export async function GET() {
  const b = laadBronnen().find((x) => x.id === "boss")!;
  const t = Date.now(); let uit: object;
  try { const i = leesFeed(await haalFeed(b, fetch, 25_000), b); uit = { items: i.length, nieuwste: i.slice(0, 3).map((x) => [x.gepubliceerdOp, x.titel]) }; }
  catch (e) { uit = { fout: String(e instanceof Error ? `${e.message} ${(e as { cause?: { code?: string } }).cause?.code || ""}` : e) }; }
  return Response.json({ regio: process.env.VERCEL_REGION, ms: Date.now() - t, ...uit });
}

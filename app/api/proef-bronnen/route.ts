// TIJDELIJK, alleen op de proeftak: leest de vaste bronnen uit data/bronnen.json die uit staan, plus Bison Futé. Schrijft niets.
import { laadBronnen } from "@/lib/motor/config";
import { leesBron } from "@/lib/motor/feeds";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET() {
  const lijst = laadBronnen().filter((b) => (b.status !== "ACTIVE" && b.id !== "ici-france-bleu") || b.id === "bison-fute");
  return Response.json(await Promise.all(lijst.map(async (b) => {
    try { const i = await leesBron(b); return { id: b.id, items: i.length, nieuwste: i.map((x) => x.gepubliceerdOp).sort().pop(), titel: i[0]?.titel }; }
    catch (e) { return { id: b.id, fout: String(e instanceof Error ? `${e.message} ${(e as { cause?: { code?: string } }).cause?.code || ""}` : e) }; }
  })), { headers: { "cache-control": "no-store", "x-regio": process.env.VERCEL_REGION || "" } });
}

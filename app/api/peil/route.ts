// Openbare lijst "Wat verandert er voor u": dezelfde aangekondigde PEIL-wijzigingen
// met leesbare zin als op de voorpagina, zodat de nieuwsbrief dezelfde bron gebruikt
// (één ding, één plek). Alleen lezen. ?max=1..60 (standaard 4). Sinds 04-12-2026 achteraan per aankondiging `keuzes`
// (tool, Café Claude alleen als Café Claude de parameter kent, Infofrankrijk, PEIL); ?vorm=je voor de je-vorm.
import { jsonAntwoord, opties } from "@/lib/motor/api";
import { laadAankondigingen } from "@/lib/peilvak";
import { keuzesVoor, peilVorm } from "@/lib/peil-keuzes";

export const dynamic = "force-dynamic";
export const OPTIONS = (req: Request) => opties(req);

export async function GET(req: Request) {
  const zp = new URL(req.url).searchParams;
  const max = Math.max(1, Math.min(60, Number(zp.get("max")) || 4));
  const vorm = peilVorm(zp.get("vorm"));
  const { lijst, totaal } = await laadAankondigingen(max);
  return jsonAntwoord(req, { totaal, peilUrl: "https://communitiesabroad.com/peil", aankondigingen: lijst.map((a) => ({ ...a, nieuws: a.nieuws.map((n) => ({ ...n, url: `https://nieuws.infofrankrijk.com/bericht/${n.id}` })), keuzes: keuzesVoor({ id: a.id, titel: a.naam, tool: a.tools[0] ? { naam: a.tools[0].naam, url: a.tools[0].url } : null }, vorm) })) }, 200, 300);
}

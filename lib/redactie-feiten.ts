// Feitencontrole bij Plaatsen (30-12-2026): de motor controleert alleen wat hij zelf plaatst. Een concept zonder bewijsmerk (keuring.ts) gaat hier alsnog langs
// dezelfde controle, met de bronnen opnieuw gelezen. Niet gecontroleerd is nooit geplaatst.
import type { ModelClient } from "@/lib/motor/ai";
import { verrijkMetArtikelen } from "@/lib/motor/artikel";
import { laadConfig } from "@/lib/motor/config";
import { controleerFeiten } from "@/lib/motor/feitencontrole";
import { genoegBronnen, keurmerk, keurVanBewijs, type Keur } from "@/lib/motor/keuring";
import { isOverheidsvoorstel } from "@/lib/motor/overheidsvoorstel";
import { clusterUitBericht, feitenMetVerbetering } from "@/lib/motor/motor";
import { kwaliteitsPoort } from "@/lib/motor/poort";
import type { Opslag, OpgeslagenBericht } from "@/lib/motor/opslag";
import { bouwInvoer } from "@/lib/motor/synthese";
import type { Synthese } from "@/lib/motor/types";
import { logReden } from "@/lib/redactie-melding";

export const MELDING_FEITEN_NIET_GELUKT = "Niet geplaatst: de feitencontrole lukte nu niet. Probeer het straks opnieuw.";
export const MELDING_TE_WEINIG_BRONNEN = "Dit bericht heeft minder dan drie bronnen en kan niet worden geplaatst.";
export const MELDING_POORT_HANDMATIG = "Niet geplaatst: in de tekst staat iets wat niet mag, zoals een krantennaam, een link of een bedrag dat niet in de bronnen staat.";
export const MELDING_FEITEN_FOUT = "Niet geplaatst: de tekst klopt niet met de bronnen.";

/**
 * Mag dit bericht geplaatst worden? `keur` is het bewijs dat de opslag bij Plaatsen eist (een verbeterde tekst is dan al bewaard); anders `nee` met de melding.
 * Alleen een bericht dat het bewijsmerk al draagt gaat zonder nieuwe controle door.
 */
export async function feitenVoorPlaatsen(opslag: Opslag, b: OpgeslagenBericht, client: ModelClient | null, fetchFn: typeof fetch = fetch): Promise<{ keur: Keur; nee?: undefined } | { nee: string }> {
  if (!genoegBronnen(b)) return { nee: MELDING_TE_WEINIG_BRONNEN };
  const al = keurVanBewijs(b);
  if (al) return { keur: al };
  if (!client) return { nee: MELDING_FEITEN_NIET_GELUKT };
  try {
    const c = clusterUitBericht(b);
    const bekend = new Map((await opslag.radarItemsPerUrl(c.items.map((i) => i.url)).catch(() => [])).map((i) => [i.url, i.samenvatting]));
    for (const i of c.items) i.samenvatting = bekend.get(i.url) || i.samenvatting;
    await verrijkMetArtikelen(c, fetchFn).catch(() => 0);
    const s = { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, categorie: b.categorie } as Synthese;
    // Een tekst die een mens heeft aangepast wordt nooit herschreven, alleen gecontroleerd. Een overheidsvoorstel ook: dat heeft een eigen schrijfopdracht.
    const voorstel = isOverheidsvoorstel(b);
    if (b.handmatigOp || voorstel) {
      if (!kwaliteitsPoort(s, c, laadConfig()).ok) return { nee: MELDING_POORT_HANDMATIG };
      const f = await controleerFeiten(s, c, client, bouwInvoer(c));
      const ernstig = f.fouten.find((x) => x.ernst === "ernstig");
      // Bij een voorstel koos de code de bewijspagina's zelf; alleen de pagina waar het over gaat telt (zie overheidsbericht.ts).
      const vreemd = f.vreemd.filter((n) => !voorstel || n === 1);
      if (ernstig || vreemd.length) return { nee: `${MELDING_FEITEN_FOUT} ${ernstig ? ernstig.uitleg : "Een van de bronnen gaat over iets anders."}` };
      return { keur: keurmerk(b) };
    }
    const r = await feitenMetVerbetering(s, c, client, laadConfig());
    const basis = { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, categorie: b.categorie, portemonnee: b.portemonnee === true, status: "concept" as const };
    if (!r.uitslag.ok || !r.uitslag.keur) {
      await opslag.werkBerichtBij(b.id, { ...basis, blokkadeRedenen: r.uitslag.redenen });
      return { nee: MELDING_FEITEN_FOUT };
    }
    await opslag.werkBerichtBij(b.id, { ...basis, kop: r.s.kop, samenvatting: r.s.samenvatting, tekst: r.s.tekst, blokkadeRedenen: [] }, r.uitslag.keur);
    return { keur: r.uitslag.keur };
  } catch (e) {
    logReden("feitencontrole bij plaatsen", e);
    return { nee: MELDING_FEITEN_NIET_GELUKT };
  }
}

// Feitencontrole bij Plaatsen (30-12-2026): de motor controleert alleen wat hij zelf plaatst. Een concept met FEITEN_OPEN gaat hier alsnog langs
// dezelfde controle, met de bronnen opnieuw gelezen. Niet gecontroleerd is nooit geplaatst.
import type { ModelClient } from "@/lib/motor/ai";
import { verrijkMetArtikelen } from "@/lib/motor/artikel";
import { laadConfig, REGELVERSIE } from "@/lib/motor/config";
import { controleerFeiten, FEITEN_OPEN } from "@/lib/motor/feitencontrole";
import { clusterUitBericht, feitenMetVerbetering } from "@/lib/motor/motor";
import { kwaliteitsPoort } from "@/lib/motor/poort";
import type { Opslag, OpgeslagenBericht } from "@/lib/motor/opslag";
import { bouwInvoer } from "@/lib/motor/synthese";
import type { Synthese } from "@/lib/motor/types";
import { logReden } from "@/lib/redactie-melding";

export const MELDING_FEITEN_NIET_GELUKT = "Niet geplaatst: de feitencontrole lukte nu niet. Probeer het straks opnieuw.";
export const MELDING_POORT_HANDMATIG = "Niet geplaatst: in de tekst staat iets wat niet mag, zoals een krantennaam, een link of een bedrag dat niet in de bronnen staat.";
export const MELDING_FEITEN_FOUT = "Niet geplaatst: de tekst klopt niet met de bronnen.";

/** null = mag geplaatst worden (een verbeterde tekst is dan al bewaard); anders de melding. */
export async function feitenVoorPlaatsen(opslag: Opslag, b: OpgeslagenBericht, client: ModelClient | null, fetchFn: typeof fetch = fetch): Promise<string | null> {
  if (!b.blokkadeRedenen.includes(FEITEN_OPEN)) return null;
  if (!client) return MELDING_FEITEN_NIET_GELUKT;
  try {
    const c = clusterUitBericht(b);
    const bekend = new Map((await opslag.radarItemsPerUrl(c.items.map((i) => i.url)).catch(() => [])).map((i) => [i.url, i.samenvatting]));
    for (const i of c.items) i.samenvatting = bekend.get(i.url) || i.samenvatting;
    await verrijkMetArtikelen(c, fetchFn).catch(() => 0);
    const s = { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, categorie: b.categorie } as Synthese;
    // Een tekst die een mens heeft aangepast wordt nooit herschreven, alleen gecontroleerd.
    if (b.handmatigOp) {
      if (!kwaliteitsPoort(s, c, laadConfig()).ok) return MELDING_POORT_HANDMATIG;
      const f = await controleerFeiten(s, c, client, bouwInvoer(c));
      const ernstig = f.fouten.find((x) => x.ernst === "ernstig");
      if (ernstig || f.vreemd.length) return `${MELDING_FEITEN_FOUT} ${ernstig ? ernstig.uitleg : "Een van de bronnen gaat over iets anders."}`;
      return null;
    }
    const r = await feitenMetVerbetering(s, c, client, laadConfig());
    const basis = { kop: b.kop, samenvatting: b.samenvatting, tekst: b.tekst, categorie: b.categorie, portemonnee: b.portemonnee === true, status: "concept" as const, regelversie: b.regelversie ?? REGELVERSIE };
    if (!r.uitslag.ok) {
      await opslag.werkBerichtBij(b.id, { ...basis, blokkadeRedenen: r.uitslag.redenen });
      return MELDING_FEITEN_FOUT;
    }
    await opslag.werkBerichtBij(b.id, { ...basis, kop: r.s.kop, samenvatting: r.s.samenvatting, tekst: r.s.tekst, blokkadeRedenen: [] });
    return null;
  } catch (e) {
    logReden("feitencontrole bij plaatsen", e);
    return MELDING_FEITEN_NIET_GELUKT;
  }
}

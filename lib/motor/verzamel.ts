// Feeds lezen en bewaren zonder model (zie app/api/cron/verzamel). Dezelfde lezer, zeef en ontdubbeling als stap 1 en 2 van de motor. Bewust geen regel in
// nv_oogst_runs: de status toont de laatste echte ronde, en de motor meet daaraan hoe lang het gat was.
import { kiesOogstBronnen, laadBronnenLijst } from "./bronnenlijst";
import { laadConfig } from "./config";
import { oogstBronnen } from "./feeds";
import type { Opslag } from "./opslag";
import type { Bron } from "./types";

export async function verzamel(opslag: Opslag, o: { nu?: number; fetchFn?: typeof fetch; bronnen?: Bron[] } = {}): Promise<{ bronnen: number; mislukt: string[]; gelezen: number; nieuw: number }> {
  const nu = o.nu ?? Date.now();
  const bronnen = o.bronnen ?? kiesOogstBronnen(await laadBronnenLijst(opslag)).bronnen; // zet ook de verboden domeinen
  const r = await oogstBronnen(bronnen, { nu, maxPerBron: laadConfig().maxItemsPerBron * 2, fetchFn: o.fetchFn });
  return { bronnen: bronnen.length, mislukt: r.resultaten.filter((x) => !x.ok).map((x) => x.bronId), gelezen: r.items.length, nieuw: await opslag.upsertItems(r.items) };
}

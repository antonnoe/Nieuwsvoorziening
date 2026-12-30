// Feeds lezen en bewaren zonder model (zie app/api/cron/verzamel). Dezelfde lezer, zeef en ontdubbeling als stap 1 en 2 van de motor. Dat geeft geen regel in
// nv_oogst_runs: de status toont de laatste echte ronde, en de motor meet daaraan hoe lang het gat was. Daarna worden gemarkeerde berichten herschreven zolang die er
// zijn (30-12-2026); alleen dan komt er een regel met het verbruik, met aantallen.verzamel = 1, en die slaat laatsteRun() over.
import { kosten, type ModelClient } from "./ai";
import { herschrijfBerichten } from "./motor";
import { kiesOogstBronnen, laadBronnenLijst } from "./bronnenlijst";
import { HERSCHRIJVERS_VERZAMEL, laadConfig, MAX_HERSCHRIJVEN_VERZAMEL } from "./config";
import { oogstBronnen } from "./feeds";
import type { Opslag } from "./opslag";
import type { Bron, StapResultaat } from "./types";

export async function verzamel(opslag: Opslag, o: { nu?: number; fetchFn?: typeof fetch; bronnen?: Bron[] } = {}): Promise<{ bronnen: number; mislukt: string[]; gelezen: number; nieuw: number }> {
  const nu = o.nu ?? Date.now();
  const bronnen = o.bronnen ?? kiesOogstBronnen(await laadBronnenLijst(opslag)).bronnen; // zet ook de verboden domeinen
  const r = await oogstBronnen(bronnen, { nu, maxPerBron: laadConfig().maxItemsPerBron * 2, fetchFn: o.fetchFn });
  return { bronnen: bronnen.length, mislukt: r.resultaten.filter((x) => !x.ok).map((x) => x.bronId), gelezen: r.items.length, nieuw: await opslag.upsertItems(r.items) };
}

/** Na dit moment begint er geen nieuw bericht meer (een bericht duurt gemeten 1 tot 2 minuten); uiterlijk op AFKAP wordt de regel met het verbruik bewaard. De functie mag 800 s duren. */
const BEGIN_TOT_MS = 540_000, AFKAP_MS = 740_000;

/** Herschrijft gemarkeerde berichten (regelversie 0). Is er niets gemarkeerd, dan één leesvraag, geen modelaanroep en geen regel. */
export async function herschrijfGemarkeerd(opslag: Opslag, client: ModelClient | null, o: { nu?: number; start?: number; fetchFn?: typeof fetch; afkapMs?: number } = {}): Promise<{ gevonden: number; aantallen: Record<string, number>; fouten: string[] }> {
  const start = o.start ?? Date.now(), nu = o.nu ?? Date.now();
  if (!client) return { gevonden: 0, aantallen: {}, fouten: [] };
  let klok: ReturnType<typeof setTimeout> | undefined;
  const afgekapt = new Promise<null>((klaar) => { klok = setTimeout(() => klaar(null), Math.max(0, (o.afkapMs ?? AFKAP_MS) - (Date.now() - start))); });
  const r = await Promise.race([
    herschrijfBerichten({ opslag, client, cfg: laadConfig(), nu, max: MAX_HERSCHRIJVEN_VERZAMEL, tegelijk: HERSCHRIJVERS_VERZAMEL, alleenGemarkeerd: true, fetchFn: o.fetchFn, tijdOver: () => Date.now() - start < BEGIN_TOT_MS }),
    afgekapt,
  ]).finally(() => clearTimeout(klok));
  const stappen: StapResultaat[] = r ? r.stappen : [{ stap: "herschrijven", ok: false, fout: "tijd op; wat niet af was komt vanzelf terug" }];
  const aantallen = r?.aantallen ?? {}, fouten = stappen.flatMap((s) => (!s.ok && s.fout ? [`${s.stap}: ${s.fout}`] : []));
  if (r && !r.gevonden && !fouten.length) return { gevonden: 0, aantallen, fouten };
  const k = kosten(client.verbruik ?? {});
  stappen.push({ stap: "verbruik", ok: true, detail: { dollar: k.dollar, modellen: structuredClone(client.verbruik ?? {}), stappen: structuredClone(client.verbruikPerLabel ?? {}) } });
  await opslag.slaRunOp({ gestartOp: new Date(nu).toISOString(), klaarOp: new Date().toISOString(), droog: false, stappen: stappen.map((s) => ({ ...s })), aantallen: { verzamel: 1, ...aantallen }, fouten });
  return { gevonden: r?.gevonden ?? 0, aantallen, fouten };
}

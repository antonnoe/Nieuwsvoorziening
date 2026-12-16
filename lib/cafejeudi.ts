// Café Jeudi in de redactie-app (besluit opdrachtgever 16-12-2026: één adres voor de redactie). De banner zelf blijft van nlfr-menu: lezen via
// de openbare GET /api/banner, wijzigen via POST /api/cafejeudi met de sleutel die beide projecten al delen. Niets wordt hier bewaard.
import { redactieGeheim } from "@/lib/redactie";

export const CJ_BASIS = "https://nlfr-menu.vercel.app";
export const CJ_PAD = "/redactie/cafejeudi";
export const CJ_KLEUREN: [string, string][] = [["#2f6b3a", "Groen"], ["#6b3a8f", "Paars"], ["#a97a1f", "Oker"], ["#1f6b7a", "Blauwgroen"]];
export const CJ_STORING = "Café Jeudi is nu niet bereikbaar. Er is niets gewijzigd. Probeer het zo opnieuw.";

export interface CafeJeudi {
  aan: boolean;
  /** De donderdag waarvoor het ja geldt, of null. */
  datum: string | null;
  volgende: string | null;
  titel: string;
  uitleg: string;
  begin: string;
  eind: string;
  kleur: string;
  knopTekst: string;
  knopUrl: string;
}

const t = (x: unknown) => (typeof x === "string" ? x : "");
const dag = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(t(x)) ? t(x) : null);

/** De huidige stand, of null bij een storing. */
export async function leesCafeJeudi(fetchFn: typeof fetch = fetch): Promise<CafeJeudi | null> {
  try {
    const r = await fetchFn(`${CJ_BASIS}/api/banner`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const b = (await r.json()) as Record<string, unknown>;
    if (!b || typeof b.titel !== "string") return null;
    const w = (b.wekelijks || {}) as Record<string, unknown>, k = (b.knop || {}) as Record<string, unknown>;
    return { aan: b.aan === true, datum: dag(b.datum), volgende: dag(b.volgende), titel: b.titel, uitleg: t(b.uitleg), begin: t(w.begin), eind: t(w.eind), kleur: t(b.kleur), knopTekst: t(k.tekst), knopUrl: t(k.url) };
  } catch {
    return null;
  }
}

export const cjDatum = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)) : "donderdag";

async function stuur(body: unknown, fetchFn: typeof fetch): Promise<{ ok: true; datum: string | null } | { ok: false; melding: string }> {
  const sleutel = redactieGeheim();
  if (!sleutel) return { ok: false, melding: CJ_STORING };
  try {
    const r = await fetchFn(`${CJ_BASIS}/api/cafejeudi`, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${sleutel}`, "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const d = (await r.json().catch(() => null)) as { ok?: boolean; datum?: unknown; fout?: unknown } | null;
    if (r.ok && d?.ok === true) return { ok: true, datum: dag(d.datum) };
    // Een 400 is een invoerfout met een bruikbare zin ("De eindtijd moet na de begintijd liggen."); al het andere is een storing.
    return { ok: false, melding: r.status === 400 && t(d?.fout) ? `Niet bewaard. ${t(d?.fout)}` : CJ_STORING };
  } catch {
    return { ok: false, melding: CJ_STORING };
  }
}

export async function zetCafeJeudi(ja: boolean, fetchFn: typeof fetch = fetch): Promise<{ ok: boolean; melding: string }> {
  const u = await stuur({ actie: "zet", ja }, fetchFn);
  if (!u.ok) return u;
  return { ok: true, melding: ja ? `Café Jeudi gaat door op ${cjDatum(u.datum)}. De banner staat aan.` : "Café Jeudi gaat niet door. De banner staat uit." };
}

export async function bewaarCjBanner(f: Record<string, string>, fetchFn: typeof fetch = fetch): Promise<{ ok: boolean; melding: string }> {
  const velden: Record<string, string> = {};
  for (const k of ["titel", "uitleg", "begin", "eind", "kleur", "knopTekst", "knopUrl"]) if (typeof f[k] === "string") velden[k] = f[k];
  const u = await stuur({ actie: "banner", velden }, fetchFn);
  return u.ok ? { ok: true, melding: "Bewaard. De banner is bijgewerkt." } : u;
}

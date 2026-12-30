// Keurmerk (30-12-2026, na het bericht met zes fouten): niets komt op "gepubliceerd" zonder bewijs dat precies DEZE tekst alle controles doorstond
// (genoeg bronnen, poort, feiten, taal). Het bewijs wordt alleen uitgegeven door de feitencontrole (motor.ts) en bij Plaatsen (redactie-feiten.ts), en de
// opslag eist het bij elke schrijfactie. Een nieuwe weg zonder controle geeft dus een fout in plaats van een bericht. test/keuring.test.ts bewaakt wie het mag uitgeven.
import { MIN_PERSBRONNEN, REGELVERSIE } from "./config";
import type { Bericht } from "./types";

/** Regelversie van een bericht dat de huidige controles niet (helemaal) doorstond. 0 is gemarkeerd om te herschrijven, onder nul is er een ronde mee bezig. */
export const ONGECONTROLEERD = 1;
/** Sinds dit moment (09.37 uur Franse tijd) heeft elk persbericht drie bronnen; ouder materiaal minstens twee. */
export const DRIE_BRONNEN_SINDS = "2026-12-30T08:37:00.000Z";

type Tekst = Pick<Bericht, "kop" | "samenvatting" | "tekst">;
export interface Keur { readonly afdruk: string }
const uitgegeven = new WeakSet<Keur>();
/** De bronregel onder een overheidsbericht zet de code er na de controle zelf onder. */
const afdruk = (t: Tekst) => JSON.stringify([t.kop, t.samenvatting, t.tekst.replace(/\n\nBron: Service-Public[^\n]*$/, "")]);

/** Alleen aanroepen direct na een geslaagde controle van deze tekst. */
export function keurmerk(t: Tekst): Keur {
  const k: Keur = Object.freeze({ afdruk: afdruk(t) });
  uitgegeven.add(k);
  return k;
}
/** Een opgeslagen bericht dat het bewijsmerk al draagt (een concept dat bij het maken alle controles doorstond en daarna niet is gewijzigd). */
export const keurVanBewijs = (b: Tekst & { regelversie?: number }): Keur | null => (b.regelversie === REGELVERSIE ? keurmerk(b) : null);
export const isGekeurd = (t: Tekst, k: Keur | null | undefined): boolean => !!k && uitgegeven.has(k) && k.afdruk === afdruk(t);
/** De regelversie die de opslag bewaart. Gooit een fout als iets zonder geldig bewijs geplaatst zou worden. */
export function versieVoor(status: Bericht["status"], t: Tekst, k: Keur | null | undefined): number {
  const ok = isGekeurd(t, k);
  if (status === "gepubliceerd" && !ok) throw new Error("Niet geplaatst: deze tekst heeft de controles niet doorstaan.");
  return ok ? REGELVERSIE : ONGECONTROLEERD;
}

/** Drie verschillende media (besluit 30-12-2026); een bericht dat alleen uit een overheidsbron komt valt erbuiten. */
export const aantalMedia = (b: Pick<Bericht, "bronnen">) => new Set(b.bronnen.map((x) => x.naam.split(" — ")[0])).size;
export const genoegBronnen = (b: Pick<Bericht, "regime" | "bronnen">) => b.regime === "overheid" || aantalMedia(b) >= MIN_PERSBRONNEN;

/** Een weggehaald bericht dat weer zichtbaar wordt zonder bewijsmerk: dan hoort het gemarkeerd te worden, zodat de volgende ronde het opnieuw schrijft en controleert. */
export const moetNagekeken = (b: { status: Bericht["status"]; regelversie?: number; handmatigOp?: string | null }) => b.status === "gepubliceerd" && !b.handmatigOp && b.regelversie !== REGELVERSIE && (b.regelversie ?? 1) > 0;

export interface ControleStand { dagen: number; gepubliceerd: number; ongecontroleerd: number; minderDanDrieBronnen: number; gemarkeerd: number }
type Rij = Pick<Bericht, "regime" | "bronnen" | "gepubliceerdOp"> & { regelversie?: number; handmatigOp?: string | null };
/** Alleen getallen, voor /api/status en het alarm: alles behalve `gepubliceerd` hoort 0 te zijn. `gemarkeerd` (wacht op herschrijven) telt ook mee in `ongecontroleerd`. */
export function controleStand(live: Rij[], dagen: number): ControleStand {
  return {
    dagen, gepubliceerd: live.length,
    ongecontroleerd: live.filter((b) => !b.handmatigOp && b.regelversie !== REGELVERSIE).length,
    minderDanDrieBronnen: live.filter((b) => Date.parse(b.gepubliceerdOp) >= Date.parse(DRIE_BRONNEN_SINDS) && !genoegBronnen(b)).length,
    gemarkeerd: live.filter((b) => !b.handmatigOp && (b.regelversie ?? ONGECONTROLEERD) <= 0).length,
  };
}

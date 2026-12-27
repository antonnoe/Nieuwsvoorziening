import type { Keuze, Vorm } from "@/lib/peil-keuzes";
import { PEIL_URL } from "@/lib/site";
import GxSluit from "./GxSluit";

export interface PeilBlokRegel { id: string; titel: string; datum: string | null; inDiscussie: boolean; ingegaan?: boolean; verwacht?: boolean; zin: string; keuzes: Keuze[] }

const fmt = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "short", year: "numeric" });
export const peilStatus = (r: { datum: string | null; inDiscussie: boolean; ingegaan?: boolean; verwacht?: boolean }) =>
  r.inDiscussie || !r.datum ? "In discussie" : `${r.ingegaan ? "Geldt sinds " : r.verwacht ? "Verwacht " : ""}${fmt.format(new Date(`${r.datum}T12:00:00Z`))}`;

export const peilKop = (vorm: Vorm) => (vorm === "je" ? "Belangrijk voor jou?" : "Belangrijk voor u?");

/** Blok "Belangrijk voor u?" in sterrenhemelstijl (besluit 04-12-2026). Elke tegel klapt open met
 *  <details>, zonder JavaScript: titel, daaronder de status, opengeklapt de zin en de keuzes. */
export default function PeilBlok({ regels, vorm = "u" }: { regels: PeilBlokRegel[]; vorm?: Vorm }) {
  if (!regels.length) return null;
  return (
    <section className="gx" aria-label={peilKop(vorm)}>
      <div className="gx-kop">
        <h2>{peilKop(vorm)}</h2>
        <span>Tik op een onderwerp</span>
      </div>
      {regels.map((r) => (
        <details key={r.id} className="gx-tegel">
          <summary>
            <b>{r.titel}</b>
            <span className={r.inDiscussie || !r.datum ? "gx-status gx-discussie" : "gx-status"}>{peilStatus(r)}</span>
          </summary>
          {r.zin && <p className="gx-zin">{r.zin}</p>}
          {r.keuzes.map((k, i) => (
            <a key={k.soort} className={i === 0 ? "gx-keuze gx-eerst" : "gx-keuze"} href={k.url} target="_blank" rel="noopener" data-keuze={k.soort}>{k.tekst}</a>
          ))}
        </details>
      ))}
      <GxSluit />
      <p className="gx-alles"><a href={PEIL_URL} target="_blank" rel="noopener">Alle wijzigingen →</a></p>
    </section>
  );
}

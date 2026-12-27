import type { ZijbalkItem, ZijbalkPeilRegel } from "@/lib/inbed-zijbalk";
import { MEER_NIEUWS_URL, ZIJBALK_LEEG } from "@/lib/inbed-zijbalk";
import Schuiflijst from "./Schuiflijst";
import PeilBlok from "../PeilBlok";

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", ...o });
const kort = (iso: string) => (iso && !Number.isNaN(new Date(iso).getTime()) ? fmt({ day: "numeric", month: "short" }).format(new Date(iso)) : "");

/** De zijbalk zelf, zonder gegevens ophalen. `peil` null of leeg: blok weggelaten. `items` null: opslag niet bereikbaar. */
export default function Zijbalk({ items, peil, bijgewerkt }: { items: ZijbalkItem[] | null; peil: ZijbalkPeilRegel[] | null; bijgewerkt: string | null }) {
  return (
    <>
      <header className="zb-kop">
        <h1>Nieuws over Frankrijk</h1>
        {bijgewerkt && <span className="ib-tijd">{bijgewerkt}</span>}
      </header>
      {items === null ? (
        <p className="ib-leeg">Even niet beschikbaar.</p>
      ) : items.length === 0 ? (
        <p className="ib-leeg">{ZIJBALK_LEEG}</p>
      ) : (
        <Schuiflijst>
        <ul className="zb-lijst">
          {items.map((i) => (
            <li key={i.id}>
              <a href={i.url} target="_blank" rel="noopener">
                <span className="zb-beeld">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.beeld && <img src={i.beeld} alt="" loading="lazy" />}
                </span>
                <span className="ib-tekst">
                  <b>{i.titel}</b>
                  <span className="ib-meta">{[kort(i.datum), i.label, i.metUitleg ? "met uitleg" : ""].filter(Boolean).join(" · ")}</span>
                  {i.chips.map((c) => <span key={c.soort} className={`zb-chip zb-${c.soort}`}>{c.tekst}</span>)}
                </span>
              </a>
            </li>
          ))}
        </ul>
        </Schuiflijst>
      )}
      <p className="zb-meer"><a href={MEER_NIEUWS_URL} target="_blank" rel="noopener">Lees meer nieuws →</a></p>
      {peil && peil.length > 0 && <PeilBlok regels={peil} vorm="je" />}
    </>
  );
}

import type { Metadata } from "next";
import "./inbed.css";
import Hoogte from "./Hoogte";
import { leesOpslag } from "@/lib/motor/api";
import { AANTAL, LEEG, NLFR_FOUT, TABS, TAB_NAAM, bijgewerktTekst, laadBerichtItems, laadBijgewerkt, laadOverheidItems, overheidDiensten, OVERHEID_MAX, laadNlfr, leesTab, metUitlegRegel, type InbedItem } from "@/lib/inbed";
import { BASIS_URL, CATEGORIE_VOL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Nieuws uit Frankrijk" },
  description: null,
  openGraph: null,
  robots: { index: false, follow: false, nocache: true },
};

const categorieNaam = (c: string) => (CATEGORIE_VOL as Record<string, string>)[c] || c;

export default async function Inbed({ searchParams }: { searchParams: Promise<{ tab?: string; dienst?: string; balk?: string }> }) {
  const sp = await searchParams;
  const balk = sp.balk === "1";
  const bq = balk ? "&balk=1" : "";
  const tab = leesTab(sp.tab);
  const opslag = leesOpslag();
  const [items, bijgewerkt] = await Promise.all([
    tab === "nlfr" ? laadNlfr() : tab === "overheid" ? laadOverheidItems(opslag, categorieNaam) : laadBerichtItems(opslag, "pers", categorieNaam),
    laadBijgewerkt(opslag),
  ]);
  const tekst = bijgewerktTekst(bijgewerkt);
  const diensten = tab === "overheid" && items ? overheidDiensten(items) : [];
  const dienst = diensten.find((d) => d.naam === sp.dienst)?.naam;
  const getoond = dienst && items ? items.filter((i) => i.afzender === dienst) : items;
  return (
    <main className={balk ? "ib balk" : "ib"} id="inhoud">
      <Hoogte />
      <header className="ib-kop">
        <nav aria-label="Onderdelen">
          {TABS.map((t) => (
            <a key={t} href={`/inbed?tab=${t}${bq}`} className={t === tab ? "aan" : undefined} aria-current={t === tab ? "page" : undefined}>{TAB_NAAM[t]}</a>
          ))}
        </nav>
        {tekst && <span className="ib-tijd">{tekst}</span>}
      </header>
      {diensten.length > 0 && (
        <nav className="ib-diensten" aria-label="Dienst">
          <a href={`/inbed?tab=overheid${bq}`} className={!dienst ? "aan" : undefined} aria-current={!dienst ? "true" : undefined}>Alle</a>
          {diensten.map((d) => (
            <a key={d.naam} href={`/inbed?tab=overheid&dienst=${encodeURIComponent(d.naam)}${bq}`} className={d.naam === dienst ? "aan" : undefined} aria-current={d.naam === dienst ? "true" : undefined}>{d.naam} <span>{d.aantal}</span></a>
          ))}
        </nav>
      )}
      {items === null ? (
        <p className="ib-leeg">{tab === "nlfr" ? NLFR_FOUT : "Even niet beschikbaar."}</p>
      ) : getoond!.length === 0 ? (
        <p className="ib-leeg">{LEEG}</p>
      ) : (
        <ul className="ib-lijst">
          {getoond!.slice(0, tab === "overheid" ? OVERHEID_MAX : AANTAL).map((i: InbedItem) => (
            <li key={i.sleutel}>
              <a href={i.url} target="_blank" rel="noopener">
                <span className="ib-beeld">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.beeld && <img src={i.beeld} alt="" loading="lazy" />}
                </span>
                <span className="ib-tekst">
                  {i.datumTekst && <span className={i.datumVandaag ? "ib-datum vandaag" : "ib-datum"}>{i.datumTekst}</span>}
                  <b>{i.titel}</b>
                  {i.samenvatting && <span className="ib-sam">{i.samenvatting}</span>}
                  {i.label && <span className="ib-meta">{metUitlegRegel(i.label, i.metUitleg)}</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {tab !== "nlfr" && items !== null && (
        <p className="ib-alles"><a href={BASIS_URL} target="_blank" rel="noopener">Al het nieuws</a></p>
      )}
    </main>
  );
}

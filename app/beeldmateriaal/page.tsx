import type { Metadata } from "next";
import Kop from "../_componenten/Kop";
import { RECHTEN_TEKST, beeldmateriaalSecties, leesTekeningen, type Tekening } from "@/lib/beeldmateriaal";
import { leesOpslag } from "@/lib/motor/api";

export const revalidate = 300;

async function laadTekeningen(): Promise<Tekening[]> {
  const opslag = leesOpslag();
  if (!opslag) return [];
  try { return leesTekeningen(await opslag.tekeningLijst(200)); } catch { return []; }
}

const omschrijving = "De eigen illustraties van Communities Abroad bij het nieuws uit Frankrijk, per categorie, met downloads in SVG en PNG.";
export const metadata: Metadata = {
  title: "Beeldmateriaal",
  description: omschrijving,
  alternates: { canonical: "/beeldmateriaal" },
  openGraph: { title: "Beeldmateriaal", description: omschrijving, url: "/beeldmateriaal", type: "website", locale: "nl_NL" },
};

export default async function Beeldmateriaal() {
  const secties = beeldmateriaalSecties();
  const tekeningen = await laadTekeningen();
  return (
    <>
      <Kop klein />
      <main id="inhoud" className="wrap">
        <div className="kruimel"><a href="/">Nieuws</a> › <b>Beeldmateriaal</b></div>
        <h2 className="titel">Beeldmateriaal</h2>
        <p className="rechten">{RECHTEN_TEKST}</p>
        <p className="uitleglink"><a href="/illustraties/LEESMIJ.md">Uitleg voor ontwikkelaars en AI-agents</a></p>
        {tekeningen.length ? (
          <section className="beeldsectie" aria-labelledby="cat-getekend">
            <h3 id="cat-getekend">
              Getekend door de redactie <span className="aantal">({tekeningen.length} {tekeningen.length === 1 ? "beeld" : "beelden"})</span>
            </h3>
            <ul className="beeldraster">
              {tekeningen.map((t) => (
                <li key={t.id} id={t.id}>
                  <span className="beeldlink">
                    <img src={t.svg} alt={t.naam} loading="lazy" width={240} height={180} />
                  </span>
                  <span className="bnaam">{t.naam}</span>
                  <span className="bdl">
                    <a href={t.svg} download aria-label={`${t.naam} downloaden als SVG`}>SVG</a>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {secties.map((s) => (
          <section key={s.categorie} className="beeldsectie" aria-labelledby={`cat-${s.categorie.replace(/\s+/g, "-")}`}>
            <h3 id={`cat-${s.categorie.replace(/\s+/g, "-")}`}>
              {s.kop} <span className="aantal">({s.beelden.length} {s.beelden.length === 1 ? "beeld" : "beelden"})</span>
            </h3>
            {s.groepen.map((g) => (
              <div key={g.groep} className="beeldgroep">
                <h4>
                  {g.kop} <span className="aantal">({g.beelden.length})</span>
                </h4>
                <ul className="beeldraster">
                  {g.beelden.map((b) => (
                    <li key={b.id} id={b.id}>
                      <a className="beeldlink" href={`/beeldmateriaal/${b.id}`} aria-label={`${b.naam}, groot bekijken`}>
                        <img src={b.svg} alt={b.naam} loading="lazy" width={240} height={180} />
                      </a>
                      <span className="bnaam">{b.naam}{b.binding === "nl" ? <span className="nlbe"> NL/BE</span> : null}</span>
                      {b.beschrijving ? <span className="bbeschrijving">{b.beschrijving}</span> : null}
                      <span className="bdl">
                        <a href={b.svg} download aria-label={`${b.naam} downloaden als SVG`}>SVG</a>
                        {" · "}
                        <a href={b.png} download aria-label={`${b.naam} downloaden als PNG`}>PNG</a>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </main>
    </>
  );
}

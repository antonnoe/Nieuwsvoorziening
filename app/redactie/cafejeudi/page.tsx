import Hoofdtabs from "../_componenten/Hoofdtabs";
import Melding from "../_componenten/Melding";
import Onderbalk from "../_componenten/Onderbalk";
import Terugvelden from "../_componenten/Terugvelden";
import { CJ_KLEUREN, CJ_PAD, CJ_STORING, cjDatum, leesCafeJeudi } from "@/lib/cafejeudi";
import { eisToegang, leesMelding } from "@/lib/redactie-pagina";

type SP = Promise<{ m?: string; ok?: string }>;

/** Alleen voor de beheerder: gaat Café Jeudi door, en de tekst van de banner op Nederlanders.fr. */
export default async function CafeJeudiScherm({ searchParams }: { searchParams: SP }) {
  const { toegang } = await eisToegang({ beheerder: true });
  const melding = leesMelding(await searchParams);
  const c = await leesCafeJeudi();
  const knop = (actie: string, tekst: string, hoofd: boolean) => (
    <form method="post" action="/redactie/actie">
      <Terugvelden actie={actie} terug={CJ_PAD} />
      <button type="submit" className={`rd-knop${hoofd ? " hoofd" : ""}`}>{tekst}</button>
    </form>
  );
  return (
    <>
      <Hoofdtabs nu="cafejeudi" toegang={toegang} />
      <Melding melding={melding} />
      <h1>Café Jeudi</h1>
      {!c && <p className="melding fout">{CJ_STORING}</p>}
      {c && (
        <>
          <p className="groot">{c.aan ? `Gaat door op ${cjDatum(c.datum)}. De banner staat aan.` : `De banner staat uit. Gaat Café Jeudi door op ${cjDatum(c.volgende)}?`}</p>
          <div className="knop-rij">
            {!c.aan && knop("cj-ja", "Ja, gaat door", true)}
            {c.aan && knop("cj-nee", "Gaat niet door, banner uit", false)}
          </div>
          <details className="tekst">
            <summary>Banner aanpassen</summary>
            <form method="post" action="/redactie/actie" className="veld">
              <Terugvelden actie="cj-banner" terug={CJ_PAD} />
              <div><label htmlFor="cj-titel">Titel</label><input id="cj-titel" name="titel" type="text" maxLength={120} required defaultValue={c.titel} /></div>
              <div><label htmlFor="cj-uitleg">Tekst</label><textarea id="cj-uitleg" name="uitleg" rows={6} maxLength={2000} defaultValue={c.uitleg} /></div>
              <div className="twee-velden">
                <div><label htmlFor="cj-begin">Begin</label><input id="cj-begin" name="begin" type="time" required defaultValue={c.begin} /></div>
                <div><label htmlFor="cj-eind">Einde</label><input id="cj-eind" name="eind" type="time" required defaultValue={c.eind} /></div>
              </div>
              <div>
                <label htmlFor="cj-kleur">Kleur</label>
                <select id="cj-kleur" name="kleur" defaultValue={c.kleur}>
                  {!CJ_KLEUREN.some(([k]) => k === c.kleur) && <option value={c.kleur}>Huidige kleur</option>}
                  {CJ_KLEUREN.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </div>
              <div><label htmlFor="cj-knop">Tekst op de knop</label><input id="cj-knop" name="knopTekst" type="text" maxLength={40} required defaultValue={c.knopTekst} /></div>
              <div><label htmlFor="cj-url">Link van de knop</label><input id="cj-url" name="knopUrl" type="url" maxLength={500} defaultValue={c.knopUrl} /></div>
              <button type="submit" className="rd-knop hoofd">Bewaren</button>
            </form>
          </details>
        </>
      )}
      <Onderbalk nu="overig" toegang={toegang} />
    </>
  );
}

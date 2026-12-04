import { INGEHAALD_LET_OP, INGEHAALD_UITLEG, UITLEG_KNOP, UITLEG_VOET, type UitlegWeergave } from "@/lib/uitleg";

/** Blok "Uitleg" onder de tekst (anker #uitleg: de terugweg van France Politique, het blok licht even op). */
export function UitlegBlok({ u }: { u: UitlegWeergave }) {
  return (
    <aside className="uitleg" id="uitleg" aria-labelledby="uitleg-kop">
      <b>Uitleg</b>
      <p className="ukop" id="uitleg-kop">{u.kop}</p>
      {u.ingehaald && <p className="uingehaald">{INGEHAALD_UITLEG}</p>}
      {u.stand ? <p className="usub ustand">{u.stand}</p> : <p className="usub">{u.sub}</p>}
      <a className="knop" href={u.href}>{UITLEG_KNOP}</a>
      <p className="uvoet">{UITLEG_VOET}</p>
    </aside>
  );
}

/** Zelfde uitleg bovenaan de zijkolom (alleen op laptopbreedte zichtbaar; geen eigen anker). */
export function UitlegZij({ u }: { u: UitlegWeergave }) {
  return (
    <div className="paneel zijuitleg">
      <h4>Uitleg</h4>
      <p>{u.kop}.</p>
      {u.ingehaald && <p className="uingehaald">{INGEHAALD_UITLEG}</p>}
      {u.stand && <p className="ustand">{u.stand}</p>}
      <a className="link" href={u.href}>{UITLEG_KNOP}</a>
    </div>
  );
}

/** Smalle, rustige regel direct onder de lead (samenvatting) als de stand van het dossier na plaatsing veranderde. */
export function UitlegLetOp({ u }: { u: UitlegWeergave }) {
  if (!u.ingehaald) return null;
  return <p className="letop"><a href="#uitleg">{INGEHAALD_LET_OP}</a></p>;
}

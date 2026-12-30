import { geldtVoorRegels, leesVoorstel } from "@/lib/motor/overheidsvoorstel";
import type { OpgeslagenBericht } from "@/lib/motor/opslag";

/** Boven de knop bij een overheidsvoorstel: voor wie het geldt, de voorwaarde en de bron met link. Niets bij een ander bericht. */
export default function GeldtVoor({ b }: { b: OpgeslagenBericht }) {
  const g = leesVoorstel(b);
  if (!g) return null;
  return (
    <div className="geldt">
      <p className="geldt-kop">Geldt dit voor je lezers?</p>
      <dl>
        {geldtVoorRegels(g).map((r) => (
          <div key={r.wie}>
            <dt>{r.wie}</dt>
            <dd><b className={r.uitkomst === "ja" ? "ja" : "nee"}>{r.uitkomst}</b>{r.voorwaarde ? `, ${r.voorwaarde}` : ""}</dd>
          </div>
        ))}
      </dl>
      <a href={g.url} target="_blank" rel="noopener noreferrer">{g.bronregel}</a>
    </div>
  );
}

import type { Toegang } from "@/lib/redactie-toegang";

/** Bovenaan voor de beheerder: Nieuws en Café Jeudi op één adres (16-12-2026). Een vrijwilliger ziet alleen nieuws en dus geen tabs. */
export default function Hoofdtabs({ nu, toegang }: { nu: "nieuws" | "cafejeudi"; toegang: Toegang }) {
  if (toegang.rol !== "beheerder") return null;
  return (
    <nav className="tabs" aria-label="Onderdeel">
      <a href="/redactie" aria-current={nu === "nieuws" ? "page" : undefined}>Nieuws</a>
      <a href="/redactie/cafejeudi" aria-current={nu === "cafejeudi" ? "page" : undefined}>Café Jeudi</a>
    </nav>
  );
}

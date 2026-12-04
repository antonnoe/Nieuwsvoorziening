import type { Metadata } from "next";
import "../inbed.css";
import Hoogte from "../Hoogte";
import PeilBlok from "../PeilBlok";
import { peilRegels, zijbalkPeilAantal } from "@/lib/inbed-zijbalk";
import { laadAankondigingen } from "@/lib/peilvak";
import { peilVorm } from "@/lib/peil-keuzes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Belangrijk voor u?" },
  description: null,
  openGraph: null,
  robots: { index: false, follow: false, nocache: true },
};

/** Los blok "Belangrijk voor u?" voor een iframe (Infopoche, 04-12-2026). Zelfde blok als onder het nieuws in de zijbalk.
 *  ?aantal= 1 tot 8 (standaard 4). Zonder aankondigingen of bij een PEIL-storing een lege pagina met hoogte 0. */
export default async function InbedPeil({ searchParams }: { searchParams: Promise<{ vorm?: string; aantal?: string }> }) {
  const q = await searchParams;
  const vorm = peilVorm(q.vorm);
  const aantal = Math.max(1, zijbalkPeilAantal(q.aantal));
  const { lijst } = await laadAankondigingen(aantal).catch(() => ({ lijst: [], totaal: 0 }));
  return (
    <main className="ib gx-los" id="inhoud">
      <Hoogte />
      <PeilBlok regels={peilRegels(lijst, aantal, vorm)} vorm={vorm} />
    </main>
  );
}

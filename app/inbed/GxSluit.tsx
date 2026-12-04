"use client";
import { useEffect } from "react";

/** Een tweede tik op een open tegel (niet op een keuze) sluit hem (besluit 04-12-2026).
 *  De titel sluit al vanzelf via <details>; dit dekt de rest van de tegel. */
export default function GxSluit() {
  useEffect(() => {
    const klik = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || t.closest("a, summary")) return;
      const tegel = t.closest("details.gx-tegel") as HTMLDetailsElement | null;
      if (tegel?.open) tegel.open = false;
    };
    document.addEventListener("click", klik);
    return () => document.removeEventListener("click", klik);
  }, []);
  return null;
}

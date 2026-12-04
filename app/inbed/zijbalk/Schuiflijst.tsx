"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** Nieuwslijst in een eigen schuifvak: hoog genoeg voor 3 berichten plus de helft van het vierde, zodat zichtbaar is dat er meer is. Zonder script geldt de vaste max-height uit inbed.css. */
export default function Schuiflijst({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const zet = () => {
      const li = el.querySelectorAll("li");
      if (li.length < 4) { el.style.maxHeight = "none"; return; }
      const vierde = li[3] as HTMLElement;
      el.style.maxHeight = `${Math.round(vierde.offsetTop - el.offsetTop + vierde.offsetHeight / 2)}px`;
    };
    zet();
    el.addEventListener("load", zet, true);
    window.addEventListener("resize", zet);
    return () => { el.removeEventListener("load", zet, true); window.removeEventListener("resize", zet); };
  }, []);
  return <div ref={ref} className="zb-schuif">{children}</div>;
}

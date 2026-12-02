// "Sneak preview van de nieuwsbrief" (opdrachtgever 2-12-2026): alleen de beheerder krijgt een korte, ondertekende link naar /voorbeeld
// van de nieuwsbrief (ander project). De nieuwsbrief controleert dezelfde handtekening met dezelfde omgevingsvariabele VOORBEELD_SLEUTEL
// (zelf te zetten in Vercel, in beide projecten dezelfde waarde). Zonder sleutel: geen link, de knop geeft de gewone melding.
import { createHmac } from "node:crypto";

export const SNEAK_BASIS = "https://nlfr-nieuwsbrief.vercel.app/voorbeeld";
export const SNEAK_GELDIG_SECONDEN = 300;

export const sneakSleutel = (env: Record<string, string | undefined> = process.env) => env.VOORBEELD_SLEUTEL?.trim() || null;

/** Token `<verloop>.<hmac>`; hetzelfde schema als `tokenKlopt` in nlfr-nieuwsbrief (lib/voorbeeld-toegang.ts). */
export function maakSneakToken(geheim: string, nu = Date.now()): string {
  const exp = String(Math.floor(nu / 1000) + SNEAK_GELDIG_SECONDEN);
  return `${exp}.${createHmac("sha256", geheim).update(`nb-voorbeeld:t:${exp}`).digest("hex")}`;
}

/** De link voor de beheerder, of null zonder sleutel. */
export function sneakLink(env: Record<string, string | undefined> = process.env, nu = Date.now()): string | null {
  const g = sneakSleutel(env);
  return g ? `${SNEAK_BASIS}?t=${maakSneakToken(g, nu)}` : null;
}

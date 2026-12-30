// Draait de vaste proefset met echte modellen: ANTHROPIC_API_KEY=... npm run proefset [tekst|beeld]. Stopt met foutcode 1 als een geval niet gehaald is.
import { kosten, maakModelClient } from "../lib/motor/ai";
import { draaiProefset } from "../lib/proefset";

async function main() {
  const client = maakModelClient(120_000);
  if (!client) throw new Error("ANTHROPIC_API_KEY ontbreekt: de proefset is niet gedraaid.");
  const deel = process.argv[2] === "tekst" || process.argv[2] === "beeld" ? process.argv[2] : undefined;
  const uit = await draaiProefset(client, { deel });
  for (const u of uit) console.log(`${u.ok ? "goed " : "FOUT "} ${u.geval}${u.mis.length ? `\n       ${u.mis.join("\n       ")}` : ""}`);
  console.log(`\n${uit.filter((u) => u.ok).length} van ${uit.length} gehaald, ${kosten(client.verbruik ?? {}).dollar} dollar`);
  if (uit.some((u) => !u.ok)) process.exit(1);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

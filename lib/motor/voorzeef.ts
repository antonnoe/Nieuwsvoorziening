// Voorzeef (30-12-2026, kosten). Gemeten over 21 dagen: de helft van alle geschreven clusters leverde niets op ("publiceren": false, te_weinig_inhoud), maar kostte
// wel een bronnencontrole, het lezen van de artikelen en een synthese met het dure model. Het goedkope model kijkt daarom eerst naar kop en omschrijving.
// Alleen wat duidelijk geen bericht wordt valt af. Zo'n cluster blijft open (niet verwerkt): komt er meer nieuws bij, dan wordt het de volgende ronde opnieuw bekeken.
import { haalJson, type ModelClient } from "./ai";
import { modelGoedkoop } from "./config";
import { HUISEIGENAREN_LIJST_TEKST } from "./huiseigenaren";
import type { Cluster } from "./types";

/** Onder deze verwachte relevantie gaat een cluster niet verder. Gemeten, zie CLAUDE.md, blok Kosten. */
export const VOORZEEF_DREMPEL = 15;
const TEGELIJK = 8;

export const SYSTEEM_VOORZEEF = `Je beoordeelt vooraf of een groep nieuwsartikelen een kort nieuwsbericht waard kan zijn voor Nederlanders en Belgen die in Frankrijk wonen, er een (tweede) huis hebben of er reizen. Je krijgt van elk artikel de kop en de omschrijving.
In de lijst kunnen artikelen staan die er niet bij horen: beoordeel dan het onderwerp dat voor deze lezers het belangrijkst is.
"nieuws": false alleen als er geen concreet nieuwsfeit in staat waarover een bericht te schrijven is: tijdloze uitleg of tips, een quiz, horoscoop of loterij-uitslag, een opsomming, een opiniestuk, reclame, een televisiegids, een persoonlijk verhaal, of artikelen die niets met elkaar te maken hebben. Anders true.
"relevantie": geheel getal 0 tot 100: wat merkt de lezer ervan in dagelijks leven, portemonnee, reis of woonplaats, of is het opvallend nieuws over Frankrijk waar mensen over praten? Hoog bij regels, geld, belasting, wonen, verkeer, weer, gezondheid en onderwerpen als ${HUISEIGENAREN_LIJST_TEKST}. Middelmatig bij landelijke politiek, economie, cultuur en bijzondere gebeurtenissen. Laag bij lokale misdaad of ongelukken, sport, beroemdheden en nieuws zonder band met Frankrijk.
Twijfel je, kies dan true en het hogere getal.
Antwoord uitsluitend met JSON: {"nieuws":true,"relevantie":50}`;

export function leesVoorzeef(ruw: string): { nieuws: boolean; relevantie: number } | null {
  const j = haalJson<{ nieuws?: unknown; relevantie?: unknown }>(ruw);
  if (!j || typeof j.nieuws !== "boolean" || typeof j.relevantie !== "number" || !Number.isFinite(j.relevantie)) return null;
  return { nieuws: j.nieuws, relevantie: j.relevantie };
}

export async function voorzeefOordeel(c: Cluster, client: ModelClient) {
  const user = c.items.slice(0, 12).map((i, n) => `${n + 1}. ${i.titel.slice(0, 200)}\n   ${(i.samenvatting || "(geen omschrijving)").slice(0, 300)}`).join("\n");
  return leesVoorzeef(await client.tekst({ label: "voorzeef", model: modelGoedkoop(), system: SYSTEEM_VOORZEEF, user, maxTokens: 60 }));
}

/** Verdeelt de clusters in door en af. Een modelfout of onbruikbaar antwoord laat een cluster altijd door. */
export async function voorzeef(clusters: Cluster[], client: ModelClient): Promise<{ door: Cluster[]; af: Cluster[]; fout?: string }> {
  const uit: { door: Cluster[]; af: Cluster[]; fout?: string } = { door: [], af: [] };
  for (let s = 0; s < clusters.length; s += TEGELIJK) {
    const deel = clusters.slice(s, s + TEGELIJK);
    const oordelen = await Promise.all(deel.map((c) => voorzeefOordeel(c, client).then((o) => { if (!o) uit.fout = "Voorzeef: onbruikbaar antwoord."; return o; }, (e) => { uit.fout = (e instanceof Error ? e.message : String(e)).slice(0, 160); return null; })));
    deel.forEach((c, i) => { const o = oordelen[i]; (o && (!o.nieuws || o.relevantie < VOORZEEF_DREMPEL) ? uit.af : uit.door).push(c); });
  }
  return uit;
}

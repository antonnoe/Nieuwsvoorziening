// De handelingen van de redactie-app (28-11-2026), los van de pagina's zodat ze getest kunnen worden: weg en terugzetten, ander beeld
// uit de beeldbank, een beeld laten tekenen, radartips afhandelen en bronnen beheren. Elke handeling geeft een melding in gewoon Nederlands.
import { maakModelClient, type ModelClient } from "@/lib/motor/ai";
import { HARDE_UITSLUITING, illustratieKeuzeRedactie, illustratieMetId, illustratieResultaatMetModel, modelKandidaten, type Illustratie } from "@/lib/motor/illustraties";
import { MigratieOntbreekt, type Opslag, type OpgeslagenBericht } from "@/lib/motor/opslag";
import { RadarOntbreekt } from "@/lib/motor/radar";
import { MELDING_AL_AFGEHANDELD } from "@/lib/redactie-maak-bericht";
import type { BeeldCredit, BronSoort } from "@/lib/motor/types";
import { schakelBron, voegBronToe, verwijderBron, wijzigBron } from "@/lib/bronbeheer";
import { TIJDELIJK_MELDING, logReden } from "@/lib/redactie-melding";
import { maakBerichtUitTip, type MaakOpties } from "@/lib/redactie-maak-bericht";
import { genoegBronnen, leesOpdracht, peilBesluitUitvoeren, radarBesluitUitvoeren } from "@/lib/redactie";
import { CJ_PAD, bewaarCjBanner, zetCafeJeudi } from "@/lib/cafejeudi";
import { KANALEN } from "@/lib/motor/types";
import { feitenVoorPlaatsen } from "@/lib/redactie-feiten";
import { peilMelding } from "@/lib/redactie-peil";
import { PEIL_BESLUITEN, type PeilBesluit } from "@/lib/motor/types";
import { magTochPlaatsen } from "@/lib/redactie-vandaag";
import { isOverheidsvoorstel } from "@/lib/motor/overheidsvoorstel";
import type { Toegang } from "@/lib/redactie-toegang";
import { TEKEN_MELDING, controleerSvg, maakTekening, schoneNaam } from "@/lib/redactie-tekenen";
import { bewaarSvg, storageUitOmgeving, type StorageInstellingen } from "@/lib/tekeningen";

export const GEEN_MIGRATIE_REDACTIE = TIJDELIJK_MELDING;
export const ID_VORM = /^[0-9a-f-]{36}$/i;

export interface ActieUitkomst {
  ok: boolean;
  melding: string;
  /** Pad waar de bezoeker na de handeling heen gaat (altijd binnen /redactie). */
  terug: string;
  /** Extra waarden die met de melding meegaan in de url (bijvoorbeeld het adres dat niet lukte, om het in het veld te laten staan). */
  terugExtra?: Record<string, string>;
}

/** Voor de handelingen die een model of de database nodig hebben (alleen tests geven iets mee; anders de gewone instellingen). */
export interface ActieOpties {
  client?: ModelClient | null;
  peil?: MaakOpties["peil"];
  generator?: MaakOpties["generator"];
  nu?: number;
}

/** Mag deze persoon iets met het bericht met dit id? Alleen een overheidsvoorstel is afgeschermd; een id dat geen bericht is (tip, bron) valt erbuiten. */
export async function magBijBericht(opslag: Opslag, toegang: Pick<Toegang, "rol">, id: string): Promise<boolean> {
  if (toegang.rol === "beheerder" || !ID_VORM.test(id)) return true;
  const b = await opslag.redactieBericht(id);
  return !b || !isOverheidsvoorstel(b);
}

/** Alleen paden binnen /redactie, zonder rare tekens; anders de beginpagina. */
export function veiligTerug(pad: unknown): string {
  const p = typeof pad === "string" ? pad : "";
  return /^\/redactie(\/[A-Za-z0-9_-]+)*(\?[A-Za-z0-9=&_-]*)?$/.test(p) ? p : "/redactie";
}

/** Zet een melding aan een pad vast (voor de redirect), zonder vorige meldingen. */
export function metMelding(pad: string, melding: string, ok: boolean, extra: Record<string, string> = {}): string {
  const [basis, query = ""] = veiligTerug(pad).split("?");
  const q = new URLSearchParams(query);
  q.delete("m");
  q.delete("ok");
  q.set("m", melding.slice(0, 200));
  q.set("ok", ok ? "1" : "0");
  for (const [k, v] of Object.entries(extra)) if (/^[a-z]+$/.test(k) && v) q.set(k, v.slice(0, 300));
  return `${basis}?${q.toString()}`;
}

/** De zes best passende beelden uit de beeldbank voor dit bericht (modelKandidaten: score op kop en samenvatting, 13 nieuwste uitgesloten). */
export async function beeldbankKeuzes(opslag: Opslag, b: Pick<OpgeslagenBericht, "kop" | "samenvatting" | "categorie">): Promise<Illustratie[]> {
  const recent = await opslag.recenteBeeldUrls(100).catch(() => [] as string[]);
  return modelKandidaten({ kop: b.kop, samenvatting: b.samenvatting, categorie: b.categorie }, recent).slice(0, 6);
}

export async function kiesBeeldUitBeeldbank(opslag: Opslag, id: string, illustratieId: string): Promise<{ ok: boolean; melding: string }> {
  if (!ID_VORM.test(id)) return { ok: false, melding: "Dit bericht bestaat niet." };
  const i = illustratieMetId(illustratieId);
  if (!i) return { ok: false, melding: "Dit beeld staat niet in de beeldbank." };
  const b = await opslag.redactieBericht(id);
  if (!b) return { ok: false, melding: "Dit bericht bestaat niet." };
  const r = illustratieKeuzeRedactie(i);
  await opslag.zetBeeld(id, r.url, r.credit);
  return { ok: true, melding: `Beeld gewijzigd: ${i.naam}` };
}

/** Vraagt het synthesemodel een tekening bij dit bericht. Niets wordt opgeslagen. */
export async function tekenVoorBericht(opslag: Opslag, client: ModelClient | null, id: string): Promise<{ ok: true; svg: string; naam: string } | { ok: false; melding: string }> {
  if (!ID_VORM.test(id)) return { ok: false, melding: "Dit bericht bestaat niet." };
  const b = await opslag.redactieBericht(id);
  if (!b) return { ok: false, melding: "Dit bericht bestaat niet." };
  const u = await maakTekening(client, { kop: b.kop, samenvatting: b.samenvatting });
  return u.ok ? { ok: true, svg: u.svg, naam: u.naam } : { ok: false, melding: u.melding };
}

/** "Gebruiken": de SVG wordt opnieuw gecontroleerd, in Storage gezet, aan het bericht gehangen en op de lijst gezet. */
export async function gebruikTekening(opslag: Opslag, id: string, svgRuw: unknown, naamRuw: unknown, storage: StorageInstellingen | null = storageUitOmgeving()): Promise<{ ok: true; url: string; lijstBewaard: boolean } | { ok: false; melding: string }> {
  if (!ID_VORM.test(id)) return { ok: false, melding: "Dit bericht bestaat niet." };
  const c = controleerSvg(typeof svgRuw === "string" ? svgRuw : "");
  if (!c.ok) return { ok: false, melding: TEKEN_MELDING };
  const b = await opslag.redactieBericht(id);
  if (!b) return { ok: false, melding: "Dit bericht bestaat niet." };
  if (!storage) {
    logReden("tekening bewaren", "storage niet geconfigureerd");
    return { ok: false, melding: TIJDELIJK_MELDING };
  }
  const naam = schoneNaam(naamRuw);
  let url: string;
  try {
    url = await bewaarSvg(c.svg, storage);
  } catch (e) {
    logReden("tekening bewaren", e);
    return { ok: false, melding: "De tekening kon niet worden bewaard. Probeer het opnieuw." };
  }
  const credit: BeeldCredit = { bron: "Illustratie", maker: "Communities Abroad", naam, keuze: "getekend", png: null };
  await opslag.zetBeeld(id, url, credit);
  let lijstBewaard = true;
  try {
    await opslag.tekeningNoteer({ berichtId: id, url, naam, gemaaktOp: new Date().toISOString() });
  } catch {
    lijstBewaard = false; // het beeld staat er al; alleen de lijst voor de beeldbank mist (tabel nv_tekeningen)
  }
  return { ok: true, url, lijstBewaard };
}

/**
 * Plaatst een concept: heeft het geen beeld, dan eerst automatisch een illustratie (zelfde keuze als stap 6b: modelkeuze met terugval op
 * trefwoorden, de 13 nieuwste zichtbare berichten hard uitgesloten); mislukt dat, dan wordt het bericht toch geplaatst. Daarna status
 * gepubliceerd met `gepubliceerd_op` op nu, zodat het bovenaan de lijst Vandaag staat.
 */
export async function plaatsBericht(opslag: Opslag, b: OpgeslagenBericht, opties: ActieOpties = {}): Promise<{ melding: string }> {
  let beeldNaam: string | null = null;
  const hadBeeld = !!b.beeldUrl;
  if (!hadBeeld) {
    try {
      const client = opties.client !== undefined ? opties.client : maakModelClient(45_000);
      const recent = await opslag.recenteBeeldUrls(100).catch(() => [] as string[]);
      const nieuwste = await opslag.berichten({ limiet: HARDE_UITSLUITING }).catch(() => [] as OpgeslagenBericht[]);
      const uitsluit = nieuwste.filter((x) => x.id !== b.id && x.beeldUrl).map((x) => x.beeldUrl as string);
      const r = await illustratieResultaatMetModel({ kop: b.kop, samenvatting: b.samenvatting, categorie: b.categorie }, client, recent, undefined, uitsluit);
      if (r) {
        await opslag.zetBeeld(b.id, r.url, r.credit);
        beeldNaam = r.credit.naam || "illustratie";
      }
    } catch (e) {
      logReden("beeld bij plaatsen", e); // het beeld kan later nog
    }
  }
  await opslag.zetStatus(b.id, "gepubliceerd", new Date(opties.nu ?? Date.now()).toISOString());
  if (hadBeeld) return { melding: "Geplaatst." };
  return { melding: beeldNaam ? `Geplaatst, met beeld ${beeldNaam}. Ander beeld nodig? Tik op het bericht.` : "Geplaatst. Er is nog geen beeld, tik op het bericht om er een te kiezen." };
}

/** Eén handeling uit een formulier. `f` bevat de velden als tekst. */
export async function voerActieUit(opslag: Opslag, toegang: Toegang, f: Record<string, string>, fetchFn: typeof fetch = fetch, opties: ActieOpties = {}): Promise<ActieUitkomst> {
  const terug = veiligTerug(f.terug);
  const klaar = (ok: boolean, melding: string, naar = terug, terugExtra?: Record<string, string>): ActieUitkomst => ({ ok, melding, terug: naar, ...(terugExtra ? { terugExtra } : {}) });
  const id = String(f.id || "").trim();
  try {
    // Een overheidsvoorstel is alleen van de beheerder: voor een redacteur bestaat het niet, bij geen enkele handeling.
    if (!(await magBijBericht(opslag, toegang, id))) return klaar(false, "Dit bericht bestaat niet.", "/redactie");
    switch (f.actie) {
      case "weg":
      case "terug": {
        if (!ID_VORM.test(id) || !(await opslag.redactieBericht(id))) return klaar(false, "Dit bericht bestaat niet.");
        await opslag.zetRedactie(id, f.actie === "weg" ? "weg" : null);
        // Na weghalen of terugzetten terug naar de lijst Vandaag, met de melding bovenaan.
        return klaar(true, f.actie === "weg" ? "Weggehaald: het bericht staat nergens meer." : "Teruggezet: het bericht staat er weer.", "/redactie");
      }
      case "kort-weg":
      case "kort-terug": {
        // Overheidsberichtje (nv_overheid_kort) weghalen of terugzetten; blijft op dezelfde pagina.
        if (!ID_VORM.test(id)) return klaar(false, "Dit berichtje bestaat niet.");
        const gelukt = await opslag.zetOverheidKortRedactie(id, f.actie === "kort-weg" ? "weg" : null);
        if (!gelukt) return klaar(false, "Dit berichtje bestaat niet meer.", "/redactie");
        return klaar(true, f.actie === "kort-weg" ? "Weggehaald: het berichtje staat nergens meer." : "Teruggezet: het berichtje staat er weer.", "/redactie");
      }
      case "plaats": {
        // "Toch plaatsen": alleen een concept dat de kwaliteitspoort niet tegenhield en niet weg is. Een geblokkeerd bericht wordt hier nooit geplaatst.
        const b = ID_VORM.test(id) ? await opslag.redactieBericht(id) : null;
        if (!b) return klaar(false, "Dit bericht bestaat niet.");
        if (b.status === "gepubliceerd") return klaar(false, "Dit bericht staat al live.", "/redactie");
        if (b.redactie === "weg") return klaar(false, "Dit bericht is weggehaald. Zet het eerst terug.");
        if (b.status === "concept" && !genoegBronnen(b)) return klaar(false, "Dit bericht heeft minder dan drie bronnen en kan niet worden geplaatst.");
        if (!magTochPlaatsen(b)) return klaar(false, "De kwaliteitscontrole heeft dit bericht tegengehouden. Het kan hier niet worden geplaatst.");
        const nee = await feitenVoorPlaatsen(opslag, b, opties.client !== undefined ? opties.client : maakModelClient(120_000), fetchFn);
        if (nee) return klaar(false, nee, "/redactie");
        const p = await plaatsBericht(opslag, (await opslag.redactieBericht(id)) ?? b, opties);
        return klaar(true, p.melding, "/redactie");
      }
      case "beeld": {
        const u = await kiesBeeldUitBeeldbank(opslag, id, String(f.illustratie || ""));
        return klaar(u.ok, u.melding, u.ok ? "/redactie" : terug);
      }
      case "radar": {
        // Alleen "Negeer": een tip wordt een bericht via "Maak bericht" (maak-bericht), nooit met alleen een vinkje.
        if (!ID_VORM.test(id) || f.keuze !== "afgewezen") return klaar(false, "Dit kan niet.");
        const u = await radarBesluitUitvoeren(opslag, id, "afgewezen");
        if (!u.ok) return klaar(false, u.status === 409 ? MELDING_AL_AFGEHANDELD : "Deze tip bestaat niet meer.");
        return klaar(true, "Tip weggelegd.");
      }
      case "peil": {
        // Alleen de beheerder; alleen de status van het signaal verandert, PEIL zelf nooit.
        if (toegang.rol !== "beheerder") return klaar(false, "Alleen de beheerder kan dit.", "/redactie");
        const keuze = f.keuze as PeilBesluit;
        if (!ID_VORM.test(id) || !(PEIL_BESLUITEN as readonly string[]).includes(keuze)) return klaar(false, "Dit kan niet.", "/redactie/peil");
        const u = await peilBesluitUitvoeren(opslag, id, keuze);
        if (!u.ok) return klaar(false, u.status === 409 ? "Deze vraag is al beantwoord." : "Deze vraag bestaat niet meer.", "/redactie/peil");
        return klaar(true, peilMelding(keuze), "/redactie/peil");
      }
      case "bewerk": {
        // Kop, samenvatting en rubriek verbeteren; daarna laat de motor dit bericht met rust (handmatig_op).
        if (!ID_VORM.test(id) || !(await opslag.redactieBericht(id))) return klaar(false, "Dit bericht bestaat niet.");
        const l = leesOpdracht({ id, actie: "bewerk", kop: f.kop, samenvatting: f.samenvatting, categorie: f.categorie });
        if ("fout" in l) return klaar(false, `Niet bewaard. ${l.fout.charAt(0).toUpperCase()}${l.fout.slice(1)}`);
        await opslag.bewerkBericht(id, l.opdracht.bewerk!);
        return klaar(true, "Bewaard. De motor past dit bericht niet meer zelf aan.");
      }
      case "kanalen": {
        // De vinkjes "Waar staat dit bericht?": een niet aangevinkt vakje komt niet mee in het formulier en betekent dus uit.
        const b = ID_VORM.test(id) ? await opslag.redactieBericht(id) : null;
        if (!b) return klaar(false, "Dit bericht bestaat niet.");
        for (const k of KANALEN) {
          const aan = f[`kanaal-${k}`] === "1";
          if ((b.kanalen?.[k] !== false) !== aan) await opslag.zetKanaal(id, k, aan);
        }
        return klaar(true, "Bewaard.");
      }
      case "cj-ja":
      case "cj-nee":
      case "cj-banner": {
        if (toegang.rol !== "beheerder") return klaar(false, "Alleen de beheerder kan dit.", "/redactie");
        const u = f.actie === "cj-banner" ? await bewaarCjBanner(f, fetchFn) : await zetCafeJeudi(f.actie === "cj-ja", fetchFn);
        return klaar(u.ok, u.melding, CJ_PAD);
      }
      case "maak-bericht": {
        if (!ID_VORM.test(id)) return klaar(false, "Deze tip bestaat niet meer.");
        const client = opties.client !== undefined ? opties.client : maakModelClient(90_000);
        const u = await maakBerichtUitTip({ opslag, client, fetchFn, peil: opties.peil, generator: opties.generator, nu: opties.nu }, id, f.link);
        if (!u.ok) return klaar(false, u.melding, terug, { tip: id, ...(f.link ? { link: f.link } : {}) });
        return klaar(true, u.melding, `/redactie/bericht/${u.berichtId}`);
      }
      case "bron-toevoegen": {
        const soort: BronSoort = f.soort === "radar" ? "radar" : "nieuws";
        const u = await voegBronToe(opslag, String(f.adres || ""), soort, toegang.naam, fetchFn);
        return klaar(u.ok, u.melding, terug, !u.ok && f.adres ? { adres: f.adres } : undefined);
      }
      case "bron-wijzig": {
        const u = await wijzigBron(opslag, id, { naam: f.naam, soort: f.soort });
        return klaar(u.ok, u.melding);
      }
      case "bron-aan":
      case "bron-uit": {
        const u = await schakelBron(opslag, id, f.actie === "bron-aan", fetchFn, opties.nu);
        return klaar(u.ok, u.melding);
      }
      case "bron-weg": {
        const u = await verwijderBron(opslag, id);
        return klaar(u.ok, u.melding);
      }
      case "mens-intrek": {
        if (toegang.rol !== "beheerder") return klaar(false, "Alleen de beheerder kan dit.", "/redactie");
        if (!ID_VORM.test(id)) return klaar(false, "Deze persoon bestaat niet.");
        await opslag.redacteurIntrekken(id);
        return klaar(true, "Ingetrokken: de link werkt niet meer.", "/redactie/mensen");
      }
      default:
        return klaar(false, "Onbekende handeling.");
    }
  } catch (e) {
    // De echte reden gaat naar het serverlog; de redacteur ziet alleen een zin in gewone taal.
    logReden(`actie ${f.actie}`, e);
    if (e instanceof MigratieOntbreekt || e instanceof RadarOntbreekt || (e instanceof Error && e.name === "TabelOntbreekt")) return klaar(false, TIJDELIJK_MELDING);
    return klaar(false, "Dat is niet gelukt. Probeer het later opnieuw.");
  }
}

/** De modelclient voor de tekenopdracht: ruim 100 seconden, want een tekening is een lang antwoord. */
export const tekenClient = () => maakModelClient(110_000);

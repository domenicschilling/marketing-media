// Öffentliche Zahlungs-Endpunkte für Endkunden der Studios
//   GET  /api/pay?z=<zahlungId>[&abgleich=1]   Infos zum Zahlungslink (abgleich: Status bei Stripe nachsehen, für /bezahlt.html)
//   GET  /api/pay?s=<studioSlug>               Infos zur Zahlseite des Studios (tattoofin.de/zahlen/<slug>)
//   POST /api/pay { z, inhaltOk, bedingungen }                                       Zahlung für einen Zahlungslink starten
//   POST /api/pay { s, betrag, kunde, email, beschreibung, sitzungen, anzahlung, inhaltOk, bedingungen }  Zahlung über die Zahlseite
//   App 1.2 (Trinkgeld): Links mit trinkgeld: true zeigen Stufen 0 / 5 / 10 % / eigener Betrag. POST { z, …, trinkgeldCent } schlägt es auf den
//   Zahlbetrag auf (Provision nur auf den Betrag ohne Trinkgeld). GET liefert zahlung.trinkgeld { stufen: [{ prozent, cent }], maxCent, cent }.
// Antwort: { clientSecret, publishableKey, stripeAccount, simulation } → eingebettetes Bezahlfeld auf tattoofin.de
//      oder { url } → Weiterleitung zum Stripe-Checkout (Standard live, solange TF_BEZAHLFELD nicht „an“ ist – siehe domain.mjs)
// Absicherung fürs Studio (Rechtsprüfung durch Anwalt empfohlen): Der Kunde bestätigt vor dem Bezahlen per Häkchen den Inhalt
// (Studio, Motiv/Projekt, Sitzungen, Betrag) und bei Anzahlungen die Anzahlungsbedingungen. Gespeichert mit Zeitstempel.
import { CFG, BAUSTEINE_SIMULIERT, testKasse, endkundeZuText } from "./_lib/config.mjs";
import { json, fail, body, clean, id, now, handler, isEmail, parseBetrag, euro, clientIp, datum } from "./_lib/util.mjs";
import { getStudio, studioBy, zahlungBy, saveZahlung } from "./_lib/store.mjs";
import { anzahlungAus, checkoutFuer, bezahlfeldFuer, darfKassieren, anzahlungsbedingungen, istAnzahlung, bezahlfeld, zahlungBezahlt, plattformKassiert, klarnaVersuch, zahlartenFuer, klarnaFuer, notify, zahlungAbgleichen, oeffentlicheAdresse, gesamtCent } from "./_lib/domain.mjs";
import { mails } from "./_lib/emails.mjs";
import { log } from "./_lib/store.mjs";
import { stripe } from "./_lib/stripe.mjs";
import { brandingOeffentlich } from "./_lib/branding.mjs";
import { gutscheinWort, GUTSCHEIN_HINWEIS } from "./_lib/klarna-texte.mjs";

const studioInfo = (s) => ({ klarna: klarnaFuer(s), zahlartenHinweis: Boolean(s.zahlartenHinweis), firma: s.firma, ...oeffentlicheAdresse(s), slug: s.slug, aktiv: Boolean(darfKassieren(s)), anzahlungAus: anzahlungAus(s), anzahlungsbedingungen: anzahlungsbedingungen(s), branding: brandingOeffentlich(s) });
// Doppelzahlung sperren: Hat die Kundin nach einem Klarna-Nein die Anzahlung (Ausweg) schon bezahlt, darf der ursprüngliche Link nicht mehr
// zahlbar sein (sonst zahlt sie versehentlich den Gesamtbetrag zusätzlich). Umgekehrt: Ist das Original bezahlt, ist die Anzahlung gesperrt.
export const schonBezahltDurchAusweich = (z) => Boolean(z.ausweich?.bezahltAm);
const DOPPELT = "Für diesen Link wurde schon eine Anzahlung bezahlt. Den Rest zahlst du direkt im Studio. Hier ist nichts mehr zu bezahlen.";
const NICHT_BESTAETIGT = "Bitte bestätige die Anzahlungsbedingungen des Studios.";
const INHALT_FEHLT = "Bitte bestätige kurz, dass Studio, Projekt und Betrag stimmen.";
// Demo-Studio (App-Prüfung bei Apple, _lib/app-demo.mjs): Zahlungslinks lassen sich anlegen, bezahlt wird nie etwas
const DEMO = "Testmodus: Bei diesem Studio wird nichts bezahlt.";

// Text, den der Kunde mit dem Häkchen bestätigt (wird so gespeichert)
export function inhaltText(s, z) {
  if (z.art === "gutschein" && z.gutschein?.aktion) return `Ich kaufe den Aktions-Gutschein Nr. ${z.gutschein.aktion.nr} von ${s.firma} im Wert von ${euro(z.gutschein.wertCent)} für ${euro(z.betragCent)}` +
    `${z.kunde ? ` (Name: ${z.kunde})` : ""}${z.gutschein.empfaenger ? ` für ${z.gutschein.empfaenger}` : ""}. Den vollen Wert löse ich bis ${datum(z.gutschein.bonusBis)} ein, danach wird der bezahlte Betrag von ${euro(z.betragCent)} angerechnet. ` +
    "Die Gutscheinbedingungen und die Widerrufsbelehrung habe ich gelesen. Den Gutschein mit Code bekomme ich nach der Zahlung per E-Mail.";
  if (z.art === "gutschein" && z.gutschein?.shop) return `Ich kaufe einen Wertgutschein über ${euro(z.betragCent)} von ${s.firma}${z.kunde ? ` (Name: ${z.kunde})` : ""}` +
    `${z.gutschein.empfaenger ? ` für ${z.gutschein.empfaenger}` : ""}, einlösbar für alle Leistungen bei ${s.firma}. Die Gutscheinbedingungen und die Widerrufsbelehrung habe ich gelesen. Den Gutschein mit Code bekomme ich nach der Zahlung per E-Mail.`;
  if (z.art === "gutschein") return `Ich kaufe einen Wertgutschein über ${euro(z.betragCent)} von ${s.firma}${z.kunde ? ` (Name: ${z.kunde})` : ""}` +
    `${z.gutschein?.empfaenger ? ` für ${z.gutschein.empfaenger}` : ""}, einlösbar für alle Leistungen bei ${s.firma}. Den Gutschein mit Code bekomme ich nach der Zahlung per E-Mail.`;
  return `Ich zahle ${euro(z.betragCent)} an ${s.firma}${z.kunde ? ` (Name: ${z.kunde})` : ""} für: ${z.beschreibung || "Tattoo-Projekt"}` +
    `${z.sitzungen ? `, ${z.sitzungen}` : ""}${istAnzahlung(z) ? " – als Anzahlung, die mit dem Preis verrechnet wird" : ""}. ` +
    "Betrag und Projekt sind so mit dem Studio abgesprochen.";
}

export function bestaetigen(req, context, s, z) {
  z.kundeBestaetigt = {
    am: now(), version: CFG.bestaetigungVersion, inhalt: inhaltText(s, z),
    ip: clientIp(req, context), ua: (req.headers.get("user-agent") || "").slice(0, 200),
  };
  if (istAnzahlung(z)) z.bedingungen = { akzeptiertAm: now(), text: anzahlungsbedingungen(s) };
}

// Trinkgeld (App 1.2): nur bei Links mit trinkgeld: true (beim Anlegen gewählt), nie bei Gutscheinen. 5 und 10 % vom Betrag, auf Cent gerundet.
// Eigener Betrag höchstens so hoch wie der Betrag selbst (Schutz vor Vertippen) und nie über dem Höchstbetrag.
export const trinkgeldMoeglich = (z) => z.trinkgeld === true && z.art !== "gutschein" && !z.gutschein?.shop && !z.ausweichVon;
export const trinkgeldInfo = (z) => (trinkgeldMoeglich(z) ? {
  stufen: [0, 5, 10].map((prozent) => ({ prozent, cent: Math.round(z.betragCent * prozent / 100) })),
  maxCent: Math.max(0, Math.min(z.betragCent, CFG.maxBetragCent - z.betragCent)), cent: z.trinkgeldCent || 0,
} : null);

// Ausweg nach Klarna-Ablehnung: Anzahlung per Karte (nur wenn das Studio das erlaubt), Rest direkt im Studio.
// Betrag: eingestellter Prozentsatz vom Gesamtbetrag, auf volle Euro gerundet, mindestens der Mindestbetrag.
export function ausweichAngebot(s, z) {
  const a = s.ausweichAnzahlung || {};
  if (!a.an || anzahlungAus(s) || z.art === "gutschein" || istAnzahlung(z) || z.ausweichVon || z.ausweich?.bezahltAm) return null;
  const prozent = Math.min(50, Math.max(10, Number(a.prozent) || 30));
  const betragCent = Math.max(CFG.minBetragCent, Math.round(z.betragCent * prozent / 100 / 100) * 100);
  if (betragCent >= z.betragCent) return null;
  return { prozent, betragCent, restCent: z.betragCent - betragCent };
}

async function starte(s, z, { nurKarte = false } = {}) {
  if (nurKarte) return json({ url: await checkoutFuer(s, z, { nurKarte: true }) });
  if (bezahlfeld()) {
    const r = await bezahlfeldFuer(s, z);
    return json({ ...r, publishableKey: CFG.stripePublishableKey || null, simulation: BAUSTEINE_SIMULIERT, zahlung: z.id, betragCent: gesamtCent(z), trinkgeldCent: z.trinkgeldCent || 0 });
  }
  return json({ url: await checkoutFuer(s, z) });
}

export default handler(async (req, context) => {
  const u = new URL(req.url);
  if (req.method === "GET") {
    if (u.searchParams.get("z")) {
      const z = await zahlungBy("zahlung", u.searchParams.get("z"));
      if (!z) return fail("Zahlungslink nicht gefunden", 404);
      const s = await getStudio(z.studioId);
      // Nach der Rückkehr vom Bezahlen: Status direkt bei Stripe nachsehen (falls der Webhook noch nicht da ist)
      if (u.searchParams.get("abgleich")) await zahlungAbgleichen(s, z);
      // Rückkehr aus dem Checkout („Zurück“): nachsehen, ob Klarna abgelehnt hat → Auswege anbieten, Studio einmal informieren
      let klarna = null;
      if (u.searchParams.get("abbruch") && ["offen", "abgebrochen"].includes(z.status)) {
        klarna = await klarnaVersuch(s, z);
        if (z.letzterFehler) await saveZahlung(z);
        // Nur eine echte Ablehnung ist „Klarna hat nicht zugestimmt“; Abbruch durch den Kunden oder Ablauf nicht (Code/Typ stehen in letzterFehler)
        if (klarna && klarna.typ !== "ablehnung") klarna = null;
        if (klarna && z.klarnaAbgelehnt?.pi !== klarna.pi) {
          z.klarnaAbgelehnt = { ...klarna, am: now() };
          await saveZahlung(z);
          await log("klarna-abgelehnt", { studioId: s.id, zahlungId: z.id, code: klarna.code, betragCent: z.betragCent });
          await notify(s, mails.klarnaAbgelehnt(s, z));
        }
      }
      return json({
        studio: studioInfo(s),
        zahlung: { id: z.id, betragCent: z.betragCent, beschreibung: z.beschreibung, sitzungen: z.sitzungen || "", kunde: (z.kunde || "").split(" ")[0], status: z.status, art: z.art, zahlart: z.zahlart || "", restCent: z.restCent || 0,
          empfaenger: z.gutschein?.empfaenger || "", wertCent: z.gutschein?.wertCent || null, zahlarten: zahlartenFuer(z, { studio: s }), ausweichAnzahlungId: z.ausweich?.anzahlungId || null,
          anzahlungBezahlt: schonBezahltDurchAusweich(z) ? { betragCent: z.ausweich.betragCent, restCent: Math.max(0, z.betragCent - (z.ausweich.betragCent || 0)) } : null,
          gutscheinHinweis: z.art !== "gutschein" && gutscheinWort(z.beschreibung, z.sitzungen) ? GUTSCHEIN_HINWEIS : "",
          trinkgeld: trinkgeldInfo(z), trinkgeldCent: z.trinkgeldCent || 0 },
        klarnaAbgelehnt: Boolean(klarna || z.klarnaAbgelehnt),
        ausweich: ausweichAngebot(s, z),
      });
    }
    const s = await studioBy("slug", clean(u.searchParams.get("s"), 60));
    if (!s) return fail("Studio nicht gefunden", 404);
    return json({ studio: studioInfo(s), minBetragCent: CFG.minBetragCent, maxBetragCent: CFG.maxBetragCent });
  }
  if (req.method !== "POST") return fail("Methode nicht erlaubt", 405);
  const b = await body(req);

  if (b.z) {
    const z = await zahlungBy("zahlung", clean(b.z, 40));
    if (!z) return fail("Zahlungslink nicht gefunden", 404);
    if (z.status === "bezahlt") return fail("Dieser Betrag ist bereits bezahlt. Danke!", 409);
    // Gutschein-Shop: eine Bestellung wird nur über den Shop bezahlt (Ticket für 1 pro Person, Aktionsende). Über den alten
    // Zahlungslink ginge sonst ein abgebrochener Aktions-Gutschein ohne Ticket oder nach Aktionsende nachzukaufen.
    if (z.gutschein?.shop) return fail("Diese Bestellung ist nicht mehr offen. Bitte kauf den Gutschein neu im Gutschein-Shop des Studios.", 410);
    if (!["offen", "abgebrochen"].includes(z.status)) return fail("Dieser Zahlungslink ist nicht mehr gültig. Bitte frag im Studio nach einem neuen Link.", 410);
    if (schonBezahltDurchAusweich(z)) return fail(DOPPELT, 409);
    if (z.ausweichVon) { const orig = await zahlungBy("zahlung", z.ausweichVon); if (orig?.status === "bezahlt") return fail("Der ursprüngliche Betrag wurde schon bezahlt. Hier ist nichts mehr zu bezahlen.", 409); }
    const s = await getStudio(z.studioId);
    if (testKasse(s)) return fail(DEMO, 409);
    // Studio nimmt gerade keine Zahlungen an (z. B. Abo-Sperre): VOR dem Anlegen einer Ausweg-Anzahlung prüfen, sonst bliebe eine verwaiste Zahlung
    if (!darfKassieren(s)) return json({ error: endkundeZuText(s.firma), code: "studio_pausiert" }, 409);
    // Ausweg „Anzahlung jetzt per Karte, Rest direkt im Studio“: eigene Zahlung (art anzahlung), mit dem Original verknüpft
    if (b.ausweich === "anzahlung") {
      const an = ausweichAngebot(s, z);
      if (!an) return fail("Diese Möglichkeit bietet das Studio nicht an.", 409);
      if (!b.bedingungen) return fail(NICHT_BESTAETIGT);
      if (!b.inhaltOk) return fail(INHALT_FEHLT);
      const za = {
        id: id("zl_"), studioId: s.id, createdAt: now(), art: "anzahlung", status: "offen", betragCent: an.betragCent,
        kunde: z.kunde, email: z.email, beschreibung: `Anzahlung: ${z.beschreibung || "Tattoo-Projekt"}`.slice(0, 120), sitzungen: z.sitzungen,
        ausweichVon: z.id, restCent: an.restCent, nurKarte: true, hinweis: `Rest ${euro(an.restCent)} direkt im Studio`,
      };
      bestaetigen(req, context, s, za);
      za.kundeBestaetigt.inhalt += ` Den Rest von ${euro(an.restCent)} zahle ich direkt im Studio.`;
      await saveZahlung(za);
      z.ausweich = { ...(z.ausweich || {}), anzahlungId: za.id, am: now() };
      await saveZahlung(z);
      await log("klarna-ausweich-anzahlung", { studioId: s.id, zahlungId: z.id, anzahlungId: za.id, betragCent: za.betragCent });
      return starte(s, za, { nurKarte: true });
    }
    // „Mit Karte zahlen“ nach der Rückkehr: Inhalt (und ggf. Bedingungen) wurden beim ersten Versuch schon bestätigt
    if (b.ausweich === "karte" && z.kundeBestaetigt) return starte(s, z, { nurKarte: true });
    if (istAnzahlung(z) && !b.bedingungen) return fail(NICHT_BESTAETIGT);
    if (!b.inhaltOk) return fail(INHALT_FEHLT);
    // Trinkgeld (freiwillig): nur bei Links mit Trinkgeld; ohne Angabe 0
    const tg = trinkgeldInfo(z);
    if (tg) {
      const t = b.trinkgeldCent === undefined || b.trinkgeldCent === null || b.trinkgeldCent === "" ? 0 : Number(b.trinkgeldCent);
      if (!Number.isInteger(t) || t < 0 || t > tg.maxCent) return fail(`Bitte ein Trinkgeld bis ${euro(tg.maxCent)} eingeben.`);
      z.trinkgeldCent = t;
    } else delete z.trinkgeldCent;
    bestaetigen(req, context, s, z);
    if (z.trinkgeldCent > 0) z.kundeBestaetigt.inhalt += ` Dazu gebe ich freiwillig ${euro(z.trinkgeldCent)} Trinkgeld (zusammen ${euro(gesamtCent(z))}).`;
    await saveZahlung(z);
    // Ausweg „mit Karte zahlen“: gleicher Betrag, nur Karte (Klarna wird nicht noch einmal vorausgewählt)
    return starte(s, z, { nurKarte: b.ausweich === "karte" });
  }

  const s = await studioBy("slug", clean(b.s, 60));
  if (!s) return fail("Studio nicht gefunden", 404);
  if (testKasse(s)) return fail(DEMO, 409);
  if (!darfKassieren(s)) return json({ error: endkundeZuText(s.firma), code: "studio_pausiert" }, 409);
  const betragCent = parseBetrag(b.betrag);
  if (!(betragCent >= CFG.minBetragCent && betragCent <= CFG.maxBetragCent)) return fail(`Bitte einen Betrag zwischen ${CFG.minBetragCent / 100} € und ${CFG.maxBetragCent / 100} € eingeben.`);
  const kunde = clean(b.kunde, 80), email = clean(b.email, 160).toLowerCase();
  if (!kunde) return fail("Bitte gib deinen Namen an.");
  if (email && !isEmail(email)) return fail("Bitte gib eine gültige E-Mail-Adresse an.");
  if (b.anzahlung && anzahlungAus(s)) return fail("Dieses Studio nimmt keine Anzahlungen über Tattoofin an. Du kannst den ganzen Betrag bezahlen.", 409);
  const anzahlung = Boolean(b.anzahlung);
  if (anzahlung && !b.bedingungen) return fail(NICHT_BESTAETIGT);
  if (!b.inhaltOk) return fail(INHALT_FEHLT);
  const gw = gutscheinWort(b.beschreibung, b.sitzungen);
  const z = { id: id("zl_"), studioId: s.id, createdAt: now(), art: "zahlseite", ...(gw ? { nurKarte: true } : {}), anzahlung, status: "offen", betragCent, kunde, email, beschreibung: clean(b.beschreibung, 120) || (anzahlung ? "Anzahlung" : "Tattoo-Projekt"), sitzungen: clean(b.sitzungen, 60) };
  bestaetigen(req, context, s, z);
  await saveZahlung(z);
  const r = await starte(s, z);
  return gw ? json({ ...(await r.json()), hinweis: GUTSCHEIN_HINWEIS }) : r;
});

export const config = { path: "/api/pay" };

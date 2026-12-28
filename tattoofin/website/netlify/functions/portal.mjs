// Studio-Portal (eingeloggt per Session-Cookie)
//   GET    /api/portal                     Studio, Zahlungen, Abrechnungen, Kennzahlen
//   POST   /api/portal/zahlung             Zahlungslink erstellen { betrag, kunde, email, beschreibung, art }
//   DELETE /api/portal/zahlung/:id         offenen Zahlungslink stornieren
//   GET/POST /api/portal/fragebogen        Onboarding-Fragebogen
//   POST   /api/portal/kuendigung          { grund, garantie }
//   DELETE /api/portal/kuendigung          Kündigung zurücknehmen
//   POST   /api/portal/rechnungen          Stripe-Kundenportal (Tattoofin-Rechnungen)
//   PATCH  /api/portal/kontakt             Benachrichtigungs-E-Mail bzw. Anzahlungsbedingungen ändern
//   POST   /api/portal/adresse             { strasse, plz, ort } Adresse deiner Zahlseite bestätigen bzw. eintragen (Karte im Studio-Bereich,
//                                          seit der einfachen Anmeldung 16.11.2026; vorbefüllt aus dem Stripe-Konto). PLZ 5 Ziffern nur bei DE.
//   POST   /api/portal/erstattung/:id      Kundenzahlung ganz oder teilweise erstatten { betrag | betragCent, grund?, grundText? }
//                                          Web: nur Provision (sonst eigenes Stripe-Dashboard). App 1.2 (nur Inhaber, 403 nur_inhaber): alle
//                                          Zahlungen mit Stripe-Zahlung, grund Pflicht (abgesagt | falscher_betrag | doppelt | anderer), höchstens
//                                          noch nicht Erstattetes inkl. Trinkgeld → { ok, zahlung, zurueckUeber: "klarna"|"karte", betragCent, ausstehend }
//   POST   /api/portal/zahlung             App 1.2 zusätzlich: { trinkgeld?: bool (Standard: Studio-Einstellung), gesamtpreisCent? | gesamtpreis? }
//   PATCH  /api/portal/kontakt             App 1.2 zusätzlich: { trinkgeld: bool } (Trinkgeld auf der Zahlseite, Standard an)
//   POST   /api/portal/stripe-dashboard    Login-Link ins Stripe-Express-Dashboard (Auszahlungen) – nur noch Notlösung
//   POST   /api/portal/stripe-session      Sitzung für eingebettete Stripe-Bausteine (Einrichtung, Auszahlungen, Konto)
//   POST   /api/portal/konto-status        Stripe-Konto neu abfragen (nach der eingebetteten Einrichtung)
//   POST   /api/portal/bestaetigung/:id    Link/QR für die Leistungsbestätigung nach dem Termin erzeugen
//   GET    /api/portal/nachweis/:id        Alle Nachweise zu einer Zahlung (für PDF/Druck); ?pdf=1 → fertiges PDF (A4, für die App)
//   POST   /api/portal/recht               { version } „Deine rechtliche Lage“ gelesen (Zeitstempel + Version)
//   POST   /api/portal/extra               { extra, nachricht } Interesse an einem Extra (Anfrage, keine Abrechnung)
//   POST   /api/portal/aufsteller          entfallen (QR-Aufsteller aus Holz eingestellt 15.11.2026) → 410 { error, code: "aufsteller_entfallen" }.
//                                          Einzige Ausnahme: { logo: null } löscht ein früher gespeichertes Logo (Datenschutz) → { ok, logoGeloescht }
//   POST   /api/portal/aufsteller-pruefen  { cs } nur noch für einen Aufsteller-Checkout, der vor dem 15.11.2026 begonnen wurde (sonst 410)
//                                          Ausnahme bis Apple 1.0 freigegeben hat (Entscheidung Domenic 16.11.2026): App-Token eines Prüf-Studios
//                                          (domain.mjs istAufstellerPruefStudio) → beide wie früher mit { aufsteller }, aber ohne Bestellung,
//                                          Stripe, Mail oder Hersteller-Link (Bestellen = nur „angefordert“ vermerkt, pruefung: true).
//   POST   /api/portal/checkliste          { punkt, erledigt } Einrichtungs-Checkliste (manuelle Punkte)
//   POST   /api/portal/abmelden            Auf allen Geräten abmelden (Sitzungsversion hochzählen)
//   GET    /api/portal/studios             Studios der angemeldeten Adresse (Studio-Wechsel, seit 23.11.2026; nur Web, Adress-Sitzung)
//   POST   /api/portal/studio-wechseln     { studioId } aktives Studio wechseln: neues Sitzungs-Cookie, ohne neue Login-Mail
//   POST   /api/portal/zahlung { art: "gutschein", betrag, kunde (Käufer), email (Pflicht), empfaenger?, nachricht? }  Gutschein-Zahlungslink
//   POST   /api/portal/gutschein/:id/einloesen   { notiz? } Gutschein als eingelöst markieren
//   DELETE /api/portal/gutschein/:id/einloesen   Einlösung zurücknehmen (Versehen)
//   POST   /api/portal/gutschein/:id/senden      Gutschein-Mail erneut an den Käufer senden
//   GET    /api/portal/gutschein/:id/pdf         Gutschein als PDF
//   GET    /api/portal/gutschein-code?code=…      Gutschein per Code finden (nur eigene)
//   GET    /api/portal/gutschein-code?t=<token>   Gutschein per QR-Code (Token aus gutschein.html?t=…) finden (nur eigene)
//   GET    /api/portal/zahlung/:id[?abgleich=1]   eine Zahlung (App); abgleich: Status bei Stripe nachsehen (höchstens alle 10 s)
// Anmeldung: Session-Cookie (Dashboard) ODER App-Token „Authorization: Bearer tfa_…“ (Tattoofin-App, siehe _lib/auth.mjs).
// Mit App-Token gesperrt (403 nur_web): stripe-session, rechnungen, umstellung, extra (erstattung seit App 1.2 erlaubt, nur Inhaber)
// (Apple-Richtlinie 3.1: keine Käufe/Abschlüsse digitaler Leistungen in der App, Extras mit Preisen nicht in der App; in Version 1 kein
// Geldrückfluss aus der App), außerdem DELETE kuendigung (eine Kündigung zurücknehmen = Abo fortsetzen, nur im Dashboard; Kündigen und
// Löschen bleiben in der App, Apple 5.1.1(v)).
// Mit App-Token einer Team-Adresse zusätzlich gesperrt (403 nur_inhaber): kuendigung, stripe-dashboard, kontakt, abmelden,
// recht (Bestätigung mit Namen), fragebogen (lesen und senden). Checkliste, Nachweis, Zahlungen, Gutscheine: auch Team.
// aufsteller und aufsteller-pruefen antworten für die App 410 (_lib/werbung.mjs AUFSTELLER_ENTFALLEN), auch für das Team. Ausnahme bis Apple 1.0
// freigegeben hat: Prüf-Studios (Team dort 403 nur_inhaber wie früher).
// Im Browser (Cookie) seit 10.12.2026 (Entscheidung Domenic) dieselben Grenzen fürs Team: WEB_NUR_INHABER (_lib/auth.mjs) = die Team-Sperren der
// App plus die Bereiche, die die App gar nicht hat (Stripe-Bausteine/Auszahlungskonto, Rechnungen, Umstellung, Erstattung, Extras, Weiter).
// Team → 403 nur_inhaber, ältere Sitzung ohne Adresse in einem Studio mit Team-Adressen → 403 neu_einloggen. GET /api/portal liefert „rolle“.
// Mandantentrennung: Jede Abfrage nutzt ausschließlich das Studio aus dem Session-Cookie bzw. App-Token; Zahlungen werden
// über zahlung/<studioId>/<id> gelesen, fremde IDs ergeben immer 404.
import { CFG, vertragFuer, aboIntervall, plattformgebuehr, provisionSatz, paketVon, BAUSTEINE_SIMULIERT, testKasse, aboGesperrt, ZUGANG_GESPERRT_TEXT, testendeGesperrt } from "./_lib/config.mjs";
import { sperreOeffentlich } from "./_lib/abo-sperre.mjs";
import { json, fail, body, clean, id, now, handler, isEmail, parseBetrag, clientIp, euro } from "./_lib/util.mjs";
import { saveStudio, zahlungenVon, getZahlung, saveZahlung, abrechnungenVon, getLeistung, store, log } from "./_lib/store.mjs";
import { currentStudio, clearCookie, appZugangGesperrt, sessionCookie, webRolle, WEB_NUR_INHABER, inhaberSperre } from "./_lib/auth.mjs";
import { studiosFuerWechsel, wechselZiel } from "./_lib/studio-wechsel.mjs";
import { geraeteWiderrufen } from "./_lib/app-geraete.mjs";
import { stripe, dashboardLink, accountSession, ensureConnectedAccount } from "./_lib/stripe.mjs";
import { karteOderWeiterCheckout, testOhneKarte, testEndeOhneKarte, inTestwoche, aboZahlungsmittel } from "./_lib/domain.mjs";
import { anzahlungAus, ANZAHLUNG_AUS_TEXT, hatUmstellungsangebot, umstellungCheckout, gratisWeiterCheckout, notify, notifyAdmin, connectUrl, connectUrlGehostet, darfKassieren, studioAdresseDa, provisionVerdient, kontoAbgleichen, eingebettet, klarnaFuer, provisionZahlung, aufstellerBezahlt, aufstellerLogoLoeschen, istAufstellerPruefStudio, kuendigungEinreichen, kuendigungZuruecknehmen, zahlungAbgleichen, gesamtCent } from "./_lib/domain.mjs";
import { fuerStudio, oeffentlich, zahlungsLink, trinkgeldAn, preisAusgabe } from "./_lib/studio-ansicht.mjs";
import { randomBytes } from "node:crypto";
import { KLARNA_NAME, PFLICHTSATZ_STUDIO, gutscheinWort, GUTSCHEIN_HINWEIS } from "./_lib/klarna-texte.mjs";
import { materialLinks, werbungMitKlarna, AUFSTELLER_ENTFALLEN, aufstellerFuerPruefApp } from "./_lib/werbung.mjs";
import { nachweisPdf } from "./_lib/nachweis-pdf.mjs";
import { gutscheinStatus, gutscheinPdf, gutscheinSenden, normCode, gutscheinPerToken, aktuellerWertCent } from "./_lib/gutschein.mjs";

// Extras (Zusatzangebote): nur Anzeige + Anfrage, keine Abrechnung. Preise sind Vorschläge.
export const EXTRAS = [
  { id: "insta-aktion", titel: "Instagram-Werbeaktion für dein Studio", preis: "ab 149 € netto einmalig, zzgl. Werbebudget",
    text: "Wir bauen dir eine fertige Werbeaktion: Video oder Bilder, Texte, Zielgruppe in deiner Stadt. Du gibst nur das Okay.", icon: "📣" },
  { id: "no-show", titel: "Termin-Erinnerung & No-Show-Schutz", preis: "geplant: ca. 19 € netto im Monat",
    text: "Dein Kunde bekommt vor dem Termin automatisch eine Erinnerung per WhatsApp oder E-Mail, mit Link zur Anzahlung. Weniger leere Termine.", icon: "⏰" },
];

// WhatsApp-Text fürs Studio (Zahlungslink Projektpreis). Klarna-Regeln ab 20.11.2026: nur der Name („Klarna verfügbar“) ohne Raten-/Später-Bezug,
// damit kein Warnsatz nötig ist. Texte kommen aus _lib/klarna-texte.mjs. RATEN_FUSS bleibt als Zusatz-Pflichtsatz für Texte mit Raten-Aussage.
// Ohne Klarna (z. B. Paket Risikofrei ab dem Stichtag, siehe klarnaFuer): schlichter Text ohne Klarna.
// Form seit 15.11.2026: kurz, mit Zeilenumbrüchen und wenigen Emojis, der Link steht allein in einer Zeile (WhatsApp/iMessage zeigen
// dazu die Vorschau-Karte von tattoofin.de/z/<id>). Die App übernimmt den Text unverändert vom Server.
export const RATEN_FUSS = PFLICHTSATZ_STUDIO;
const gruss = (vorname) => `Hi${vorname ? " " + vorname : ""} 👋`;
const zahlarten = "Bezahlen per Karte, Apple Pay oder Google Pay.";
export const ratenWhatsapp = ({ vorname = "", projekt = "dein Tattoo", betrag = "", link = "", firma = "", klarna = true }) =>
  `${gruss(vorname)}\nHier ist dein Zahlungslink für dein Tattoo:\n\n` +
  `💳 ${[betrag, projekt].filter(Boolean).join(" · ")}\n👉 ${link}\n\n` +
  `${zahlarten}${klarna ? ` ${KLARNA_NAME.verfuegbar}.` : ""}\n\n` +
  `Liebe Grüße\n${firma}`;

// Text zum Teilen eines Zahlungslinks (beim Erstellen und später in der App-Detailansicht).
// Links mit Gutschein-Wort (nurKarte) haben Klarna aus → Text ohne Klarna.
export const teilText = (s, z, link) => {
  const betragText = euro(z.betragCent);
  const vorname = z.kunde ? z.kunde.split(" ")[0] : "";
  if (z.art === "gutschein")
    return `${gruss(vorname)}\nHier ist dein Link für den Gutschein:\n\n` +
      `🎁 ${betragText} · Gutschein${z.gutschein?.empfaenger ? " für " + z.gutschein.empfaenger : ""}\n👉 ${link}\n\n` +
      `Nach dem Bezahlen bekommst du den Gutschein mit Code per E-Mail.\n\nLiebe Grüße\n${s.firma}`;
  if (z.art === "anzahlung") {
    const projekt = z.beschreibung || "Tattoo-Projekt";
    return `${gruss(vorname)}\nHier ist dein Link für die Anzahlung:\n\n` +
      `💳 ${betragText} · ${/anzahlung/i.test(projekt) ? projekt : "Anzahlung für " + projekt}\n👉 ${link}\n\n` +
      `${zahlarten}\n\nLiebe Grüße\n${s.firma}`;
  }
  return ratenWhatsapp({ vorname, projekt: z.beschreibung, betrag: betragText, link, firma: s.firma, klarna: klarnaFuer(s) && !z.nurKarte });
};

// Manuelle Punkte der Einrichtungs-Checkliste (die übrigen erkennt das System selbst)
const CHECK_MANUELL = ["app", "werbung", "theke"];
import { mails } from "./_lib/emails.mjs";

// Mit App-Token gesperrte Bereiche (nur im Dashboard)
// erstattung seit App 1.2 auch in der App (nur Inhaber); studios/studio-wechseln nur im Browser (App: /api/app/studios …)
const NUR_WEB = ["stripe-session", "rechnungen", "umstellung", "extra", "weiter", "karte", "studios", "studio-wechseln"];
// Mit App-Token einer Team-Adresse gesperrt (nur der Inhaber darf das; im Web gilt das Cookie wie bisher)
const NUR_INHABER = ["kuendigung", "stripe-dashboard", "kontakt", "abmelden", "recht", "fragebogen", "adresse", "erstattung"];

// Abo-Sperre (Domenic 30.11.2026): Bei unbezahltem Tattoofin-Abo (config.aboGesperrt) sieht das Studio im Dashboard nur noch den Hinweis.
// Offen bleiben nur: Abmelden, offene Rechnung bezahlen / Zahlungsmittel ändern (Stripe-Kundenportal, nur Web), Kündigen und Kündigung
// zurücknehmen (§ 312k BGB), Nachweis-PDF und Gutschein-PDF (nur lesen), Erstattungen an Endkunden (Portal-Erstattung bei Plattform-Zahlungen
// und Link ins eigene Stripe-Konto; bringt kein neues Geld, Rückzahlungsrechte der Kunden z. B. §§ 355, 357 BGB). Die Admin-Ansicht ist nie
// gesperrt (zeigt ein Hinweisband).
// Mit App-Token kommt ein gesperrtes Studio gar nicht bis hier (auth.mjs appStudio → 401), sonst gäbe es nur den neutralen Text.
// Testwoche ohne Karte zu Ende (26.12.2026, Grund testende_ohne_karte): zusätzlich offen „Karte hinterlegen und weitermachen“ (POST karte, nur Web).
const SPERRE_OFFEN = (bereich, sub, aktion, m, s) => (bereich === "karte" && m === "POST" && testendeGesperrt(s)) ||
  (bereich === "abmelden" && m === "POST") || (bereich === "rechnungen" && m === "POST") || (bereich === "kuendigung" && ["POST", "DELETE"].includes(m)) ||
  (bereich === "nachweis" && sub && m === "GET") || (bereich === "gutschein" && sub && aktion === "pdf" && m === "GET") ||
  (bereich === "erstattung" && sub && m === "POST") || (bereich === "stripe-dashboard" && m === "POST");
export const ABO_GESPERRT_TITEL = "Dein Abo ist nicht bezahlt";
export const TESTENDE_GESPERRT_TITEL = "Deine Testwoche ist vorbei";
const sperrAntwort = (s) => (s._app
  ? { error: ZUGANG_GESPERRT_TEXT, code: "zugang_gesperrt" }
  : { error: testendeGesperrt(s) ? TESTENDE_GESPERRT_TITEL : ABO_GESPERRT_TITEL, code: "abo_gesperrt", ...(testendeGesperrt(s) ? { monatNetto: s.monatNetto || CFG.monatNetto, ...preisAusgabe(s) } : {}), sperre: sperreOeffentlich(s), intervall: aboIntervall(s), firma: s.firma || "", kuendigung: s.kuendigung ? { zum: s.kuendigung.zum || null } : null });

// ---- Erstattung (Web und App) ----
export const ERSTATTUNG_GRUENDE = { abgesagt: "Termin abgesagt", falscher_betrag: "Falscher Betrag", doppelt: "Doppelt bezahlt", anderer: "Anderer Grund" };
const erstattungsBetrag = (b) => {
  if (b.betragCent !== undefined && b.betragCent !== null && b.betragCent !== "") { const n = Number(b.betragCent); return Number.isInteger(n) ? n : NaN; }
  return parseBetrag(b.betrag);
};
async function erstatten(s, zid, b) {
  const app = Boolean(s._app);
  const z = await getZahlung(s.id, zid);
  if (!z) return fail("Nicht gefunden", 404);
  const grund = clean(b.grund, 30), grundText = clean(b.grundText, 300);
  if (app && !ERSTATTUNG_GRUENDE[grund]) return json({ error: "Bitte wähle einen Grund.", code: "grund" }, 400);
  if (grund && !ERSTATTUNG_GRUENDE[grund]) return fail("Unbekannter Grund.");
  if (!app && !provisionZahlung(z)) return fail("Erstattungen machst du direkt in deinem Stripe-Dashboard.");
  if (z.status !== "bezahlt") return fail("Nur bezahlte Zahlungen können erstattet werden.");
  if (z.rueckbuchung && !z.rueckbuchung.abgeschlossenAm) return fail("Zu dieser Zahlung läuft eine Rückbuchung. Eine Erstattung ist erst nach Abschluss möglich.");
  const rest = gesamtCent(z) - (z.erstattetCent || 0);
  const betragCent = erstattungsBetrag(b);
  if (!(betragCent > 0 && betragCent <= rest)) return json({ error: `Bitte einen Betrag bis ${(rest / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 })} € eingeben.`, code: "betrag", maxCent: rest }, 400);
  const zurueckUeber = z.zahlart === "klarna" ? "klarna" : "karte";
  const eintrag = { am: now(), betragCent, ...(grund ? { grund, grundText: grundText || ERSTATTUNG_GRUENDE[grund] } : {}), durch: app ? "app:" + s._app.geraetId : "web" };
  // Ohne Stripe-Zahlung: Testzahlung im Demo-/Testkauf-Studio (App-Prüfung) wird nur vermerkt, Bar/sonstige Zahlungen gehen nicht über Stripe
  if (!z.paymentIntentId) {
    if (!(z.demoZahlung && testKasse(s))) return json({ error: "Diese Zahlung lief nicht über Stripe. Gib das Geld bitte direkt zurück.", code: "nicht_stripe" }, 409);
    z.erstattetCent = (z.erstattetCent || 0) + betragCent;
    if (z.erstattetCent >= gesamtCent(z)) z.status = "erstattet";
    z.erstattungen = [...(z.erstattungen || []), eintrag];
    if (grund) { z.erstattungGrund = grund; z.erstattungGrundText = eintrag.grundText; }
    await saveZahlung(z);
    await log("erstattung", { studioId: s.id, zahlungId: z.id, betragCent, grund, test: true });
    return json({ ok: true, zahlung: fuerStudio(z), zurueckUeber, betragCent, ausstehend: false });
  }
  // Grund VOR dem Stripe-Aufruf speichern (danach schreibt der Webhook charge.refunded die Zahlung), bei Fehler wieder entfernen
  z.erstattungen = [...(z.erstattungen || []), eintrag];
  if (grund) { z.erstattungGrund = grund; z.erstattungGrundText = eintrag.grundText; }
  await saveZahlung(z);
  // Destination Charge: reverse_transfer holt den Betrag beim Studio zurück. Direct Charge (RISIKOFREI_DIRECT bzw. eigenes Stripe-Konto des Studios):
  // Die Erstattung läuft auf dem Studio-Konto (Stripe-Account-Header), Stripe bucht sie dort ab, die Plattformgebühr verrechnet der Webhook.
  const aufStudioKonto = z.abwicklung === "direkt" || z.abwicklung === "studio" || (!z.abwicklung && !provisionZahlung(z));
  let refund;
  try {
    refund = await stripe("POST", "/refunds", {
      payment_intent: z.paymentIntentId, amount: betragCent, ...(aufStudioKonto ? {} : { reverse_transfer: true }), refund_application_fee: false,
      metadata: { tattoofinZahlung: z.id, studioId: s.id, quelle: app ? "app" : "portal", ...(grund ? { grund } : {}) },
    }, { idempotencyKey: `re-${z.id}-${z.erstattetCent || 0}-${betragCent}`, ...(aufStudioKonto ? { account: s.stripe.accountId } : {}) });
  } catch (e) {
    const frisch = await getZahlung(s.id, z.id);
    if (frisch) { frisch.erstattungen = (frisch.erstattungen || []).filter((x) => x.am !== eintrag.am); await saveZahlung(frisch); }
    await log("erstattung-fehler", { studioId: s.id, zahlungId: z.id, betragCent, fehler: String(e.message).slice(0, 160) });
    return json({ error: "Stripe hat die Rückzahlung nicht angenommen: " + String(e.message).slice(0, 160), code: "stripe" }, 502);
  }
  // Status, Provision und E-Mail an das Studio aktualisiert der Webhook „charge.refunded“
  await log("erstattung", { studioId: s.id, zahlungId: z.id, betragCent, grund: grund || null, quelle: app ? "app" : "portal" });
  const neu = (await getZahlung(s.id, z.id)) || z;
  // ausstehend: Stripe hat angenommen, der Webhook hat erstattetCent noch nicht nachgetragen (die App lädt die Zahlung später neu)
  const ausstehend = (neu.erstattetCent || 0) < (z.erstattetCent || 0) + betragCent;
  return json({ ok: true, zahlung: fuerStudio(neu), zurueckUeber, betragCent, ausstehend, refundId: refund?.id || null, refundStatus: refund?.status || null });
}

export default handler(async (req, context) => {
  const s = await currentStudio(req);
  if (!s) return (await appZugangGesperrt(req)) ? json({ error: ZUGANG_GESPERRT_TEXT, code: "zugang_gesperrt" }, 403) : json({ error: "Bitte einloggen", code: "nicht_angemeldet" }, 401);
  const url = new URL(req.url);
  const [bereich, sub] = url.pathname.replace(/^\/api\/portal\/?/, "").split("/").filter(Boolean);
  if (aboGesperrt(s) && !s._ansicht && !SPERRE_OFFEN(bereich, sub, url.pathname.split("/").filter(Boolean).pop(), req.method, s)) return json(sperrAntwort(s), 403);
  if (s._app && (NUR_WEB.includes(bereich) || (bereich === "kuendigung" && req.method === "DELETE"))) return json({ error: "Das geht nur im Dashboard.", code: "nur_web" }, 403);
  if (s._app && s._app.rolle !== "inhaber" && NUR_INHABER.includes(bereich)) return json({ error: "Das kann nur der Inhaber.", code: "nur_inhaber" }, 403);
  // Browser (seit 10.12.2026, Entscheidung Domenic): Team-Adressen dürfen dasselbe wie in der App, also kein Kündigen, kein Paket- oder
  // Vertragswechsel, kein Auszahlungskonto (Stripe-Bausteine, Stripe-Dashboard), keine Inhaber-Einstellungen, keine Erstattungen.
  const rolle = webRolle(s);
  if (!s._app && WEB_NUR_INHABER.includes(bereich)) { const sp = inhaberSperre(s); if (sp) return json(sp.body, sp.status); }
  // Admin-Ansicht („Dashboard ansehen“): nur lesen. Keine Änderungen, kein Geld bewegen, nichts an Kunden schicken.
  if (s._ansicht) {
    if (bereich === "stripe-session") return json({ modus: "ansicht", hinweis: "In der Admin-Ansicht werden die Stripe-Bausteine nicht geladen (sie würden echte Änderungen am Konto des Studios erlauben). Den Stripe-Status siehst du oben und im Admin." });
    if (req.method !== "GET") return fail("Admin-Ansicht: nur lesend. Diese Aktion ist hier gesperrt.", 403);
    if (!bereich) await log("admin-ansicht-zugriff", { admin: s._ansicht.admin, studioId: s.id });
  }

  if (!bereich && req.method === "GET") {
    // Abgebrochene Versuche über die Zahlseite (Kunde hat das Bezahlfeld geöffnet, aber nicht bezahlt) nach 2 Stunden ausblenden
    const zahlungen = (await zahlungenVon(s.id)).filter((z) => !(z.art === "zahlseite" && ["offen", "abgebrochen"].includes(z.status) && Date.now() - new Date(z.createdAt).getTime() > 2 * 3600e3));
    const monat = new Date().toISOString().slice(0, 7);
    const bezahlt = zahlungen.filter((z) => z.status === "bezahlt");
    const imMonat = bezahlt.filter((z) => (z.bezahltAm || "").slice(0, 7) === monat);
    return json({
      adminAnsicht: s._ansicht ? { admin: s._ansicht.admin, aboSperre: aboGesperrt(s) ? sperreOeffentlich(s) : null } : null,
      studio: oeffentlich(s), zahlungen: zahlungen.map(fuerStudio), abrechnungen: await abrechnungenVon(s.id),
      // Extras mit Preisen nicht in der App (Apple 3.1.1/3.1.3)
      extras: s._app || !["inhaber", "ansicht"].includes(rolle) ? [] : EXTRAS,
      // Rolle der Sitzung (Oberfläche blendet für das Team Inhaber-Bereiche aus; der Server sperrt sie ohnehin)
      rolle,
      kpis: {
        umsatzMonatCent: imMonat.reduce((a, z) => a + gesamtCent(z), 0), zahlungenMonat: imMonat.length,
        provisionMonatBruttoCent: imMonat.reduce((a, z) => a + provisionVerdient(z), 0),
        auszahlungMonatCent: imMonat.reduce((a, z) => a + gesamtCent(z) - (z.erstattetCent || 0) - provisionVerdient(z), 0),
        umsatzGesamtCent: bezahlt.reduce((a, z) => a + gesamtCent(z), 0), offen: zahlungen.filter((z) => z.status === "offen").length,
        anteilKlarna: bezahlt.length ? Math.round(100 * bezahlt.filter((z) => z.zahlart === "klarna").length / bezahlt.length) : 0,
      },
      ratenText: ratenWhatsapp({ vorname: "[Name]", projekt: "[Motiv]", betrag: "[Betrag]", link: "[Zahlungslink]", firma: s.firma, klarna: klarnaFuer(s) }),
      // Druckvorlagen sagen „Ratenzahlung möglich*“ → nur bei Klarna dauerhaft (gleiche Regel wie GET /api/app/werbung, _lib/werbung.mjs)
      materialLinks: materialLinks(s),  // seit 10.12.2026 für alle Studios (Creatives immer)
      config: { provisionProzent: provisionSatz(s), ustProzent: CFG.ustProzent, rechtVersion: CFG.rechtVersion, ruecklastGebuehrCent: CFG.ruecklastGebuehrCent, garantieTage: CFG.garantieTage, minBetragCent: CFG.minBetragCent, maxBetragCent: CFG.maxBetragCent },
    });
  }

  if (bereich === "zahlung") {
    if (req.method === "POST" && !sub) {
      if (!darfKassieren(s)) return fail(!s.stripe?.chargesEnabled ? "Dein Stripe-Konto ist noch nicht freigegeben. Sobald Stripe die Prüfung abgeschlossen hat, kannst du Zahlungslinks erstellen."
        : !studioAdresseDa(s) ? "Adresse fehlt noch: Bitte trag die Adresse deiner Zahlseite im Studio-Bereich auf tattoofin.de unter „Einrichtung“ ein, dann kannst du Zahlungslinks erstellen." : "Dein Vertrag ist nicht aktiv.", 409);
      const b = await body(req);
      const betragCent = parseBetrag(b.betrag);
      if (!(betragCent >= CFG.minBetragCent && betragCent <= CFG.maxBetragCent)) return fail(`Bitte einen Betrag zwischen ${CFG.minBetragCent / 100} € und ${CFG.maxBetragCent / 100} € eingeben.`);
      const email = clean(b.email, 160).toLowerCase();
      if (email && !isEmail(email)) return fail("Bitte eine gültige E-Mail-Adresse eingeben oder das Feld leer lassen.");
      if (b.art === "anzahlung" && anzahlungAus(s)) return fail(ANZAHLUNG_AUS_TEXT, 409);
      const fee = plattformgebuehr(betragCent, s);
      const gutschein = b.art === "gutschein";
      if (gutschein && !clean(b.kunde, 80)) return fail("Bitte den Namen des Käufers eintragen.");
      if (gutschein && !email) return fail("Bitte die E-Mail des Käufers eintragen – dorthin schicken wir den Gutschein.");
      // Gutschein-Wörter im normalen Projektfeld: Klarna aus (Stripe/Klarna schließen Gutscheine/Guthaben aus), Hinweis auf die Gutschein-Funktion
      const gutscheinImProjekt = !gutschein && gutscheinWort(b.beschreibung, b.sitzungen);
      // App 1.2: Trinkgeld (Standard = Studio-Einstellung, nie bei Gutscheinen) und Gesamtpreis des Tattoos (bei Anzahlung: Rest = Gesamtpreis − Anzahlung)
      const trinkgeld = !gutschein && (typeof b.trinkgeld === "boolean" ? b.trinkgeld : trinkgeldAn(s));
      const gpRoh = b.gesamtpreisCent ?? (b.gesamtpreis !== undefined && b.gesamtpreis !== "" && b.gesamtpreis !== null ? parseBetrag(b.gesamtpreis) : undefined);
      let gesamtpreisCent = null;
      if (!gutschein && gpRoh !== undefined && gpRoh !== null && gpRoh !== "") {
        gesamtpreisCent = Math.round(Number(gpRoh));
        if (!Number.isFinite(gesamtpreisCent) || gesamtpreisCent < betragCent || gesamtpreisCent > 100 * CFG.maxBetragCent) return fail("Der Gesamtpreis muss mindestens so hoch sein wie der Betrag.", 400);
      }
      const restCent = b.art === "anzahlung" && gesamtpreisCent && gesamtpreisCent > betragCent ? gesamtpreisCent - betragCent : 0;
      const z = {
        ...(gutscheinImProjekt ? { nurKarte: true } : {}),
        ...(b.heute === true && !gutschein && b.art !== "anzahlung" ? { heute: true } : {}),
        id: id("zl_"), studioId: s.id, createdAt: now(), art: gutschein ? "gutschein" : b.art === "anzahlung" ? "anzahlung" : "gesamt", status: "offen",
        betragCent, kunde: clean(b.kunde, 80), email, beschreibung: gutschein ? "Wertgutschein" : clean(b.beschreibung, 120) || "Tattoo-Projekt", sitzungen: gutschein ? "" : clean(b.sitzungen, 60),
        gebuehrNettoCent: fee.nettoCent, gebuehrBruttoCent: fee.bruttoCent,
        ...(gutschein ? { gutschein: { empfaenger: clean(b.empfaenger, 80), nachricht: clean(b.nachricht, 240) } } : {}),
        trinkgeld, ...(gesamtpreisCent ? { gesamtpreisCent } : {}), ...(restCent ? { restCent } : {}),
        ...(s._app ? { erstelltVon: s._app.geraetId } : {}),
      };
      await saveZahlung(z);
      const link = zahlungsLink(z.id);
      const text = teilText(s, z, link);
      await log("zahlungslink", { studioId: s.id, zahlungId: z.id, betragCent });
      return json({ zahlung: fuerStudio(z), link, whatsappText: text, ...(gutscheinImProjekt ? { hinweis: GUTSCHEIN_HINWEIS } : {}) }, 201);
    }
    // Eine Zahlung (App: Detailansicht, nach dem Teilen des Links regelmäßig neu laden). abgleich=1: Status bei Stripe nachsehen,
    // nur bei offen/in_pruefung und höchstens alle 10 Sekunden pro Zahlung (Sperre abgleich/<id>), damit die App Stripe nicht flutet.
    if (req.method === "GET" && sub) {
      let z = await getZahlung(s.id, sub);
      if (!z) return fail("Nicht gefunden", 404);
      if (url.searchParams.get("abgleich") && ["offen", "in_pruefung"].includes(z.status) && !s.demo && !s._ansicht) {
        const sperre = await store.get("abgleich/" + z.id);
        if (!sperre?.am || Date.now() - new Date(sperre.am).getTime() >= 10e3) {
          await store.set("abgleich/" + z.id, { am: now() });
          if (await zahlungAbgleichen(s, z)) z = await getZahlung(s.id, sub);
        }
      }
      const link = zahlungsLink(z.id);
      return json({ zahlung: fuerStudio(z), link, ...(z.status === "offen" ? { whatsappText: teilText(s, z, link) } : {}) });
    }
    if (req.method === "DELETE" && sub) {
      const z = await getZahlung(s.id, sub);
      if (!z) return fail("Nicht gefunden", 404);
      if (z.status !== "offen" && z.status !== "abgebrochen") return fail("Nur offene Zahlungslinks können storniert werden.");
      z.status = "storniert"; z.storniertAm = now();
      await saveZahlung(z);
      return json(fuerStudio(z));
    }
  }

  if (bereich === "fragebogen") {
    if (req.method === "GET") return json(s.fragebogen || {});
    if (req.method === "POST") {
      const b = await body(req);
      const erstes = !s.fragebogen;
      const daten = {};
      for (const [k, v] of Object.entries(b || {})) if (typeof v === "string" || typeof v === "boolean") daten[clean(k, 60)] = typeof v === "string" ? clean(v, 4000) : v;
      s.fragebogen = { ...daten, updatedAt: now() };
      await saveStudio(s);
      if (erstes) await notify(s, mails.fragebogen(s));
      await notifyAdmin(erstes ? "Fragebogen eingegangen" : "Fragebogen geändert", s, daten);
      return json({ ok: true });
    }
  }

  // Testwoche ohne Karte (25.12.2026): Karte hinterlegen (Stripe-Checkout „setup“) bzw. nach dem Testende mit Karte weitermachen. Nur Web.
  if (bereich === "karte" && req.method === "POST") {
    if (s._ansicht) return fail("In der Admin-Ansicht nicht möglich.", 403);
    if (s.demo) return fail("Im Demo-Studio wird keine Karte hinterlegt.", 403);
    // Nach dem Testende ohne Karte (gesperrt): immer „Karte hinterlegen und weitermachen“ (neues Abo, Sperre endet mit der Zahlung)
    if (testEndeOhneKarte(s)) return json({ url: await karteOderWeiterCheckout(s) });
    if (s.karteHinterlegtAm || !(testOhneKarte(s) || (inTestwoche(s) && s.testKarte !== true))) return fail("Für dein Studio ist gerade keine Karte nötig.", 409);
    // Testwoche vor dem 25.12.2026 gestartet (s.testKarte unbekannt): Diese Studios haben die Karte schon bei der Bestellung hinterlegt.
    // Erst bei Stripe nachsehen, nicht in die Karten-Kasse schicken (Prüfer-Hinweis 26.12.2026).
    if (s.testKarte === undefined) {
      const z = await aboZahlungsmittel(s);
      if (z.hat) { s.testKarte = true; await saveStudio(s); return fail("Deine Karte ist schon hinterlegt. Nach der Testwoche läuft Tattoofin einfach weiter.", 409); }
    }
    return json({ url: await karteOderWeiterCheckout(s) });
  }

  // Einladung mit Gratismonat (03.12.2026): Paket Monatlich zum normalen Preis bestellen (Stripe-Checkout, ohne Testwoche). Nur Web.
  if (bereich === "weiter" && req.method === "POST") {
    if (s._ansicht) return fail("In der Admin-Ansicht nicht möglich.", 403);
    return json({ url: await gratisWeiterCheckout(s) });
  }

  // Altstudio stimmt dem neuen Vertrag und dem festen Monatspreis zu (nur mit Angebot, nur aktiv: § 7 und § 12 Altvertrag)
  if (bereich === "umstellung" && req.method === "POST") {
    if (s._ansicht) return fail("In der Admin-Ansicht nicht möglich.", 403);
    if (!hatUmstellungsangebot(s)) return fail("Für dein Studio liegt kein Angebot vor.", 409);
    const b = await body(req);
    // Schon zugestimmt (zum selben Preis), nur noch nicht bezahlt: direkt zur ersten Monatszahlung, ohne zweite Zustimmung
    if (b.nurZahlen === true) {
      const z = s.umstellung.zustimmung;
      if (!z || z.monatNetto !== s.umstellung.monatNetto) return fail("Bitte stimme dem Angebot zuerst zu.", 409);
      await log("umstellung.zahlung-gestartet", { studioId: s.id, monatNetto: s.umstellung.monatNetto });
      return json({ url: await umstellungCheckout(s) });
    }
    const a = b.akzeptiert || {};
    const name = clean(b.unterzeichner, 120);
    if (!(a.vertrag && a.avv && a.unternehmer && a.kmu)) return fail("Bitte bestätige Vertrag, AVV, Unternehmereigenschaft und Unternehmensgröße.");
    if (name.length < 3) return fail("Bitte trage deinen Vor- und Nachnamen ein.");
    s.umstellung.zustimmung = {
      // Bestandsangebot = fester Monatspreis → Monatsfassung 2026-12h
      version: vertragFuer("monat").version, akzeptiertAm: now(), am: now(), name, ip: clientIp(req, context), ua: (req.headers.get("user-agent") || "").slice(0, 200),
      vertrag: true, avv: true, unternehmer: true, kmu: true, modell: "kauf", paket: "monatlich", preisNetto: null, monatNetto: s.umstellung.monatNetto, provisionProzent: null,
    };
    await saveStudio(s);
    await log("umstellung.zustimmung", { studioId: s.id, monatNetto: s.umstellung.monatNetto });
    return json({ url: await umstellungCheckout(s) });
  }

  if (bereich === "kuendigung") {
    if (req.method === "POST") {
      const b = await body(req);
      return json(oeffentlich(await kuendigungEinreichen(s, { grund: b.grund, garantie: b.garantie })));
    }
    if (req.method === "DELETE") return json(oeffentlich(await kuendigungZuruecknehmen(s)));
  }

  // Erstattung bei Provision: Tattoofin hat kassiert, also läuft die Erstattung über die Plattform.
  // reverse_transfer holt den Betrag anteilig vom Studio-Konto zurück; die Provision verrechnet der Webhook (charge.refunded).
  // App 1.2 (Geld zurückgeben, nur Inhaber): auch Zahlungen auf dem eigenen Stripe-Konto des Studios (Kauf/Monatlich: Direct Charge,
  // Stripe-Account-Header) und mit Grund. Klarna läuft über denselben Stripe-Refund (Klarna erstattet dem Kunden).
  if (bereich === "erstattung" && sub && req.method === "POST") return erstatten(s, sub, await body(req));
  if (bereich === "stripe-dashboard" && req.method === "POST") {
    if (!s.stripe?.accountId) return fail("Noch kein Stripe-Konto verbunden.", 409);
    return json({ url: await dashboardLink(s) });
  }

  if (bereich === "rechnungen" && req.method === "POST") {
    const ps = await stripe("POST", "/billing_portal/sessions", { customer: s.stripe.customerId, return_url: `${CFG.siteUrl}/portal.html#konto`, locale: "de" });
    return json({ url: ps.url });
  }

  // Adresse deiner Zahlseite (steht auf der Zahlseite, im Warenkorb und auf Gutscheinen). Ein Knopf „Stimmt so“ bestätigt den Vorschlag
  // aus dem Stripe-Konto; geänderte Werte gelten als eigene Angabe des Studios. Die Rechnungsadresse (s.rechnungsadresse) bleibt davon getrennt.
  if (bereich === "adresse" && req.method === "POST") {
    const b = await body(req);
    const neu = { strasse: clean(b.strasse, 120), plz: clean(b.plz, 10), ort: clean(b.ort, 80) };
    const land = String(s.land || "DE").toUpperCase();
    const fehlt = [!neu.strasse && "Straße und Hausnummer", !neu.ort && "Ort", land === "DE" && !/^\d{5}$/.test(neu.plz) && "PLZ (5 Ziffern)"].filter(Boolean);
    if (fehlt.length) return fail("Bitte ausfüllen: " + fehlt.join(", "));
    const geaendert = ["strasse", "plz", "ort"].some((k) => (s[k] || "") !== neu[k]);
    Object.assign(s, neu, { land, adresseBestaetigt: true, adresseBestaetigtAm: now(), adresseQuelle: geaendert || !s.adresseQuelle ? "studio" : s.adresseQuelle });
    await saveStudio(s);
    await log("adresse-zahlseite", { studioId: s.id, quelle: s.adresseQuelle });
    return json(oeffentlich(s));
  }

  if (bereich === "kontakt" && req.method === "PATCH") {
    const b = await body(req);
    if (b.email !== undefined) { if (!isEmail(b.email)) return fail("Bitte gültige E-Mail"); s.benachrichtigungEmail = clean(b.email, 160); }
    if (b.anzahlungsbedingungen !== undefined) {
      // Zu kurze Texte („x“) sind keine Bedingungen: dann gilt der Standardtext
      const t = clean(b.anzahlungsbedingungen, 1000);
      s.anzahlungsbedingungen = t.length >= 30 ? t : null;
    }
    // Ausweg bei Klarna-Ablehnung: Anzahlung per Karte anbieten (Prozent vom Gesamtbetrag, 10–50 %)
    if (b.ausweichAnzahlung !== undefined) {
      const pr = Math.round(Number(b.ausweichAnzahlung?.prozent) || 30);
      if (pr < 10 || pr > 50) return fail("Bitte einen Anteil zwischen 10 und 50 % eingeben.");
      s.ausweichAnzahlung = { an: Boolean(b.ausweichAnzahlung?.an) && !anzahlungAus(s), prozent: pr, am: now() };
    }
    // Hinweis zu den Zahlarten auf der Zahlseite: entscheidet allein das Studio (Standard: aus)
    if (b.zahlartenHinweis !== undefined) s.zahlartenHinweis = Boolean(b.zahlartenHinweis);
    // Trinkgeld auf der Zahlseite der Zahlungslinks (App 1.2, Standard an). Gilt für neue Links; jeder Link merkt sich die Wahl beim Anlegen.
    if (typeof b.trinkgeld === "boolean") s.trinkgeld = b.trinkgeld;
    await saveStudio(s);
    return json(oeffentlich(s));
  }

  // ---- Eingebettete Stripe-Bausteine ----
  if (bereich === "stripe-session" && req.method === "POST") {
    if (["entwurf", "abgebrochen", "beendet", "erstattet"].includes(s.status)) return fail("Dein Vertrag ist nicht aktiv.", 409);
    if (!eingebettet()) return json({ modus: "weiterleitung", url: connectUrl(s) });
    if (!s.stripe?.accountId) { await ensureConnectedAccount(s); await saveStudio(s); }
    if (BAUSTEINE_SIMULIERT) return json({ modus: "simulation", konto: s.stripe.accountId, kontoTyp: s.stripe.kontoTyp });
    let as;
    try { as = await accountSession(s); }
    catch (e) {
      // Eingebettete Einrichtung nicht möglich → Studio kommt über die Stripe-Seite zum Ziel (gleicher Ablauf wie die Notlösung TF_EINBETTEN=aus)
      console.error("[portal] Account Session fehlgeschlagen:", e.message);
      await log("account-session-fehler", { studioId: s.id, kontoTyp: s.stripe.kontoTyp, fehler: String(e.message).slice(0, 200) });
      const letzte = s.einbettenFehlerAm && Date.now() - new Date(s.einbettenFehlerAm).getTime() < 24 * 3600e3;
      if (!letzte) { s.einbettenFehlerAm = now(); await saveStudio(s); await notifyAdmin("Eingebettete Stripe-Einrichtung nicht möglich: Studio nutzt die Stripe-Seite", s, { Konto: s.stripe.accountId, Typ: s.stripe.kontoTyp, Fehler: String(e.message).slice(0, 200) }); }
      return json({ modus: "weiterleitung", url: connectUrlGehostet(s), grund: "einbetten-fehlgeschlagen" });
    }
    return json({ modus: "stripe", publishableKey: CFG.stripePublishableKey, clientSecret: as.client_secret, kontoTyp: s.stripe.kontoTyp });
  }
  if (bereich === "konto-status" && req.method === "POST") {
    if (!s.stripe?.accountId) return json(oeffentlich(s));
    await kontoAbgleichen(s, await stripe("GET", "/accounts/" + s.stripe.accountId));
    return json(oeffentlich(s));
  }

  // ---- Leistungsbestätigung nach dem Termin (Link/QR für den Kunden) ----
  if (bereich === "bestaetigung" && sub && req.method === "POST") {
    const z = await getZahlung(s.id, sub);
    if (!z) return fail("Nicht gefunden", 404);
    if (!["bezahlt", "in_pruefung"].includes(z.status)) return fail("Eine Leistungsbestätigung gibt es für bezahlte Zahlungen, nach dem Termin.");
    if (!z.leistungToken || z.leistungToken.benutzt) {
      if (z.leistung) return fail("Diese Sitzung ist schon bestätigt.", 409);
      const t = randomBytes(18).toString("base64url");
      z.leistungToken = { t, erstellt: now(), ablauf: new Date(Date.now() + 30 * 864e5).toISOString() };
      await store.set("idx/bst/" + t, `${s.id}/${z.id}`);
      await saveZahlung(z);
    }
    const link = `${CFG.siteUrl}/bestaetigung.html?t=${z.leistungToken.t}`;
    const text = `Hi ${z.kunde ? z.kunde.split(" ")[0] : ""}, danke für deinen Besuch! Bitte bestätige kurz, dass deine Sitzung stattgefunden hat (dauert 30 Sekunden): ${link} – ${s.firma}`;
    return json({ link, whatsappText: text });
  }
  if (bereich === "nachweis" && sub && req.method === "GET") {
    const z = await getZahlung(s.id, sub);
    if (!z) return fail("Nicht gefunden", 404);
    const l = await getLeistung(s.id, z.id);
    const d = {
      studio: { firma: s.firma, inhaber: s.inhaber, strasse: s.strasse, plz: s.plz, ort: s.ort },
      zahlung: { ...fuerStudio(z), kundeBestaetigt: z.kundeBestaetigt || null },
      leistung: l ? { ...l, ua: undefined } : null, version: CFG.bestaetigungVersion, erstellt: now(),
    };
    // ?pdf=1: fertiges PDF (App teilt es per Teilen-Menü; enthält Kundendaten → nie zwischenspeichern)
    if (url.searchParams.get("pdf") === "1") {
      const name = `Nachweis-${(s.slug || "studio")}-${z.id}.pdf`;
      return new Response(await nachweisPdf(d), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${name}"`, "cache-control": "no-store" } });
    }
    return json(d);
  }

  // ---- „Deine rechtliche Lage – einfach erklärt“ gelesen ----
  if (bereich === "recht" && req.method === "POST") {
    const b = await body(req);
    if (b.version !== CFG.rechtVersion) return fail("Bitte lade die Seite neu, das Blatt wurde aktualisiert.", 409);
    if (b.gelesen !== true) return fail("Bitte setze das Häkchen.");
    s.recht = { version: CFG.rechtVersion, am: now(), name: clean(b.name, 100) || s.inhaber, ip: clientIp(req), ua: (req.headers.get("user-agent") || "").slice(0, 200) };
    s.rechtHistorie = [...(s.rechtHistorie || []), s.recht];
    await saveStudio(s);
    await log("recht-gelesen", { studioId: s.id, version: CFG.rechtVersion });
    return json(oeffentlich(s));
  }

  // ---- Extras: Interesse melden ----
  if (bereich === "extra" && req.method === "POST") {
    const b = await body(req);
    const ex = EXTRAS.find((e) => e.id === b.extra);
    if (!ex) return fail("Unbekanntes Extra");
    s.extras = { ...(s.extras || {}), [ex.id]: { am: now(), nachricht: clean(b.nachricht, 500) } };
    await saveStudio(s);
    await notifyAdmin(`Extra angefragt: ${ex.titel}`, s, { Nachricht: clean(b.nachricht, 500) || "–", Telefon: s.telefon });
    return json({ ok: true });
  }

  // ---- QR-Aufsteller aus Holz: eingestellt (15.11.2026, Entscheidung Domenic). Keine neuen Bestellungen, kein Checkout, keine Admin-Mail.
  // Bestandsdaten (s.aufsteller) bleiben für den Admin lesbar. App (auch App 1.0 (1)): immer 410 mit freundlichem Text.
  const aufstellerEntfallen = () => json(AUFSTELLER_ENTFALLEN, 410);
  // Prüf-Studios in der App (App-Prüfung bei Apple): alter Ablauf ohne echte Bestellung. Nur bis Apple 1.0 freigegeben hat, dann entfernen
  // (Entscheidung Domenic 16.11.2026). Kein notifyAdmin, kein Stripe-Checkout, kein Hersteller-Link; Antwort ohne url/cs (App: „angefordert“).
  const aufstellerPruefung = ["aufsteller", "aufsteller-pruefen"].includes(bereich) && req.method === "POST" && s._app && istAufstellerPruefStudio(s);
  if (aufstellerPruefung && s._app.rolle !== "inhaber") return json({ error: "Das kann nur der Inhaber.", code: "nur_inhaber" }, 403);
  if (aufstellerPruefung && bereich === "aufsteller-pruefen") {
    return json({ aufsteller: await aufstellerFuerPruefApp(s), bezahlt: Boolean(s.aufsteller?.angefordertAm) });
  }
  if (aufstellerPruefung) {
    const b = await body(req);
    const holz = ["hell", "dunkel"].includes(b.holz) ? b.holz : "hell";
    const variante = ["name", "logo"].includes(b.variante) ? b.variante : "name";
    const a = { ...(s.aufsteller || {}), holz, variante, am: now(), pruefung: true };
    let aktion = "auswahl";
    if (b.logo === null) { await store.del("aufsteller-logo/" + s.id); a.hatLogo = false; aktion = "logo-geloescht"; }
    else if (typeof b.logo === "string") {
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.logo) || b.logo.length > 700000) return fail("Logo bitte als Bild unter 500 KB hochladen.");
      await store.set("aufsteller-logo/" + s.id, { src: b.logo, w: Math.round(Number(b.logoW) || 0), h: Math.round(Number(b.logoH) || 0), am: now() });
      a.hatLogo = true; aktion = "logo";
    }
    if (variante === "logo" && !a.hatLogo) return fail("Bitte wähle zuerst dein Logo aus oder nimm „Mit Studioname“.");
    // bestellen / anfordern / kaufen: nur vermerken (ein zweites Mal ist dieselbe Erfolgsantwort, kein 409)
    if (b.bestellen === true || b.anfordern === true || b.kaufen === true) { a.angefordertAm = a.angefordertAm || now(); aktion = "bestellt"; }
    s.aufsteller = a;
    await saveStudio(s);
    await log("aufsteller-pruefstudio", { studioId: s.id, aktion });
    return json({ aufsteller: await aufstellerFuerPruefApp(s) });
  }
  if (bereich === "aufsteller" && req.method === "POST") {
    const b = await body(req);
    // Datenschutz: ein früher hochgeladenes Logo lässt sich weiter löschen (nur im Dashboard bzw. vom Inhaber)
    if (b.logo === null && rolle === "inhaber") {
      await aufstellerLogoLoeschen(s, s._app ? "app" : "web");
      if (!s._app) return json({ ok: true, logoGeloescht: true });
    }
    return aufstellerEntfallen();
  }

  // Rückkehr aus einem Aufsteller-Checkout, der VOR der Einstellung begonnen wurde: Zahlung nicht verlieren (Admin-Mail „alt bezahlt“).
  if (bereich === "aufsteller-pruefen" && req.method === "POST") {
    const offen = s.aufsteller?.kauf?.csId && !s.aufsteller.kauf.bezahltAm;
    if (s._app || !offen) return aufstellerEntfallen();
    const cs = clean((await body(req)).cs, 200);
    if (!/^cs_[A-Za-z0-9_]+$/.test(cs) || cs !== s.aufsteller.kauf.csId) return fail("Ungültig");
    const session = await stripe("GET", "/checkout/sessions/" + cs);
    const ok = await aufstellerBezahlt(s, session);
    return json({ ...oeffentlich(s), bezahlt: ok });
  }

  if (bereich === "checkliste" && req.method === "POST") {
    const b = await body(req);
    if (!CHECK_MANUELL.includes(b.punkt)) return fail("Unbekannter Punkt");
    s.checkliste = { ...(s.checkliste || {}), [b.punkt]: b.erledigt ? now() : null };
    await saveStudio(s);
    return json(oeffentlich(s));
  }

  // ---- Gutscheine ----
  if (bereich === "gutschein-code" && req.method === "GET") {
    // ?t=<token>: QR-Code auf PDF/Gutscheinseite (gutschein.html?t=…), die App scannt ihn
    const t = url.searchParams.get("t");
    if (t) {
      const r = await gutscheinPerToken(clean(t, 60));
      if (!r || r.z.studioId !== s.id) return fail("Kein Gutschein mit diesem Code gefunden.", 404);
      return json(fuerStudio(r.z));
    }
    const code = normCode(url.searchParams.get("code"));
    const ref = code ? await store.get("idx/gutschein/" + code) : null;
    const [sid, zid] = (ref || "").split("/");
    if (!ref || sid !== s.id) return fail("Kein Gutschein mit diesem Code gefunden.", 404);
    return json(fuerStudio(await getZahlung(s.id, zid)));
  }
  if (bereich === "gutschein" && sub) {
    const z = await getZahlung(s.id, sub);
    if (!z || z.art !== "gutschein") return fail("Nicht gefunden", 404);
    const aktion = url.pathname.split("/").filter(Boolean).pop();
    if (aktion === "pdf" && req.method === "GET") {
      if (!z.gutschein?.code) return fail("Der Gutschein entsteht, sobald er bezahlt ist.", 409);
      return new Response(await gutscheinPdf(s, z), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="Gutschein-${z.gutschein.code}.pdf"`, "cache-control": "no-store" } });
    }
    if (aktion === "einloesen") {
      const st = gutscheinStatus(z);
      if (req.method === "POST") {
        if (st === "eingeloest") return fail("Dieser Gutschein ist schon eingelöst.", 409);
        if (st !== "gueltig" && st !== "abgelaufen") return fail("Nur bezahlte Gutscheine können eingelöst werden.", 409);
        // Teil-Einlösung (seit 23.11.2026): { betrag } kleiner als der Restwert → Teil, Rest bleibt. Ohne Betrag (z. B. iPhone-App) = ganz einlösen.
        const b = await body(req), notiz = clean(b.notiz, 200), rest = aktuellerWertCent(z);
        const teil = b.betrag !== undefined && b.betrag !== "" ? parseBetrag(b.betrag) : NaN;
        if (!Number.isNaN(teil) && !(teil > 0)) return fail("Bitte einen Betrag über 0 € eingeben.");
        if (!Number.isNaN(teil) && teil > rest) return fail(`Auf dem Gutschein sind nur noch ${euro(rest)} einlösbar.`, 409);
        const cent = Number.isNaN(teil) ? rest : teil;
        z.gutschein.teile = [...(z.gutschein.teile || []), { am: now(), cent, notiz }];
        if (cent >= rest) { z.gutschein.eingeloestAm = now(); z.gutschein.einloeseNotiz = notiz; }
      } else if (req.method === "DELETE") {
        // Letzte Einlösung zurücknehmen (Versehen)
        const teile = z.gutschein.teile || [];
        if (st !== "eingeloest" && !teile.length) return fail("Dieser Gutschein ist nicht eingelöst.", 409);
        z.gutschein.einloesungZurueck = [...(z.gutschein.einloesungZurueck || []), { am: now(), war: z.gutschein.eingeloestAm || null, teil: teile[teile.length - 1] || null }];
        if (teile.length) z.gutschein.teile = teile.slice(0, -1);
        delete z.gutschein.eingeloestAm; delete z.gutschein.einloeseNotiz;
      } else return fail("Methode nicht erlaubt", 405);
      await saveZahlung(z);
      await log("gutschein-" + (req.method === "POST" ? "eingeloest" : "einloesung-zurueck"), { studioId: s.id, zahlungId: z.id, code: z.gutschein.code });
      return json(fuerStudio(z));
    }
    if (aktion === "senden" && req.method === "POST") {
      if (!z.gutschein?.code) return fail("Der Gutschein entsteht, sobald er bezahlt ist.", 409);
      if (!z.email) return json({ error: "Für diesen Gutschein ist keine E-Mail-Adresse des Käufers hinterlegt.", code: "keine_email" }, 409);
      const ok = await gutscheinSenden(s, z);
      return json({ ...fuerStudio(z), gesendet: ok });
    }
  }

  // Studio-Wechsel im Dashboard (seit 23.11.2026). Nur mit Adress-Sitzung (Login-Link ab 23.11.2026, auth.mjs sessionCookie email/svs).
  // Der Server prüft beim Wechsel und danach bei jedem Aufruf (currentStudio), ob die Adresse im Zielstudio Inhaber oder Team ist.
  if (bereich === "studios" && req.method === "GET") {
    const sz = s._sitzung;
    if (!sz) return json({ studios: [], wechselMoeglich: false });
    return json({ studios: await studiosFuerWechsel(sz.email, s), email: sz.email, rolle: sz.rolle, wechselMoeglich: true });
  }
  if (bereich === "studio-wechseln" && req.method === "POST") {
    const sz = s._sitzung;
    if (!sz) return json({ error: "Bitte einmal neu einloggen, dann kannst du zwischen deinen Studios wechseln.", code: "neu_einloggen" }, 400);
    const b = await body(req);
    const ziel = await wechselZiel(sz.email, clean(b.studioId, 40));
    if (!ziel) return json({ error: "Für dieses Studio ist deine Adresse nicht (mehr) freigeschaltet.", code: "kein_zugang" }, 403);
    // „Auf allen Geräten abmelden“ im Zielstudio nach dem Login → kein Wechsel mehr mit dieser Sitzung
    const svBekannt = sz.svs?.[ziel.id];
    if (svBekannt !== undefined && svBekannt !== (ziel.sessionVersion || 0)) return json({ error: "In diesem Studio wurden alle Geräte abgemeldet. Bitte logge dich neu ein.", code: "neu_einloggen" }, 403);
    const svs = { ...(sz.svs || {}), [ziel.id]: ziel.sessionVersion || 0 };
    await log("web-studio-gewechselt", { von: s.id, nach: ziel.id });
    return json({ ok: true, studio: { id: ziel.id, firma: ziel.firma } }, 200, { "Set-Cookie": sessionCookie(ziel, { email: sz.email, svs, exp: sz.exp }) });
  }

  if (bereich === "abmelden" && req.method === "POST") {
    // App: nur der Inhaber darf alle Geräte und Browser abmelden (ein Team-Handy würde sonst auch den Inhaber rauswerfen)
    if (s._app && s._app.rolle !== "inhaber") return json({ error: "Nur der Inhaber kann alle Geräte abmelden.", code: "nur_inhaber" }, 403);
    s.sessionVersion = (s.sessionVersion || 0) + 1;
    await saveStudio(s);
    // App-Geräte zusätzlich widerrufen: Token weg UND kein Push mehr an abgemeldete Handys (Sitzungsversion allein ließe den Push-Token stehen)
    await geraeteWiderrufen(s.id, () => true, "alle-abgemeldet");
    return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
  }

  return fail("Nicht gefunden", 404);
});

export const config = { path: ["/api/portal", "/api/portal/*"] };

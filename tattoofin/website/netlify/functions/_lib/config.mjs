// Zentrale Geschäftsdaten und Preise. Werte lassen sich über Umgebungsvariablen in Netlify überschreiben.
const env = (k, d) => (process.env[k] !== undefined && process.env[k] !== "" ? process.env[k] : d);

// Vorschau-Modus (eigene Netlify-Site „tattoofin-vorschau“, Env TF_VORSCHAU=1): eigener Datenspeicher, keine E-Mails,
// kein Tracking und Stripe nur im TEST-Modus. Ohne sk_test_-Schlüssel läuft ein eingebauter Stripe-Nachbau (Simulation).
// Live-Schlüssel werden in der Vorschau grundsätzlich ignoriert.
const VORSCHAU = env("TF_VORSCHAU", "") === "1";
const rohKey = env("STRIPE_SECRET_KEY", "");
const STRIPE_KEY = VORSCHAU ? (rohKey.startsWith("sk_test_") ? rohKey : "") : rohKey;
const rohPk = env("STRIPE_PUBLISHABLE_KEY", "");
const SITE = env("SITE_URL", env("URL", "http://localhost:8888")).replace(/\/$/, "");
// Druckvorlagen des Studio Kits liegen seit 14.11.2026 auf der eigenen Domain (public/druck/kunden/). Der alte Ort bei
// GitHub Pages lieferte 404 und zeigte einen Personennamen in der Adresse → ein altes MATERIALS_URL mit github.io wird ignoriert.
const MATERIALS = env("MATERIALS_URL", "");

export const CFG = {
  siteUrl: SITE,
  vorschau: VORSCHAU,
  // Öffentlicher Stripe-Schlüssel (pk_…) für eingebettete Einrichtung/Auszahlungen (Connect Embedded Components) und
  // das eingebettete Bezahlfeld (Payment Element). Leer = wie bisher: Weiterleitung zu Stripe (Onboarding/Checkout).
  stripePublishableKey: VORSCHAU && !rohPk.startsWith("pk_test_") ? "" : rohPk,

  // Anbieter
  firma: env("FIRMA", "DSX Media Solutions UG (haftungsbeschränkt)"),
  marke: "Tattoofin",
  produkt: "Tattoofin",
  adresse: env("FIRMA_ADRESSE", "Am Weingarten 9, 96117 Memmelsdorf"),
  registergericht: env("FIRMA_REGISTER", "Amtsgericht Bamberg, HRB 12150"),
  ustid: env("FIRMA_USTID", "DE456133925"),
  geschaeftsfuehrer: env("FIRMA_GF", "Domenic Schilling"),
  telefon: env("KONTAKT_TELEFON", "0162 4502375"),
  email: env("KONTAKT_EMAIL", "info@tattoofin.de"),
  gerichtsstand: env("GERICHTSSTAND", "Bamberg"),
  whatsapp: env("KONTAKT_WHATSAPP", "491624502375"),
  videoUrl: env("VIDEO_URL", ""),       // z. B. /assets/werbevideo.mp4 oder YouTube-Datei-URL; leer = Videobereich ausgeblendet
  materialsUrl: MATERIALS && !/github\.io/.test(MATERIALS) ? MATERIALS.replace(/\/?$/, "/") : `${SITE}/druck/kunden/`,

  // E-Mail
  mailFrom: env("MAIL_FROM", "Tattoofin <info@tattoofin.de>"),
  mailReplyTo: env("MAIL_REPLY_TO", ""),
  adminEmail: env("ADMIN_EMAIL", "domenicschilling@gmail.com"),

  // Preise (Cent, netto). Drei Pakete seit 18.10.2026 (Entscheidung Domenic), siehe PAKETE unten.
  // Einmalzahlung (früher „Kauf“ 1.499 € bzw. 1.249 € mit Aktionscode RATENJA – Aktionscode ist abgeschaltet)
  kaufNetto: Number(env("KAUF_NETTO_CENT", 99900)),
  // Monatlich: Abo auf dem DSX-Konto (Stripe Billing), Netto-Cent, Stripe rechnet 19 % USt. drauf (exklusiver Steuersatz).
  // Seit 15.11.2026 (Entscheidung Domenic): gleicher Preis wie in der App, 49,90 € inkl. MwSt. = 4193 netto (+797 USt. = 4990), ohne Gratiszeit.
  // Vorher 4900 (49 € netto). Bestandskunden behalten ihren Preis: er steht je Studio in s.monatNetto und im Stripe-Abo.
  monatNetto: Number(env("MONAT_NETTO_CENT", 4193)),
  // Wochenpreis (Entscheidung Domenic 28.12.2026): NEUE Verträge zahlen 11,50 € pro Woche inkl. MwSt. = 966 netto (+184 USt. = 1150),
  // wöchentlich abgebucht, zum Ende jeder Woche kündbar. Bestehende Studios (Datensatz ohne s.intervall) bleiben monatlich mit s.monatNetto.
  // Stripe rechnet die 19 % exklusiv: 966 × 0,19 = 183,54 → 184 Cent, zusammen 1150 Cent.
  wocheNetto: Number(env("WOCHE_NETTO_CENT", 966)),
  // Intervall für NEUE Bestellungen: "woche" (Standard seit 28.12.2026) oder "monat" (Rückweg: altes Verhalten mit 49,90 € im Monat).
  aboIntervall: env("ABO_INTERVALL", "woche") === "monat" ? "monat" : "woche",
  // Testwoche (Entscheidung Domenic 17.11.2026): Paket Monatlich im Web mit 7 Tagen zum Testen. Karte wird beim Abschluss hinterlegt,
  // die erste Monatszahlung bucht Stripe erst nach der Testwoche ab, außer das Studio kündigt vorher im Studio-Bereich. 0 = keine Testwoche.
  testTage: Math.max(0, Math.min(30, Number(env("TESTWOCHE_TAGE", 7)) || 0)),
  // Ersatzwert für Monatlich-Altdatensätze ohne gespeichertes s.monatNetto (alter Preis 49 € netto); gleicher Wert wie in public/js/app.js und portal.js
  monatNettoAlt: 4900,
  // Einmalzahlung: Nutzungszusage (Anbieter kündigt ordentlich frühestens nach so vielen Jahren ab Inbetriebnahme)
  nutzungJahre: Number(env("NUTZUNG_JAHRE", 5)),
  provisionProzent: Number(env("PROVISION_PROZENT", 10)),
  ustProzent: Number(env("UST_PROZENT", 19)),
  garantieTage: Number(env("GARANTIE_TAGE", 30)),
  setupSupportTage: Number(env("SETUP_SUPPORT_TAGE", 30)),
  rechnungFaelligTage: Number(env("RECHNUNG_FAELLIG_TAGE", 7)),
  minBetragCent: Number(env("MIN_BETRAG_CENT", 5000)),       // kleinster Zahlungslink (50 €)
  maxBetragCent: Number(env("MAX_BETRAG_CENT", 2000000)),    // größter Zahlungslink (20.000 €)
  // Rückbuchungsgebühr von Stripe je Dispute (wird bei Rückbuchungen vom Studio zurückgeholt, bei Gewinn zurückgegeben)
  ruecklastGebuehrCent: Number(env("RUECKLAST_GEBUEHR_CENT", 2000)),
  // Optional: Auszahlung an Provisions-Studios erst nach X Tagen (Puffer für Rückbuchungen). Leer = Stripe-Standard.
  auszahlungTage: env("AUSZAHLUNG_TAGE", ""),
  // 2026-11 (27.10.2026): Rechtsprüfung Kreditrecht (keine Rechtsbehauptung „kein Kreditvermittler“, Klarna im Paket Risikofrei ab 20.11.2026
  // nicht mehr, Hinweis „Achtung! Kreditaufnahme kostet Geld.“ in der Studio-Werbung). Ältere Fassungen (archiviert, nie rückwirkend ändern):
  // /vertrag-2026-10d.html, /vertrag-2026-10c.html, /vertrag-2026-10b.html
  // 2026-12 (02.11.2026): Software zum festen Preis, Vergütung unabhängig von der Zahlart, keine Mitwirkung an Krediten, KMU-Bestätigung (Rechtsprüfung 01.11.2026, U8). Archiv zusätzlich /vertrag-2026-11.html
  // 2026-12b (14.11.2026): neuer § 13 „Abschluss über die Tattoofin-App (Apple)“ (Abo per In-App-Kauf), App-Ansicht ohne Web-Preis. Archiv /vertrag-2026-12.html
  // 2026-12c (15.11.2026): Paket Monatlich auf der Website 49,90 € inkl. USt. (41,93 € netto), Bestandskunden behalten ihren Preis. Archiv /vertrag-2026-12b.html
  // 2026-12d (Entscheidung Domenic 15.11.2026, gilt ab dem Deploy): ohne QR-Aufsteller aus Holz; der digitale QR-Code und die Druckvorlagen
  // (Fensteraufkleber, Flyer) bleiben. Archiv /vertrag-2026-12c.html (dort § 2 Abs. 3 Aufsteller, gilt für Abschlüsse bis zur Veröffentlichung
  // von 2026-12d; wer bis dahin mit 12c abschließt, steht über vertrag.aufsteller in der Admin-Box „QR-Aufsteller (alt)“)
  // 2026-12e (Prüfung 16.11.2026, gilt ab dem Deploy): Kundenangaben „Firma, Name, E-Mail“ in der Online-Bestellung, Anschrift aus Studio-Bereich
  // bzw. Stripe-Konto; Vertragsschluss mit Knopf „Weiter zur Zahlung“, Korrektur direkt im Formular (kein Zurück-Knopf mehr). Archiv /vertrag-2026-12d.html
  // 2026-12f (Entscheidung Domenic 17.11.2026, gilt ab dem Deploy): Testwoche im Paket Monatlich (7 Tage ohne Vergütung, Zahlungsmittel wird
  // hinterlegt, erste Monatszahlung nach der Testwoche; Kündigung in der Testwoche → keine Kosten). Archiv /vertrag-2026-12e.html
  // 2026-12g (Entscheidung Domenic 30.11.2026, gilt ab dem Deploy): § 5 Abs. 3 Sofort-Sperre bei unbezahltem Abo (statt 7 Tage Ankündigung),
  // Information in Textform, Sperre endet von selbst nach Zahlungseingang. Bestandsstudios behalten ihre Fassung (s.vertrag.version) und damit
  // die 7 Tage (aboSperrFristTage). Archiv /vertrag-2026-12f.html. Neue Fassungen auch in VERTRAG_FASSUNGEN eintragen.
  // 2026-12h (Entscheidung Domenic 25.12.2026, wartet auf sein OK, gilt ab dem Deploy): nur § 5 Abs. 5 Testzeitraum ohne Zahlungsmittel;
  // weitermachen nur mit Zahlungsmittel vor Ablauf, sonst endet der Vertrag ohne Kosten. Archiv /vertrag-2026-12g.html
  // 2026-12i (Entscheidung Domenic 28.12.2026, gilt ab Freischaltung): Paket für neue Verträge 11,50 € pro Woche inkl. USt. (9,66 € netto),
  // wöchentlich im Voraus, Kündigung zum Ende der laufenden Woche. Bestandsverträge mit Monatspreis gelten unverändert. Archiv /vertrag-2026-12h.html
  // Rückweg ABO_INTERVALL=monat: wieder Fassung 2026-12h (Monatspreis), damit Vertrag und Abo zusammenpassen (Link dann /vertrag-2026-12h.html)
  get vertragVersion() { return this.aboIntervall === "woche" ? "2026-12i" : "2026-12h"; },
  get vertragUrl() { return this.aboIntervall === "woche" ? "/vertrag.html" : "/vertrag-2026-12h.html"; },
  // Blatt „Deine rechtliche Lage“ und Leistungsbestätigung: Version bei inhaltlichen Änderungen hochzählen (wird mit der Zustimmung gespeichert)
  // rechtVersion bleibt bewusst 2026-12: Mit dem Aufsteller wurde nur ein Beispiel aus der Aufzählung „Das gilt auch für …“ gestrichen
  // (jetzt „alles, was du ausdruckst“), die Klarna-Pflicht selbst ist unverändert. Keine inhaltliche Änderung, keine neue Bestätigung nötig.
  rechtVersion: "2026-12",
  bestaetigungVersion: "2026-10b",
  // Zahlarten im Checkout. Bewusst ohne SEPA-Lastschrift: Die kann der Kunde 8 Wochen lang ohne Grund zurückbuchen.
  zahlarten: env("ZAHLARTEN", "card,klarna").split(",").map((x) => x.trim()).filter(Boolean),
};

// Wortlaut des einen Häkchens auf /start (seit 16.11.2026), wird beim Abschluss in s.vertrag.bestaetigung mitgespeichert (Nachweis, welcher Satz
// bestätigt wurde). Muss mit dem Text von label.anm-check in public/start.html übereinstimmen (Prüfung in dev/e2e.mjs). Bei Änderung Version hochzählen.
export const HAEKCHEN = { version: "v1", text: "Ich melde mein Studio als Unternehmer an (weniger als 250 Mitarbeitende) und akzeptiere den Vertrag und den AVV." };
// Seit 28.11.2026 ohne Häkchen (Domenic 27.11.2026: Zustimmung per Klick auf den Knopf). Wortlaut des Satzes direkt über dem Knopf auf /start
// (#anm-zustimmung), wird beim Abschluss in s.vertrag.bestaetigung gespeichert. Muss mit public/start.html übereinstimmen (Prüfung in dev/e2e.mjs).
export const ZUSTIMMUNG_KNOPF = { version: "v2", text: "Mit Klick auf den Knopf meldest du dein Studio als Unternehmer an (weniger als 250 Mitarbeitende) und akzeptierst den Vertrag und den AVV." };
// Bei der Einladung mit Gratismonat (start.html?einladung=…, 03.12.2026) zusätzlich die Sondervereinbarung direkt darüber. Muss mit public/js/start.js
// (EINLADUNG_ZUSTIMMUNG) übereinstimmen (Prüfung in dev/gratismonat-test.mjs).
export const ZUSTIMMUNG_KNOPF_EINLADUNG = { version: "v2-einladung", text: "Mit Klick auf den Knopf meldest du dein Studio als Unternehmer an (weniger als 250 Mitarbeitende) und akzeptierst den Vertrag, den AVV und die Sondervereinbarung oben." };

export const SECRETS = {
  stripeKey: STRIPE_KEY,
  stripeWebhookSecret: env("STRIPE_WEBHOOK_SECRET", ""),
  stripeConnectWebhookSecret: env("STRIPE_CONNECT_WEBHOOK_SECRET", ""),
  stripeApiBase: env("STRIPE_API_BASE", "https://api.stripe.com"),
  sessionSecret: env("SESSION_SECRET", "dev-secret-bitte-in-netlify-setzen"),
  adminToken: env("ADMIN_TOKEN", ""),
};

// ---------------------------------------------------------------------------------------------------------------------
// Klarna im Plattform-Modell (Rechtsprüfung 27.10.2026, Entscheidung Inhaber): Ab 20.11.2026 gilt in Deutschland das neue
// Verbraucherkreditrecht (Klarna-Raten = Verbraucherkredit). Klarna gibt es dann nur noch dort, wo das Geld der Kunden NICHT
// über das Plattformkonto von Tattoofin läuft:
//   Monatlich / Einmalzahlung / Einladung = Standard-Konto des Studios (Direct Charge)  → Klarna bleibt
//   Risikofrei = Destination Charge über das Plattformkonto                              → Klarna endet am Stichtag
// Ausnahme: RISIKOFREI_DIRECT=1 (Risikofrei als Direct Charge auf dem Studio-Konto, Standard AUS) → Klarna bleibt auch dort.
// Steuerung zentral hier:  KLARNA_PLATTFORM_BIS=2026-11-20  (Datum, ab 00:00 Uhr deutscher Zeit ohne Klarna)
//                          KLARNA_PLATTFORM_BIS=nie         (Schalter aus: Klarna bleibt für alle Pakete)
// Zeit-Override nur für Tests: TF_JETZT=2026-11-20T00:00:00+01:00
export const KLARNA_PLATTFORM_BIS_STANDARD = "2026-11-20";
// Mitternacht (00:00) eines Kalendertags „JJJJ-MM-TT“ in Europe/Berlin als Zeitpunkt (ms seit 1970), Sommer-/Winterzeit-fest
export function berlinMitternacht(tag) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tag || "").trim());
  if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const versatz = (t) => { const g = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, +x.value])); return Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute, g.second) - t; };
  let t = utc - versatz(utc);
  t = utc - versatz(t);
  return t;
}
// Stichtag als Zeitpunkt (ms) oder null (= nie). Wird bei jedem Aufruf gelesen, damit Umgebungsvariable und Tests wirken.
export function klarnaPlattformStichtag() {
  const e = process.env.KLARNA_PLATTFORM_BIS;
  const roh = String(e === undefined || e === "" ? KLARNA_PLATTFORM_BIS_STANDARD : e).trim().toLowerCase();
  if (["nie", "aus", "0", "off", "false"].includes(roh)) return null;
  return berlinMitternacht(roh) ?? berlinMitternacht(KLARNA_PLATTFORM_BIS_STANDARD);
}
export const jetzt = () => { const o = process.env.TF_JETZT; const d = o ? new Date(o) : null; return d && !isNaN(d) ? d : new Date(); };
// Risikofrei als Direct Charge (Geld läuft nie über das Plattformkonto). Zwei Wege:
//   global:    RISIKOFREI_DIRECT=1 (alle Risikofrei-Studios, Standard AUS, nur nach Stripe-Test aktivieren)
//   je Studio: studio.risikofreiDirect === true (Admin-PATCH, z. B. Chic Tattoo Augsburg, Domenic 27.11.2026). Wirkt für dieses eine Studio
//              genau wie der globale Schalter; alle anderen Studios bleiben unverändert.
export const risikofreiDirectGlobal = () => ["1", "an", "true", "ja"].includes(String(process.env.RISIKOFREI_DIRECT || "").trim().toLowerCase());
export const risikofreiDirect = (s = null) => risikofreiDirectGlobal() || s?.risikofreiDirect === true;
// Ist Klarna im Plattform-Modell zu diesem Zeitpunkt abgeschaltet? (Direct-Schalter an, global oder für dieses Studio → nie)
// Ohne Studio (öffentliche Konfiguration) zählt nur der globale Schalter.
export function klarnaPlattformAus(zeit = jetzt(), s = null) {
  if (risikofreiDirect(s)) return false;
  const st = klarnaPlattformStichtag();
  return st !== null && new Date(zeit).getTime() >= st;
}

// Simulation statt echtem Stripe: nur in der Vorschau ohne Test-Schlüssel
export const SIMULATION = VORSCHAU && !STRIPE_KEY;
// Eingebettete Stripe-Bausteine/Bezahlfeld als Simulation zeigen (Vorschau ohne Schlüssel oder lokaler Stripe-Nachbau)
const LOKALER_NACHBAU = /^http:\/\/localhost:\d+$/.test(env("STRIPE_API_BASE", ""));
export const BAUSTEINE_SIMULIERT = SIMULATION || LOKALER_NACHBAU;

// Drei Pakete (seit 18.10.2026, Entscheidung Domenic). „modell“ steuert die Zahlungsabwicklung:
//   provision = Tattoofin kassiert als Plattform (Express-Verhalten, Destination Charge, Provision wird einbehalten)
//   kauf      = eigenes Stripe-Konto des Studios (Standard, Direct Charge), 0 % Provision, Gebühren zahlt das Studio an Stripe
// „zahlart“ beim Abschluss: provision (nichts zu zahlen) | abo (Monatlich, Stripe-Billing-Abo auf dem DSX-Konto) |
//   sofort/rechnung (Einmalzahlung) | geschenk (Admin-Einladung, eigenes Konto, 0 €, alt) | gratismonat (Einladung mit Gratismonat, siehe unten)
export const PAKETE = {
  risikofrei: { id: "risikofrei", name: "Risikofrei", modell: "provision", einrichtungNetto: 0, einmalNetto: 0, monatNetto: 0, provisionProzent: CFG.provisionProzent },
  monatlich: { id: "monatlich", name: "Monatlich", modell: "kauf", einrichtungNetto: 0, einmalNetto: 0, monatNetto: CFG.monatNetto, provisionProzent: 0, empfohlen: true },
  einmal: { id: "einmal", name: "Einmalzahlung", modell: "kauf", einrichtungNetto: CFG.kaufNetto, einmalNetto: CFG.kaufNetto, monatNetto: 0, provisionProzent: 0 },
  // Seit 14.11.2026: Anmeldung in der iPhone-App, Abo per Apple-In-App-Kauf (StoreKit 2). Nie im Web wählbar (paketNeuWaehlbar), kein Preis hier:
  // Den Preis setzt Domenic in App Store Connect, gespeichert wird nur, was Apple im signierten Kauf meldet (s.apple.preisMilli/waehrung).
  app: { id: "app", name: "Monatlich (App Store)", modell: "kauf", einrichtungNetto: 0, einmalNetto: 0, monatNetto: 0, provisionProzent: 0, nurApp: true },
};
// Seit 26.10.2026 (Entscheidung Domenic): Paket Risikofrei ist für NEUE Anmeldungen geschlossen. Bestandsstudios (Antisocial Ink, Chic Tattoo Augsburg,
// Santo Tattoo Dachau, Color Lab, Different tattoo Mudersbach) laufen unverändert weiter: Das Paket bleibt in PAKETE (paketVon, Abrechnung, Webhooks,
// Mails, Klarna-Stichtag). RISIKOFREI_NEU=1 öffnet die Anmeldung wieder (Notschalter und Test der Bestandsabläufe, Standard AUS).
export const risikofreiNeuErlaubt = () => ["1", "an", "true", "ja"].includes(String(process.env.RISIKOFREI_NEU || "").trim().toLowerCase());
// Seit 02.11.2026 (Entscheidung Domenic): Es gibt für neue Anmeldungen nur noch einen Preis, Monatlich. Einmalzahlung bleibt im Code für den Notschalter EINMAL_NEU=1.
export const einmalNeuErlaubt = () => ["1", "an", "true", "ja"].includes(String(process.env.EINMAL_NEU || "").trim().toLowerCase());
export const paketNeuWaehlbar = (id) => Boolean(PAKETE[id]) && !PAKETE[id].nurApp && (id !== "risikofrei" || risikofreiNeuErlaubt()) && (id !== "einmal" || einmalNeuErlaubt());
// Studio zahlt sein Tattoofin-Abo über Apple (Anmeldung in der App)
export const istApple = (s) => s?.abrechnung === "apple";

// ---------------------------------------------------------------------------------------------------------------------
// Apple-Abo (In-App-Kauf, StoreKit 2). Werte bei jedem Aufruf aus der Umgebung (Tests setzen sie zur Laufzeit).
//   APPLE_BUNDLE_ID (de.tattoofin.app) · APPLE_PRODUKT_ID (de.tattoofin.app.abo.monatlich) · APPLE_APP_ID (optional, numerische App-ID;
//   gesetzt → muss bei Production-Benachrichtigungen passen) · APPLE_SANDBOX_STRIPE=1 (Stripe-Einrichtung auch für Sandbox-/TestFlight-Käufe, Standard AUS)
//   Nur lokal (nurLokal()): APPLE_XCODE_TEST=1 (StoreKit-Testkäufe aus Xcode annehmen), APPLE_TEST_ROOT_PEM (Test-Wurzel statt Apple Root CA - G3)
export const APPLE_PRODUKT_ID_STANDARD = "de.tattoofin.app.abo.monatlich";
const anSchalter = (v) => ["1", "an", "true", "ja"].includes(String(v || "").trim().toLowerCase());
export function appleCfg() {
  return {
    bundleId: env("APPLE_BUNDLE_ID", "de.tattoofin.app"),
    produktId: env("APPLE_PRODUKT_ID", APPLE_PRODUKT_ID_STANDARD),
    appId: env("APPLE_APP_ID", ""),
    sandboxStripe: anSchalter(process.env.APPLE_SANDBOX_STRIPE),
  };
}
// Testkauf (Apple-Sandbox/TestFlight, auch App Review) ohne Stripe-Einrichtung: Die Kasse läuft im Testmodus wie das Demo-Studio
// (Zahlungslinks anlegen, „Testzahlung auslösen“), Kunden können nie wirklich bezahlen (pay.mjs → 409), keine Gutschein-Mails.
// So schaltet der Kauf für den Prüfer sichtbar etwas frei (Apple 2.1, 3.1.1), und ein kostenloser Testkauf öffnet nie eine echte Kasse.
export const sandboxKasse = (s) => istApple(s) && s?.sandbox === true && !appleCfg().sandboxStripe;
export const testKasse = (s) => Boolean(s?.demo) || sandboxKasse(s);

// ---------------------------------------------------------------------------------------------------------------------
// Abo-Sperre (Entscheidung Domenic 30.11.2026): Studio mit UNBEZAHLTEM Tattoofin-Abo (Paket Monatlich über Stripe) wird gesperrt.
// Gesetzt/aufgehoben wird die Sperre nur vom Server (_lib/abo-sperre.mjs: Webhook, täglicher Abgleich, Admin). Hier nur reine Regeln
// (keine Importe), damit domain.mjs, auth.mjs und app-code.mjs sie ohne Kreis-Importe nutzen.
//   s.aboSperre   = { seit, grund, subscriptionId, invoiceId, rechnungUrl, quelle }   (vom Server gesetzt)
//   s.aboAusnahme = { am, durch, grund }   Hand-Freischaltung durch den Admin: gilt, bis der Admin sie wieder aufhebt
// Nie betroffen: Apple-Studios (eigene Sperre über das Apple-Abo), Demo-/Prüf-Studios (s.demo), Testkassen (Apple-Sandbox), Studios ohne eigenes
// Stripe-Abo (Provision/Risikofrei, Einmalzahlung, Geschenk/Einladung, TFM/LA-Shops, Chic, Color Lab, Santo …).
// Text der App bei gesperrtem Zugang (Domenics Wortlaut + reine Kontaktadresse, kein Bezahl-Hinweis, Apple 3.1.1). Die Adresse braucht das
// Studio, um Tattoofin zu erreichen, z. B. für Löschwünsche (in der App kommt es bei Sperre nicht mehr bis „Konto löschen“).
export const ZUGANG_GESPERRT_TEXT = `Dein Zugang ist gesperrt. Bitte melde dich bei Tattoofin: ${CFG.email}`;
export const LAUFENDE_STATUS = ["einrichtung", "live", "gekuendigt"];
export function aboPflichtig(s) {
  return Boolean(s && !istApple(s) && !s.demo && !testKasse(s) && s.zahlart !== "geschenk" && s.zahlart !== "gratismonat" && s.stripe?.subscriptionId
    && (s.paket === "monatlich" || s.zahlart === "abo"));
}
// Ankündigungsfrist je Studio nach seiner Vertragsfassung (s.vertrag.version):
//   bis 2026-12f (§ 5 Abs. 3 alt): Sperre nur nach Ankündigung in Textform mit 7 Tagen Frist → s.aboSperre.ab = Zeitpunkt, ab dem sie gilt
//     (Domenic 30.11.2026 „B“). Gilt auch ohne bzw. mit unbekannter Fassung. Bestandsverträge lassen sich nicht einseitig ändern (§ 11, § 14).
//   ab 2026-12g (§ 5 Abs. 3 neu, Domenic 30.11.2026 „neu machen“): sofort sperren, Information in Textform (Mail mit Sperr-Satz).
// TF_ABO_SPERRFRIST_TAGE überschreibt das für alle Studios, wenn gesetzt (0 = sofort, z. B. in den Tests). Wird bei jedem Aufruf gelesen.
// Admin-Sperren gelten immer sofort.
export const ABO_SPERRFRIST_STANDARD = 7;
// Alle Vertragsfassungen in zeitlicher Reihenfolge (nicht per Text vergleichen). Neue Fassung hier anhängen (Test in dev/betrieb.mjs prüft das).
export const VERTRAG_FASSUNGEN = ["2026-10b", "2026-10c", "2026-10d", "2026-11", "2026-12", "2026-12b", "2026-12c", "2026-12d", "2026-12e", "2026-12f", "2026-12g", "2026-12h", "2026-12i"];
export const VERTRAG_SOFORT_SPERRE_AB = "2026-12g";
// Gilt für die Fassung v mindestens die Fassung ab? Unbekannte oder fehlende Fassung → false.
export function vertragMindestens(v, ab) {
  const i = VERTRAG_FASSUNGEN.indexOf(String(v || "")), j = VERTRAG_FASSUNGEN.indexOf(ab);
  return i >= 0 && j >= 0 && i >= j;
}
export function aboSperrFristTage(s = null) {
  const roh = String(process.env.TF_ABO_SPERRFRIST_TAGE ?? "").trim();
  if (roh !== "") {
    const n = Number(roh);
    if (Number.isFinite(n)) return n > 0 ? Math.min(n, 60) : 0;
  }
  return vertragMindestens(s?.vertrag?.version, VERTRAG_SOFORT_SPERRE_AB) ? 0 : ABO_SPERRFRIST_STANDARD;
}
// Zeitpunkt, ab dem eine angekündigte Sperre gilt: 00:00 Uhr deutscher Zeit nach dem letzten vollen Fristtag.
// Ankündigung am 30.11. (egal welche Uhrzeit), 7 Tage → zahlen bis einschließlich 07.12., gesperrt ab 08.12. 00:00 Uhr.
export function aboSperrStichtag(seitIso, tage) {
  const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(seitIso));
  const [j, m, d] = tag.split("-").map(Number);
  const ziel = new Date(Date.UTC(j, m - 1, d + (Number(tage) || 0) + 1)).toISOString().slice(0, 10);
  return new Date(berlinMitternacht(ziel)).toISOString();
}
// Letzter Tag, an dem noch bezahlt werden kann (für Texte): der Kalendertag vor dem Stichtag
export const aboSperrLetzterTag = (abIso) => new Date(Date.parse(abIso) - 1000).toISOString();
// Sperre gesetzt, aber noch in der Ankündigungsfrist?
export const aboSperreAngekuendigt = (s) => Boolean(s?.aboSperre?.seit && s.aboSperre.ab && Date.parse(s.aboSperre.ab) > jetzt().getTime());
// Testwoche ohne Karte zu Ende (Entscheidung Domenic 26.12.2026: „wichtig ist dass es automatisch sperrt nach 7 tagen“): Das Studio wird mit
// der vorhandenen Abo-Sperre gesperrt (Grund TESTENDE_GRUND, sofort, ohne Ankündigungsfrist). Anmelden geht weiter, im Studio-Bereich steht
// nur der Hinweis mit dem Knopf „Karte hinterlegen und weitermachen“ (neues Abo). Mit dem neuen Abo endet die Sperre sofort (domain.neustartAbschliessen).
export const TESTENDE_GRUND = "testende_ohne_karte";
export const testendeGesperrt = (s) => Boolean(s?.aboSperre?.seit && s.aboSperre.grund === TESTENDE_GRUND);
export const aboGesperrt = (s) => aboPflichtig(s) && Boolean(s.aboSperre?.seit) && !aboSperreAngekuendigt(s) && !s.aboAusnahme && LAUFENDE_STATUS.includes(s.status);
// Warum ein Studio von der Abo-Sperre nicht betroffen ist (Bestandsliste, Admin)
export function aboNichtBetroffenGrund(s) {
  if (!s) return "kein Studio";
  if (istApple(s)) return "Apple-Abo (eigene Sperre über Apple)";
  if (s.demo) return "Demo-/Prüf-Studio";
  if (testKasse(s)) return "Testkasse (Apple-Sandbox)";
  if (s.zahlart === "geschenk") return "Einladung/Geschenk (kein Abo)";
  if (s.zahlart === "gratismonat") return "Einladung Gratismonat (kein Abo)";
  if (!(s.paket === "monatlich" || s.zahlart === "abo")) return `kein Abo (Paket ${s.paket || s.modell || "?"})`;
  if (!s.stripe?.subscriptionId) return "Paket Monatlich ohne Stripe-Abo";
  return "";
}
// Text für Endkunden, wenn ein Studio gerade keine Zahlungen annimmt (verrät keinen Grund)
export const endkundeZuText = (firma) => `Bei ${String(firma || "").trim() || "diesem Studio"} ist die Online-Zahlung derzeit nicht möglich. Bitte wende dich direkt an das Studio.`;
// Lokal-Wächter (wie der feste App-Code): nur http://localhost, nicht in der Vorschau, nicht auf Netlify
export const nurLokal = ({ siteUrl = CFG.siteUrl, vorschau = CFG.vorschau, netlify = process.env.NETLIFY } = {}) =>
  /^http:\/\/localhost:\d+$/.test(siteUrl) && !vorschau && !netlify;
let testSchalterGemeldet = false;
// Test-Schalter für die JWS-Prüfung. Außerhalb von localhost werden sie ignoriert (einmal protokolliert).
export function appleTestSchalter(ort) {
  const xcode = anSchalter(process.env.APPLE_XCODE_TEST), root = String(process.env.APPLE_TEST_ROOT_PEM || "").trim();
  if (!nurLokal(ort)) {
    if ((xcode || root) && !testSchalterGemeldet) { testSchalterGemeldet = true; console.warn("[apple] APPLE_XCODE_TEST/APPLE_TEST_ROOT_PEM gelten nur lokal und werden ignoriert"); }
    return { xcode: false, testRootPem: null };
  }
  return { xcode, testRootPem: root || null };
}
// ---------------------------------------------------------------------------------------------------------------------
// Abo-Intervall je Studio (seit 28.12.2026). s.intervall === "woche" → Wochenpreis (s.wocheNetto), sonst (auch ohne Feld) Monat (s.monatNetto).
// Neue Bestellungen bekommen CFG.aboIntervall. Die interne Paket-ID bleibt „monatlich“, nur die Anzeige heißt bei Wochen-Studios „Wöchentlich“.
const bruttoCent = (n) => Math.round(n * (100 + CFG.ustProzent) / 100);
const eurText = (cent) => (cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
export const aboIntervall = (s) => (s?.intervall === "woche" ? "woche" : "monat");
// Netto-Cent je Abbuchung eines Studios. fallbackMonat: Ersatz für Monats-Altdatensätze ohne s.monatNetto (je Stelle wie bisher)
export const aboNetto = (s, fallbackMonat = CFG.monatNetto) => (aboIntervall(s) === "woche" ? Number(s.wocheNetto) || CFG.wocheNetto : s?.monatNetto || fallbackMonat);
// Für neue Bestellungen (Anmeldung, Gratismonat „weiter“): Intervall + Preis + gespeicherte Felder
export const neuIntervall = () => CFG.aboIntervall;
export const neuNetto = () => (CFG.aboIntervall === "woche" ? CFG.wocheNetto : CFG.monatNetto);
export const neueAboFelder = () => (CFG.aboIntervall === "woche" ? { intervall: "woche", wocheNetto: CFG.wocheNetto, monatNetto: null } : { monatNetto: CFG.monatNetto });
// Vertragsfassung je tatsächlichem Abo-Intervall (Prüfung 28.12.2026): Woche → 2026-12i (/vertrag.html), Monat → 2026-12h (/vertrag-2026-12h.html).
// Gilt für jede neue Bestellung mit Abo (Anmeldung, Gratismonat „weiter“, Bestandsangebot), unabhängig vom globalen Schalter ABO_INTERVALL.
export const VERTRAG_WOCHE = { version: "2026-12i", url: "/vertrag.html" };
export const VERTRAG_MONAT = { version: "2026-12h", url: "/vertrag-2026-12h.html" };
export const vertragFuer = (intervall) => (intervall === "woche" ? VERTRAG_WOCHE : VERTRAG_MONAT);
// Link zur Fassung, die ein Studio abgeschlossen hat: 2026-12h → Archiv, alles andere wie vor dem Umbau /vertrag.html
export const vertragUrlVon = (s) => (s?.vertrag?.version === VERTRAG_MONAT.version ? VERTRAG_MONAT.url : "/vertrag.html");
export const stripeIntervall = (intervall) => (intervall === "woche" ? "week" : "month");
// Zahlarten der Stripe-Kasse fürs Abo (Zentrale 28.12.2026): Wochen-Abos NUR Karte (Apple Pay / Google Pay laufen als Karte), kein SEPA,
// weil eine SEPA-Lastschrift erst Tage später scheitern kann und die Woche dann schon vorbei ist. Bestand (Monat) unverändert: alles außer Klarna.
export const aboZahlarten = (s) => (aboIntervall(s) === "woche" ? { payment_method_types: ["card"] } : { excluded_payment_method_types: ["klarna"] });
// Pseudo-Studio für Texte zu neuen Bestellungen: aboText(NEU) usw.
export const neuStudio = () => ({ ...neueAboFelder() });
// Einladung mit Gratismonat: Weitermachen zu dem Preis, den die angenommene Sondervereinbarung nennt (Prüfung 28.12.2026).
// gratismonat-v3 (ab dem Wochenpreis) → Woche; v2 und älter (Text „49,90 € im Monat, monatlich kündbar“) → Monat mit CFG.monatNetto.
export const GRATIS_WOCHE_VERSION = "gratismonat-v3";
export const gratisAboFelder = (s) => (s?.gratismonat?.sondervereinbarung === GRATIS_WOCHE_VERSION
  ? { intervall: "woche", wocheNetto: CFG.wocheNetto, monatNetto: null } : { monatNetto: CFG.monatNetto });
export const gratisStudio = (s) => ({ paket: "monatlich", ...gratisAboFelder(s) });
// Texte (alle Stellen gleich, Domenic 28.12.2026): groß inkl. MwSt., netto klein dahinter, beim Wochenpreis die ehrliche Monatsrechnung dazu
export const aboPreisKurz = (s, fallbackMonat) => `${eurText(bruttoCent(aboNetto(s, fallbackMonat)))} ${aboIntervall(s) === "woche" ? "pro Woche" : "im Monat"}`;
// „rund 50 €“ = Wochenbrutto × 52 / 12, auf ganze Euro gerundet
export const rundMonatText = (s) => `rund ${Math.round(bruttoCent(aboNetto(s)) * 52 / 12 / 100)} € im Monat, wöchentlich abgebucht`;
// fallbackMonat: Ersatzwert für Monats-Altdatensätze ohne s.monatNetto (Studio-Ansicht/Admin/Mails: CFG.monatNettoAlt = 4900)
export const aboPreisText = (s, { netto = true, rund = true, fallbackMonat } = {}) => aboIntervall(s) === "woche"
  ? `${aboPreisKurz(s)} inkl. MwSt.${netto ? ` (${eurText(aboNetto(s))} netto)` : ""}${rund ? `, ${rundMonatText(s)}` : ""}`
  : `${aboPreisKurz(s, fallbackMonat)} inkl. MwSt.${netto ? ` (${eurText(aboNetto(s, fallbackMonat))} netto)` : ""}`;
export const aboKuendbar = (s) => (aboIntervall(s) === "woche" ? "wöchentlich kündbar" : "monatlich kündbar");
export const aboZahlungWort = (s) => (aboIntervall(s) === "woche" ? "Wochenzahlung" : "Monatszahlung");
export const aboZeitraumWort = (s) => (aboIntervall(s) === "woche" ? "Woche" : "Monat");
export const aboPaketName = (s) => (aboIntervall(s) === "woche" ? "Wöchentlich" : "Monatlich");
export const aboBrutto = (s, fallbackMonat) => bruttoCent(aboNetto(s, fallbackMonat));
// Monatsumsatz (netto, Cent) eines Abos für die Admin-Summe: Woche × 52 / 12
export const aboMonatsNetto = (s, fallbackMonat = CFG.monatNettoAlt) => (aboIntervall(s) === "woche" ? Math.round(aboNetto(s) * 52 / 12) : s?.monatNetto || fallbackMonat);
export const PAKETE_NEU_TEXT = `Dieses Paket gibt es für neue Anmeldungen nicht mehr. Tattoofin kostet jetzt ${aboPreisText(neuStudio(), { netto: false, rund: false })}`.replace(/\.?$/, ".");
// URL-/Formular-Aliase: ?modell=provision → Risikofrei, ?modell=kauf → Einmalzahlung (auch alte Vorschau-Namen start/profi)
export const PAKET_ALIAS = { provision: "risikofrei", kauf: "einmal", risikofrei: "risikofrei", monatlich: "monatlich", einmal: "einmal", einmalzahlung: "einmal", start: "risikofrei", profi: "einmal" };
// Paket eines Studios. Ältere Datensätze ohne „paket“: provision → Risikofrei, kauf → Einmalzahlung (Altvertrag „Kauf“).
export function paketVon(s) {
  if (s?.zahlart === "gratismonat") return { id: "gratismonat", name: "Gratismonat (Einladung)", modell: "kauf", einrichtungNetto: 0, einmalNetto: 0, monatNetto: 0, provisionProzent: 0 };
  if (s?.zahlart === "geschenk") return { id: "geschenk", name: s.sonderkondition || "Geschenk (eigenes Konto)", modell: "kauf", einrichtungNetto: 0, einmalNetto: 0, monatNetto: 0, provisionProzent: 0 };
  // Wochen-Studios (seit 28.12.2026): gleiche Paket-ID „monatlich“, nur Anzeige-Name und Preis je Woche
  if (s?.paket === "monatlich" && aboIntervall(s) === "woche") return { ...PAKETE.monatlich, name: "Wöchentlich", monatNetto: 0, wocheNetto: aboNetto(s), intervall: "woche" };
  return PAKETE[s?.paket] || (s?.modell === "kauf" ? PAKETE.einmal : PAKETE.risikofrei);
}

// Provisionssatz eines Studios in Prozent (0 bei Kauf/Profi)
// provisionFreiBis (YYYY-MM-DD, Admin-PATCH): Tattoofin gratis bis zu diesem Tag (Ende des Tages in Berlin), z. B. Chic Tattoo Augsburg bis
// 31.12.2026 (Domenic 25.11.2026). Gilt für Zahlungen, deren Kasse in dieser Zeit entsteht (die Gebühr wird beim Anlegen der Kasse festgelegt).
export const provisionFrei = (s, zeit = jetzt()) => Boolean(s?.provisionFreiBis) && /^\d{4}-\d{2}-\d{2}$/.test(s.provisionFreiBis)
  && zeit.getTime() <= new Date(`${s.provisionFreiBis}T23:59:59+01:00`).getTime();
export function provisionSatz(s) {
  if (!s || s.modell !== "provision") return 0;
  if (provisionFrei(s)) return 0;
  return Number(s.provisionProzent ?? paketVon(s).provisionProzent ?? CFG.provisionProzent);
}

// Provision: X % vom Zahlbetrag, alles inklusive (Gebühren der Zahlungsanbieter und USt. sind enthalten).
// Beispiel Risikofrei: Kunde zahlt 3.000 € → 300 € Tattoofin (252,10 € netto + 47,90 € USt.) → 2.700 € gehen an das Studio.
// Zweites Argument: Studio-Datensatz (bevorzugt) oder – für alte Aufrufe – das Modell als Text.
export function plattformgebuehr(betragCent, studioOderModell) {
  const prozent = typeof studioOderModell === "string"
    ? (studioOderModell === "provision" ? CFG.provisionProzent : 0)
    : provisionSatz(studioOderModell);
  if (!prozent) return { nettoCent: 0, bruttoCent: 0 };
  const bruttoCent = Math.round(betragCent * prozent / 100);
  return { nettoCent: netto(bruttoCent), bruttoCent };
}
export const netto = (bruttoCent) => Math.round(bruttoCent * 100 / (100 + CFG.ustProzent));

// Öffentlich sichtbare Werte für die Website (/api/config)
export function publicConfig() {
  const c = CFG;
  return {
    produkt: c.produkt, marke: c.marke, firma: c.firma, adresse: c.adresse, registergericht: c.registergericht,
    ustid: c.ustid, geschaeftsfuehrer: c.geschaeftsfuehrer, telefon: c.telefon, email: c.email,
    gerichtsstand: c.gerichtsstand, whatsapp: c.whatsapp, videoUrl: c.videoUrl,
    kaufNetto: c.kaufNetto, monatNetto: c.monatNetto, wocheNetto: c.wocheNetto, aboIntervall: c.aboIntervall, testTage: c.testTage, nutzungJahre: c.nutzungJahre,
    // Paket „monatlich“ trägt für neue Bestellungen das aktuelle Intervall (seit 28.12.2026 Woche): name „Wöchentlich“, wocheNetto, intervall
    pakete: Object.values(PAKETE).filter((x) => paketNeuWaehlbar(x.id)).map(({ id, name, modell, einmalNetto, monatNetto, provisionProzent, empfohlen }) => ({ id, name, modell, einmalNetto, monatNetto, provisionProzent, empfohlen: Boolean(empfohlen),
      ...(id === "monatlich" && c.aboIntervall === "woche" ? { name: "Wöchentlich", monatNetto: 0, wocheNetto: c.wocheNetto, intervall: "woche" } : id === "monatlich" ? { intervall: "monat" } : {}) })),
    provisionProzent: c.provisionProzent, ustProzent: c.ustProzent, garantieTage: c.garantieTage,
    setupSupportTage: c.setupSupportTage, vertragVersion: c.vertragVersion, vertragUrl: c.vertragUrl,
    minBetragCent: c.minBetragCent, maxBetragCent: c.maxBetragCent,
    stripeAktiv: Boolean(SECRETS.stripeKey) || SIMULATION, vorschau: c.vorschau, simulation: BAUSTEINE_SIMULIERT,
    ruecklastGebuehrCent: c.ruecklastGebuehrCent, rechtVersion: c.rechtVersion,
    // Klarna im Paket Risikofrei: Zeitpunkt (ISO) ab dem es dort nicht mehr angeboten wird (null = nie) + Direct-Schalter.
    // Die Seiten rechnen selbst gegen die Uhr des Besuchers, damit der Stichtag auch bei zwischengespeicherter Antwort stimmt.
    klarnaPlattformBis: klarnaPlattformStichtag() === null || risikofreiDirectGlobal() ? null : new Date(klarnaPlattformStichtag()).toISOString(),
    klarnaPlattformAus: klarnaPlattformAus(),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Einladung mit Gratismonat (Entscheidung Domenic 03.12.2026, zuerst für Tattoo Fashion Itzehoe). Der Admin lädt ein (POST /api/admin/einladen
// { art: "gratismonat" }), das Studio meldet sich mit dem Code an (start.html?einladung=CODE, zahlart "gratismonat", ohne Zahlungsdaten).
//   Gratis ab Annahme der Einladung 1 Kalendermonat, einschließlich des Tages „bisTag“ (gleicher Kalendertag im Folgemonat, bei kürzerem
//   Monat dessen letzter Tag). Ende = 00:00 Uhr deutscher Zeit am Tag danach. Beispiel: Annahme 03.12.2026 → gratis bis einschließlich 03.01.2027.
//   7 Tage vor dem Ende: Mail mit dem Angebot „weiter zum normalen Preis“ (Paket Monatlich, 49,90 € inkl. MwSt., Karte im Stripe-Checkout,
//   ohne Testwoche; wer im Gratismonat bestellt, zahlt erst nach dessen Ende, Domenic 03.12.2026). Keine Mail am Ende (nur Einladung + Erinnerung). Ab dem Ende: das Studio verkauft nichts mehr (Zahlungslinks, Zahlseite/QR, Gutschein-Shop: domain.darfKassieren).
//   Anmelden, Auszahlungen, Erstattungen und das Einlösen verkaufter Gutscheine bleiben. Das ist KEINE Abo-Sperre (aboPflichtig ist falsch).
//   Bestellt das Studio, wird es ein normales Monatlich-Studio (zahlart abo) und ab dann gilt die normale Abo-Sperre.
//   s.gratismonat = { code, seit, bisTag, ende, sondervereinbarung, erinnertAm, abgelaufenAm, weiterAm }
export const GRATIS_MONATE = 1;
export const GRATIS_ERINNERUNG_TAGE = 7;
export const istGratismonat = (s) => s?.zahlart === "gratismonat";
// Kalendertag „JJJJ-MM-TT“ in deutscher Zeit
export const berlinTag = (zeit = jetzt()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(zeit));
// Annahme → { bisTag, ende } (siehe oben)
export function gratisZeitraum(annahme = jetzt(), monate = GRATIS_MONATE) {
  const [j, m, d] = berlinTag(annahme).split("-").map(Number);
  const letzter = new Date(Date.UTC(j, m - 1 + monate + 1, 0)).getUTCDate();
  const bis = new Date(Date.UTC(j, m - 1 + monate, Math.min(d, letzter)));
  const bisTag = bis.toISOString().slice(0, 10);
  const danach = new Date(bis.getTime() + 864e5).toISOString().slice(0, 10);
  return { bisTag, ende: new Date(berlinMitternacht(danach)).toISOString() };
}
export const gratisAbgelaufen = (s, zeit = jetzt()) => istGratismonat(s) && Boolean(s.gratismonat?.ende) && new Date(zeit).getTime() >= Date.parse(s.gratismonat.ende);
const tagText = (tag) => { const [j, m, d] = String(tag).split("-"); return `${d}.${m}.${j}`; };
// Wortlaut der Sondervereinbarung (Entscheidung Ultron 03.12.2026: in der Einladung, keine neue allgemeine Vertragsfassung, keine Haftungsklausel).
// Wird bei der Anmeldung angezeigt, mit dem Vertrag gespeichert (s.vertrag.sondervereinbarung) und in der Anmelde-Mail genannt.
// Bei inhaltlicher Änderung Version hochzählen.
// gratismonat-v3 (28.12.2026): Weitermachen zum aktuellen Preis für neue Bestellungen (11,50 € pro Woche, wöchentlich kündbar)
export const sondervereinbarungVersion = () => (CFG.aboIntervall === "woche" ? GRATIS_WOCHE_VERSION : "gratismonat-v2");
export const SONDERVEREINBARUNG_VERSION = sondervereinbarungVersion();   // Stand beim Laden (für Prüfungen); gespeichert wird sondervereinbarungVersion()
// bisTag null = Fassung ohne Datum für die Einladungs-Mail (das Datum steht erst bei der Annahme fest)
export const sondervereinbarungText = (bisTag) =>
  "Sondervereinbarung zu deiner Einladung (gilt vor § 5 des Vertrags): " +
  (bisTag ? `Tattoofin ist für dein Studio kostenlos bis einschließlich ${tagText(bisTag)}. ` : "Tattoofin ist für dein Studio 1 Monat kostenlos, ab dem Tag, an dem du die Einladung annimmst (das genaue Datum siehst du bei der Anmeldung). ") +
  "Du hinterlegst dafür kein Zahlungsmittel. Die Gebühren von Stripe für die Zahlungen deiner Kunden zahlst du auch im Gratismonat selbst, direkt an Stripe. " +
  "Die kostenlose Nutzung endet automatisch, ohne dass du kündigen musst, und Tattoofin berechnet dir dafür nichts. " +
  "Danach kannst du keine neuen Zahlungen mehr annehmen (Zahlungslinks, Zahlseite, QR-Code und Gutschein-Verkauf). Einloggen, Auszahlungen, Erstattungen " +
  "und das Einlösen schon verkaufter Gutscheine bleiben möglich. Weiter geht es nur, wenn du selbst bestellst: " +
  (CFG.aboIntervall === "woche"
    ? `Paket Wöchentlich zu ${aboPreisText(neuStudio(), { netto: false })} und zum Ende jeder Woche kündbar. Bestellst du schon im Gratismonat, zahlst du die erste Woche erst nach dem Gratismonat.`
    : `Paket Monatlich zu ${(Math.round(CFG.monatNetto * (100 + CFG.ustProzent) / 100) / 100).toFixed(2).replace(".", ",")} € im Monat inkl. MwSt., monatlich kündbar. ` +
      "Bestellst du schon im Gratismonat, zahlst du den ersten Monat erst nach dem Gratismonat.");

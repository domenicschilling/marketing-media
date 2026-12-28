// Geschäftslogik: Benachrichtigungen, Zahlungslinks, Kündigung, Monatsabrechnung.
import crypto from "node:crypto";
import { CFG, vertragFuer, plattformgebuehr, gratisStudio, gratisAboFelder, aboZahlarten, netto, provisionSatz, BAUSTEINE_SIMULIERT, paketVon, klarnaPlattformAus, risikofreiDirect, istApple, appleCfg, testKasse, aboGesperrt, endkundeZuText, istGratismonat, gratisAbgelaufen, GRATIS_ERINNERUNG_TAGE, LAUFENDE_STATUS, jetzt, TESTENDE_GRUND, testendeGesperrt, aboIntervall, aboNetto, aboBrutto, aboPreisText, aboKuendbar, aboZahlungWort, aboPaketName, aboZeitraumWort, neueAboFelder, stripeIntervall } from "./config.mjs";
import { sendMail } from "./mail.mjs";
import { mails, rahmenB } from "./emails.mjs";
import { stripe, taxRateId, ensureCustomer, TATTOOFIN_BRANDING } from "./stripe.mjs";
import { checkoutBranding } from "./branding.mjs";
import { allStudios, zahlungenVon, saveZahlung, getZahlung, getAbrechnung, saveAbrechnung, saveStudio, getStudio, log, store, plaetzeAufraeumen, normEmail } from "./store.mjs";
import { gutscheinAusstellen } from "./gutschein.mjs";
import { gutscheinWort } from "./klarna-texte.mjs";
import { monatsende, now, HttpError, clean, euro, esc } from "./util.mjs";
import { loginLink, zweckToken } from "./auth.mjs";
import { pushAnStudio, pushEmpfaenger, mitZeitlimit, nachrichtZahlung, nachrichtAuszahlung, apnsAktiv } from "./push.mjs";
import { geraeteAufraeumen } from "./app-geraete.mjs";

export const STATUS = {
  entwurf: "Abschluss begonnen",
  zahlung_offen: "Rechnung offen",
  einrichtung: "In Einrichtung",
  live: "Live",
  gekuendigt: "Gekündigt (läuft noch)",
  beendet: "Beendet",
  erstattet: "Erstattet (Garantie)",
  abgebrochen: "Abgebrochen",
};

export const ZAHLART = { card: "Karte", klarna: "Klarna (Raten / später bezahlen)", sepa_debit: "SEPA-Lastschrift", paypal: "PayPal", link: "Link", apple_pay: "Apple Pay", google_pay: "Google Pay", tap_to_pay: "Tap to Pay", bar: "Bar" };
// Zahlart aus dem Charge (App 1.2): Karte mit Wallet → apple_pay / google_pay, Karte am Gerät (Stripe Terminal, Tap to Pay) → tap_to_pay
export function zahlartAusCharge(charge, pi) {
  const d = charge?.payment_method_details || {};
  if (d.type === "card_present" || d.type === "interac_present") return "tap_to_pay";
  if (d.type === "card" && ["apple_pay", "google_pay"].includes(d.card?.wallet?.type)) return d.card.wallet.type;
  return d.type || pi?.payment_method_types?.[0] || "";
}
// Was der Kunde insgesamt zahlt: Betrag + freiwilliges Trinkgeld (App 1.2). Trinkgeld geht zu 100 % an das Studio (keine Provision darauf).
export const gesamtCent = (z) => (Number(z?.betragCent) || 0) + (Number(z?.trinkgeldCent) || 0);

// Demo-Studios (App-Review, s.demo) bekommen nie Mails – auch nicht ihre „Kunden“.
export async function notify(studio, mail, to) {
  if (studio?.demo) return false;
  return sendMail({ to: to || studio.email, subject: mail.subject, html: mail.html, text: mail.text });
}

export async function notifyAdmin(titel, studio, details) {
  if (!CFG.adminEmail || studio?.demo) return;
  // Gleiche Meldung (Titel, Studio, Details) höchstens einmal in 30 Minuten – schont das Mail-Limit (18.10.: 6 gleiche Fehler-Mails)
  const key = "rl/admin-mail/" + crypto.createHash("sha256").update(JSON.stringify([titel, studio?.id || "", details || {}])).digest("hex").slice(0, 32);
  const zuletzt = await store.get(key);
  if (zuletzt?.am && Date.now() - new Date(zuletzt.am).getTime() < 30 * 60e3) return;
  await store.set(key, { am: new Date().toISOString() });
  const m = mails.intern(titel, studio, details);
  return sendMail({ to: CFG.adminEmail, subject: m.subject, html: m.html, text: m.text });
}

// Stripe-Einrichtung per Weiterleitung: nur mit signiertem Link (24 h, an Studio + Zweck gebunden) oder Sitzung
export const connectUrl = (s) => `${CFG.siteUrl}/api/connect?id=${s.id}&t=${zweckToken(s.id, "connect", 24)}`;
// Stripe-Seite statt eingebetteter Einrichtung erzwingen (Rettungsweg, wenn die eingebettete Einrichtung hängt oder nicht möglich ist)
export const connectUrlGehostet = (s) => connectUrl(s) + "&gehostet=1";
// Abschluss fortsetzen (Erinnerungs-Mail, Abbruch im Checkout): signiert, 7 Tage
export const resumeUrl = (s) => `${CFG.siteUrl}/start.html?resume=${s.id}&t=${zweckToken(s.id, "resume", 24 * 7)}`;
// Eingebettete Einrichtung im Dashboard möglich? (öffentlicher Stripe-Schlüssel gesetzt oder Simulation)
// TF_EINBETTEN=aus schaltet zurück auf die Weiterleitung (Stripe-Onboarding/Checkout), z. B. für Tests oder als Notlösung
export const eingebettet = () => process.env.TF_EINBETTEN !== "aus" && (BAUSTEINE_SIMULIERT || Boolean(CFG.stripePublishableKey));
// Eingebettetes Bezahlfeld (Payment Element) für Endkunden: braucht die Webhook-Ereignisse payment_intent.succeeded/
// .processing/.payment_failed an BEIDEN Stripe-Endpoints („Ihr Konto“ und „Verbundene Konten“). Solange die nicht
// abonniert sind, bleibt live der bewährte Stripe-Checkout (Weiterleitung). Einschalten: Netlify-Env TF_BEZAHLFELD=an.
// In der Vorschau/Simulation und lokal mit Stripe-Nachbau ist es immer an.
export const bezahlfeld = () => eingebettet() && process.env.TF_BEZAHLFELD !== "aus" && (BAUSTEINE_SIMULIERT || process.env.TF_BEZAHLFELD === "an");
// Link aus E-Mails: mit Login direkt in die Einrichtung im Dashboard (sonst wie bisher Stripe-Seite)
export const einrichtungUrl = (s) => (eingebettet() ? `${loginLink(s.id)}&next=${encodeURIComponent("/app.html#einrichtung")}` : connectUrl(s));

// Zahlseite des Studios. Kurze Adresse /zahlen/<studio> (für QR-Codes: Bild, Aufkleber, Flyer);
// die alte Adresse /zahlen.html?s=<studio> funktioniert weiter.
export const zahlseiteUrl = (s) => `${CFG.siteUrl}/zahlen/${encodeURIComponent(s.slug)}`;
// Zusatzzeilen für Admin-Mails (seit 15.11.2026 ohne QR-Aufsteller: den Holz-Aufsteller gibt es nicht mehr)
export function paketDetails(s) {
  return { Paket: paketVon(s).name };
}

// ---- QR-Aufsteller nur noch für die App-Prüfung bei Apple ----
const AUFSTELLER_AUSNAHME_AUS = true;
// nur bis Apple 1.0 freigegeben hat, dann entfernen (Entscheidung Domenic 16.11.2026)
// App 1.0 (1) liegt mit der Aufsteller-Ansicht bei Apple in Prüfung. Der Prüfer darf dort keine Fehlermeldung sehen: Für „Prüf-Studios“
// läuft der alte Ablauf (Vorschau, Holzton, Logo, Bestellen) weiter, aber ohne echte Bestellung, ohne Stripe, ohne Mail, ohne Hersteller-Link.
// Prüf-Studio = (a) Demo-/Review-Studio (s.demo oder APP_REVIEW_STUDIO_ID), (b) Apple-Abo aus der Sandbox (TestFlight, App Review, Xcode;
// unabhängig von APPLE_SANDBOX_STRIPE), (c) Review-Registrierung oder E-Mail = APP_REVIEW_EMAIL / APP_REVIEW_REG_EMAIL.
// Alle anderen Studios bekommen weiter 410 aufsteller_entfallen. Werte bei jedem Aufruf aus process.env (leere Variablen passen nie).
export function istAufstellerPruefStudio(s) {
  // 23.11.2026: Apple hat 1.0 am 18.11. freigegeben, App ist veröffentlicht (Domenic „Tattoofin App live“).
  // Ausnahme beendet: Der Aufsteller ist jetzt für ALLE Studios weg (auch Demo/Review/Sandbox) → immer 410 aufsteller_entfallen.
  if (AUFSTELLER_AUSNAHME_AUS) return false;
  if (!s || typeof s !== "object") return false;
  const env = process.env;
  if (s.demo === true || (env.APP_REVIEW_STUDIO_ID && s.id === env.APP_REVIEW_STUDIO_ID)) return true;
  if (istApple(s) && (s.sandbox === true || (s.apple?.umgebung && s.apple.umgebung !== "Production"))) return true;
  if (s.reviewRegistrierung === true) return true;
  const adressen = [env.APP_REVIEW_EMAIL, env.APP_REVIEW_REG_EMAIL].map((e) => normEmail(e || "")).filter(Boolean);
  const email = normEmail(s.email || "");
  return Boolean(email) && adressen.includes(email);
}

// Rechnungsfuß für Rechnungen vom DSX-Konto (Stripe)
export const RECHNUNG_FUSS = `${CFG.firma} · ${CFG.adresse} · USt-IdNr. ${CFG.ustid}`;
const lieferadresse = (s) => [s.firma, s.strasse, [s.plz, s.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const holzText = (h) => (h === "dunkel" ? "dunkel (Walnuss)" : "hell (Birke/Buche)");

// Aufsteller-Kauf bezahlt – nur noch für Checkouts, die VOR der Einstellung (15.11.2026) begonnen wurden (Webhook checkout.session.completed
// oder Rückkehr aus dem Checkout): einmalig vermerken + Admin-Mail „(alt) bezahlt – erstatten oder liefern“. Neue Checkouts gibt es nicht mehr.
export async function aufstellerBezahlt(s, session) {
  if (!s || session?.metadata?.typ !== "aufsteller" || session.metadata.studioId !== s.id || session.payment_status !== "paid") return false;
  const a = s.aufsteller || {};
  if (a.kauf?.csId === session.id && a.kauf?.bezahltAm) return true;
  a.kauf = { csId: session.id, bezahltAm: new Date().toISOString(), betragCent: session.amount_total, invoiceId: typeof session.invoice === "object" ? session.invoice?.id : session.invoice || null };
  a.angefordertAm = a.angefordertAm || a.kauf.bezahltAm;
  s.aufsteller = a;
  await saveStudio(s);
  await notifyAdmin("QR-Aufsteller (alt) bezahlt – erstatten oder liefern", s, {
    Hinweis: "Den Holz-Aufsteller gibt es nicht mehr. Dieser Kauf wurde vorher begonnen. Bitte erstatten (Stripe) oder ausnahmsweise liefern.",
    Paket: paketVon(s).name, Bezahlt: (session.amount_total / 100).toFixed(2).replace(".", ",") + " € brutto",
    Holz: holzText(a.holz), Variante: a.variante === "logo" ? "mit Studio-Logo" : "mit Studioname",
    Lieferadresse: lieferadresse(s), "QR-Code zeigt auf": zahlseiteUrl(s), Telefon: s.telefon,
  });
  await log("aufsteller-bezahlt", { studioId: s.id, cs: session.id });
  return true;
}

// Logo eines früheren QR-Aufstellers löschen (Studio, Tagesjob oder Admin) und vermerken
export async function aufstellerLogoLoeschen(s, quelle) {
  await store.del("aufsteller-logo/" + s.id);
  if (s.aufsteller?.hatLogo) { s.aufsteller = { ...s.aufsteller, hatLogo: false, logoGeloeschtAm: now() }; await saveStudio(s); }
  await log("aufsteller-logo-geloescht", { studioId: s.id, quelle });
}
// Datenschutz (Art. 5 Abs. 1 lit. c/e, Art. 17 Abs. 1 lit. a DSGVO): Den Holz-Aufsteller gibt es nicht mehr, gespeicherte Logos haben
// keinen Zweck mehr. Der Tagesjob löscht jedes Logo, dessen Studio den Aufsteller weder angefordert noch bezahlt hat (Datenschutzerklärung
// Abschnitt 7). Logos zu einer früheren Bestellung bleiben bis zur Abwicklung; der Admin löscht sie danach im Studio-Detail.
export async function aufstellerLogosAufraeumen() {
  // Endgültiges Löschen: Domenic hat am 16.11.2026 zugestimmt („wenn wir die Logos nicht mehr brauchen dann weg“);
  // aktiv erst mit Netlify-Variable AUFSTELLER_LOGOS_AUFRAEUMEN=1. Prüf-Studios (App 1.0 bei Apple) bleiben verschont.
  if (process.env.AUFSTELLER_LOGOS_AUFRAEUMEN !== "1") return [];
  const out = [];
  for (const k of await store.list("aufsteller-logo/")) {
    const s = await getStudio(k.slice("aufsteller-logo/".length));
    const a = s?.aufsteller || {};
    if (s && (a.angefordertAm || a.kauf?.bezahltAm)) continue;
    if (s && istAufstellerPruefStudio(s)) continue; // nur bis Apple 1.0 freigegeben hat, dann entfernen (Entscheidung Domenic 16.11.2026)
    if (s) await aufstellerLogoLoeschen(s, "tagesjob");
    else { await store.del(k); await log("aufsteller-logo-geloescht", { key: k, quelle: "tagesjob", grund: "ohne Studio" }); }
    out.push(["aufsteller-logo-geloescht", s?.id || k]);
  }
  return out;
}

// Paket Monatlich: Abo auf dem DSX-Konto zum Ende des laufenden Abrechnungsmonats beenden (bzw. Kündigung zurücknehmen).
// Liefert das Vertragsende (ISO) oder null, wenn es kein Abo gibt.
export async function aboKuendigen(s, kuendigen = true) {
  // Apple-Abo: kündigt das Studio selbst in den Einstellungen seines Apple-Accounts, kein Stripe-Aufruf
  if (istApple(s)) return null;
  const subId = s.stripe?.subscriptionId;
  if (!subId) return null;
  const sub = await stripe("POST", `/subscriptions/${subId}`, { cancel_at_period_end: kuendigen ? "true" : "false" });
  return sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null;
}

// Ersatz-Kündigungsdatum, wenn Stripe es nicht liefert. Monat (Bestand): Monatsende wie bisher.
// Woche (seit 28.12.2026): Ende der laufenden Abo-Woche = Abo-Beginn (Ende der Testwoche bzw. Vertragsschluss) + volle Wochen;
// ist kein Beginn bekannt, spätestens heute + 7 Tage (nie länger als eine Woche ab heute).
export function kuendigungsDatum(date = new Date(), s = null) {
  if (aboIntervall(s) !== "woche") return monatsende(date);
  const jetztMs = date.getTime(), WOCHE = 7 * 864e5;
  // Nach einem Neustart (neues Abo) beginnt die Abo-Woche mit dem Neustart, sonst mit dem Testende bzw. Vertragsschluss
  const beginn = Date.parse(s?.neustartAm || s?.testBis || s?.vertrag?.akzeptiertAm || "");
  if (!Number.isFinite(beginn)) return new Date(jetztMs + WOCHE).toISOString();
  if (beginn > jetztMs) return new Date(beginn).toISOString();   // Testwoche läuft noch: endet zum Testende, bezahlt wird nichts
  const wochen = Math.floor((jetztMs - beginn) / WOCHE) + 1;
  return new Date(beginn + wochen * WOCHE).toISOString();
}

export function slugify(name) {
  return (name || "studio").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-+$/, "") || "studio";
}

export async function zaehleAktion() {
  const z = (await store.get("meta/aktion-zaehler")) || { n: 0 };
  z.n += 1;
  await store.set("meta/aktion-zaehler", z);
}

// Demo-Studio (App-Review) und Testkauf-Studio (Apple-Sandbox, config.sandboxKasse): darf Zahlungslinks anlegen, auch ohne
// Stripe-Konto. Bezahlen sperrt pay.mjs (409).
// Seit 16.11.2026 (einfache Anmeldung ohne Adresse) zusätzlich: Die Zahlseite ist erst bereit, wenn die Studio-Adresse da ist (Straße + Ort),
// damit Kunde und Klarna-Warenkorb immer sehen, wer der Händler ist. Die Adresse kommt aus dem Stripe-Konto oder der Karte im Studio-Bereich.
// Eine private Wohnadresse aus dem Stripe-Konto (individual.address, Quelle „connect-privat“) zählt erst, wenn das Studio sie mit „Stimmt so“
// bestätigt hat (DSGVO: nicht ungefragt auf Zahlseite, Klarna-Warenkorb und Gutscheinen veröffentlichen).
export const studioAdresseDa = (s) => Boolean(String(s?.strasse || "").trim() && String(s?.ort || "").trim() && !(s.adresseQuelle === "connect-privat" && !s.adresseBestaetigt));
// Öffentlich gezeigte Adresse (Zahlseite, Gutschein): nur, wenn sie zählt (sonst leer)
export const oeffentlicheAdresse = (s) => studioAdresseDa(s) ? { strasse: s.strasse || "", plz: s.plz || "", ort: s.ort || "" } : { strasse: "", plz: "", ort: "" };
// Abo-Sperre (30.11.2026): Studio mit unbezahltem Tattoofin-Abo nimmt keine neuen Zahlungen an (config.aboGesperrt; Apple, Demo, Testkasse nie).
export function darfKassieren(s) {
  if (testKasse(s)) return ["einrichtung", "live", "gekuendigt"].includes(s.status);
  if (aboGesperrt(s)) return false;
  // Einladung mit Gratismonat (03.12.2026): nach dem Ende nimmt das Studio keine neuen Zahlungen mehr an (kein Abo, keine Abo-Sperre).
  // Einlösen, Auszahlungen, Erstattungen und Anmelden hängen nicht an darfKassieren und bleiben.
  if (gratisAbgelaufen(s)) return false;
  return Boolean(s.stripe?.accountId && s.stripe?.chargesEnabled && studioAdresseDa(s) && ["einrichtung", "live", "gekuendigt"].includes(s.status));
}

// Adresse aus dem Stripe-Konto (account.updated bzw. „jetzt abgleichen“) als Vorschlag für die Zahlseite übernehmen, nur wenn noch keine da ist.
// Stripe liefert je nach Kontoart company.address, business_profile.support_address oder individual.address (bei Standard-Konten
// ggf. gar nichts, dann bleibt die Karte „Adresse deiner Zahlseite“ leer zum Ausfüllen). Manuelle Werte werden nie überschrieben.
// privat: true, wenn die Adresse nur aus individual.address stammt (Wohnadresse eines Einzelunternehmers) → nur zum Vorbefüllen.
export function connectAdresse(acct) {
  const quellen = [[acct?.company?.address, false], [acct?.business_profile?.support_address, false], [acct?.individual?.address, true]];
  for (const [a, privat] of quellen) {
    if (a && a.line1 && a.city) return { strasse: [a.line1, a.line2].filter(Boolean).join(", ").slice(0, 120), plz: String(a.postal_code || "").slice(0, 10), ort: String(a.city).slice(0, 80), land: String(a.country || "DE").slice(0, 2).toUpperCase(), privat };
  }
  return null;
}

// Provisions-Studios (Paket Risikofrei): Standard = Tattoofin kassiert als Plattform (Destination Charge), Stripe überweist den Rest
// an das Studio. Mit RISIKOFREI_DIRECT=1 (global, Standard AUS) oder studio.risikofreiDirect=true (nur dieses Studio) zahlt der Kunde direkt
// auf dem Stripe-Konto des Studios (Direct Charge mit Stripe-Account-Header), Tattoofin bekommt nur die Plattformgebühr
// (application_fee_amount = provisionSatz, also 0 €, solange provisionFreiBis gilt).
export const istProvision = (s) => s.modell === "provision";
export const direktCharge = (s) => istProvision(s) && risikofreiDirect(s);
// Geld läuft über das Plattformkonto (Destination Charge)
export const plattformKassiert = (s) => istProvision(s) && !risikofreiDirect(s);
// Abwicklung, die eine NEUE Kasse dieses Studios jetzt bekäme: plattform | direkt | studio
export const abwicklungFuer = (s) => (plattformKassiert(s) ? "plattform" : direktCharge(s) ? "direkt" : "studio");
// Zahlung mit Tattoofin-Provision (egal ob Destination oder Direct Charge); z.abwicklung: plattform | direkt | studio
export const provisionZahlung = (z) => z.abwicklung === "plattform" || z.abwicklung === "direkt";
// Klarna für dieses Studio zum Zeitpunkt „zeit“ (Standard: jetzt). Ab dem Stichtag (KLARNA_PLATTFORM_BIS, Standard 20.11.2026, 00:00 deutscher
// Zeit) nicht mehr im Plattform-Modell (Risikofrei über das Plattformkonto); mit RISIKOFREI_DIRECT=1, studio.risikofreiDirect oder bei eigenem
// Stripe-Konto weiter ja.
export const klarnaFuer = (s, zeit) => CFG.zahlarten.includes("klarna") && !(s && plattformKassiert(s) && klarnaPlattformAus(zeit, s));
// Klarna auch nach dem Stichtag? Für Dinge, die länger halten als der Stichtag (graviertes Holzschild, Beiträge/Bilder für Social Media):
// dort steht Klarna nur, wenn das Studio es dauerhaft anbietet.
export const klarnaDauerhaft = (s) => klarnaFuer(s, new Date("2100-01-01T00:00:00Z"));
// Grobe Schätzung der Stripe-Gebühr (für die Provisions-Verrechnung bei Erstattungen), falls Stripe sie auf dem Studio-Konto nicht ausweist
const schaetzGebuehr = (betragCent, zahlart) => (zahlart === "klarna" ? Math.round(betragCent * 0.0299) + 35 : Math.round(betragCent * 0.015) + 25);
// Risikofrei direkt + Tattoofin gratis (provisionFreiBis): Stripe zieht die Gebühren bei Express-Konten (fees.payer = application) von
// Tattoofin ab. Das Studio trägt sie selbst (Domenic 27.11.2026: „die stripe gebühren zahlen wir nicht das zahlt der natürlich selbst“)
// → Plattformgebühr = geschätzte Stripe-Gebühr; bietet die Kasse Klarna an, pauschal der Klarna-Satz (Domenic: „Klarna-Satz pauschal“).
export const gebuehrDurchreichen = (betragCent, arten = []) => schaetzGebuehr(betragCent, arten.includes("klarna") ? "klarna" : "karte");
const durchFee = (direkt, fee, betragCent, arten) => (direkt && !fee.bruttoCent ? gebuehrDurchreichen(betragCent, arten) : 0);

// Standard-Anzahlungsbedingungen (Verbraucher-AGB des Studios, Fassung 18.10.2026): Pauschale nur bei kurzfristiger Absage/
// Nichterscheinen, Nachweis eines geringeren Schadens ausdrücklich möglich (§ 309 Nr. 5 BGB), Rückzahlung bei Absage durch das Studio.
export const ANZAHLUNG_STANDARD = "Die Anzahlung sichert deinen Termin und wird mit dem Preis deines Tattoos verrechnet. "
  + "Sagst du mindestens 48 Stunden vorher ab, kannst du den Termin nach Absprache verschieben, die Anzahlung wird dann angerechnet. "
  + "Möchtest du keinen neuen Termin, bekommst du die Anzahlung zurück, abzüglich des Werts schon erbrachter Leistungen (z. B. eines bereits gezeichneten Entwurfs). "
  + "Sagst du weniger als 48 Stunden vorher ab oder erscheinst du nicht, behält das Studio die Anzahlung als Ausgleich für den freigehaltenen Termin ein. "
  + "Du kannst nachweisen, dass dem Studio kein oder ein deutlich geringerer Schaden entstanden ist; dann wird entsprechend weniger einbehalten. "
  + "Sagt das Studio den Termin ab, bekommst du die Anzahlung zurück oder auf Wunsch einen neuen Termin.";
export const anzahlungsbedingungen = (s) => (s.anzahlungsbedingungen || ANZAHLUNG_STANDARD);
export const istAnzahlung = (z) => z.art === "anzahlung" || Boolean(z.anzahlung);
// Studios ohne Anzahlungen (Domenic 23.11.2026: Tattoo Fashion München + Landshut nur Finanzierung und Gutscheine).
// Gesperrt sind alle Wege zu einer Anzahlung: Link „Anzahlung“, Zahlseite „als Anzahlung“, Ausweg nach Klarna-Ablehnung.
export const anzahlungAus = (s) => Boolean(s?.keineAnzahlung);
export const ANZAHLUNG_AUS_TEXT = "Bei deinem Studio sind Anzahlungen ausgeschaltet. Erstelle einen Zahlungslink über den ganzen Betrag (mit Ratenzahlung*) oder einen Gutschein.";

// Zahlarten je Zahlung: Gutscheine nur per Karte (Klarna lässt „Wertkarten, Gutscheine und Geschenkkarten“ nicht zu,
// docs.stripe.com/payments/klarna/compliance). nurKarte: Ausweg, wenn Klarna abgelehnt hat (Kunde wählt „mit Karte zahlen“).
// Gutscheine NIE mit Klarna: Die Klarna-Regeln schließen „Wertkarten, Gutscheine und Geschenkkarten“ aus
// (docs.stripe.com/payments/klarna/compliance); Stripe führt Geschenkkarten als eingeschränkte Branche
// (stripe.com/legal/restricted-businesses). Ein Verstoß kann Klarna oder das Plattformkonto sperren. Bewusst kein Schalter.
// Reihenfolge: immer Karte zuerst, keine Lenkung auf Klarna (Rechtsprüfung 01.11.2026, U5).
// Mit „studio“: Klarna entfällt, wo es für dieses Studio nicht angeboten wird (siehe klarnaFuer: Risikofrei über das Plattformkonto ab Stichtag).
export const zahlartenFuer = (z, { nurKarte = false, studio = null, zeit } = {}) => {
  if (z.art === "gutschein" || z.nurKarte || nurKarte || (z.art !== "gutschein" && gutscheinWort(z.beschreibung, z.sitzungen))) return ["card"];
  const arten = klarnaFuer(studio, zeit) ? CFG.zahlarten : CFG.zahlarten.filter((x) => x !== "klarna");
  return ["card", ...arten.filter((x) => x !== "card")].filter((x) => x !== "card" || arten.includes("card"));
};

// Klarer Name für den Warenkorb (Klarna zeigt ihn in der App und nutzt Warenkorbdaten für die Prüfung):
// „Tattoo – <Motiv> (<Studio>)“, Menge 1. Gutschein: „Tattoo-Gutschein <Studio> über X €“.
export function artikelText(studio, z) {
  const besch = (z.beschreibung || "").trim();
  const motiv = besch && !/^(tattoo-projekt|anzahlung|tattoo)$/i.test(besch) ? besch.replace(/^anzahlung:\s*/i, "") : "";
  if (z.art === "gutschein" && z.gutschein?.aktion) return {
    name: `Aktions-Gutschein Nr. ${z.gutschein.aktion.nr}: Wert ${(z.gutschein.wertCent / 100).toLocaleString("de-DE")} € – ${studio.firma}`.slice(0, 200),
    description: `Gutschein für alle Leistungen bei ${studio.firma}${z.gutschein.empfaenger ? ", für " + z.gutschein.empfaenger : ""}. Voller Wert bis ${new Date(z.gutschein.bonusBis).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}, danach wird der bezahlte Betrag bis zum Ende des dritten Jahres nach dem Kauf angerechnet. PDF per E-Mail.`.slice(0, 480),
  };
  if (z.art === "gutschein") return {
    name: `Wertgutschein ${(z.betragCent / 100).toLocaleString("de-DE")} € – ${studio.firma}`.slice(0, 200),
    description: `Wertgutschein, einlösbar für alle Leistungen bei ${studio.firma}${z.gutschein?.empfaenger ? ", für " + z.gutschein.empfaenger : ""}. Gültig bis Ende des dritten Jahres nach dem Kauf.`.slice(0, 480),
  };
  // Wahrheitsgemäß als Dienstleistung des Studios: „Tattoo bei <Studio> – <Motiv>“ (+ Anschrift des Studios).
  // Der Satz „direkt nach der Zahlungsfreigabe“ stimmt nur, wenn das Studio beim Anlegen ausdrücklich „heute im Studio“ gewählt hat
  // (z.heute). Sonst neutral: „Tätowierung bei <Studio>“, plus Sitzungen/Termin, wenn angegeben (Klarna sieht den Warenkorb, er muss immer stimmen).
  const anz = istAnzahlung(z);
  const adr = [studio.strasse, [studio.plz, studio.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const leistung = anz ? "Anzahlung, wird mit dem Preis verrechnet"
    : z.heute ? "Tätowierung vor Ort, direkt nach der Zahlungsfreigabe" : `Tätowierung bei ${studio.firma}`;
  return {
    name: `${anz ? "Anzahlung für " : ""}Tattoo bei ${studio.firma}${motiv ? " – " + motiv : ""}`.slice(0, 200),
    description: [z.sitzungen, z.termin ? `Termin: ${z.termin}` : "", leistung, adr ? `Anschrift: ${adr}` : ""].filter(Boolean).join(" · ").slice(0, 480),
  };
}

// Stripe lehnt eine Sitzung/Zahlung ab, wenn eine genannte Zahlart beim (Studio-)Konto nicht aktiviert ist
// („The payment method type provided: klarna is invalid …“). Erkennen, damit die Kasse auf Karte zurückfallen kann.
export const zahlartAbgelehnt = (e) => /payment method type.{0,40}(is )?invalid|payment method type.{0,60}(not|isn.t) (been )?(activated|enabled|available)|activated in your dashboard|invalid payment_method_types/i.test(String(e?.message || e));
async function zahlartFehlt(studio, z, e) {
  console.error(`[kasse] Zahlart bei ${studio.id} nicht verfügbar, Rückfall auf Karte:`, e.message);
  const letzte = studio.zahlartHinweisAm && Date.now() - new Date(studio.zahlartHinweisAm).getTime() < 24 * 3600e3;
  if (letzte) return;
  studio.zahlartHinweisAm = now();
  await saveStudio(studio);
  await notifyAdmin("⚠️ Klarna beim Studio-Konto nicht aktiviert: Kunden können nur per Karte zahlen", studio, { Zahlung: z.id, Konto: studio.stripe?.accountId, Stripe: String(e.message).slice(0, 200), Tipp: "Studio bitten, Klarna im eigenen Stripe-Dashboard (Einstellungen → Zahlungsmethoden) zu aktivieren" });
}

// Abwicklung gewechselt, seit diese Zahlung ihre Kasse bekam (z. B. Admin schaltet studio.risikofreiDirect ein: Plattformkonto → Studio-Konto)?
// Kunde, Checkout-Sitzung und PaymentIntent liegen dann auf dem alten Konto. Alte Kasse beenden (damit niemand mehr über den alten Weg zahlt),
// Felder leeren, danach legt die Kasse alles auf dem richtigen Konto neu an. Läuft dort gerade eine Zahlung (z. B. Klarna in Prüfung), nichts anfassen.
const feeFeld = (fee) => (fee.bruttoCent > 0 ? { application_fee_amount: fee.bruttoCent } : {});
async function abwicklungAngleichen(studio, z) {
  const neu = abwicklungFuer(studio);
  if (!z.abwicklung || z.abwicklung === neu) return;
  const altOpts = z.abwicklung === "plattform" ? {} : { account: studio.stripe?.accountId };
  if (z.paymentIntentId) {
    const pi = await stripe("GET", `/payment_intents/${z.paymentIntentId}`, null, altOpts).catch(() => null);
    if (pi && ["processing", "succeeded", "requires_capture"].includes(pi.status)) throw new HttpError(409, "Diese Zahlung wird gerade verarbeitet. Bitte warte einen Moment und lade die Seite neu.");
    if (pi && pi.status !== "canceled") await stripe("POST", `/payment_intents/${z.paymentIntentId}/cancel`, {}, altOpts).catch((e) => console.error("[abwicklung] PI abbrechen:", e.message));
  }
  if (z.checkoutSessionId) await stripe("POST", `/checkout/sessions/${z.checkoutSessionId}/expire`, {}, altOpts).catch(() => null);
  const alt = z.abwicklung;
  for (const k of ["checkoutSessionId", "paymentIntentId", "clientSecret", "betragFuerPi", "stripeCustomerId", "abwicklung"]) delete z[k];
  z.gebuehrNettoCent = 0; z.gebuehrBruttoCent = 0;
  await saveZahlung(z);
  await log("abwicklung-wechsel", { studioId: studio.id, zahlungId: z.id, alt, neu });
}

// Checkout-Sitzung für eine Kundenzahlung.
//  Kauf:      auf dem eigenen Stripe-Konto des Studios (Direct Charge), keine Plattformgebühr.
//  Provision: auf der Tattoofin-Plattform mit transfer_data → Konto des Studios und on_behalf_of (Studio ist Händler).
//             application_fee_amount = 10 % vom Zahlbetrag. Stripe-Gebühren trägt Tattoofin aus diesen 10 %.
// Für die Klarna-Prüfung (23.10.2026; Kunde braucht Vor-/Nachname, Anschrift, Telefon, E-Mail –, docs.stripe.com/payments/klarna/best-practices): klarer Artikelname mit Menge 1,
// Kunde als Stripe-Customer mit Name + E-Mail (vorausgefüllt), Rechnungsadresse und Telefonnummer verpflichtend.
export async function checkoutFuer(studio, z, { nurKarte = false, extra = null, branding: brandingWunsch = null } = {}) {
  if (!darfKassieren(studio)) throw new HttpError(409, endkundeZuText(studio?.firma), "studio_pausiert");
  // Shop-Bestellungen nur aus dem Shop (mit Ticket für 1 pro Person), nie über andere Wege nachkaufbar
  if (z.gutschein?.shop && !extra) throw new HttpError(410, "Diese Bestellung ist nicht mehr offen. Bitte kauf den Gutschein neu im Gutschein-Shop des Studios.");
  await abwicklungAngleichen(studio, z);
  const plattform = plattformKassiert(studio);
  const direkt = direktCharge(studio);
  const fee = plattformgebuehr(z.betragCent, studio);
  const anzahlung = istAnzahlung(z);
  const meta = { tattoofinZahlung: z.id, studioId: studio.id, ...(z.art === "gutschein" ? { typ: "gutschein" } : {}) };
  const opts = plattform ? {} : { account: studio.stripe.accountId };
  const zahlarten = zahlartenFuer(z, { nurKarte, studio });
  // Stripe-Gebühr fällt auf den ganzen Zahlbetrag an (inkl. Trinkgeld); die Provision (fee) nur auf den Betrag ohne Trinkgeld
  const durch = durchFee(direkt, fee, gesamtCent(z), zahlarten);
  const artikel = artikelText(studio, z);
  // Kunde vorab anlegen (Name + E-Mail vorausgefüllt). Klappt das nicht, sammelt Checkout die Angaben selbst.
  let customer = z.stripeCustomerId;
  if (!customer && (z.email || z.kunde)) {
    try {
      const c = await stripe("POST", "/customers", {
        name: z.kunde || undefined, email: z.email || undefined, preferred_locales: ["de"], metadata: { tattoofinZahlung: z.id, studioId: studio.id },
      }, { ...opts, idempotencyKey: `cus-z-${z.id}` });
      customer = z.stripeCustomerId = c.id;
    } catch (e) { console.error("Kunde konnte nicht angelegt werden:", e.message); }
  }
  const ausweichHinweis = !anzahlung && z.art !== "gutschein" && zahlarten.includes("klarna")
    ? "Stimmt Klarna nicht zu, kommst du über den Zurück-Pfeil oben links zu weiteren Möglichkeiten" + (studio.ausweichAnzahlung?.an ? " (z. B. Anzahlung per Karte, Rest direkt im Studio)." : " (z. B. Zahlung per Karte).")
    : "";
  const params = {
    mode: "payment", locale: "de", client_reference_id: z.id, payment_method_types: zahlarten,
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: z.betragCent, product_data: artikel } },
      ...(z.trinkgeldCent > 0 && z.art !== "gutschein" ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: z.trinkgeldCent, product_data: { name: `Trinkgeld für ${studio.firma}`.slice(0, 200), description: "Freiwillig, geht vollständig an das Studio" } } }] : [])],
    ...(customer ? { customer, customer_update: { name: "auto", address: "auto" } } : { customer_email: z.email || undefined, customer_creation: "always" }),
    billing_address_collection: "required",
    phone_number_collection: { enabled: true },
    custom_text: anzahlung ? { submit: { message: ("Anzahlungsbedingungen: " + anzahlungsbedingungen(studio)).slice(0, 1200) } }
      : ausweichHinweis ? { submit: { message: ausweichHinweis } } : undefined,
    payment_intent_data: {
      // Plattformgebühr nur, wenn es eine gibt (Tattoofin gratis bis provisionFreiBis → 0 € → Feld weglassen, kein leerer Gebühren-Datensatz)
      ...(plattform ? { ...feeFeld(fee), on_behalf_of: studio.stripe.accountId, transfer_data: { destination: studio.stripe.accountId }, transfer_group: z.id }
        : direkt ? feeFeld(durch ? { bruttoCent: durch } : fee) : {}),
      description: `${artikel.name} · ${z.kunde || "Kunde"}`.slice(0, 500),
      metadata: meta,
    },
    metadata: meta,
    success_url: `${CFG.siteUrl}/bezahlt.html?z=${z.id}`,
    cancel_url: `${CFG.siteUrl}/zahlung.html?z=${z.id}&abbruch=1`,
    // Gutschein-Shop: feste Kassen-Dauer (Ticket für 1 pro Person), Rückkehr in den Shop, Knopf „Bezahlen“, einfache Kasse
    ...(extra || {}),
  };
  // Ohne Pflicht-Rechnungsadresse (Gutschein-Shop) nur den Namen beim Kunden speichern, keine Adresse
  if (params.customer && params.billing_address_collection !== "required") params.customer_update = { name: "auto" };
  // Logo/Farben des Studios im Checkout (falls im Admin hinterlegt). Lehnt Stripe das Branding ab,
  // läuft die Zahlung ohne – die Kasse darf daran nie scheitern.
  const branding = brandingWunsch || checkoutBranding(studio);
  const anlegen = async (p) => {
    let sitzung;
    if (branding) {
      try { sitzung = await stripe("POST", "/checkout/sessions", { ...p, branding_settings: branding }, opts); }
      catch (e) { if (zahlartAbgelehnt(e)) throw e; console.error("Checkout-Branding abgelehnt:", e.message); }
    }
    return sitzung || stripe("POST", "/checkout/sessions", p, opts);
  };
  let session;
  try { session = await anlegen(params); }
  catch (e) {
    // Zahlart (z. B. Klarna) beim Konto des Studios nicht aktiviert: Stripe lehnt dann die GANZE Sitzung ab. Die Kasse darf daran nie
    // scheitern → einmal nur mit Karte, Admin wird informiert (Klarna im Konto des Studios bzw. in der Plattform-Konfiguration aktivieren).
    if (!zahlartAbgelehnt(e) || zahlarten.join() === "card") throw e;
    await zahlartFehlt(studio, z, e);
    session = await anlegen({ ...params, payment_method_types: ["card"], custom_text: anzahlung ? params.custom_text : undefined });
  }
  z.checkoutSessionId = session.id;
  z.kasseAm = now(); // Abo-Sperre: nur Kassen der letzten 24 h können noch offen sein (abo-sperre.offeneKassenBeenden)
  z.abwicklung = plattform ? "plattform" : direkt ? "direkt" : "studio";
  z.gebuehrNettoCent = fee.nettoCent;
  z.gebuehrBruttoCent = fee.bruttoCent;
  z.stripeGebuehrDurchCent = durch || 0;
  await saveZahlung(z);
  return session.url;
}

// Letzten Zahlungsfehler getrennt speichern: Code, Decline-Code, Zahlart und Text, damit Ablehnung (Klarna/Bank), Abbruch durch den Kunden
// und Ablauf unterscheidbar sind. typ: ablehnung | abbruch | ablauf | fehler. Stripe-Codes: payment_method_customer_decline /
// payment_method_provider_decline = Ablehnung, „Customer cancelled…“ = Abbruch, payment_intent_payment_attempt_expired / Sitzung abgelaufen = Ablauf.
export function fehlerTyp(code = "", text = "", ereignis = "") {
  if (ereignis === "abgelaufen" || /expired/i.test(code)) return "ablauf";
  if (/cancel/i.test(text) || /customer_cancel|canceled/i.test(code)) return "abbruch";
  if (/decline|not_available|insufficient|card_declined|authentication/i.test(code)) return "ablehnung";
  return "fehler";
}
export function fehlerEintrag(err, { zahlart = "", ereignis = "" } = {}) {
  const code = String(err?.code || ""), text = String(err?.message || err?.text || "").slice(0, 200);
  return { am: now(), code, declineCode: String(err?.decline_code || ""), typ: fehlerTyp(code, text, ereignis), zahlart: zahlart || err?.payment_method?.type || "", text };
}

// Nach „Zurück“ aus dem Checkout: Hat Klarna abgelehnt? (Checkout-Sitzung → PaymentIntent → letzter Fehler)
// Klarna-Fehlercodes seit API 2023-08-16 (docs.stripe.com/changelog/2023-08-16/klarna-payment-failure-error-code):
// payment_method_customer_decline, payment_method_provider_decline, payment_method_not_available,
// payment_intent_payment_attempt_expired.
export async function klarnaVersuch(studio, z) {
  if (!z.checkoutSessionId || !studio?.stripe?.accountId) return null;
  const kontoId = kontoFuer(z, studio);
  const opts = kontoId ? { account: kontoId } : {};
  try {
    const cs = await stripe("GET", `/checkout/sessions/${z.checkoutSessionId}`, null, opts);
    const piId = typeof cs.payment_intent === "object" ? cs.payment_intent?.id : cs.payment_intent;
    if (!piId) return null;
    const pi = await stripe("GET", `/payment_intents/${piId}`, null, opts);
    const err = pi.last_payment_error;
    if (!err) return null;
    const typ = err.payment_method?.type || "";
    const klarna = typ === "klarna" || /klarna/i.test(err.message || "") || /^payment_method_(customer|provider)_decline$|^payment_method_not_available$/.test(err.code || "");
    z.letzterFehler = fehlerEintrag(err, { zahlart: klarna ? "klarna" : "" });
    return klarna ? { code: err.code || err.decline_code || "", text: String(err.message || "").slice(0, 200), pi: pi.id, typ: z.letzterFehler.typ } : null;
  } catch (e) { console.error("Klarna-Abgleich:", e.message); return null; }
}

// Eingebettetes Bezahlfeld (Payment Element) auf tattoofin.de statt Weiterleitung zum Stripe-Checkout.
// Gleiche Abwicklung wie checkoutFuer: Provision → Destination Charge (application_fee, on_behalf_of, transfer_data),
// Kauf/Profi → Direct Charge auf dem Konto des Studios (Stripe-Account-Header, ohne Plattformgebühr).
// Klarna leitet zur Bestätigung kurz zu Klarna weiter und dann zurück auf /bezahlt.html (das ist bei Klarna immer so).
export async function bezahlfeldFuer(studio, z) {
  if (!darfKassieren(studio)) throw new HttpError(409, endkundeZuText(studio?.firma), "studio_pausiert");
  if (z.gutschein?.shop) throw new HttpError(410, "Diese Bestellung ist nicht mehr offen. Bitte kauf den Gutschein neu im Gutschein-Shop des Studios.");
  await abwicklungAngleichen(studio, z);
  const plattform = plattformKassiert(studio);
  const direkt = direktCharge(studio);
  const fee = plattformgebuehr(z.betragCent, studio);
  const meta = { tattoofinZahlung: z.id, studioId: studio.id };
  // Bestehenden, noch offenen PaymentIntent wiederverwenden (Kunde lädt die Seite neu), sonst neu anlegen
  const summe = gesamtCent(z);
  if (z.paymentIntentId && z.clientSecret && z.betragFuerPi === summe) {
    return { clientSecret: z.clientSecret, stripeAccount: plattform ? null : studio.stripe.accountId, zahlarten: zahlartenFuer(z, { studio }) };
  }
  const piParams = (arten, durch = durchFee(direkt, fee, summe, arten)) => ({
    amount: summe, currency: "eur", payment_method_types: arten,
    description: `${artikelText(studio, z).name} · ${z.kunde || "Kunde"}`.slice(0, 500),
    receipt_email: z.email || undefined, metadata: z.art === "gutschein" ? { ...meta, typ: "gutschein" } : meta,
    ...(plattform ? { ...feeFeld(fee), on_behalf_of: studio.stripe.accountId, transfer_data: { destination: studio.stripe.accountId }, transfer_group: z.id }
      : direkt ? feeFeld(durch ? { bruttoCent: durch } : fee) : {}),
  });
  const piOpts = (schluessel) => ({ idempotencyKey: schluessel, ...(plattform ? {} : { account: studio.stripe.accountId }) });
  let pi;
  const arten = zahlartenFuer(z, { studio });
  try { pi = await stripe("POST", "/payment_intents", piParams(arten), piOpts(`pi-${z.id}-${summe}-${arten.join("")}${z.kassenRunde ? "-r" + z.kassenRunde : ""}`)); }
  catch (e) {
    if (!zahlartAbgelehnt(e) || arten.join() === "card") throw e;
    await zahlartFehlt(studio, z, e);
    pi = await stripe("POST", "/payment_intents", piParams(["card"]), piOpts(`pi-karte-${z.id}-${summe}${z.kassenRunde ? "-r" + z.kassenRunde : ""}`));
  }
  z.paymentIntentId = pi.id;
  z.clientSecret = pi.client_secret;
  z.betragFuerPi = summe;
  z.abwicklung = plattform ? "plattform" : direkt ? "direkt" : "studio";
  z.weg = "bezahlfeld";
  z.gebuehrNettoCent = fee.nettoCent;
  z.gebuehrBruttoCent = fee.bruttoCent;
  z.stripeGebuehrDurchCent = durchFee(direkt, fee, summe, pi.payment_method_types || arten);
  await saveZahlung(z);
  return { clientSecret: pi.client_secret, stripeAccount: plattform ? null : studio.stripe.accountId, zahlarten: arten };
}

// Tap to Pay (Stripe Terminal, App 1.2): Konto für Terminal-Aufrufe (Connection Token, Location, PaymentIntent). Gleiche Abwicklung wie
// das Bezahlfeld: Provision über das Plattformkonto → Plattform (on_behalf_of + transfer_data), sonst Direct Charge auf dem Studio-Konto.
export const terminalOpts = (studio) => (plattformKassiert(studio) ? {} : { account: studio.stripe.accountId });

// Terminal-Location des Studios (Stripe verlangt sie für Tap to Pay). Einmal anlegen und merken; wechselt die Abwicklung (anderes Konto),
// neu anlegen. Adresse = Adresse der Zahlseite.
export async function terminalLocation(studio) {
  const opts = terminalOpts(studio);
  const konto = opts.account || "plattform";
  if (studio.terminalLocationId && studio.terminalLocationKonto === konto) return studio.terminalLocationId;
  const loc = await stripe("POST", "/terminal/locations", {
    display_name: String(studio.firma || "Studio").slice(0, 100),
    address: { line1: studio.strasse || "", city: studio.ort || "", postal_code: studio.plz || "", country: String(studio.land || "DE").toUpperCase() },
    metadata: { studioId: studio.id },
  }, { ...opts, idempotencyKey: `tml-${studio.id}-${konto}` });
  studio.terminalLocationId = loc.id;
  studio.terminalLocationKonto = konto;
  await saveStudio(studio);
  return loc.id;
}

// PaymentIntent für Tap to Pay (card_present, sofort abgebucht). Provision wie bei Zahlungslinks nur auf den Betrag ohne Trinkgeld.
export async function terminalZahlungAnlegen(studio, z) {
  if (!darfKassieren(studio)) throw new HttpError(409, "Dein Zugang kann gerade keine Zahlungen annehmen.", "nicht_kassieren");
  const plattform = plattformKassiert(studio);
  const direkt = direktCharge(studio);
  const fee = plattformgebuehr(z.betragCent, studio);
  const summe = gesamtCent(z);
  const durch = durchFee(direkt, fee, summe, ["card"]);
  const pi = await stripe("POST", "/payment_intents", {
    amount: summe, currency: "eur", payment_method_types: ["card_present"], capture_method: "automatic",
    description: `${artikelText(studio, z).name} · ${z.kunde || "Kunde"}`.slice(0, 500),
    metadata: { tattoofinZahlung: z.id, studioId: studio.id, quelle: "tap_to_pay" },
    ...(plattform ? { ...feeFeld(fee), on_behalf_of: studio.stripe.accountId, transfer_data: { destination: studio.stripe.accountId }, transfer_group: z.id }
      : direkt ? feeFeld(durch ? { bruttoCent: durch } : fee) : {}),
  }, { ...terminalOpts(studio), idempotencyKey: `pi-ttp-${z.id}-${summe}` });
  z.paymentIntentId = pi.id;
  z.betragFuerPi = summe;
  z.abwicklung = plattform ? "plattform" : direkt ? "direkt" : "studio";
  z.weg = "terminal";
  z.gebuehrNettoCent = fee.nettoCent;
  z.gebuehrBruttoCent = fee.bruttoCent;
  z.stripeGebuehrDurchCent = durch || 0;
  await saveZahlung(z);
  return pi;
}

const objId = (x) => (x && typeof x === "object" ? x.id : x || "");

// Konto, auf dem die Zahlung liegt: Plattformkonto (Destination Charge) = kein Header, sonst das Stripe-Konto des Studios
const kontoFuer = (z, s) => (z.abwicklung ? z.abwicklung === "plattform" : plattformKassiert(s)) ? undefined : s?.stripe?.accountId;

// Wann das Geld auf dem Stripe-Konto des Studios zur Auszahlung freigegeben wird (Stripe-Feld available_on der balance_transaction
// auf dem Studio-Konto). Destination Charge: Die Zahlung auf dem Studio-Konto („py_…“) hängt am Transfer. Nur wenn Stripe es liefert,
// sonst leer lassen (lieber kein Datum als ein falsches).
async function verfuegbarAbHolen(z, s, charge) {
  try {
    let bt = null, account;
    if (z.abwicklung === "plattform") {
      const trId = z.transferId || objId(charge?.transfer);
      if (!trId) return "";
      const tr = await stripe("GET", `/transfers/${trId}`);
      const py = objId(tr.destination_payment);
      const auszahlungskonto = s?.stripe?.altKonto?.accountId || s?.stripe?.accountId;
      if (!py || !auszahlungskonto) return "";
      account = auszahlungskonto;
      bt = (await stripe("GET", `/charges/${py}`, { expand: ["balance_transaction"] }, { account })).balance_transaction;
    } else {
      bt = charge?.balance_transaction;
    }
    const t = bt && typeof bt === "object" ? Number(bt.available_on) : 0;
    return t > 0 ? new Date(t * 1000).toISOString() : "";
  } catch (e) { console.error("[verfuegbar-ab]", z.id, e.message); return ""; }
}

// Was an einer bezahlten Zahlung noch fehlt (Transfer-ID, Plattformgebühr-ID, echte Stripe-Gebühr). Bei Klarna hängt Stripe diese Daten erst
// Sekunden bis Stunden NACH der Zahlung an → beim ersten Webhook sind sie noch leer.
export function stripeLuecken(z) {
  if (!z?.paymentIntentId || !["plattform", "direkt"].includes(z.abwicklung)) return [];
  const l = [];
  if (z.abwicklung === "plattform" && !z.transferId) l.push("transferId");
  if (z.gebuehrBruttoCent && !z.applicationFeeId) l.push("applicationFeeId");
  if (z.abwicklung === "plattform" && !z.stripeGebuehrCent) l.push("stripeGebuehrCent");
  return l;
}

// Fehlende Stripe-Daten einer Zahlung nachtragen (Aufrufe: Webhook charge.updated, Notanker vor Rückbuchung/Erstattung, täglicher Job).
// Ändert z in place und speichert nur bei Änderung. Wirft nie (Rückgabe: Liste der nachgetragenen Felder).
export async function stripeDatenNachtragen(z, { immer = false } = {}) {
  const luecken = stripeLuecken(z);
  if (!luecken.length && !(immer && !z.verfuegbarAb)) return [];
  const nachgetragen = [];
  try {
    const s = await getStudio(z.studioId);
    const account = kontoFuer(z, s);
    const pi = await stripe("GET", `/payment_intents/${z.paymentIntentId}`, { expand: ["latest_charge.balance_transaction"] }, account ? { account } : {});
    const charge = pi?.latest_charge && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
    if (!charge) return [];
    const setze = (feld, wert) => { if (wert && !z[feld]) { z[feld] = wert; nachgetragen.push(feld); } };
    setze("chargeId", charge.id);
    setze("transferId", objId(charge.transfer));
    let feeId = objId(charge.application_fee);
    // Manche Konten/Zahlarten liefern die Gebühr nicht am Charge → bei Stripe nach der Plattformgebühr dieses Charges fragen
    if (!feeId && z.gebuehrBruttoCent && !z.applicationFeeId) {
      try { feeId = ((await stripe("GET", "/application_fees", { charge: charge.id, limit: 1 })).data || [])[0]?.id || ""; } catch (e) { console.error("[nachtragen] application_fees:", e.message); }
    }
    setze("applicationFeeId", feeId);
    const bt = charge.balance_transaction;
    if (z.abwicklung === "plattform" && bt && typeof bt === "object" && bt.fee && !z.stripeGebuehrCent) { z.stripeGebuehrCent = bt.fee; nachgetragen.push("stripeGebuehrCent"); }
    if (z.abwicklung === "direkt" && bt && typeof bt === "object" && bt.fee && z.stripeGebuehrCent !== bt.fee && !z.stripeGebuehrEcht) { z.stripeGebuehrCent = bt.fee; z.stripeGebuehrEcht = true; nachgetragen.push("stripeGebuehrCent"); }
    if (!z.verfuegbarAb) { const va = await verfuegbarAbHolen(z, s, charge); if (va) { z.verfuegbarAb = va; nachgetragen.push("verfuegbarAb"); } }
    if (nachgetragen.length) {
      await saveZahlung(z);
      await log("stripe-nachgetragen", { studioId: z.studioId, zahlungId: z.id, felder: nachgetragen });
    }
  } catch (e) { console.error("[nachtragen]", z.id, e.message); }
  return nachgetragen;
}

// Bezahlte Zahlungen der letzten 180 Tage (Klarna-Streitfälle sind so lange möglich) mit leeren Stripe-Daten nachtragen. Höchstens 100 pro Lauf,
// und pro Zahlung höchstens 14 Versuche über den Tagesjob (danach reicht der Notanker bei Rückbuchung/Erstattung).
export async function stripeDatenNachholen() {
  const out = [];
  const grenze = Date.now() - 180 * 864e5;
  let n = 0;
  for (const s of await allStudios()) {
    if (s.demo) continue;
    for (const z of await zahlungenVon(s.id)) {
      if (z.status !== "bezahlt" || n >= 100 || !stripeLuecken(z).length || new Date(z.bezahltAm || z.createdAt).getTime() < grenze || (z.nachtragVersuche || 0) >= 14) continue;
      n++;
      const felder = await stripeDatenNachtragen(z);
      if (!felder.length) { z.nachtragVersuche = (z.nachtragVersuche || 0) + 1; await saveZahlung(z); }
      else out.push(["stripe-nachgetragen", s.firma, z.id, felder.join("+")]);
    }
  }
  return out;
}

// Zahlung als bezahlt markieren (Webhook oder Abgleich nach der Rückkehr auf /bezahlt.html).
// Genau einmal pro Zahlung: Stripe schickt für dieselbe Zahlung mehrere Ereignisse fast gleichzeitig (z. B. checkout.session.completed UND
// payment_intent.succeeded). Ohne Sperre liefen beide Aufrufe parallel durch und das Studio bekam jede Mail doppelt (31.10.2026).
// Die Sperre ist ein atomar angelegter Eintrag je Zahlung; schlägt die Verarbeitung fehl, wird sie wieder freigegeben (Stripe sendet erneut).
const SPERRE_STALE_MS = 3 * 60 * 1000;
export async function zahlungBezahlt(z, account) {
  if (z.status === "bezahlt") return;
  const sperre = `sperre/bezahlt/${z.id}`;
  if (!(await store.setNeu(sperre, { at: now() }))) {
    const alt = await store.get(sperre);
    const abgelaufen = alt && !alt.fertig && Date.now() - new Date(alt.at).getTime() > SPERRE_STALE_MS;
    // Fertig oder ein anderer Aufruf arbeitet gerade → nichts doppelt tun. Nur eine hängengebliebene Sperre (Absturz) wird übernommen.
    if (!abgelaufen) return;
    await store.set(sperre, { at: now(), uebernommen: true });
  }
  try {
    const frisch = await getZahlung(z.studioId, z.id);
    if (frisch?.status === "bezahlt") { await store.set(sperre, { at: now(), fertig: true }); return; }
    await zahlungBezahltAusfuehren(z, account);
    await store.set(sperre, { at: now(), fertig: true });
  } catch (e) {
    await store.del(sperre).catch(() => {});
    throw e;
  }
}

async function zahlungBezahltAusfuehren(z, account) {
  const s = await getStudio(z.studioId);
  let pi = null;
  try { pi = await stripe("GET", `/payment_intents/${z.paymentIntentId}`, { expand: ["latest_charge.balance_transaction"] }, { account }); } catch { /* Details optional */ }
  const charge = pi?.latest_charge && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
  z.zahlart = zahlartAusCharge(charge, pi);
  z.zahlartText = ZAHLART[z.zahlart] || z.zahlart;
  z.chargeId = charge?.id || "";
  z.applicationFeeId = objId(charge?.application_fee);
  z.transferId = objId(charge?.transfer);
  // Provision: Stripe-Gebühr zahlt Tattoofin. Merken, weil sie bei Erstattungen nicht zurückkommt.
  const bt = charge?.balance_transaction;
  if (z.abwicklung === "plattform" && bt && typeof bt === "object") z.stripeGebuehrCent = bt.fee || 0;
  // Direct Charge: Stripe rechnet die Gebühr bei Konten, für die die Plattform die Gebühren trägt, mit der Plattform ab und weist sie auf dem
  // Studio-Konto evtl. nicht aus → dann Schätzung (nur für die Verrechnung bei Erstattungen, nicht für Geldflüsse)
  if (z.abwicklung === "direkt") z.stripeGebuehrCent = (bt && typeof bt === "object" && bt.fee) || schaetzGebuehr(gesamtCent(z), z.zahlart);
  // Voraussichtlich verfügbar ab (nur wenn Stripe es schon liefert; bei Klarna erst später → dann beim Nachtragen)
  if (charge && z.abwicklung) { const va = await verfuegbarAbHolen(z, s, charge); if (va) z.verfuegbarAb = va; }
  z.status = "bezahlt";
  z.bezahltAm = now();
  delete z.clientSecret;
  await saveZahlung(z);
  // Gutschein: Code vergeben + PDF an den Käufer (statt der normalen Zahlungsbestätigung)
  if (z.art === "gutschein") await gutscheinAusstellen(s, z);
  // Ausweg nach Klarna-Ablehnung: Anzahlung bezahlt → am ursprünglichen Link vermerken
  if (z.ausweichVon) {
    const orig = await getZahlung(s.id, z.ausweichVon);
    if (orig) { orig.ausweich = { ...(orig.ausweich || {}), anzahlungId: z.id, bezahltAm: z.bezahltAm, betragCent: z.betragCent }; await saveZahlung(orig); }
  }
  await notify(s, mails.zahlungEingegangen(s, z));
  // Mitteilung an die App (nur Geräte mit „Zahlungen“). Wirft nie und wartet höchstens 3 s, damit der Webhook nicht hängt.
  try { await mitZeitlimit(pushAnStudio(s, "zahlungen", nachrichtZahlung(z))); } catch (e) { console.error("[push]", e.message); }
  if (z.email && z.art !== "gutschein") await notify(s, mails.zahlungKunde(s, z), z.email);
  await log("kundenzahlung", { studioId: s.id, zahlungId: z.id, betragCent: z.betragCent, gebuehrBruttoCent: z.gebuehrBruttoCent, stripeGebuehrCent: z.stripeGebuehrCent });
}

// Zahlungsstatus bei Stripe nachsehen, falls der Webhook nicht (rechtzeitig) angekommen ist: Kunde ist von Stripe/Klarna zurück auf
// /bezahlt.html gekommen, oder die täglichen Jobs prüfen noch offene Links. Ohne diesen Abgleich bliebe eine bezahlte Rechnung „offen“,
// das Studio bekäme keine Mail und der Kunde keine Bestätigung. Gibt true zurück, wenn die Zahlung jetzt als bezahlt verbucht wurde.
export async function zahlungAbgleichen(s, z) {
  if (!s?.stripe?.accountId || !["offen", "in_pruefung", "abgebrochen"].includes(z.status)) return false;
  const account = kontoFuer(z, s);
  const opts = account ? { account } : {};
  try {
    if ((z.weg === "bezahlfeld" || z.weg === "terminal") && z.paymentIntentId) {
      const pi = await stripe("GET", `/payment_intents/${z.paymentIntentId}`, null, opts);
      if (pi.status === "succeeded") { await zahlungBezahlt(z, account); return true; }
      if (pi.status === "processing" && z.status !== "in_pruefung") { z.status = "in_pruefung"; await saveZahlung(z); }
      return false;
    }
    if (!z.checkoutSessionId) return false;
    const cs = await stripe("GET", `/checkout/sessions/${z.checkoutSessionId}`, null, opts);
    const piId = objId(cs.payment_intent);
    if (cs.payment_status === "paid" || cs.payment_status === "no_payment_required") {
      if (piId) z.paymentIntentId = piId;
      await zahlungBezahlt(z, account);
      await log("zahlung-abgeglichen", { studioId: s.id, zahlungId: z.id });
      return true;
    }
    if (cs.status === "complete" && z.status !== "in_pruefung") { if (piId) z.paymentIntentId = piId; z.status = "in_pruefung"; await saveZahlung(z); }
  } catch (e) { console.error("[abgleich]", z.id, e.message); }
  return false;
}

// Offene Zahlungslinks mit gestarteter Kasse der letzten 30 Tage abgleichen (höchstens 100 pro Lauf)
export async function offeneZahlungenAbgleichen() {
  const out = [];
  const grenze = Date.now() - 30 * 864e5;
  let n = 0;
  for (const s of await allStudios()) {
    if (!s.stripe?.accountId || s.demo) continue;
    for (const z of await zahlungenVon(s.id)) {
      if (!["offen", "in_pruefung"].includes(z.status) || !z.checkoutSessionId || new Date(z.createdAt).getTime() < grenze || n >= 100) continue;
      n++;
      if (await zahlungAbgleichen(s, z)) out.push(["zahlung-nachgetragen", s.firma, z.id]);
    }
  }
  return out;
}

// Provision, die Tattoofin an einer Zahlung endgültig verdient (brutto, inkl. USt.)
export function provisionVerdient(z) {
  if (z.status === "rueckgebucht") return 0;
  return Math.max(0, (z.gebuehrBruttoCent || 0) - (z.gebuehrErstattetCent || 0));
}

// Monatsabrechnung Provision: Die Provision wurde bei jeder Zahlung schon einbehalten. Hier entsteht die Rechnung
// (Beträge inkl. USt., in Stripe als „außerhalb von Stripe bezahlt“ markiert) und die Übersicht per E-Mail.
export async function monatsabrechnung(monat, { dryRun = false } = {}) {
  const ergebnis = [];
  for (const s of await allStudios()) {
    // Apple-Studios zahlen über den App Store: nie über Stripe abrechnen
    if (s.demo || istApple(s)) continue;
    // Umgestellte Studios: Provisions-Zahlungen aus der Zeit vor der Umstellung werden noch abgerechnet
    const umgestellt = Boolean(s.stripe?.altKonto);
    if (!umgestellt && (s.modell !== "provision" || !s.stripe?.accountId)) continue;
    const vorhanden = await getAbrechnung(s.id, monat);
    if (vorhanden && !dryRun) { ergebnis.push({ studio: s.firma, monat, status: "schon abgerechnet" }); continue; }
    // Erstattungen und verlorene Rückbuchungen mindern die Provision
    const zahlungen = (await zahlungenVon(s.id)).filter((z) => ["bezahlt", "erstattet", "rueckgebucht"].includes(z.status) && (z.bezahltAm || "").slice(0, 7) === monat && (!umgestellt || provisionZahlung(z)));
    if (umgestellt && !zahlungen.length) continue;
    const positionen = zahlungen.map((z) => {
      const betragCent = z.status === "rueckgebucht" ? 0 : gesamtCent(z) - (z.erstattetCent || 0);
      const provisionBruttoCent = provisionVerdient(z);
      return {
        zahlungId: z.id, datum: z.bezahltAm, kunde: z.kunde, beschreibung: z.beschreibung, art: z.art,
        betragCent, provisionBruttoCent, auszahlungCent: betragCent - provisionBruttoCent,
      };
    }).filter((p) => p.provisionBruttoCent > 0 || p.betragCent > 0);
    const ab = {
      studioId: s.id, monat, positionen, createdAt: now(),
      umsatzCent: positionen.reduce((a, b) => a + b.betragCent, 0),
      provisionBruttoCent: positionen.reduce((a, b) => a + b.provisionBruttoCent, 0),
    };
    ab.provisionNettoCent = netto(ab.provisionBruttoCent);
    ab.auszahlungCent = ab.umsatzCent - ab.provisionBruttoCent;
    ab.status = ab.provisionBruttoCent ? "einbehalten" : "nichts_faellig";
    if (dryRun) { ergebnis.push({ studio: s.firma, ...ab }); continue; }
    if (!ab.provisionBruttoCent && s.status === "beendet") continue;

    let rechnungUrl = "";
    if (ab.provisionBruttoCent > 0) {
      if (!s.stripe.customerId) { const c = await ensureCustomer(s); s.stripe.customerId = c.id; await saveStudio(s); }
      const txr = await taxRateId({ inklusive: true });
      await stripe("POST", "/invoiceitems", {
        customer: s.stripe.customerId, currency: "eur", amount: ab.provisionBruttoCent, tax_rates: [txr],
        description: `Tattoofin-Provision ${provisionSatz(s)} % vom Zahlbetrag (inkl. Zahlungsgebühren) auf ${positionen.length} Zahlung(en), Zahlbeträge ${(ab.umsatzCent / 100).toFixed(2)} € (${monat})`,
        metadata: { studioId: s.id, monat },
      }, { idempotencyKey: `ii-prov-${s.id}-${monat}` });
      const inv = await stripe("POST", "/invoices", {
        customer: s.stripe.customerId, collection_method: "send_invoice", days_until_due: 1, auto_advance: false,
        pending_invoice_items_behavior: "include", currency: "eur",
        description: `Tattoofin-Provision ${monat}. Bereits bei den einzelnen Zahlungen einbehalten, die Auszahlung an dich war entsprechend geringer.`,
        metadata: { studioId: s.id, typ: "provision", monat },
      }, { idempotencyKey: `inv-prov-${s.id}-${monat}` });
      const fin = await stripe("POST", `/invoices/${inv.id}/finalize`, {});
      await stripe("POST", `/invoices/${fin.id}/pay`, { paid_out_of_band: true });
      ab.stripeInvoiceId = fin.id;
      ab.rechnungUrl = rechnungUrl = fin.hosted_invoice_url || "";
      ab.rechnungNr = fin.number || "";
    }
    for (const z of zahlungen) { z.abgerechnet = monat; await saveZahlung(z); }
    await saveAbrechnung(ab);
    await notify(s, mails.monatsabrechnung(s, ab, { rechnungUrl }));
    await log("abrechnung", { studioId: s.id, monat, provisionBruttoCent: ab.provisionBruttoCent });
    ergebnis.push({ studio: s.firma, monat, umsatzCent: ab.umsatzCent, provisionBruttoCent: ab.provisionBruttoCent, provisionNettoCent: ab.provisionNettoCent, auszahlungCent: ab.auszahlungCent, zahlungen: positionen.length, rechnung: ab.rechnungNr });
  }
  if (!dryRun && ergebnis.some((e) => e.status !== "schon abgerechnet")) await sendMail({
    to: CFG.adminEmail, subject: `[Tattoofin] Monatsabrechnung ${monat} erstellt`,
    html: rahmenB({ title: `Monatsabrechnung ${monat} erstellt`, fuss: false, body: `<pre class="b-flaeche" style="margin:0 0 12px;background:#F3F5F8;border-radius:14px;padding:12px;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word">${esc(JSON.stringify(ergebnis, null, 2))}</pre>` }).html, text: JSON.stringify(ergebnis, null, 2),
  });
  return ergebnis;
}

// Läuft täglich: Erinnerungen, Vertragsende
// ---------------------------------------------------------------------------------------------------------------------
// Automatisches Nachfassen bei abgebrochener Anmeldung (Domenic 17.11.2026, „#2 umsetzen“): Wer an der Kasse aufhört, bekommt nach
// ca. 2 Stunden die persönliche Nachfass-Mail (WhatsApp-Nummer, Testwoche, Knopf „Anmeldung fortsetzen“). Je Studio höchstens einmal
// (gleiches Feld wie der Admin-Knopf: s.nachgefasstAm). Nur tagsüber (8–21 Uhr deutscher Zeit), nur bis 7 Tage nach dem Abbruch.
// Nie an Test-/Demo-Anmeldungen, App-Entwürfe (Apple 3.1.3: kein Link zur Web-Anmeldung) und das geschlossene Paket Risikofrei.
export const istTestAnmeldung = (s) => Boolean(s?.demo || s?.sandbox || /\btest\b/i.test(s?.firma || "") || /\btest\b/i.test(s?.quelle?.source || "") ||
  /@(tattoofin\.de|[a-z0-9-]+\.test|example\.(com|org|net))$/i.test(String(s?.email || "").trim()));
// Hat dieselbe Person schon ein Studio abgeschlossen (andere E-Mail, gleiche Handynummer oder gleicher Studio-Name)?
// Dann keine „Anmeldung abgebrochen“-Mails an den alten Entwurf (Fall Jasmina 19.11.2026: zwei Entwürfe, einer abgeschlossen).
const telNorm = (t) => String(t || "").replace(/\D/g, "").replace(/^(00)?49/, "0").replace(/^0+/, "");
const nameNorm = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
export function schonAbgeschlossen(s, alle) {
  const tel = telNorm(s.telefon || s.studioTelefon), name = nameNorm(s.firma), mail = normEmail(s.email);
  return alle.some((x) => x.id !== s.id && !x.demo && ["einrichtung", "live", "zahlung_offen", "gekuendigt"].includes(x.status) &&
    ((tel.length >= 6 && telNorm(x.telefon || x.studioTelefon) === tel) || (name.length >= 3 && nameNorm(x.firma) === name) || (mail && normEmail(x.email) === mail)));
}
export async function anmeldungenNachfassen(jetztD = new Date(), { abStunden = 2, bisTage = 7 } = {}) {
  const out = [];
  // Stunde in deutscher Zeit (formatToParts: „de-DE“ liefert sonst „23 Uhr“ → keine Zahl)
  const stunde = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", hour: "numeric", hourCycle: "h23" }).formatToParts(jetztD).find((x) => x.type === "hour")?.value);
  if (!Number.isFinite(stunde) || stunde < 8 || stunde >= 21) return out;
  const alleStudios = await allStudios();
  for (const s of alleStudios) {
    if (!["entwurf", "abgebrochen"].includes(s.status) || s.nachgefasstAm || istApple(s) || s.paket === "risikofrei" || istTestAnmeldung(s) || !s.email) continue;
    if (schonAbgeschlossen(s, alleStudios)) continue;
    const seitStd = (jetztD.getTime() - Date.parse(s.vertrag?.akzeptiertAm || s.createdAt)) / 3600e3;
    if (!(seitStd >= abStunden && seitStd <= bisTage * 24)) continue;
    s.nachgefasstAm = now(); s.nachgefasstAuto = true;
    await saveStudio(s);
    await notify(s, mails.anmeldungNachfassen(s, { resumeUrl: resumeUrl(s), jetzt: jetztD }));
    await log("anmeldung-nachgefasst", { studioId: s.id, automatisch: true });
    out.push(["nachgefasst", s.firma]);
  }
  return out;
}

// Geplante Einmal-Info „jetzt mit Testwoche“ (Admin: POST /api/admin/studio/:id/testwoche-info { am }): wird vom stündlichen Job
// verschickt, sobald der Zeitpunkt erreicht ist. Nur, solange die Anmeldung noch offen ist, nie an Tests, je Studio einmal (s.testwocheInfoAm).
export async function geplanteInfoMails(jetztD = new Date()) {
  const out = [];
  for (const s of await allStudios()) {
    if (!s.testwocheInfoGeplant || s.testwocheInfoAm) continue;
    if (Date.parse(s.testwocheInfoGeplant) > jetztD.getTime()) continue;
    if (!["entwurf", "abgebrochen"].includes(s.status) || istTestAnmeldung(s) || istApple(s) || !s.email) {
      s.testwocheInfoGeplant = null; s.testwocheInfoUebersprungen = { am: now(), status: s.status }; await saveStudio(s);
      out.push(["testwoche-info-uebersprungen", s.firma, s.status]); continue;
    }
    s.testwocheInfoAm = now();
    await saveStudio(s);
    await notify(s, mails.testwocheInfo(s, { resumeUrl: resumeUrl(s) }));
    await log("testwoche-info-gesendet", { studioId: s.id, geplant: s.testwocheInfoGeplant });
    out.push(["testwoche-info", s.firma]);
  }
  return out;
}

// Einladung mit Gratismonat (03.12.2026, config.mjs): 7 Tage vor dem Ende einmal das Angebot „weiter zum normalen Preis“ an das Studio mit
// Kopie (Bcc) an den Admin. Am Ende keine Mail (Domenic 03.12.: nur Einladung + Erinnerung), nur Vermerk und Protokoll. Nur Studios, die noch im Gratismonat sind (nach „weiter“
// ist zahlart abo), nie Demo-Studios. Merker in s.gratismonat (erinnertAm, abgelaufenAm), damit jede Mail nur einmal rausgeht.
export async function gratismonatJobs(heute = jetzt()) {
  const out = [];
  for (const s of await allStudios()) {
    if (!istGratismonat(s) || s.demo || !s.gratismonat?.ende || !LAUFENDE_STATUS.includes(s.status)) continue;
    const tageBis = (Date.parse(s.gratismonat.ende) - new Date(heute).getTime()) / 864e5;
    if (tageBis <= 0) {
      if (s.gratismonat.abgelaufenAm) continue;
      s.gratismonat.abgelaufenAm = now(); await saveStudio(s);
      await log("gratismonat-abgelaufen", { studioId: s.id, ende: s.gratismonat.ende });
      out.push(["gratismonat-abgelaufen", s.firma]);
    } else if (tageBis <= GRATIS_ERINNERUNG_TAGE && !s.gratismonat.erinnertAm) {
      s.gratismonat.erinnertAm = now(); await saveStudio(s);
      await notifyKopie(s, mails.gratismonatEndetBald(s, { weiterUrl: gratisWeiterUrl(s) }));
      await log("gratismonat-erinnert", { studioId: s.id, ende: s.gratismonat.ende });
      out.push(["gratismonat-erinnerung", s.firma]);
    }
  }
  return out;
}
// Studio-Mail mit Kopie an den Admin (Bcc, die Adresse sieht das Studio nicht). Demo-Studios bekommen nie Mails.
export async function notifyKopie(s, mail) {
  if (s?.demo) return false;
  return sendMail({ to: s.email, bcc: CFG.adminEmail || undefined, subject: mail.subject, html: mail.html, text: mail.text });
}
// Knopf „Weiter für 49,90 €“ in den Mails: signierter Link (60 Tage), legt den Stripe-Checkout an (netlify/functions/weiter.mjs)
export const gratisWeiterUrl = (s) => `${CFG.siteUrl}/api/weiter?id=${s.id}&t=${zweckToken(s.id, "weiter", 60 * 24)}`;
const PAKET_MONATLICH = "Tattoofin Paket Monatlich";
// Produktname und Beschreibung im Stripe-Checkout je Intervall (Woche seit 28.12.2026: „Tattoofin Paket Wöchentlich“)
const paketProdukt = (s) => `Tattoofin Paket ${aboPaketName(s)}`;
const produktBeschreibung = (s) => `Zahlungsstruktur, Studio-Portal, Studio Kit und Betreuung. Keine Provision, ${aboIntervall(s) === "woche" ? "wöchentlich abgebucht, zum Ende jeder Woche kündbar" : "monatlich kündbar"}.`;
// Weitermachen nach (oder im) Gratismonat: Abo Paket Monatlich auf dem DSX-Konto, OHNE Testwoche. Bestellung im Gratismonat: erste Abbuchung
// erst am Ende des Gratismonats (Domenic 03.12.2026: „erst nach gratis“), technisch Stripe-Abo mit trial_end = Gratisende. Stripe verlangt
// dafür mindestens 48 Stunden Vorlauf → in den letzten 2 Tagen beginnt die Bezahlung 49 Stunden nach der Bestellung (nie früher als das Ende).
// Nach dem Gratismonat: erste Monatszahlung sofort.
// Das Stripe-Konto des Studios (Connect) bleibt unverändert. Abschluss im Webhook (gratismonatWeiterAbschliessen).
export async function gratisWeiterCheckout(s) {
  if (!istGratismonat(s) || !LAUFENDE_STATUS.includes(s.status)) throw new HttpError(409, "Für dein Studio gibt es kein offenes Angebot.");
  const kunde = await ensureCustomer(s);
  if (s.stripe.customerId !== kunde.id) { s.stripe.customerId = kunde.id; await saveStudio(s); }
  await stripe("POST", `/customers/${s.stripe.customerId}`, { invoice_settings: { footer: `${CFG.firma} · ${CFG.adresse} · USt-IdNr. ${CFG.ustid}` } });
  // Preis aus der angenommenen Sondervereinbarung: v3 (ab dem Wochenpreis) → Woche, v2 und älter → Monat (CFG.monatNetto), wie dort zugesagt
  const neu = gratisStudio(s);
  const preis = aboPreisText(neu, { netto: false });
  const ende = Date.parse(s.gratismonat?.ende || "");
  const start = ende > jetzt().getTime() ? Math.max(ende, jetzt().getTime() + 49 * 3600e3) : 0;
  const startTag = start ? new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(start)) : "";
  const session = await stripe("POST", "/checkout/sessions", {
    // Klarna ist für B2B-Käufe laut Klarna-Regeln nicht erlaubt (Studios kaufen als Unternehmer).
    // Wochen-Abos nur Karte (inkl. Apple/Google Pay), kein SEPA; Monat wie bisher alles außer Klarna
    ...aboZahlarten(neu),
    mode: "subscription", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
    branding_settings: TATTOOFIN_BRANDING,
    line_items: [{
      quantity: 1, tax_rates: [await taxRateId()],
      price_data: {
        currency: "eur", unit_amount: aboNetto(neu), recurring: { interval: stripeIntervall(aboIntervall(neu)) },
        product_data: { name: paketProdukt(neu), description: produktBeschreibung(neu) },
      },
    }],
    subscription_data: { description: paketProdukt(neu), metadata: { studioId: s.id, typ: "abo", paket: "monatlich", gratismonat: "1", intervall: aboIntervall(neu) },
      ...(start ? { trial_end: Math.floor(start / 1000), trial_settings: { end_behavior: { missing_payment_method: "cancel" } } } : {}) },
    ...(start ? { payment_method_collection: "always" } : {}),
    customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
    custom_text: { submit: { message: `Du bestellst Tattoofin Paket ${aboPaketName(neu)}: ${preis}, ${start ? `heute 0 €, die erste ${aboZahlungWort(neu)} am ${startTag} nach deinem Gratismonat` : `die erste ${aboZahlungWort(neu)} heute`}. ${aboIntervall(neu) === "woche" ? "Zum Ende jeder Woche kündbar." : "Monatlich kündbar."} Die Gebühren von Stripe für Kundenzahlungen zahlst du direkt an Stripe. Es gilt der Vertrag auf ${CFG.siteUrl.replace(/^https?:\/\//, "")}${vertragFuer(aboIntervall(neu)).url}. Dein Zahlungskonto bei Stripe bleibt, wie es ist.` } },
    metadata: { studioId: s.id, typ: "abo", paket: "monatlich", gratismonat: "1", intervall: aboIntervall(neu) },
    success_url: `${CFG.siteUrl}/app.html?weiter=1#start`,
    cancel_url: `${CFG.siteUrl}/app.html#start`,
  }, { idempotencyKey: `cs-gratis-weiter-${s.id}-${new Date().toISOString().slice(0, 13)}${start ? "-t" : ""}` });
  await log("gratismonat-weiter-checkout", { studioId: s.id, sessionId: session.id });
  return session.url;
}
// Webhook checkout.session.completed (metadata.gratismonat = "1"): Studio wird ein normales Monatlich-Studio. Ab jetzt gilt die Abo-Sperre.
export async function gratismonatWeiterAbschliessen(s, session) {
  if (!istGratismonat(s)) return false;
  const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  const vorher = s.vertrag || null;
  s.vertragAlt = [...(s.vertragAlt || []), ...(vorher ? [vorher] : [])];
  // Intervall so, wie es im Checkout bestellt wurde (metadata.intervall; ältere Sitzungen ohne Feld = Monat)
  // Ältere Sitzungen ohne Feld = Monat; sonst die Zusage der Sondervereinbarung (v2 Monat, v3 Woche)
  const abo = session.metadata?.intervall === "woche" && gratisAboFelder(s).intervall === "woche" ? gratisAboFelder(s) : { monatNetto: CFG.monatNetto };
  s.vertrag = {
    version: vertragFuer(aboIntervall(abo)).version, akzeptiertAm: now(), name: vorher?.name || s.inhaber || "", art: "checkout-weiter", vertrag: true, avv: true, unternehmer: true, kmu: true,
    modell: "kauf", paket: "monatlich", preisNetto: null, ...abo, testTage: null, provisionProzent: null, checkoutSessionId: session.id || null,
  };
  s.paket = "monatlich"; s.zahlart = "abo"; delete s.intervall; delete s.wocheNetto; Object.assign(s, abo); s.testTage = null;
  // Bestellt im Gratismonat: Abo startet „trialing“ bis zum Gratisende (0 € heute). Wie die Testwoche als testBis ohne bezahltAm vermerkt, damit
  // invoice.paid die erste echte Zahlung erkennt (Mail „Paket Monatlich läuft“). testErinnert sofort gesetzt: keine Testwochen-Erinnerung.
  let zahltAb = null;
  if (subId && !(session.amount_total > 0)) {
    try { const sub = await stripe("GET", "/subscriptions/" + subId); if (sub.status === "trialing" && sub.trial_end) zahltAb = new Date(sub.trial_end * 1000).toISOString(); }
    catch (e) { await log("gratismonat-weiter-abo-lesen-fehler", { studioId: s.id, fehler: e.message }); }
    if (!zahltAb && s.gratismonat?.ende) zahltAb = s.gratismonat.ende;
  }
  if (zahltAb) { s.testBis = zahltAb; s.testErinnert = now(); delete s.bezahltAm; } else s.bezahltAm = now();
  // Im Gratismonat gekündigt und dann doch bestellt: Die Bestellung gilt, die alte Kündigung ist damit erledigt
  if (s.status === "gekuendigt" && s.kuendigung && !s.kuendigung.durchAnbieter) { s.kuendigungAlt = [...(s.kuendigungAlt || []), s.kuendigung]; s.status = s.kuendigung.vorherStatus || "einrichtung"; delete s.kuendigung; }
  s.stripe = { ...(s.stripe || {}), subscriptionId: subId || null };
  s.gratismonat = { ...(s.gratismonat || {}), weiterAm: now() };
  let rechnungUrl = "";
  if (session.invoice) {
    try { const inv = await stripe("GET", "/invoices/" + (typeof session.invoice === "string" ? session.invoice : session.invoice.id)); s.stripe.invoiceId = inv.id; rechnungUrl = inv.hosted_invoice_url || ""; } catch { /* Rechnung optional */ }
  }
  await saveStudio(s);
  // Sofort bezahlt: Standard-Mail „Paket Monatlich läuft“. Bezahlung erst nach dem Gratismonat: die Mail kommt mit der ersten Zahlung (invoice.paid).
  if (!zahltAb) await notify(s, mails.aboGestartet(s, { betragCent: session.amount_total ?? aboBrutto(s), rechnungUrl }));
  await notifyAdmin(`Gratismonat → Paket ${aboPaketName(s)} bestellt 🎉`, s, { Preis: euro(aboNetto(s)) + ` netto ${aboIntervall(s) === "woche" ? "pro Woche" : "im Monat"}`, Abo: s.stripe.subscriptionId, Gratis_bis: s.gratismonat.bisTag, Erste_Abbuchung: zahltAb ? zahltAb.slice(0, 10) : "sofort" });
  await log("gratismonat-weiter", { studioId: s.id, subscriptionId: s.stripe.subscriptionId });
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Testwoche OHNE Karte (Domenic 25.12.2026): Studios starten die Testwoche ohne Zahlungsmittel. Vor dem Ende erinnern wir einmal per Mail
// (Knopf „Karte hinterlegen“) und zeigen im Studio-Bereich einen Hinweis. Karte hinterlegen = Stripe-Checkout im Modus „setup“; der Webhook
// setzt die Karte als Zahlungsmittel des Abos. Ohne Karte beendet Stripe das Abo am Ende (trial_settings missing_payment_method: cancel):
// Studio-Status „beendet“, kurze Mail mit Knopf „Mit Karte weitermachen“ (neues Abo, sofort bezahlt).
// Studios, die mit Karte gestartet sind, laufen wie bisher (Erinnerung „läuft einfach weiter“, erste Abbuchung nach der Testwoche).
// s.testKarte: true/false = beim Start der Testwoche bzw. beim letzten Blick zu Stripe gesehen, undefined = unbekannt (Start vor dem 25.12.2026)
export const KARTE_LINK_STUNDEN = 24 * 30;
export const karteUrl = (s) => `${CFG.siteUrl}/api/karte?id=${s.id}&t=${zweckToken(s.id, "karte", KARTE_LINK_STUNDEN)}`;
// Läuft gerade eine Testwoche (Paket Monatlich, Web, noch nie bezahlt)? Nach dem Testende ohne Karte (gesperrt) nicht mehr.
export const inTestwoche = (s) => Boolean(s && !istApple(s) && s.paket === "monatlich" && s.testBis && !s.bezahltAm && s.stripe?.subscriptionId && ["einrichtung", "live"].includes(s.status) && !testendeGesperrt(s));
// Läuft die Testwoche noch (Ende in der Zukunft)? Nach dem Ende gibt es keine Karte mehr fürs alte Abo, sondern nur noch „Mit Karte weitermachen“.
export const testLaeuft = (s) => inTestwoche(s) && Date.parse(s.testBis) > jetzt().getTime();
// Testwoche ohne Karte (nur sicher bekannt: s.testKarte === false). Für Hinweis im Studio-Bereich und Knopf.
export const testOhneKarte = (s) => inTestwoche(s) && s.testKarte === false && !s.karteHinterlegtAm;
// Testwoche ohne Karte zu Ende gegangen (Stripe hat das Abo beendet): Studio gesperrt (Abo-Sperre, Grund TESTENDE_GRUND, seit 26.12.2026),
// weitermachen mit neuem Abo möglich. Gilt auch, wenn der Admin die Sperre von Hand ausgesetzt hat (aboAusnahme): Weitermachen bleibt der Weg.
export const testEndeOhneKarte = (s) => testendeGesperrt(s);

// Hat das Abo ein Zahlungsmittel? Abo (default_payment_method/default_source) oder Kunde (invoice_settings.default_payment_method/default_source)
export async function aboZahlungsmittel(s) {
  const sub = await stripe("GET", "/subscriptions/" + s.stripe.subscriptionId);
  let hat = Boolean(sub.default_payment_method || sub.default_source);
  if (!hat && s.stripe.customerId) {
    const kunde = await stripe("GET", "/customers/" + s.stripe.customerId);
    hat = Boolean(kunde?.invoice_settings?.default_payment_method || kunde?.default_source);
  }
  return { status: sub.status, hat, trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null };
}

// Erinnerung „Karte hinterlegen, sonst endet dein Test am …“: nur in der Testwoche, nur wenn das Abo bei Stripe „trialing“ ist und kein
// Zahlungsmittel hat, je Studio genau einmal (s.karteErinnertAm). Auslöser: Webhook customer.subscription.trial_will_end (3 Tage vorher) oder
// der tägliche Job (ca. 2 Tage vorher), was zuerst kommt. Mit Karte: nichts senden, nur s.testKarte = true merken.
// Rückgabe { gesendet, karte, grund }
export async function karteErinnern(s, { quelle = "job" } = {}) {
  if (!inTestwoche(s)) return { gesendet: false, grund: "keine-testwoche" };
  if (s.karteErinnertAm) return { gesendet: false, grund: "schon-erinnert" };
  if (s.karteHinterlegtAm) return { gesendet: false, karte: true, grund: "karte-hinterlegt" };
  const z = await aboZahlungsmittel(s);
  if (z.hat) { if (s.testKarte !== true) { s.testKarte = true; await saveStudio(s); } return { gesendet: false, karte: true, grund: "karte-da" }; }
  if (z.status !== "trialing") return { gesendet: false, grund: "abo-" + z.status };
  const testBis = z.trialEnd || s.testBis;
  s.testKarte = false; s.karteErinnertAm = now(); s.testErinnert = s.testErinnert || now();
  await saveStudio(s);
  await notify(s, mails.testwocheKarteFehlt(s, { testBis, karteUrl: karteUrl(s) }));
  await log("testwoche-karte-erinnert", { studioId: s.id, quelle, testBis });
  return { gesendet: true, karte: false };
}

// Stripe-Checkout „Karte hinterlegen“ (Modus setup) für ein Studio in der Testwoche. Nach Erfolg: Webhook → karteHinterlegtAbschliessen.
export async function karteCheckout(s) {
  if (!testLaeuft(s)) throw new HttpError(409, "Für dein Studio läuft gerade keine Testwoche.");
  const bis = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(s.testBis));
  const preis = aboPreisText(s, { netto: false });
  const session = await stripe("POST", "/checkout/sessions", {
    mode: "setup", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
    payment_method_types: ["card"], branding_settings: TATTOOFIN_BRANDING,
    setup_intent_data: { metadata: { studioId: s.id, typ: "karte", subscriptionId: s.stripe.subscriptionId } },
    custom_text: { submit: { message: `Heute wird nichts abgebucht. Deine Testwoche läuft bis ${bis}. Danach ${preis} von dieser Karte, ${aboKuendbar(s)} im Studio-Bereich.` } },
    metadata: { studioId: s.id, typ: "karte", subscriptionId: s.stripe.subscriptionId },
    success_url: `${CFG.siteUrl}/app.html?karte=1#start`,
    cancel_url: `${CFG.siteUrl}/app.html#start`,
  }, { idempotencyKey: `cs-karte-${s.id}-${new Date().toISOString().slice(0, 13)}` });
  await log("karte-checkout", { studioId: s.id, sessionId: session.id });
  return session.url;
}

// Webhook checkout.session.completed (mode setup, metadata.typ karte): Karte als Zahlungsmittel des Abos und des Kunden setzen.
// Ist das Abo bei Stripe nicht mehr trialing/active (Testwoche schon vorbei, Abo beendet), lässt sich die Karte nicht mehr ans Abo hängen:
// Karte nur beim Kunden als Standard setzen, Studio in den Weg „Mit Karte weitermachen“ (neues Abo) führen, Admin-Hinweis. Kein Fehler (Webhook 200).
// Schon einmal abgeschlossen (s.karteHinterlegtAm): Karte wird trotzdem übernommen, aber keine zweite Mail an Studio und Admin.
export async function karteHinterlegtAbschliessen(s, session) {
  const siId = typeof session.setup_intent === "string" ? session.setup_intent : session.setup_intent?.id;
  if (!siId) { await log("karte-ohne-setup-intent", { studioId: s.id, sessionId: session.id }); return false; }
  const si = await stripe("GET", "/setup_intents/" + siId);
  const pm = typeof si?.payment_method === "string" ? si.payment_method : si?.payment_method?.id;
  if (!pm) { await log("karte-ohne-zahlungsmittel", { studioId: s.id, setupIntent: siId }); return false; }
  const subId = session.metadata?.subscriptionId || s.stripe?.subscriptionId;
  // Nur das aktuelle Abo des Studios (eine alte Sitzung zu einem beendeten Abo ändert nichts)
  if (!subId || subId !== s.stripe?.subscriptionId) { await log("karte-fremdes-abo", { studioId: s.id, subId }); return false; }
  await stripe("POST", `/customers/${s.stripe.customerId}`, { invoice_settings: { default_payment_method: pm } });
  const sub = await stripe("GET", "/subscriptions/" + subId);
  if (!["trialing", "active"].includes(sub?.status)) {
    // Testwoche schon vorbei. Nur wenn Stripe das Abo wirklich beendet hat (canceled/incomplete_expired, wie karteOderWeiterCheckout):
    // Studio (falls noch nicht geschehen) als „Testwoche ohne Karte beendet“ sperren → Knopf „Karte hinterlegen und weitermachen“ (neues Abo).
    // Anderer Stand (z. B. past_due, incomplete, paused): nichts beenden, nur Admin-Hinweis mit dem echten Status (Prüfer-Hinweis 26.12.2026).
    const beendet = ["canceled", "incomplete_expired"].includes(sub?.status);
    if (beendet && !testEndeOhneKarte(s) && istTestendeOhneKarte(s, sub)) await testendeOhneKarteAbschliessen(s, sub, { quelle: "karte-nach-testende" });
    s.karteNachTestendeAm = now(); await saveStudio(s);
    await log("karte-nach-testende", { studioId: s.id, subscriptionId: subId, aboStatus: sub?.status || null, studioStatus: s.status, gesperrt: testEndeOhneKarte(s) });
    if (testEndeOhneKarte(s)) {
      await notifyAdmin("Karte nach dem Ende der Testwoche hinterlegt: Studio muss mit Karte weitermachen (neues Abo)", s, { Abo: subId, Abo_Status: sub?.status || "", Studio_Status: s.status,
        Was_jetzt: "Karte ist beim Stripe-Kunden als Standard gespeichert. Das alte Abo ist beendet, es wird nichts abgebucht. Das Studio ist gesperrt und sieht im Studio-Bereich und in der Mail den Knopf „Karte hinterlegen und weitermachen“." });
    } else {
      await notifyAdmin("Karte hinterlegt, aber Abo läuft nicht: bitte prüfen", s, { Abo: subId, Abo_Status: sub?.status || "unbekannt", Studio_Status: s.status,
        Was_jetzt: `Karte ist beim Stripe-Kunden als Standard gespeichert. Das Abo steht bei Stripe auf „${sub?.status || "unbekannt"}“ und wurde NICHT beendet. Bitte in Stripe nachsehen.` });
    }
    return true;
  }
  await stripe("POST", `/subscriptions/${subId}`, { default_payment_method: pm });
  const schonHinterlegt = Boolean(s.karteHinterlegtAm);
  s.testKarte = true; s.karteHinterlegtAm = s.karteHinterlegtAm || now();
  await saveStudio(s);
  await log("karte-hinterlegt", { studioId: s.id, subscriptionId: subId, wiederholt: schonHinterlegt });
  if (schonHinterlegt) return true;
  if (s.testBis && !s.bezahltAm) await notify(s, mails.karteHinterlegt(s, { testBis: s.testBis }));
  await notifyAdmin(`Karte hinterlegt: Testwoche geht in Paket ${aboPaketName(s)} über 💳`, s, { Abo: subId, Testwoche_bis: (s.testBis || "").slice(0, 10), Erste_Abbuchung: "am Ende der Testwoche" });
  return true;
}

// Webhook customer.subscription.deleted: Testwoche ohne Karte zu Ende (Stripe hat das Abo am Ende der Testwoche beendet).
// true = so behandelt (Aufrufer macht dann nichts weiter, keine Abo-Sperre). Status wie nach einer Kündigung zum Ende: „beendet“.
export function istTestendeOhneKarte(s, sub) {
  if (!s || s.demo || istApple(s) || testendeGesperrt(s) || !s.testBis || s.bezahltAm || s.kuendigung || ["gekuendigt", "beendet", "erstattet"].includes(s.status)) return false;
  if (!sub || sub.id !== s.stripe?.subscriptionId) return false;
  if (sub.default_payment_method || sub.default_source) return false;
  const ende = Number(sub.ended_at || sub.canceled_at) || Math.floor(Date.now() / 1000);
  const trialEnde = Number(sub.trial_end) || Math.floor(Date.parse(s.testBis) / 1000);
  return ende >= trialEnde - 3600;
}
// Seit 26.12.2026 (Domenic: „wichtig ist dass es automatisch sperrt nach 7 tagen“): NICHT mehr „beendet“, sondern gesperrt wie bei unbezahltem
// Abo (abo-sperre.aboSperren, Grund TESTENDE_GRUND, sofort). Status bleibt (einrichtung/live), Anmelden geht weiter, Funktionen sind gesperrt,
// offene Kassen der Endkunden werden beendet (wie bei jeder Abo-Sperre). Mail „Zugang pausiert, mit Karte sofort weiter“.
// Auslöser: Webhook customer.subscription.deleted, Tagesjob (falls das Ereignis fehlt), Karte nach dem Testende, Knopf nach dem Testende.
// Idempotent: schon gesperrt → nichts (keine zweite Mail).
export async function testendeOhneKarteAbschliessen(s, sub, { quelle = "webhook" } = {}) {
  if (testendeGesperrt(s)) return false;
  const zum = now();
  s.testKarte = false; s.testendeAm = zum;
  s.stripe.aboBeendetAm = zum;
  await saveStudio(s);
  const { aboSperren } = await import("./abo-sperre.mjs");
  const neu = await aboSperren(s, { grund: TESTENDE_GRUND, quelle, mitStudioMail: false });
  await log("abo.testwoche-ohne-karte-gesperrt", { studioId: s.id, subscriptionId: sub.id, quelle, neu });
  if (!neu) return false;
  await notify(s, mails.testwocheOhneKarteBeendet(s, { weiterUrl: karteUrl(s) }));
  return true;
}

// Weitermachen nach einer Testwoche ohne Karte: neues Abo zum Preis DES STUDIOS (Woche bzw. Bestand Monat), erste Zahlung sofort (keine zweite Testwoche).
// Abschluss im Webhook (metadata.neustart = "1") → neustartAbschliessen.
export async function neustartCheckout(s) {
  if (!testEndeOhneKarte(s)) throw new HttpError(409, "Für dein Studio gibt es gerade nichts zum Weitermachen.");
  const kunde = await ensureCustomer(s);
  if (s.stripe.customerId !== kunde.id) { s.stripe.customerId = kunde.id; await saveStudio(s); }
  // Preis und Intervall DES STUDIOS (Bestand ohne s.intervall = Monat mit s.monatNetto, Wochen-Studios = Woche)
  const aboNettoCent = aboNetto(s);
  await stripe("POST", `/customers/${s.stripe.customerId}`, { invoice_settings: { footer: RECHNUNG_FUSS } });
  const session = await stripe("POST", "/checkout/sessions", {
    // Klarna ist für B2B-Käufe laut Klarna-Regeln nicht erlaubt (Studios kaufen als Unternehmer).
    // Wochen-Abos nur Karte (inkl. Apple/Google Pay), kein SEPA; Monat wie bisher alles außer Klarna
    ...aboZahlarten(s),
    mode: "subscription", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
    branding_settings: TATTOOFIN_BRANDING,
    line_items: [{
      quantity: 1, tax_rates: [await taxRateId()],
      price_data: {
        currency: "eur", unit_amount: aboNettoCent, recurring: { interval: stripeIntervall(aboIntervall(s)) },
        product_data: { name: paketProdukt(s), description: produktBeschreibung(s) },
      },
    }],
    subscription_data: { description: paketProdukt(s), metadata: { studioId: s.id, typ: "abo", paket: "monatlich", neustart: "1", ...(aboIntervall(s) === "woche" ? { intervall: "woche" } : {}) } },
    customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
    custom_text: { submit: { message: `Du machst mit Tattoofin Paket ${aboPaketName(s)} weiter: ${aboPreisText(s, { netto: false })}, die erste ${aboZahlungWort(s)} heute. ${aboIntervall(s) === "woche" ? "Zum Ende jeder Woche kündbar" : "Monatlich kündbar"} im Studio-Bereich.` } },
    metadata: { studioId: s.id, typ: "abo", paket: "monatlich", neustart: "1" },
    success_url: `${CFG.siteUrl}/app.html?weiter=1#start`,
    cancel_url: `${CFG.siteUrl}/app.html#start`,
  }, { idempotencyKey: `cs-neustart-${s.id}-${new Date().toISOString().slice(0, 13)}` });
  await log("neustart-checkout", { studioId: s.id, sessionId: session.id });
  return session.url;
}
// Abschluss „Karte hinterlegen und weitermachen“: neues Abo eintragen und die Sperre SOFORT aufheben (abo-sperre.aboEntsperren).
// Auslöser: checkout.session.completed (metadata.neustart) oder invoice.paid des neuen Abos, was zuerst kommt. Idempotent (nur solange gesperrt).
export async function neustartAbschliessen(s, session, { quelle = "webhook" } = {}) {
  if (!testEndeOhneKarte(s)) { await log("neustart-uebergangen", { studioId: s.id, status: s.status }); return false; }
  const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (!subId) { await log("neustart-ohne-abo", { studioId: s.id }); return false; }
  const altesAbo = s.stripe?.subscriptionId || null;
  s.testendeHistorie = [...(s.testendeHistorie || []), { testBis: s.testBis || null, testendeAm: s.testendeAm || null, altesAbo, neustartAm: now() }].slice(-5);
  s.stripe = { ...(s.stripe || {}), subscriptionId: subId };
  delete s.stripe.aboBeendetAm;
  s.bezahltAm = now(); s.neustartAm = now(); s.testKarte = true;
  let rechnungUrl = "";
  const invId = typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
  if (invId) {
    try { const inv = await stripe("GET", "/invoices/" + invId); s.stripe.invoiceId = inv.id; rechnungUrl = inv.hosted_invoice_url || ""; } catch { /* Rechnung optional */ }
  }
  await saveStudio(s);
  const { aboEntsperren } = await import("./abo-sperre.mjs");
  await aboEntsperren(s, "neustart_mit_karte", quelle);
  await notify(s, mails.aboGestartet(s, { betragCent: session.amount_total ?? aboBrutto(s), rechnungUrl }));
  await notifyAdmin(`Nach Testwoche ohne Karte: Paket ${aboPaketName(s)} gestartet, Sperre aufgehoben 🎉`, s, { Abo: s.stripe.subscriptionId, Altes_Abo: altesAbo || "–", Erste_Zahlung: euro(session.amount_total || 0) + " brutto" });
  await log("neustart", { studioId: s.id, subscriptionId: s.stripe.subscriptionId, quelle });
  return true;
}
// Karte hinterlegen (Testwoche) bzw. weitermachen (nach der Testwoche ohne Karte): eine Adresse für Mail-Link und Knopf
// Testwoche schon vorbei, aber Stripes Meldung (customer.subscription.deleted) noch nicht da: bei Stripe nachsehen. Ist das Abo beendet,
// wie im Webhook abschließen und gleich „Mit Karte weitermachen“ (neues Abo). Läuft es bei Stripe noch, kurz warten lassen (keine Karte mehr ans alte Abo).
export async function karteOderWeiterCheckout(s) {
  if (testEndeOhneKarte(s)) return neustartCheckout(s);
  if (inTestwoche(s) && !testLaeuft(s)) {
    const sub = await stripe("GET", "/subscriptions/" + s.stripe.subscriptionId);
    if (["canceled", "incomplete_expired"].includes(sub.status) && istTestendeOhneKarte(s, sub)) {
      await testendeOhneKarteAbschliessen(s, sub, { quelle: "knopf" });
      return neustartCheckout(s);
    }
    throw new HttpError(409, "Deine Testwoche ist gerade zu Ende gegangen. Bitte versuche es in ein paar Minuten noch einmal, dann kannst du mit Karte weitermachen.");
  }
  return karteCheckout(s);
}

export async function taeglicheJobs(heute = new Date()) {
  const out = [];
  try { out.push(...(await gratismonatJobs(process.env.TF_JETZT ? jetzt() : heute))); } catch (e) { out.push(["gratismonat-fehler", e.message]); }
  // Zahlungen, die bezahlt wurden, deren Webhook aber fehlte, nachtragen
  out.push(...(await offeneZahlungenAbgleichen()));
  // Bezahlte Zahlungen, bei denen Stripe Transfer-/Gebühren-IDs erst nach dem Webhook geliefert hat (Klarna), nachtragen
  out.push(...(await stripeDatenNachholen()));
  // Kurz-Anfragen von /studios nach 6 Monaten löschen (Datenschutzerklärung, Abschnitt Anfrageformular)
  const grenze = new Date(Date.now() - 183 * 864e5).toISOString();
  for (const k of await store.list("anfrage/")) if (k.slice(8) < grenze) { await store.del(k); out.push(["anfrage-geloescht", k]); }
  // App-Geräte: widerrufene nach 30 Tagen, ungenutzte nach 180 Tagen löschen (Datenschutzerklärung „Tattoofin-App für Studios“)
  try { out.push(...(await geraeteAufraeumen())); } catch (e) { out.push(["app-geraete-aufraeumen-fehler", e.message]); }
  // Abgelaufene Plätze der atomaren Grenzen der App-Anmeldung (rl/app…/<fenster>/<n>) löschen
  try { const n = await plaetzeAufraeumen(); if (n) out.push(["app-grenzen-aufgeraeumt", n]); } catch (e) { out.push(["app-grenzen-aufraeumen-fehler", e.message]); }
  // Rückfall, falls payout.paid/payout.failed am Connect-Endpoint nicht abonniert ist: fehlende Auszahlungs-Mitteilungen nachholen
  try { out.push(...(await auszahlungenNachholen())); } catch (e) { out.push(["auszahlungen-nachholen-fehler", e.message]); }
  // Apple: Doppelschutz der Server-Benachrichtigungen nach 90 Tagen löschen, abgelaufene Registrier-Codes nach einem Tag
  try { out.push(...(await appleAufraeumen())); } catch (e) { out.push(["apple-aufraeumen-fehler", e.message]); }
  // QR-Aufsteller aus Holz (eingestellt): Logos ohne Bestellung löschen
  try { out.push(...(await aufstellerLogosAufraeumen())); } catch (e) { out.push(["aufsteller-logos-aufraeumen-fehler", e.message]); }
  // Abo-Sperre (30.11.2026): Rückfall, falls ein Stripe-Ereignis fehlt. Entsperrt immer, sperrt nur mit TF_ABO_ABGLEICH=sperren (sonst Admin-Mail).
  // Dynamischer Import: abo-sperre.mjs nutzt selbst notifyAdmin aus dieser Datei.
  try { out.push(...(await (await import("./abo-sperre.mjs")).abosTaeglich())); } catch (e) { out.push(["abo-abgleich-fehler", e.message]); }
  const studiosFuerAbgleich = await allStudios();
  for (const s of studiosFuerAbgleich) {
    if (s.demo) continue;
    const alterStd = (Date.now() - new Date(s.createdAt).getTime()) / 3600e3;
    // App-Entwürfe (Anmeldung in der App ohne Kauf): keine Erinnerungs-Mail (die würde auf die Web-Anmeldung führen, Apple 3.1.3),
    // nach 30 Tagen ohne Kauf löschen
    if (s.status === "entwurf" && istApple(s)) {
      const ablauf = Date.parse(s.appEntwurf?.ablauf || "") || new Date(s.createdAt).getTime() + 30 * 864e5;
      if (ablauf < Date.now()) { await appEntwurfLoeschen(s); out.push(["app-entwurf-geloescht", s.id]); }
      continue;
    }
    // Apple-Studios: hat Apple eine Verlängerung nicht gemeldet? Einmal pro Zeitraum Admin-Mail, KEINE Sperre ohne Apple-Ereignis
    if (istApple(s) && ["aktiv", "gekuendigt", "zahlungsproblem"].includes(s.apple?.status) && s.apple?.laeuftBis &&
      Date.parse(s.apple.laeuftBis) + 72 * 3600e3 < Date.now() && s.apple.fehltGemeldetFuer !== s.apple.laeuftBis) {
      s.apple.fehltGemeldetFuer = s.apple.laeuftBis; await saveStudio(s);
      await notifyAdmin("Apple hat keine Verlängerung gemeldet – Benachrichtigungen prüfen", s, { Laeuft_bis: s.apple.laeuftBis, Apple_Status: s.apple.status, Transaktion: s.apple.originalTransactionId, Hinweis: "Studio ist NICHT gesperrt. Im App Store Connect prüfen, ob die Server-Benachrichtigungen ankommen." });
      out.push(["apple-verlaengerung-fehlt", s.firma]);
    }
    // Alte Entwürfe im (geschlossenen) Paket Risikofrei bekommen keine Erinnerung: Der Link würde in eine Sackgasse führen.
    if (s.status === "entwurf" && !s.erinnertAbbruch && alterStd > 20 && s.paket !== "risikofrei" && !istTestAnmeldung(s) && !schonAbgeschlossen(s, studiosFuerAbgleich)) {
      s.erinnertAbbruch = now(); await saveStudio(s);
      await notify(s, mails.anmeldungAbgebrochen(s, { resumeUrl: resumeUrl(s) }));
      out.push(["abbruch-erinnerung", s.firma]);
    }
    // Stripe-Konto nach 2 und 7 Tagen noch nicht freigegeben → erinnern (nicht bei Apple-Testkäufen: dort ist die Stripe-Einrichtung aus)
    if (["einrichtung", "zahlung_offen"].includes(s.status) && !s.stripe?.chargesEnabled && !(istApple(s) && s.sandbox && !appleCfg().sandboxStripe)) {
      const seit = (Date.now() - new Date(s.vertrag?.akzeptiertAm || s.createdAt).getTime()) / 864e5;
      const stufe = seit > 7 ? 2 : seit > 2 ? 1 : 0;
      if (stufe > (s.connectErinnert || 0)) {
        s.connectErinnert = stufe; await saveStudio(s);
        // Wer nach 2 Tagen noch nicht fertig ist, bekommt den sicheren Weg über die Stripe-Seite (funktioniert auch, wenn die eingebettete Einrichtung hakt)
        await notify(s, mails.connectErinnerung(s, { connectUrl: connectUrlGehostet(s) }));
        if (stufe === 2) await notifyAdmin("Stripe-Konto seit 7 Tagen nicht fertig: bitte anrufen", s, {});
        out.push(["connect-erinnerung", s.firma, stufe]);
      }
    }
    // Testwoche (17.11.2026): ca. 2 Tage vor dem Ende einmal erinnern (Preis, Kündigen-Weg). Nicht nach Kündigung, nicht nach erster Zahlung.
    // Seit 25.12.2026 (Testwoche ohne Karte): Hat das Abo kein Zahlungsmittel, kommt stattdessen „Karte hinterlegen, sonst endet dein Test“.
    if (s.testBis && !s.bezahltAm && !s.testErinnert && ["einrichtung", "live"].includes(s.status)) {
      const tageBis = (Date.parse(s.testBis) - heute.getTime()) / 864e5;
      if (tageBis > 0 && tageBis <= 2.5) {
        let k = { karte: s.testKarte === true || Boolean(s.karteHinterlegtAm) };
        if (!k.karte && inTestwoche(s)) {
          try { k = await karteErinnern(s, { quelle: "job" }); }
          catch (e) { k = { fehler: e.message }; await log("testwoche-karte-pruefen-fehler", { studioId: s.id, fehler: e.message }); }
        } else if (!k.karte) k = { karte: true };
        if (k.gesendet) out.push(["testwoche-karte-fehlt", s.firma]);
        else if (k.fehler) out.push(["testwoche-karte-pruefen-fehler", s.firma, k.fehler]);
        else if (k.karte) {
          s.testErinnert = now(); await saveStudio(s);
          await notify(s, mails.testwocheEndetBald(s, { testBis: s.testBis }));
          out.push(["testwoche-endet-bald", s.firma]);
        }
      }
    }
    // Rückfall, falls customer.subscription.deleted nicht abonniert ist: Testwoche vorbei, nie bezahlt, Abo bei Stripe beendet → wie im Webhook
    if (inTestwoche(s) && Date.parse(s.testBis) < heute.getTime() - 3600e3) {
      try {
        const sub = await stripe("GET", "/subscriptions/" + s.stripe.subscriptionId);
        if (["canceled", "incomplete_expired"].includes(sub.status) && istTestendeOhneKarte(s, sub)) {
          if (await testendeOhneKarteAbschliessen(s, sub, { quelle: "taeglich" })) out.push(["testwoche-ohne-karte-gesperrt", s.firma]);
        }
      } catch (e) { out.push(["testwoche-ende-pruefen-fehler", s.firma, e.message]); }
    }
    if (s.status === "gekuendigt" && s.kuendigung?.zum) {
      const tageBis = (new Date(s.kuendigung.zum) - heute) / 864e5;
      if (tageBis <= 7 && tageBis > 0 && !s.kuendigung.erinnert) {
        s.kuendigung.erinnert = now(); await saveStudio(s);
        await notify(s, mails.vertragsendeBald(s, { zum: s.kuendigung.zum }));
        out.push(["ende-bald", s.firma]);
      }
      if (tageBis <= 0) {
        s.status = "beendet"; s.vertragsende = s.kuendigung.zum; await saveStudio(s);
        await notify(s, mails.vertragsende(s));
        await notifyAdmin("Vertrag beendet: Verbindung zum Stripe-Konto trennen, Daten nach Frist löschen", s, {});
        out.push(["beendet", s.firma]);
      }
    }
  }
  return out;
}

// App-Entwurf ohne Kauf löschen (Studio, Index der App-Kennung, E-Mail-/Slug-Index nur, wenn er auf diesen Entwurf zeigt)
export async function appEntwurfLoeschen(s) {
  const uuid = s.appEntwurf?.appAccountToken;
  if (uuid && (await store.get("idx/appentwurf/" + uuid)) === s.id) await store.del("idx/appentwurf/" + uuid);
  for (const k of [s.email && "idx/email/" + s.email.toLowerCase(), s.email && "idx/emailn/" + normEmail(s.email), s.slug && "idx/slug/" + s.slug]) {
    if (k && (await store.get(k)) === s.id) await store.del(k);
  }
  await store.del("studio/" + s.id);
  await log("app-entwurf-geloescht", { studioId: s.id });
}
async function appleAufraeumen(jetzt = Date.now()) {
  const out = [];
  for (const k of await store.list("apple/notif/")) {
    const v = await store.get(k);
    if (!v?.am || Date.parse(v.am) < jetzt - 90 * 864e5) { await store.del(k); out.push(["apple-notif-geloescht", k.slice(12)]); }
  }
  for (const k of await store.list("appreg/")) {
    const v = await store.get(k);
    if (!v || Number(v.exp) < jetzt - 864e5) await store.del(k);
  }
  return out;
}

export async function kontoAbgleichen(s, acct) {
  const vorher = Boolean(s.stripe.chargesEnabled);
  s.stripe.chargesEnabled = Boolean(acct.charges_enabled);
  s.stripe.payoutsEnabled = Boolean(acct.payouts_enabled);
  s.stripe.detailsSubmitted = Boolean(acct.details_submitted);
  // Klarna auf dem eigenen Konto schaltet das Studio selbst ein (Stripe: klarna_payments), hier nur der Stand fürs Dashboard
  if (acct.capabilities) s.stripe.klarnaAktiv = acct.capabilities.klarna_payments === "active";
  // Was Stripe noch braucht (für Admin/Dashboard), und wann zuletzt abgeglichen (Webhook oder „jetzt abgleichen“)
  const r = acct.requirements || {};
  s.stripe.offen = { faellig: (r.currently_due || []).slice(0, 20), ueberfaellig: (r.past_due || []).slice(0, 20), inPruefung: (r.pending_verification || []).slice(0, 20), sperrgrund: r.disabled_reason || null };
  s.stripe.abgeglichenAm = new Date().toISOString();
  // Nur wenn noch gar keine Adresse da ist (auch keine unbestätigte private), damit nichts Eigenes überschrieben wird
  const vorschlag = !String(s.strasse || "").trim() ? connectAdresse(acct) : null;
  if (vorschlag) { const { privat, ...adr } = vorschlag; Object.assign(s, adr, { adresseQuelle: privat ? "connect-privat" : "connect", adresseBestaetigt: false }); }
  await saveStudio(s);
  if (!vorher && s.stripe.chargesEnabled) {
    await notify(s, mails.kontoFreigegeben(s));
    await notifyAdmin("Stripe-Konto freigegeben: Zahlungsarten + Branding einrichten", s, {});
  }
}


// ---------------------------------------------------------------------------------------------------------------------
// Kündigung durch das Studio (Dashboard: POST/DELETE /api/portal/kuendigung, App: POST /api/app/konto-loeschen).
// Geld-zurück-Garantie: nur Einmalzahlung (und Altverträge „Kauf“), nicht Monatlich und nicht Geschenk
export const hatGarantie = (s) => s.modell === "kauf" && ["einmal"].includes(paketVon(s).id);
// mitMails=false: keine Bestätigungs-Mail an das Studio und keine Admin-Mail (die App schickt stattdessen die Löschanfrage-Mail)
export async function kuendigungEinreichen(s, { grund = "", garantie: wunschGarantie = false, quelle, mitMails = true } = {}) {
  if (["gekuendigt", "beendet", "erstattet"].includes(s.status)) throw new HttpError(400, "Der Vertrag ist bereits gekündigt.");
  const garantie = Boolean(wunschGarantie) && hatGarantie(s) && s.stripe?.paymentIntentId &&
    (!s.goLiveAt || Date.now() - new Date(s.goLiveAt).getTime() <= CFG.garantieTage * 864e5);
  // Paket Monatlich: Ende des laufenden Abrechnungsmonats des Abos (Stripe beendet das Abo dann selbst)
  let zum = garantie ? now() : kuendigungsDatum(jetzt(), s);
  // Apple-Abo: Vertrag endet mit dem bezahlten Zeitraum (die Zahlungen an Apple beendet das Studio selbst in seinem Apple-Account)
  if (istApple(s)) zum = s.apple?.laeuftBis || kuendigungsDatum();
  // Gratismonat: endet ohnehin automatisch, Kündigung höchstens bis zu dessen Ende (nicht länger)
  else if (!garantie && istGratismonat(s) && s.gratismonat?.ende && Date.parse(s.gratismonat.ende) < Date.parse(zum)) zum = s.gratismonat.ende;
  else if (!garantie && s.paket === "monatlich" && s.stripe?.subscriptionId) {
    // Wochen-Abo: liefert Stripe kein Datum, gilt das Ende der laufenden Abo-Woche (kuendigungsDatum mit Studio), nicht das Monatsende
    try { zum = (await aboKuendigen(s, true)) || zum; }
    catch (e) {
      // Wochen-Abo: Periodenende der laufenden Woche wenn möglich direkt bei Stripe lesen, sonst bleibt der Ersatz aus kuendigungsDatum
      if (aboIntervall(s) === "woche") {
        try { const sub = await stripe("GET", "/subscriptions/" + s.stripe.subscriptionId); if (sub?.current_period_end) zum = new Date(sub.current_period_end * 1000).toISOString(); } catch { /* Ersatzdatum bleibt */ }
      }
      await notifyAdmin("⚠️ Abo konnte bei Stripe nicht gekündigt werden – bitte im Stripe-Dashboard zum Periodenende kündigen", s, { Abo: s.stripe.subscriptionId, Fehler: e.message, zum });
    }
  }
  s.kuendigung = { eingegangenAm: now(), zum, grund: clean(grund, 1000), garantie: Boolean(garantie), vorherStatus: s.status, ...(quelle ? { quelle } : {}) };
  s.status = "gekuendigt";
  await saveStudio(s);
  await log("kuendigung", { studioId: s.id, garantie, ...(quelle ? { quelle } : {}) });
  if (garantie) await notifyAdmin("⚠️ Garantie-Erstattung angefordert: bitte im Admin erstatten", s, { Grund: s.kuendigung.grund });
  else if (mitMails) {
    await notify(s, mails.kuendigung(s, { zum: s.kuendigung.zum }));
    await notifyAdmin("Kündigung eingegangen", s, { zum: s.kuendigung.zum, Grund: s.kuendigung.grund });
  }
  return s;
}

// Kündigung zurücknehmen. Entfernt auch eine Löschanfrage aus der App (s.loeschAnfrage).
export async function kuendigungZuruecknehmen(s) {
  if (s.status !== "gekuendigt" || s.kuendigung?.garantie) throw new HttpError(400, "Keine offene Kündigung, die zurückgenommen werden kann.");
  if (s.kuendigung?.durchAnbieter) throw new HttpError(409, "Diese Kündigung kam von Tattoofin. Bitte melde dich bei uns.");
  if (istApple(s) && ["abgelaufen", "erstattet", "widerrufen"].includes(s.apple?.status)) throw new HttpError(409, "Dein Abo ist schon beendet. Schließ es in der App neu ab.");
  if (s.paket === "monatlich" && s.stripe?.subscriptionId) {
    if (s.stripe.aboBeendetAm || new Date(s.kuendigung.zum) <= new Date()) throw new HttpError(409, "Dein Abo ist schon beendet. Bitte melde dich bei uns, dann starten wir es neu.");
    try { await aboKuendigen(s, false); }
    catch (e) { throw new HttpError(502, "Die Kündigung konnte gerade nicht zurückgenommen werden. Bitte versuch es gleich noch einmal oder schreib uns."); }
  }
  s.status = s.kuendigung.vorherStatus || (s.goLiveAt ? "live" : "einrichtung");
  s.kuendigungHistorie = [...(s.kuendigungHistorie || []), { ...s.kuendigung, zurueckgenommenAm: now() }];
  s.kuendigung = null;
  if (s.loeschAnfrage) {
    s.loeschAnfrageHistorie = [...(s.loeschAnfrageHistorie || []), { ...s.loeschAnfrage, zurueckgenommenAm: now() }];
    delete s.loeschAnfrage;
  }
  await saveStudio(s);
  await notify(s, mails.kuendigungZurueck(s));
  await notifyAdmin("Kündigung zurückgenommen", s, {});
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// Auszahlungen (Stripe payout.paid / payout.failed am Connect-Konto des Studios) → Mitteilung an die App.
// Doppelschutz: push/payout/<id> wird atomar angelegt (Webhook und täglicher Rückfall teilen ihn). Wirft nie.
export async function auszahlungMelden(s, po) {
  try {
    if (!s || !po?.id || !["paid", "failed"].includes(po.status)) return false;
    if (!(await store.setNeu("push/payout/" + po.id, { am: now(), studioId: s.id, status: po.status }))) return false;
    await log("auszahlung-" + (po.status === "paid" ? "angekommen" : "fehlgeschlagen"), { studioId: s.id, payoutId: po.id, betragCent: po.amount });
    await mitZeitlimit(pushAnStudio(s, "auszahlungen", nachrichtAuszahlung(po)));
    return true;
  } catch (e) { console.error("[auszahlung]", e.message); return false; }
}

// Täglicher Rückfall: Auszahlungen der letzten 48 Stunden je Studio mit Konto (nur Studios mit App-Geräten, die Auszahlungs-
// Mitteilungen wollen und einen Push-Token haben; nur wenn APNs eingerichtet ist, sonst würde der Doppelschutz ohne Versand gesetzt).
export async function auszahlungenNachholen() {
  const out = [];
  if (!apnsAktiv()) return out;
  const seit = Math.floor(Date.now() / 1000) - 48 * 3600;
  for (const s of await allStudios()) {
    if (s.demo || !s.stripe?.accountId) continue;
    const geraete = await pushEmpfaenger(s, "auszahlungen");
    if (!geraete.length) continue;
    try {
      const liste = await stripe("GET", "/payouts", { limit: 20, created: { gte: seit } }, { account: s.stripe.accountId });
      for (const po of liste.data || []) if (await auszahlungMelden(s, po)) out.push(["auszahlung-nachgeholt", s.firma, po.id]);
    } catch (e) { out.push(["auszahlungen-nachholen-fehler", s.firma, String(e.message).slice(0, 120)]); }
  }
  return out;
}

export { loginLink };


// ---------------------------------------------------------------------------------------------------------------------
// Altstudios (Paket Risikofrei) nach der Rechtsprüfung vom 01.11.2026 (U1): Das Studio stimmt aktiv zu und zahlt ab dann einen festen
// Monatspreis. Das Geld läuft danach direkt auf ein neues, eigenes Stripe-Konto (Standard). Ohne Zustimmung bleibt der Altvertrag bis zur Kündigung.
export const hatUmstellungsangebot = (s) => Boolean(s?.umstellung?.monatNetto) && s.modell === "provision" && !["beendet", "erstattet", "abgebrochen", "entwurf"].includes(s.status);

// Letzter Tag des Monats, zu dem der Anbieter mit einem Monat Frist kündigen kann (Altvertrag: ein Monat zum Monatsende)
export function anbieterKuendigungZum(jetzt = new Date()) {
  const d = new Date(Date.UTC(jetzt.getUTCFullYear(), jetzt.getUTCMonth() + 1, jetzt.getUTCDate()));
  // 12 Uhr UTC, damit das angezeigte Datum in deutscher Zeit der letzte Tag des Monats bleibt
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12, 0, 0)).toISOString();
}

export async function umstellungCheckout(s) {
  const kunde = await ensureCustomer(s);
  s.stripe.customerId = kunde.id;
  await saveStudio(s);
  await stripe("POST", `/customers/${s.stripe.customerId}`, { invoice_settings: { footer: `${CFG.firma} · ${CFG.adresse} · USt-IdNr. ${CFG.ustid}` } });
  const session = await stripe("POST", "/checkout/sessions", {
    // Klarna ist für B2B-Käufe laut Klarna-Regeln nicht erlaubt (Studios kaufen als Unternehmer).
    excluded_payment_method_types: ["klarna"],
    mode: "subscription", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
    branding_settings: TATTOOFIN_BRANDING,
    line_items: [{
      quantity: 1, tax_rates: [await taxRateId()],
      price_data: {
        currency: "eur", unit_amount: s.umstellung.monatNetto, recurring: { interval: "month" },
        product_data: { name: "Tattoofin (Bestandskunden-Preis)", description: "Software für Zahlungslinks, Zahlseite, Anzahlungen und Gutscheine. Keine Provision, monatlich kündbar." },
      },
    }],
    subscription_data: { description: "Tattoofin (Bestandskunden-Preis)", metadata: { studioId: s.id, typ: "abo", paket: "monatlich", umstellung: "1" } },
    customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
    metadata: { studioId: s.id, typ: "abo", paket: "monatlich", umstellung: "1" },
    success_url: `${CFG.siteUrl}/app.html?umgestellt=1#einrichtung`,
    cancel_url: `${CFG.siteUrl}/app.html#start`,
  }, { idempotencyKey: `cs-umst-${s.id}-${s.umstellung.zustimmung?.am || ""}` });
  return session.url;
}

// Nach bezahltem erstem Monat: Studio wechselt das Paket. Das alte Auszahlungskonto bleibt für Auszahlungen, Rückbuchungen und Erstattungen alter Zahlungen vermerkt.
export async function umstellungAbschliessen(s, session) {
  if (s.modell !== "provision") return false;
  const alt = s.stripe || {};
  s.stripe = {
    ...alt, accountId: null, kontoTyp: null, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false,
    altKonto: { accountId: alt.accountId || null, kontoTyp: alt.kontoTyp || "express", bis: now() },
    subscriptionId: typeof session.subscription === "string" ? session.subscription : session.subscription?.id,
  };
  s.vertragAlt = [...(s.vertragAlt || []), s.vertrag];
  s.vertrag = s.umstellung.zustimmung;
  s.modell = "kauf"; s.paket = "monatlich"; s.zahlart = "abo"; s.monatNetto = s.umstellung.monatNetto; s.provisionProzent = 0;
  s.status = "einrichtung"; s.goLiveAt = null; s.connectErinnert = 0; s.bezahltAm = now();
  s.umstellung = { ...s.umstellung, erledigtAm: now() };
  await saveStudio(s);
  // Offene Links laufen ab jetzt über das neue Konto ohne Provision: alte Bezahlsitzungen verwerfen
  for (const z of await zahlungenVon(s.id)) {
    if (z.abwicklung !== "plattform" || !["offen", "abgebrochen"].includes(z.status)) continue;
    if (z.checkoutSessionId) await stripe("POST", `/checkout/sessions/${z.checkoutSessionId}/expire`, {}).catch(() => null);
    for (const k of ["checkoutSessionId", "paymentIntentId", "clientSecret", "betragFuerPi", "abwicklung"]) delete z[k];
    z.gebuehrNettoCent = 0; z.gebuehrBruttoCent = 0;
    await saveZahlung(z);
  }
  await notify(s, mails.umstellungBestaetigt(s, { loginUrl: loginLink(s.id) }));
  await notifyAdmin("Altstudio umgestellt: festes Monatsabo, neues Stripe-Konto wird eingerichtet", s, { Preis: euro(s.monatNetto) + " netto", AltesKonto: s.stripe.altKonto.accountId, Abo: s.stripe.subscriptionId });
  await log("umstellung.fertig", { studioId: s.id, altKonto: s.stripe.altKonto.accountId });
  return true;
}

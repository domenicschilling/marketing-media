// Ausgabe von Studio und Zahlungen an das Studio selbst (Dashboard /api/portal und App /api/app). Ohne interne Werte.
import { CFG, provisionSatz, paketVon, BAUSTEINE_SIMULIERT, istApple, appleCfg, sandboxKasse, testKasse, istGratismonat, gratisAbgelaufen, GRATIS_ERINNERUNG_TAGE, jetzt, aboIntervall, aboPreisText, aboPreisKurz, aboKuendbar, aboZahlungWort, neuStudio, gratisStudio } from "./config.mjs";
import { anzahlungAus, hatUmstellungsangebot, connectUrl, darfKassieren, studioAdresseDa, anzahlungsbedingungen, eingebettet, klarnaFuer, klarnaDauerhaft, STATUS, hatGarantie, inTestwoche, testLaeuft, testOhneKarte, testEndeOhneKarte } from "./domain.mjs";
import { gutscheinStatus, gutscheinUrl, gutscheinWertCent, aktuellerWertCent } from "./gutschein.mjs";
import { appAdminEmail } from "./auth.mjs";

// Preis-Texte je Studio (seit 28.12.2026): Wochen-Studios „11,50 € pro Woche“, Bestand mit seinem Monatspreis. Gleiche Wörter wie in den Mails.
// fb: Monats-Altdatensätze ohne s.monatNetto zeigen wie bisher (und wie Admin/Mails) den alten Monatspreis CFG.monatNettoAlt
export const preisAusgabe = (s, fb = CFG.monatNettoAlt) => ({ intervall: aboIntervall(s), preisKurz: aboPreisKurz(s, fb), preisText: aboPreisText(s, { fallbackMonat: fb }), kuendbarText: aboIntervall(s) === "woche" ? "zum Ende jeder Woche kündbar" : aboKuendbar(s), zahlungWort: aboZahlungWort(s),
  ...(aboIntervall(s) === "woche" ? { wocheNetto: s.wocheNetto || CFG.wocheNetto } : {}) });
// Trinkgeld-Einstellung des Studios (Standard an)
export const trinkgeldAn = (s) => s?.trinkgeld !== false;
export const zahlseite = (s) => `${CFG.siteUrl}/zahlen/${s.slug}`;
// Kurzer Zahlungslink zum Teilen (seit 15.11.2026, mit Link-Vorschau, netlify/functions/teilen.mjs). /zahlung.html?z=<id> bleibt gültig.
export const zahlungsLink = (id) => `${CFG.siteUrl}/z/${id}`;
// Zahlung für die Ausgabe an das Studio (ohne interne Werte wie den Client-Schlüssel des Bezahlfelds, IP/Browser des Kunden)
export const fuerStudio = (z) => {
  const { clientSecret, betragFuerPi, leistungToken, ...rest } = z;
  if (rest.kundeBestaetigt) rest.kundeBestaetigt = { am: rest.kundeBestaetigt.am, inhalt: rest.kundeBestaetigt.inhalt, version: rest.kundeBestaetigt.version };
  if (leistungToken) rest.leistungLink = `${CFG.siteUrl}/bestaetigung.html?t=${leistungToken.t}`;
  if (rest.gutschein) {
    const { token, reservierung, ...g } = rest.gutschein;
    // Wert UND bezahlter Betrag (Aktions-Gutscheine aus dem Shop: Wert > bezahlt; nach der Bonus-Frist gilt der bezahlte Betrag)
    rest.gutschein = { ...g, status: gutscheinStatus(z), link: token ? gutscheinUrl(rest.gutschein) : null, wertCent: gutscheinWertCent(z), bezahltCent: z.betragCent, aktuellerWertCent: aktuellerWertCent(z),
      // Für die iPhone-App (1.1, 23.11.2026): Teil-Einlösung möglich (POST /api/portal/gutschein/:id/einloesen { betrag }), Restwert
      teilbar: true, restCent: aktuellerWertCent(z) };
  }
  // App 1.2: Trinkgeld und Gesamtpreis immer mitliefern (ältere Zahlungen: 0 bzw. null)
  rest.trinkgeld = Boolean(z.trinkgeld);
  rest.trinkgeldCent = z.trinkgeldCent || 0;
  rest.gesamtpreisCent = z.gesamtpreisCent || null;
  rest.erinnertAm = z.erinnertAm || null;
  return rest;
};
// Demo-Studio (App-Prüfung bei Apple): Stripe gilt als fertig eingerichtet (passt zu den Beispiel-Auszahlungen), keine Einrichtung
// über Stripe (connectUrl null; connect.mjs lehnt Demo-Studios ab). Es fließt nie Geld (pay.mjs sperrt Demo-Studios).
// Apple-Abo für die App (AppleAbo in der Spezifikation). appAccountToken braucht die App für „Abo wieder abschließen“.
// sandbox = Testkauf (Umgebung nicht Production), bei dem die Stripe-Einrichtung aus ist. Mit APPLE_SANDBOX_STRIPE=1 (z. B. lokal im
// Simulator, dev/app-lokal.mjs) ist sie an → sandbox false, damit die App den Knopf „Stripe-Konto einrichten“ zeigt.
export const appleAboAusgabe = (s) => (istApple(s) && s.apple ? {
  status: s.apple.status, laeuftBis: s.apple.laeuftBis || null, probe: Boolean(s.apple.probe),
  autoVerlaengerung: typeof s.apple.autoVerlaengerung === "boolean" ? s.apple.autoVerlaengerung : null,
  sandbox: s.apple.umgebung !== "Production" && !appleCfg().sandboxStripe, produktId: s.apple.produktId, appAccountToken: String(s.apple.appAccountToken || "").toLowerCase(),
} : null);
// Wie zahlt das Studio sein Tattoofin-Paket? apple = App Store, keine = Geschenk/Demo, sonst stripe (Abo, Einmalzahlung, Provision)
export const abrechnungVon = (s) => (istApple(s) ? "apple" : s.demo || s.zahlart === "geschenk" || s.zahlart === "gratismonat" ? "keine" : "stripe");
const DEMO_STRIPE = { klarnaAktiv: false, verbunden: true, freigegeben: true, auszahlungen: true, express: false, angabenGemacht: true, kontoTyp: "standard" };
export const oeffentlich = (s) => ({
  id: s.id, firma: s.firma, inhaber: s.inhaber, email: s.email, telefon: s.telefon, studioTelefon: s.studioTelefon,
  strasse: s.strasse, plz: s.plz, ort: s.ort, land: s.land || "DE",
  // Adresse deiner Zahlseite (seit 16.11.2026): fehlt = noch nicht da (einfache Anmeldung ohne Adresse), vorschlag = aus dem Stripe-Konto, noch nicht bestätigt
  zahlseiteAdresse: { fehlt: !studioAdresseDa(s), vorschlag: /^connect/.test(s.adresseQuelle || "") && !s.adresseBestaetigt, privat: s.adresseQuelle === "connect-privat", bestaetigtAm: s.adresseBestaetigtAm || null },
  modell: s.modell, zahlart: s.zahlart, preisNetto: s.preisNetto, slug: s.slug,
  status: s.status, statusText: STATUS[s.status] || s.status, createdAt: s.createdAt, goLiveAt: s.goLiveAt,
  vertrag: { version: s.vertrag?.version, akzeptiertAm: s.vertrag?.akzeptiertAm, name: s.vertrag?.name },
  kuendigung: s.kuendigung || null, loeschAnfrage: s.loeschAnfrage ? { am: s.loeschAnfrage.am, durch: s.loeschAnfrage.durch } : null, fragebogenAm: s.fragebogen?.updatedAt || null,
  benachrichtigung: { email: s.benachrichtigungEmail || s.email },
  garantieBis: hatGarantie(s) ? (s.goLiveAt ? new Date(new Date(s.goLiveAt).getTime() + CFG.garantieTage * 864e5).toISOString() : "ab Go-live") : null,
  demo: Boolean(s.demo),
  // Testkauf (Apple-Sandbox, auch App Review): Kasse im Testmodus, „Testzahlung auslösen“ wie im Demo-Studio, keine Stripe-Einrichtung
  testmodus: sandboxKasse(s),
  abrechnung: abrechnungVon(s), apple: appleAboAusgabe(s),
  stripe: s.demo ? DEMO_STRIPE : { klarnaAktiv: s.stripe?.klarnaAktiv, verbunden: Boolean(s.stripe?.accountId), freigegeben: Boolean(s.stripe?.chargesEnabled), auszahlungen: Boolean(s.stripe?.payoutsEnabled), express: s.stripe?.kontoTyp === "express", angabenGemacht: Boolean(s.stripe?.detailsSubmitted), kontoTyp: s.stripe?.kontoTyp || (s.modell === "provision" ? "express" : "standard") },
  klarna: klarnaFuer(s), klarnaDauerhaft: klarnaDauerhaft(s),
  paket: paketVon(s).id, paketName: paketVon(s).name, provisionProzent: provisionSatz(s), monatNetto: s.monatNetto || null,
  // Seit 28.12.2026: Wochen-Studios (intervall "woche", wocheNetto). preis = fertige Texte je Studio (Bestand = Monat), damit Web und App gleich sprechen
  ...(s.paket === "monatlich" ? { intervall: aboIntervall(s), wocheNetto: aboIntervall(s) === "woche" ? s.wocheNetto || CFG.wocheNetto : null, preis: preisAusgabe(s) } : {}),
  recht: s.recht ? { version: s.recht.version, am: s.recht.am, aktuell: s.recht.version === CFG.rechtVersion } : null,
  checkliste: s.checkliste || {}, extrasAngefragt: Object.keys(s.extras || {}), eingebettet: eingebettet(), simulation: BAUSTEINE_SIMULIERT,
  anzahlungsbedingungen: anzahlungsbedingungen(s),
  ausweichAnzahlung: { an: Boolean(s.ausweichAnzahlung?.an) && !anzahlungAus(s), prozent: s.ausweichAnzahlung?.prozent || 30 },
  anzahlungAus: anzahlungAus(s),
  zahlartenHinweis: Boolean(s.zahlartenHinweis),
  // App 1.2: Trinkgeld auf der Zahlseite der Zahlungslinks (Standard an; PATCH /api/portal/kontakt { trinkgeld })
  trinkgeld: trinkgeldAn(s),
  // App 1.2: Admin-Bereich in der App (nur mit App-Token eines Inhabers mit Admin-Adresse, auth.mjs appAdminEmail)
  ...(appAdminEmail(s) ? { admin: true } : {}),
  umstellungAngebot: hatUmstellungsangebot(s) ? { monatNetto: s.umstellung.monatNetto,
    zugestimmtAm: s.umstellung.zustimmung?.monatNetto === s.umstellung.monatNetto ? s.umstellung.zustimmung.am || null : null } : null,
  altKonto: s.stripe?.altKonto ? { bis: s.stripe.altKonto.bis } : null,
  kannKassieren: Boolean(darfKassieren(s)), zahlseite: zahlseite(s), connectUrl: testKasse(s) ? null : connectUrl(s),
  // Testwoche (Paket Monatlich, Web). Seit 25.12.2026 ohne Karte: karteFehlt = Hinweis + Knopf „Karte hinterlegen“ (POST /api/portal/karte).
  // beendetOhneKarte = Testwoche ohne Karte vorbei, Knopf „Mit Karte weitermachen“ (gleiche Adresse). monatNetto für den Preis im Text.
  // Testwoche ohne Karte schon vorbei, Stripes Meldung aber noch nicht da (!testLaeuft): gleich „Mit Karte weitermachen“ zeigen.
  testwoche: inTestwoche(s) && (testLaeuft(s) || !testOhneKarte(s)) ? { bis: s.testBis, karteFehlt: testOhneKarte(s), karteHinterlegt: Boolean(s.karteHinterlegtAm), monatNetto: s.monatNetto || CFG.monatNetto, ...preisAusgabe(s) }
    : testEndeOhneKarte(s) || testOhneKarte(s) ? { bis: s.testBis, beendetOhneKarte: true, monatNetto: s.monatNetto || CFG.monatNetto, ...preisAusgabe(s) } : null,
  // Einladung mit Gratismonat (03.12.2026): bis wann gratis, schon vorbei? „bald“ = Erinnerungszeit (7 Tage vorher). Preis für den Weiter-Knopf.
  gratismonat: istGratismonat(s) && s.gratismonat ? { bisTag: s.gratismonat.bisTag, ende: s.gratismonat.ende, abgelaufen: gratisAbgelaufen(s),
    bald: !gratisAbgelaufen(s) && Date.parse(s.gratismonat.ende) - jetzt().getTime() <= GRATIS_ERINNERUNG_TAGE * 864e5, monatNetto: gratisStudio(s).monatNetto ?? null, ...preisAusgabe(gratisStudio(s)) } : null,
});

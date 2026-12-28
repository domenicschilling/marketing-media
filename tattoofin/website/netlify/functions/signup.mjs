// Online-Abschluss: Paket wählen, Vertrag + AVV akzeptieren, Stripe-Kunde anlegen, dann je nach Paket:
//   Risikofrei   (modell provision): NUR NOCH FÜR BESTANDSSTUDIOS. Seit 26.10.2026 für Neuanmeldungen gesperrt (siehe paketNeuWaehlbar in config.mjs),
//                der Zweig unten bleibt für den Notschalter RISIKOFREI_NEU=1 und die Tests der Bestandsabläufe erhalten.
//   Monatlich    (modell kauf, zahlart abo): Stripe-Checkout im Abo-Modus auf dem DSX-Konto (seit 15.11.2026: 41,93 € netto + 19 % USt. = 49,90 € im Monat;
//                seit 17.11.2026 mit Testwoche: 7 Tage, CFG.testTage; seit 25.12.2026 ohne Karte, Karte erst vor dem Ende über /api/karte)
//                → danach eigenes Stripe-Konto (Standard) verbinden wie bei der Einmalzahlung
//   Einmalzahlung (modell kauf, zahlart sofort|rechnung): einmalig 999 € netto per Checkout oder Rechnung
// Danach ist das Studio direkt eingeloggt (Session-Cookie) und landet im Dashboard (/app.html), wo es sein
// Zahlungskonto (eingebettet bzw. per Weiterleitung zu Stripe) einrichtet.
// POST /api/signup   → { url } (Stripe Checkout bzw. Danke-Seite → Dashboard) oder { next } (Einmalzahlung auf Rechnung)
// GET  /api/signup?id=…  → Status für Danke-Seite bzw. Fortsetzen
// GET  /api/signup?pakete=1 → die Pakete, die neu gewählt werden können (öffentlich; ohne Risikofrei)
// GET  /api/signup?einladung=CODE → Einladung mit Gratismonat prüfen: { gueltig, art, bisTag, sondervereinbarung } (Datum, wenn heute angenommen)
//      Keine Studio-Daten (Firmendaten trägt das Studio selbst ein, Domenic 03.12.2026). Ungültig/benutzt → 404.
// Alte Links: ?modell=provision → Risikofrei, ?modell=kauf → Einmalzahlung. Der Aktionscode (RATENJA) ist abgeschaltet.
import { CFG, vertragFuer, PAKETE, PAKET_ALIAS, paketNeuWaehlbar, PAKETE_NEU_TEXT, istApple, HAEKCHEN, ZUSTIMMUNG_KNOPF, ZUSTIMMUNG_KNOPF_EINLADUNG, gratisZeitraum, sondervereinbarungText, sondervereinbarungVersion, SONDERVEREINBARUNG_VERSION, neueAboFelder, neuStudio, stripeIntervall, aboPreisText, aboKuendbar, aboPaketName, aboIntervall, aboZahlarten } from "./_lib/config.mjs";
import { json, fail, body, clean, id, now, handler, clientIp, brutto, addMonths } from "./_lib/util.mjs";
import { studioDatenPruefen } from "./_lib/anmeldung-daten.mjs";
import { getStudio, saveStudio, studioBy, store, log, normEmail, studiosPerEmail, AKTIV } from "./_lib/store.mjs";
import { stripe, ensureCustomer, taxRateId, TATTOOFIN_BRANDING } from "./_lib/stripe.mjs";
import { notify, notifyAdmin, slugify, einrichtungUrl, paketDetails, resumeUrl } from "./_lib/domain.mjs";
import { mails } from "./_lib/emails.mjs";
import { loginLink, sessionCookie, currentStudio, zweckOk } from "./_lib/auth.mjs";
import { weiteresStudioErlaubt } from "./_lib/studio-wechsel.mjs";

// Nach dem Abschluss: Danke-Seite (Messung der Anmeldung) leitet sofort ins Dashboard weiter
const weiter = (s) => `/danke.html?id=${s.id}&weiter=app`;

const PRODUKT_EINMAL = "Tattoofin Paket Einmalzahlung";
const TEXT_EINMAL = "Einrichtung der Zahlungsstruktur inkl. Studio Kit, Schulung und Betreuung. Danach keine Tattoofin-Gebühr, nur die Zahlungsgebühren von Stripe";
const RECHNUNG_FUSS = `${CFG.firma} · ${CFG.adresse} · USt-IdNr. ${CFG.ustid}`;

export default handler(async (req, context) => {
  if (req.method === "GET") {
    if (new URL(req.url).searchParams.get("pakete")) return json({ pakete: Object.values(PAKETE).filter((x) => paketNeuWaehlbar(x.id)) }, 200, { "cache-control": "no-store" });
    const eCode = new URL(req.url).searchParams.get("einladung");
    if (eCode) {
      const e = await store.get(`einladung/${clean(eCode, 40)}`);
      if (!e || e.benutzt || e.art !== "gratismonat") return json({ gueltig: false, error: "Diese Einladung ist ungültig oder wurde schon angenommen. Bitte melde dich bei uns: " + CFG.email }, 404, { "cache-control": "no-store" });
      const { bisTag } = gratisZeitraum();
      return json({ gueltig: true, art: e.art, monate: e.monate || 1, bisTag, sondervereinbarung: sondervereinbarungText(bisTag), monatNetto: CFG.monatNetto, ...neueAboFelder() }, 200, { "cache-control": "no-store" });
    }
    const u = new URL(req.url);
    const s = await getStudio(u.searchParams.get("id"));
    if (!s) return fail("Nicht gefunden", 404);
    // Ohne Sitzung dieses Studios bzw. signierten Fortsetzen-Link nur der Status (keine Studio-Daten anhand der ID)
    const sitzung = await currentStudio(req);
    const berechtigt = (sitzung && sitzung.id === s.id) || zweckOk(u.searchParams.get("t"), "resume", s.id);
    if (!berechtigt) return json({ id: s.id, status: s.status });
    const kurz = { id: s.id, status: s.status, testBis: s.testBis || null, testTage: s.testTage || null, modell: s.modell, paket: s.paket || (s.modell === "kauf" ? "einmal" : "risikofrei"), zahlart: s.zahlart, firma: s.firma, preisNetto: s.preisNetto || null, monatNetto: s.monatNetto || null, intervall: s.paket === "monatlich" ? aboIntervall(s) : null, wocheNetto: s.wocheNetto || null, kontoVerbunden: Boolean(s.stripe?.chargesEnabled), kontoBegonnen: Boolean(s.stripe?.detailsSubmitted) };
    // Vollständige Angaben nur zum Fortsetzen eines nicht abgeschlossenen Entwurfs
    if (!["entwurf", "abgebrochen"].includes(s.status)) return json(kurz);
    return json({ ...kurz, email: s.email, inhaber: s.inhaber, strasse: s.strasse, plz: s.plz, ort: s.ort, telefon: s.telefon, studioTelefon: s.studioTelefon, ustid: s.ustid });
  }
  if (req.method !== "POST") return fail("Methode nicht erlaubt", 405);

  const b = await body(req);
  // Geschenk-Einladung (Admin): eigenes Stripe-Konto wie beim Kauf, aber 0 € Einrichtung und keine Provision
  const geschenk = b.geschenk ? await store.get(`geschenk/${clean(b.geschenk, 40)}`) : null;
  if (b.geschenk && (!geschenk || geschenk.benutzt)) return fail("Diese Einladung ist ungültig oder wurde schon benutzt. Bitte melde dich bei uns.");
  // Einladung mit Gratismonat (03.12.2026): eigenes Stripe-Konto wie Monatlich, 1 Monat kostenlos ab jetzt, ohne Zahlungsdaten, endet automatisch
  const einladung = b.einladung && !geschenk ? await store.get(`einladung/${clean(b.einladung, 40)}`) : null;
  if (b.einladung && !geschenk && (!einladung || einladung.benutzt || einladung.art !== "gratismonat")) return fail("Diese Einladung ist ungültig oder wurde schon angenommen. Bitte melde dich bei uns: " + CFG.email);
  const paketId = geschenk || einladung ? null : PAKET_ALIAS[clean(b.paket, 20).toLowerCase()] || PAKET_ALIAS[clean(b.modell, 20).toLowerCase()] || null;
  // Risikofrei: für Neukunden geschlossen (auch bei alten Links ?paket=risikofrei / ?modell=provision und bei alten Entwürfen), klare Meldung statt Anmeldung
  if (paketId && !paketNeuWaehlbar(paketId)) {
    await log("signup-gesperrt", { paket: paketId, ip: clientIp(req, context) });
    return json({ error: PAKETE_NEU_TEXT, gesperrt: true, weiter: "/start.html" }, 410, { "cache-control": "no-store" });
  }
  const paket = PAKETE[paketId];
  const modell = geschenk || einladung ? "kauf" : paket ? paket.modell : null;
  const zahlart = einladung ? "gratismonat" : geschenk ? "geschenk" : paketId === "risikofrei" ? "provision" : paketId === "monatlich" ? "abo" : (b.zahlart === "rechnung" ? "rechnung" : "sofort");
  // Gleiche Prüfung wie in der App (_lib/anmeldung-daten.mjs). Paket „app“ gibt es im Web nicht (kein Alias) → „Paket“ fehlt.
  // Web (Runde 2, 16.11.2026): Studio-Telefon ist optional, leer → Handynummer (in der App bleibt es Pflicht)
  // Einfache Anmeldung (16.11.2026): Unterzeichner/in = Inhaber/in, wenn nicht eigens angegeben. Paket Monatlich ohne Einladung braucht
  // keine Adresse (kommt aus dem Stripe-Konto bzw. der Karte „Adresse deiner Zahlseite“). Einladung und Einmalzahlung bleiben mit Adresse.
  const studioTelefonLeer = !clean(b.studioTelefon, 40);
  const ohneAdresse = (paketId === "monatlich" && !geschenk) || Boolean(einladung);
  const { d, fehlt: fehltAlle } = studioDatenPruefen({ ...b, studioTelefon: studioTelefonLeer ? b.telefon : b.studioTelefon, unterzeichner: clean(b.unterzeichner, 120) || clean(b.inhaber, 120) }, { ohneAdresse });
  // Leeres Studio-Telefon ist kein Fehler: fehlt die Handynummer, meldet nur „Mobilnummer“ (nicht zusätzlich das optionale Feld)
  const fehltDaten = studioTelefonLeer ? fehltAlle.filter((t) => !t.startsWith("Studio-Telefonnummer")) : fehltAlle;
  const fehlt = [...(modell ? [] : ["Paket"]), ...fehltDaten];
  if (fehlt.length) return fail("Bitte ausfüllen: " + fehlt.join(", "));
  if (!(b.akzeptiert?.vertrag && b.akzeptiert?.avv && b.akzeptiert?.unternehmer)) return fail("Bitte Vertrag, AVV und Unternehmereigenschaft bestätigen.");
  // KMU-Bestätigung seit Vertrag 2026-12 (§ 34k Abs. 4 Nr. 3 GewO: Ausnahme nur für kleine und mittlere Unternehmen)
  if (!b.akzeptiert?.kmu) return fail("Bitte bestätige, dass dein Studio ein kleines oder mittleres Unternehmen ist.");

  // Bestehenden Abschluss fortsetzen oder Dublette verhindern
  // Schon ein aktiver Vertrag mit dieser Adresse (auch gmail/googlemail-Varianten)? → Login statt Dublette
  // Seit 23.11.2026 (Studio-Wechsel): Team-Adresse eines anderen Studios darf ein eigenes Studio anmelden; Inhaber-Adresse nur mit
  // Einladung für genau diese Adresse (z. B. Partner-Einladung für ein zweites Studio). Sonst Schutz vor doppelten Verträgen wie bisher.
  const einladungPasst = Boolean(geschenk && normEmail(geschenk.email) === normEmail(d.email));
  const weiteres = await weiteresStudioErlaubt(d.email, { einladung: einladungPasst });
  if (!b.resumeId && !weiteres.erlaubt) return fail("Für diese E-Mail gibt es schon einen Vertrag. Bitte melde dich im Studio-Bereich an.", 409);
  let s = b.resumeId ? await getStudio(b.resumeId) : await studioBy("email", d.email);
  if (s && !["entwurf", "abgebrochen"].includes(s.status)) {
    // Erlaubtes weiteres Studio: neuen Datensatz anlegen statt den bestehenden Vertrag zu überschreiben
    if (!b.resumeId && weiteres.erlaubt) s = null;
    else return fail("Für diese E-Mail gibt es schon einen Vertrag. Bitte melde dich im Studio-Bereich an.", 409);
  }
  if (s && s.email !== d.email && b.resumeId) s = null;
  // Offener App-Entwurf (Anmeldung in der App, E-Mail per Code bestätigt, Kauf noch offen): Das Web prüft die Adresse nicht, darum
  // darf es ihn nicht übernehmen (sonst könnte jemand mit fremder Adresse den Entwurf überschreiben und einen späteren Apple-Kauf ins
  // Leere laufen lassen). Erst nach Ablauf (30 Tage) übernimmt das Web: Apple-Felder entfernen, damit ein späterer Kauf ihn nicht aktiviert.
  if (s && istApple(s) && s.status === "entwurf" && Date.parse(s.appEntwurf?.ablauf || "") > Date.now()) {
    return fail("Für diese E-Mail-Adresse läuft schon eine Anmeldung in der Tattoofin-App. Bitte schließ sie in der App ab. Fragen? info@tattoofin.de", 409);
  }
  const appEntwurf = s && istApple(s) ? s.appEntwurf : null;

  if (geschenk && normEmail(geschenk.email) !== normEmail(d.email)) return fail(`Diese Einladung gilt für ${geschenk.email}. Bitte nutze diese E-Mail-Adresse.`);
  if (einladung && normEmail(einladung.email) !== normEmail(d.email)) return fail(`Diese Einladung gilt für ${einladung.email}. Bitte nutze diese E-Mail-Adresse.`);
  // Gratismonat: Zeitraum ab Annahme (jetzt), Sondervereinbarung mit Datum wird mit dem Vertrag gespeichert
  const gratis = einladung ? gratisZeitraum() : null;
  const sonder = gratis ? { version: sondervereinbarungVersion(), text: sondervereinbarungText(gratis.bisTag), bisTag: gratis.bisTag } : null;
  // preisNetto = einmaliger Betrag (Einmalzahlung), monatNetto = Monatsbetrag (Monatlich, alt), seit 28.12.2026 für neue Verträge
  // intervall "woche" + wocheNetto (ABO_INTERVALL=monat → wie bisher nur monatNetto). Die Paket-ID bleibt „monatlich“.
  const preisNetto = geschenk || einladung ? 0 : paketId === "einmal" ? CFG.kaufNetto : null;
  const abo = paketId === "monatlich" ? { intervall: undefined, wocheNetto: undefined, ...neueAboFelder() } : { intervall: undefined, wocheNetto: undefined, monatNetto: null };
  const monatNetto = abo.monatNetto;
  const aboNettoCent = abo.intervall === "woche" ? abo.wocheNetto : monatNetto;
  // Testwoche (Entscheidung Domenic 17.11.2026): nur Paket Monatlich im Web, je E-Mail-Adresse nur einmal (wer schon ein Abo bei uns hatte, testet nicht erneut)
  const testTage = paketId === "monatlich" && CFG.testTage > 0 &&
    !(await studiosPerEmail(d.email)).some((x) => x.testBis || x.stripe?.subscriptionId || x.bezahltAm) ? CFG.testTage : 0;

  s = {
    ...(s || { id: id("st_"), createdAt: now() }),
    ...d, modell, paket: paketId, zahlart, preisNetto, ...abo, testTage: testTage || null, aktion: false, status: "entwurf",
    // Sonderkondition aus der Admin-Einladung (z. B. „Partner – nur Zahlungsgebühren“), nur Anzeige – Abwicklung = Geschenk
    sonderkondition: geschenk ? (geschenk.bezeichnung || null) : null,
    ...(gratis ? { gratismonat: { code: einladung.code, seit: now(), bisTag: gratis.bisTag, ende: gratis.ende, sondervereinbarung: sonder.version } } : {}),
    // Herkunft der Anmeldung (UTM aus Anzeige/Instagram), für die Auswertung der Werbung
    quelle: b.quelle && typeof b.quelle === "object" ? Object.fromEntries(["source", "medium", "campaign", "content"].map((k) => [k, clean(b.quelle[k], 60)]).filter(([, v]) => v)) : (s?.quelle || null),
    vertrag: {
      // Fassung nach dem tatsächlichen Intervall des Abos (Woche 2026-12i, Monat 2026-12h); ohne Abo (Einmalzahlung, Einladung) die aktuelle
      version: paketId === "monatlich" ? vertragFuer(abo.intervall === "woche" ? "woche" : "monat").version : CFG.vertragVersion, akzeptiertAm: now(), name: d.unterzeichner, ip: clientIp(req, context),
      ua: (req.headers.get("user-agent") || "").slice(0, 200), vertrag: true, avv: true, unternehmer: true, kmu: true,
      modell, paket: paketId, preisNetto, monatNetto, ...(abo.intervall ? { intervall: abo.intervall, wocheNetto: abo.wocheNetto } : {}), testTage: testTage || null, provisionProzent: modell === "provision" ? CFG.provisionProzent : null,
      // Einfache Anmeldung: ein gemeinsames Häkchen für Vertrag, AVV, Unternehmer und KMU, mit Wortlaut (Nachweis)
      // Seit 28.11.2026: Zustimmung per Klick auf den Knopf (Satz am Knopf); „ein-haekchen“ bleibt für ältere, noch offene Seiten im Browser
      bestaetigung: b.akzeptiert?.art === "knopf" ? { art: "knopf", ...(einladung ? ZUSTIMMUNG_KNOPF_EINLADUNG : ZUSTIMMUNG_KNOPF) }
        : b.akzeptiert?.art === "ein-haekchen" ? { art: "ein-haekchen", version: HAEKCHEN.version, text: HAEKCHEN.text } : null,
      ...(sonder ? { sondervereinbarung: sonder } : {}),
    },
    stripe: s?.stripe || {},
  };
  if (appEntwurf !== null) {
    delete s.abrechnung; delete s.appEntwurf;
    if (appEntwurf?.appAccountToken && (await store.get("idx/appentwurf/" + appEntwurf.appAccountToken)) === s.id) await store.del("idx/appentwurf/" + appEntwurf.appAccountToken);
    await log("app-entwurf-im-web-uebernommen", { studioId: s.id });
  }
  if (!s.slug) {
    let slug = slugify(d.firma), n = 1;
    while (await studioBy("slug", slug)) slug = slugify(d.firma) + "-" + (++n);
    s.slug = slug;
  }
  await saveStudio(s);
  await log("signup", { studioId: s.id, modell, paket: paketId, zahlart });

  const cus = await ensureCustomer(s);
  s.stripe.customerId = cus.id;
  await saveStudio(s);

  const base = CFG.siteUrl;
  if (einladung) {
    s.status = "einrichtung";
    await saveStudio(s);
    await store.set(`einladung/${einladung.code}`, { ...einladung, benutzt: now(), studioId: s.id });
    // Standard-Anmelde-Mail (Paket-Zeile nennt den Gratismonat); Admin bekommt die Abschluss-Meldung
    await notify(s, mails.anmeldung(s, { loginUrl: loginLink(s.id), connectUrl: einrichtungUrl(s) }));
    await notifyAdmin("Neuer Abschluss (Einladung mit Gratismonat) 🎁", s, { Einladung: einladung.firma, Gratis_bis: gratis.bisTag, Danach: "endet automatisch; Mail 7 Tage vorher mit Angebot Paket Monatlich" });
    await log("signup-gratismonat", { studioId: s.id, bisTag: gratis.bisTag });
    return eingeloggt(s, { url: weiter(s) });
  }
  if (geschenk) {
    s.status = "einrichtung";
    await saveStudio(s);
    await store.set(`geschenk/${geschenk.code}`, { ...geschenk, benutzt: now(), studioId: s.id });
    await notify(s, mails.anmeldung(s, { loginUrl: loginLink(s.id), connectUrl: einrichtungUrl(s) }));
    await notifyAdmin(geschenk.bezeichnung ? `Neuer Abschluss (Einladung: ${geschenk.bezeichnung})` : "Neuer Abschluss (Geschenk-Einladung) 🎁", s, { Einladung: geschenk.firma, Sonderkondition: geschenk.bezeichnung || undefined });
    return eingeloggt(s, { url: weiter(s) });
  }
  // Paket Monatlich: Abo auf dem DSX-Konto. Rechnungen erstellt Stripe jeden Monat automatisch (mit USt. und DSX-Angaben im Fuß).
  if (paketId === "monatlich") {
    await stripe("POST", `/customers/${s.stripe.customerId}`, { invoice_settings: { footer: RECHNUNG_FUSS } });
    // Klarna ist für B2B-Käufe laut Klarna-Regeln nicht erlaubt (Studios kaufen als Unternehmer).
    const session = await stripe("POST", "/checkout/sessions", {
      ...aboZahlarten(abo),
      mode: "subscription", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
      branding_settings: TATTOOFIN_BRANDING,
      line_items: [{
        quantity: 1, tax_rates: [await taxRateId()],
        price_data: {
          currency: "eur", unit_amount: aboNettoCent, recurring: { interval: stripeIntervall(abo.intervall) },
          product_data: { name: `Tattoofin Paket ${aboPaketName(abo)}`, description: `Zahlungsstruktur, Studio-Portal, Studio Kit und Betreuung. Keine Provision, ${abo.intervall === "woche" ? "wöchentlich abgebucht, zum Ende jeder Woche kündbar" : "monatlich kündbar"}.` },
        },
      }],
      subscription_data: {
        description: `Tattoofin Paket ${aboPaketName(abo)}`, metadata: { studioId: s.id, typ: "abo", paket: "monatlich", ...(abo.intervall ? { intervall: abo.intervall } : {}), ...(testTage ? { testTage: String(testTage) } : {}) },
        // Testwoche OHNE Karte (Domenic 25.12.2026): heute 0 €, keine Karte nötig. Die Karte hinterlegt das Studio erst vor dem Ende (Mail + Knopf im
        // Studio-Bereich, /api/karte). Fehlt am Ende ein Zahlungsmittel, beendet Stripe das Abo (keine offene Rechnung, keine Kosten).
        ...(testTage ? { trial_period_days: testTage, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } } : {}),
      },
      // "if_required": bei 0 € heute fragt Stripe keine Zahlungsmethode ab (bis 25.12.2026 "always" = Karte Pflicht, 7 von 8 Studios brachen dort ab)
      ...(testTage ? { payment_method_collection: "if_required" } : {}),
      customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
      // Kein billing_address_collection "required" und kein name_collection: Apple Pay/Google Pay bleiben, die Studio-Adresse kommt später aus Connect
      custom_text: { submit: { message: testTage
        ? `Heute 0 €, keine Karte nötig: ${testTage} Tage testen. Willst du danach weitermachen, hinterlegst du vor dem Ende der Testwoche deine Karte. Dann ${aboPreisText(abo, { netto: false, rund: abo.intervall === "woche" })}, ${aboKuendbar(abo)}. Ohne Karte endet der Test automatisch, es entstehen keine Kosten.`
        : "Danach richtest du im Studio-Bereich dein Auszahlungskonto ein." } },
      metadata: { studioId: s.id, typ: "abo", paket: "monatlich" },
      success_url: `${base}/danke.html?id=${s.id}&sid={CHECKOUT_SESSION_ID}&weiter=app`,
      cancel_url: `${resumeUrl(s)}&abbruch=1`,
    }, { idempotencyKey: `cs-abo-${s.id}-${s.vertrag.akzeptiertAm}${testTage ? "-t" + testTage + "-ok" : ""}` });
    s.stripe.checkoutSessionId = session.id;
    await saveStudio(s);
    return eingeloggt(s, { url: session.url });
  }

  if (modell === "kauf" && zahlart === "sofort") {
    // Klarna ist für B2B-Käufe laut Klarna-Regeln nicht erlaubt (Studios kaufen als Unternehmer).
    const session = await stripe("POST", "/checkout/sessions", {
      excluded_payment_method_types: ["klarna"],
      mode: "payment", customer: s.stripe.customerId, locale: "de", client_reference_id: s.id,
      branding_settings: TATTOOFIN_BRANDING,
      line_items: [{
        quantity: 1, tax_rates: [await taxRateId()],
        price_data: { currency: "eur", unit_amount: preisNetto, product_data: { name: PRODUKT_EINMAL, description: TEXT_EINMAL } },
      }],
      invoice_creation: { enabled: true, invoice_data: { description: PRODUKT_EINMAL, metadata: { studioId: s.id, typ: "kauf", paket: "einmal" }, footer: RECHNUNG_FUSS } },
      customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
      payment_intent_data: { metadata: { studioId: s.id, typ: "kauf" }, description: PRODUKT_EINMAL },
      metadata: { studioId: s.id, typ: "kauf" },
      success_url: `${base}/danke.html?id=${s.id}&sid={CHECKOUT_SESSION_ID}&weiter=app`,
      cancel_url: `${resumeUrl(s)}&abbruch=1`,
    }, { idempotencyKey: `cs-${s.id}-${s.vertrag.akzeptiertAm}` });
    s.stripe.checkoutSessionId = session.id;
    await saveStudio(s);
    return eingeloggt(s, { url: session.url });
  }

  if (modell === "kauf" && zahlart === "rechnung") {
    const txr = await taxRateId();
    await stripe("POST", "/invoiceitems", {
      customer: s.stripe.customerId, currency: "eur", amount: preisNetto, tax_rates: [txr],
      description: `${PRODUKT_EINMAL} (${TEXT_EINMAL})`, metadata: { studioId: s.id },
    }, { idempotencyKey: `ii-kauf-${s.id}` });
    const inv = await stripe("POST", "/invoices", {
      customer: s.stripe.customerId, collection_method: "send_invoice", days_until_due: CFG.rechnungFaelligTage,
      pending_invoice_items_behavior: "include", currency: "eur", auto_advance: true,
      description: PRODUKT_EINMAL, metadata: { studioId: s.id, typ: "kauf", paket: "einmal" }, footer: RECHNUNG_FUSS,
    }, { idempotencyKey: `inv-kauf-${s.id}` });
    const fin = await stripe("POST", `/invoices/${inv.id}/finalize`, { auto_advance: true });
    await stripe("POST", `/invoices/${fin.id}/send`, {});
    s.stripe.invoiceId = fin.id;
    s.status = "zahlung_offen";
    await saveStudio(s);
    const faellig = fin.due_date ? new Date(fin.due_date * 1000).toISOString() : addMonths(now(), 0);
    await notify(s, mails.anmeldung(s, { loginUrl: loginLink(s.id), connectUrl: einrichtungUrl(s) }));
    await notify(s, mails.rechnungVersendet(s, { betragCent: brutto(preisNetto), rechnungUrl: fin.hosted_invoice_url, faellig }));
    await notifyAdmin("Neuer Abschluss (Einmalzahlung auf Rechnung)", s, { ...paketDetails(s), Betrag: preisNetto / 100 + " € netto" });
    return eingeloggt(s, { next: weiter(s) });
  }

  // Risikofrei: keine Zahlung nötig. Vertrag steht, weiter ins Dashboard zur Einrichtung des Auszahlungskontos.
  s.status = "einrichtung";
  await saveStudio(s);
  await notify(s, mails.anmeldung(s, { loginUrl: loginLink(s.id), connectUrl: einrichtungUrl(s) }));
  await notifyAdmin("Neuer Abschluss (Paket Risikofrei) 🎉", s, paketDetails(s));
  return eingeloggt(s, { url: weiter(s) });
});

// Antwort mit Session-Cookie: Das Studio ist nach dem Abschluss direkt eingeloggt (kein Umweg über die Login-Mail)
function eingeloggt(s, data) {
  // Wer das Studio gerade angemeldet hat, ist sein Inhaber (ih, seit 10.12.2026; ohne Adresse → kein Studio-Wechsel)
  return json(data, 200, { "Set-Cookie": sessionCookie(s, { inhaber: true }) });
}

export const config = { path: "/api/signup" };

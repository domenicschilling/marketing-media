// Abo-Sperre (Entscheidung Domenic 30.11.2026): Ein Studio im Paket Monatlich (Stripe-Abo auf dem DSX-Konto) wird gesperrt, sobald eine
// Abo-Zahlung fehlschlägt (auch die erste nach der Testwoche) bzw. das Abo unbezahlt oder unbezahlt beendet ist. Entsperrt wird automatisch,
// sobald Stripe die Rechnung als bezahlt bzw. das Abo als aktiv meldet. Regeln (wer betroffen ist) in config.mjs: aboPflichtig, aboGesperrt.
//   Auslöser:   stripe-webhook.mjs (invoice.payment_failed, invoice.paid, customer.subscription.updated/.deleted),
//               täglicher Abgleich (abosTaeglich: entsperren immer, sperren nur mit TF_ABO_ABGLEICH=sperren, sonst nur Admin-Mail),
//               Admin (POST /api/admin/abos-abgleichen, /studio/:id/abo-pruefen, /studio/:id/abo-freischalten).
//   Wirkung:    darfKassieren (Kundenzahlungen), portal.mjs (Website-Dashboard: nur Hinweis), auth.mjs appStudio (App: Token ungültig),
//               app-code.mjs geraetFertig (App-Anmeldung: 403 mit neutralem Text), connect.mjs, push.mjs.
// Nie: Apple-Studios, Demo-/Prüf-Studios, Testkassen, Studios ohne eigenes Stripe-Abo. Auszahlungen (Stripe Connect) laufen weiter.
// Sicherungen (Prüfung 30.11.2026): Webhook entscheidet nach dem aktuellen Stand bei Stripe (sperrPruefung/entsperrPruefung), Sperren und
// Entsperren atomar (store.setNeu), veraltete Schreibvorgänge können die Sperre nicht verlieren (store.saveStudio + aboSperreNr), Kassen
// beenden mit Zeitlimit und Fortsetzung (aboSperre.kassenBeendet), optionale Ankündigungsfrist (config.aboSperrFristTage, aboSperre.ab).
import { aboPflichtig, aboGesperrt, aboNichtBetroffenGrund, LAUFENDE_STATUS, aboSperrFristTage, aboSperreAngekuendigt, aboSperrStichtag, TESTENDE_GRUND } from "./config.mjs";
import { saveStudio, getStudio, log, zahlungenVon, saveZahlung, allStudios, store } from "./store.mjs";
import { stripe } from "./stripe.mjs";
import { notify, notifyAdmin, istTestendeOhneKarte } from "./domain.mjs";
import { mails } from "./emails.mjs";
import { now } from "./util.mjs";

export const SPERR_GRUND_TEXT = {
  zahlung_fehlgeschlagen: "Abo-Zahlung fehlgeschlagen",
  abo_unbezahlt: "Abo unbezahlt (überfällig)",
  abo_beendet: "Abo unbezahlt beendet",
  admin: "vom Admin gesperrt",
  // Testwoche ohne Karte zu Ende (26.12.2026): gesetzt von domain.testendeOhneKarteAbschliessen, aufgehoben von domain.neustartAbschliessen
  [TESTENDE_GRUND]: "Test beendet ohne Karte",
};
const idVon = (x) => (x && typeof x === "object" ? x.id : x || "");
// Abo-ID einer Rechnung. Ab Stripe-API-Version 2025-03-31 („basil“) fehlt invoice.subscription; dann steht sie unter parent.subscription_details.
export const aboIdAus = (o) => idVon(o?.subscription) || idVon(o?.parent?.subscription_details?.subscription) || "";
// Gehört diese Abo-ID zum Tattoofin-Abo des Studios?
export const istEigenesAbo = (s, subId) => Boolean(subId && s?.stripe?.subscriptionId && subId === s.stripe.subscriptionId);
const datumDe = (iso) => new Date(iso).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" });

// ---------------------------------------------------------------------------------------------------------------------
// Frischer Stand bei Stripe (30.11.2026): Stripe hält die Reihenfolge der Ereignisse nicht ein und stellt fehlgeschlagene Zustellungen bis zu
// 3 Tage später erneut zu. Darum entscheidet der Webhook nie nach dem (vielleicht veralteten) Ereignis, sondern nach dem aktuellen Stand:
// Abo und Rechnung werden vor jedem Sperren bzw. Entsperren bei Stripe gelesen. Fehler beim Lesen → Ausnahme → Stripe stellt erneut zu.

// Sperren? invoiceId: Rechnung aus dem Ereignis (muss noch offen sein). Ergebnis { sperren, grund, rechnungUrl, invoiceId, betragCent, warum }
export async function sperrPruefung(s, invoiceId = "") {
  const sub = await stripe("GET", `/subscriptions/${s.stripe.subscriptionId}`);
  const invId = invoiceId || idVon(sub.latest_invoice);
  const inv = invId ? await stripe("GET", `/invoices/${invId}`) : null;
  const aus = { aboStatus: sub.status || "", invoiceId: inv?.id || invId || "", rechnungUrl: inv?.status === "open" ? inv.hosted_invoice_url || "" : "",
    betragCent: inv?.status === "open" ? Number(inv.amount_remaining ?? inv.amount_due ?? 0) || null : null };
  if (invoiceId && inv && inv.status !== "open") return { ...aus, sperren: false, rechnungNichtOffen: true, warum: `Rechnung inzwischen ${inv.status}` };
  if (["past_due", "unpaid"].includes(sub.status)) return { ...aus, sperren: true, grund: sub.status === "unpaid" ? "abo_unbezahlt" : "zahlung_fehlgeschlagen" };
  if (["canceled", "incomplete_expired"].includes(sub.status)) {
    const gekuendigt = Boolean(s.kuendigung) || ["gekuendigt", "beendet", "erstattet"].includes(s.status) || sub.cancellation_details?.reason === "cancellation_requested";
    if (!gekuendigt && inv?.status === "open") return { ...aus, sperren: true, grund: "abo_beendet" };
  }
  return { ...aus, sperren: false, warum: `Abo bei Stripe ${sub.status || "unbekannt"}` };
}

// Entsperren? Nur wenn das Abo bei Stripe läuft (active/trialing) UND die Rechnung, die die Sperre ausgelöst hat, nicht mehr offen ist.
// bezahltId: gerade bezahlte Rechnung (invoice.paid). Ergebnis { frei, aboStatus, warum }
export async function entsperrPruefung(s, bezahltId = "") {
  const sub = await stripe("GET", `/subscriptions/${s.stripe.subscriptionId}`);
  if (!["active", "trialing"].includes(sub.status)) return { frei: false, aboStatus: sub.status || "", warum: `Abo bei Stripe ${sub.status || "unbekannt"}` };
  const ausloeser = s.aboSperre?.invoiceId;
  if (ausloeser && ausloeser !== bezahltId) {
    const inv = await stripe("GET", `/invoices/${ausloeser}`);
    if (inv?.status === "open") return { frei: false, aboStatus: sub.status, warum: "Rechnung, die die Sperre ausgelöst hat, ist noch offen" };
  }
  return { frei: true, aboStatus: sub.status };
}

// Sperren. Idempotent: ist schon eine Sperre gesetzt, wird nur eine neuere offene Rechnung nachgetragen. true = neu gesperrt.
// Atomar (30.11.2026): Nur der Aufruf, der den Schlüssel abosperre/<studioId>/<aboSperreNr> anlegt, sperrt, schickt Mails und beendet Kassen.
// Gleichzeitige Ereignisse (invoice.payment_failed + customer.subscription.updated) sperren so nur einmal.
// Ankündigungsfrist (config.aboSperrFristTage, Vertrag § 5 Abs. 3): Sperre gilt erst ab aboSperre.ab; Kassen beendet dann der tägliche Lauf.
// mitStudioMail: Mail an das Studio (Ankündigung). Der Webhook invoice.payment_failed schickt seine eigene Mail und setzt false.
export async function aboSperren(s, { grund = "zahlung_fehlgeschlagen", invoiceId = "", rechnungUrl = "", betragCent = null, quelle = "webhook", mitStudioMail = true, sofort = false } = {}) {
  if (!aboPflichtig(s) || !LAUFENDE_STATUS.includes(s.status)) return false;
  if (s.aboSperre?.seit) {
    let geaendert = false;
    if (rechnungUrl && s.aboSperre.rechnungUrl !== rechnungUrl) { s.aboSperre.rechnungUrl = rechnungUrl; geaendert = true; }
    if (invoiceId && s.aboSperre.invoiceId !== invoiceId) { s.aboSperre.invoiceId = invoiceId; geaendert = true; }
    // Abo inzwischen beendet: Grund anpassen (dann kein Bezahl-Knopf mehr, sondern „schreib uns“)
    if (grund === "abo_beendet" && s.aboSperre.grund !== "abo_beendet") { s.aboSperre.grund = grund; s.aboSperre.rechnungUrl = ""; geaendert = true; }
    if (geaendert) await saveStudio(s);
    // Ein früherer Aufruf ist beim Beenden der offenen Kassen abgebrochen (z. B. Zeitüberschreitung): hier fortsetzen
    if (aboGesperrt(s) && !s.aboSperre.kassenBeendet) await kassenBeendenUndMerken(s);
    return false;
  }
  const nr = Number(s.aboSperreNr) || 0;
  const seit = now();
  if (!(await store.setNeu(`abosperre/${s.id}/${nr}`, { seit, grund, quelle }))) {
    // Ein anderer Aufruf sperrt gerade bzw. hat schon gesperrt. Nur wenn dessen Sperre nach 2 Minuten noch fehlt (Abbruch), übernehmen.
    const frisch = await getStudio(s.id);
    if (frisch?.aboSperre?.seit || (Number(frisch?.aboSperreNr) || 0) !== nr) { if (frisch) Object.assign(s, { aboSperre: frisch.aboSperre, aboSperreNr: frisch.aboSperreNr }); return false; }
    const vorhanden = await store.get(`abosperre/${s.id}/${nr}`);
    if (vorhanden?.seit && Date.now() - Date.parse(vorhanden.seit) < 120e3) {
      // Der andere Aufruf speichert gerade. Kurz abwarten und seine Sperre übernehmen, damit der Aufrufer (z. B. die Mail „Zahlung
      // fehlgeschlagen“) das Sperrdatum kennt (Prüfung Weg B 30.11.2026: sonst Ankündigung ohne Datum).
      for (let i = 0; i < 8 && !s.aboSperre?.seit; i++) {
        await new Promise((r) => setTimeout(r, 250));
        const f2 = await getStudio(s.id);
        if (f2?.aboSperre?.seit) Object.assign(s, { aboSperre: f2.aboSperre, aboSperreNr: f2.aboSperreNr });
      }
      return false;
    }
  }
  // sofort: Einzelfall auf Anweisung von Domenic (z. B. 30.11.2026 Jasmina), ohne Ankündigungsfrist
  // Sonst Frist nach der Vertragsfassung des Studios: ab 2026-12g sofort, ältere 7 Tage (config.aboSperrFristTage)
  // Testende ohne Karte (26.12.2026): immer sofort, ohne Ankündigungsfrist (Erinnerung kam vorher per Mail; ohne Karte endet der Vertrag, § 5 Abs. 5)
  const frist = grund === "admin" || grund === TESTENDE_GRUND || sofort ? 0 : aboSperrFristTage(s);
  const ab = frist ? aboSperrStichtag(seit, frist) : null;
  s.aboSperre = { seit, grund, subscriptionId: s.stripe.subscriptionId, invoiceId: invoiceId || "", rechnungUrl: rechnungUrl || "", quelle,
    ...(ab ? { ab, angekuendigtAm: seit } : {}), ...(Number.isFinite(betragCent) ? { betragCent } : {}) };
  await saveStudio(s);
  await log(ab ? "abo.sperre-angekuendigt" : "abo.gesperrt", { studioId: s.id, grund, quelle, invoiceId: invoiceId || null, ab });
  const details = { Grund: SPERR_GRUND_TEXT[grund] || grund, Quelle: quelle, Abo: s.stripe.subscriptionId, Rechnung: invoiceId || "–",
    ...(s.aboAusnahme ? { Hinweis: "Von Hand freigeschaltet: Sperre wirkt erst, wenn die Freischaltung aufgehoben wird." } : {}),
    Entsperren: grund === TESTENDE_GRUND ? "automatisch und sofort, sobald das Studio mit Karte weitermacht (neues Abo, Knopf im Studio-Bereich und in der Mail); notfalls im Admin „Von Hand freischalten“"
      : "automatisch, sobald Stripe die Rechnung als bezahlt und das Abo als aktiv meldet; notfalls im Admin „Von Hand freischalten“" };
  if (ab) {
    await notifyAdmin(`Sperre angekündigt (ab ${datumDe(ab)}): ${SPERR_GRUND_TEXT[grund] || grund}`, s, { ...details, Gesperrt_ab: datumDe(ab) });
    if (mitStudioMail) await ankuendigungSenden(s, { rechnungUrl, betragCent });
    return true;
  }
  // Admin-Mail vor dem Beenden der Kassen: kommt auch an, wenn das Beenden abbricht (es wird beim nächsten Aufruf bzw. täglich fortgesetzt)
  await notifyAdmin(`Studio gesperrt: ${SPERR_GRUND_TEXT[grund] || grund}`, s, details);
  // Sofort-Sperre (Vertrag ab 2026-12g § 5 Abs. 3): Studio in Textform informieren. Nicht bei Admin-/Einzelfall-Sperren (die klärt Domenic
  // selbst) und nicht, wenn der Aufrufer eigene Mail schickt (Webhook invoice.payment_failed: „Zahlung fehlgeschlagen“ mit Sperr-Satz).
  // Nur wenn die Sperre auch wirkt: Bei „Von Hand freigeschaltet“ (aboAusnahme) ist das Studio nicht gesperrt, also keine Sperr-Mail.
  if (mitStudioMail && grund !== "admin" && !sofort && aboGesperrt(s)) await notify(s, mails.sperreAktiv(s, { rechnungUrl, betragCent, beendet: grund === "abo_beendet" }));
  await kassenBeendenUndMerken(s);
  return true;
}

// Ankündigung in Textform (Vertrag § 5 Abs. 3) an das Studio schicken und an der Sperre vermerken (aboSperre.angekuendigtPerMail).
// Fehlt der Vermerk, holt der tägliche Lauf die Ankündigung nach und setzt die Frist neu (abosTaeglich).
export async function ankuendigungSenden(s, { rechnungUrl = "", betragCent = null } = {}) {
  if (!s?.aboSperre?.ab) return false;
  await notify(s, mails.sperreAngekuendigt(s, { ab: s.aboSperre.ab, rechnungUrl: rechnungUrl || s.aboSperre.rechnungUrl || "", betragCent: Number.isFinite(betragCent) ? betragCent : s.aboSperre.betragCent ?? null, beendet: s.aboSperre.grund === "abo_beendet" }));
  return ankuendigungMerken(s);
}
export async function ankuendigungMerken(s) {
  if (!s?.aboSperre?.ab) return false;
  s.aboSperre.angekuendigtPerMail = now();
  await saveStudio(s);
  return true;
}

// Offene Kassen beenden und, wenn alles geschafft ist, an der Sperre vermerken (aboSperre.kassenBeendet). Bricht nie mit Fehler ab.
async function kassenBeendenUndMerken(s) {
  let k = { beendet: 0, fehler: 0, fertig: false };
  // Von Hand freigeschaltet: Sperre wirkt nicht, also auch keine Kundenkassen beenden
  if (s?.aboAusnahme) return k;
  try { k = await offeneKassenBeenden(s); } catch (e) { await log("abo.kassen-beenden-fehler", { studioId: s.id, fehler: String(e.message).slice(0, 200) }); }
  if (k.fertig && s.aboSperre) { s.aboSperre.kassenBeendet = now(); await saveStudio(s); }
  return k;
}

// Entsperren (Rechnung bezahlt / Abo wieder aktiv / Admin). Die Sperre wandert in die Historie (die letzten 10). true = entsperrt.
// aboSperreNr + 1: veraltete Schreibvorgänge können die Sperre danach nicht zurückbringen (store.saveStudio), und eine spätere Sperre bekommt
// einen neuen Schlüssel. Atomar: nur der Aufruf, der aboentsperrt/<studioId>/<Nr> anlegt, entsperrt.
export async function aboEntsperren(s, grund = "rechnung_bezahlt", quelle = "webhook") {
  if (!s?.aboSperre) return false;
  const nr = Number(s.aboSperreNr) || 0;
  if (!(await store.setNeu(`aboentsperrt/${s.id}/${nr}`, { am: now(), grund, quelle }))) {
    const frisch = await getStudio(s.id);
    if (frisch) Object.assign(s, { aboSperre: frisch.aboSperre, aboSperreNr: frisch.aboSperreNr, aboSperreHistorie: frisch.aboSperreHistorie });
    if (!frisch?.aboSperre || (Number(frisch.aboSperreNr) || 0) !== nr) return false;
  }
  const alt = { ...s.aboSperre, bis: now(), aufgehoben: grund, aufgehobenQuelle: quelle };
  s.aboSperreHistorie = [...(s.aboSperreHistorie || []), alt].slice(-10);
  delete s.aboSperre;
  s.aboSperreNr = nr + 1;
  await saveStudio(s);
  await log("abo.entsperrt", { studioId: s.id, grund, quelle });
  await notifyAdmin(alt.ab && Date.parse(alt.ab) > Date.now() ? "Angekündigte Sperre aufgehoben: Abo wieder bezahlt" : "Studio entsperrt: Abo wieder bezahlt", s, { Grund: grund, Quelle: quelle, Gesperrt_seit: alt.seit,
    Hinweis: "In der App muss sich das Studio einmal neu anmelden (Code per Mail)." });
  return true;
}

// Beim Sperren: schon geöffnete Kassen der Endkunden beenden, damit niemand mehr über eine alte Stripe-Seite bezahlt.
// Den Status der Zahlungslinks nicht ändern: Nach dem Entsperren legt die nächste Zahlung eine neue Kasse an. Bereits laufende Zahlungen
// (z. B. Klarna in Prüfung) bleiben unberührt; was Stripe schon angenommen hat, verbucht der Webhook wie immer.
// Grenzen (30.11.2026): Checkout-Sitzungen laufen nach 24 h ab → nur Kassen der letzten 25 h (z.kasseAm; ältere Zahlungen ohne Zeitstempel
// vorsichtshalber mit). Bezahlfelder (PaymentIntent) laufen nie ab → alle. Je Aufruf 8 s Zeitlimit, 5 gleichzeitig; was nicht geschafft
// ist, setzt der nächste Aufruf fort (fertig=false → aboSperre.kassenBeendet bleibt leer; nächstes Ereignis bzw. täglicher Lauf).
export async function offeneKassenBeenden(s, { zeitMs = 8000 } = {}) {
  const ende = Date.now() + zeitMs, frisch = Date.now() - 25 * 3600e3;
  let beendet = 0, fehler = 0, fertig = true;
  const aufgaben = (await zahlungenVon(s.id)).filter((z) => ["offen", "abgebrochen"].includes(z.status)
    && ((z.checkoutSessionId && !(z.kasseAm && Date.parse(z.kasseAm) < frisch)) || (z.paymentIntentId && z.clientSecret)));
  const eine = async (z) => {
    const opts = { ...(z.abwicklung === "plattform" ? {} : { account: s.stripe?.accountId }), timeoutMs: Math.max(1000, Math.min(5000, ende - Date.now())) };
    if (z.checkoutSessionId && !(z.kasseAm && Date.parse(z.kasseAm) < frisch)) {
      try { await stripe("POST", `/checkout/sessions/${z.checkoutSessionId}/expire`, {}, opts); beendet++; }
      catch (e) { if (e.name === "TimeoutError" || e.name === "AbortError") { fehler++; fertig = false; } /* sonst: schon abgelaufen, bezahlt oder beendet */ }
    }
    if (z.paymentIntentId && z.clientSecret) {
      try {
        const pi = await stripe("GET", `/payment_intents/${z.paymentIntentId}`, null, opts);
        if (pi && !["processing", "succeeded", "requires_capture", "canceled"].includes(pi.status)) {
          await stripe("POST", `/payment_intents/${z.paymentIntentId}/cancel`, {}, opts);
          // Abgebrochener PaymentIntent darf nicht wiederverwendet werden (domain.bezahlfeldFuer): Felder leeren, neue Runde für den Idempotenz-Schlüssel
          for (const k of ["paymentIntentId", "clientSecret", "betragFuerPi"]) delete z[k];
          z.kassenRunde = (z.kassenRunde || 0) + 1;
          await saveZahlung(z);
          beendet++;
        }
      } catch (e) { fehler++; fertig = false; console.error("[abo-sperre] Bezahlfeld beenden:", e.message); }
    }
  };
  for (let i = 0; i < aufgaben.length; i += 5) {
    if (Date.now() >= ende) { fertig = false; break; }
    await Promise.all(aufgaben.slice(i, i + 5).map(eine));
  }
  if (beendet || fehler || !fertig) await log("abo.kassen-beendet", { studioId: s.id, beendet, fehler, fertig, gesamt: aufgaben.length });
  return { beendet, fehler, fertig };
}

// Urteil nach dem Stand bei Stripe (liest nur, schreibt nichts):
//   sperren  past_due/unpaid; canceled/incomplete_expired wegen fehlgeschlagener Zahlung (ohne Kündigung des Studios)
//   frei     active/trialing; Abo regulär beendet (Kündigung des Studios)
//   zweifel  alles andere (incomplete, paused, unbekannter Grund, Kündigung + Fehlschlag) → nie automatisch sperren
export async function aboUrteil(s) {
  const basis = { id: s.id, firma: s.firma || "", email: s.email || "", paket: s.paket || "", zahlart: s.zahlart || "", status: s.status, subscriptionId: s.stripe?.subscriptionId || "",
    gesperrt: aboGesperrt(s), gesperrtSeit: s.aboSperre?.seit || null, gesperrtAb: s.aboSperre?.ab || null, angekuendigt: aboSperreAngekuendigt(s), ausnahme: Boolean(s.aboAusnahme), hinweis: s.umstellung?.erledigtAm ? "Altstudio, auf Monatsabo umgestellt" : "" };
  if (!aboPflichtig(s)) return { ...basis, urteil: "nicht_betroffen", grund: aboNichtBetroffenGrund(s) };
  const sub = await stripe("GET", `/subscriptions/${s.stripe.subscriptionId}`);
  let inv = null;
  const invId = idVon(sub.latest_invoice);
  if (sub.latest_invoice && typeof sub.latest_invoice === "object") inv = sub.latest_invoice;
  else if (invId) { try { inv = await stripe("GET", `/invoices/${invId}`); } catch { inv = null; } }
  const offen = inv && inv.status === "open" ? inv : null;
  const aus = { ...basis, aboStatus: sub.status || "", offenCent: offen ? Number(offen.amount_remaining ?? offen.amount_due ?? 0) : 0,
    offenSeit: offen?.created ? new Date(offen.created * 1000).toISOString() : null, rechnungUrl: offen?.hosted_invoice_url || "", invoiceId: offen?.id || "",
    abbruchGrund: sub.cancellation_details?.reason || "" };
  const gekuendigt = Boolean(s.kuendigung) || s.status === "gekuendigt";
  if (["active", "trialing"].includes(sub.status)) return { ...aus, urteil: "frei", grund: "Abo läuft" };
  // Testwoche ohne Karte zu Ende (26.12.2026): schon gesperrt → bleibt gesperrt (kein Zweifel, keine Admin-Mail); noch nicht gesperrt → das
  // übernimmt der Testwochen-Lauf in domain.taeglicheJobs (mit eigener Mail), hier keine Aktion und kein „bitte prüfen“
  if (["canceled", "incomplete_expired"].includes(sub.status)) {
    if (s.aboSperre?.grund === TESTENDE_GRUND) return { ...aus, urteil: "sperren", sperrGrund: TESTENDE_GRUND, grund: SPERR_GRUND_TEXT[TESTENDE_GRUND] };
    if (istTestendeOhneKarte(s, sub)) return { ...aus, urteil: "testende", grund: "Testwoche ohne Karte zu Ende (sperrt der Testwochen-Lauf)" };
  }
  if (["past_due", "unpaid"].includes(sub.status)) {
    if (gekuendigt) return { ...aus, urteil: "zweifel", grund: "gekündigt und Zahlung offen" };
    return { ...aus, urteil: "sperren", sperrGrund: "abo_unbezahlt", grund: SPERR_GRUND_TEXT.abo_unbezahlt };
  }
  if (["canceled", "incomplete_expired"].includes(sub.status)) {
    if (gekuendigt || aus.abbruchGrund === "cancellation_requested") return { ...aus, urteil: gekuendigt ? "frei" : "zweifel", grund: gekuendigt ? "regulär gekündigt" : "Abo in Stripe beendet (nicht wegen Zahlung)" };
    if (aus.abbruchGrund === "payment_failed" || offen || sub.status === "incomplete_expired") return { ...aus, urteil: "sperren", sperrGrund: "abo_beendet", grund: SPERR_GRUND_TEXT.abo_beendet };
    return { ...aus, urteil: "zweifel", grund: "Abo beendet, Grund unbekannt" };
  }
  return { ...aus, urteil: "zweifel", grund: `Stripe-Status ${sub.status || "unbekannt"}` };
}

// Alle Abo-Studios mit Stripe abgleichen. sperren=false: nur Liste (Trockenlauf). Entsperren (Stripe meldet aktiv) nur, wenn entsperren=true.
// Sperrt NIE bei „zweifel“. Ergebnis: { zeilen, nichtBetroffen }
export async function abosAbgleichen({ sperren = false, entsperren = false, quelle = "abgleich", studios = null } = {}) {
  const alle = studios || (await allStudios());
  const zeilen = [], nichtBetroffen = [];
  for (const s0 of alle) {
    if (!aboPflichtig(s0)) {
      if (["einrichtung", "live", "gekuendigt", "zahlung_offen"].includes(s0.status)) nichtBetroffen.push({ id: s0.id, firma: s0.firma || "", paket: s0.paket || s0.modell || "", status: s0.status, grund: aboNichtBetroffenGrund(s0) });
      continue;
    }
    let u;
    try { u = await aboUrteil(s0); } catch (e) { zeilen.push({ id: s0.id, firma: s0.firma || "", status: s0.status, urteil: "fehler", grund: String(e.message).slice(0, 160), aktion: "" }); continue; }
    let aktion = "";
    if (sperren || entsperren) {
      // frisch laden (zwischendurch kann ein Webhook geschrieben haben)
      const s = (await getStudio(s0.id)) || s0;
      // Entsperren nur bei laufendem Abo (nicht bei „frei“ wegen regulärer Kündigung eines beendeten Abos)
      if (u.urteil === "frei" && s.aboSperre && entsperren && ["active", "trialing"].includes(u.aboStatus)) aktion = (await aboEntsperren(s, "stripe_aktiv", quelle)) ? "entsperrt" : "";
      else if (u.urteil === "sperren" && sperren) aktion = (await aboSperren(s, { grund: u.sperrGrund, invoiceId: u.invoiceId, rechnungUrl: u.rechnungUrl, betragCent: u.offenCent || null, quelle })) ? (s.aboSperre?.ab ? "angekündigt" : "gesperrt") : (s.aboSperre ? (aboGesperrt(s) ? "war schon gesperrt" : "war schon angekündigt") : "");
    }
    zeilen.push({ ...u, aktion });
  }
  return { zeilen, nichtBetroffen };
}

// Täglicher Rückfall (domain.taeglicheJobs), falls ein Stripe-Ereignis fehlt: entsperren immer, sperren nur mit TF_ABO_ABGLEICH=sperren.
// Ohne den Schalter: Admin-Mail „würde sperren“. Zweifelsfälle stehen in der Mail, werden aber nie gesperrt.
export async function abosTaeglich() {
  const sperren = String(process.env.TF_ABO_ABGLEICH || "").trim().toLowerCase() === "sperren";
  const { zeilen } = await abosAbgleichen({ sperren, entsperren: true, quelle: "taeglich" });
  const out = [];
  for (const z of zeilen) {
    if (z.aktion === "entsperrt") out.push(["abo-entsperrt", z.firma]);
    if (z.aktion === "gesperrt") out.push(["abo-gesperrt", z.firma]);
    if (z.aktion === "angekündigt") out.push(["abo-sperre-angekuendigt", z.firma]);
  }
  // Nachholen: Sperre mit Frist gesetzt, aber die Ankündigung per Mail ist nachweislich nicht raus (z. B. gleichzeitige Stripe-Ereignisse).
  // Dann Frist ab heute neu setzen und ankündigen, damit nie ohne Ankündigung in Textform gesperrt wird.
  for (const z of zeilen) {
    if (z.aktion === "entsperrt") continue;
    const s = await getStudio(z.id);
    const sp = s?.aboSperre;
    if (!sp?.ab || sp.angekuendigtPerMail || s.aboAusnahme || Date.now() - Date.parse(sp.seit) < 30 * 60e3) continue;
    sp.ab = aboSperrStichtag(now(), aboSperrFristTage(s) || 7);
    sp.angekuendigtNachgeholt = now();
    await saveStudio(s);
    await ankuendigungSenden(s, {});
    await notifyAdmin("Sperre-Ankündigung nachgeholt (Frist neu)", s, { Gesperrt_ab: datumDe(sp.ab) });
    out.push(["abo-ankuendigung-nachgeholt", s.firma || ""]);
  }
  // Nachholen: Sperre wirkt (auch: Ankündigungsfrist abgelaufen), aber die offenen Kassen sind noch nicht (vollständig) beendet
  for (const z of zeilen) {
    const s = z.aktion === "entsperrt" ? null : await getStudio(z.id);
    if (!s || !aboGesperrt(s) || s.aboSperre.kassenBeendet) continue;
    const fristVorbei = Boolean(s.aboSperre.ab);
    const k = await kassenBeendenUndMerken(s);
    if (fristVorbei && !s.aboSperre.wirksamGemeldet) {
      s.aboSperre.wirksamGemeldet = now(); await saveStudio(s);
      await notifyAdmin(`Studio jetzt gesperrt (Frist abgelaufen): ${SPERR_GRUND_TEXT[s.aboSperre.grund] || s.aboSperre.grund}`, s, { Angekuendigt_am: datumDe(s.aboSperre.seit), Offene_Kassen_beendet: String(k.beendet) });
      out.push(["abo-sperre-wirksam", s.firma || ""]);
    }
    if (!k.fertig) out.push(["abo-kassen-offen", s.firma || ""]);
  }
  const wuerde = zeilen.filter((z) => z.urteil === "sperren" && !z.gesperrt && !z.angekuendigt && z.aktion !== "gesperrt" && !z.ausnahme);
  const zweifel = zeilen.filter((z) => z.urteil === "zweifel" || z.urteil === "fehler");
  if (wuerde.length || zweifel.length) {
    const zeile = (z) => `${z.firma} (${z.aboStatus || z.status}${z.offenCent ? ", offen " + (z.offenCent / 100).toFixed(2).replace(".", ",") + " €" : ""}): ${z.grund}`;
    await notifyAdmin("Abo-Abgleich: bitte prüfen", null, {
      ...(wuerde.length ? { Wuerde_sperren: wuerde.map(zeile).join(" · "), Hinweis: "Automatisch gesperrt wird erst mit TF_ABO_ABGLEICH=sperren bzw. im Admin „Abos abgleichen“." } : {}),
      ...(zweifel.length ? { Zweifel_nicht_gesperrt: zweifel.map(zeile).join(" · ") } : {}),
    });
    for (const z of wuerde) out.push(["abo-wuerde-sperren", z.firma]);
    for (const z of zweifel) out.push(["abo-zweifel", z.firma]);
  }
  return out;
}

// Für Antworten an das Website-Dashboard (nie an die App: dort nur der neutrale Text ohne Link, Apple 3.1.1)
export const sperreOeffentlich = (s) => (s?.aboSperre ? { grund: s.aboSperre.grund, seit: s.aboSperre.seit, ...(s.aboSperre.ab ? { ab: s.aboSperre.ab } : {}),
  rechnungUrl: ["abo_beendet", TESTENDE_GRUND].includes(s.aboSperre.grund) ? "" : s.aboSperre.rechnungUrl || "" } : null);

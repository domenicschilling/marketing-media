// Abo-Sperre (Entscheidung Domenic 30.11.2026): Ein Studio im Paket Monatlich (Stripe-Abo auf dem DSX-Konto) wird gesperrt, sobald eine
// Abo-Zahlung fehlschlägt (auch die erste nach der Testwoche) bzw. das Abo unbezahlt oder unbezahlt beendet ist. Entsperrt wird automatisch,
// sobald Stripe die Rechnung als bezahlt bzw. das Abo als aktiv meldet. Regeln (wer betroffen ist) in config.mjs: aboPflichtig, aboGesperrt.
//   Auslöser:   stripe-webhook.mjs (invoice.payment_failed, invoice.paid, customer.subscription.updated/.deleted),
//               täglicher Abgleich (abosTaeglich: entsperren immer, sperren nur mit TF_ABO_ABGLEICH=sperren, sonst nur Admin-Mail),
//               Admin (POST /api/admin/abos-abgleichen, /studio/:id/abo-pruefen, /studio/:id/abo-freischalten).
//   Wirkung:    darfKassieren (Kundenzahlungen), portal.mjs (Website-Dashboard: nur Hinweis), auth.mjs appStudio (App: Token ungültig),
//               app-code.mjs geraetFertig (App-Anmeldung: 403 mit neutralem Text), connect.mjs, push.mjs.
// Nie: Apple-Studios, Demo-/Prüf-Studios, Testkassen, Studios ohne eigenes Stripe-Abo. Auszahlungen (Stripe Connect) laufen weiter.
import { aboPflichtig, aboGesperrt, aboNichtBetroffenGrund, LAUFENDE_STATUS } from "./config.mjs";
import { saveStudio, getStudio, log, zahlungenVon, saveZahlung, allStudios } from "./store.mjs";
import { stripe } from "./stripe.mjs";
import { notifyAdmin } from "./domain.mjs";
import { now } from "./util.mjs";

export const SPERR_GRUND_TEXT = {
  zahlung_fehlgeschlagen: "Abo-Zahlung fehlgeschlagen",
  abo_unbezahlt: "Abo unbezahlt (überfällig)",
  abo_beendet: "Abo unbezahlt beendet",
  admin: "vom Admin gesperrt",
};
const idVon = (x) => (x && typeof x === "object" ? x.id : x || "");
// Abo-ID einer Rechnung. Ab Stripe-API-Version 2025-03-31 („basil“) fehlt invoice.subscription; dann steht sie unter parent.subscription_details.
export const aboIdAus = (o) => idVon(o?.subscription) || idVon(o?.parent?.subscription_details?.subscription) || "";
// Gehört diese Abo-ID zum Tattoofin-Abo des Studios?
export const istEigenesAbo = (s, subId) => Boolean(subId && s?.stripe?.subscriptionId && subId === s.stripe.subscriptionId);

// Sperren. Idempotent: ist schon eine Sperre gesetzt, wird nur eine neuere offene Rechnung nachgetragen. true = neu gesperrt.
export async function aboSperren(s, { grund = "zahlung_fehlgeschlagen", invoiceId = "", rechnungUrl = "", betragCent = null, quelle = "webhook" } = {}) {
  if (!aboPflichtig(s) || !LAUFENDE_STATUS.includes(s.status)) return false;
  if (s.aboSperre?.seit) {
    let geaendert = false;
    if (rechnungUrl && s.aboSperre.rechnungUrl !== rechnungUrl) { s.aboSperre.rechnungUrl = rechnungUrl; geaendert = true; }
    if (invoiceId && s.aboSperre.invoiceId !== invoiceId) { s.aboSperre.invoiceId = invoiceId; geaendert = true; }
    if (geaendert) await saveStudio(s);
    return false;
  }
  s.aboSperre = { seit: now(), grund, subscriptionId: s.stripe.subscriptionId, invoiceId: invoiceId || "", rechnungUrl: rechnungUrl || "", quelle,
    ...(Number.isFinite(betragCent) ? { betragCent } : {}) };
  await saveStudio(s);
  await log("abo.gesperrt", { studioId: s.id, grund, quelle, invoiceId: invoiceId || null });
  let kassen = { beendet: 0, fehler: 0 };
  try { kassen = await offeneKassenBeenden(s); } catch (e) { await log("abo.kassen-beenden-fehler", { studioId: s.id, fehler: String(e.message).slice(0, 200) }); }
  await notifyAdmin(`Studio gesperrt: ${SPERR_GRUND_TEXT[grund] || grund}`, s, {
    Grund: SPERR_GRUND_TEXT[grund] || grund, Quelle: quelle, Abo: s.stripe.subscriptionId, Rechnung: invoiceId || "–",
    Offene_Kassen_beendet: String(kassen.beendet), ...(s.aboAusnahme ? { Hinweis: "Von Hand freigeschaltet: Sperre wirkt erst, wenn die Freischaltung aufgehoben wird." } : {}),
    Entsperren: "automatisch, sobald Stripe die Rechnung als bezahlt meldet; notfalls im Admin „Von Hand freischalten“",
  });
  return true;
}

// Entsperren (Rechnung bezahlt / Abo wieder aktiv / Admin). Die Sperre wandert in die Historie (die letzten 10). true = entsperrt.
export async function aboEntsperren(s, grund = "rechnung_bezahlt", quelle = "webhook") {
  if (!s?.aboSperre) return false;
  const alt = { ...s.aboSperre, bis: now(), aufgehoben: grund, aufgehobenQuelle: quelle };
  s.aboSperreHistorie = [...(s.aboSperreHistorie || []), alt].slice(-10);
  delete s.aboSperre;
  await saveStudio(s);
  await log("abo.entsperrt", { studioId: s.id, grund, quelle });
  await notifyAdmin("Studio entsperrt: Abo wieder bezahlt", s, { Grund: grund, Quelle: quelle, Gesperrt_seit: alt.seit,
    Hinweis: "In der App muss sich das Studio einmal neu anmelden (Code per Mail)." });
  return true;
}

// Beim Sperren: schon geöffnete Kassen der Endkunden beenden, damit niemand mehr über eine alte Stripe-Seite bezahlt (bis zu 24 h offen).
// Den Status der Zahlungslinks nicht ändern: Nach dem Entsperren legt die nächste Zahlung eine neue Kasse an. Bereits laufende Zahlungen
// (z. B. Klarna in Prüfung) bleiben unberührt; was Stripe schon angenommen hat, verbucht der Webhook wie immer.
export async function offeneKassenBeenden(s) {
  let beendet = 0, fehler = 0;
  for (const z of await zahlungenVon(s.id)) {
    if (!["offen", "abgebrochen"].includes(z.status)) continue;
    const opts = z.abwicklung === "plattform" ? {} : { account: s.stripe?.accountId };
    if (z.checkoutSessionId) {
      try { await stripe("POST", `/checkout/sessions/${z.checkoutSessionId}/expire`, {}, opts); beendet++; }
      catch { /* schon abgelaufen, bezahlt oder beendet: nichts zu tun */ }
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
      } catch (e) { fehler++; console.error("[abo-sperre] Bezahlfeld beenden:", e.message); }
    }
  }
  if (beendet || fehler) await log("abo.kassen-beendet", { studioId: s.id, beendet, fehler });
  return { beendet, fehler };
}

// Urteil nach dem Stand bei Stripe (liest nur, schreibt nichts):
//   sperren  past_due/unpaid; canceled/incomplete_expired wegen fehlgeschlagener Zahlung (ohne Kündigung des Studios)
//   frei     active/trialing; Abo regulär beendet (Kündigung des Studios)
//   zweifel  alles andere (incomplete, paused, unbekannter Grund, Kündigung + Fehlschlag) → nie automatisch sperren
export async function aboUrteil(s) {
  const basis = { id: s.id, firma: s.firma || "", email: s.email || "", paket: s.paket || "", zahlart: s.zahlart || "", status: s.status, subscriptionId: s.stripe?.subscriptionId || "",
    gesperrt: aboGesperrt(s), gesperrtSeit: s.aboSperre?.seit || null, ausnahme: Boolean(s.aboAusnahme), hinweis: s.umstellung?.erledigtAm ? "Altstudio, auf Monatsabo umgestellt" : "" };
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
      if (u.urteil === "frei" && s.aboSperre && entsperren) aktion = (await aboEntsperren(s, "stripe_aktiv", quelle)) ? "entsperrt" : "";
      else if (u.urteil === "sperren" && sperren) aktion = (await aboSperren(s, { grund: u.sperrGrund, invoiceId: u.invoiceId, rechnungUrl: u.rechnungUrl, betragCent: u.offenCent || null, quelle })) ? "gesperrt" : (s.aboSperre ? "war schon gesperrt" : "");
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
  }
  const wuerde = zeilen.filter((z) => z.urteil === "sperren" && !z.gesperrt && z.aktion !== "gesperrt" && !z.ausnahme);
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
export const sperreOeffentlich = (s) => (s?.aboSperre ? { grund: s.aboSperre.grund, seit: s.aboSperre.seit, rechnungUrl: s.aboSperre.rechnungUrl || "" } : null);

// Test „Wochenpreis“ (Domenic 28.12.2026): neue Verträge 11,50 € pro Woche inkl. MwSt. (966 netto + 184 USt. = 1150), wöchentlich abgebucht,
// zum Ende jeder Woche kündbar. Bestand (Datensatz ohne Feld „intervall“) bleibt beim Monat (4193 netto / 4990 brutto).
// Ganzer Ablauf gegen den eingebauten Stripe-Nachbau (_lib/stripe-sim.mjs), eigener Datenordner, nichts bei Stripe, keine echten Mails.
//   1 Neue Anmeldung ohne Karte → Wochen-Abo 1150 brutto       5 Fehlgeschlagen → past_due → Sperre → bezahlt → frei
//   2 Karte hinterlegen                                          6 Kündigung → Ende der Woche → beendet
//   3 Testende → erste Abbuchung 11,50 € + Mail                  7 Bestand: Karte nachtragen / Neustart nach Sperre → bleibt Monat
//   4 Zweite Woche 11,50 €, Periode +7 Tage                      8 Rückweg ABO_INTERVALL=monat → altes Verhalten
//   E2E_PORT=8996 STRIPE_MOCK_PORT=12996 node dev/wochenpreis-test.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startDev } from "./server.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.E2E_PORT || 8996), BASE = `http://localhost:${PORT}`, MOCK_PORT = Number(process.env.STRIPE_MOCK_PORT || 12996), STRIPE = `http://localhost:${MOCK_PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-wochenpreis-"));
delete process.env.TF_JETZT; delete process.env.ABO_INTERVALL;
process.env.TF_BEZAHLFELD = "aus";            // wie live: Stripe-Checkout statt eingebettetem Bezahlfeld
process.env.ADMIN_EMAIL = "admin@woche.test";
await startDev({ port: PORT, mock: true, dataDir, quiet: true, mockPort: MOCK_PORT });
const config = await import("../netlify/functions/_lib/config.mjs");
const domain = await import("../netlify/functions/_lib/domain.mjs");
const { getStudio } = await import("../netlify/functions/_lib/store.mjs");
const { CFG } = config;

let ok = 0, fail = 0;
const protokoll = [];
let schritt = "";
const teil = (n) => { schritt = n; console.log("\n" + n); };
const check = (c, name, info) => {
  const b = info === undefined ? "" : (typeof info === "string" ? info : JSON.stringify(info)).replace(/\s+/g, " ").slice(0, 200);
  if (c) { ok++; console.log("  ✓", name, b ? `[${b}]` : ""); } else { fail++; console.log("  ✗", name, b ? `→ ${b}` : ""); }
  protokoll.push({ schritt, name, ok: Boolean(c), beleg: b });
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (url, opts = {}, cookie) => fetch(BASE + url, { redirect: "manual", ...opts, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...(opts.headers || {}) } })
  .then(async (r) => { let d = {}; try { d = await r.json(); } catch { /* leer */ } return { status: r.status, data: d, cookie: (r.headers.get("set-cookie") || "").split(";")[0] }; });
const post = (url, body, cookie) => json(url, { method: "POST", body: JSON.stringify(body || {}) }, cookie);
const admin = (p) => json(`/api/admin/${p}`, { headers: { Authorization: "Bearer admin" } }).then((r) => r.data);
const mock = (p) => fetch(`${STRIPE}/mock/${p}`, { method: "POST" }).then((r) => r.json());
const mockState = () => fetch(`${STRIPE}/mock/state`).then((r) => r.json());
const sessions = async () => Object.values((await mockState()).sessions || {});
const stripeBezahlen = async (url, pm = "card") => { await fetch(STRIPE + new URL(url).pathname, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm }) }); await wait(400); };
const mails = () => fs.readdirSync(dataDir).filter((f) => f.startsWith("mail%2F")).map((f) => JSON.parse(fs.readFileSync(path.join(dataDir, f)))).sort((a, b) => String(a.at).localeCompare(String(b.at)));
const mailsAn = (to, re) => mails().filter((m) => [].concat(m.to).includes(to) && (!re || re.test(m.subject)));
const tx = (m) => String(m?.html || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const DATEN = (email, firma) => ({ firma, inhaber: "Alex Muster", strasse: "Musterstr. 1", plz: "96047", ort: "Bamberg", email, telefon: "0151 1234567", studioTelefon: "",
  unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true, art: "knopf" } });
async function anmelden(email, firma) {
  const r = await post("/api/signup", { ...DATEN(email, firma), paket: "monatlich" });
  const id = ((await admin("studios")) || []).find((x) => x.email === email)?.id;
  const cs = (await sessions()).filter((x) => x.mode === "subscription" && (x.client_reference_id === id || x.metadata?.studioId === id)).at(-1);
  await stripeBezahlen(r.data.url, "card");
  return { r, cookie: r.cookie, id, cs };
}
const studio = (id) => getStudio(id);
const subVon = async (s) => ((await mockState()).subscriptions || {})[s.stripe?.subscriptionId] || {};

// ---------------------------------------------------------------------------------------------
teil("1 Neue Anmeldung ohne Karte → Wochen-Abo");
const EM = "woche@woche.test";
const cfg = (await json("/api/config")).data;
check(cfg.aboIntervall === "woche" && cfg.wocheNetto === 966 && cfg.vertragVersion === "2026-12i" && cfg.pakete?.find((p) => p.id === "monatlich")?.name === "Wöchentlich", "/api/config: Woche, 966 netto, Vertrag 2026-12i, Paket „Wöchentlich“", { aboIntervall: cfg.aboIntervall, wocheNetto: cfg.wocheNetto, vertrag: cfg.vertragVersion });
check(966 + Math.round(966 * CFG.ustProzent / 100) === 1150 && config.aboBrutto({ paket: "monatlich", intervall: "woche", wocheNetto: 966 }) === 1150, "966 netto + 19 % USt. = 1150 brutto (11,50 €)");
const A = await anmelden(EM, "Woche Studio");
const csA = A.cs || {};
const li = csA.line_items?.[0]?.price_data || {};
check([].concat(csA.payment_method_types || []).join() === "card" && !csA.excluded_payment_method_types, "Wochen-Abo: Kasse nur Karte (payment_method_types card, Apple/Google Pay laufen als Karte), kein SEPA", { pmt: csA.payment_method_types, ex: csA.excluded_payment_method_types });
check(A.r.status === 200 && Number(li.unit_amount) === 966 && li.recurring?.interval === "week" && csA.subscription_data?.metadata?.intervall === "woche" && Number(csA.subscription_data?.trial_period_days) === 7
  && csA.payment_method_collection === "if_required" && Number(csA.amount_total) === 0, "Stripe-Kasse: 966 netto pro Woche (interval week), 7 Tage Test, heute 0 €, Karte nicht nötig", { unit: li.unit_amount, interval: li.recurring?.interval, trial: csA.subscription_data?.trial_period_days, pmc: csA.payment_method_collection, total: csA.amount_total, meta: csA.metadata });
let a = await studio(A.id);
let subA = await subVon(a);
check(a.paket === "monatlich" && a.intervall === "woche" && a.wocheNetto === 966 && !a.monatNetto && a.vertrag?.version === "2026-12i" && a.vertrag?.intervall === "woche", "Studio: intervall woche, wocheNetto 966, kein monatNetto, Vertrag 2026-12i", { intervall: a.intervall, wocheNetto: a.wocheNetto, monatNetto: a.monatNetto });
check(subA.status === "trialing" && subA.sim_brutto === 1150 && subA.plan?.interval === "week" && !subA.default_payment_method, "Stripe-Abo: trialing, 1150 brutto, Intervall Woche, ohne Karte", { status: subA.status, brutto: subA.sim_brutto, interval: subA.plan?.interval });
const mStart = mailsAn(EM, /Deine Testwoche läuft bis/)[0];
check(Boolean(mStart) && /11,50 € pro Woche/.test(tx(mStart)) && /rund 50 € im Monat, wöchentlich abgebucht/.test(tx(mStart)) && !/49,90/.test(tx(mStart)), "Mail „Testwoche läuft“: 11,50 € pro Woche, rund 50 € im Monat, kein 49,90", mStart?.subject);
let pv = ((await json("/api/portal", {}, A.cookie)).data || {}).studio || {};
check(pv.testwoche?.karteFehlt === true && /11,50 € pro Woche inkl\. MwSt\. \(9,66 € netto\), rund 50 € im Monat, wöchentlich abgebucht/.test(pv.testwoche?.preisText || "") && pv.paketName === "Wöchentlich" && pv.intervall === "woche",
  "Studio-Bereich: Hinweis Karte fehlt, Preistext Woche, Paket „Wöchentlich“", pv.testwoche?.preisText);
const ue = await admin("uebersicht");
const kA = (ue.studios || []).find((x) => x.id === A.id) || {};
check(kA.paket?.name === "Wöchentlich" && kA.paket?.preis === "11,50 €/Woche", "Admin-Übersicht: „Wöchentlich“, „11,50 €/Woche“", kA.paket);

// ---------------------------------------------------------------------------------------------
teil("2 Karte hinterlegen");
const kk = await post("/api/portal/karte", {}, A.cookie);
const csK = (await sessions()).find((x) => x.mode === "setup" && x.client_reference_id === A.id) || {};
check(kk.status === 200 && [].concat(csK.payment_method_types || []).join() === "card" && csK.metadata?.typ === "karte" && /11,50 € pro Woche/.test(csK.custom_text?.submit?.message || "") && !/49,90/.test(csK.custom_text?.submit?.message || ""), "Karten-Kasse (setup): Text nennt 11,50 € pro Woche", csK.custom_text?.submit?.message);
await stripeBezahlen(kk.data.url, "card");
a = await studio(A.id); subA = await subVon(a);
const mKarte = mailsAn(EM, /Deine Karte ist hinterlegt/)[0];
check(Boolean(subA.default_payment_method) && a.testKarte === true && Boolean(mKarte) && /11,50 € pro Woche/.test(tx(mKarte)) && !/49,90/.test(tx(mKarte)), "Karte am Abo, Mail „Deine Karte ist hinterlegt“ mit 11,50 € pro Woche", tx(mKarte).slice(0, 160));
check(mailsAn("admin@woche.test", /Karte hinterlegt/).some((m) => /Wöchentlich/.test(m.subject)), "Admin-Mail „Karte hinterlegt … Paket Wöchentlich“", mailsAn("admin@woche.test", /Karte hinterlegt/).map((m) => m.subject).join(" | "));

// ---------------------------------------------------------------------------------------------
teil("3 Testende → erste Abbuchung 11,50 €");
const tEnde = await mock(`testende/${a.stripe.subscriptionId}`); await wait(500);
const st3 = await mockState(); const inv1 = st3.invoices[tEnde.invoice] || {};
a = await studio(A.id); subA = st3.subscriptions[a.stripe.subscriptionId] || {};
check(tEnde.ok && inv1.amount_paid === 1150 && subA.status === "active" && subA.current_period_end - Number(subA.trial_end) === 7 * 86400, "Erste Rechnung 1150 (11,50 €), Abo aktiv, nächste Abbuchung 7 Tage nach Testende", { betrag: inv1.amount_paid, tage: (subA.current_period_end - subA.trial_end) / 86400 });
const mErste = mailsAn(EM, /Dein Paket Wöchentlich läuft/)[0];
check(Boolean(a.bezahltAm) && Boolean(mErste) && /erste Wochenzahlung über 11,50 €/.test(tx(mErste)) && /Jede Woche bekommst du automatisch eine neue Rechnung/.test(tx(mErste)) && /zum Ende der laufenden Woche/.test(tx(mErste)),
  "Mail „Dein Paket Wöchentlich läuft“: erste Wochenzahlung 11,50 €, jede Woche Rechnung, Kündigung zum Ende der Woche", mErste?.subject);
check(mailsAn("admin@woche.test").some((m) => /erste Wochenzahlung bezahlt/.test(m.subject)), "Admin-Mail „… erste Wochenzahlung bezahlt“");

// ---------------------------------------------------------------------------------------------
teil("4 Zweite Woche");
const pe0 = subA.current_period_end;
const w2 = await mock(`abo-rechnung/${a.stripe.subscriptionId}?ergebnis=bezahlt`); await wait(400);
const st4 = await mockState(); const inv2 = st4.invoices[w2.invoice] || {}; const sub4 = st4.subscriptions[a.stripe.subscriptionId] || {};
a = await studio(A.id);
check(w2.ok && inv2.amount_paid === 1150 && inv2.billing_reason === "subscription_cycle" && sub4.current_period_end - pe0 === 7 * 86400 && !a.aboSperre, "Zweite Woche: Rechnung 1150, Periode +7 Tage, keine Sperre", { betrag: inv2.amount_paid, plus: (sub4.current_period_end - pe0) / 86400 });

// ---------------------------------------------------------------------------------------------
teil("5 Karte abgelehnt → Sperre → bezahlt → frei");
const f5 = await mock(`abo-rechnung/${a.stripe.subscriptionId}?ergebnis=fehlgeschlagen`); await wait(500);
a = await studio(A.id);
const p5 = await json("/api/portal", {}, A.cookie);
const mF = mailsAn(EM, /Zahlung fehlgeschlagen/).at(-1);
check(f5.status === "past_due" && a.aboSperre?.grund === "zahlung_fehlgeschlagen" && p5.status === 403 && p5.data.code === "abo_gesperrt" && /11,50/.test(tx(mF)), "past_due → gesperrt (403 abo_gesperrt), Mail nennt 11,50 €", { sperre: a.aboSperre?.grund, http: p5.status });
const zl5 = await post("/api/portal/zahlung", { betrag: "100", kunde: "Kim" }, A.cookie);
check(zl5.status === 403, "Gesperrt: kein neuer Zahlungslink", zl5.status);
await mock(`abo-rechnung/${a.stripe.subscriptionId}?ergebnis=bezahlt`); await wait(500);
a = await studio(A.id);
check(!a.aboSperre && (await json("/api/portal", {}, A.cookie)).status === 200, "Offene Wochenrechnung bezahlt → Sperre sofort weg, Studio-Bereich offen", { sperre: a.aboSperre || null });

// ---------------------------------------------------------------------------------------------
teil("6 Kündigung zum Ende der Woche");
const sub6 = await subVon(a);
const kd = await post("/api/portal/kuendigung", { grund: "Test Wochenpreis" }, A.cookie); await wait(300);
a = await studio(A.id);
const sub6b = await subVon(a);
const zumMs = Date.parse(a.kuendigung?.zum || "");
// Der Nachbau lässt keine echte Zeit vergehen: jede bezahlte Wochenrechnung schiebt das Periodenende um 7 Tage (Schritte 3–5 = 3 Wochen nach Testende).
// Geprüft wird darum: Kündigung endet genau am Periodenende des Abos, und eine Periode ist eine Woche (plan.interval week, Abstand je Rechnung 7 Tage, Schritt 4).
check(kd.status === 200 && sub6b.cancel_at_period_end === true && Math.abs(zumMs - sub6.current_period_end * 1000) < 60e3 && sub6b.plan?.interval === "week", "Kündigung: Stripe cancel_at_period_end, Ende = Periodenende des Wochen-Abos (nicht Monatsende)", { zum: a.kuendigung?.zum, periodenende: new Date(sub6.current_period_end * 1000).toISOString() });
const mK = mailsAn(EM, /Deine Kündigung ist eingegangen/).at(-1);
check(Boolean(mK) && !/Monatsende|Monatsbetrag/.test(tx(mK)), "Kündigungs-Mail ohne Monats-Wörter", tx(mK).slice(0, 200));
await fetch(`${STRIPE}/mock/abo-status/${a.stripe.subscriptionId}?status=canceled&grund=cancellation_requested`, { method: "POST" }); await wait(500);
await domain.taeglicheJobs(new Date(zumMs + 864e5));
a = await studio(A.id);
const p6 = await json("/api/portal", {}, A.cookie);
const zl6 = await post("/api/portal/zahlung", { betrag: "100", kunde: "Kim" }, A.cookie);
check(["beendet", "gekuendigt"].includes(a.status) && Boolean(a.stripe?.aboBeendetAm) && zl6.status >= 400, "Wochenende erreicht, Abo beendet → keine neuen Zahlungslinks mehr", { status: a.status, beendet: a.stripe?.aboBeendetAm, portal: p6.status, zahlung: zl6.status });

// ---------------------------------------------------------------------------------------------
teil("7 Bestand bleibt beim Monat");
// Bestandsstudios wurden vor dem 28.12.2026 angelegt: genau so wie damals (ABO_INTERVALL=monat), danach wieder Woche für alle neuen
CFG.aboIntervall = "monat";
const EB = "bestand@woche.test", EC = "bestand-sperre@woche.test";
const B = await anmelden(EB, "Bestand Karte");
const C = await anmelden(EC, "Bestand Sperre");
CFG.aboIntervall = "woche";
let b = await studio(B.id);
check(!("intervall" in b) && b.monatNetto === 4193 && (await subVon(b)).plan?.interval === "month" && (await subVon(b)).sim_brutto === 4990, "Bestands-Datensatz ohne Feld intervall, monatNetto 4193, Stripe-Abo Monat 4990", { intervall: b.intervall, monatNetto: b.monatNetto });
pv = ((await json("/api/portal", {}, B.cookie)).data || {}).studio || {};
check(/49,90 € im Monat/.test(pv.testwoche?.preisText || "") && pv.paketName === "Monatlich" && !/pro Woche/.test(pv.testwoche?.preisText || ""), "Studio-Bereich Bestand: 49,90 € im Monat, Paket „Monatlich“", pv.testwoche?.preisText);
const kB = await post("/api/portal/karte", {}, B.cookie);
const csKB = (await sessions()).find((x) => x.mode === "setup" && x.client_reference_id === B.id) || {};
check(kB.status === 200 && /49,90 € im Monat/.test(csKB.custom_text?.submit?.message || "") && !/Woche/.test(csKB.custom_text?.submit?.message || ""), "Bestand: Karten-Kasse nennt 49,90 € im Monat", csKB.custom_text?.submit?.message);
await stripeBezahlen(kB.data.url, "card");
const tB = await mock(`testende/${b.stripe.subscriptionId}`); await wait(500);
const stB = await mockState(); b = await studio(B.id);
check(stB.invoices[tB.invoice]?.amount_paid === 4990 && !("intervall" in b) && b.monatNetto === 4193 && Boolean(mailsAn(EB, /Dein Paket Monatlich läuft/)[0]) && !mailsAn(EB).some((m) => /11,50|pro Woche/.test(tx(m))),
  "Bestand mit nachgetragener Karte: erste Abbuchung 49,90 €, bleibt Monat (4193), keine Wochen-Mail", { betrag: stB.invoices[tB.invoice]?.amount_paid, monatNetto: b.monatNetto });
// Bestand ohne Karte: Testende → Sperre → „Mit Karte weitermachen“ → neues Abo, wieder Monat
let c = await studio(C.id);
await mock(`testende/${c.stripe.subscriptionId}`); await wait(500);
c = await studio(C.id);
check(c.aboSperre?.grund === "testende_ohne_karte", "Bestand ohne Karte: Testende → gesperrt", c.aboSperre?.grund);
const wC = await post("/api/portal/karte", {}, C.cookie);
const csWC = (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === C.id).at(-1) || {};
const liC = csWC.line_items?.[0]?.price_data || {};
check(!csWC.payment_method_types && [].concat(csWC.excluded_payment_method_types || []).join() === "klarna", "Bestand: Neustart-Kasse Zahlarten wie bisher (alles außer Klarna), unverändert", { pmt: csWC.payment_method_types, ex: csWC.excluded_payment_method_types });
check(wC.status === 200 && csWC.metadata?.neustart === "1" && Number(liC.unit_amount) === 4193 && liC.recurring?.interval === "month" && Number(csWC.amount_total) === 4990 && !csWC.metadata?.intervall,
  "Bestand: Neustart-Kasse nach Sperre = 4193 netto pro Monat (49,90 € sofort), nicht Woche", { unit: liC.unit_amount, interval: liC.recurring?.interval, total: csWC.amount_total });
await stripeBezahlen(wC.data.url, "card"); await wait(300);
c = await studio(C.id);
const subC = await subVon(c);
check(!c.aboSperre && !("intervall" in c) && c.monatNetto === 4193 && subC.plan?.interval === "month" && subC.sim_brutto === 4990, "Bestand nach Neustart: frei, weiter Monat 4193/4990", { intervall: c.intervall, monatNetto: c.monatNetto, interval: subC.plan?.interval });
const kBu = ((await admin("uebersicht")).studios || []).find((x) => x.id === B.id) || {};
check(kBu.paket?.name === "Monatlich" && /49,90/.test(kBu.paket?.preis || ""), "Admin-Übersicht Bestand: „Monatlich“, 49,90 €", kBu.paket);

// ---------------------------------------------------------------------------------------------
// Wochen-Studio ohne Karte: Testende → Sperre → „Mit Karte weitermachen“ → wieder Woche, nur Karte
const E = await anmelden("woche-neustart@woche.test", "Woche Neustart");
let e = await studio(E.id);
await mock(`testende/${e.stripe.subscriptionId}`); await wait(500);
const wE = await post("/api/portal/karte", {}, E.cookie);
const csWE = (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === E.id).at(-1) || {};
const liE = csWE.line_items?.[0]?.price_data || {};
check(wE.status === 200 && csWE.metadata?.neustart === "1" && Number(liE.unit_amount) === 966 && liE.recurring?.interval === "week" && Number(csWE.amount_total) === 1150 && [].concat(csWE.payment_method_types || []).join() === "card",
  "Wochen-Studio: Neustart nach Sperre = 966 pro Woche, 11,50 € sofort, nur Karte", { unit: liE.unit_amount, interval: liE.recurring?.interval, total: csWE.amount_total, pmt: csWE.payment_method_types });
await stripeBezahlen(wE.data.url, "card"); await wait(300);
e = await studio(E.id);
check(!e.aboSperre && e.intervall === "woche" && (await subVon(e)).sim_brutto === 1150 && Boolean(mailsAn("woche-neustart@woche.test", /Dein Paket Wöchentlich läuft/)[0]), "Wochen-Studio nach Neustart: frei, weiter Woche 1150, Mail „Paket Wöchentlich läuft“", { intervall: e.intervall });

// ---------------------------------------------------------------------------------------------
teil("8 Rückweg ABO_INTERVALL=monat");
const kind = execFileSync(process.execPath, ["--input-type=module", "-e", "const c = await import('./netlify/functions/_lib/config.mjs'); console.log(JSON.stringify({ i: c.CFG.aboIntervall, f: c.neueAboFelder(), p: c.publicConfig ? c.publicConfig().aboIntervall : null }))"],
  { cwd: root, env: { ...process.env, ABO_INTERVALL: "monat" } }).toString().trim().split("\n").at(-1);
const kj = JSON.parse(kind);
check(kj.i === "monat" && kj.f.monatNetto === 4193 && !kj.f.intervall, "ABO_INTERVALL=monat: Konfiguration Monat, neue Datensätze nur monatNetto", kj);
CFG.aboIntervall = "monat";
const cfgM = (await json("/api/config")).data;
const D = await anmelden("rueckweg@woche.test", "Rueckweg Studio");
CFG.aboIntervall = "woche";
const liD = D.cs?.line_items?.[0]?.price_data || {};
const d = await studio(D.id);
check(cfgM.aboIntervall === "monat" && Number(liD.unit_amount) === 4193 && liD.recurring?.interval === "month" && !("intervall" in d) && d.monatNetto === 4193 && Boolean(mailsAn("rueckweg@woche.test", /Deine Testwoche läuft bis/)[0]) && /49,90 € im Monat/.test(tx(mailsAn("rueckweg@woche.test", /Deine Testwoche läuft bis/)[0])),
  "Rückweg: Kasse 4193 pro Monat, Datensatz wie früher, Mail 49,90 € im Monat", { cfg: cfgM.aboIntervall, unit: liD.unit_amount, interval: liD.recurring?.interval });
check(cfgM.vertragVersion === "2026-12h" && cfgM.vertragUrl === "/vertrag-2026-12h.html" && d.vertrag?.version === "2026-12h" && fs.existsSync(path.join(root, "public/vertrag-2026-12h.html")),
  "Rückweg: Vertragsfassung 2026-12h gespeichert, Zustimmung/Links zeigen auf /vertrag-2026-12h.html", { cfg: cfgM.vertragVersion, url: cfgM.vertragUrl, gespeichert: d.vertrag?.version });
check(cfg.vertragUrl === "/vertrag.html" && CFG.vertragVersion === "2026-12i", "Woche (Standard): Fassung 2026-12i, Link /vertrag.html", { url: cfg.vertragUrl });
const startJs = fs.readFileSync(path.join(root, "public/js/start.js"), "utf8");
check(/C\.aboIntervall === "woche"/.test(startJs) && /Rückweg ABO_INTERVALL=monat/.test(startJs), "Seite /start fällt beim Rückweg auf den Monatspreis aus /api/config zurück (start.js)");

// ---------------------------------------------------------------------------------------------
teil("9 Kündigung, wenn Stripe nicht antwortet: Ende der laufenden Woche, nicht Monatsende");
const T0 = new Date("2027-01-13T10:00:00Z");
const kdW = (felder) => Date.parse(domain.kuendigungsDatum(T0, { paket: "monatlich", intervall: "woche", wocheNetto: 966, ...felder }));
check(kdW({ testBis: "2027-01-01T10:00:00Z" }) === Date.parse("2027-01-15T10:00:00Z"), "Woche, Abo seit 01.01. (Testende): Ersatz-Ende 15.01. (Ende der laufenden Abo-Woche)", new Date(kdW({ testBis: "2027-01-01T10:00:00Z" })).toISOString());
check(kdW({ testBis: "2027-01-16T10:00:00Z" }) === Date.parse("2027-01-16T10:00:00Z"), "Woche, Testwoche läuft noch: Ersatz-Ende = Testende");
check(kdW({ testBis: "2027-01-01T10:00:00Z", neustartAm: "2027-01-10T10:00:00Z" }) === Date.parse("2027-01-17T10:00:00Z"), "Woche nach Neustart am 10.01.: Ersatz-Ende 17.01. (Neustart hat Vorrang vor Testende)");
check(kdW({}) === T0.getTime() + 7 * 864e5, "Woche, Beginn unbekannt: spätestens heute + 7 Tage");
check(domain.kuendigungsDatum(T0, { paket: "monatlich", monatNetto: 4193 }).startsWith("2027-01-31"), "Monat (Bestand): Monatsende wie bisher", domain.kuendigungsDatum(T0, { paket: "monatlich", monatNetto: 4193 }));
const F = await anmelden("woche-kfehler@woche.test", "Woche Kuendigung Fehler");
let f9 = await studio(F.id);
await mock(`testende/${f9.stripe.subscriptionId}`); await wait(300);
const kF0 = await post("/api/portal/karte", {}, F.cookie); if (kF0.data?.url) { await stripeBezahlen(kF0.data.url, "card"); await wait(300); }
f9 = await studio(F.id);
const subF = await subVon(f9);
await mock("kuendigen-fehler?an=1");
const kF = await post("/api/portal/kuendigung", { grund: "Stripe weg" }, F.cookie); await wait(300);
await mock("kuendigen-fehler?an=0");
f9 = await studio(F.id);
const zumF = Date.parse(f9.kuendigung?.zum || "");
const adminF = mailsAn("admin@woche.test", /Abo konnte bei Stripe nicht gekündigt werden/).filter((m) => tx(m).includes("Woche Kuendigung Fehler"));
check(kF.status === 200 && (await subVon(f9)).cancel_at_period_end !== true && Math.abs(zumF - (subF.current_period_end || 0) * 1000) < 60e3 && zumF - Date.now() <= 7 * 864e5 + 60e3 && adminF.length >= 1,
  "Stripe lehnt Kündigen ab (Simulator): Kündigung zum Periodenende der Woche (≤ 7 Tage), Admin-Warnung", { zum: f9.kuendigung?.zum, periodeEnde: subF.current_period_end ? new Date(subF.current_period_end * 1000).toISOString() : null, adminMails: adminF.length });

// ---------------------------------------------------------------------------------------------
teil("10 Bestand ohne gespeicherten Monatspreis: Anzeige wie bisher 49 € netto (58,31 €)");
const { preisAusgabe } = await import("../netlify/functions/_lib/studio-ansicht.mjs");
const pa = preisAusgabe({ paket: "monatlich" });
check(pa.preisKurz === "58,31 € im Monat" && /58,31 € im Monat inkl\. MwSt\. \(49,00 € netto\)/.test(pa.preisText) && pa.intervall === "monat", "preisAusgabe ohne monatNetto: 58,31 € im Monat (49,00 € netto), wie Admin und Mails", pa);
check(preisAusgabe({ paket: "monatlich", monatNetto: 4193 }).preisKurz === "49,90 € im Monat" && preisAusgabe({ paket: "monatlich", intervall: "woche", wocheNetto: 966 }).preisKurz === "11,50 € pro Woche", "preisAusgabe mit Preis: 49,90 € im Monat bzw. 11,50 € pro Woche");

// ---------------------------------------------------------------------------------------------
console.log(`\n${ok} bestanden, ${fail} fehlgeschlagen`);
if (process.env.WOCHENPREIS_PROTOKOLL) fs.writeFileSync(process.env.WOCHENPREIS_PROTOKOLL, JSON.stringify(protokoll, null, 2));
process.exit(fail ? 1 : 0);

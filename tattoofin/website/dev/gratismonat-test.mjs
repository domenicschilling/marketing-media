// Test „Einladung mit Gratismonat“ (Domenic 03.12.2026, zuerst Tattoo Fashion Itzehoe). Ganzer Ablauf gegen den lokalen Stripe-Nachbau,
// eigener Datenordner, nichts bei Stripe, keine echten Mails:
//   Einladung (Admin) → Anmeldung mit Code (Sondervereinbarung) → kassieren im Gratismonat → Erinnerung 7 Tage vorher (einmal, mit Kopie)
//   → Ende: Verkauf aus, Einlösen/Login bleiben, Ablauf-Mail (einmal) → Weiter (Checkout ohne Testwoche) → normales Paket Monatlich.
//   Daneben: alte 0-€-Einladung bleibt 410, Testwoche und Abo-Sperre der anderen Studios unverändert.
//   E2E_PORT=8994 STRIPE_MOCK_PORT=12994 node dev/gratismonat-test.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startDev } from "./server.mjs";

const PORT = Number(process.env.E2E_PORT || 8994), BASE = `http://localhost:${PORT}`, MOCK_PORT = Number(process.env.STRIPE_MOCK_PORT || 12994), STRIPE = `http://localhost:${MOCK_PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-gratismonat-"));
delete process.env.TF_JETZT;
await startDev({ port: PORT, mock: true, dataDir, quiet: true, mockPort: MOCK_PORT });
const { getStudio, saveStudio, saveZahlung, store } = await import("../netlify/functions/_lib/store.mjs");
const config = await import("../netlify/functions/_lib/config.mjs");
const domain = await import("../netlify/functions/_lib/domain.mjs");
const { gutscheinAusstellen } = await import("../netlify/functions/_lib/gutschein.mjs");
const { zweckToken } = await import("../netlify/functions/_lib/auth.mjs");

let ok = 0, fail = 0;
const check = (c, name, info) => { if (c) { ok++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info !== undefined ? "→ " + JSON.stringify(info).slice(0, 500) : ""); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const req = (url, opts = {}, cookie) => fetch(BASE + url, { redirect: "manual", ...opts, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...(opts.headers || {}) } })
  .then(async (r) => { let d = {}; try { d = await r.json(); } catch { /* leer */ } return { status: r.status, data: d, location: r.headers.get("location") || "", cookie: (r.headers.get("set-cookie") || "").split(";")[0] }; });
const post = (url, body, cookie) => req(url, { method: "POST", body: JSON.stringify(body || {}) }, cookie);
const admin = (p, body, method = body ? "POST" : "GET") => req(`/api/admin/${p}`, { method, ...(body ? { body: JSON.stringify(body) } : {}), headers: { Authorization: "Bearer admin" } });
const mails = () => fs.readdirSync(dataDir).filter((f) => f.startsWith("mail%2F")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dataDir, f))));
const mailsAn = (to, re) => mails().filter((m) => [].concat(m.to).includes(to) && (!re || re.test(m.subject)));
const mockState = () => fetch(`${STRIPE}/mock/state`).then((r) => r.json());
const ADMIN = config.CFG.adminEmail, EMAIL = "tattoofashionitzehoe@gmail.com", FIRMA = "Tattoo Fashion Itzehoe";
const basis = { firma: FIRMA, inhaber: "Test Inhaber", email: EMAIL, telefon: "0151 2345678", studioTelefon: "", unterzeichner: "Test Inhaber",
  akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true, art: "knopf" } };

console.log("Einladen (Admin)");
const alt = await admin("einladen", { email: "alt@example.com", firma: "Alt", senden: false });
check(alt.status === 410 && /Neue Einladungen/.test(alt.data.error || ""), "Alte 0-€-Einladung (ohne art) bleibt abgeschaltet: 410", alt);
check((await admin("einladen", { art: "gratismonat", email: "kaputt", firma: FIRMA })).status === 400, "Ohne gültige E-Mail: Fehler");
const ansehen = await admin("einladen", { art: "gratismonat", email: "nur-ansehen@example.com", firma: "Nur Ansehen", senden: false });
check(ansehen.status === 200 && ansehen.data.gesendet === false && /\/start\.html\?einladung=/.test(ansehen.data.link) && /1 Monat kostenlos/.test(ansehen.data.mail?.betreff || "") && !mailsAn("nur-ansehen@example.com").length,
  "senden:false → Link und Mailtext, keine Mail", ansehen.data);
const ein = await admin("einladen", { art: "gratismonat", email: EMAIL.toUpperCase(), firma: FIRMA });
const einMail = mailsAn(EMAIL, /Einladung zu Tattoofin/);
check(ein.status === 200 && ein.data.gesendet === true && einMail.length === 1, "Einladung gesendet (E-Mail klein geschrieben)", ein.data);
check([].concat(einMail[0]?.bcc || []).includes(ADMIN), "Einladung: Kopie (Bcc) an den Admin", einMail[0]?.bcc);
const eh = einMail[0]?.html || "";
check(eh.includes(config.sondervereinbarungText(null).replace(/^Sondervereinbarung zu deiner Einladung \(gilt vor § 5 des Vertrags\): /, "")) && /11,50 € pro Woche/.test(eh) && /rund 50 € im Monat, wöchentlich abgebucht/.test(eh) && !/49,90/.test(eh) && /ohne dass du kündigen musst/.test(eh) && /auch im Gratismonat selbst/.test(eh),
  "Einladungs-Mail: Sondervereinbarung vollständig (Preis danach, endet ohne Kündigung, Stripe-Gebühren immer selbst)");
check(["Ratenzahlung mit Klarna*", "Anzahlungen", "Zahlungslinks per WhatsApp", "QR-Code", "Gutschein-Shop", "iPhone-App"].every((x) => eh.includes(x)) && eh.includes("Achtung! Kreditaufnahme kostet Geld.") && eh.includes("Vertragspartner der Raten ist Klarna"),
  "Einladungs-Mail: alle Funktionen (Klarna*, Anzahlung, Links, QR, Gutscheine, App) + Klarna-Fußnote mit Warnsatz");
const code = ein.data.code;
const liste = await admin("einladungen");
check(liste.status === 200 && liste.data.some((x) => x.email === EMAIL && x.gesendet && !x.benutzt), "Admin-Liste der Einladungen");

console.log("Anmeldung mit Code");
const info = await req(`/api/signup?einladung=${code}`);
const { bisTag } = config.gratisZeitraum();
check(info.status === 200 && info.data.gueltig && info.data.bisTag === bisTag && info.data.sondervereinbarung.includes(bisTag.split("-").reverse().join(".")) && !info.data.email && !info.data.firma,
  "GET ?einladung: gültig, Datum (Annahme + 1 Monat), Sondervereinbarung, keine Studio-Daten", info.data);
check((await req("/api/signup?einladung=gibtsnicht")).status === 404, "Unbekannter Code → 404");
const falsch = await post("/api/signup", { ...basis, einladung: code, email: "andere@example.com" });
check(falsch.status === 400 && /gilt für tattoofashionitzehoe@gmail\.com/.test(falsch.data.error || ""), "Andere E-Mail-Adresse → klare Meldung", falsch.data);
const an = await post("/api/signup", { ...basis, einladung: code, paket: "monatlich" });
check(an.status === 200 && /\/danke\.html\?id=st_/.test(an.data.url || "") && an.cookie, "Anmeldung ok, direkt eingeloggt, ohne Stripe-Checkout", an.data);
const cookie = an.cookie;
let s = await getStudio(new URL(BASE + an.data.url).searchParams.get("id"));
check(s.zahlart === "gratismonat" && s.modell === "kauf" && !s.paket && s.status === "einrichtung" && !s.stripe.subscriptionId && s.preisNetto === 0 && !s.testTage,
  "Studio: Gratismonat, kein Abo, keine Testwoche, Status Einrichtung", { zahlart: s.zahlart, paket: s.paket, status: s.status });
check(s.gratismonat?.bisTag === bisTag && Date.parse(s.gratismonat.ende) === config.berlinMitternacht(new Date(Date.parse(bisTag + "T12:00:00Z") + 864e5).toISOString().slice(0, 10)),
  "Gratis bis einschließlich " + bisTag + ", Ende 00:00 Uhr am Tag danach", s.gratismonat);
check(s.vertrag.sondervereinbarung?.text === config.sondervereinbarungText(bisTag) && s.vertrag.sondervereinbarung.version === config.SONDERVEREINBARUNG_VERSION && s.vertrag.version === config.CFG.vertragVersion,
  "Vertrag: Sondervereinbarung mit Datum gespeichert", s.vertrag.sondervereinbarung);
check(s.vertrag.bestaetigung?.version === "v2-einladung" && s.vertrag.bestaetigung.text === config.ZUSTIMMUNG_KNOPF_EINLADUNG.text, "Zustimmung: Satz mit Sondervereinbarung gespeichert");
const startJs = fs.readFileSync(new URL("../public/js/start.js", import.meta.url), "utf8");
check(startJs.includes(JSON.stringify(config.ZUSTIMMUNG_KNOPF_EINLADUNG.text)), "start.js zeigt genau den gespeicherten Zustimmungssatz");
const willkommen = mailsAn(EMAIL, /Willkommen/);
check(willkommen.length === 1 && /Gratismonat: kostenlos bis einschließlich/.test(willkommen[0].html) && !willkommen[0].bcc, "Anmelde-Mail: Standard-Mail, Paket-Zeile nennt den Gratismonat (keine Extra-Kopie)");
check(mailsAn(ADMIN, /Gratismonat/).length === 1, "Admin-Mail „Neuer Abschluss (Einladung mit Gratismonat)“");
check((await post("/api/signup", { ...basis, einladung: code, email: "x2@example.com" })).status === 400, "Code nur einmal nutzbar");
check(!config.aboPflichtig(s) && !config.aboGesperrt(s) && config.paketVon(s).id === "gratismonat" && /Gratismonat/.test(config.aboNichtBetroffenGrund(s)), "Abo-Sperre trifft das Studio nicht, Paket „Gratismonat“");
const ueb = (await admin("uebersicht")).data;
const karte = (ueb.studios || []).find((x) => x.id === s.id) || (ueb.karten || []).find((x) => x.id === s.id);
check(karte && karte.zahlend === false && karte.probe === true && karte.paket?.art === "einladung" && /gratis bis/.test(karte.paket?.preis || ""), "Admin-Übersicht: nicht zahlend, Probezeit, „gratis bis …“", karte);

console.log("Im Gratismonat kassieren");
const acct = await fetch(`${STRIPE}/v1/accounts`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ type: "standard", country: "DE" }) }).then((r) => r.json());
s = await getStudio(s.id);
s.stripe = { ...s.stripe, accountId: acct.id, chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, kontoTyp: "standard" };
Object.assign(s, { strasse: "Breite Straße 1", plz: "25524", ort: "Itzehoe", status: "live" });
await saveStudio(s);
const portal1 = await req("/api/portal", {}, cookie);
check(portal1.status === 200 && portal1.data.studio.kannKassieren === true && portal1.data.studio.gratismonat?.bisTag === bisTag && !portal1.data.studio.gratismonat.abgelaufen && !portal1.data.studio.gratismonat.bald,
  "Dashboard: kann kassieren, „gratis bis …“", portal1.data.studio?.gratismonat);
const link1 = await post("/api/portal/zahlung", { betrag: "300", kunde: "Kim Kunde", email: "kim@kunde.test", beschreibung: "Anzahlung" }, cookie);
check(link1.status < 300 && link1.data.zahlung?.id, "Zahlungslink im Gratismonat", link1.data);
const gz = { id: "zl_gutschein_test", studioId: s.id, art: "gutschein", status: "bezahlt", betragCent: 10000, bezahltAm: new Date().toISOString(), createdAt: new Date().toISOString(), kunde: "Gina Gutschein", gutschein: { wertCent: 10000 } };
await saveZahlung(gz);
await gutscheinAusstellen(s, gz);
check(Boolean(gz.gutschein.code), "Gutschein im Gratismonat verkauft (Code " + gz.gutschein.code + ")");

console.log("7 Tage vor dem Ende: Erinnerung");
const ende = Date.parse(s.gratismonat.ende);
process.env.TF_JETZT = new Date(ende - 8 * 864e5).toISOString();
await admin("jobs", {});
check(!mailsAn(EMAIL, /endet am/).length, "8 Tage vorher: noch keine Erinnerung");
process.env.TF_JETZT = new Date(ende - 6.5 * 864e5).toISOString();
await admin("jobs", {});
const erin = mailsAn(EMAIL, /endet am/);
check(erin.length === 1 && [].concat(erin[0].bcc || []).includes(ADMIN), "Erinnerung an das Studio, Kopie an den Admin", erin.map((m) => m.subject));
const weiterLink = (/href="([^"]*\/api\/weiter\?[^"]+)"/.exec(erin[0]?.html || "") || [])[1]?.replace(/&amp;/g, "&");
check(Boolean(weiterLink) && /Weiter für 11,50 € pro Woche/.test(erin[0]?.html || "") && erin[0].html.includes(bisTag.split("-").reverse().join(".")), "Erinnerung: Datum und Knopf „Weiter für 11,50 € pro Woche“", weiterLink);
await admin("jobs", {});
check(mailsAn(EMAIL, /endet am/).length === 1, "Erinnerung nur einmal");
const portal2 = await req("/api/portal", {}, cookie);
check(portal2.data.studio.gratismonat?.bald === true && portal2.data.studio.kannKassieren === true, "Dashboard zeigt „bald“ (Weiter-Knopf), Kassieren geht noch");

console.log("Ende: Verkauf aus, Einlösen/Login bleiben");
process.env.TF_JETZT = new Date(ende + 3600e3).toISOString();
s = await getStudio(s.id);
check(config.gratisAbgelaufen(s) && !domain.darfKassieren(s) && !config.aboGesperrt(s), "Abgelaufen: darf nicht kassieren, aber keine Abo-Sperre");
const portal3 = await req("/api/portal", {}, cookie);
check(portal3.status === 200 && portal3.data.studio.kannKassieren === false && portal3.data.studio.gratismonat.abgelaufen === true, "Login/Dashboard geht weiter, zeigt „Gratismonat vorbei“");
const link2 = await post("/api/portal/zahlung", { betrag: "300", kunde: "Nach Ende", email: "nach@kunde.test", beschreibung: "x" }, cookie);
check(link2.status >= 400, "Neuer Zahlungslink: abgelehnt", link2);
const pay = await req(`/api/pay?s=${s.slug}`);
check(pay.data.studio?.aktiv === false, "Zahlseite/QR: nicht aktiv");
const payLink = await post("/api/pay", { z: link1.data.zahlung.id, inhaltOk: true });
check(payLink.status === 409 && payLink.data.code === "studio_pausiert", "Offener Zahlungslink: Kunde bekommt neutrale Meldung", payLink);
const shop = await req(`/api/gutschein-seite?s=${s.slug}`);
check(!shop.data?.aktiv, "Gutschein-Verkauf: aus", shop.status);
const einl = await post(`/api/portal/gutschein/${gz.id}/einloesen`, { notiz: "nach Ablauf" }, cookie);
check(einl.status === 200 && einl.data.gutschein?.status === "eingeloest", "Verkaufter Gutschein lässt sich nach dem Ende einlösen", einl);
await admin("jobs", {});
check(!mailsAn(EMAIL, /vorbei/).length && (await getStudio(s.id)).gratismonat.abgelaufenAm, "Am Ende keine Mail (nur Einladung + Erinnerung), Ablauf vermerkt");
await admin("jobs", {});
check((await getStudio(s.id)).status === "live", "Status bleibt (keine Kündigung nötig)");
const abos = await admin("abos-abgleichen", { ausfuehren: false });
check(abos.status === 200 && !(abos.data.zeilen || []).some((z) => z.studioId === s.id && z.urteil === "sperren"), "Abo-Abgleich: Gratismonat-Studio wird nie gesperrt");

console.log("Weitermachen (Paket Monatlich, ohne Testwoche)");
check((await req(`/api/weiter?id=${s.id}`)).location === "/login.html", "/api/weiter ohne Token und Sitzung → Login");
check((await req(`/api/weiter?id=${s.id}&t=${zweckToken(s.id, "connect", 24)}`)).location === "/login.html", "Token mit falschem Zweck → Login");
const w = await req(new URL(weiterLink).pathname + new URL(weiterLink).search);
const sessions = Object.values((await mockState()).sessions);
const cs = sessions.at(-1);
check(w.status === 302 && w.location.startsWith(`${STRIPE}/pay/`), "Link aus der Mail → Stripe-Checkout", w.location);
check(cs?.mode === "subscription" && !cs.subscription_data?.trial_period_days && cs.metadata?.gratismonat === "1" && cs.customer === s.stripe.customerId &&
  Number(cs.line_items?.[0]?.price_data?.unit_amount) === config.CFG.wocheNetto && cs.line_items?.[0]?.price_data?.recurring?.interval === "week" && [].concat(cs.payment_method_types || []).join() === "card",
  "Checkout: Abo 9,66 € netto pro Woche (+ USt. = 11,50 €), keine Testwoche, nur Karte (kein Klarna, kein SEPA), gleicher Kunde", { mode: cs?.mode, trial: cs?.subscription_data, meta: cs?.metadata });
await fetch(w.location, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm: "card" }) });
await wait(400);
s = await getStudio(s.id);
check(s.zahlart === "abo" && s.paket === "monatlich" && s.intervall === "woche" && s.wocheNetto === config.CFG.wocheNetto && !s.monatNetto && s.stripe.subscriptionId && s.stripe.accountId === acct.id && s.gratismonat.weiterAm,
  "Nach Zahlung: Paket Wöchentlich (Wochenpreis für neue Bestellungen) mit Abo, Stripe-Konto des Studios unverändert", { zahlart: s.zahlart, paket: s.paket, sub: s.stripe.subscriptionId, acct: s.stripe.accountId });
check(s.vertrag.art === "checkout-weiter" && s.vertrag.intervall === "woche" && s.vertrag.wocheNetto === config.CFG.wocheNetto && s.vertragAlt?.at(-1)?.sondervereinbarung, "Vertrag: neue Bestellung gespeichert, alte Einladung mit Sondervereinbarung im Verlauf");
check(domain.darfKassieren(s) && config.aboPflichtig(s) && !config.istGratismonat(s), "Kassieren geht wieder; ab jetzt gilt die normale Abo-Sperre");
check(mailsAn(EMAIL, /Paket Wöchentlich läuft/).length === 1 && mailsAn(ADMIN, /Paket Wöchentlich bestellt/).length === 1, "Mails: „Dein Paket Wöchentlich läuft“ + Admin-Meldung");
const portal4 = await req("/api/portal", {}, cookie);
check(portal4.data.studio.gratismonat === null && portal4.data.studio.kannKassieren === true, "Dashboard: keine Gratismonat-Karte mehr");
check((await post("/api/portal/weiter", {}, cookie)).status === 409, "Zweites „Weiter“ → 409 (kein zweites Abo)");
await admin("jobs", {});
check(mailsAn(EMAIL, /Gratismonat/).length === 1, "Nur eine Gratismonat-Mail an das Studio (die Erinnerung)");

console.log("Unverändert: Testwoche für normale Anmeldungen");
delete process.env.TF_JETZT;
const normal = await post("/api/signup", { ...basis, email: "normal@example.com", firma: "Normal Studio", paket: "monatlich" });
const csN = Object.values((await mockState()).sessions).at(-1);
check(normal.status === 200 && Number(csN.subscription_data?.trial_period_days) === config.CFG.testTage && !csN.metadata?.gratismonat, "Paket Monatlich ohne Einladung: weiter mit Testwoche (7 Tage)", csN?.subscription_data);
const fremd = await post("/api/signup", { ...basis, email: "fremd@example.com", einladung: ansehen.data.code });
check(fremd.status === 400, "Einladung gilt nur für ihre E-Mail-Adresse (auch nicht gesendete)");

console.log("Bestellung IM Gratismonat: erste Abbuchung erst nach dem Gratismonat");
const ein3 = await admin("einladen", { art: "gratismonat", email: "frueh@example.com", firma: "Früh Besteller", senden: false });
const an3 = await post("/api/signup", { ...basis, email: "frueh@example.com", firma: "Früh Besteller", einladung: ein3.data.code });
const s3id = new URL(BASE + an3.data.url).searchParams.get("id");
const w3 = await post("/api/portal/weiter", {}, an3.cookie);
const cs3 = Object.values((await mockState()).sessions).at(-1);
let s3 = await getStudio(s3id);
check(w3.status === 200 && Number(cs3.subscription_data?.trial_end) === Math.floor(Date.parse(s3.gratismonat.ende) / 1000) && !cs3.subscription_data?.trial_period_days && cs3.payment_method_collection === "always",
  "Checkout im Gratismonat: Abo startet erst am Gratisende (trial_end = Ende), keine Testwoche, Karte wird hinterlegt", cs3?.subscription_data);
check(/heute 0 €, die erste Wochenzahlung am /.test(cs3.custom_text?.submit?.message || ""), "Checkout-Text: heute 0 €, erste Zahlung nach dem Gratismonat", cs3.custom_text?.submit?.message);
await fetch(w3.data.url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm: "card" }) });
await wait(400);
s3 = await getStudio(s3id);
check(s3.zahlart === "abo" && s3.stripe.subscriptionId && s3.testBis === s3.gratismonat.ende && !s3.bezahltAm && s3.testErinnert, "Bestellt: Abo läuft ab Gratisende, noch nichts bezahlt, keine Testwochen-Erinnerung", { testBis: s3.testBis, ende: s3.gratismonat.ende });
check(!mailsAn("frueh@example.com", /Paket (Monatlich|Wöchentlich) läuft/).length && domain.darfKassieren({ ...s3, stripe: { ...s3.stripe, accountId: "a", chargesEnabled: true }, strasse: "x", ort: "y", status: "live" }), "Noch keine „läuft“-Mail; Kassieren geht weiter");
const jobs3 = await admin("jobs", {});
check(!mailsAn("frueh@example.com", /Testwoche/).length, "Keine Testwochen-Mails", jobs3.data);
await fetch(`${STRIPE}/mock/abo-rechnung/${s3.stripe.subscriptionId}?ergebnis=bezahlt&betrag=1150`, { method: "POST" });
await wait(400);
s3 = await getStudio(s3id);
check(s3.bezahltAm && mailsAn("frueh@example.com", /Paket Wöchentlich läuft/).length === 1, "Erste Zahlung nach dem Gratismonat → „Paket Wöchentlich läuft“", { bezahltAm: s3.bezahltAm });

console.log("Alte Einladung (Sondervereinbarung v2, „49,90 € im Monat“) bleibt beim Monat");
const ein4 = await admin("einladen", { art: "gratismonat", email: "v2@example.com", firma: "Alt Eingeladen", senden: false });
const an4 = await post("/api/signup", { ...basis, email: "v2@example.com", firma: "Alt Eingeladen", einladung: ein4.data.code });
const s4id = new URL(BASE + an4.data.url).searchParams.get("id");
let s4 = await getStudio(s4id);
check(s4.gratismonat.sondervereinbarung === "gratismonat-v3", "Neue Einladung (Wochenpreis aktiv) wird mit Sondervereinbarung v3 angenommen", s4.gratismonat.sondervereinbarung);
// Wie ein Studio, das die Einladung vor dem Wochenpreis angenommen hat (Text v2: 49,90 € im Monat, monatlich kündbar)
s4.gratismonat.sondervereinbarung = "gratismonat-v2"; s4.vertrag.sondervereinbarung = { ...(s4.vertrag.sondervereinbarung || {}), version: "gratismonat-v2" };
await saveStudio(s4);
const { mails: M4 } = await import("../netlify/functions/_lib/emails.mjs");
const m4 = M4.gratismonatEndetBald(s4, { weiterUrl: "https://x.test/w" });
const m4t = m4.html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
check(/49,90 € im Monat/.test(m4t) && /monatlich kündbar/.test(m4t) && /Weiter für 49,90 € im Monat/.test(m4.html) && !/11,50|pro Woche/.test(m4t), "v2: Erinnerungs-Mail nennt 49,90 € im Monat, monatlich kündbar (wie in der Einladung zugesagt)");
const p4 = await req("/api/portal", {}, an4.cookie);
check(p4.data.studio.gratismonat?.preisKurz === "49,90 € im Monat" && p4.data.studio.gratismonat?.intervall === "monat", "v2: Gratis-Karte im Studio-Bereich zeigt 49,90 € im Monat", p4.data.studio.gratismonat);
const w4 = await post("/api/portal/weiter", {}, an4.cookie);
const cs4 = Object.values((await mockState()).sessions).at(-1);
const li4 = cs4.line_items?.[0]?.price_data || {};
check(w4.status === 200 && Number(li4.unit_amount) === 4193 && li4.recurring?.interval === "month" && cs4.metadata?.intervall === "monat" && !cs4.payment_method_types && [].concat(cs4.excluded_payment_method_types || []).join() === "klarna",
  "v2: Weiter-Kasse 4193 netto pro Monat, Zahlarten wie bisher (alles außer Klarna)", { unit: li4.unit_amount, interval: li4.recurring?.interval, pmt: cs4.payment_method_types });
await fetch(w4.data.url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm: "card" }) });
await wait(400);
s4 = await getStudio(s4id);
check(s4.vertrag.version === "2026-12h" && /\/vertrag-2026-12h\.html/.test(cs4.custom_text?.submit?.message || ""), "v2: Vertragsfassung 2026-12h (Monat) gespeichert, Kassen-Text verweist auf /vertrag-2026-12h.html", { version: s4.vertrag.version });
check(s4.zahlart === "abo" && !("intervall" in s4) && s4.monatNetto === 4193 && s4.vertrag.art === "checkout-weiter" && !s4.vertrag.intervall, "v2 bestellt: Datensatz Monat (monatNetto 4193, kein intervall)", { intervall: s4.intervall, monatNetto: s4.monatNetto });
const mText4 = (await import("../netlify/functions/_lib/config.mjs")).gratisStudio({ gratismonat: { sondervereinbarung: "gratismonat-v3" } });
check(mText4.intervall === "woche" && config.gratisStudio({ gratismonat: { sondervereinbarung: "gratismonat-v2" } }).monatNetto === 4193 && config.gratisStudio({}).monatNetto === 4193, "gratisStudio: v3 → Woche, v2/ohne Angabe → Monat 4193");

console.log("Einladung v3 im Rückweg (ABO_INTERVALL=monat): bleibt Woche mit Fassung 2026-12i");
const ein5 = await admin("einladen", { art: "gratismonat", email: "v3-rueck@example.com", firma: "V3 Rueckweg", senden: false });
const an5 = await post("/api/signup", { ...basis, email: "v3-rueck@example.com", firma: "V3 Rueckweg", einladung: ein5.data.code });
const s5id = new URL(BASE + an5.data.url).searchParams.get("id");
config.CFG.aboIntervall = "monat";
const w5 = await post("/api/portal/weiter", {}, an5.cookie);
const cs5 = Object.values((await mockState()).sessions).at(-1);
await fetch(w5.data.url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm: "card" }) });
await wait(400);
config.CFG.aboIntervall = "woche";
const s5 = await getStudio(s5id);
check(s5.intervall === "woche" && s5.vertrag.version === "2026-12i" && /tattoofin\.de\/vertrag\.html|\/vertrag\.html\./.test(cs5.custom_text?.submit?.message || "") && !/vertrag-2026-12h/.test(cs5.custom_text?.submit?.message || ""),
  "v3 im Rückweg: Woche, Fassung 2026-12i, Kassen-Text /vertrag.html", { intervall: s5.intervall, version: s5.vertrag.version });
const { mails: M5 } = await import("../netlify/functions/_lib/emails.mjs");
const link = (v) => (/href="[^"]*(\/vertrag[^"?]*\.html)/.exec(M5.anmeldung({ firma: "X", paket: "monatlich", vertrag: { version: v, akzeptiertAm: "2027-01-01T10:00:00Z", name: "X" } }, { loginUrl: "x", connectUrl: "y" }).html) || [])[1];
check(link("2026-12h") === "/vertrag-2026-12h.html" && link("2026-12i") === "/vertrag.html" && link("2026-12g") === "/vertrag.html" && link(undefined) === "/vertrag.html",
  "Mail-Vertragslink je Fassung des Studios: 2026-12h → Archiv, 2026-12i und ältere/ohne → /vertrag.html", [link("2026-12h"), link("2026-12i"), link("2026-12g"), link(undefined)]);

console.log("Kündigung im Gratismonat");
const ein2 = await admin("einladen", { art: "gratismonat", email: "kuendiger@example.com", firma: "Kündiger", senden: false });
const an2 = await post("/api/signup", { ...basis, email: "kuendiger@example.com", firma: "Kündiger", einladung: ein2.data.code });
const s2id = new URL(BASE + an2.data.url).searchParams.get("id");
const k = await post("/api/portal/kuendigung", { grund: "Test" }, an2.cookie);
const s2 = await getStudio(s2id);
check(k.status === 200 && s2.status === "gekuendigt" && Date.parse(s2.kuendigung.zum) <= Date.parse(s2.gratismonat.ende), "Kündigung im Gratismonat endet spätestens mit dem Gratismonat", { status: k.status, zum: s2.kuendigung?.zum, ende: s2.gratismonat?.ende });

fs.rmSync(dataDir, { recursive: true, force: true });
console.log(`\n${ok} ok, ${fail} Fehler`);
process.exit(fail ? 1 : 0);

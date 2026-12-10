// Lokaler Server für die Tattoofin-App im iOS-Simulator: Website + Funktionen + Stripe-Nachbau + APNs-Nachbau + Beispiel-Studios.
//   cd tattoofin/website && NODE_PATH=… node dev/app-lokal.mjs        (PORT=8888, STRIPE_MOCK_PORT=12111, APP_LOKAL_CODE=123456 Standard)
// Danach die App im Simulator mit dem Startargument  -TFApiBase http://localhost:8888  starten und mit einer der Adressen unten
// anmelden. Der feste Code gilt NUR lokal (http://localhost, nie auf Netlify). Nichts verlässt den Rechner: keine Mails (nur Protokoll
// in dev/.data-app/), kein echtes Stripe, kein echtes APNs. Mitteilungen gehen über `xcrun simctl push` an den gebooteten Simulator.
// Bei jedem Start werden die Daten neu angelegt (der Stripe-Nachbau lebt nur im Arbeitsspeicher) → in der App einfach neu anmelden.
// Neues Studio in der App (Apple-Abo, seit 14.11.2026): „Neues Studio? Konto anlegen“ mit beliebiger neuer Adresse, Code wie oben.
// APPLE_XCODE_TEST=1 nimmt die StoreKit-Testkäufe aus Xcode an (selbstsignierte Kette, environment „Xcode“) – wirkt NUR lokal
// (config.nurLokal: http://localhost, nicht auf Netlify). APPLE_SANDBOX_STRIPE=1: Stripe-Einrichtung (Nachbau) auch nach Testkäufen,
// damit der ganze Ablauf Kauf → Stripe verbinden → Kasse offen im Simulator geht. Mit TF_TESTMODUS=1 ist APPLE_SANDBOX_STRIPE aus:
// Testkäufe öffnen die Kasse dann im Testmodus (wie Sandbox/TestFlight/App Review live: keine Stripe-Einrichtung, „Testzahlung auslösen“).
// Review-Zugang für die Registrierung: review-neu@beispiel.test mit Code 246810 (immer frischer Entwurf, wie APP_REVIEW_REG_EMAIL live).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startDev } from "./server.mjs";
import { startApnsNachbau, testSchluessel } from "./apns-nachbau.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 8888), BASE = `http://localhost:${PORT}`, STRIPE = `http://localhost:${Number(process.env.STRIPE_MOCK_PORT || 12111)}`;
const CODE = /^\d{6}$/.test(process.env.APP_LOKAL_CODE || "") ? process.env.APP_LOKAL_CODE : "123456";
const REVIEW_CODE = "246810";
const BUNDLE = process.env.APNS_BUNDLE_ID || "de.tattoofin.app";
// APP_LOKAL_DATA: eigener Datenordner, wenn zwei lokale Server gleichzeitig laufen (z. B. zweiter im Testmodus)
const dataDir = process.env.APP_LOKAL_DATA || path.join(root, "dev", ".data-app");
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });
for (const k of ["RESEND_API_KEY", "SMTP_HOST", "STRIPE_SECRET_KEY", "META_CAPI_TOKEN", "TF_JETZT"]) delete process.env[k];
Object.assign(process.env, { APP_LOKAL_CODE: CODE, TF_BEZAHLFELD: "aus", ADMIN_EMAIL: "admin@beispiel.test", APPLE_XCODE_TEST: "1", APPLE_SANDBOX_STRIPE: process.env.TF_TESTMODUS === "1" ? "" : "1" });
delete process.env.APPLE_TEST_ROOT_PEM;

// APNs-Nachbau: Schlüssel nur zur Laufzeit; jede Mitteilung wird an den gebooteten Simulator weitergereicht (falls vorhanden)
const sch = testSchluessel();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tf-apns-"));
const apns = await startApnsNachbau({
  log: (z) => console.log(z),
  antwort: (p) => new Promise((ok) => {
    const datei = path.join(tmp, `push-${Date.now()}.json`);
    fs.writeFileSync(datei, JSON.stringify(p.payload));
    // TF_SIM=<UDID>: nur an diesen Simulator (wenn mehrere laufen, z. B. andere Chats), sonst an den gebooteten
    execFile("xcrun", ["simctl", "push", process.env.TF_SIM || "booted", BUNDLE, datei], (err) => {
      if (err) console.log(`[apns-nachbau] simctl push nicht möglich (${String(err.message).split("\n")[0].slice(0, 100)})`);
      fs.rmSync(datei, { force: true });
      ok({ status: 200 });
    });
  }),
});
Object.assign(process.env, { APNS_KEY_P8: sch.pem, APNS_KEY_ID: "LOKAL12345", APNS_TEAM_ID: "LOKALTEAM1", APNS_BUNDLE_ID: BUNDLE, APNS_HOST_SANDBOX: apns.url, APNS_HOST_PRODUCTION: apns.url });

await startDev({ port: PORT, mock: true, dataDir, quiet: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (method, url, { token, cookie, body, admin } = {}) => {
  const r = await fetch(BASE + url, { method, headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}), ...(admin ? { authorization: "Bearer admin" } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  let data = {}; try { data = await r.json(); } catch { /* leer */ }
  return { status: r.status, data, headers: r.headers };
};
const stripeForm = (url, felder = {}) => fetch(STRIPE + url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(felder) });
const mock = (p, body) => fetch(`${STRIPE}/mock/${p}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined).then((r) => r.json());

async function studio(email, firma, ort, { inhaber = "Alex Beispiel", strasse = "Beispielstraße 1", plz = "96047" } = {}) {
  const r = await call("POST", "/api/signup", { body: { firma, inhaber, strasse, plz, ort, email, telefon: "0151 1234567", studioTelefon: "0951 123456", unterzeichner: inhaber, paket: "monatlich", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true } } });
  const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
  await stripeForm(new URL(r.data.url).pathname, { pm: "card" }); await wait(200);
  const sess = await call("POST", "/api/portal/stripe-session", { cookie });
  await stripeForm(`/onboarding-fertig/${sess.data.konto}`, { name: inhaber, iban: "DE89370400440532013000" }); await wait(200);
  const id = (await call("GET", "/api/admin/studios", { admin: true })).data.find((s) => s.email === email).id;
  await call("POST", `/api/admin/studio/${id}/live`, { admin: true, body: {} });
  return { id, konto: sess.data.konto, cookie };
}
async function appToken(email, studioId) {
  await call("POST", "/api/app/code", { body: { email, platform: "ios" } });
  const geraet = { name: "Einrichtung (lokal)", modell: "Mac", platform: "ios", osVersion: "-", appVersion: "app-lokal" };
  let r = await call("POST", "/api/app/anmelden", { body: { email, code: CODE, geraet } });
  if (r.data.auswahl) r = await call("POST", "/api/app/anmelden", { body: { auswahlToken: r.data.auswahlToken, studioId, geraet } });
  return r.data.token;
}
async function bezahlt(token, daten) {
  const z = await call("POST", "/api/portal/zahlung", { token, body: daten });
  const p = await call("POST", "/api/pay", { body: { z: z.data.zahlung.id, inhaltOk: true, bedingungen: true } });
  await stripeForm(new URL(p.data.url).pathname, { pm: "card" }); await wait(200);
  return z.data.zahlung.id;
}

// ---- Beispieldaten ----
const bamberg = await studio("studio@beispiel.test", "Ink Studio Bamberg", "Bamberg");
const hof = await studio("zwei@beispiel.test", "Ink Studio Hof", "Hof");
// Studio ohne dauerhaftes Klarna (Risikofrei über das Plattformkonto): in der App kein Raten-/Klarna-Material
const coburg = await studio("ohne@beispiel.test", "Ink Studio Coburg", "Coburg");
{ const f = path.join(dataDir, encodeURIComponent("studio/" + coburg.id) + ".json"); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), modell: "provision", paket: "risikofrei" }, null, 2)); }
await call("POST", `/api/admin/studio/${bamberg.id}/team`, { admin: true, body: { emails: ["team@beispiel.test", "zwei@beispiel.test"] } });
const t = await appToken("studio@beispiel.test", bamberg.id);
await bezahlt(t, { betrag: "480", kunde: "Jonas Beispiel", beschreibung: "Unterarm Blackwork" });
await bezahlt(t, { betrag: "150", kunde: "Mia Beispiel", beschreibung: "Fineline Schulter", art: "anzahlung" });
await bezahlt(t, { betrag: "350", kunde: "Tom Beispiel", beschreibung: "Rückenstück", sitzungen: "Sitzung 2 von 3" });
await call("POST", "/api/portal/zahlung", { token: t, body: { betrag: "2000", kunde: "Lena Beispiel", beschreibung: "Sleeve linker Arm" } });
const gsId = await bezahlt(t, { art: "gutschein", betrag: "100", kunde: "Greta Beispiel", email: "greta@beispiel.test", empfaenger: "Max", nachricht: "Alles Gute!" });
const gs = (await call("GET", `/api/portal/zahlung/${gsId}`, { token: t })).data.zahlung?.gutschein;
// Diese Einrichtungs-Sitzung wieder abmelden (sie zählt sonst als Gerät)
await call("POST", "/api/app/abmelden", { token: t });
await mock("webhooks?an=0");
const tag = 86400, jetzt = Math.floor(Date.now() / 1000);
await mock("payout", { account: bamberg.konto, amount: 62000, status: "paid", created: jetzt - 9 * tag, arrival_date: jetzt - 7 * tag });
await mock("payout", { account: bamberg.konto, amount: 45800, status: "paid", created: jetzt - 3 * tag, arrival_date: jetzt - 1 * tag });
await mock("payout", { account: bamberg.konto, amount: 98000, status: "in_transit", created: jetzt - 1 * tag, arrival_date: jetzt + 1 * tag });
await mock("webhooks?an=1");
await mock(`saldo/${bamberg.konto}?verfuegbar=12345&unterwegs=48000`);
// Store-Bilder (App Store): eigenes Studio mit glaubwürdigen, erfundenen Daten (keine „Beispiel“-Namen im Bild)
const store = await studio("sam@nordlicht-tattoo.de", "Nordlicht Tattoo", "Hamburg", { inhaber: "Sam Lindqvist", strasse: "Schanzenstraße 12", plz: "20357" });
{
  const ts = await appToken("sam@nordlicht-tattoo.de", store.id);
  // Reihenfolge: neueste zuerst in der App → Klarna-Zahlung (Store-Bild 1) zuletzt anlegen
  await bezahlt(ts, { art: "gutschein", betrag: "300", kunde: "Nina Vogel", email: "nina@beispiel.de", empfaenger: "Lisa", nachricht: "Frohe Weihnachten!" });
  await bezahlt(ts, { art: "gutschein", betrag: "150", kunde: "Greta Hansen", email: "greta@beispiel.de", empfaenger: "Max", nachricht: "Alles Gute zum Geburtstag!" });
  await bezahlt(ts, { betrag: "100", kunde: "Paul Neumann", beschreibung: "Fineline Handgelenk", art: "anzahlung" });
  await bezahlt(ts, { betrag: "650", kunde: "Lea Brandt", beschreibung: "Mandala Oberschenkel" });
  await bezahlt(ts, { betrag: "480", kunde: "Tom Richter", beschreibung: "Unterarm Blackwork" });
  await bezahlt(ts, { betrag: "150", kunde: "Mia Sommer", beschreibung: "Fineline Schulter", art: "anzahlung" });
  await call("POST", "/api/portal/zahlung", { token: ts, body: { betrag: "250", kunde: "Elif Demir", beschreibung: "Anzahlung Cover-up", art: "anzahlung" } });
  // Ohne Sitzungsangabe: „Sitzung 1 von 3“ neben „Mit Klarna“ läse sich im Store-Bild wie ein Ratenstand (Abnahme 25.11.2026)
  const klarnaId = await bezahlt(ts, { betrag: "1200", kunde: "Jonas Keller", beschreibung: "Rückenstück" });
  // Store-Bild „Raten*“: diese Zahlung lief über Klarna (der Stripe-Nachbau kennt nur Karte)
  { const f = path.join(dataDir, encodeURIComponent(`zahlung/${store.id}/${klarnaId}`) + ".json"); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), zahlart: "klarna", zahlartText: "Klarna" }, null, 2)); }
  // Store-Bilder: glaubwürdige Uhrzeiten (tagsüber, über die letzten Tage verteilt) statt „jetzt“
  {
    const ordner = fs.readdirSync(dataDir).filter((f) => decodeURIComponent(f).startsWith(`zahlung/${store.id}/`));
    const liste = ordner.map((f) => ({ f: path.join(dataDir, f), z: JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8")) }))
      .sort((x, y) => String(y.z.createdAt).localeCompare(String(x.z.createdAt)));
    const uhr = [[17, 42], [14, 8], [12, 31], [16, 55], [11, 20], [18, 14], [15, 3], [13, 47], [10, 36]];
    liste.forEach(({ f, z }, i) => {
      const d = new Date(); d.setDate(d.getDate() - 1 - Math.floor(i * 0.7)); d.setHours(uhr[i % uhr.length][0], uhr[i % uhr.length][1], 0, 0);
      z.createdAt = d.toISOString();
      if (z.bezahltAm) z.bezahltAm = new Date(d.getTime() + 7 * 60000).toISOString();
      if (z.gutschein?.gesendetAm) z.gutschein.gesendetAm = new Date(d.getTime() + 8 * 60000).toISOString();
      fs.writeFileSync(f, JSON.stringify(z, null, 2));
    });
  }
  await call("POST", "/api/app/abmelden", { token: ts });
  await mock("webhooks?an=0");
  await mock("payout", { account: store.konto, bank_name: "Hamburger Sparkasse", last4: "4821", amount: 184000, status: "paid", created: jetzt - 8 * tag, arrival_date: jetzt - 6 * tag });
  await mock("payout", { account: store.konto, bank_name: "Hamburger Sparkasse", last4: "4821", amount: 113000, status: "in_transit", created: jetzt - 1 * tag, arrival_date: jetzt + 1 * tag });
  await mock("webhooks?an=1");
  await mock(`saldo/${store.konto}?verfuegbar=63000&unterwegs=113000`);
  // Store-Bilder: Studio fertig eingerichtet (Checkliste 8/8 → „Einrichtung“ verschwindet aus der Kasse)
  {
    const f = path.join(dataDir, encodeURIComponent("studio/" + store.id) + ".json");
    const st = JSON.parse(fs.readFileSync(f, "utf8"));
    const am = new Date(Date.now() - 5 * 86400000).toISOString();
    fs.writeFileSync(f, JSON.stringify({ ...st, checkliste: { ...(st.checkliste || {}), theke: true, werbung: true },
      fragebogen: { ...(st.fragebogen || {}), updatedAt: am }, recht: { version: "2026-12", am } }, null, 2));
  }
  // Store-Bild „Team“: zwei Kolleginnen/Kollegen (Domain nordlicht-tattoo.de ist nicht vergeben, Stand 25.11.2026)
  await call("POST", `/api/admin/studio/${store.id}/team`, { admin: true, body: { emails: ["kai@nordlicht-tattoo.de", "lena@nordlicht-tattoo.de"] } });
}
// Demo-Studio + Review-Zugang (wie später bei Apple)
const demo = (await call("POST", "/api/admin/app-demo", { admin: true, body: { email: "review@beispiel.test" } })).data;
Object.assign(process.env, { APP_REVIEW_EMAIL: "review@beispiel.test", APP_REVIEW_CODE: REVIEW_CODE, APP_REVIEW_STUDIO_ID: demo.studioId, APP_REVIEW_REG_EMAIL: "review-neu@beispiel.test" });

const z = (s) => console.log(s);
z("\n────────────────────────────────────────────────────────────────────────────");
z(` Tattoofin lokal für die App:  ${BASE}`);
z(`   Simulator-Startargument:    -TFApiBase ${BASE}`);
z(`   Dashboard im Browser:       ${BASE}/app.html  (Login-Links stehen in dev/.data-app/, nur Protokoll)`);
z(`\n Anmelden in der App (fester Test-Code, NUR LOKAL): ${CODE}`);
z("   studio@beispiel.test   Inhaber, Ink Studio Bamberg (Zahlungen, Gutschein, 3 Auszahlungen)");
z("   team@beispiel.test     Team-Adresse von Ink Studio Bamberg");
z("   zwei@beispiel.test     Inhaber Ink Studio Hof + Team Bamberg → Studio-Auswahl");
z("   ohne@beispiel.test     Inhaber Ink Studio Coburg, Risikofrei ohne Klarna (kein Raten-Material)");
z(`   review@beispiel.test   Demo-Studio (Review-Zugang), Code ${REVIEW_CODE}`);
z(`   review-neu@beispiel.test  Review-Zugang „Konto anlegen“ (immer frischer Entwurf), Code ${REVIEW_CODE}`);
z("\n Neues Studio in der App (Apple-Abo):  „Neues Studio? Konto anlegen“ mit einer neuen Adresse, z. B. neu-<zeit>@beispiel.test, Code " + CODE);
z("   StoreKit-Testkäufe aus Xcode werden NUR lokal angenommen (APPLE_XCODE_TEST=1), Stripe-Einrichtung danach über den Nachbau.");
z(process.env.APPLE_SANDBOX_STRIPE ? "   (TF_TESTMODUS=1: Testkäufe öffnen die Kasse im Testmodus ohne Stripe)" : "   TF_TESTMODUS=1 aktiv: Testkäufe öffnen die Kasse im Testmodus ohne Stripe (wie Sandbox/App Review live).");
z(`   Neue Studios im Admin:  curl -s ${BASE}/api/admin/studios -H 'authorization: Bearer admin'`);
z("\n Ausprobieren:");
z(`   Gutschein-Seite (QR):  ${gs?.link || "-"}  Code ${gs?.code || "-"}`);
z(`   Zahlung bezahlen:       Link aus der App im Simulator-Safari öffnen → Stripe-Testkasse (Nachbau)`);
z(`   Auszahlung + Push:      curl -s -X POST ${STRIPE}/mock/payout -H 'content-type: application/json' -d '{"account":"${bamberg.konto}","amount":123400,"status":"paid"}'`);
z(`   Mitteilungen:           APNs-Nachbau ${apns.url} → xcrun simctl push booted ${BUNDLE}`);
z(`   Admin-Token (lokal):    admin`);
z("────────────────────────────────────────────────────────────────────────────\n Beenden mit Ctrl+C\n");
void hof;
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); });

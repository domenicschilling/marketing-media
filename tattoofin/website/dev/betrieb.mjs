// Betriebs-Durchlauf (26./27.10.2026): alle Abläufe von der Anmeldung bis zur Monatsabrechnung, jeder Schritt mit Beweis.
// Läuft auf localhost mit Stripe-Nachbau (kein Test-Schlüssel nötig, nichts Echtes wird berührt) und genau so konfiguriert wie live:
// Endkunden zahlen im Stripe-Checkout (TF_BEZAHLFELD aus), Einrichtung im Dashboard eingebettet, Zahlarten Karte + Klarna.
//   NODE_PATH=… node dev/betrieb.mjs [runde]        → Protokoll als Tabelle, Exit-Code 1 bei Fehlern
//   PROTOKOLL=datei.md  schreibt die Tabelle zusätzlich in eine Datei.
// Was dieser Test NICHT belegt: das Verhalten der echten Stripe-/Klarna-Server (Klarna-Entscheidung, echte Auszahlung).
// Abo-Sperre: Tests prüfen die Sofort-Sperre; live gilt die 7-Tage-Ankündigung (config.ABO_SPERRFRIST_STANDARD, eigener Test in betrieb.mjs)
process.env.TF_ABO_SPERRFRIST_TAGE ??= "0";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { startDev } from "./server.mjs";
import { randomBytes } from "node:crypto";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RUNDE = process.argv[2] || "1";
const PORT = Number(process.env.BETRIEB_PORT || 8898), BASE = `http://localhost:${PORT}`, STRIPE = `http://localhost:${Number(process.env.STRIPE_MOCK_PORT || 12111)}`;
const shots = path.join(os.tmpdir(), "tf-betrieb-" + RUNDE);
fs.mkdirSync(shots, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-betrieb-data-"));
// Wie live: Checkout statt eingebettetem Bezahlfeld, Klarna + Karte
process.env.TF_BEZAHLFELD = "aus";
// Feste „Jetzt“-Zeit vor dem Klarna-Stichtag (20.11.2026), damit die Abläufe 1–16 unabhängig vom Kalendertag laufen; Abschnitt 17 prüft den Stichtag gezielt.
const BASIS_ZEIT = "2026-10-27T12:00:00+01:00";
process.env.TF_JETZT = BASIS_ZEIT;
// Seit 26.10.2026 ist das Paket Risikofrei für NEUE Anmeldungen geschlossen. Die Abschnitte 1–17 prüfen weiter alle Abläufe der Bestandsstudios
// (Risikofrei): Diese Studios werden hier wie vor der Schließung angelegt (Notschalter RISIKOFREI_NEU). Abschnitt 18 schaltet die Sperre scharf
// und belegt: Neukunden kommen nicht mehr hinein, Bestandsstudios laufen unverändert weiter.
process.env.RISIKOFREI_NEU = "1"; process.env.EINMAL_NEU = "1";
process.env.ADMIN_EMAIL = "admin@betrieb.test";
// Testwoche (17.11.2026): Abschnitte 1–20 prüfen den Abschluss ohne Testwoche (Schalter TESTWOCHE_TAGE=0, gleicher Weg wie vor dem 17.11.);
// Abschnitt 21 schaltet die Testwoche (7 Tage, Standard live) ein und prüft sie vollständig.
process.env.TESTWOCHE_TAGE = "0";
// Wochenpreis (28.12.2026): Die Abläufe hier (Abo-Sperre, Testwoche, Kündigung, Neustart …) prüfen weiter die Monats-Abrechnung, wie sie alle
// Bestandsstudios haben (Datensatz ohne „intervall“). Darum legt dieser Lauf neue Studios wie vor dem 28.12. an (Rückweg ABO_INTERVALL=monat).
// Den neuen Wochenpreis (Anmeldung, Karte, Testende, Wochenrechnungen, Sperre, Kündigung, Bestand bleibt Monat) prüft dev/wochenpreis-test.mjs.
// Die öffentlichen Seiten und der Vertrag zeigen fest den Wochenpreis (Fassung 2026-12i); die Prüfungen dazu unten erwarten 11,50 €.
process.env.ABO_INTERVALL = "monat";
process.env.MAIL_TEST_TOKEN = "mailtest";
await startDev({ port: PORT, mock: true, dataDir, quiet: true });
const storeMod0 = await import("../netlify/functions/_lib/store.mjs");
const auth = await import("../netlify/functions/_lib/auth.mjs");
const gesundheit = await import("../netlify/functions/_lib/gesundheit.mjs");
const domain = await import("../netlify/functions/_lib/domain.mjs");

// ---------- Protokoll ----------
const zeilen = [];
let ok = 0, fehler = 0, bereich = "";
const teil = (name) => { bereich = name; console.log(`\n## ${name}`); };
// Ein Abschnitt, der abstürzt, zählt als Fehler; die übrigen Abschnitte laufen weiter (so zeigt ein Lauf alle Probleme auf einmal)
// BETRIEB_NUR="21b" (Komma-Liste): nur diese Abschnitte laufen (schneller Durchlauf beim Entwickeln; voller Lauf ohne die Variable)
const NUR = (process.env.BETRIEB_NUR || "").split(",").map((x) => x.trim()).filter(Boolean);
async function abschnitt(name, fn) { if (NUR.length && !NUR.some((n) => name.startsWith(n + " "))) return; teil(name); try { await fn(); } catch (e) { check(false, "Abschnitt abgebrochen: " + String(e.message || e).slice(0, 120), String(e.stack || "").split("\n")[1]?.trim().slice(-80)); } }
function check(cond, schritt, beweis = "") {
  const b = String(beweis ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 160);
  if (cond) { ok++; console.log(`  ok      ${schritt}${b ? "  [" + b + "]" : ""}`); }
  else { fehler++; console.log(`  FEHLER  ${schritt}${b ? "  [" + b + "]" : ""}`); }
  zeilen.push(`| ${RUNDE} | ${bereich} | ${schritt.replace(/\|/g, "/")} | ${cond ? "ok" : "FEHLER"} | ${b} |`);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Helfer ----------
const admin = (p, opts = {}) => fetch(`${BASE}/api/admin/${p}`, { method: opts.body !== undefined ? "POST" : "GET", ...opts, headers: { Authorization: "Bearer admin", "content-type": "application/json" }, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined }).then(async (r) => { let d = {}; try { d = await r.json(); } catch { /* leer */ } return Object.assign(Array.isArray(d) ? d : d, { _status: r.status }); });
// Neue Einladungen sind abgeschaltet (410); Bestandsweg mit früher ausgestellten Codes wird über einen direkt angelegten Code geprüft.
const altEinladung = async ({ email, firma, bezeichnung = null }) => {
  const code = randomBytes(9).toString("base64url");
  await storeMod0.store.set(`geschenk/${code}`, { code, email, firma, bezeichnung, erstellt: new Date().toISOString(), benutzt: null });
  return { _status: 200, link: `${BASE}/start.html?modell=kauf&geschenk=${code}`, gesendet: false };
};
const adminPatch = (p, body) => fetch(`${BASE}/api/admin/${p}`, { method: "PATCH", headers: { Authorization: "Bearer admin", "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
const mock = (p) => fetch(`${STRIPE}/mock/${p}`).then((r) => r.json());
const mockState = () => mock("state");
const mails = () => fs.readdirSync(dataDir).filter((f) => f.startsWith("mail%2F")).map((f) => JSON.parse(fs.readFileSync(path.join(dataDir, f)))).sort((a, b) => a.at.localeCompare(b.at));
const mailsAn = (to) => mails().filter((m) => [].concat(m.to).includes(to));
const mailAnMit = (to, re) => mailsAn(to).find((m) => re.test(m.subject));
const queueSize = () => fs.readdirSync(dataDir).filter((f) => f.startsWith("mail-warteschlange%2F")).length;
const blob = (k) => { try { return JSON.parse(fs.readFileSync(path.join(dataDir, encodeURIComponent(k) + ".json"), "utf8")); } catch { return null; } };
const setBlob = (k, v) => fs.writeFileSync(path.join(dataDir, encodeURIComponent(k) + ".json"), JSON.stringify(v, null, 2));
const studios = () => admin("studios");
const studioPer = async (email, versuche = 12) => {
  for (let i = 0; i < versuche; i++) { const s = (await studios()).find((x) => x.email === email); if (s) return s; await wait(250); }
  return undefined;
};
const detail = async (id) => admin(`studio/${id}`);
const json = (url, opts = {}, cookie) => fetch(BASE + url, { ...opts, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...(opts.headers || {}) } }).then(async (r) => { let d = {}; try { d = await r.json(); } catch { /* leer */ } return { status: r.status, data: d, headers: r.headers }; });
const post = (url, body, cookie) => json(url, { method: "POST", body: JSON.stringify(body || {}) }, cookie);
const cookieVon = (res) => (res.headers.get("set-cookie") || "").split(";")[0];
const form = (url, felder, cookie) => fetch(BASE + url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", ...(cookie ? { cookie } : {}) }, body: new URLSearchParams(felder) });
const stripeForm = (url, felder = {}) => fetch(STRIPE + url, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(felder) });

const DATEN = (email, firma) => ({
  firma, inhaber: "Alex Muster", strasse: "Musterstr. 1", plz: "96047", ort: "Bamberg", email, telefon: "0151 1234567", studioTelefon: "0951 123456",
  unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true },
});
// Anmeldung per API wie start.js; liefert Studio-ID + Sitzungs-Cookie
async function anmelden(paket, email, firma, extra = {}) {
  const r = await post("/api/signup", { ...DATEN(email, firma), paket, ...extra });
  const s = await studioPer(email);
  return { r, id: s?.id, cookie: cookieVon(r), s };
}
// Stripe-Einrichtung abschließen (Simulation der eingebetteten Komponente) → Webhook account.updated
async function einrichten(id, cookie) {
  const sess = await post("/api/portal/stripe-session", {}, cookie);
  const konto = sess.data.konto;
  await stripeForm(`/onboarding-fertig/${konto}`, { name: "Alex Muster", iban: "DE89370400440532013000" });
  await wait(250);
  return { sess, konto };
}
// Checkout-Seite des Stripe-Nachbaus „bezahlen“: pm = card | klarna | klarna-abgelehnt
async function stripeBezahlen(url, pm = "card") {
  const r = await stripeForm(new URL(url).pathname, { pm });
  await wait(250);
  return r;
}
const sessions = async () => Object.values((await mockState()).sessions);
const lastSession = async () => (await sessions()).at(-1);

const browser = await chromium.launch();
const jsFehler = [];
async function neueSeite(viewport = { width: 1280, height: 900 }) {
  const c = await browser.newContext({ viewport });
  const p = await c.newPage();
  // Seitenübergänge (@view-transition, W13): Chrome bricht sie bei schnellen Testklicks ab und meldet das – kein Fehler der Seite
  const harmlos = /Transition was aborted because of invalid state|ViewTransition opt-in disabled/;
  p.on("pageerror", (e) => { if (!harmlos.test(e.message)) jsFehler.push(e.message); });
  p.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text()) && !harmlos.test(m.text())) jsFehler.push(m.text()); });
  return p;
}

// =====================================================================================================
await abschnitt("1 Start-Seite: Cookie-Hinweis verdeckt weder Feld noch Knopf (ohne ihn wegzuklicken)", async () => {
  const groessen = [[1280, 720], [1366, 768], [1920, 1080], [390, 844], [375, 667], [360, 640], [320, 568], [844, 390]];
  for (const [w, h] of groessen) {
    const p = await neueSeite({ width: w, height: h });
    await p.goto(`${BASE}/start.html?paket=monatlich`);
    // Runde 2 (16.11.2026): unter 1000 px erscheint der Hinweis erst nach Scrollen oder der ersten fertigen Eingabe (nicht über dem ersten Feld)
    await p.waitForTimeout(600);
    const vorher = Boolean(await p.$(".tf-cc"));
    const trial = async (sel) => { try { await p.click(sel, { timeout: 3000, trial: true }); return true; } catch { return false; } };
    // Einfache Anmeldung (16.11.2026): ein Bildschirm, 4 Felder + 1 Häkchen. Jedes Feld muss beim Tippen frei sein.
    const frei = [];
    for (const [k, v] of Object.entries({ firma: "Cookie Test", inhaber: "A M", email: "c@test.de", telefon: "0151 1234567" })) {
      try { await p.click("#" + k, { timeout: 3000 }); await p.fill("#" + k, v); frei.push(true); } catch { frei.push(false); }
      // Feld, in dem getippt wird, nicht vom Hinweis verdeckt
      frei.push(await p.evaluate((id) => { const cc = document.querySelector(".tf-cc"); if (!cc || getComputedStyle(cc).visibility === "hidden") return true; const a = cc.getBoundingClientRect(), b = document.getElementById(id).getBoundingClientRect(); return a.top >= b.bottom || a.bottom <= b.top; }, k));
    }
    await p.locator("#telefon").blur().catch(() => {});
    const banner = Boolean(await p.waitForSelector(".tf-cc", { timeout: 3000, state: "attached" }).catch(() => null)) && vorher === (w >= 1000);
    // Häkchen echt anklicken (kein force): Der Hinweis darf nicht darüber liegen (Prüfung 16.11.2026, 320×568)
    const haken = await p.isVisible("#anm-zustimmung") && !(await p.$("#f input[type=checkbox]")); // seit 28.11.2026 kein Häkchen: Zustimmungssatz am Knopf sichtbar
    const s3 = await trial("#submit");
    // Knopf sichtbar im Bild: Der Hinweis liegt nie darüber (er weicht aus oder sitzt daneben)
    const ueber = await p.evaluate(() => { const cc = document.querySelector(".tf-cc"), k = document.getElementById("submit"); k.scrollIntoView({ block: "center" }); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { if (!cc || getComputedStyle(cc).visibility === "hidden") return ok(false); const a = cc.getBoundingClientRect(), b = k.getBoundingClientRect(); ok(!(a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left)); }))); });
    check(banner && frei.every(Boolean) && haken && s3 && !ueber, `start.html ${w}x${h}: Hinweis da (am Handy erst nach der ersten Eingabe), alle 4 Felder frei beim Tippen, Zustimmungssatz sichtbar (kein Häkchen), Knopf „Weiter zur Zahlung“ klickbar und nicht verdeckt`, `banner=${banner} sofort=${vorher} felder=${frei.join("")} haken=${haken} knopf=${s3} verdeckt=${ueber}`);
    await p.context().close();
  }
  // Ankunft von der Landingpage (Hinweis dort schon offen, nicht weggeklickt) auf kleinen Handys: Felder, Häkchen und Knopf frei
  for (const [w, h] of [[320, 568], [360, 640], [375, 667]]) {
    const p = await neueSeite({ width: w, height: h });
    await p.goto(`${BASE}/`);
    await p.mouse.wheel(0, 400); await p.waitForTimeout(400);
    await p.evaluate(() => { location.href = document.querySelector('a.knopf[href^="/start"]').getAttribute("href"); });
    await p.waitForURL(/start\.html/); await p.waitForTimeout(500);
    const frei = [];
    for (const [k, v] of Object.entries({ firma: "LP Test", inhaber: "L P", email: "lp@test.de", telefon: "0151 7654321" })) {
      try { await p.click("#" + k, { timeout: 3000 }); await p.fill("#" + k, v); frei.push(true); } catch { frei.push(false); }
    }
    await p.locator("#telefon").blur().catch(() => {});
    await p.waitForTimeout(300);
    const haken = await p.isVisible("#anm-zustimmung") && !(await p.$("#f input[type=checkbox]")); // seit 28.11.2026 kein Häkchen: Zustimmungssatz am Knopf sichtbar
    const knopf = await p.click("#submit", { timeout: 3000, trial: true }).then(() => true).catch(() => false);
    const cc = await p.evaluate(() => { const c = document.querySelector(".tf-cc"); return c ? (c.classList.contains("tf-cc-weg") ? "weg" : "da") : "keiner"; });
    check(frei.every(Boolean) && haken && knopf, `start.html ${w}x${h} von der Landingpage: alle 4 Felder, Zustimmungssatz und Knopf frei (Cookie-Hinweis weicht aus)`, `felder=${frei.join("")} haken=${haken} knopf=${knopf} hinweis=${cc}`);
    await p.context().close();
  }
});

// =====================================================================================================
async function browserAnmeldung(paket, email, firma, viewport) {
  const p = await neueSeite(viewport);
  await p.goto(`${BASE}/start.html?paket=${paket}`);
  // Einmalzahlung ist seit 02.11.2026 nicht mehr wählbar (Notschalter EINMAL_NEU): Auswahl für die Bestandsabläufe nachbilden
  if (paket === "einmal") await p.evaluate(() => { const f = document.getElementById("f"); f.insertAdjacentHTML("beforeend", '<input type="radio" name="paket" value="einmal" checked style="display:none"><input type="radio" name="zahlart" value="sofort" checked style="display:none">'); f.querySelector("input[name=paket][value=einmal]").dispatchEvent(new Event("change", { bubbles: true })); });
  // Einfache Anmeldung (16.11.2026): ein Bildschirm, 4 Felder + 1 Häkchen; Adresse nur bei Einmalzahlung
  for (const [k, v] of Object.entries({ firma, inhaber: "Alex Muster", email, telefon: "0151 1234567", ...(paket === "einmal" ? { strasse: "Musterstr. 1", plz: "96047", ort: "Bamberg" } : {}) })) await p.fill("#" + k, v);
  await p.screenshot({ path: path.join(shots, `anmeldung-${paket}.png`), fullPage: true });
  await p.click("#submit");
  return p;
}
const ST = {}; // Studios dieses Durchlaufs
await abschnitt("2 Anmeldung: Monatlich + Einmalzahlung im Browser (Cookie-Fenster bleibt offen), Bestandspaket Risikofrei per Schnittstelle", async () => {
  // Bestandsstudio Risikofrei: seit 26.10.2026 nicht mehr auf der Seite wählbar, hier angelegt wie vor der Schließung (Notschalter RISIKOFREI_NEU)
  const rfA = await anmelden("risikofrei", "risikofrei@betrieb.test", "Betrieb Risikofrei");
  ST.rf = await studioPer("risikofrei@betrieb.test");
  check(rfA.r.status === 200 && /danke\.html|app/.test(rfA.r.data.url || "") && ST.rf?.status === "einrichtung" && ST.rf?.paket === "Risikofrei" && ST.rf?.provisionProzent === 10, "Bestandspaket Risikofrei (wie vor der Schließung angelegt): Abschluss → Status Einrichtung, 10 %", `${ST.rf?.id} ${rfA.r.data.url}`);
  ST.rf.cookie = rfA.cookie;
  let p;

  // Monatlich: Stripe-Checkout (Abo) → Dashboard
  p = await browserAnmeldung("monatlich", "monatlich@betrieb.test", "Betrieb Monatlich", { width: 390, height: 844 });
  await p.waitForURL(/\/pay\//, { timeout: 15000 }).catch(() => {});
  const urlAbo = p.url();
  check(/\/pay\//.test(urlAbo), "Paket Monatlich: Weiterleitung zum Stripe-Checkout (Abo)", urlAbo.replace(STRIPE, ""));
  await p.click("#pay").catch(() => {});
  await p.waitForURL(/app\.html/, { timeout: 15000 }).catch(() => {});
  ST.mo = await studioPer("monatlich@betrieb.test");
  const sAbo = (await sessions()).find((x) => x.mode === "subscription");
  check(/app\.html/.test(p.url()) && ST.mo?.status === "einrichtung" && ST.mo?.paket === "Monatlich" && ST.mo?.provisionProzent === 0, "Paket Monatlich: nach Zahlung im Dashboard, Status Einrichtung, 0 %", `${ST.mo?.id}`);
  check(sAbo && sAbo.excluded_payment_method_types?.includes("klarna") && Number(sAbo.line_items[0].price_data.unit_amount) === 4193 && sAbo.line_items[0].price_data.recurring.interval === "month", "Abo: 41,93 € netto (49,90 € inkl. MwSt.) monatlich, Klarna ausgeschlossen (B2B)", `${sAbo?.line_items?.[0]?.price_data?.unit_amount}`);
  // Einfache Anmeldung: keine Pflicht-Adresse im Checkout (Apple Pay/Google Pay bleiben), USt-IdNr. optional, Adresse im Studio zunächst leer
  check(sAbo && sAbo.billing_address_collection !== "required" && !sAbo.name_collection && !sAbo.payment_method_types && String(sAbo.tax_id_collection?.enabled) === "true", "Abo-Checkout ohne Pflicht-Adresse/name_collection/feste Zahlarten, USt-IdNr. optional", `${sAbo?.billing_address_collection}`);
  ST.mo.cookie = (await p.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  await p.context().close();

  // Einmalzahlung
  p = await browserAnmeldung("einmal", "einmal@betrieb.test", "Betrieb Einmal", { width: 1280, height: 900 });
  await p.waitForURL(/\/pay\//, { timeout: 15000 }).catch(() => {});
  await p.click("#pay").catch(() => {});
  await p.waitForURL(/app\.html/, { timeout: 15000 }).catch(() => {});
  ST.ei = await studioPer("einmal@betrieb.test");
  const sEin = (await sessions()).find((x) => x.mode === "payment" && x.metadata?.typ === "kauf");
  check(/app\.html/.test(p.url()) && ST.ei?.status === "einrichtung" && ST.ei?.paket === "Einmalzahlung", "Paket Einmalzahlung: nach Zahlung im Dashboard, Status Einrichtung", `${ST.ei?.id}`);
  check(sEin && Number(sEin.line_items[0].price_data.unit_amount) === 99900 && sEin.excluded_payment_method_types?.includes("klarna"), "Einmalzahlung: 999 € netto, Klarna ausgeschlossen", `${sEin?.line_items?.[0]?.price_data?.unit_amount}`);
  ST.ei.cookie = (await p.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  await p.context().close();

  check(Boolean(mailAnMit("risikofrei@betrieb.test", /Willkommen/) && mailAnMit("monatlich@betrieb.test", /Willkommen/) && mailAnMit("einmal@betrieb.test", /Willkommen/)), "Willkommens-Mail bei allen 3 Paketen (Risikofrei = Bestand)", `${mails().length} Mails im Protokoll`);
  check(mails().filter((m) => m.to === "admin@betrieb.test" && /Neuer Abschluss|bezahlt/.test(m.subject)).length >= 3, "Admin bekommt für jede Anmeldung eine Meldung", "");
});

// =====================================================================================================
await abschnitt("2b Herkunft der Anmeldung (UTM aus Anzeige) wird gespeichert", async () => {
  const a = await anmelden("monatlich", "utm@betrieb.test", "UTM Studio", { quelle: { source: "meta", medium: "paid", campaign: "tf-studios-2026-11", content: "a", boese: "x" } });
  const q = (await detail(a.id)).studio?.quelle || {};
  check(q.source === "meta" && q.campaign === "tf-studios-2026-11" && q.content === "a" && !("boese" in q), "Anmeldung speichert utm source/campaign/content, sonst nichts", JSON.stringify(q));
});

await abschnitt("3 Stripe Connect Einrichtung (Test): eingebettet + Rückfall-Link", async () => {
  for (const [k, name] of [["rf", "Risikofrei"], ["mo", "Monatlich"], ["ei", "Einmalzahlung"]]) {
    const { sess, konto } = await einrichten(ST[k].id, ST[k].cookie);
    const d = await detail(ST[k].id);
    ST[k].konto = konto;
    check(sess.status === 200 && /^acct_/.test(konto || "") && d.studio.stripe.chargesEnabled && d.studio.stripe.payoutsEnabled, `${name}: Konto angelegt, Zahlungen + Auszahlungen freigegeben (Webhook account.updated)`, `${konto} ${d.studio.stripe.kontoTyp}`);
  }
  const typ = (await mockState()).accounts;
  check(typ[ST.rf.konto]?.controller?.stripe_dashboard?.type === "express" && typ[ST.rf.konto]?.capabilities?.klarna_payments?.requested && !typ[ST.mo.konto]?.capabilities?.klarna_payments, "Risikofrei: Express-Verhalten mit Klarna-Fähigkeit; Monatlich: Standard-Konto", `${typ[ST.rf.konto]?.type || "controller"} / ${typ[ST.mo.konto]?.type}`);
  check(Boolean(mailAnMit("risikofrei@betrieb.test", /Stripe hat dein Konto freigegeben/)), "Mail „Stripe hat dein Konto freigegeben“", "");
  // Rückfall: Einrichtungslink ohne Sitzung → gehostetes Stripe-Onboarding (z. B. für Studios, bei denen die eingebettete Einrichtung hängt)
  const rg = await post("/api/signup", { ...DATEN("hosted@betrieb.test", "Betrieb Hosted"), paket: "risikofrei" });
  const sh = await studioPer("hosted@betrieb.test");
  const link = (await admin(`studio/${sh.id}/einrichtungslink`, { body: {} })).url;
  const lr = await fetch(link, { redirect: "manual" });
  const ziel = lr.headers.get("location") || "";
  check(lr.status === 302 && /\/onboard\//.test(ziel), "Rückfall: signierter Einrichtungslink ohne Login führt zum gehosteten Stripe-Onboarding", ziel.replace(STRIPE, ""));
  const acct = ziel.match(/\/onboard\/([^?]+)/)?.[1];
  if (acct) { await stripeForm(`/onboard/${acct}`); await wait(250); }
  const dh = await detail(sh.id);
  check(dh.studio.stripe.chargesEnabled === true, "gehostetes Onboarding abgeschlossen → Studio freigegeben", `${acct}`);
  ST.hosted = { ...sh, cookie: cookieVon(rg) };
});

// =====================================================================================================
await abschnitt("3b Einrichtung hängt: Rückfälle (Stripe lehnt Bausteine ab, Baustein lädt nicht)", async () => {
  const stripeLib = await import("../netlify/functions/_lib/stripe.mjs");
  const dd = await detail(ST.ei.id);
  const studioObj = { ...dd.studio };
  const voll = await stripeLib.accountSession(studioObj);
  check(Boolean(voll.client_secret) && Object.keys(voll.components).length >= 4, "Account Session mit allen Bausteinen (Standard-Konto)", Object.keys(voll.components).join(","));
  await mock(`session-fehler/${ST.ei.konto}?stufe=voll`);
  const klein = await stripeLib.accountSession(studioObj);
  check(Boolean(klein.client_secret) && Object.keys(klein.components).sort().join() === "account_onboarding,notification_banner", "Stripe lehnt die volle Liste ab → Rückfall: nur Einrichtung + Hinweise", Object.keys(klein.components).join(","));
  await mock(`session-fehler/${ST.ei.konto}?stufe=alle`);
  const geht = await stripeLib.accountSession(studioObj).then(() => true).catch(() => false);
  check(geht === false, "Lehnt Stripe alles ab, wirft die Funktion (Portal leitet dann zur Stripe-Seite)", "");
  // Browser: Baustein lässt sich nicht laden → Studio sieht den Weg über die Stripe-Seite statt einer Sackgasse
  const p = await neueSeite({ width: 390, height: 844 });
  const frisch = await anmelden("risikofrei", "haengt@betrieb.test", "Haengt Studio");
  await p.context().addCookies([{ name: "tf_session", value: frisch.cookie.split("=").slice(1).join("="), url: BASE }]);
  // Rettungslink aus dem Admin: gehostet=1 führt trotz Sitzung zur Stripe-Seite (ohne den Zusatz würde er ins Dashboard zurückspringen = Schleife)
  const link = (await admin(`studio/${frisch.id}/einrichtungslink`, { body: {} })).url;
  const mitSitzung = await fetch(link, { redirect: "manual", headers: { cookie: frisch.cookie } });
  const ohneZusatz = await fetch(link.replace("&gehostet=1", ""), { redirect: "manual", headers: { cookie: frisch.cookie } });
  check(/gehostet=1/.test(link) && /\/onboard\//.test(mitSitzung.headers.get("location") || "") && /\/app\.html#einrichtung/.test(ohneZusatz.headers.get("location") || ""), "Admin-Einrichtungslink: gehostet (Stripe-Seite), auch wenn das Studio eingeloggt ist", `${(mitSitzung.headers.get("location") || "").replace(STRIPE, "").slice(0, 30)} | ohne Zusatz: ${ohneZusatz.headers.get("location")}`);
  await p.route("**/api/portal/stripe-session", (r) => r.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "Stripe konnte nicht geladen werden. Bitte lade die Seite neu." }) }));
  await p.goto(`${BASE}/app.html#einrichtung`);
  const knopf = await p.waitForSelector("a:has-text('Einrichtung bei Stripe öffnen')", { timeout: 8000 }).catch(() => null);
  const href = knopf ? await knopf.getAttribute("href") : "";
  check(Boolean(knopf) && /gehostet=1/.test(href), "Baustein lädt nicht: Knopf „Einrichtung bei Stripe öffnen“ statt Sackgasse", href.slice(0, 60));
  if (knopf) await p.screenshot({ path: path.join(shots, "einrichtung-rueckfall-handy.png") });
  await p.unroute("**/api/portal/stripe-session");
  if (href) {
    await p.route("**/*", (r) => r.continue());
    await p.goto(href);
    await p.waitForURL(/\/onboard\//, { timeout: 8000 }).catch(() => {});
    check(/\/onboard\//.test(p.url()), "Knopf führt (trotz Login) zur Stripe-Seite, keine Schleife", p.url().replace(STRIPE, "").slice(0, 40));
  }
  await p.context().close();
  // Auch wenn der Baustein lädt: unter der eingebetteten Einrichtung steht ein Ausweg
  const p2 = await neueSeite({ width: 1280, height: 900 });
  await p2.context().addCookies([{ name: "tf_session", value: frisch.cookie.split("=").slice(1).join("="), url: BASE }]);
  await p2.goto(`${BASE}/app.html#einrichtung`);
  const hilfe = await p2.waitForSelector("#einr-hilfe a", { timeout: 8000 }).catch(() => null);
  const hh = hilfe ? await hilfe.getAttribute("href") : "";
  check(Boolean(hilfe) && /gehostet=1/.test(hh) && Boolean(await p2.$("#so-weiter")), "Eingebettete Einrichtung zeigt darunter immer „Einrichtung auf der Seite von Stripe öffnen“", hh.slice(0, 50));
  await p2.context().close();
  ST.haengt = frisch;
});

// =====================================================================================================
await abschnitt("4 Portal-Login per Login-Link (Mail, einmal verwendbar, abgelaufen)", async () => {
  const rl = await post("/api/login", { email: "risikofrei@betrieb.test" });
  const m = mailsAn("risikofrei@betrieb.test").filter((x) => /Login-Link/.test(x.subject)).at(-1);
  const tok = (m?.html.match(/token=([^"&<\s]+)/) || [])[1];
  check(rl.data.ok === true && Boolean(tok), "Login-Mail mit Link kommt an", m?.subject || "keine Mail");
  const g = await fetch(`${BASE}/api/auth?token=${tok}`, { redirect: "manual" });
  check(g.status === 200 && !g.headers.get("set-cookie"), "Link-Vorschau durch Mail-Scanner verbraucht den Link nicht", `HTTP ${g.status}`);
  const pr = await form("/api/auth", { token: tok, next: "/app.html" });
  const ck = cookieVon(pr);
  const por = await json("/api/portal", {}, ck);
  check([302, 303].includes(pr.status) && /tf_session/.test(ck) && por.status === 200 && por.data.studio?.email, "Login: Sitzung gesetzt, Portal lädt", `HTTP ${por.status}`);
  const zweit = await form("/api/auth", { token: tok, next: "/app.html" });
  check(/abgelaufen=1/.test(zweit.headers.get("location") || ""), "Link ein zweites Mal: „abgelaufen“ + Knopf für neuen Link", zweit.headers.get("location")?.slice(0, 40));
  const alt = auth.sign({ t: "login", sid: ST.rf.id, n: "abgelaufen-test", exp: Date.now() - 1000 });
  const ab = await form("/api/auth", { token: alt, next: "/app.html" });
  check(/abgelaufen=1&neu=/.test(ab.headers.get("location") || "") && !ab.headers.get("set-cookie"), "Zeitlich abgelaufener Link wird abgelehnt (keine Sitzung)", ab.headers.get("location")?.slice(0, 40));
  const neu = await post("/api/login", { neu: alt });
  check(neu.data.ok && neu.data.gesendet === true, "„Neuen Link schicken“ funktioniert mit abgelaufenem Link", JSON.stringify({ gesendet: neu.data.gesendet }));
  const fremd = await json("/api/portal", {}, "tf_session=x.y");
  check(fremd.status === 401, "Portal ohne gültige Sitzung: 401", `HTTP ${fremd.status}`);
});

// =====================================================================================================
await abschnitt("5 Go-live, Zahlungslink, Kunde zahlt (Karte + Klarna), Provision 10 %", async () => {
  const live = await admin(`studio/${ST.rf.id}/live`, { body: {} });
  check(live._status === 200 && live.status === "live", "Admin: Studio live schalten", `${live.status}`);
  check(Boolean(mailAnMit("risikofrei@betrieb.test", /live/)), "Mail „Tattoofin ist live“", "");
  const zlG = await post("/api/portal/zahlung", { betrag: "1500", kunde: "Lena Beispiel", email: "lena@kunde.test", beschreibung: "Rückenstück Drache", sitzungen: "3 Sitzungen" }, ST.rf.cookie);
  ST.zl1 = zlG.data.zahlung;
  check(zlG.status === 201 && /\/z\/zl_/.test(zlG.data.link) && /Klarna/.test(zlG.data.whatsappText), "Zahlungslink (Kurzlink /z/<id>) erstellt, WhatsApp-Text nennt Klarna", `${ST.zl1?.id}`);
  // Link-Vorschau in WhatsApp: Studio + Betrag, Klarna nur als Name, kein Kundenname
  const vorschau = await (await fetch(zlG.data.link, { headers: { "user-agent": "WhatsApp/2.24.21.80 A" } })).text();
  const og = (p) => (vorschau.match(new RegExp(`<meta property="${p}" content="([^"]*)"`)) || [])[1] || "";
  check(ST.rf.firma && og("og:title") === `${ST.rf.firma} · 1.500,00 €` && /Klarna verfügbar/.test(og("og:description")) && !/Raten|später|Kreditaufnahme/i.test(vorschau) && !/Lena/.test(vorschau) && /bild\.png\?v=/.test(og("og:image")),
    "WhatsApp-Vorschau des Links: „<Studio> · 1.500,00 €“, „Klarna verfügbar“ ohne Raten-Aussage, kein Kundenname, Vorschaubild", og("og:title") + " | " + og("og:description"));
  // Kunde öffnet den Link
  const pub = await json(`/api/pay?z=${ST.zl1.id}`);
  check(pub.status === 200 && pub.data.zahlung.betragCent === 150000 && pub.data.zahlung.zahlarten[0] === "card", "Kundenseite: Betrag stimmt, Karte steht zuerst", `${pub.data.zahlung?.zahlarten}`);
  const ohne = await post("/api/pay", { z: ST.zl1.id });
  check(ohne.status === 400, "Ohne Inhalts-Häkchen kein Checkout", `HTTP ${ohne.status}`);
  const start = await post("/api/pay", { z: ST.zl1.id, inhaltOk: true });
  check(start.status === 200 && /\/pay\/cs_/.test(start.data.url || ""), "Checkout-Sitzung gestartet (Weiterleitung zu Stripe)", (start.data.url || "").replace(STRIPE, ""));
  const cs = await lastSession();
  const pd = cs.payment_intent_data || {};
  check(pd.on_behalf_of === ST.rf.konto && pd.transfer_data?.destination === ST.rf.konto && Number(pd.application_fee_amount) === 15000, "Destination Charge: Ziel = Studio-Konto, Händler = Studio, Plattformgebühr 150,00 € (10 % von 1.500 €)", `fee=${pd.application_fee_amount}`);
  const pmt = [].concat(cs.payment_method_types);
  check(pmt[0] === "card" && pmt.includes("klarna") && !pmt.includes("sepa_debit"), "Zahlarten: Karte zuerst, Klarna, kein SEPA", pmt.join(","));
  check(cs.billing_address_collection === "required" && String(cs.phone_number_collection?.enabled) === "true" && cs.customer, "Klarna-Voraussetzungen: Rechnungsadresse + Telefon Pflicht, Kunde mit Name/E-Mail", `customer=${cs.customer}`);
  check(/Tattoo bei Betrieb Risikofrei/.test(cs.line_items[0].price_data.product_data.name) && Number(cs.line_items[0].quantity) === 1, "Artikelname für Klarna: „Tattoo bei <Studio> – <Motiv>“, Menge 1", cs.line_items[0].price_data.product_data.name);
  await stripeBezahlen(start.data.url, "klarna");
  const z1 = (await detail(ST.rf.id)).zahlungen.find((z) => z.id === ST.zl1.id);
  check(z1?.status === "bezahlt" && z1.zahlart === "klarna", "Kunde zahlt mit Klarna (Test): Zahlung bezahlt, Zahlart Klarna", `${z1?.status} ${z1?.zahlart} ${z1?.paymentIntentId}`);
  const st = await mockState();
  const pi = st.paymentIntents[z1.paymentIntentId];
  const transfer = Object.values(st.transfers || {}).find((t) => t.id === z1.transferId) || null;
  check(Boolean(pi) && Number(pi.application_fee_amount) === 15000 && pi.amount === 150000, "Provision: 150,00 € einbehalten → 1.350,00 € gehen an das Studio", `PI ${pi?.id} fee ${pi?.application_fee_amount} von ${pi?.amount}`);
  check(Boolean(mailAnMit("risikofrei@betrieb.test", /Zahlung eingegangen/)) && Boolean(mailAnMit("lena@kunde.test", /Danke für deine Zahlung/)), "Mails: Studio „Zahlung eingegangen“ + Kundin „Danke“", "");
  check(/1\.350,00/.test(mailAnMit("risikofrei@betrieb.test", /Zahlung eingegangen/)?.html || ""), "Studio-Mail nennt Auszahlungsbetrag 1.350 €", "");
  const doppelt = await post("/api/pay", { z: ST.zl1.id, inhaltOk: true });
  check(doppelt.status === 409, "Bezahlter Link kann nicht noch einmal bezahlt werden", `HTTP ${doppelt.status}`);

  // Rundungsfälle der Provision (Zahlseite des Studios, Betrag mit Cent)
  for (const [betrag, fee] of [["333,33", 3333], ["50", 500], ["1234,56", 12346], ["19999,99", 200000]]) {
    const z = await post("/api/portal/zahlung", { betrag, kunde: "Rundung", email: "r@kunde.test", beschreibung: "Test" }, ST.rf.cookie);
    if (z.status !== 201) { check(false, `Betrag ${betrag} €: Zahlungslink`, `HTTP ${z.status} ${JSON.stringify(z.data).slice(0, 80)}`); continue; }
    await post("/api/pay", { z: z.data.zahlung.id, inhaltOk: true });
    const c = await lastSession();
    check(Number(c.payment_intent_data.application_fee_amount) === fee, `Provision bei ${betrag} €: ${(fee / 100).toFixed(2)} € (10 %, gerundet)`, `fee=${c.payment_intent_data.application_fee_amount}`);
  }
  const zuTief = await post("/api/portal/zahlung", { betrag: "49,99", kunde: "x" }, ST.rf.cookie);
  const zuHoch = await post("/api/portal/zahlung", { betrag: "20000,01", kunde: "x" }, ST.rf.cookie);
  check(zuTief.status === 400 && zuHoch.status === 400, "Betragsgrenzen 50 € bis 20.000 €", `${zuTief.status}/${zuHoch.status}`);
  // Studio ohne Freigabe kann nicht kassieren
  const sdr = await anmelden("risikofrei", "ohne-konto@betrieb.test", "Ohne Konto");
  const zOhne = await post("/api/portal/zahlung", { betrag: "100", kunde: "x" }, sdr.cookie);
  check(zOhne.status === 409, "Studio ohne freigegebenes Stripe-Konto: kein Zahlungslink", `HTTP ${zOhne.status}`);
  ST.ohneKonto = sdr;
});

// =====================================================================================================
await abschnitt("6 Kunde zahlt mit Karte, Zahlseite des Studios (QR) und Pakete Monatlich/Einmal ohne Provision", async () => {
  const zs = await post("/api/pay", { s: ST.rf.s?.slug || (await detail(ST.rf.id)).studio.slug, betrag: "300", kunde: "Tom", email: "tom@kunde.test", beschreibung: "Unterarm", inhaltOk: true });
  check(zs.status === 200 && /\/pay\//.test(zs.data.url || ""), "Zahlseite des Studios: Checkout gestartet", (zs.data.url || "").replace(STRIPE, ""));
  await stripeBezahlen(zs.data.url, "card");
  const dz = await detail(ST.rf.id);
  const zt = dz.zahlungen.find((z) => z.kunde === "Tom");
  check(zt?.status === "bezahlt" && zt.zahlart === "card" && zt.gebuehrBruttoCent === 3000, "Zahlseite: Kartenzahlung bezahlt, Provision 30,00 €", `${zt?.status} ${zt?.zahlart} ${zt?.gebuehrBruttoCent}`);
  for (const k of ["mo", "ei"]) {
    const sl = (await detail(ST[k].id)).studio.slug;
    const live = await admin(`studio/${ST[k].id}/live`, { body: {} });
    const z = await post("/api/portal/zahlung", { betrag: "800", kunde: "Direkt " + k, email: `d${k}@kunde.test`, beschreibung: "Test" }, ST[k].cookie);
    await post("/api/pay", { z: z.data.zahlung?.id, inhaltOk: true });
    const c = await lastSession();
    check(live.status === "live" && c.account === ST[k].konto && !c.payment_intent_data?.application_fee_amount && !c.payment_intent_data?.transfer_data, `Paket ${k === "mo" ? "Monatlich" : "Einmalzahlung"}: Zahlung direkt auf dem Studio-Konto, keine Provision`, `account=${c.account}`);
    await stripeBezahlen(c.url, "card");
    const zz = (await detail(ST[k].id)).zahlungen.find((x) => x.id === z.data.zahlung.id);
    check(zz?.status === "bezahlt" && !zz.gebuehrBruttoCent, `Paket ${k === "mo" ? "Monatlich" : "Einmalzahlung"}: Zahlung bezahlt, 0 % Tattoofin-Anteil`, `${zz?.status}`);
    void sl;
  }
});

// =====================================================================================================
await abschnitt("7 Anzahlung und No-Show", async () => {
  const z = await post("/api/portal/zahlung", { art: "anzahlung", betrag: "100", kunde: "Nora Nichtda", email: "nora@kunde.test", beschreibung: "Termin Freitag" }, ST.rf.cookie);
  const id = z.data.zahlung?.id;
  const pub = await json(`/api/pay?z=${id}`);
  check(z.status === 201 && pub.data.zahlung.zahlarten[0] === "card" && /Anzahlung/.test(z.data.whatsappText) && !/Klarna/.test(z.data.whatsappText.replace(/Klarna ist/, "")), "Anzahlungslink: Karte zuerst, WhatsApp-Text ohne Klarna-Werbung", `${pub.data.zahlung?.zahlarten}`);
  const ohneBed = await post("/api/pay", { z: id, inhaltOk: true });
  check(ohneBed.status === 400, "Anzahlung nur mit bestätigten Anzahlungsbedingungen", `HTTP ${ohneBed.status}`);
  const s2 = await post("/api/pay", { z: id, inhaltOk: true, bedingungen: true });
  await stripeBezahlen(s2.data.url, "card");
  const d = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === id);
  check(d?.status === "bezahlt" && d.bedingungen?.text?.includes("48 Stunden") && d.kundeBestaetigt?.am, "Anzahlung bezahlt; Bedingungen (48-Stunden-Regel) mit Zeitstempel als Beleg gespeichert", `${d?.status} ${d?.kundeBestaetigt?.am}`);
  // No-Show: Kunde erscheint nicht → das Studio behält die Anzahlung. System darf nichts erstatten oder zurückholen.
  const vorher = JSON.stringify((await mockState()).paymentIntents[d.paymentIntentId]);
  await wait(300);
  const nach = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === id);
  check(nach.status === "bezahlt" && !nach.erstattetCent && JSON.stringify((await mockState()).paymentIntents[d.paymentIntentId]) === vorher, "No-Show: Anzahlung bleibt beim Studio (keine automatische Erstattung), Provision bleibt 10 €", `${nach.status} fee=${nach.gebuehrBruttoCent}`);
  // Absage mehr als 48 h vorher, Kunde will keinen neuen Termin: Studio erstattet 60 € per Portal (Teilbetrag)
  const re = await post(`/api/portal/erstattung/${id}`, { betrag: "60" }, ST.rf.cookie);
  await wait(300);
  const dr = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === id);
  const stN = await mockState();
  check(re.status === 200 && dr.erstattetCent === 6000 && dr.status === "bezahlt", "Absage ≥ 48 h: Teil-Erstattung 60 € über das Portal (Rest bleibt beim Studio)", `${re.status} erstattet=${dr.erstattetCent}`);
  check(dr.gebuehrErstattetCent > 0 && dr.gebuehrErstattetCent <= 600, "Provision wird anteilig zurückgegeben (abzüglich nicht erstatteter Stripe-Gebühr)", `Provision zurück ${dr.gebuehrErstattetCent} ct`);
  const refund = stN.refunds?.at?.(-1) || Object.values(stN.refunds || {}).at(-1);
  check(!refund || refund.reverse_transfer === true || refund.reverse_transfer === "true", "Erstattung holt den Betrag vom Studio-Konto zurück (reverse_transfer)", JSON.stringify(refund || {}).slice(0, 100));
  const noch = await post(`/api/portal/erstattung/${id}`, { betrag: "50" }, ST.rf.cookie);
  check(noch.status === 400, "Mehr erstatten als der Restbetrag (40 €) wird abgelehnt", `HTTP ${noch.status}`);
  const restRe = await post(`/api/portal/erstattung/${id}`, { betrag: "40" }, ST.rf.cookie);
  await wait(300);
  const dv = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === id);
  check(restRe.status === 200 && dv.status === "erstattet" && dv.erstattetCent === 10000, "Vollständig erstattet → Status „erstattet“", `${dv.status}`);
});

// =====================================================================================================
await abschnitt("8 Fehlerfälle: abgebrochene Zahlung, Klarna lehnt ab, abgelaufen, storniert, Dublette", async () => {
  const neu = async (betrag, name) => (await post("/api/portal/zahlung", { betrag, kunde: name, email: `${name.toLowerCase()}@kunde.test`, beschreibung: "Fehlerfall" }, ST.rf.cookie)).data.zahlung;
  // a) Kunde bricht im Checkout ab
  const a = await neu("700", "Abbruch");
  const sa = await post("/api/pay", { z: a.id, inhaltOk: true });
  const ab = await json(`/api/pay?z=${a.id}&abbruch=1`);
  const da = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === a.id);
  check(ab.status === 200 && da.status === "offen" && ab.data.klarnaAbgelehnt === false, "Kunde bricht im Checkout ab: Link bleibt offen, keine Fehlermeldung an das Studio", `${da.status}`);
  const b2 = await post("/api/pay", { z: a.id, inhaltOk: true });
  check(b2.status === 200 && b2.data.url && b2.data.url !== sa.data.url, "Nach dem Abbruch ist der Link erneut bezahlbar (neue Sitzung)", (b2.data.url || "").slice(-12));
  // b) Klarna lehnt ab
  const b = await neu("900", "Klarnanein");
  const sb = await post("/api/pay", { z: b.id, inhaltOk: true });
  await stripeBezahlen(sb.data.url, "klarna-abgelehnt");
  const mailsVor = mailsAn("risikofrei@betrieb.test").filter((m) => /Klarna hat/.test(m.subject)).length;
  const kb = await json(`/api/pay?z=${b.id}&abbruch=1`);
  const kb2 = await json(`/api/pay?z=${b.id}&abbruch=1`);
  const mailsNach = mailsAn("risikofrei@betrieb.test").filter((m) => /Klarna hat/.test(m.subject)).length;
  check(kb.data.klarnaAbgelehnt === true && mailsNach === mailsVor + 1 && kb2.data.klarnaAbgelehnt === true, "Klarna lehnt ab: Kunde sieht Auswege, Studio bekommt genau 1 Mail (nicht bei jedem Neuladen)", `Mails ${mailsVor}→${mailsNach}`);
  const kb3 = await post("/api/pay", { z: b.id, inhaltOk: true, ausweich: "karte" });
  const cK = await lastSession();
  check(kb3.status === 200 && [].concat(cK.payment_method_types).join() === "card", "Ausweg „Mit Karte zahlen“: gleicher Betrag, nur Karte", [].concat(cK.payment_method_types).join());
  await stripeBezahlen(kb3.data.url, "card");
  check((await detail(ST.rf.id)).zahlungen.find((x) => x.id === b.id)?.status === "bezahlt", "… und die Kartenzahlung geht durch", "");
  // c) Stripe-Sitzung läuft ab
  const c = await neu("650", "Ablauf");
  const sc = await post("/api/pay", { z: c.id, inhaltOk: true });
  const csId = sc.data.url.split("/pay/")[1];
  await fetch(`${STRIPE}/v1/checkout/sessions/${csId}/expire`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" });
  await wait(300);
  const dc = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === c.id);
  check(dc.status === "offen", "Abgelaufene Stripe-Sitzung: Zahlungslink bleibt gültig (offen)", dc.status);
  const c2 = await post("/api/pay", { z: c.id, inhaltOk: true });
  check(c2.status === 200 && c2.data.url, "… und kann mit neuer Sitzung bezahlt werden", "");
  // Zahlseite: Sitzung abgelaufen → abgebrochen
  const zs = await post("/api/pay", { s: (await detail(ST.rf.id)).studio.slug, betrag: "120", kunde: "Seite", email: "s@kunde.test", inhaltOk: true });
  await fetch(`${STRIPE}/v1/checkout/sessions/${zs.data.url.split("/pay/")[1]}/expire`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" });
  await wait(300);
  check((await detail(ST.rf.id)).zahlungen.find((x) => x.kunde === "Seite")?.status === "abgebrochen", "Zahlseite: abgelaufene Sitzung → Eintrag „abgebrochen“", "");
  // d) Storno und gültigkeit
  const d = await neu("500", "Storno");
  const del = await json(`/api/portal/zahlung/${d.id}`, { method: "DELETE" }, ST.rf.cookie);
  const nachStorno = await post("/api/pay", { z: d.id, inhaltOk: true });
  check(del.status === 200 && nachStorno.status === 410, "Stornierter Zahlungslink: Kunde bekommt klare Meldung (410)", `${del.status}/${nachStorno.status} ${nachStorno.data.error?.slice(0, 50)}`);
  const unbekannt = await json("/api/pay?z=zl_gibtsnicht");
  check(unbekannt.status === 404, "Unbekannter Zahlungslink: 404", `HTTP ${unbekannt.status}`);
  // e) Vertrag beendet → kann nicht mehr kassieren
  const e = await neu("400", "Beendet");
  const sBeendet = await studioPer("risikofrei@betrieb.test");
  const blobS = blob("studio/" + sBeendet.id);
  setBlob("studio/" + sBeendet.id, { ...blobS, status: "beendet" });
  const nachEnde = await post("/api/pay", { z: e.id, inhaltOk: true });
  check(nachEnde.status === 409, "Vertrag beendet: Zahlungslink startet keine Zahlung mehr (409)", `HTTP ${nachEnde.status} ${nachEnde.data.error?.slice(0, 60)}`);
  setBlob("studio/" + sBeendet.id, blobS);
  // f) Dublette Anmeldung, falsche Eingaben
  const dub = await post("/api/signup", { ...DATEN("risikofrei@betrieb.test", "Doppelt"), paket: "risikofrei" });
  const leer = await post("/api/signup", { paket: "risikofrei", email: "x@y.de" });
  const ohneAv = await post("/api/signup", { ...DATEN("unvertraglich@betrieb.test", "X"), paket: "risikofrei", akzeptiert: { vertrag: true } });
  check(dub.status === 409 && leer.status === 400 && ohneAv.status === 400, "Anmeldung: Dublette (409), leere Angaben (400), ohne AVV-Häkchen (400)", `${dub.status}/${leer.status}/${ohneAv.status}`);
  // g) Webhook doppelt zugestellt: nichts doppelt
  const zahlungenVor = (await detail(ST.rf.id)).zahlungen.filter((x) => x.status === "bezahlt").length;
  const mailsVorW = mailsAn("risikofrei@betrieb.test").length;
  const evt = JSON.stringify({ id: "evt_doppelt_1", type: "checkout.session.completed", data: { object: { id: "cs_gibtsnicht", mode: "payment", metadata: { tattoofinZahlung: a.id } } } });
  const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
  const w1 = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "checkout.session.completed", { id: "cs_x", mode: "payment", payment_status: "unpaid", metadata: {} });
  const w2 = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "unbekannt.ereignis", { id: "x" });
  check(w1 === 200 && w2 === 200 && (await detail(ST.rf.id)).zahlungen.filter((x) => x.status === "bezahlt").length === zahlungenVor && mailsAn("risikofrei@betrieb.test").length === mailsVorW, "Fremde/unbekannte Webhook-Ereignisse ändern nichts und werfen keinen Fehler", `${w1}/${w2}`);
  void evt;
  // h) Webhook ohne Signatur
  const wk = await fetch(`${BASE}/api/stripe-webhook`, { method: "POST", headers: { "stripe-signature": "t=1,v1=abc" }, body: "{}" });
  check(wk.status === 400, "Webhook mit falscher Signatur: 400", `HTTP ${wk.status}`);
});

// =====================================================================================================
await abschnitt("8b Klarna beim Studio-Konto nicht aktiviert: Kasse fällt auf Karte zurück", async () => {
  // Einmalzahlung/Monatlich/Einladung = eigenes Standard-Konto: Klarna muss das Studio selbst aktivieren. Fehlt es, darf die Kasse nicht scheitern.
  await mock(`ohne-klarna/${ST.mo.konto}`);
  const z = (await post("/api/portal/zahlung", { betrag: "1000", kunde: "OhneKlarna", email: "ok@kunde.test", beschreibung: "Test" }, ST.mo.cookie)).data.zahlung;
  const adminVor = mails().filter((m) => m.to === "admin@betrieb.test" && /Klarna beim Studio-Konto nicht aktiviert/.test(m.subject)).length;
  const s = await post("/api/pay", { z: z.id, inhaltOk: true });
  const c = await lastSession();
  check(s.status === 200 && s.data.url && [].concat(c.payment_method_types).join() === "card", "Klarna nicht aktiviert: Kunde kommt trotzdem zur Kasse (nur Karte), kein Fehler", `HTTP ${s.status} ${[].concat(c.payment_method_types).join()}`);
  await stripeBezahlen(s.data.url, "card");
  check((await detail(ST.mo.id)).zahlungen.find((x) => x.id === z.id)?.status === "bezahlt", "… und die Kartenzahlung wird verbucht", "");
  const adminNach = mails().filter((m) => m.to === "admin@betrieb.test" && /Klarna beim Studio-Konto nicht aktiviert/.test(m.subject)).length;
  check(adminNach === adminVor + 1, "Admin bekommt einen Hinweis (höchstens 1× pro Tag und Studio)", `${adminVor}→${adminNach}`);
  const z2 = (await post("/api/portal/zahlung", { betrag: "900", kunde: "OhneKlarna2", email: "ok2@kunde.test", beschreibung: "Test" }, ST.mo.cookie)).data.zahlung;
  await post("/api/pay", { z: z2.id, inhaltOk: true });
  check(mails().filter((m) => m.to === "admin@betrieb.test" && /Klarna beim Studio-Konto nicht aktiviert/.test(m.subject)).length === adminNach, "Kein zweiter Hinweis am selben Tag", "");
  // Eingebettetes Bezahlfeld (Notschalter/Zukunft): gleicher Rückfall
  process.env.TF_BEZAHLFELD = "an";
  const z3 = (await post("/api/portal/zahlung", { betrag: "800", kunde: "OhneKlarna3", email: "ok3@kunde.test", beschreibung: "Test" }, ST.mo.cookie)).data.zahlung;
  const bf = await post("/api/pay", { z: z3.id, inhaltOk: true });
  process.env.TF_BEZAHLFELD = "aus";
  const piId = (await detail(ST.mo.id)).zahlungen.find((x) => x.id === z3.id)?.paymentIntentId;
  const pi = (await mockState()).paymentIntents[piId];
  check(bf.status === 200 && bf.data.clientSecret && pi && [].concat(pi.payment_method_types).join() === "card", "Bezahlfeld: ebenfalls Rückfall auf Karte", `HTTP ${bf.status} ${[].concat(pi?.payment_method_types || []).join()}`);
});

// =====================================================================================================
await abschnitt("8c Webhook kommt nicht an: bezahlt wird trotzdem verbucht", async () => {
  const neu = async (betrag, name) => (await post("/api/portal/zahlung", { betrag, kunde: name, email: `${name.toLowerCase()}@kunde.test`, beschreibung: "Webhook-Ausfall" }, ST.rf.cookie)).data.zahlung;
  await mock("webhooks"); // Stripe-Nachbau sendet ab jetzt KEINE Webhooks mehr
  const a = await neu("710", "Rueckkehr");
  const sa = await post("/api/pay", { z: a.id, inhaltOk: true });
  await stripeBezahlen(sa.data.url, "card");
  const mailsVor = mailsAn("risikofrei@betrieb.test").length;
  let da = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === a.id);
  check(da.status === "offen", "Ohne Webhook bleibt der Link zunächst „offen“ (Ausgangslage des Ausfalls)", da.status);
  const rueck = await json(`/api/pay?z=${a.id}&abgleich=1`);
  da = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === a.id);
  check(rueck.data.zahlung.status === "bezahlt" && da.status === "bezahlt" && da.zahlart === "card" && da.gebuehrBruttoCent === 7100, "Kunde kommt auf /bezahlt.html zurück → Status wird bei Stripe nachgesehen, Zahlung bezahlt (Provision 71,00 €)", `${da.status} ${da.zahlart}`);
  check(mailsAn("risikofrei@betrieb.test").length === mailsVor + 1 && Boolean(mailAnMit("rueckkehr@kunde.test", /Danke/)), "Studio-Mail und Kunden-Bestätigung gehen trotz fehlendem Webhook raus (genau einmal)", `${mailsAn("risikofrei@betrieb.test").length - mailsVor}`);
  await json(`/api/pay?z=${a.id}&abgleich=1`);
  check(mailsAn("risikofrei@betrieb.test").length === mailsVor + 1, "Zweiter Abgleich (Seite neu geladen) verbucht nichts doppelt", "");
  // Kunde schließt den Tab nach dem Bezahlen (kommt nie zurück): die täglichen Jobs tragen die Zahlung nach
  const b = await neu("820", "Tabzu");
  const sb = await post("/api/pay", { z: b.id, inhaltOk: true });
  await stripeBezahlen(sb.data.url, "klarna");
  const c = await neu("430", "Nichtbezahlt");
  await post("/api/pay", { z: c.id, inhaltOk: true });
  const jobs = await admin("jobs", { body: {} });
  const db = (await detail(ST.rf.id)).zahlungen;
  check(db.find((x) => x.id === b.id)?.status === "bezahlt" && db.find((x) => x.id === b.id)?.zahlart === "klarna", "Tägliche Jobs: bezahlt, aber ohne Webhook/Rückkehr → nachgetragen (Klarna)", `${db.find((x) => x.id === b.id)?.status}`);
  check(db.find((x) => x.id === c.id)?.status === "offen", "… nicht bezahlte Links bleiben offen", db.find((x) => x.id === c.id)?.status);
  await mock("webhooks?an=1");
  const stZ = await post("/api/pay", { z: c.id, inhaltOk: true });
  await stripeBezahlen(stZ.data.url, "card");
  check((await detail(ST.rf.id)).zahlungen.find((x) => x.id === c.id)?.status === "bezahlt", "Webhooks wieder an: normaler Ablauf funktioniert weiter", "");
  void jobs;
});

// =====================================================================================================
await abschnitt("9 Rückbuchung (Dispute)", async () => {
  const z = (await post("/api/portal/zahlung", { betrag: "600", kunde: "Streit", email: "streit@kunde.test", beschreibung: "Dispute" }, ST.rf.cookie)).data.zahlung;
  const s = await post("/api/pay", { z: z.id, inhaltOk: true });
  await stripeBezahlen(s.data.url, "card");
  const pi = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === z.id).paymentIntentId;
  await mock(`dispute/${pi}?status=lost`);
  await wait(500);
  const d = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === z.id);
  check(d.status === "rueckgebucht" && d.rueckbuchung?.zurueckgeholtCent === 60000 - 6000 + 2000, "Rückbuchung verloren: Studio-Anteil (600 − 60 + 20 Gebühr = 560 €) zurückgeholt, Provision entfällt", `${d.status} ${d.rueckbuchung?.zurueckgeholtCent}`);
  check(Boolean(mailAnMit("risikofrei@betrieb.test", /Rückbuchung/)) && Boolean(mails().find((m) => m.to === "admin@betrieb.test" && /Rückbuchung/.test(m.subject))), "Mails: Studio (Belege) + Admin", "");
  const nachErstatt = await post(`/api/portal/erstattung/${z.id}`, { betrag: "10" }, ST.rf.cookie);
  check(nachErstatt.status === 400, "Zurückgebuchte Zahlung kann nicht erstattet werden", `HTTP ${nachErstatt.status}`);
});

// =====================================================================================================
await abschnitt("10 Monatsrechnung (Provision) und Abo-Ereignisse", async () => {
  const monat = new Date().toISOString().slice(0, 7);
  const probe = await admin("abrechnung", { body: { monat, dryRun: true } });
  const zeilenRf = (Array.isArray(probe) ? probe : probe.ergebnis || probe.studios || []).find?.((x) => /Risikofrei/.test(x.firma || ""));
  check(probe._status === 200, "Monatsabrechnung als Probelauf (nichts wird erstellt)", `HTTP ${probe._status} ${JSON.stringify(probe).slice(0, 120)}`);
  const echt = await admin("abrechnung", { body: { monat, dryRun: false } });
  const dd = await detail(ST.rf.id);
  const ab = dd.abrechnungen?.find((a) => a.monat === monat);
  const erwartet = dd.zahlungen.filter((z) => ["bezahlt", "erstattet"].includes(z.status)).reduce((a, z) => a + (z.gebuehrBruttoCent - (z.gebuehrErstattetCent || 0)), 0);
  check(echt._status === 200 && Boolean(ab) && ab.provisionBruttoCent === erwartet, "Echte Monatsrechnung: Provision brutto = Summe der einbehaltenen Provisionen (ohne zurückgebuchte)", `${ab?.provisionBruttoCent} ct erwartet ${erwartet} ct`);
  const inv = Object.values((await mockState()).invoices).find((i) => i.customer === (dd.studio.stripe.customerId));
  check(Boolean(inv) && inv.paid_out_of_band === true && Boolean(mailAnMit("risikofrei@betrieb.test", /Abrechnung/)), "Rechnung in Stripe als bereits bezahlt markiert, Mail „Abrechnung“ an Studio", `${inv?.id} ${inv?.status}`);
  const nochmal = await admin("abrechnung", { body: { monat, dryRun: false } });
  check((await detail(ST.rf.id)).abrechnungen.filter((a) => a.monat === monat).length === 1, "Keine doppelte Abrechnung desselben Monats", "");
  // Studio ohne Zahlungen bekommt keine Rechnung
  check(!(await detail(ST.hosted.id)).abrechnungen?.some((a) => a.provisionBruttoCent > 0), "Studio ohne Umsatz: keine Rechnung über 0 €", "");
  void nochmal;

  // Abo (Monatlich): Folgerechnung bezahlt / fehlgeschlagen / Abo beendet
  const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
  const dmo = await detail(ST.mo.id);
  const subId = dmo.studio.stripe.subscriptionId;
  const w1 = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.payment_failed", { id: "in_fail_1", customer: dmo.studio.stripe.customerId, number: "TEST-FAIL", amount_due: 5831, hosted_invoice_url: "https://example.test/i", metadata: { studioId: ST.mo.id } });
  check(w1 === 200 && Boolean(mailAnMit("monatlich@betrieb.test", /fehlgeschlagen/)) && Boolean(mails().find((m) => m.to === "admin@betrieb.test" && /Zahlung fehlgeschlagen/.test(m.subject))), "Abo: Folgerechnung fehlgeschlagen → Mail an Studio + Admin", `${w1}`);
  const w2 = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "customer.subscription.deleted", { id: subId, customer: dmo.studio.stripe.customerId, metadata: { studioId: ST.mo.id }, cancellation_details: { reason: "payment_failed" } });
  const dm2 = await detail(ST.mo.id);
  check(w2 === 200 && Boolean(dm2.studio.stripe.aboBeendetAm) && Boolean(mails().find((m) => m.to === "admin@betrieb.test" && /Abo Monatlich von Stripe beendet/.test(m.subject))), "Abo von Stripe beendet (ohne Kündigung) → Admin wird gewarnt", `${dm2.studio.stripe.aboBeendetAm?.slice(0, 16)}`);
  // Abo-Sperre (30.11.2026): Die Rechnung oben hat kein Abo (→ keine Sperre), das unbezahlt beendete Abo sperrt. Für die folgenden Abschnitte,
  // die dieses Studio weiter nutzen, schaltet der Admin es von Hand frei (Abschnitt 22 prüft die Sperre vollständig).
  check(dm2.studio.aboSperre?.grund === "abo_beendet" && (await json("/api/portal", {}, ST.mo.cookie)).status === 403, "Abo-Sperre: unbezahlt beendetes Abo sperrt das Studio (Grund abo_beendet), die Rechnung ohne Abo nicht", JSON.stringify(dm2.studio.aboSperre || {}).slice(0, 120));
  const frei = await admin(`studio/${ST.mo.id}/abo-freischalten`, { body: { grund: "Test: weiter mit den Abläufen" } });
  check(frei._status === 200 && frei.aboGesperrt === false && (await json("/api/portal", {}, ST.mo.cookie)).status === 200, "Admin schaltet von Hand frei → Studio-Bereich wieder offen", "");
});

// =====================================================================================================
await abschnitt("11 QR-Aufsteller eingestellt (410, keine Bestellung) und Geschenk-Einladung", async () => {
  // Den QR-Aufsteller aus Holz gibt es seit 15.11.2026 nicht mehr: kein Kauf, kein Anfordern, kein Checkout, keine Admin-Mail
  const sessVor = (await sessions()).length, mailVor = mails().filter((m) => m.to === "admin@betrieb.test").length;
  const kaufen = await post("/api/portal/aufsteller", { holz: "hell", variante: "name", kaufen: true }, ST.rf.cookie);
  const anf = await post("/api/portal/aufsteller", { holz: "dunkel", variante: "name", anfordern: true }, ST.mo.cookie);
  const best = await post("/api/portal/aufsteller", { bestellen: true }, ST.ei.cookie);
  const pruef = await post("/api/portal/aufsteller-pruefen", { cs: "cs_test_x" }, ST.mo.cookie);
  const herst = await json(`/api/aufsteller?s=${(await detail(ST.mo.id)).studio.slug}`, {}, ST.mo.cookie);
  check([kaufen, anf, best, pruef, herst].every((x) => x.status === 410 && x.data.code === "aufsteller_entfallen" && /gibt es nicht mehr/.test(x.data.error || "")), "Aufsteller kaufen (Risikofrei), anfordern (Monatlich), bestellen (Einmalzahlung), prüfen, Hersteller-Daten → 410 aufsteller_entfallen", [kaufen, anf, best, pruef, herst].map((x) => x.status).join(","));
  check((await sessions()).length === sessVor && mails().filter((m) => m.to === "admin@betrieb.test").length === mailVor && !mails().some((m) => /QR-Aufsteller bestellen/.test(m.subject)), "Kein Stripe-Checkout, keine Admin-Mail „QR-Aufsteller bestellen“", `${(await sessions()).length - sessVor}`);
  const seite = await fetch(BASE + "/aufsteller.html"), vorlage = await fetch(BASE + "/druck/kunden/22-thekenaufsteller-a5.html");
  check(seite.status === 404 && vorlage.status === 404, "Hersteller-Seite und Druckvorlage Thekenaufsteller gibt es nicht mehr (404)", `${seite.status}/${vorlage.status}`);

  // Geschenk-Einladung
  const einNeu = await admin("einladen", { body: { email: "gast0@betrieb.test", firma: "Gast Null", senden: false } });
  check(einNeu._status === 410 && /Neue Einladungen/.test(einNeu.error || "") && !mailAnMit("gast0@betrieb.test", /Einladung/), "Neue Einladung abgeschaltet (410), keine Mail", `HTTP ${einNeu._status}`);
  const ein = await altEinladung({ email: "gast@betrieb.test", firma: "Gast Studio", bezeichnung: "Partner – nur Zahlungsgebühren" });
  check(ein._status === 200 && /geschenk=/.test(ein.link || "") && ein.gesendet === false && !mailAnMit("gast@betrieb.test", /Einladung/), "Einladung erzeugt (ohne Versand, wenn gewünscht)", (ein.link || "").slice(0, 60));
  const code = (ein.link || "").split("geschenk=")[1];
  const falsch = await post("/api/signup", { ...DATEN("anderer@betrieb.test", "Gast Studio"), geschenk: code });
  check(falsch.status === 400 && /gilt für/.test(falsch.data.error || ""), "Einladung gilt nur für die eingeladene Adresse", falsch.data.error?.slice(0, 50));
  const richtig = await post("/api/signup", { ...DATEN("gast@betrieb.test", "Gast Studio"), geschenk: code });
  const sg = await studioPer("gast@betrieb.test");
  check(richtig.status === 200 && sg?.modell === "kauf" && sg.provisionProzent === 0 && /Partner/.test(sg.paket), "Anmeldung mit Einladung: eigenes Konto, 0 € und 0 %, Name der Sonderkondition", `${sg?.paket}`);
  const nochmal = await post("/api/signup", { ...DATEN("gast@betrieb.test", "Gast Studio"), geschenk: code });
  check(nochmal.status === 400, "Einladungscode nur einmal benutzbar", `HTTP ${nochmal.status}`);
  const gk = cookieVon(richtig);
  const eg = await einrichten(sg.id, gk);
  const dg = await detail(sg.id);
  check(dg.studio.stripe.kontoTyp === "standard" && dg.studio.stripe.chargesEnabled, "Einladung: Standard-Konto freigegeben", eg.konto);
  ST.gast = { ...sg, cookie: gk, konto: eg.konto };
});

// =====================================================================================================
await abschnitt("11b Sonderzeichen und Angriffsversuche in Studio- und Kundenangaben", async () => {
  const boese = `Böse <img src=x onerror=alert(1)> "Ink" & Co`;
  const r = await anmelden("risikofrei", "boese@betrieb.test", boese);
  const welcome = mailAnMit("boese@betrieb.test", /Willkommen/);
  const adminM = mails().find((m) => m.to === "admin@betrieb.test" && /Neuer Abschluss/.test(m.subject) && /Böse/.test(m.subject + m.html));
  check(r.r.status === 200 && welcome && !/<img src=x/.test(welcome.html) && /&lt;img/.test(welcome.html), "Studioname mit HTML wird in der Willkommens-Mail entschärft", "");
  check(adminM && !/<img src=x/.test(adminM.html), "… auch in der Admin-Mail", "");
  const sl = (await studioPer("boese@betrieb.test")).slug;
  check(/^[a-z0-9-]+$/.test(sl), "Adresse der Zahlseite (Slug) enthält nur sichere Zeichen", sl);
  const p = await neueSeite({ width: 1280, height: 900 });
  let dialog = false; p.on("dialog", (d) => { dialog = true; d.dismiss(); });
  await p.goto(`${BASE}/zahlen/${sl}`);
  await wait(800);
  check(!dialog && !(await p.$("img[src=x]")), "Zahlseite führt keinen eingeschleusten Code aus", "");
  await p.context().close();
  // Kundenname/Beschreibung mit HTML im Zahlungslink und in den Mails
  const z = await post("/api/portal/zahlung", { betrag: "100", kunde: "<b>Fett</b>", email: "x@kunde.test", beschreibung: "<script>alert(1)</script>" }, ST.rf.cookie);
  await post("/api/pay", { z: z.data.zahlung.id, inhaltOk: true });
  const cs = await lastSession();
  check(/Tattoo bei/.test(cs.line_items[0].price_data.product_data.name) && cs.line_items[0].price_data.product_data.name.length <= 200, "Checkout-Artikelname begrenzt auf 200 Zeichen", `${cs.line_items[0].price_data.product_data.name.length}`);
  // SQL-/Pfad-artige IDs und fremde Studios
  const fremd = await json("/api/pay?z=../../etc/passwd");
  const fremdS = await json("/api/pay?s=" + encodeURIComponent("../../x"));
  check(fremd.status === 404 && fremdS.status === 404, "Manipulierte Link-/Studio-IDs → 404", `${fremd.status}/${fremdS.status}`);
  const noAdmin = await fetch(`${BASE}/api/admin/studios`, { headers: { Authorization: "Bearer " } });
  const noAdmin2 = await fetch(`${BASE}/api/admin/studios`, { headers: { Authorization: "Bearer admin1" } });
  check(noAdmin.status === 401 && noAdmin2.status === 401, "Admin: leeres/abweichendes Token abgelehnt", `${noAdmin.status}/${noAdmin2.status}`);
});

// =====================================================================================================
await abschnitt("12 Admin-Funktionen", async () => {
  const nur = await fetch(`${BASE}/api/admin/studios`);
  check(nur.status === 401, "Admin ohne Token: 401", `HTTP ${nur.status}`);
  const liste = await studios();
  check(Array.isArray(liste) && liste.length >= 5 && liste.every((s) => s.id && s.paket !== undefined), "Admin: Studio-Liste mit Paket, Status, Stripe-Stand", `${liste.length} Studios`);
  const rf = liste.find((s) => s.id === ST.rf.id);
  check(rf.zahlungen >= 3 && rf.umsatzCent > 0 && rf.provisionNettoCent > 0 && rf.stripe === "freigegeben", "Admin: Umsatz und Provision je Studio berechnet", `Umsatz ${rf.umsatzCent / 100} €, Provision netto ${rf.provisionNettoCent / 100} €`);
  const pat = await adminPatch(`studio/${ST.rf.id}`, { notiz: "Test-Notiz", strasse: "Neue Str. 5", plz: "96050", ort: "Bamberg", website: "https://example.test" });
  check(pat.notiz === "Test-Notiz" && pat.strasse === "Neue Str. 5", "Admin: Notiz und Anschrift korrigieren", pat.strasse);
  const konto = await admin(`studio/${ST.rf.id}/konto`, { body: {} });
  check(konto._status === 200 && konto.nachher?.freigegeben === true && konto.faehigkeiten, "Admin: Stripe-Status abgleichen (Fähigkeiten Karte/Klarna sichtbar)", JSON.stringify(konto.faehigkeiten).slice(0, 80));
  const ka = await admin("konten-abgleichen", { body: {} });
  check(ka._status === 200 && ka.length >= 4 && ka.every((x) => !x.fehler), "Admin: alle Konten abgleichen ohne Fehler", `${ka.length} Konten`);
  const ll = await admin(`studio/${ST.rf.id}/login-link`, { body: {} });
  check(/\/api\/auth\?token=/.test(ll.url || ""), "Admin: Login-Link für Studio erzeugen", "");
  const live2 = await admin(`studio/${ST.ohneKonto.id}/live`, { body: {} });
  check(live2._status === 400 || live2._status === 409 || /noch nicht freigegeben/.test(live2.error || ""), "Admin: Studio ohne freigegebenes Konto kann nicht live gehen", `${live2._status} ${live2.error}`);
  const jobs = await admin("jobs", { body: {} });
  check(jobs._status === 200, "Admin: tägliche Jobs von Hand starten", `HTTP ${jobs._status}`);
  const ms = await admin("mail-status");
  check(ms._status === 200 && ms.anzahl === 0 && Array.isArray(ms.wege), "Admin: Mail-Warteschlange leer", JSON.stringify({ anzahl: ms.anzahl, wege: ms.wege }));
  const ml = await admin("mails");
  check(Array.isArray(ml) && ml.length > 10, "Admin: E-Mail-Protokoll", `${ml.length} Einträge`);
  const inf = await admin("info");
  check(inf._status === 200 && inf.siteUrl, "Admin: Info", "");
  const ct = await admin("checkout-test", { body: {} });
  check(ct._status === 200 && ct.id && ct.url, "Admin: Branding-Testsitzung (1 €, unbezahlt) erzeugen", `${ct.id}`);
  const ex = await admin("checkout-test", { body: { expire: ct.id } });
  check(ex._status === 200, "… und wieder beenden", `HTTP ${ex._status}`);
  const br = await admin(`studio/${ST.rf.id}/branding`, { body: { farbe: "#112233", akzent: "#b08d57", kurzbezeichnung: "BETRIEB" } });
  check(br._status === 200 && br.oeffentlich?.farbe === "#112233", "Admin: Branding (Farbe) setzen", JSON.stringify(br.oeffentlich || {}).slice(0, 60));
  const ansehen = await admin(`studio/${ST.rf.id}/ansehen`, { body: {} });
  check(/\/api\/admin-ansicht\?t=/.test(ansehen.url || ""), "Admin: „Dashboard ansehen“ (nur lesend)", "");
  const tipp = await admin("studio-tipps");
  check(Array.isArray(tipp), "Admin: Studio-Tipps der Kunden (nur intern)", `${tipp.length}`);
  // Abbruch der Anmeldung (abgebrochen/erinnert) wird später bei den Jobs geprüft
});

// =====================================================================================================
await abschnitt("13 Anfrage-Formular (/studios), Gesundheits-Check und /api/status", async () => {
  const gut = await post("/api/anfrage", { vorname: "Katja", studio: "Tattoo Katja Nürnberg", telefon: "0151 23456789", studio_bestaetigt: true, utm: { utm_source: "meta", utm_campaign: "betrieb-test" } });
  check(gut.status === 200 && mails().some((m) => m.to === "admin@betrieb.test" && /Neue Anfrage: Tattoo Katja/.test(m.subject)), "Studio-Anfrage: gespeichert + Admin-Mail", `HTTP ${gut.status}`);
  const kunde = await post("/api/anfrage", { vorname: "Max", studio: "Ich habe bald Tattoo-Termin, kostet 400 €", telefon: "0151 23456789", studio_bestaetigt: true });
  const ohneH = await post("/api/anfrage", { vorname: "Max", studio: "Studio X", telefon: "0151 23456789" });
  const schlecht = await post("/api/anfrage", { vorname: "M", studio: "S", telefon: "12", studio_bestaetigt: true });
  const bot = await post("/api/anfrage", { vorname: "Bot", studio: "Bot Studio", telefon: "0151 23456789", studio_bestaetigt: true, firmenwebsite: "http://spam" });
  check(kunde.status === 400 && ohneH.status === 400 && schlecht.status === 400 && bot.status === 200, "Anfrage: Endkunden-Satz, fehlendes Häkchen, ungültige Felder abgelehnt; Bot-Feld still ignoriert", `${kunde.status}/${ohneH.status}/${schlecht.status}/${bot.status}`);
  const an = await admin("anfragen");
  check(Array.isArray(an) && an.length === 1 && an[0].studio === "Tattoo Katja Nürnberg", "Admin: Anfragenliste (nur die echte, Bot nicht gespeichert)", `${an.length}`);

  const g = await gesundheit.gesundheitPruefen();
  check(g.ok === true && !g.fehler.length, "Gesundheits-Check: Startseite, Login-API, Zahlseite (Ersatz-Studio, falls das DSX-Teststudio fehlt), Mails", JSON.stringify(g.fehler));
  const stt = await fetch(`${BASE}/api/status`);
  const sd = await stt.json();
  check(stt.status === 200 && sd.ok === true && sd.mailWarteschlange === 0 && Array.isArray(sd.stoerungen), "/api/status: 200, keine Störung, ohne Personendaten", JSON.stringify(sd).slice(0, 110));
  check(!/@|studio|firma/i.test(JSON.stringify(sd)), "/api/status enthält keine Namen oder Adressen", "");
  const mt = await fetch(`${BASE}/api/mail-test`, { method: "POST", headers: { "x-test-token": "mailtest" } });
  const mtF = await fetch(`${BASE}/api/mail-test`, { method: "POST", headers: { "x-test-token": "falsch" } });
  check(mt.status === 200 && mtF.status === 401, "Mail-Test-Endpunkt: nur mit Token, Empfänger nur Admin", `${mt.status}/${mtF.status}`);
});

// =====================================================================================================
await abschnitt("14 Tägliche Jobs: Erinnerungen und Vertragsende", async () => {
  const alt = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  // Abgebrochener Abschluss nach 20 h
  // Seit 23.11.2026 (a24a0a9) gehen keine Abbruch-Mails an Test-Adressen (.test, @tattoofin.de …) und an Personen, die schon abgeschlossen haben
  // (gleiche Nummer/Name/Mail). Darum hier eine normale Adresse und eigene Nummern; DATEN() teilt die Nummer mit allen abgeschlossenen Test-Studios.
  const ABB = "abbruch@studio-beispiel.de";
  const entw = await post("/api/signup", { ...DATEN(ABB, "Abbruch Studio"), telefon: "0151 9000014", studioTelefon: "0951 9000014", paket: "monatlich" });
  const sAb = await studioPer(ABB);
  setBlob("studio/" + sAb.id, { ...blob("studio/" + sAb.id), createdAt: alt(22) });
  // Gegenprobe: gleiche Handynummer wie ein schon abgeschlossenes Studio → keine Abbruch-Mail (Fall Jasmina 19.11.2026)
  await post("/api/signup", { ...DATEN("abbruch-doppelt@studio-beispiel.de", "Abbruch Doppelt"), paket: "monatlich" });
  const sDop = await studioPer("abbruch-doppelt@studio-beispiel.de");
  setBlob("studio/" + sDop.id, { ...blob("studio/" + sDop.id), createdAt: alt(22) });
  // Stripe-Konto nach 3 Tagen und nach 8 Tagen nicht fertig
  const s3 = ST.ohneKonto;
  const b3 = blob("studio/" + s3.id);
  setBlob("studio/" + s3.id, { ...b3, createdAt: alt(24 * 3), vertrag: { ...b3.vertrag, akzeptiertAm: alt(24 * 3) } });
  const r1 = await admin("jobs", { body: {} });
  check(mailAnMit(ABB, /Abschluss|fortsetzen|abgebrochen|Deine Anmeldung/i) || mailsAn(ABB).some((m) => /Abbruch|fortsetzen|Anmeldung/i.test(m.subject + m.text)), "Job: Erinnerung bei abgebrochenem Abschluss nach 20 h", mailsAn(ABB).map((m) => m.subject).join(" / ").slice(0, 100));
  check(mailsAn("abbruch-doppelt@studio-beispiel.de").length === 0 && blob("studio/" + sDop.id).erinnertAbbruch == null, "Job: keine Abbruch-Erinnerung, wenn dieselbe Person (gleiche Handynummer) schon abgeschlossen hat", `${mailsAn("abbruch-doppelt@studio-beispiel.de").length} Mail(s)`);
  const erinnerung = mailsAn("ohne-konto@betrieb.test").find((m) => /Stripe-Konto verbinden/i.test(m.subject));
  check(Boolean(erinnerung) && /gehostet=1/.test(erinnerung.html.replace(/&amp;/g, "&")), "Job: Erinnerung „Stripe-Konto verbinden“ nach 2 Tagen, Link führt direkt zur Stripe-Seite", mailsAn("ohne-konto@betrieb.test").map((m) => m.subject).join(" / ").slice(0, 100));
  const vorMails = mailsAn("ohne-konto@betrieb.test").length;
  await admin("jobs", { body: {} });
  check(mailsAn("ohne-konto@betrieb.test").length === vorMails, "Job: Erinnerung wird nicht doppelt geschickt", "");
  const b8 = blob("studio/" + s3.id);
  setBlob("studio/" + s3.id, { ...b8, vertrag: { ...b8.vertrag, akzeptiertAm: alt(24 * 8) } });
  await admin("jobs", { body: {} });
  check(mails().some((m) => m.to === "admin@betrieb.test" && /seit 7 Tagen nicht fertig/.test(m.subject)), "Job: nach 7 Tagen Meldung an Admin „bitte anrufen“", "");
  // Vertragsende
  const k = await post("/api/portal/kuendigung", { grund: "Test" }, ST.ei.cookie);
  check(k.status === 200 && k.data.status === "gekuendigt", "Kündigung Einmalzahlung (ohne Garantie-Anspruch nach Go-live) → gekündigt", `${k.data.status}`);
  const bk = blob("studio/" + ST.ei.id);
  setBlob("studio/" + ST.ei.id, { ...bk, kuendigung: { ...bk.kuendigung, zum: new Date(Date.now() - 1000).toISOString() } });
  await admin("jobs", { body: {} });
  check((await detail(ST.ei.id)).studio.status === "beendet" && Boolean(mailAnMit("einmal@betrieb.test", /beendet|Vertrag/)), "Job: Vertragsende → Status „beendet“ + Mail", "");
  // Anfragen älter als 6 Monate werden gelöscht
  const keys = fs.readdirSync(dataDir).filter((f) => f.startsWith("anfrage%2F"));
  const alteAnfrage = { id: "af_alt", am: new Date(Date.now() - 200 * 864e5).toISOString(), vorname: "Alt", studio: "Alt", telefon: "0", test: false };
  setBlob(`anfrage/${alteAnfrage.am}-af_alt`, alteAnfrage);
  await admin("jobs", { body: {} });
  check(!fs.readdirSync(dataDir).some((f) => f.includes("af_alt")) && fs.readdirSync(dataDir).filter((f) => f.startsWith("anfrage%2F")).length === keys.length, "Job: Anfragen älter als 6 Monate werden gelöscht (Datenschutz)", "");
});

// =====================================================================================================
await abschnitt("15 Mail-Wege: Resend, IONOS/SMTP, Warteschlange", async () => {
  process.env.RESEND_API_KEY = "re_test_betrieb";
  const echtFetch = globalThis.fetch;
  let aufrufe = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith("https://api.resend.com")) { aufrufe.push(JSON.parse(opts.body)); return new Response(JSON.stringify({ id: "re_1" }), { status: 200 }); }
    return echtFetch(url, opts);
  };
  const { sendMail, warteschlangeStatus } = await import("../netlify/functions/_lib/mail.mjs");
  const r = await sendMail({ to: "resend@betrieb.test", subject: "Resend-Test", html: "<p>x</p>", text: "x" });
  check(r === true && aufrufe.length === 1 && aufrufe[0].to?.includes?.("resend@betrieb.test") || aufrufe[0]?.to === "resend@betrieb.test", "Versand über Resend: Absender, Empfänger, Betreff gesetzt", JSON.stringify({ from: aufrufe[0]?.from, subject: aufrufe[0]?.subject }));
  globalThis.fetch = async (url, opts) => String(url).startsWith("https://api.resend.com") ? new Response(JSON.stringify({ message: "450 Mail send limit exceeded" }), { status: 450 }) : echtFetch(url, opts);
  const vor = queueSize();
  await sendMail({ to: "limit@betrieb.test", subject: "Limit-Test", html: "<p>x</p>", text: "x" });
  check(queueSize() === vor + 1 && (await warteschlangeStatus()).anzahl === vor + 1, "Provider-Limit (450) → Mail in der Warteschlange statt verloren", `Warteschlange ${queueSize()}`);
  const stt = await fetch(`${BASE}/api/status`).then((x) => x.json());
  check(stt.mailWarteschlange === vor + 1, "/api/status zeigt die hängende Mail (ohne Inhalt)", `${stt.mailWarteschlange}`);
  globalThis.fetch = async (url, opts) => String(url).startsWith("https://api.resend.com") ? (aufrufe.push(1), new Response(JSON.stringify({ id: "re_2" }), { status: 200 })) : echtFetch(url, opts);
  const nach = await admin("mail-nachsenden", { body: {} });
  check(nach._status === 200 && queueSize() === 0, "Admin „Jetzt erneut senden“: Warteschlange leer", `Warteschlange ${queueSize()}`);
  globalThis.fetch = echtFetch;
  delete process.env.RESEND_API_KEY;
});

// =====================================================================================================
await abschnitt("16 Browser: Kundenseite (Handy) mit Cookie-Fenster, keine JavaScript-Fehler", async () => {
  const z = (await post("/api/portal/zahlung", { betrag: "1200", kunde: "Mobil", email: "mobil@kunde.test", beschreibung: "Schlange", sitzungen: "2 Sitzungen" }, ST.rf.cookie)).data;
  for (const [w, h] of [[390, 844], [360, 640], [1280, 720]]) {
    const p = await neueSeite({ width: w, height: h });
    await p.goto(z.link);
    await p.waitForSelector("#bezahlen, button", { timeout: 8000 }).catch(() => {});
    const text = await p.evaluate(() => document.body.innerText);
    check(/1\.200/.test(text) && /Zahlarten/.test(text) && !/Wähle im nächsten Schritt/.test(text), `Kundenseite ${w}x${h}: Betrag + neutraler Satz zu den Zahlarten sichtbar`, text.slice(0, 60).replace(/\s+/g, " "));
    await p.check("#inhalt-ok", { force: true }).catch(() => {});
    const klickbar = await p.click("#weiter", { timeout: 3000, trial: true }).then(() => true).catch(() => false);
    check(klickbar, `Kundenseite ${w}x${h}: Bezahl-Knopf klickbar (Cookie-Fenster verdeckt ihn nicht)`, "");
    if (w === 390) await p.screenshot({ path: path.join(shots, "kundenseite-handy.png"), fullPage: true });
    await p.context().close();
  }
  // Kompletter Weg des Endkunden am Handy (wie live: Weiterleitung zum Stripe-Checkout), Cookie-Fenster bleibt offen
  const z2 = (await post("/api/portal/zahlung", { betrag: "480", kunde: "Handy Hanna", email: "hanna@kunde.test", beschreibung: "Handgelenk" }, ST.rf.cookie)).data;
  const ph = await neueSeite({ width: 390, height: 844 });
  await ph.goto(z2.link);
  await ph.check("#inhalt-ok", { force: true });
  await ph.click("#weiter", { timeout: 4000 });
  await ph.waitForURL(/\/pay\//, { timeout: 8000 }).catch(() => {});
  check(/\/pay\//.test(ph.url()), "Kunde am Handy: „Weiter zum Bezahlen“ führt zum Stripe-Checkout", ph.url().replace(STRIPE, ""));
  await ph.click("#cancel").catch(() => {});
  await ph.waitForURL(/zahlung\.html/, { timeout: 8000 }).catch(() => {});
  await ph.waitForSelector("#weiter, #ausweg:not(.hidden)", { timeout: 6000 }).catch(() => {});
  const nachAbbruch = await ph.evaluate(() => document.body.innerText);
  check(/zahlung\.html/.test(ph.url()) && /480/.test(nachAbbruch) && !/Fehler|nicht gefunden/i.test(nachAbbruch), "Kunde bricht im Checkout ab („Abbrechen“): zurück auf seiner Seite, Link noch gültig", nachAbbruch.slice(0, 50).replace(/\s+/g, " "));
  const awKnopf = await ph.$("#aw-karte:visible, #ausweg:not(.hidden) #aw-karte");
  check(Boolean(awKnopf) && Boolean(await ph.$("#aw-nochmal")), "Nach dem Abbruch: Auswahl „Mit Karte zahlen“ und „Noch einmal versuchen“", "");
  await ph.click("#aw-karte", { timeout: 4000 }).catch(() => {});
  await ph.waitForURL(/\/pay\//, { timeout: 8000 }).catch(() => {});
  await ph.click("#pay").catch(() => {});
  await ph.waitForURL(/bezahlt\.html/, { timeout: 10000 }).catch(() => {});
  await ph.waitForFunction(() => /bezahlt|Danke|angekommen/i.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
  const endText = await ph.evaluate(() => document.body.innerText);
  const hz = (await detail(ST.rf.id)).zahlungen.find((x) => x.kunde === "Handy Hanna");
  check(/bezahlt\.html/.test(ph.url()) && /Danke|bezahlt|angekommen/i.test(endText) && hz?.status === "bezahlt", "Kunde zahlt am Handy (Karte): Dankeseite, Zahlung beim Studio bezahlt", `${hz?.status} ${endText.slice(0, 40).replace(/\s+/g, " ")}`);
  await ph.screenshot({ path: path.join(shots, "kunde-bezahlt-handy.png") });
  await ph.context().close();
  check(jsFehler.length === 0, "Keine JavaScript-Fehler im Browser", jsFehler.slice(0, 2).join(" ; "));
});

// =====================================================================================================
await abschnitt("17 Recht (27.10.2026): Klarna-Stichtag 20.11.2026 für Risikofrei, Direct-Charge-Prototyp, Warnhinweis lesbar", async () => {
  const config = await import("../netlify/functions/_lib/config.mjs");
  const setze = (k, v) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  const slug = async (k) => (await detail(ST[k].id)).studio.slug;
  // Zahlungslink (Studio) und Checkout-Start (Kunde klickt „Weiter zum Bezahlen“)
  async function link(k, betrag, kunde) {
    const z = await post("/api/portal/zahlung", { betrag, kunde, email: `${kunde.toLowerCase().replace(/\W/g, "")}@kunde.test`, beschreibung: "Rechtstest" }, ST[k].cookie);
    return z.data;
  }
  async function starte(zahlungId) {
    const s = await post("/api/pay", { z: zahlungId, inhaltOk: true });
    const cs = await lastSession();
    return { s, cs, pmt: [].concat(cs.payment_method_types || []) };
  }
  const info = async (zahlungId) => (await json(`/api/pay?z=${zahlungId}`)).data;
  await admin(`studio/${ST.mo.id}/live`, { body: {} });

  // a) Zeitfunktion: Mitternacht Europe/Berlin (Winter- und Sommerzeit)
  check(config.berlinMitternacht("2026-11-20") === Date.UTC(2026, 10, 19, 23) && config.berlinMitternacht("2026-07-01") === Date.UTC(2026, 5, 30, 22), "Stichtag: 20.11.2026 00:00 deutscher Zeit = 19.11. 23:00 UTC (Sommerzeit-Kontrolle ok)", `${new Date(config.berlinMitternacht("2026-11-20")).toISOString()}`);

  // b) eine Sekunde VOR dem Stichtag: Risikofrei hat Klarna
  setze("TF_JETZT", "2026-11-19T22:59:59Z");
  const vor = await link("rf", "900", "Vor Stichtag");
  const iv = await info(vor.zahlung.id);
  check(iv.zahlung.zahlarten.includes("klarna") && iv.studio.klarna === true && /Klarna verfügbar/.test(vor.whatsappText) && !/Raten|später bezahlen/i.test(vor.whatsappText), "Vor dem Stichtag (19.11. 23:59:59): Risikofrei bietet Klarna, WhatsApp-Text nennt nur den Namen „Klarna verfügbar“ (keine Raten-Aussage)", `${iv.zahlung.zahlarten}`);
  const cfgVor = (await json("/api/config")).data;
  check(cfgVor.klarnaPlattformAus === false && cfgVor.klarnaPlattformBis === "2026-11-19T23:00:00.000Z", "Öffentliche Konfiguration: Stichtag als Zeitpunkt, noch nicht erreicht", `${cfgVor.klarnaPlattformBis}`);
  const matV = (await json("/api/portal", {}, ST.rf.cookie)).data.materialLinks;
  check(Array.isArray(matV) && matV.length === 0, "Druckvorlagen (halten länger als der Stichtag): Risikofrei schon heute ohne Raten-Material", `${matV?.length}`);

  // c) genau AM Stichtag (00:00:00 deutscher Zeit)
  setze("TF_JETZT", "2026-11-19T23:00:00Z");
  const nach = await link("rf", "900", "Nach Stichtag");
  const inf = await info(nach.zahlung.id);
  const st1 = await starte(nach.zahlung.id);
  check(JSON.stringify(inf.zahlung.zahlarten) === '["card"]' && inf.studio.klarna === false, "Ab dem Stichtag (20.11. 00:00): Risikofrei zeigt nur Karte/Wallets, kein Klarna", `${inf.zahlung.zahlarten} klarna=${inf.studio.klarna}`);
  check(JSON.stringify(st1.pmt) === '["card"]' && st1.cs.payment_intent_data?.transfer_data?.destination === ST.rf.konto, "Checkout nur mit Karte (weiter als Destination Charge, nur ohne Klarna)", `${st1.pmt}`);
  check(!/Klarna|Raten/.test(nach.whatsappText) && /Karte, Apple Pay oder Google Pay/.test(nach.whatsappText), "WhatsApp-Text für Kunden: keine Raten-Werbung, wo Klarna fehlt", nach.whatsappText.slice(0, 80).replace(/\n/g, " "));
  const nachVorschau = await (await fetch(`${BASE}/z/${nach.zahlung.id}`, { headers: { "user-agent": "WhatsApp/2.24.21.80 A" } })).text();
  check(!/Klarna|Raten/.test(nachVorschau) && /sicher bezahlen per Karte, Apple Pay oder Google Pay/.test(nachVorschau), "Link-Vorschau ab dem Stichtag (Risikofrei): ohne Klarna", "");
  const vorLink = await starte(vor.zahlung.id);
  check(JSON.stringify(vorLink.pmt) === '["card"]', "Vor dem Stichtag erstellter Link, nach dem Stichtag bezahlt: ohne Klarna", `${vorLink.pmt}`);
  const portal = (await json("/api/portal", {}, ST.rf.cookie)).data;
  check(portal.studio.klarna === false && !/Klarna/.test(portal.ratenText), "Dashboard-Daten: Studio-Flag klarna=false, Raten-Text ohne Klarna", `${portal.studio.klarna}`);
  const cfgNach = (await json("/api/config")).data;
  check(cfgNach.klarnaPlattformAus === true, "Öffentliche Konfiguration: Stichtag erreicht", "");
  // (Einmalzahlung statt Monatlich: bei „Monatlich“ ist Klarna in Abschnitt 8b absichtlich deaktiviert worden)
  await admin(`studio/${ST.ei.id}/live`, { body: {} });
  const eiL = await link("ei", "800", "Einmal Nach");
  const im = await info(eiL.zahlung.id);
  const stm = await starte(eiL.zahlung.id);
  check(im.zahlung.zahlarten.includes("klarna") && im.studio.klarna === true && stm.pmt.includes("klarna") && stm.cs.account === ST.ei.konto, "Einmalzahlung (eigenes Stripe-Konto) behält Klarna auch nach dem Stichtag", `${stm.pmt}`);
  const matM = (await json("/api/portal", {}, ST.ei.cookie)).data.materialLinks;
  check(matM?.length === 4 && !matM.some((m) => /aufsteller/i.test(m.name)), "Druckvorlagen Einmalzahlung: mit Klarna, 4 Vorlagen (ohne Thekenaufsteller)", `${matM?.length}`);

  // d) Steuerung: Datum ändern / abschalten
  setze("TF_JETZT", "2026-12-01T12:00:00Z");
  setze("KLARNA_PLATTFORM_BIS", "nie");
  const nie = await info((await link("rf", "700", "Nie Aus")).zahlung.id);
  check(nie.zahlung.zahlarten.includes("klarna"), "KLARNA_PLATTFORM_BIS=nie: Klarna bleibt für Risikofrei", `${nie.zahlung.zahlarten}`);
  setze("KLARNA_PLATTFORM_BIS", "2026-12-24");
  const spaeter = await info((await link("rf", "700", "Spaeter Datum")).zahlung.id);
  check(spaeter.zahlung.zahlarten.includes("klarna"), "KLARNA_PLATTFORM_BIS=2026-12-24: am 01.12. noch Klarna", `${spaeter.zahlung.zahlarten}`);
  setze("KLARNA_PLATTFORM_BIS", undefined);

  // e) Prototyp Risikofrei als Direct Charge (RISIKOFREI_DIRECT=1): Klarna bleibt, Geld läuft nie über das Plattformkonto
  setze("RISIKOFREI_DIRECT", "1");
  const d1 = await link("rf", "1000", "Direkt Klarna");
  const infD = await info(d1.zahlung.id);
  const sd = await starte(d1.zahlung.id);
  const pdD = sd.cs.payment_intent_data || {};
  check(infD.zahlung.zahlarten.includes("klarna") && sd.pmt.includes("klarna"), "RISIKOFREI_DIRECT=1: Klarna bleibt auch nach dem Stichtag (D ist dann nicht nötig)", `${sd.pmt}`);
  check(sd.cs.account === ST.rf.konto && !pdD.transfer_data && !pdD.on_behalf_of && Number(pdD.application_fee_amount) === 10000, "Direct Charge: Sitzung auf dem Studio-Konto (Stripe-Account), kein transfer_data/on_behalf_of, Plattformgebühr 100,00 € (10 %)", `account=${sd.cs.account} fee=${pdD.application_fee_amount}`);
  await stripeBezahlen(sd.s.data.url, "klarna");
  const zd = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === d1.zahlung.id);
  check(zd?.status === "bezahlt" && zd.abwicklung === "direkt" && zd.zahlart === "klarna" && zd.applicationFeeId && !zd.transferId && zd.gebuehrBruttoCent === 10000, "Direct Charge bezahlt (Klarna): Abwicklung „direkt“, Plattformgebühr gemerkt, kein Transfer", `${zd?.status} ${zd?.abwicklung} fee=${zd?.applicationFeeId}`);
  check(/900,00/.test(mailAnMit("risikofrei@betrieb.test", /Zahlung eingegangen: 1\.000,00/)?.html || ""), "Studio-Mail: 1.000 € − 100 € = 900,00 € Auszahlung (wie beim Plattformweg)", "");
  const vorR = await mockState();
  const erst = await post(`/api/portal/erstattung/${d1.zahlung.id}`, { betrag: "400" }, ST.rf.cookie);
  await wait(600);
  const nachR = await mockState();
  const ref = nachR.refunds.at(-1);
  const zr = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === d1.zahlung.id);
  check(erst.status === 200 && ref && ref.reverse_transfer === false && ref.amount === 40000, "Erstattung bei Direct Charge: ohne reverse_transfer (Stripe bucht beim Studio-Konto ab)", `HTTP ${erst.status} reverse=${ref?.reverse_transfer} amount=${ref?.amount}`);
  check(zr.erstattetCent === 40000 && nachR.feeRefunds.length === vorR.feeRefunds.length + 1 && zr.gebuehrErstattetCent > 0 && zr.gebuehrErstattetCent < 4000, "Erstattung: Plattformgebühr anteilig zurück (abzüglich Stripe-Gebühr), Zahlung bleibt „bezahlt“", `erstattet=${zr.erstattetCent} fee zurück=${zr.gebuehrErstattetCent}`);
  const d2 = await link("rf", "600", "Direkt Streit");
  const s2 = await starte(d2.zahlung.id);
  await stripeBezahlen(s2.s.data.url, "card");
  const pi2 = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === d2.zahlung.id).paymentIntentId;
  const revVor = (await mockState()).reversals.length, frVor = (await mockState()).feeRefunds.length;
  await mock(`dispute/${pi2}?status=lost`);
  await wait(700);
  const z2 = (await detail(ST.rf.id)).zahlungen.find((x) => x.id === d2.zahlung.id);
  const stN = await mockState();
  check(z2.status === "rueckgebucht" && stN.reversals.length === revVor && !z2.rueckbuchung?.zurueckgeholtCent, "Rückbuchung bei Direct Charge: keine Transfer-Rückholung beim Studio (Stripe bucht dort selbst ab)", `${z2.status} reversals ${revVor}→${stN.reversals.length}`);
  check(z2.rueckbuchung?.gebuehrZurueckAm && stN.feeRefunds.length === frVor + 1 && stN.feeRefunds.at(-1).amount === 6000, "Verlorene Rückbuchung: Plattformgebühr (60 €) geht an das Studio zurück, keine Provision", `fee-Erstattungen ${frVor}→${stN.feeRefunds.length}`);
  check(Boolean(mails().find((m) => m.to === "admin@betrieb.test" && /Rückbuchung/.test(m.subject) && /Direct Charge/.test(m.html || ""))), "Admin-Mail zur Rückbuchung nennt: Gebühr trägt die Plattform (Direct Charge)", "");
  setze("RISIKOFREI_DIRECT", undefined);
  setze("TF_JETZT", BASIS_ZEIT);

  // f) Texte: Rechtsbehauptung weg, Studio-Regel da
  const holen = async (u) => (await fetch(BASE + u)).text();
  const [imp, recht, vertrag, raten] = await Promise.all([holen("/impressum.html"), holen("/recht.html"), holen("/vertrag.html"), holen("/raten.html")]);
  check(!/Kreditvermittler/.test(imp) && /nicht Partei eines Ratenvertrags/.test(imp), "Impressum: kein „kein Kreditvermittler“, dafür Tatsachen (nicht Kreditgeber, nicht Vertragspartei, keine Kreditberatung)", "");
  check(!/kein Zahlungsdienstleister|vermittelt keine Kredite/.test(recht) && /zinsfrei“, „ohne Schufa“ oder „ohne Gebühren“/.test(recht) && /Ratenbeträge/.test(recht), "Rechtsblatt: keine Rechtsbehauptung, Studio-Regel (kein zinsfrei, ohne Schufa, ohne Gebühren, keine Ratenbeträge)", "");
  check(!/kein Kreditvermittler/.test(vertrag) && /nicht Kreditgeber und nicht Partei von Kredit- oder Ratenverträgen/.test(vertrag) && /keine Vergütung oder sonstigen Vorteile für Kredit- oder Ratenverträge/.test(vertrag) && !/Risikofrei|Modell B|Einmalzahlung/.test(vertrag), "Vertrag 2026-12: Tatsachen statt „kein Kreditvermittler“, fester Preis, kein Risikofrei und keine Einmalzahlung", "");
  const altVertrag = await holen("/vertrag-2026-10d.html");
  check(/kein Kreditvermittler/.test(altVertrag) && /archiviert/.test(altVertrag), "Alte Vertragsfassung 2026-10d bleibt unverändert als Archiv (nicht rückwirkend ändern)", "");
  const cfgV = (await json("/api/config")).data;
  // Dieser Lauf nutzt ABO_INTERVALL=monat (Rückweg): dann gilt für neue Bestellungen die Monatsfassung 2026-12h; die Wochenfassung 2026-12i ist der Standard in config.mjs
  check(cfgV.vertragVersion === "2026-12h" && /"2026-12i" : "2026-12h"/.test(fs.readFileSync(path.join(root, "netlify/functions/_lib/config.mjs"), "utf8")) && cfgV.rechtVersion === "2026-12", "Versionen hochgezählt: Vertrag 2026-12i (seit 28.12.2026 Wochenpreis für neue Verträge, seit 30.11.2026 Sofort-Sperre bei unbezahltem Abo, seit 15.11.2026 ohne QR-Aufsteller, seit 16.11. Vertragsschluss wie die einfache Anmeldung, Web-Preis 49,90 € inkl. MwSt.) und Rechtsblatt 2026-12", `${cfgV.vertragVersion}/${cfgV.rechtVersion}`);
  const ratenText = raten.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  const kopfDaten = (raten.match(/<title>[\s\S]*?<\/title>/) || [""])[0] + (raten.match(/<meta name="description"[^>]*>/) || [""])[0] + (raten.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/) || [""])[0];
  check(!/zinsfrei|ohne Schufa|ohne Gebühr|0\s?%|monatlich ab|pro Monat/i.test(ratenText) && !/Raten|Klarna/.test(kopfDaten), "/raten: kein zinsfrei/ohne Schufa/Ratenbeträge; Titel, Meta und Schema ohne Raten/Klarna", "");

  // g) Browser: Warnhinweis „Achtung! Kreditaufnahme kostet Geld.“ vorhanden und lesbar, Handy + Desktop.
  //    Entscheidung Domenic 14.11.2026: klein wie eine Fußnote (mind. 12 px, normal gesetzt), Kontrast AA (≥ 4,5), nah an der Raten-Aussage.
  //    Startseite und /studios: genau EINE Raten-Aussage im Hero, Fußnote im selben Abschnitt höchstens 560 px darunter (vorher 1000 px).
  //    Seit 16.11.2026 (Nutzen-Block unter dem Hero): Raten*-Aussagen sind außer im Hero nur im Nutzen-Block (.nutzen) erlaubt, und nur, wenn
  //    JEDE dieser Aussagen ihre eigene Fußnote im selben Abschnitt höchstens 560 px darunter hat. Alle anderen Abschnitte weiter ohne Raten*.
  const lesbar = () => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [255, 255, 255, 1]; const p = m[1].split(",").map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; };
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const hintergrund = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c[3] > 0.9) return c; e = e.parentElement; } return [255, 255, 255, 1]; };
    const sichtbar = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !el.closest("[hidden], .hidden"); };
    // Abbildungen (Mockups auf der Startseite) zählen nicht, sie sind keine Fließtext-Werbung
    // kleinstes sichtbares Element, das den Warnsatz trägt (fett oder nicht)
    const warn = [...document.querySelectorAll("body *")].filter((e) => /Achtung! Kreditaufnahme kostet Geld\./.test(e.textContent) && ![...e.children].some((k) => /Achtung! Kreditaufnahme kostet Geld\./.test(k.textContent)) && !e.closest("script, style, .mock") && sichtbar(e));
    if (!warn.length) return { n: 0 };
    const claims0 = [...document.querySelectorAll("h1, h2, p, li, span, div")].filter((e) => !e.closest("nav, header, script, style, .tf-cc, [hidden], .hidden, #fragen") && sichtbar(e) && e.children.length < 6 && /(Raten|Klarna|Ratenzahlung)\*/.test(e.innerText) && !/Achtung! Kreditaufnahme/.test(e.innerText));
    // innerText statt textContent: ausgeblendeter Text (z. B. Hero-Chips auf sehr niedrigen Handys) ist keine sichtbare Aussage
    // nur die innersten Elemente (die Aussage selbst, nicht der Rahmen drumherum)
    const claims = claims0.filter((e) => !claims0.some((o) => o !== e && e.contains(o)));
    const y = (e) => e.getBoundingClientRect().top + scrollY;
    const cl = claims.sort((a, b) => y(a) - y(b))[0];
    const w0 = [...warn].sort((a, b) => y(a) - y(b))[0];
    // Abstand der Raten-Aussage zum nächstgelegenen Warnsatz
    const abstand = cl ? [...warn].map((w) => y(w) - y(cl)).sort((a, b) => Math.abs(a) - Math.abs(b))[0] : 0;
    const hero = cl ? cl.closest(".auftakt") : null;
    const fnHero = hero ? warn.some((w) => w.closest(".auftakt") === hero && y(w) >= y(cl) && y(w) - y(cl) <= 560) : null;
    // Seit 16.11.2026 nachts auch im Abschnitt „Dein Geld kommt auf einmal“ (#geld), dort mit der langen Fußnote
    const NUTZEN = "main > section.nutzen#nutzen, main > section.geld#geld", ERLAUBT = ".auftakt, " + NUTZEN;
    // Jede sichtbare Aussage im Hero braucht die Hero-Fußnote im selben Abschnitt, 0–560 px darunter
    const heroClaims = claims.filter((e) => e.closest(".auftakt"));
    const fnHeroAlle = heroClaims.every((c) => warn.some((w) => w.closest(".auftakt") === c.closest(".auftakt") && y(w) >= y(c) && y(w) - y(c) <= 560));
    const claimsAusserhalbHero = claims.filter((e) => !e.closest(ERLAUBT)).length;
    // Jede Aussage im Nutzen-Block braucht eine Fußnote im selben Abschnitt, 0–560 px darunter
    const nutzenClaims = claims.filter((e) => e.closest(NUTZEN));
    const fnNutzen = nutzenClaims.every((c) => warn.some((w) => w.closest(NUTZEN) === c.closest(NUTZEN) && y(w) >= y(c) && y(w) - y(c) <= 560));
    const res = warn.map((w) => { const cs = getComputedStyle(w); const fg = parse(cs.color), bg = hintergrund(w), l1 = lum(fg), l2 = lum(bg); return { px: parseFloat(cs.fontSize), gewicht: Number(cs.fontWeight), kontrast: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), elternPx: parseFloat(getComputedStyle(w.parentElement).fontSize) }; });
    return { n: warn.length, abstand, claim: Boolean(cl), hero: Boolean(hero), fnHero, heroClaims: heroClaims.length, fnHeroAlle, claimsAusserhalbHero, nutzenClaims: nutzenClaims.length, fnNutzen, minPx: Math.min(...res.map((r) => r.px)), minElternPx: Math.min(...res.map((r) => r.elternPx)), minGewicht: Math.min(...res.map((r) => r.gewicht)), minKontrast: Math.min(...res.map((r) => r.kontrast)), breite: document.documentElement.scrollWidth <= innerWidth };
  };
  for (const [name, pfad] of [["raten", "/raten.html"], ["start", "/"], ["start-tv-a", "/?utm_content=tv-a"], ["start-tv-d", "/?utm_content=tv-d"], ["studios", "/studios.html"], ["finanzieren", "/tattoo-finanzieren.html"], ["ratenzahlung", "/ratenzahlung-tattoostudio.html"], ["ratgeber", "/ratgeber.html"]]) {
    for (const [w, h] of [[320, 568], [390, 844], [1440, 900]]) {
      const p = await neueSeite({ width: w, height: h });
      await p.goto(BASE + pfad, { waitUntil: "load" });
      await p.waitForTimeout(500);
      const r = await p.evaluate(lesbar);
      const hauptseite = name.startsWith("start") || name === "studios";
      // Sehr niedrige Handys (≤ 600 px hoch, z. B. 320x568): Chips mit Raten* und Hero-Fußnote sind dort gemeinsam ausgeblendet (style.css, Runde 2),
      // dann darf der Hero ohne Raten-Aussage sein; sonst muss die erste Aussage der Seite im Hero stehen.
      // Varianten No-Show (tv-a) und Gutschein (tv-d) zeigen im Hero keine Raten (Klarna-Herz und Fußnote dort aus)
      // Seit 16.11.2026 nachts: Hero ohne Raten*-Aussage und ohne Fußnote (Hero höchstens 5 Elemente, Fußnote höchstens einmal je Bildschirm)
      const heroPflicht = false;
      const nah = hauptseite ? (heroPflicht ? r.claim && r.hero && r.fnHero === true : r.heroClaims === 0) && r.fnHeroAlle === true && r.claimsAusserhalbHero === 0 && r.nutzenClaims >= 1 && r.fnNutzen === true : (!r.claim || Math.abs(r.abstand) <= 1000);
      const fertig = r.n > 0 && r.minPx >= 12 && r.minKontrast >= 4.5 && nah && r.breite;
      check(fertig, `${pfad} ${w}x${h}: Warnhinweis vorhanden und lesbar (Fußnote ≥ 12 px, Kontrast ≥ 4,5, ${hauptseite ? "Raten-Aussagen nur im Hero und im Nutzen-Block, jede mit Fußnote im selben Abschnitt ≤ 560 px darunter" : "nah an der Raten-Aussage"}, kein Querscrollen)`, `n=${r.n} px=${r.minPx} gew=${r.minGewicht} kontrast=${(r.minKontrast || 0).toFixed(1)} abstand=${Math.round(r.abstand || 0)} hero=${r.hero} fnHero=${r.fnHero} heroAussagen=${r.heroClaims}/${r.fnHeroAlle} nutzen=${r.nutzenClaims}/${r.fnNutzen} außerhalb=${r.claimsAusserhalbHero} breit=${r.breite}`);
      if (["raten", "start", "studios"].includes(name)) await p.screenshot({ path: path.join(shots, `recht-${name}-${w}.png`) });
      await p.context().close();
    }
  }
});

// =====================================================================================================
await abschnitt("17b Erster Bildschirm je Anzeige (Runde 2, 16.11.2026): richtige Variante ab dem ersten Bild, Bild und Stempel passend", async () => {
  const FAELLE = [
    // Ganzer Rücken = 4.000 € (Domenic 16.11.2026: „für 2.000 € macht keiner einen ganzen Rücken“)
    ["", "Ganzer Rücken? 4.000 € auf einmal.", "handy-kunde-oben", true],
    ["tv-b", "Ganzer Rücken? 4.000 € auf einmal.", "handy-kunde-oben", true],
    ["tv-a", "No-Show? Erst Anzahlung. Dann Termin.", "handy-anzahlung-oben", false],
    ["bild-d2", "No-Show? Erst Anzahlung. Dann Termin.", "handy-anzahlung-oben", false],
    ["tv-c", "Betrag rein. Link raus. Bezahlt.", "handy-kunde-oben", true],
    ["tv-d", "Weihnachten: Gutscheine per Link verkaufen.", "handy-gutschein-oben", false],
  ];
  for (const [utm, h1, bild, klarna] of FAELLE) {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const p = await neueSeite({ width: w, height: h });
      // Jeder gezeichnete Rahmen wird protokolliert: Überschrift darf nie mit dem Standardtext sichtbar sein, wenn eine Variante gilt
      await p.addInitScript(() => { window.__rahmen = []; (function t() { const e = document.querySelector("h1"); if (e) window.__rahmen.push([getComputedStyle(e).visibility, e.textContent.replace(/\u00a0/g, " ")]); requestAnimationFrame(t); })(); });
      await p.goto(BASE + "/" + (utm ? "?utm_content=" + utm : ""), { waitUntil: "load" });
      await p.waitForTimeout(300);
      const m = await p.evaluate(() => {
        const sichtbar = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.display !== "none" && cs.visibility !== "hidden"; };
        const sicht = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden"; };
        return { kicker: document.querySelector(".kicker"), elemente: [...document.querySelectorAll(".auftakt h1, .auftakt p:not(.raten-fn), .auftakt .knopf, .auftakt figcaption")].filter(sicht).length + document.querySelectorAll(".auftakt-handy").length,
          fnHero: [...document.querySelectorAll(".auftakt .raten-fn")].some(sicht), gesehen: [...new Set(window.__rahmen.filter((x) => x[0] === "visible").map((x) => x[1]))],
          bild: document.querySelector(".auftakt-handy img").getAttribute("src"), herz: sichtbar(".fl-1"), beleg: document.querySelector(".auftakt .hero-beleg, .auftakt .hero-chips") === null,
          // WhatsApp-Nummer im Hero (Domenic 17.11.2026)
          wa: /0162\s4502375/.test((document.querySelector(".auftakt .hero-wa a") || {}).textContent || "") && /wa\.me\/491624502375/.test((document.querySelector(".auftakt .hero-wa a") || {}).href || ""),
          // Runde 2b: Motive warten nur, bis app.js sie als Schablone vorbereitet hat, danach sind sie da
          motive: !document.documentElement.classList.contains("stech-warten") && [...document.querySelectorAll(".buehne svg.stech")].every((x) => getComputedStyle(x).visibility === "visible") };
      });
      const gut = m.kicker === null && m.elemente <= 6 && m.wa && m.fnHero === false && m.beleg && m.gesehen.length === 1 && m.gesehen[0] === h1 && m.bild.includes(bild) && m.herz === klarna && m.motive;
      check(gut, `Hero ${utm || "ohne utm"} ${w}x${h}: nur „${h1}“ sichtbar, Bild ${bild}, Klarna-Herz ${klarna ? "da" : "weg"}, keine Fußnote im Hero, höchstens 6 Elemente (Überschrift, Satz, Handy, Knopf, Preiszeile, WhatsApp-Nummer)`, JSON.stringify({ ...m, gesehen: m.gesehen }).slice(0, 220));
      await p.context().close();
    }
  }
});

// =====================================================================================================
await abschnitt("17c Zahlen im Hero und im Preisblock passen zusammen (16.11.2026: ganzer Rücken 4.000 €)", async () => {
  const eur = (s) => Number(String(s).replace(/\./g, "").replace(",", "."));
  for (const pfad of ["/", "/studios.html"]) {
    const p = await neueSeite({ width: 390, height: 844 });
    await p.goto(BASE + pfad, { waitUntil: "load" });
    const m = await p.evaluate(() => {
      const t = (s) => (document.querySelector(s)?.textContent || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
      const zeilen = Object.fromEntries([...document.querySelectorAll(".beleg tr")].map((tr) => [tr.querySelector("th").textContent.trim(), tr.querySelector("td").textContent.replace(/\u00a0/g, " ").trim()]));
      const faq = [...document.querySelectorAll(".frage")].map((f) => f.textContent.replace(/\u00a0/g, " ")).find((x) => /Was kostet es genau/.test(x)) || "";
      return { h1: t(".auftakt h1"), alt: document.querySelector(".auftakt-handy img").getAttribute("alt"), src: document.querySelector(".auftakt-handy img").getAttribute("src"),
        caption: t(".beleg caption"), zeilen, hinweis: t(".beleg-hinweis"), faq };
    });
    await p.context().close();
    const betrag = eur((m.h1.match(/([\d.]+) €/) || [])[1]);
    const kl = m.faq.match(/Klarna ab ([\d,]+) % \+ ([\d,]+) €/), ka = m.faq.match(/Karte ab ([\d,]+) % \+ ([\d,]+) €/);
    const klGeb = kl ? betrag * eur(kl[1]) / 100 + eur(kl[2]) : NaN, kaGeb = ka ? betrag * eur(ka[1]) / 100 + eur(ka[2]) : NaN;
    const ca = (s, re) => eur((String(s).match(re) || [])[1]);
    const tabKl = ca(m.zeilen["Stripe-Gebühr Klarna"], /ab ca\. ([\d.]+) €/), tabRest = ca(m.zeilen["Bei dir"], /bis ca\. ([\d.]+) €/), tabKa = ca(m.hinweis, /Mit Karte ab ca\. ([\d.]+) €/);
    // Startseite gekürzt (19.11.2026, Domenic „Ja, kürzen“): Rechentabelle und Kosten-Frage stehen nur noch auf /studios und /preis/ → auf / nur der Hero
    const heroGut = betrag === 4000 && /Ganzer Rücken/.test(m.h1)
      && m.alt.includes("4.000,00 Euro, Ganzer Rücken") && !/2\.000/.test(m.alt) && /handy-kunde-oben\.webp\?v=/.test(m.src);
    const gut = heroGut && (pfad === "/" ? !m.caption && !m.faq : true) && (pfad === "/" || (eur((m.caption.match(/zahlt ([\d.]+)/) || [])[1]) === betrag && /Klarna/.test(m.caption)
      && Math.abs(tabKl - klGeb) <= 1 && Math.abs(tabRest - (betrag - klGeb)) <= 1 && Math.abs(tabKa - kaGeb) <= 1 && m.zeilen["An Tattoofin"] === "0 €"));
    check(gut, `${pfad}: H1 „${m.h1}“ = Handybild (Alt) = Preisblock ${betrag} €; Gebühren aus den Fragen nachgerechnet (Klarna ${klGeb.toFixed(2)} → ca. ${tabKl} €, bei dir ca. ${tabRest} €, Karte ${kaGeb.toFixed(2)} → ca. ${tabKa} €)`, JSON.stringify(m).slice(0, 300));
  }
});

// =====================================================================================================
await abschnitt("17d Nutzen fürs Studio direkt unter dem Hero (Domenic 16.11.2026): 4 Karten, eigene Raten-Fußnote, lesbar, kein Querscrollen, Seite kurz", async () => {
  const pruef = () => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [255, 255, 255, 1]; const p = m[1].split(",").map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; };
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const hg = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c[3] > 0.9) return c; e = e.parentElement; } return [245, 234, 210, 1]; };
    const kontrast = (el) => { const a = lum(parse(getComputedStyle(el).color)), b = lum(hg(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const n = document.querySelector("main > section.nutzen#nutzen");
    if (!n) return { da: false };
    const anzahl = document.querySelectorAll(".nutzen").length;
    // direkt nach dem Hero (Skripte dazwischen zählen nicht)
    let vor = n.previousElementSibling; while (vor && vor.tagName === "SCRIPT") vor = vor.previousElementSibling;
    let nach = n.nextElementSibling; while (nach && nach.tagName === "SCRIPT") nach = nach.nextElementSibling;
    const karten = [...n.querySelectorAll(".nutzen-karte")];
    const y = (e) => e.getBoundingClientRect().top + scrollY;
    const fn = n.querySelector(".raten-fn");
    const ratenKarten = karten.map((k, i) => /Raten\*/.test(k.textContent) ? i : -1).filter((i) => i >= 0);
    // Umbau 16.11.2026 abends: Ratenzahlung* ist die letzte Karte (Fußnote dicht darunter, auch bei 320 px)
    const claim = karten[karten.length - 1]?.querySelector("p");
    const texte = [n.querySelector("h2"), ...n.querySelectorAll("h3, p")];
    const tops = karten.map((k) => Math.round(k.getBoundingClientRect().top)), lefts = karten.map((k) => Math.round(k.getBoundingClientRect().left));
    return {
      da: true, anzahl, nachHero: Boolean(vor && vor.classList.contains("auftakt")), vorFall: Boolean(nach && nach.classList.contains("vorteile")) && Boolean(document.querySelector("main > section.geld#geld + section.ablauf .fall")),
      abschnitte: document.querySelectorAll("main > section").length,
      // „Achtung! Kreditaufnahme …“ höchstens einmal je Bildschirm (Abstand zweier sichtbarer Fußnoten größer als die Fensterhöhe)
      fnJeBildschirm: (() => { const ys = [...document.querySelectorAll("main .raten-fn")].filter((e) => e.offsetParent && !e.closest("#fragen")).map((e) => e.getBoundingClientRect().top + scrollY).sort((a, b) => a - b); return ys.slice(1).every((v, i) => v - ys[i] > innerHeight); })(), paypal: /paypal/i.test(document.body.innerText),
      zahlarten: [...n.querySelectorAll(".zahlarten .chips li")].map((l) => l.textContent.replace(/\u00a0/g, " ")).join("|"),
      titel: n.querySelector("h2")?.textContent.replace(/\u00a0/g, " "),
      karten: karten.length,
      aufbau: karten.every((k) => k.querySelector(".nutzen-motiv svg") && k.querySelectorAll("h3").length === 1 && k.querySelectorAll("p").length === 1),
      // kurze Erklärung je Karte (Wann? + höchstens 2 Sätze), keine Ziffern (keine erfundenen Zahlen)
      saetze: Math.max(...karten.map((k) => (k.querySelector("p").textContent.match(/[.!?](\s|$)/g) || []).length)),
      zeichen: Math.max(...karten.map((k) => k.querySelector("p").textContent.length)),
      ziffern: /\d/.test(karten.map((k) => k.textContent).join(" ")),
      ratenKarten, fnText: fn ? fn.textContent : "", fnPx: fn ? parseFloat(getComputedStyle(fn).fontSize) : 0,
      fnAbstand: fn && claim ? Math.round(y(fn) - y(claim)) : null,
      minKontrast: Math.min(...texte.concat(fn ? [fn] : []).map(kontrast)),
      spalten: new Set(tops).size === 1 ? karten.length : new Set(lefts).size,
      quer: document.documentElement.scrollWidth > innerWidth,
      rand: karten.every((k) => { const r = k.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }),
      hoehe: document.documentElement.scrollHeight,
      // Motiv überdeckt keine Schrift
      ueberlappt: karten.some((k) => { const m = k.querySelector(".nutzen-motiv svg").getBoundingClientRect(); return [...k.querySelectorAll("h3, p")].some((t) => { const r = t.getBoundingClientRect(); return m.left < r.right - 1 && m.right > r.left + 1 && m.top < r.bottom - 1 && m.bottom > r.top + 1; }); }),
    };
  };
  const probleme = [];
  let gesehen = 0;
  for (const pf of ["/", "/?utm_content=tv-a", "/?utm_content=tv-d", "/studios.html"]) {
    for (const [w, h, spalten] of [[320, 568, 1], [390, 844, 1], [375, 667, 1], [768, 1024, 2], [1440, 900, 4]]) {
      const p = await neueSeite({ width: w, height: h });
      await p.goto(BASE + pf, { waitUntil: "load" }); await p.waitForTimeout(300);
      const m = await p.evaluate(pruef);
      await p.context().close();
      gesehen++;
      const gut = m.da && m.anzahl === 1 && m.nachHero && m.vorFall && /machen/.test(m.titel || "") && m.karten === 4 && m.aufbau && m.saetze <= 3 && m.zeichen <= 110 && !m.ziffern
        && JSON.stringify(m.ratenKarten) === "[3]" && m.zahlarten === "Karte|Apple Pay|Google Pay|Klarna*" && m.abschnitte <= 9 && m.fnJeBildschirm && !m.paypal && /^\*Raten über Klarna, nach deren Bonitätsprüfung\..*Achtung! Kreditaufnahme kostet Geld\.$/.test(m.fnText) && m.fnPx >= 12 && m.fnPx <= 14
        && m.fnAbstand >= 0 && m.fnAbstand <= 560 && m.minKontrast >= 4.5 && m.spalten === spalten && !m.quer && m.rand && !m.ueberlappt && (w !== 390 || m.hoehe <= 8000);
      if (!gut) probleme.push(`${pf} ${w}x${h}: ${JSON.stringify(m)}`);
    }
  }
  check(probleme.length === 0, "„Was du damit machen kannst“: direkt nach dem Hero, danach „Was es dir bringt“, „Dein Geld kommt auf einmal“, „So läuft's“ mit echtem Fall, 4 Karten (Motiv, Überschrift, kurze Erklärung, keine Zahlen), Zahlarten nur Karte/Apple Pay/Google Pay/Klarna* (kein PayPal auf der Seite), höchstens 9 Abschnitte, Klarna-Fußnote höchstens einmal je Bildschirm, Raten* nur in der letzten Karte mit eigener Fußnote ≤ 560 px darunter, Kontrast ≥ 4,5, genau ein Nutzen-Block, 1/2/4 Spalten (320–390/768/1440), kein Querscrollen, Motiv verdeckt keine Schrift, Seite bei 390 px ≤ 8.000 px hoch", probleme.slice(0, 2).join(" ; ").slice(0, 600) || `${gesehen} Seitenaufrufe geprüft`);
});

// =====================================================================================================
await abschnitt("18 Paket Risikofrei geschlossen (26.10.2026): Neukunden gesperrt, Bestandsstudios laufen unverändert", async () => {
  // Bestandsstudio: ganz normal angelegt, eingerichtet, live (solange die Anmeldung noch offen war)
  const best = await anmelden("risikofrei", "bestand@betrieb.test", "Bestand Risikofrei");
  const eb = await einrichten(best.id, best.cookie);
  await admin(`studio/${best.id}/live`, { body: {} });
  const zuvor = (await studios()).length;
  // Ab jetzt zu: Notschalter aus
  delete process.env.RISIKOFREI_NEU; delete process.env.EINMAL_NEU;
  try {
    // --- Neukunden ---
    const mailsVor = mails().length;
    for (const [name, extra] of [["paket=risikofrei", { paket: "risikofrei" }], ["modell=provision", { modell: "provision" }], ["paket=start (alter Name)", { paket: "start" }], ["paket=Risikofrei (Schreibweise)", { paket: " Risikofrei " }]]) {
      const r = await post("/api/signup", { ...DATEN("neukunde-rf@betrieb.test", "Neukunde Risikofrei"), ...extra });
      check(r.status === 410 && r.data.gesperrt === true && /gibt es für neue Anmeldungen nicht mehr/.test(r.data.error || "") && /49,90 € im Monat inkl\. MwSt\./.test(r.data.error || ""), `Neuanmeldung ${name}: klare Fehlermeldung (HTTP 410)`, `${r.status} ${(r.data.error || "").slice(0, 70)}`);
    }
    check((await studios()).length === zuvor && !(await studioPer("neukunde-rf@betrieb.test", 1)), "Gesperrte Anmeldungen legen kein Studio an", `${zuvor} Studios`);
    check(mails().length === mailsVor, "Gesperrte Anmeldungen verschicken keine Mail (weder an Interessent noch Admin)", "");
    const pak = await json("/api/signup?pakete=1"), cfg = await json("/api/config");
    check(JSON.stringify(pak.data.pakete.map((x) => x.id)) === '["monatlich"]' && JSON.stringify(cfg.data.pakete.map((x) => x.id)) === '["monatlich"]', "Paketlisten für die Website: nur Monatlich", pak.data.pakete.map((x) => x.id).join(","));
    check(cfg.data.monatNetto === 4193 && cfg.data.kaufNetto === 99900 && !("aufstellerPreisNetto" in cfg.data) && !("aufstellerPakete" in cfg.data), "Preise: Monatlich 41,93 € netto (49,90 € inkl. MwSt., seit 15.11.2026), Einmalzahlung 999 € (netto); kein Aufsteller-Preis mehr", `${cfg.data.monatNetto}/${cfg.data.kaufNetto}`);
    const mo = await post("/api/signup", { ...DATEN("neu-monatlich@betrieb.test", "Neu Monatlich"), paket: "monatlich" });
    const ein = await post("/api/signup", { ...DATEN("neu-einmal@betrieb.test", "Neu Einmal"), paket: "einmal", zahlart: "rechnung" });
    check(mo.status === 200 && /\/pay\//.test(mo.data.url || "") && ein.status === 410, "Monatlich lässt sich abschließen, Einmalzahlung nicht mehr", `${mo.status} ${ein.status}`);
    const ge = await admin("einladen", { body: { email: "geschenk-neu@betrieb.test", firma: "Geschenk Neu", senden: false } });
    check(ge._status === 410, "Admin-Einladung (0 € Einrichtung, keine Provision) ist abgeschaltet: 410", `HTTP ${ge._status}`);
    // Abgebrochene Entwürfe im Paket Risikofrei: keine Erinnerung mit Sackgassen-Link
    const storeMod = await import("../netlify/functions/_lib/store.mjs");
    const alt = new Date(Date.now() - 3 * 864e5).toISOString();
    // Normale Adressen (keine .test-Adresse): Test-Adressen bekommen seit 23.11.2026 nie eine Abbruch-Mail, das Risikofrei-Nein soll aber am Paket liegen
    const ERF = "entwurf-rf@studio-beispiel.de", EMO = "entwurf-mo@studio-beispiel.de";
    await storeMod.saveStudio({ id: "st_entwurf_rf", email: ERF, firma: "Entwurf Risikofrei", inhaber: "X", status: "entwurf", paket: "risikofrei", modell: "provision", zahlart: "provision", createdAt: alt });
    await storeMod.saveStudio({ id: "st_entwurf_mo", email: EMO, firma: "Entwurf Monatlich", inhaber: "X", status: "entwurf", paket: "monatlich", modell: "kauf", zahlart: "abo", createdAt: alt });
    await domain.taeglicheJobs();
    check(mailsAn(ERF).length === 0 && mailsAn(EMO).some((m) => /Fast geschafft/.test(m.subject)), "Erinnerung an abgebrochene Abschlüsse: Entwurf Monatlich ja, Entwurf Risikofrei nein", `${mailsAn(ERF).length}/${mailsAn(EMO).length}`);
    const erinn = mailsAn(EMO).find((m) => /Fast geschafft/.test(m.subject));
    check(Boolean(erinn) && !/Risikofrei|10 ?%/i.test(erinn.html), "Erinnerungs-Mail erwähnt Risikofrei nicht mehr", "");
    // --- Website ---
    const seiten = ["/", "/studios.html", "/start.html", "/ratgeber.html", "/tattoo-finanzieren.html", "/ratenzahlung-tattoostudio.html", "/tattoo-anzahlung.html", "/video.html", "/raten.html", "/sitemap.xml"];
    for (const pf of seiten) {
      // Der echte, belegte Fall „900 € per Klarna“ (Abschnitt [data-beleg], 07.11.2026) ist kein Risikofrei-Versprechen und bleibt ausgenommen
      const t = (await (await fetch(BASE + pf)).text()).replace(/<section[^>]*\bdata-beleg\b[\s\S]*?<\/section>/g, "").replace(/<p class="hero-beleg">[\s\S]*?<\/p>/g, "");
      const treffer = (t.match(/risikofrei|0 € Einrichtung|10 ?(&nbsp;)? ?%|900 ?(&nbsp;)?€|0 ?(&nbsp;)?€ Grundgeb|Grundgebühr|ohne Fixkosten|nur bei Zahlung|Keine Zahlungen über Tattoofin = keine Kosten/gi) || []);
      check(treffer.length === 0, `${pf}: kein Risikofrei-Versprechen mehr („Risikofrei“, 10 %, 900 €, 0 € Einrichtung/Grundgebühr, Fixkosten)`, treffer.slice(0, 3).join(" | "));
    }
    for (const pf of ["/", "/studios.html"]) {
      const t = await (await fetch(BASE + pf)).text();
      const auf = (t.match(/href="\/start(?:\.html)?\?paket=(\w+)/g) || []).map((x) => x.replace(/.*paket=/, ""));
      check(auf.every((x) => x === "monatlich") && !/href="\/start[^"]*einmal/.test(t), `${pf}: kein Start-Knopf zeigt auf Einmalzahlung`, [...new Set(auf)].join(","));
    }
    const lp = await (await fetch(BASE + "/")).text();
    check(/class="knopf" href="\/start\.html"[^>]*>1 Woche testen<\/a>/.test(lp) && !/Min\.<\/a>|\d&nbsp;Min/.test(lp), "Hero-Knopf: „1 Woche testen“ (seit 17.11.2026) → /start.html (keine ungemessene Minutenangabe)", "");
    const wann = await (await fetch(BASE + "/")).text();
    check(/11,50(&nbsp;|\u00a0| )€ pro Woche inkl\. MwSt\./.test(wann) && /rund 50(&nbsp;|\u00a0| )€ im Monat, wöchentlich abgebucht/.test(wann) && !/999 €|49,90/.test(wann) && /class="betrag">11,50<span class="eur">€/.test(wann) && /9,66(&nbsp;|\u00a0| )€ netto/.test(wann) && !/58,31|49&nbsp;€ netto/.test(wann) && /nur für Unternehmer/i.test(wann), "Preise auf der Startseite: 11,50 € pro Woche inkl. MwSt. (auch in der Preis-Überschrift), rund 50 € im Monat, klein 9,66 € netto, kein 49,90 €, kein 58,31 €, nur für Unternehmer, keine 999 €", "");
    check(/Achtung! Kreditaufnahme kostet Geld\./.test(wann), "Pflicht-Warnhinweis steht weiter auf der Startseite", "");
    // --- Bestandsstudio läuft unverändert ---
    const pt = await json("/api/portal", {}, best.cookie);
    check(pt.status === 200 && pt.data.studio.paket === "risikofrei" && pt.data.studio.provisionProzent === 10 && pt.data.studio.modell === "provision", "Bestandsstudio: Dashboard lädt, Paket Risikofrei, 10 %", `HTTP ${pt.status} ${pt.data.studio?.paket}`);
    const zl = await post("/api/portal/zahlung", { betrag: "1000", kunde: "Bestandskunde", email: "bk@kunde.test", beschreibung: "Unterarm" }, best.cookie);
    check(zl.status === 201 && /\/z\/zl_/.test(zl.data.link), "Bestandsstudio: Zahlungslink erstellen", `${zl.status}`);
    const stt = await post("/api/pay", { z: zl.data.zahlung.id, inhaltOk: true });
    const cs18 = await lastSession(); const pd18 = cs18.payment_intent_data || {};
    check(stt.status === 200 && pd18.transfer_data?.destination === eb.konto && Number(pd18.application_fee_amount) === 10000, "Bestandsstudio: Checkout als Destination Charge, Provision 100,00 € (10 % von 1.000 €)", `fee=${pd18.application_fee_amount}`);
    await stripeBezahlen(stt.data.url, "card");
    const z18 = (await detail(best.id)).zahlungen.find((z) => z.id === zl.data.zahlung.id);
    check(z18?.status === "bezahlt" && z18.gebuehrBruttoCent === 10000, "Bestandsstudio: Zahlung bezahlt, Provision gebucht", `${z18?.status} ${z18?.gebuehrBruttoCent}`);
    check(/900,00/.test(mailAnMit("bestand@betrieb.test", /Zahlung eingegangen/)?.html || "") && Boolean(mailAnMit("bk@kunde.test", /Danke für deine Zahlung/)), "Bestandsstudio: Mails (Zahlung eingegangen mit 900 €, Danke an den Kunden)", "");
    const er = await post(`/api/portal/erstattung/${zl.data.zahlung.id}`, { betrag: "100" }, best.cookie); await wait(300);
    const ze = (await detail(best.id)).zahlungen.find((z) => z.id === zl.data.zahlung.id);
    check(er.status === 200 && ze.erstattetCent === 10000 && ze.gebuehrErstattetCent > 0, "Bestandsstudio: Teil-Erstattung 100 € läuft, Provision kommt anteilig zurück", `${er.status} erstattet=${ze?.erstattetCent} prov zurück=${ze?.gebuehrErstattetCent}`);
    const monat = new Date().toISOString().slice(0, 7);
    const echt = await admin("abrechnung", { body: { monat, dryRun: false } });
    const dd = await detail(best.id);
    const ab = dd.abrechnungen?.find((a) => a.monat === monat);
    const erw = dd.zahlungen.filter((z) => ["bezahlt", "erstattet"].includes(z.status)).reduce((a, z) => a + (z.gebuehrBruttoCent - (z.gebuehrErstattetCent || 0)), 0);
    check(echt._status === 200 && Boolean(ab) && ab.provisionBruttoCent === erw && Boolean(mailAnMit("bestand@betrieb.test", /Abrechnung/)), "Bestandsstudio: Monatsrechnung wird erstellt und gemailt", `${ab?.provisionBruttoCent} ct`);
    // Klarna-Stichtag 20.11.2026 für Bestandsstudios bleibt: 1 Sekunde davor Klarna, am Stichtag nur Karte/Wallets
    const stz = await post("/api/portal/zahlung", { betrag: "900", kunde: "Stichtag Test", email: "st@kunde.test", beschreibung: "Stichtag" }, best.cookie);
    const infoPay = async () => (await json(`/api/pay?z=${stz.data.zahlung.id}`)).data;
    process.env.TF_JETZT = "2026-11-19T22:59:59Z";
    const vorSt = await infoPay();
    process.env.TF_JETZT = "2026-11-19T23:00:00Z";
    const amSt = await infoPay();
    process.env.TF_JETZT = BASIS_ZEIT;
    check(vorSt.zahlung.zahlarten.includes("klarna") && JSON.stringify(amSt.zahlung.zahlarten) === '["card"]', "Bestandsstudio: Klarna-Stichtag 20.11.2026 gilt weiter (davor Klarna, ab 00:00 nur Karte/Wallets)", `${vorSt.zahlung.zahlarten} → ${amSt.zahlung.zahlarten}`);
  } finally {
    process.env.RISIKOFREI_NEU = "1"; process.env.EINMAL_NEU = "1";
  }
});

// =====================================================================================================
await abschnitt("19 Optik nach dem Entfernen von Risikofrei: Hero-Knopf, zwei Paket-Karten, kein Querscrollen auf 14 Größen", async () => {
  const GROESSEN = [[320, 568], [375, 667], [390, 844], [414, 896], [430, 932], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440]];
  const SEITEN = [["/", ".auftakt-knopf .knopf", "#preis .preis-schild"], ["/?utm_content=tv-a", ".auftakt-knopf .knopf", "#preis .preis-schild"], ["/?utm_content=tv-d", ".auftakt-knopf .knopf", "#preis .preis-schild"], ["/studios.html", ".auftakt-knopf .knopf", "#preis .preis-schild"], ["/start.html?paket=risikofrei", null, "#f"]];
  const probleme = [];
  for (const [w, h] of GROESSEN) {
    for (const [pf, cta, karten] of SEITEN) {
      const p = await neueSeite({ width: w, height: h });
      await p.goto(BASE + pf, { waitUntil: "load" });
      await p.waitForTimeout(450);
      await p.addStyleTag({ content: "html{scroll-behavior:auto!important}" });
      const m = await p.evaluate(([cta, karten]) => {
        const out = { quer: document.documentElement.scrollWidth > innerWidth, karten: document.querySelectorAll(karten).length };
        if (cta) {
          const el = document.querySelector(cta), r = el.getBoundingClientRect();
          out.imErsten = r.top >= 0 && r.bottom <= innerHeight;
          // Flache Handys quer: die feste Leiste unten mit „Jetzt starten“ zählt als Knopf im ersten Bildschirm
          const lk = document.querySelector(".leiste .knopf"); if (!out.imErsten && lk) { const l = lk.getBoundingClientRect(); out.imErsten = getComputedStyle(lk.closest(".leiste")).visibility === "visible" && l.height > 0 && l.top >= 0 && l.bottom <= innerHeight; }
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const q = el.getBoundingClientRect(), top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
          out.frei = Boolean(top) && (el === top || el.contains(top));
          out.text = el.textContent.trim();
        }
        // Karten: gleich breit, nichts ragt über den Rand
        const ks = [...document.querySelectorAll(karten)].map((k) => k.getBoundingClientRect());
        out.rand = ks.every((r) => r.left >= -1 && r.right <= innerWidth + 1);
        // Runde 2b: Knöpfe und das Anfrage-Formular (/studios, aufgeklappt) werden nicht rechts abgeschnitten (.bogen hat overflow:hidden, Querscrollen sieht das nicht)
        document.querySelectorAll("details.anfrage").forEach((d) => { d.open = true; });
        out.abgeschnitten = [...document.querySelectorAll("main .knopf, .formular-karte, .anfrage-satz, .auftakt h1")]
          .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1 || (e.classList.contains("knopf") && e.scrollWidth > e.clientWidth + 1)); })
          .map((e) => (e.className || e.tagName) + ":" + e.textContent.trim().slice(0, 24));
        return out;
      }, [cta, karten]);
      if (m.quer || m.karten !== 1 || !m.rand || m.abgeschnitten.length || (cta && (!m.imErsten || !m.frei))) probleme.push(`${pf} ${w}x${h}: ${JSON.stringify(m)}`);
      await p.context().close();
    }
  }
  check(probleme.length === 0, "14 Größen × 5 Seiten (Start, Varianten tv-a und tv-d, /studios, /start): kein Querscrollen, Hero-Knopf im ersten Bildschirm und nach Scrollen nicht verdeckt (Cookie-Fenster), genau 1 Preis-Karte, nichts ragt über den Rand, kein Knopf und kein Anfrage-Formular rechts abgeschnitten", probleme.slice(0, 2).join(" ; ") || "70 Seitenaufrufe geprüft");
  // Einfache Anmeldung (16.11.2026): Knopf „Weiter zur Zahlung“ bei 390×844 im ersten Bildschirm, bei 375×667 höchstens ein kurzer Scroll (≤ 120 px)
  const knopfLage = [];
  for (const [w, h, extra] of [[390, 844, 0], [375, 667, 120], [768, 1024, 0], [1440, 900, 0]]) {
    const p = await neueSeite({ width: w, height: h });
    await p.goto(BASE + "/start.html", { waitUntil: "load" }); await p.waitForTimeout(300);
    const unten = await p.evaluate(() => document.getElementById("submit").getBoundingClientRect().bottom);
    knopfLage.push(`${w}x${h}:${Math.round(unten)}`);
    if (unten > h + extra) probleme.push(`/start ${w}x${h}: Knopf unten bei ${Math.round(unten)} px`);
    await p.context().close();
  }
  check(!probleme.some((x) => x.startsWith("/start ")), "/start: Knopf bei 390×844, 768×1024, 1440×900 im ersten Bildschirm, bei 375×667 höchstens ein kurzer Scroll", knopfLage.join(" "));
});

// =====================================================================================================
await abschnitt("19 Altstudio stellt um: Zustimmung, 29 €, neues eigenes Konto, alte Zahlungen bleiben richtig", async () => {
  process.env.RISIKOFREI_NEU = "1";
  const a = await anmelden("risikofrei", "umstellung@betrieb.test", "Umstell Studio");
  const eb = await einrichten(a.id, a.cookie);
  await admin(`studio/${a.id}/live`, { body: {} });
  delete process.env.RISIKOFREI_NEU;
  const altKonto = eb.konto;
  // Eine bezahlte Provisions-Zahlung und ein noch offener Link aus der Zeit davor
  const z1 = (await post("/api/portal/zahlung", { betrag: "500", kunde: "Alt Bezahlt", email: "alt@example.com", beschreibung: "Vor der Umstellung" }, a.cookie)).data.zahlung;
  const r1 = await post("/api/pay", { z: z1.id, inhaltOk: true });
  await stripeBezahlen(r1.data.url, "card");
  const z2 = (await post("/api/portal/zahlung", { betrag: "300", kunde: "Alt Offen", beschreibung: "Offener Link" }, a.cookie)).data.zahlung;
  const r2 = await post("/api/pay", { z: z2.id, inhaltOk: true });
  check(Boolean(r2.data.url), "Vorher: offener Link hat eine Bezahlsitzung über die Plattform", "");

  // Ohne Angebot geht nichts, und ohne senden:true geht keine Mail raus
  const ohne = await post("/api/portal/umstellung", { unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true } }, a.cookie);
  check(ohne.status === 409, "Ohne Angebot keine Umstellung", `HTTP ${ohne.status}`);
  const mailsVor = mailsAn("umstellung@betrieb.test").length;
  // Angebot muss unter dem neuen Monatspreis liegen, die Mail verspricht „den günstigeren Preis“
  const gleich = await admin(`studio/${a.id}/umstellung`, { body: { monatNetto: 4193 } });
  check(gleich._status === 400 && mailsAn("umstellung@betrieb.test").length === mailsVor, "Angebot zum normalen Preis (4193) wird abgelehnt, „günstiger“ stimmt immer", `HTTP ${gleich._status}`);
  const ang = await admin(`studio/${a.id}/umstellung`, { body: { monatNetto: 2900 } });
  check(ang.ok && ang.gesendet === false && /29,00 €|29 €/.test(ang.html) && /Achtung! Kreditaufnahme kostet Geld/.test(ang.html) && mailsAn("umstellung@betrieb.test").length === mailsVor, "Angebot: nur Vorschau, keine Mail ohne senden:true, Preis + Pflichtsatz im Text", ang.betreff);
  // Zweite Mail „Jetzt upgraden“ (Domenic 17.11.2026): Vorschau ohne Versand, Inhalt, Knopf = Login-Link direkt in den Studio-Bereich
  const up = await admin(`studio/${a.id}/umstellung-upgrade`, { body: {} });
  check(up.ok && up.gesendet === false && mailsAn("umstellung@betrieb.test").length === mailsVor && (up.html.match(/>Jetzt upgraden</g) || []).length === 2
    && /34,51 € im Monat<\/b> inkl\. 19 % USt\. \(29,00 € netto\)/.test(up.html) && /Neue Studios zahlen.*49,90 € im Monat inkl\. MwSt\./.test(up.html) && !/41,93/.test(up.html) && /iPhone-App/.test(up.html)
    && /nur noch mit Karte, Apple Pay und Google Pay, ohne Klarna/.test(up.html) && /Achtung! Kreditaufnahme kostet Geld/.test(up.html) && /Verbraucherkrediten/.test(up.html) && !/paypal|sofort/i.test(up.html)
    && /Dein Bestandskunden-Preis: 34,51 € im Monat inkl\. 19 % USt\. \(29,00 € netto\)/.test(up.text) && /Jetzt upgraden: http/.test(up.text),
    "Upgrade-Mail: nur Vorschau ohne senden:true, Preis netto + brutto, Vergleich neue Studios, ohne Upgrade nur Karte, Pflichtsatz, Knopf 2×, Klartext-Fassung", up.betreff);
  // Preis „29 € brutto“ (Domenic 17.11.2026): 2437 Cent netto → 29,00 € inkl. USt.
  { const { mails } = await import("../netlify/functions/_lib/emails.mjs"); const m29 = mails.umstellungUpgrade({ firma: "X", inhaber: "Alex" }, { monatNetto: 2437, loginUrl: "https://x.test/a" });
    check(/29,00 € im Monat<\/b> inkl\. 19 % USt\. \(24,37 € netto\)/.test(m29.html) && Math.round(2437 * 1.19) === 2900, "Bestandskunden-Preis 29 € brutto = 24,37 € netto (2437 × 1,19 = 29,00 €)", ""); }
  const upLink = ((up.html.match(/href="([^"]*\/api\/auth\?token=[^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
  const upU = new URL(upLink);
  const upLogin = await fetch(BASE + "/api/auth", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: upU.searchParams.get("token"), next: upU.searchParams.get("next") }) });
  const upCookie = (upLogin.headers.get("set-cookie") || "").split(";")[0];
  check(upU.searchParams.get("next") === "/app.html" && [302, 303].includes(upLogin.status) && /\/app\.html$/.test(upLogin.headers.get("location") || "") && Boolean(upCookie),
    "Knopf „Jetzt upgraden“: Login-Link meldet das Studio an und führt in den Studio-Bereich", `HTTP ${upLogin.status} ${upLogin.headers.get("location")}`);
  const upDash = (await json("/api/portal", {}, upCookie)).data;
  check(upDash.studio?.id === a.id && upDash.studio?.umstellungAngebot?.monatNetto === 2900, "Nach dem Klick: Studio-Bereich zeigt das Angebot 29 € (Karte „Neu ab 20.11.“)", "");
  const upSend = await admin(`studio/${a.id}/umstellung-upgrade`, { body: { senden: true } });
  check(upSend.gesendet === true && mailsAn("umstellung@betrieb.test").filter((m) => /Bestandskunden-Preis zum Upgraden/.test(m.subject)).length === 1, "Upgrade-Mail mit senden:true geht genau einmal raus", upSend.betreff);
  const dash = (await json("/api/portal", {}, a.cookie)).data;
  check(dash.studio.umstellungAngebot?.monatNetto === 2900, "Dashboard zeigt das Angebot", "");
  const ohneHaken = await post("/api/portal/umstellung", { unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true } }, a.cookie);
  check(ohneHaken.status === 400, "Ohne KMU-Häkchen keine Umstellung", `HTTP ${ohneHaken.status}`);

  // Nur Zustimmung, noch nicht bezahlt: alles bleibt wie es ist (kein Wechsel durch Schweigen oder Abbruch)
  const zu = await post("/api/portal/umstellung", { unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true } }, a.cookie);
  const cs = (await sessions()).find((x) => x.url === zu.data.url || zu.data.url?.includes(x.id));
  const vorBezahlt = await detail(a.id);
  check(zu.status === 200 && vorBezahlt.studio.modell === "provision" && Number(cs?.line_items?.[0]?.price_data?.unit_amount) === 2900 && cs?.excluded_payment_method_types?.includes("klarna") && cs?.mode === "subscription", "Checkout: Abo 29 € netto, Klarna ausgeschlossen, Paket noch unverändert", `${vorBezahlt.studio.modell}`);

  await stripeBezahlen(zu.data.url, "card");
  await wait(300);
  const nach = await detail(a.id);
  const sn = nach.studio;
  check(sn.modell === "kauf" && sn.paket === "monatlich" && sn.monatNetto === 2900 && sn.status === "einrichtung" && sn.stripe.accountId === null && sn.stripe.altKonto?.accountId === altKonto && sn.stripe.subscriptionId, "Nach Zahlung: Monatlich 29 €, altes Konto vermerkt, neues Konto fehlt noch", JSON.stringify(sn.stripe.altKonto));
  check(sn.vertrag.version === "2026-12h" && sn.vertrag.monatNetto === 2900 && sn.vertrag.kmu === true && sn.vertragAlt?.length === 1, "Neuer Vertrag gespeichert (Sonderpreis 29 € bleibt), alter bleibt nachvollziehbar", sn.vertrag.version);
  check(mailsAn("umstellung@betrieb.test").some((m) => /Wechsel ist bestätigt/.test(m.subject)), "Bestätigung per Mail", "");
  const upNach = await admin(`studio/${a.id}/umstellung-upgrade`, { body: {} });
  check(upNach._status === 409, "Nach dem Upgrade: keine Upgrade-Mail mehr möglich", `HTTP ${upNach._status}`);

  // Altes Konto meldet sich: darf den Status nicht verfälschen
  const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
  const wAlt = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "account.updated", { id: altKonto, charges_enabled: true, payouts_enabled: true, details_submitted: true }, altKonto);
  check(wAlt === 200, "Meldung vom alten Konto wird angenommen", `HTTP ${wAlt}`);
  await wait(200);
  check(!(await detail(a.id)).studio.stripe.chargesEnabled, "Meldung vom alten Konto schaltet das Studio nicht frei", "");

  // Neues Konto: Standard, Klarna auch nach dem Stichtag, offener Link ohne Provision direkt aufs neue Konto
  const neu = await einrichten(a.id, a.cookie);
  const st = await mockState();
  const neuKonto = neu.konto;
  check(neuKonto && neuKonto !== altKonto && st.accounts[neuKonto]?.type === "standard", "Neues Konto ist ein eigenes Standard-Konto", neuKonto);
  await admin(`studio/${a.id}/live`, { body: {} });
  process.env.TF_JETZT = "2026-11-21T12:00:00+01:00";
  const offen = await post("/api/pay", { z: z2.id, inhaltOk: true });
  const csNeu = await lastSession();
  check(offen.status === 200 && csNeu.account === neuKonto && !csNeu.payment_intent_data?.application_fee_amount && !csNeu.payment_intent_data?.transfer_data && [].concat(csNeu.payment_method_types).join() === "card,klarna", "Offener Link läuft nach dem Stichtag direkt aufs neue Konto, keine Provision, Klarna bleibt", [].concat(csNeu.payment_method_types).join());
  delete process.env.TF_JETZT;
  process.env.TF_JETZT = "2026-11-02T12:00:00+01:00";
  const zAlt = (await detail(a.id)).zahlungen.find((x) => x.id === z1.id);
  check(zAlt.abwicklung === "plattform" && zAlt.gebuehrBruttoCent === 5000, "Alte Zahlung bleibt als Provisions-Zahlung erhalten", `${zAlt.abwicklung} ${zAlt.gebuehrBruttoCent}`);
  const erst = await post(`/api/portal/erstattung/${z1.id}`, { betrag: "100" }, a.cookie);
  check(erst.status === 200, "Erstattung einer alten Zahlung funktioniert nach der Umstellung", `HTTP ${erst.status}`);
  const monat = (zAlt.bezahltAm || "").slice(0, 7);
  const abr = await admin("abrechnung", { body: { monat, dryRun: true } });
  const zeile = (abr.ergebnis || abr || []).find?.((x) => x.studio === "Umstell Studio");
  check(Boolean(zeile), "Monatsabrechnung erfasst die alten Provisions-Zahlungen weiter", JSON.stringify(zeile || {}).slice(0, 100));
  delete process.env.TF_JETZT;

  // Kündigung durch den Anbieter: erst Vorschau, dann nur mit senden:true, nicht vom Studio rücknehmbar
  process.env.RISIKOFREI_NEU = "1";
  const k = await anmelden("risikofrei", "kuendig@betrieb.test", "Kuendig Studio");
  delete process.env.RISIKOFREI_NEU;
  const vs = await admin(`studio/${k.id}/kuendigen`, { body: {} });
  check(/31\.12\.2026|31\.01\.2027/.test(vs.html) && !/01\.01\.2027/.test(vs.html), "Kündigungsmail nennt den letzten Tag des Monats", vs.zum);
  check(vs.gesendet === false && (await detail(k.id)).studio.status !== "gekuendigt" && !mailsAn("kuendig@betrieb.test").some((m) => /Kündigung deines/.test(m.subject)), "Kündigung: ohne senden:true nur Vorschau", vs.zum);
  const ks = await admin(`studio/${k.id}/kuendigen`, { body: { senden: true } });
  const kd = (await detail(k.id)).studio;
  const zurueck = await json("/api/portal/kuendigung", { method: "DELETE" }, k.cookie);
  check(ks.gesendet === true && kd.status === "gekuendigt" && kd.kuendigung.durchAnbieter === true && zurueck.status === 409 && mailsAn("kuendig@betrieb.test").some((m) => /Kündigung deines/.test(m.subject)), "Kündigung gesendet, Studio kann sie nicht selbst zurücknehmen", `${kd.status} ${zurueck.status}`);
  const { anbieterKuendigungZum } = await import("../netlify/functions/_lib/domain.mjs");
  check(anbieterKuendigungZum(new Date("2026-11-30T10:00:00Z")).startsWith("2026-12-31") && anbieterKuendigungZum(new Date("2026-11-02T10:00:00Z")).startsWith("2026-12-31") && anbieterKuendigungZum(new Date("2026-12-01T10:00:00Z")).startsWith("2027-01-31"), "Frist: Kündigung bis 30.11. wirkt zum 31.12., ab 01.12. zum 31.01.", "");
});

// =====================================================================================================
await abschnitt("19b Sonderpreis 19 € brutto (Antisocial, Domenic 17.11.2026): schon zugestimmt, Upgrade-Mail-Fassung, Knopf → Zahlung 15,97 € netto", async () => {
  process.env.RISIKOFREI_NEU = "1";
  const a = await anmelden("risikofrei", "sonderpreis@betrieb.test", "Sonder Studio");
  await einrichten(a.id, a.cookie);
  await admin(`studio/${a.id}/live`, { body: {} });
  delete process.env.RISIKOFREI_NEU;
  const ang = await admin(`studio/${a.id}/umstellung`, { body: { monatNetto: 1597 } });
  // Zustimmung im Studio-Bereich, Kasse danach abgebrochen (wie bei Antisocial am 14.11.)
  const zu = await post("/api/portal/umstellung", { unterzeichner: "Sam Sonder", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true } }, a.cookie);
  check(ang.ok && zu.status === 200 && (await detail(a.id)).studio.modell === "provision", "Zustimmung zu 15,97 € netto, noch nicht bezahlt: Paket bleibt Risikofrei", "");
  const up = await admin(`studio/${a.id}/umstellung-upgrade`, { body: {} });
  check(/nur noch die erste Zahlung zu deinem Sonderpreis/.test(up.betreff) && /schon zugestimmt/.test(up.html) && /Dein Sonderpreis/.test(up.html)
    && /19,00 € im Monat<\/b> inkl\. 19 % USt\. \(15,97 € netto\)/.test(up.html) && /iPhone-App/.test(up.html) && /ersten Monatszahlung über 19,00 €|erste Monatszahlung über 19,00 €/.test(up.html)
    && !/neue Studios|im Studio-Bereich zustimmen/.test(up.html) && (up.html.match(/>Jetzt upgraden</g) || []).length === 2 && /Achtung! Kreditaufnahme kostet Geld/.test(up.html),
    "Upgrade-Mail für schon zugestimmte Studios: Sonderpreis 15,97 € netto = 19,00 € brutto, kein Vergleich mit neuen Studios, keine zweite Zustimmung, Knopf 2×", up.betreff);
  const u = new URL(((up.html.match(/href="([^"]*\/api\/auth\?token=[^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&"));
  const login = await fetch(BASE + "/api/auth", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: u.searchParams.get("token"), next: u.searchParams.get("next") }) });
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  const dash = (await json("/api/portal", {}, cookie)).data;
  check(Boolean(cookie) && dash.studio?.umstellungAngebot?.monatNetto === 1597 && Boolean(dash.studio?.umstellungAngebot?.zugestimmtAm), "Knopf → angemeldet im Studio-Bereich, Angebot zeigt „schon zugestimmt“ (Knopf „Erste Monatszahlung bezahlen“)", "");
  const zahl = await post("/api/portal/umstellung", { nurZahlen: true }, cookie);
  const cs = (await sessions()).find((x) => zahl.data?.url && (x.url === zahl.data.url || zahl.data.url.includes(x.id)));
  check(zahl.status === 200 && Number(cs?.line_items?.[0]?.price_data?.unit_amount) === 1597 && (cs?.line_items?.[0]?.tax_rates || []).length === 1 && cs?.mode === "subscription" && cs?.excluded_payment_method_types?.includes("klarna"),
    "Ohne zweite Zustimmung direkt zur Kasse: Abo 15,97 € netto + 19 % USt. (= 19,00 €), ohne Klarna", JSON.stringify(cs?.line_items?.[0]?.price_data || {}));
  await stripeBezahlen(zahl.data.url, "card");
  await wait(300);
  const s = (await detail(a.id)).studio;
  check(s.modell === "kauf" && s.paket === "monatlich" && s.monatNetto === 1597 && s.vertrag?.monatNetto === 1597, "Nach der Test-Zahlung: Paket Monatlich zum Sonderpreis 15,97 € netto, Vertrag mit diesem Preis", `${s.modell} ${s.monatNetto}`);
  // Persönliches Nachfassen bei abgebrochener Anmeldung (Domenic 17.11.2026): Vorschau, Versand genau einmal, Nummer + Fortsetzen-Link
  { const e = await anmelden("monatlich", "nachfassen@betrieb.test", "Nachfass Studio");
    const vor = await admin(`studio/${e.id}/nachfassen`, { body: {} });
    const ein = await admin(`studio/${e.id}/nachfassen`, { body: { senden: true } });
    const zwei = await admin(`studio/${e.id}/nachfassen`, { body: { senden: true } });
    const nf = mailsAn("nachfassen@betrieb.test").filter((m) => /Kurze Frage zu deiner Tattoofin-Anmeldung/.test(m.subject));
    check(vor.gesendet === false && /0162 4502375/.test(vor.html) && /wa\.me\/491624502375/.test(vor.html) && /49,90 € im Monat inkl\. MwSt\./.test(vor.html) && /start\.html\?resume=/.test(vor.html) && !/sofort|nur noch|letzte Chance/i.test(vor.html)
      && ein.gesendet === true && zwei._status === 409 && nf.length === 1, "Nachfass-Mail: Vorschau, Nummer für Fragen, Preis 49,90 €, Fortsetzen-Link, kein Druck, Versand genau einmal", vor.betreff); }
  { const m = (await import("../netlify/functions/_lib/emails.mjs")).mails.anmeldungNachfassen({ inhaber: "karl", firma: "x", createdAt: new Date().toISOString() }, { resumeUrl: "x" });
    check(/Hey Karl,/.test(m.text), "Anrede: Vorname immer mit großem Anfangsbuchstaben (karl → Karl)", m.text.split("\n")[2]); }
  // Ohne Zustimmung geht „nur zahlen“ nicht
  process.env.RISIKOFREI_NEU = "1";
  const b = await anmelden("risikofrei", "ohnezustimmung@betrieb.test", "Ohne Zustimmung");
  delete process.env.RISIKOFREI_NEU;
  { await admin(`studio/${b.id}/umstellung`, { body: { monatNetto: 2900 } }); const nz = await post("/api/portal/umstellung", { nurZahlen: true }, b.cookie); check(nz.status === 409, "„Nur zahlen“ ohne vorherige Zustimmung → 409", `HTTP ${nz.status}`); }
});

// =====================================================================================================
await abschnitt("20 Preis seit 15.11.2026: 49,90 € inkl. MwSt. (41,93 € netto), ohne Gratiszeit; Bestandskunden behalten ihren Preis", async () => {
  const cfg = (await json("/api/config")).data;
  check(cfg.monatNetto === 4193 && cfg.ustProzent === 19, "Konfiguration: 4193 Cent netto, 19 % USt.", `${cfg.monatNetto}/${cfg.ustProzent}`);
  // Neuer Web-Abschluss Monatlich: Stripe-Checkout 4193 netto + exklusiver Steuersatz 19 % → 4990 brutto, keine Gratiszeit
  const a = await post("/api/signup", { ...DATEN("preis-4990@betrieb.test", "Preis Studio"), paket: "monatlich" });
  const sid = new URL(a.data.url || "http://x/").pathname.split("/").pop();
  const cs = (await sessions()).find((x) => x.id === sid);
  const li = cs?.line_items?.[0] || {};
  const netto = Number(li.price_data?.unit_amount), steuer = Math.round(netto * 19 / 100);
  check(a.status === 200 && cs?.mode === "subscription" && netto === 4193 && li.price_data?.recurring?.interval === "month", "Checkout: Abo-Modus, 4193 Cent netto im Monat", `${cs?.mode} ${netto}`);
  check(Array.isArray(li.tax_rates) && li.tax_rates.length === 1 && netto + steuer === 4990 && Number(cs.amount_total) === 4990, "Brutto genau 49,90 € (4193 + 797 USt. = 4990, wie Stripe mit exklusivem Satz rechnet)", `${netto}+${steuer}=${netto + steuer} sim=${cs?.amount_total}`);
  const sd = cs?.subscription_data || {};
  check(sd.trial_period_days === undefined && sd.trial_end === undefined && cs?.trial_period_days === undefined && cs?.trial_end === undefined && !/trial/.test(JSON.stringify(cs || {})), "Keine Gratiszeit auf der Website (kein trial_period_days/trial_end)", JSON.stringify(sd).slice(0, 90));
  const st = (await detail(cs?.client_reference_id)).studio || {};
  check(st.monatNetto === 4193 && st.vertrag?.monatNetto === 4193 && st.vertrag?.version === "2026-12h", "Studio speichert seinen Preis (4193) und die Vertragsfassung 2026-12h (Lauf mit ABO_INTERVALL=monat)", `${st.monatNetto}/${st.vertrag?.monatNetto}/${st.vertrag?.version}`);
  const mo = mailAnMit("monatlich@betrieb.test", /Willkommen/) || {};
  check(/49,90 € im Monat inkl\. MwSt\. \(41,93 € netto\)/.test((mo.html || "") + (mo.text || "")) && !/58,31|49,00 € netto/.test((mo.html || "") + (mo.text || "")), "Willkommens-Mail (neues Studio): 49,90 € im Monat inkl. MwSt. (41,93 € netto)", (mo.subject || "").slice(0, 60));

  // Bestandskunde mit 49 € netto: Preis bleibt in Daten, Mails und Stripe-Abo unverändert
  const storeMod = await import("../netlify/functions/_lib/store.mjs");
  const { mails: M } = await import("../netlify/functions/_lib/emails.mjs");
  const subsVor = JSON.stringify((await mockState()).subscriptions || {});
  const bestand = { id: "st_bestand_49", email: "bestand-49@betrieb.test", firma: "Bestand 49", inhaber: "Alex Muster", status: "live", paket: "monatlich", modell: "kauf", zahlart: "abo", monatNetto: 4900, createdAt: "2026-10-20T10:00:00Z", slug: "bestand-49",
    vertrag: { version: "2026-12", monatNetto: 4900, paket: "monatlich" }, stripe: { customerId: "cus_bestand", subscriptionId: "sub_bestand" } };
  await storeMod.saveStudio(bestand);
  const bd = (await detail(bestand.id)).studio || {};
  check(bd.monatNetto === 4900 && bd.vertrag?.monatNetto === 4900 && bd.vertrag?.version === "2026-12", "Bestandsstudio: monatNetto 4900 und alte Vertragsfassung bleiben", `${bd.monatNetto}/${bd.vertrag?.version}`);
  const m1 = M.aboGestartet(bestand, { betragCent: 5831 }), t1 = m1.html + m1.text;
  check(/58,31 € im Monat inkl\. MwSt\. \(49,00 € netto\)/.test(t1) && !/41,93|49,90/.test(t1), "Bestandsstudio: Mail nennt weiter seinen Preis (49,00 € netto), nicht den neuen", "");
  // Altdatensatz Monatlich ohne gespeichertes monatNetto: Mail nennt den alten Preis wie Portal/App (4900), nicht den neuen
  const ohnePreis = { ...bestand, id: "st_ohne_preis", monatNetto: undefined };
  const m0 = M.aboGestartet(ohnePreis, { betragCent: 5831 }), l0 = M.live(ohnePreis), t0 = m0.html + m0.text + l0.html + l0.text;
  check(/58,31 € im Monat inkl\. MwSt\. \(49,00 € netto\)/.test(t0) && !/41,93|49,90/.test(t0), "Altdatensatz ohne monatNetto: Mail nennt 49,00 € netto, gleicher Ersatzwert wie Portal und App", "");
  const appJs = fs.readFileSync(path.join(root, "public/js/app.js"), "utf8") + fs.readFileSync(path.join(root, "public/js/portal.js"), "utf8");
  check((appJs.match(/s\.monatNetto \|\| 4900/g) || []).length >= 3 && (await import("../netlify/functions/_lib/config.mjs")).CFG.monatNettoAlt === 4900, "Ersatzwert 4900 einheitlich in Mails, Portal und App", "");
  const m2 = M.umstellungAngebot({ ...bestand, modell: "provision" }, { monatNetto: 2900, antwortBis: "2026-11-30", loginUrl: "x" });
  check(/29,00 € netto im Monat/.test(m2.html) && /Neue Studios zahlen 49,90 € im Monat inkl\. MwSt\./.test(m2.html) && !/41,93/.test(m2.html), "Sonderpreis 29 € (Altstudio) bleibt in der Mail, Vergleich mit dem Preis für neue Studios (hier Monat, Lauf mit ABO_INTERVALL=monat)", "");
  check(JSON.stringify((await mockState()).subscriptions || {}) === subsVor, "Keine Änderung an bestehenden Stripe-Abos", "");

  // Verträge: aktuelle Fassung 41,93 € netto (49,90 € inkl. USt.), Archive fest auf 49 €
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const text = async (u) => { await pg.goto(BASE + u, { waitUntil: "networkidle" }); await wait(300); return pg.evaluate(() => document.body.innerText); };
  const v = await text("/vertrag.html");
  check(/9,66 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 11,50 €\) je Abrechnungswoche/.test(v) && /9,66 € netto zzgl\. USt\. \(11,50 € inkl\. USt\.\) je Abrechnungswoche/.test(v) && /Fassung 2026-12i/.test(v) && /Die Rechnungen werden elektronisch \(PDF\) im Kundenkonto bereitgestellt; der Kunde ist damit einverstanden\./.test(v) && /Bestandsverträge:/.test(v) && !/Aufsteller/i.test(v) && /Knopf „1 Woche testen“ bzw. „Weiter zur Zahlung“/.test(v) && /direkt im Formular prüfen und korrigieren/.test(v) && /\(Firma, Name, E-Mail\)/.test(v) && !/Bestellknopf im letzten Schritt|Schaltfläche „Zurück“|Anschrift, Vertreter/.test(v), "vertrag.html: 9,66 € netto (11,50 € inkl. USt.) je Abrechnungswoche, Fassung 2026-12i, Rechnungen elektronisch (PDF), Bestandsverträge unverändert, ohne QR-Aufsteller, Vertragsschluss passend zur einfachen Anmeldung", "");
  { const t12d = await text("/vertrag-2026-12d.html"), h12d = await (await fetch(BASE + "/vertrag-2026-12d.html")).text();
    check(/41,93 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 49,90 €\)/.test(t12d) && /Archivfassung 2026-12d/.test(t12d) && /noindex/.test(h12d) && /Bestellknopf im letzten Schritt/.test(t12d) && !/data-cfg="monatPreis/.test(h12d), "Archiv 2026-12d: abrufbar (noindex), Preis fest, alter Wortlaut zum Vertragsschluss", ""); }
  { const t12c = await text("/vertrag-2026-12c.html");
    check(/41,93 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 49,90 €\)/.test(t12c) && /Archivfassung 2026-12c/.test(t12c) && /QR-Aufsteller/.test(t12c), "Archiv 2026-12c: Preis fest 41,93 € netto (49,90 € inkl. USt.), Aufsteller wie damals vereinbart", ""); }
  for (const [u, n] of [["/vertrag-2026-12b.html", "2026-12b"], ["/vertrag-2026-12.html", "2026-12"], ["/vertrag-2026-11.html", "2026-11"], ["/vertrag-2026-10d.html", "2026-10d"]]) {
    const t = await text(u);
    check(/49 € netto zzgl\. U/.test(t) && !/41,93|49,90/.test(t), `Archiv ${n}: Monatspreis fest 49 € netto, nicht der neue Preis`, "");
  }
  const ar = await fetch(BASE + "/vertrag-2026-12b.html");
  check(/noindex/.test(await ar.text()), "Archiv 2026-12b: noindex", "");
  // Abschluss-Seite: Preis mit Cent, nie gerundet auf „42 €“/„50 €“
  const sv = await text("/start.html");
  check(/49,90 €/.test(sv) && /41,93 € netto/.test(sv) && !/\b42 €|\b50 €|58,31/.test(sv), "start.html: 49,90 € im Monat inkl. MwSt., klein 41,93 € netto (keine Rundung)", "");
  await ctx.close();
});

// =====================================================================================================
await abschnitt("21 Testwoche (Domenic 17.11.2026): 7 Tage testen, Karte hinterlegen, Erinnerung, erste Abbuchung danach, Kündigen in der Testwoche kostenlos; automatisches Nachfassen; Herkunft im Admin", async () => {
  const { CFG } = await import("../netlify/functions/_lib/config.mjs");
  const { mails: M } = await import("../netlify/functions/_lib/emails.mjs");
  const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
  const storeMod = await import("../netlify/functions/_lib/store.mjs");
  const vorher = CFG.testTage;
  // Gespeicherte Test-Mails haben nur HTML → lesbarer Text für die Prüfungen
  const tx = (m) => String(m?.html || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ");
  CFG.testTage = 7;
  delete process.env.TF_JETZT;
  try {
    const cfg = (await json("/api/config")).data;
    check(cfg.testTage === 7 && cfg.vertragVersion === "2026-12h", "Konfiguration: Testwoche 7 Tage, Vertrag 2026-12h (Lauf mit ABO_INTERVALL=monat)", `${cfg.testTage}/${cfg.vertragVersion}`);

    // Abschluss mit Testwoche
    const EM = "testwoche@betrieb.test";
    const a = await anmelden("monatlich", EM, "Testwoche Studio", { quelle: { source: "meta", medium: "paid", campaign: "tf-studios-2026-11-kombi", content: "d2-sieger" } });
    const cs = (await sessions()).find((x) => x.client_reference_id === a.id) || {};
    const sd = cs.subscription_data || {};
    check(a.r.status === 200 && cs.mode === "subscription" && Number(sd.trial_period_days) === 7 && sd.trial_settings?.end_behavior?.missing_payment_method === "cancel"
      && cs.payment_method_collection === "if_required" && Number(cs.amount_total) === 0 && Number(cs.line_items?.[0]?.price_data?.unit_amount) === 4193 && sd.metadata?.testTage === "7",
      "Kasse: Abo 41,93 € netto mit 7 Tagen Testwoche OHNE Karte (payment_method_collection if_required, 25.12.2026), heute 0 €, ohne Zahlungsmittel am Ende → Abo endet", JSON.stringify(sd).slice(0, 120));
    check(/^Heute 0 €, keine Karte nötig: 7 Tage testen\. .*49,90 € im Monat inkl\. MwSt\., monatlich kündbar\. Ohne Karte endet der Test automatisch, es entstehen keine Kosten\.$/.test(cs.custom_text?.submit?.message || "")
      && !/hinterlegst du deine Karte sicher|außer du kündigst vorher/.test(cs.custom_text?.submit?.message || ""),
      "Kasse: Hinweis über dem Knopf „Heute 0 €, keine Karte nötig … Ohne Karte endet der Test automatisch, es entstehen keine Kosten“", cs.custom_text?.submit?.message);
    { const idem = Object.entries((await mockState()).idem || {}).filter(([k, v]) => k.startsWith("cs-abo-" + a.id) && v?.id === cs.id).map(([k]) => k);
      check(idem.length === 1 && /-t7-ok$/.test(idem[0]), "Kasse: neuer Idempotenz-Schlüssel (…-t7-ok), alte Sitzungen mit Kartenpflicht werden nicht wiederverwendet", idem[0]); }
    const s0 = (await detail(a.id)).studio || {};
    check(s0.testTage === 7 && s0.vertrag?.testTage === 7 && s0.vertrag?.version === "2026-12h" && s0.quelle?.content === "d2-sieger", "Studio speichert Testwoche (7) im Vertrag 2026-12h und die Herkunft (UTM)", `${s0.testTage}/${s0.vertrag?.version}/${JSON.stringify(s0.quelle)}`);

    await stripeBezahlen(a.r.data.url, "card");
    await wait(400);
    const s1 = (await detail(a.id)).studio || {};
    const dauer = Date.parse(s1.testBis || "") - Date.now();
    check(s1.status === "einrichtung" && Boolean(s1.testBis) && !s1.bezahltAm && dauer > 6.9 * 864e5 && dauer <= 7 * 864e5 && s1.testKarte === false, "Nach der Kasse (ohne Karte): Studio in Einrichtung, Testwoche bis in 7 Tagen, noch nicht als bezahlt markiert, testKarte = false", `${s1.status} ${s1.testBis} bezahlt=${s1.bezahltAm || "-"} karte=${s1.testKarte}`);
    const mStart = mailAnMit(EM, /Deine Testwoche läuft bis/);
    check(Boolean(mStart) && /Bis dahin zahlst du nichts/.test(tx(mStart)) && /49,90 € im Monat inkl\. MwSt\. \(41,93 € netto\)/.test(tx(mStart)) && /Ohne Karte endet dein Test am .* automatisch\. Es entstehen keine Kosten\./.test(tx(mStart))
      && !/abgebucht von deiner hinterlegten Karte/.test(tx(mStart)) && !mailAnMit(EM, /Paket Monatlich läuft/) && Boolean(mailAnMit(EM, /Willkommen/)), "Mails: Willkommen + „Deine Testwoche läuft bis …“ (0 € heute, Karte erst vor dem Ende, ohne Karte keine Kosten), KEINE „erste Monatszahlung ist da“-Mail", mStart?.subject);
    check(mailsAn("admin@betrieb.test").some((m) => /Neue Testwoche gestartet/.test(m.subject) && /d2-sieger/.test(m.html)), "Admin-Mail „Neue Testwoche gestartet“ mit Herkunft der Anmeldung", "");
    const dk = (await json(`/api/signup?id=${a.id}`, {}, a.cookie)).data || {};
    check(dk.testBis === s1.testBis && dk.status === "einrichtung", "Danke-Seite bekommt das Ende der Testwoche (für Text und Messung StartTrial statt Purchase)", dk.testBis);
    const danke = fs.readFileSync(path.join(root, "public/danke.html"), "utf8"), track = fs.readFileSync(path.join(root, "public/js/tf-track.js"), "utf8"), capi = fs.readFileSync(path.join(root, "netlify/functions/capi.mjs"), "utf8");
    check(/track\("StartTrial"/.test(danke) && /StartTrial: 1/.test(track) && /"StartTrial"/.test(capi), "Messung: Start der Testwoche = Meta-Ereignis StartTrial (Pixel + Conversions API), nicht Purchase", "");
    const ue = await admin("uebersicht");
    const k = (ue.studios || []).find((x) => x.id === a.id) || {};
    check(k.probe === true && k.zahlend === false && k.testBis === s1.testBis && /d2-sieger/.test(k.herkunft || "") && ue.kennzahlen.zahlend.probe >= 1, "Admin-Übersicht: Studio „in Probezeit“ (zählt noch nicht als zahlend), Testwoche-Ende und Herkunft sichtbar", JSON.stringify({ probe: k.probe, zahlend: k.zahlend, herkunft: k.herkunft }));

    // Erinnerung ca. 2 Tage vor Ende, genau einmal
    const vorEnde = new Date(Date.parse(s1.testBis) - 2 * 864e5);
    const r0 = await domain.taeglicheJobs(new Date(Date.parse(s1.testBis) - 4 * 864e5));
    const r1 = await domain.taeglicheJobs(vorEnde);
    const r2 = await domain.taeglicheJobs(vorEnde);
    const mEnde = mailsAn(EM).filter((m) => /Deine Testwoche endet am/.test(m.subject));
    const mKarte = mailsAn(EM).filter((m) => /Karte hinterlegen, sonst endet dein Test am/.test(m.subject));
    check(!r0.some((x) => /^testwoche-(endet-bald|karte-fehlt)$/.test(x[0]) && x[1] === "Testwoche Studio") && r1.some((x) => x[0] === "testwoche-karte-fehlt" && x[1] === "Testwoche Studio") && !r2.some((x) => x[1] === "Testwoche Studio" && /^testwoche-/.test(x[0])) && mKarte.length === 1 && mEnde.length === 0
      && /Willst du mit Tattoofin weitermachen\? Dann hinterlege jetzt deine Karte/.test(tx(mKarte[0])) && /49,90 €/.test(tx(mKarte[0])) && /Ohne Karte endet dein Test am .* automatisch und dein Zugang wird pausiert\. Es entstehen keine Kosten/.test(tx(mKarte[0])) && /\/api\/karte\?id=/.test(mKarte[0].html),
      "Ohne Karte: 2 Tage vor Ende genau einmal „Karte hinterlegen, sonst endet dein Test am …“ mit Knopf (/api/karte), nicht 4 Tage vorher, keine „läuft einfach weiter“-Mail", mKarte[0]?.subject);
    // Studio-Bereich: Hinweis + Knopf, Karte hinterlegen (Stripe-Checkout „setup“) → Karte am Abo und am Kunden
    const pv = ((await json("/api/portal", {}, a.cookie)).data || {}).studio || {};
    check(pv.testwoche?.karteFehlt === true && pv.testwoche?.bis === s1.testBis, "Studio-Bereich: testwoche.karteFehlt = true (Hinweis + Knopf „Karte hinterlegen“)", JSON.stringify(pv.testwoche));
    const kk = await post("/api/portal/karte", {}, a.cookie);
    const csK = (await sessions()).find((x) => x.mode === "setup" && x.client_reference_id === a.id) || {};
    check(kk.status === 200 && csK.customer === s1.stripe.customerId && csK.metadata?.typ === "karte" && csK.setup_intent_data?.metadata?.subscriptionId === s1.stripe.subscriptionId && [].concat(csK.payment_method_types).join() === "card"
      && /Heute wird nichts abgebucht/.test(csK.custom_text?.submit?.message || ""), "Knopf „Karte hinterlegen“: Stripe-Checkout im Modus setup, gleicher Kunde, Metadaten mit Abo, nur Karte (inkl. Apple/Google Pay), „Heute wird nichts abgebucht“", JSON.stringify(csK.metadata));
    await stripeBezahlen(kk.data.url, "card");
    await wait(300);
    const stK = await mockState(), subK = stK.subscriptions[s1.stripe.subscriptionId] || {}, kuK = stK.customers[s1.stripe.customerId] || {};
    const sK = (await detail(a.id)).studio || {};
    const mHint = mailAnMit(EM, /Deine Karte ist hinterlegt/);
    check(Boolean(subK.default_payment_method) && kuK.invoice_settings?.default_payment_method === subK.default_payment_method && sK.testKarte === true && Boolean(sK.karteHinterlegtAm) && Boolean(mHint)
      && mailsAn("admin@betrieb.test").some((m) => /Karte hinterlegt: Testwoche geht in Paket Monatlich über/.test(m.subject)),
      "Karte hinterlegt (Webhook checkout.session.completed mode=setup): Karte ist default_payment_method am Abo und am Kunden, Studio merkt sich die Karte, Mail „Deine Karte ist hinterlegt“ + Admin-Mail", subK.default_payment_method);
    const pv2 = ((await json("/api/portal", {}, a.cookie)).data || {}).studio || {};
    const karteNochmal = await post("/api/portal/karte", {}, a.cookie);
    check(pv2.testwoche?.karteFehlt === false && pv2.testwoche?.karteHinterlegt === true && karteNochmal.status === 409, "Danach kein Hinweis „Karte fehlt“ mehr, zweiter Karten-Checkout abgelehnt (409)", JSON.stringify(pv2.testwoche));

    // Erste Abbuchung nach der Testwoche (Stripe: invoice.paid mit Betrag > 0)
    const w = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.paid", { id: "in_testwoche_1", customer: s1.stripe.customerId, subscription: s1.stripe.subscriptionId, amount_paid: 4990, number: "TEST-TW1", hosted_invoice_url: "https://example.test/rechnung", billing_reason: "subscription_cycle", metadata: {} });
    await wait(300);
    const s2 = (await detail(a.id)).studio || {};
    const mBez = mailAnMit(EM, /Paket Monatlich läuft/);
    check(w === 200 && Boolean(s2.bezahltAm) && Boolean(mBez) && /49,90 €/.test(tx(mBez)) && mailsAn("admin@betrieb.test").some((m) => /Testwoche vorbei: erste Monatszahlung bezahlt/.test(m.subject)),
      "Nach der Testwoche: erste Abbuchung 49,90 € → Studio zählt als zahlend, Mail „Paket Monatlich läuft“ + Admin-Mail", `${s2.bezahltAm}`);
    const ue2 = await admin("uebersicht");
    const k2 = (ue2.studios || []).find((x) => x.id === a.id) || {};
    check(k2.zahlend === true && k2.probe === false, "Admin-Übersicht: nach der ersten Abbuchung zahlend, nicht mehr in Probezeit", JSON.stringify({ zahlend: k2.zahlend, probe: k2.probe }));
    const r3 = await domain.taeglicheJobs(vorEnde);
    check(!r3.some((x) => x[1] === "Testwoche Studio" && x[0] === "testwoche-endet-bald"), "Nach der ersten Zahlung keine Testwochen-Erinnerung mehr", "");

    // Kündigung in der Testwoche: Abo endet mit der Testwoche, nichts wird abgebucht
    const EK = "testwoche-kuendigt@betrieb.test";
    const b = await anmelden("monatlich", EK, "Testwoche Kuendigt");
    await stripeBezahlen(b.r.data.url, "card");
    await wait(400);
    const b1 = (await detail(b.id)).studio || {};
    const kd = await post("/api/portal/kuendigung", { grund: "Test: passt nicht" }, b.cookie);
    await wait(200);
    const b2 = (await detail(b.id)).studio || {};
    const sub = ((await mockState()).subscriptions || {})[b1.stripe?.subscriptionId] || {};
    const mK = mailAnMit(EK, /Deine Kündigung ist eingegangen/);
    check(kd.status === 200 && b2.status === "gekuendigt" && sub.cancel_at_period_end === true && Math.abs(Date.parse(b2.kuendigung?.zum) - Date.parse(b1.testBis)) < 60e3
      && Boolean(mK) && /Du hast in der Testwoche gekündigt\. Es wird nichts abgebucht\./.test(tx(mK)), "Kündigung in der Testwoche: Abo endet zum Ende der Testwoche (Stripe cancel_at_period_end), Mail „Es wird nichts abgebucht“", `${b2.kuendigung?.zum} vs ${b1.testBis}`);
    const r4 = await domain.taeglicheJobs(new Date(Date.parse(b1.testBis) - 2 * 864e5));
    check(!r4.some((x) => x[1] === "Testwoche Kuendigt" && x[0] === "testwoche-endet-bald"), "Gekündigt in der Testwoche: keine „Testwoche endet“-Erinnerung", "");

    // Mails in einfacher Sprache: Nachfass-Mail nennt die Testwoche, „heute“ bei gleicher Anmeldung am selben Tag
    const nf = M.anmeldungNachfassen({ inhaber: "eva", firma: "x", createdAt: "2026-11-17T09:00:00Z" }, { resumeUrl: "https://x", jetzt: new Date("2026-11-17T11:00:00Z") });
    const nf2 = M.anmeldungNachfassen({ inhaber: "eva", firma: "x", createdAt: "2026-11-14T09:00:00Z" }, { resumeUrl: "https://x", jetzt: new Date("2026-11-17T11:00:00Z") });
    check(/danke für deine Anmeldung heute\./.test(nf.text) && /danke für deine Anmeldung am 14\.11\.2026\./.test(nf2.text) && /Du kannst Tattoofin 1 Woche testen\. Heute 0 €, keine Karte nötig\. Willst du danach weitermachen, kostet es 49,90 € im Monat inkl\. MwSt\./.test(nf.text) && /Ohne Karte endet der Test automatisch, es entstehen keine Kosten/.test(nf.text),
      "Nachfass-Mail: „heute“ bzw. Datum, Hinweis „1 Woche testen, keine Karte nötig, danach 49,90 €“", nf.text.split("\n").slice(2, 4).join(" "));

    // Automatisches Nachfassen (stündlich): ca. 2 Stunden nach dem Abbruch, nur tagsüber, nie an Tests, höchstens einmal
    const NF = "nachfass-auto@studio-beispiel.de";
    // Eigene Nummern: DATEN() teilt die Nummer mit allen abgeschlossenen Test-Studios → sonst greift „schon abgeschlossen“ (seit 23.11.2026)
    const c = await anmelden("monatlich", NF, "Auto Nachfass Studio", { telefon: "0151 9000021", studioTelefon: "0951 9000021", quelle: { source: "meta", medium: "paid", campaign: "tf-studios-2026-11-kombi", content: "d2-sieger" } });
    const t = await anmelden("monatlich", "auto-test@tattoofin.de", "TEST Claude – bitte löschen");
    for (const [id, am] of [[c.id, "2026-11-17T09:00:00.000Z"], [t.id, "2026-11-17T09:00:00.000Z"]]) {
      const s = await storeMod.getStudio(id); s.vertrag.akzeptiertAm = am; s.createdAt = am; await storeMod.saveStudio(s);
    }
    const zuFrueh = await domain.anmeldungenNachfassen(new Date("2026-11-17T10:00:00Z"));
    const jetztOk = await domain.anmeldungenNachfassen(new Date("2026-11-17T11:30:00Z"));
    const nochmal = await domain.anmeldungenNachfassen(new Date("2026-11-17T12:30:00Z"));
    const mNf = mailsAn(NF).filter((m) => /Kurze Frage zu deiner Tattoofin-Anmeldung/.test(m.subject));
    const c1 = (await detail(c.id)).studio || {};
    check(!zuFrueh.some((x) => x[1] === "Auto Nachfass Studio") && jetztOk.some((x) => x[1] === "Auto Nachfass Studio") && !nochmal.some((x) => x[1] === "Auto Nachfass Studio") && mNf.length === 1
      && Boolean(c1.nachgefasstAm) && c1.nachgefasstAuto === true && /start\.html\?resume=/.test(mNf[0].html) && /1 Woche testen/.test(tx(mNf[0])) && /0162 4502375/.test(tx(mNf[0])),
      "Automatisch: nicht nach 1 Stunde, nach 2,5 Stunden genau eine Nachfass-Mail (Fortsetzen-Link, Testwoche, WhatsApp), danach nicht nochmal", `${mNf.length} Mail(s)`);
    check(!jetztOk.some((x) => /TEST Claude/.test(x[1])) && mailsAn("auto-test@tattoofin.de").filter((m) => /Kurze Frage/.test(m.subject)).length === 0, "Test-Anmeldungen (Firma „TEST …“, Adresse @tattoofin.de, .test, example.com, Quelle „…test“) bekommen nie eine Nachfass-Mail", "");
    const manuell = await admin(`studio/${c.id}/nachfassen`, { body: { senden: true } });
    check(manuell._status === 409, "Admin-Knopf „Nachfassen“ danach gesperrt (gleiche Sperre, keine zweite Mail)", `HTTP ${manuell._status}`);
    // Nachts: Abbruch 20:30 Uhr → um 23 Uhr nichts, am nächsten Morgen ab 8 Uhr
    const n = await anmelden("monatlich", "nachfass-nacht@studio-beispiel.de", "Nacht Studio", { telefon: "0151 9000022", studioTelefon: "0951 9000022" });
    { const s = await storeMod.getStudio(n.id); s.vertrag.akzeptiertAm = "2026-11-17T19:30:00.000Z"; s.createdAt = s.vertrag.akzeptiertAm; await storeMod.saveStudio(s); }
    const nachts = await domain.anmeldungenNachfassen(new Date("2026-11-17T22:00:00Z"));
    const morgens = await domain.anmeldungenNachfassen(new Date("2026-11-18T07:15:00Z"));
    check(!nachts.some((x) => x[1] === "Nacht Studio") && morgens.some((x) => x[1] === "Nacht Studio"), "Abbruch um 20:30 Uhr: um 23 Uhr keine Mail, am nächsten Morgen um 8:15 Uhr", "");
    const alt = await anmelden("monatlich", "nachfass-alt@studio-beispiel.de", "Alt Studio", { telefon: "0151 9000023", studioTelefon: "0951 9000023" });
    { const s = await storeMod.getStudio(alt.id); s.vertrag.akzeptiertAm = "2026-11-01T09:00:00.000Z"; s.createdAt = s.vertrag.akzeptiertAm; await storeMod.saveStudio(s); }
    const spaet = await domain.anmeldungenNachfassen(new Date("2026-11-17T11:30:00Z"));
    check(!spaet.some((x) => x[1] === "Alt Studio"), "Abbrüche älter als 7 Tage bekommen keine automatische Nachfass-Mail mehr", "");
    const ue3 = await admin("uebersicht");
    const e3 = (ue3.entwuerfe || []).find((x) => x.id === c.id) || {};
    check(/meta · paid · tf-studios-2026-11-kombi · d2-sieger/.test(e3.herkunft || "") && e3.nachgefasstAuto === true, "Admin-Übersicht „Abgebrochen“: Herkunft der Anmeldung (Anzeige) und „automatisch nachgefasst“ sichtbar", e3.herkunft);
    const liste = (await studios()).find((x) => x.id === c.id) || {};
    check(liste.quelle?.content === "d2-sieger", "Admin-Studioliste enthält die Herkunft (quelle)", JSON.stringify(liste.quelle));

    // Geplante Einmal-Info „jetzt mit Testwoche“ (Domenic 18.11.2026): Vorschau, Planung, Versand genau einmal zur geplanten Zeit, nur offene Anmeldungen
    { const EI = "testwoche-info@studio-beispiel.de";
      const i1 = await anmelden("monatlich", EI, "Info Studio");
      const vor = await admin(`studio/${i1.id}/testwoche-info`, { body: {} });
      const plan = await admin(`studio/${i1.id}/testwoche-info`, { body: { am: "2026-11-18T12:00:00+01:00" } });
      const frueh = await domain.geplanteInfoMails(new Date("2026-11-18T10:30:00Z"));
      const punkt = await domain.geplanteInfoMails(new Date("2026-11-18T11:00:00Z"));
      const nochmal = await domain.geplanteInfoMails(new Date("2026-11-18T12:00:00Z"));
      const mi = mailsAn(EI).filter((m) => /Neu bei Tattoofin: 1 Woche testen/.test(m.subject));
      const again = await admin(`studio/${i1.id}/testwoche-info`, { body: { senden: true } });
      check(vor.gesendet === false && !vor.geplant && /Du kannst Tattoofin jetzt 1 Woche testen/.test(vor.text) && /Heute 0 €, keine Karte nötig\./.test(vor.text) && !/Du hinterlegst nur deine Karte/.test(vor.text) && /start\.html\?resume=/.test(vor.html)
        && plan.geplant === "2026-11-18T11:00:00.000Z" && !frueh.some((x) => x[1] === "Info Studio") && punkt.some((x) => x[0] === "testwoche-info" && x[1] === "Info Studio")
        && !nochmal.some((x) => x[1] === "Info Studio") && mi.length === 1 && again._status === 409,
        "Testwochen-Info: Vorschau, geplant für 12:00 Uhr, vorher nichts, um 12 Uhr genau eine Mail (Fortsetzen-Link), danach gesperrt", `${plan.geplant} · ${mi.length} Mail(s)`);
      const i2 = await anmelden("monatlich", "testwoche-info-fertig@studio-beispiel.de", "Info Fertig Studio");
      await admin(`studio/${i2.id}/testwoche-info`, { body: { am: "2026-11-18T12:00:00+01:00" } });
      { const s = await storeMod.getStudio(i2.id); s.status = "einrichtung"; await storeMod.saveStudio(s); }
      const r2 = await domain.geplanteInfoMails(new Date("2026-11-18T11:05:00Z"));
      check(r2.some((x) => x[0] === "testwoche-info-uebersprungen" && x[1] === "Info Fertig Studio") && mailsAn("testwoche-info-fertig@studio-beispiel.de").filter((m) => /Neu bei Tattoofin/.test(m.subject)).length === 0,
        "Testwochen-Info: Wer sich bis dahin fertig angemeldet hat, bekommt keine Mail", ""); }

    // Anmeldeseite + Startseite + Vertrag mit Testwoche
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pg = await ctx.newPage();
    await pg.goto(BASE + "/start.html", { waitUntil: "networkidle" }); await wait(300);
    const st = await pg.evaluate(() => ({ h1: document.querySelector("h1").textContent.trim(), preis: document.getElementById("anm-preis").textContent.replace(/\s+/g, " ").trim(), knopf: document.getElementById("submit").textContent.replace(/\s+/g, " ").trim(), sicher: document.getElementById("anm-sicher").textContent, unten: document.getElementById("submit").getBoundingClientRect().bottom, quer: document.documentElement.scrollWidth > innerWidth }));
    check(st.h1 === "1 Woche testen." && /^Heute 0 €\. Danach 49,90 € im Monat · inkl\. MwSt\. · monatlich kündbar/.test(st.preis.replace(/ /g, " ")) && st.knopf.replace(/ /g, " ") === "1 Woche testen · heute 0 €"
      && /Heute 0 €, keine Karte nötig\.\s*Karte erst, wenn du weitermachen willst\./.test(st.sicher.replace(/\u00a0/g, " ")) && st.unten <= 844 && !st.quer,
      "/start (390×844): „1 Woche testen.“, „Heute 0 €. Danach 49,90 € im Monat“, Knopf „1 Woche testen · heute 0 €“ im ersten Bildschirm, Hinweis „keine Karte nötig“, kein Querscrollen", JSON.stringify(st).slice(0, 160));
    await pg.goto(BASE + "/", { waitUntil: "networkidle" }); await wait(300);
    const lp = await pg.evaluate(() => ({ knopf: document.querySelector(".auftakt-knopf .knopf")?.textContent.trim(), zeile: document.querySelector(".auftakt-fuss .preiszeile")?.textContent.replace(/ /g, " "), unten: document.querySelector(".auftakt-knopf .knopf")?.getBoundingClientRect().bottom }));
    check(lp.knopf === "1 Woche testen" && /Danach 11,50 € pro Woche · rund 50 € im Monat, wöchentlich abgebucht/.test(lp.zeile || "") && lp.unten <= 844, "Startseite: Hero-Knopf „1 Woche testen“, darunter „Danach 11,50 € pro Woche · rund 50 € im Monat, wöchentlich abgebucht“, im ersten Bildschirm", JSON.stringify(lp));
    await pg.goto(BASE + "/vertrag.html", { waitUntil: "networkidle" }); await wait(300);
    const v = await pg.evaluate(() => document.body.innerText);
    check(/Fassung 2026-12i/.test(v) && /Testzeitraum: Wird in der Online-Bestellung ein Testzeitraum angezeigt/.test(v) && /ohne dass eine Vergütung anfällt/.test(v) && /nur einmal gewährt/.test(v) && /Knopf „1 Woche testen“/.test(v) && /Für Kündigungen im Testzeitraum gilt § 5 Abs\. 5/.test(v),
      "Vertrag 2026-12i: § 5 Abs. 5 Testzeitraum (unentgeltlich, erste Abbuchung danach, Kündigung kostenlos, einmal je Kunde), § 7 verweist darauf", "");
    // Fassung 2026-12h (Domenic 25.12.2026): Testzeitraum ohne Zahlungsmittel; Archiv 2026-12g mit „hinterlegt bei Vertragsschluss“
    check(/Ein Zahlungsmittel ist für den Testzeitraum nicht nötig\. Möchte der Kunde nach dem Testzeitraum weitermachen, hinterlegt er vor dessen Ablauf ein Zahlungsmittel über Stripe; ohne Zahlungsmittel endet der Vertrag mit Ablauf des Testzeitraums ohne Kosten\./.test(v)
      && /von dem dann hinterlegten Zahlungsmittel eingezogen/.test(v) && !/Der Kunde hinterlegt bei Vertragsschluss ein Zahlungsmittel über Stripe/.test(v) && !/Haftung/.test(v.split("§ 5")[1]?.split("§ 6")[0] || ""),
      "Vertrag 2026-12h § 5 Abs. 5: kein Zahlungsmittel für den Testzeitraum nötig, weitermachen nur mit Zahlungsmittel vor Ablauf, sonst Ende ohne Kosten; erster Monatsbetrag vom dann hinterlegten Zahlungsmittel", "");
    await pg.goto(BASE + "/vertrag-2026-12g.html", { waitUntil: "networkidle" }); await wait(300);
    const v12g = await pg.evaluate(() => document.body.innerText), h12g = await (await fetch(BASE + "/vertrag-2026-12g.html")).text();
    check(/Archivfassung 2026-12g/.test(v12g) && /Fassung 2026-12g/.test(v12g) && /Der Kunde hinterlegt bei Vertragsschluss ein Zahlungsmittel über Stripe/.test(v12g) && /sofort vorübergehend sperren/.test(v12g)
      && /41,93 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 49,90 €\)/.test(v12g) && /noindex/.test(h12g),
      "Archiv 2026-12g: Zahlungsmittel bei Vertragsschluss, Sofort-Sperre, Preis fest, noindex", "");
    await pg.goto(BASE + "/vertrag-2026-12e.html", { waitUntil: "networkidle" }); await wait(300);
    const v12e = await pg.evaluate(() => document.body.innerText), h12e = await (await fetch(BASE + "/vertrag-2026-12e.html")).text();
    check(/Archivfassung 2026-12e/.test(v12e) && /41,93 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 49,90 €\)/.test(v12e) && !/Testzeitraum/.test(v12e) && /noindex/.test(h12e), "Archiv 2026-12e: ohne Testzeitraum, Preis fest, noindex", "");
    // Fassung 2026-12g (Domenic 30.11.2026): § 5 Abs. 3 Sofort-Sperre; Archiv 2026-12f mit der alten 7-Tage-Regel
    check(/sofort vorübergehend sperren/.test(v) && /informiert den Kunden darüber in Textform/.test(v) && /Die Sperre endet von selbst, sobald die offene Zahlung eingegangen ist und das Abonnement weiterläuft\. Wurde das Abonnement wegen Nichtzahlung beendet, schaltet der Anbieter den Zugang nach Klärung wieder frei\./.test(v)
      &&/Erstattungen an Endkunden, das Bezahlen offener Rechnungen und die Kündigung/.test(v) && !/mit einer Frist von 7 Tagen vorübergehend sperren/.test(v),
      "Vertrag 2026-12g § 5 Abs. 3: Sofort-Sperre, Information in Textform, endet von selbst, Auszahlung/Erstattung/Rechnung/Kündigung bleiben möglich", "");
    await pg.goto(BASE + "/vertrag-2026-12f.html", { waitUntil: "networkidle" }); await wait(300);
    const v12f = await pg.evaluate(() => document.body.innerText), h12f = await (await fetch(BASE + "/vertrag-2026-12f.html")).text();
    check(/Archivfassung 2026-12f/.test(v12f) && /Fassung 2026-12f/.test(v12f) && /mit einer Frist von 7 Tagen vorübergehend sperren/.test(v12f) && !/sofort vorübergehend sperren/.test(v12f)
      && /Testzeitraum: Wird in der Online-Bestellung/.test(v12f) && /41,93 € netto zzgl\. Umsatzsteuer \(bei 19 % Umsatzsteuer 49,90 €\)/.test(v12f) && /noindex/.test(h12f),
      "Archiv 2026-12f: alte Regel (Sperre nach 7 Tagen Ankündigung), mit Testzeitraum, Preis fest, noindex", "");
    await ctx.close();

    // Schalter aus: TESTWOCHE_TAGE=0 → Kasse ohne Testwoche (wie vor dem 17.11.)
    CFG.testTage = 0;
    const o = await anmelden("monatlich", "ohne-testwoche@betrieb.test", "Ohne Testwoche");
    const cso = (await sessions()).find((x) => x.client_reference_id === o.id) || {};
    check(cso.subscription_data?.trial_period_days === undefined && Number(cso.amount_total) === 4990 && !(o.s || {}).testTage, "Schalter TESTWOCHE_TAGE=0: Kasse ohne Testwoche, 49,90 € sofort", String(cso.amount_total));
  } finally {
    CFG.testTage = vorher;
    process.env.TF_JETZT = BASIS_ZEIT;
  }
});

// =====================================================================================================
await abschnitt("21b Testwoche ohne Karte (Domenic 25./26.12.2026): Erinnerung einmal (Webhook trial_will_end + Tagesjob), mit Karte keine, Testende ohne Karte → automatisch gesperrt + Mail, Karte hinterlegen → sofort entsperrt", async () => {
  const { CFG } = await import("../netlify/functions/_lib/config.mjs");
  const vorher = CFG.testTage;
  const tx = (m) => String(m?.html || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ");
  const stripePost = (pfad, felder) => fetch(STRIPE + "/v1" + pfad, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(felder) }).then((r) => r.json());
  CFG.testTage = 7;
  delete process.env.TF_JETZT;
  try {
    const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
    // A) Studio ohne Karte
    const EA = "ohne-karte@betrieb.test";
    const a = await anmelden("monatlich", EA, "Ohne Karte Studio");
    await stripeBezahlen(a.r.data.url, "card");
    await wait(400);
    const a1 = (await detail(a.id)).studio || {};
    const subA = (await mockState()).subscriptions[a1.stripe?.subscriptionId] || {};
    check(a1.testKarte === false && !subA.default_payment_method && subA.status === "trialing", "Kasse mit payment_method_collection if_required: Abo „trialing“ ohne Zahlungsmittel, Studio testKarte = false", `${subA.status} ${subA.default_payment_method}`);
    // Webhook trial_will_end (3 Tage vorher): Mail genau einmal, auch bei Wiederholung
    await mock(`trial-will-end/${a1.stripe.subscriptionId}`); await wait(300);
    await mock(`trial-will-end/${a1.stripe.subscriptionId}`); await wait(300);
    const rA = await domain.taeglicheJobs(new Date(Date.parse(a1.testBis) - 2 * 864e5));
    const mA = mailsAn(EA).filter((m) => /Karte hinterlegen, sonst endet dein Test am/.test(m.subject));
    const a2 = (await detail(a.id)).studio || {};
    check(mA.length === 1 && Boolean(a2.karteErinnertAm) && !rA.some((x) => x[1] === "Ohne Karte Studio" && /^testwoche-/.test(x[0])) && !mailAnMit(EA, /Deine Testwoche endet am/),
      "trial_will_end ohne Karte → Mail „Karte hinterlegen, sonst endet dein Test“ genau einmal (2. Ereignis und Tagesjob senden nichts mehr)", `${mA.length} Mails`);
    const linkA = ((/href="([^"]*\/api\/karte\?id=[^"]+)"/.exec(mA[0]?.html || "") || [])[1] || "").replace(/&amp;/g, "&");
    check(linkA.includes("id=" + a.id) && /[?&]t=/.test(linkA), "Mail-Knopf „Karte hinterlegen“: signierter Link /api/karte?id=…&t=…", linkA.slice(0, 60));
    // Sicherheit: ohne bzw. mit falschem Zeichen → Login-Seite
    const ohneT = await fetch(`${BASE}/api/karte?id=${a.id}`, { redirect: "manual" });
    const falschT = await fetch(`${BASE}/api/karte?id=${a.id}&t=abc`, { redirect: "manual" });
    const mitT = await fetch(linkA.replace(/^https?:\/\/[^/]+/, BASE).replace(/&amp;/g, "&"), { redirect: "manual" });
    check(ohneT.status === 302 && /login\.html/.test(ohneT.headers.get("location")) && /login\.html/.test(falschT.headers.get("location") || "") && mitT.status === 302 && /\/pay\/cs_/.test(mitT.headers.get("location") || ""),
      "/api/karte: ohne bzw. mit falschem Zeichen → Login; mit Link aus der Mail → Stripe-Checkout „setup“", mitT.headers.get("location"));
    // Vorher (Testwoche): Stripe-Konto fertig, Zahlungslink an einen Kunden geschickt, Kunde hat die Kasse schon geöffnet
    await einrichten(a.id, a.cookie);
    const zlA = await post("/api/portal/zahlung", { betrag: "200", kunde: "Kim Kunde", email: "kim@kunde.test", beschreibung: "Rose Unterarm" }, a.cookie);
    const zidA = zlA.data.zahlung?.id;
    const stA = await post("/api/pay", { z: zidA, inhaltOk: true });
    const csA = (await sessions()).find((x) => x.metadata?.tattoofinZahlung === zidA);
    check(zlA.status === 201 && Boolean(stA.data.url) && Boolean(csA), "Vorher (Testwoche): Zahlungslink angelegt, Kunde hat die Kasse geöffnet", `${zlA.status} ${csA?.id}`);
    // (a) Testende ohne Karte über das Ereignis customer.subscription.deleted → automatisch gesperrt (Abo-Sperre „Test beendet ohne Karte“)
    await mock(`testende/${a1.stripe.subscriptionId}`); await wait(500);
    const a3 = (await detail(a.id)).studio || {};
    const mEnde = mailsAn(EA).filter((m) => /Deine Testwoche ist vorbei: Zugang pausiert/.test(m.subject));
    check(a3.status === "einrichtung" && a3.aboSperre?.grund === "testende_ohne_karte" && !a3.aboSperre?.ab && a3.aboSperre?.quelle === "webhook" && !a3.kuendigung && Boolean(a3.stripe?.aboBeendetAm) && Boolean(a3.testendeAm),
      "(a) customer.subscription.deleted (Testende ohne Karte) → sofort gesperrt (Abo-Sperre „testende_ohne_karte“, ohne Frist), Status bleibt, keine Kündigung", JSON.stringify(a3.aboSperre || {}).slice(0, 120));
    check(mEnde.length === 1 && /Zugang/.test(tx(mEnde[0])) && /pausiert/.test(tx(mEnde[0])) && /keine Kosten/.test(tx(mEnde[0])) && /\/api\/karte\?id=/.test(mEnde[0].html) && /Karte hinterlegen und weitermachen/.test(mEnde[0].html)
      && mailsAn("admin@betrieb.test").some((m) => /Studio gesperrt: Test beendet ohne Karte/.test(m.subject) && m.html.includes("Ohne Karte Studio"))
      && !mailsAn("admin@betrieb.test").some((m) => /Abo Monatlich von Stripe beendet \(ohne Kündigung/.test(m.subject) && m.html.includes("Ohne Karte Studio")),
      "Mail „Zugang pausiert, mit Karte sofort weiter“ mit Knopf „Karte hinterlegen und weitermachen“, Admin-Mail „Studio gesperrt: Test beendet ohne Karte“", mEnde[0]?.subject);
    check(Boolean(a3.aboSperre?.kassenBeendet) && ((await sessions()).find((x) => x.id === csA?.id) || {}).status === "expired",
      "Vorher verschickter Zahlungslink: die schon geöffnete Kasse des Kunden wurde beendet (wie bei jeder Abo-Sperre)", a3.aboSperre?.kassenBeendet || "");
    // Ereignis kommt erneut → keine zweite Mail, keine Admin-Warnung
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "customer.subscription.deleted", (await mockState()).subscriptions[a1.stripe.subscriptionId]); await wait(300);
    check(mailsAn(EA).filter((m) => /Zugang pausiert/.test(m.subject)).length === 1 && Boolean(((await detail(a.id)).studio || {}).aboSperre), "Ereignis kommt erneut → keine zweite Mail, Sperre bleibt", "");
    // Tagesjob und Abo-Abgleich lassen die Sperre stehen und melden keinen „Zweifel“
    const adminVorJob = mailsAn("admin@betrieb.test").length;
    await domain.taeglicheJobs(new Date(Date.parse(a1.testBis) + 864e5));
    check(((await detail(a.id)).studio || {}).aboSperre?.grund === "testende_ohne_karte" && !mailsAn("admin@betrieb.test").slice(adminVorJob).some((m) => /Abo-Abgleich: bitte prüfen/.test(m.subject) && m.html.includes("Ohne Karte Studio")),
      "Tagesjob danach: Sperre bleibt, kein „Abo-Abgleich: bitte prüfen“ für dieses Studio", "");
    const ue = await admin("uebersicht");
    const kA = (ue.studios || []).find((x) => x.id === a.id) || {};
    check(kA.zahlend === false && kA.probe === false && kA.aboGesperrt === true && kA.statusText === "Gesperrt: Test beendet ohne Karte" && kA.testBeendetOhneKarte === true,
      "Admin-Übersicht: „Gesperrt: Test beendet ohne Karte“, nicht zahlend, keine Probezeit", JSON.stringify({ zahlend: kA.zahlend, probe: kA.probe, statusText: kA.statusText }));
    { const adminJs = await (await fetch(BASE + "/js/admin.js")).text();
      check(/Gesperrt: Test beendet ohne Karte/.test(adminJs) && /testBeendetOhneKarte/.test(adminJs) && /s\.probe \? '<span class="pille blau">Probezeit/.test(adminJs), "Admin-App: Pille und Detail „Gesperrt: Test beendet ohne Karte“, Pille „Probezeit“ nur bei probe", ""); }
    // (b) Gesperrtes Studio kann sich anmelden (frischer Login-Link), sieht nur den Sperr-Hinweis, Funktionen antworten mit Sperr-Code
    const llA = await admin(`studio/${a.id}/login-link`, { body: {} });
    const uA = new URL(llA.url);
    const loginA = await fetch(BASE + "/api/auth", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: uA.searchParams.get("token"), next: uA.searchParams.get("next") || "/app.html" }) });
    const ckA = (loginA.headers.get("set-cookie") || "").split(";")[0];
    const pA = await json("/api/portal", {}, ckA);
    check(Boolean(ckA) && pA.status === 403 && pA.data.code === "abo_gesperrt" && pA.data.error === "Deine Testwoche ist vorbei" && pA.data.sperre?.grund === "testende_ohne_karte" && pA.data.sperre?.rechnungUrl === "" && pA.data.monatNetto === 4193 && !pA.data.zahlungen,
      "(b) Anmelden geht weiter; GET /api/portal → 403 abo_gesperrt „Deine Testwoche ist vorbei“ (Grund, Preis), keine Daten", `${loginA.status} ${pA.status} ${pA.data.error}`);
    const wegeA = [await post("/api/portal/zahlung", { betrag: "100", kunde: "X" }, ckA), await post("/api/portal/checkliste", { punkt: "theke", erledigt: true }, ckA), await post("/api/portal/stripe-session", {}, ckA)];
    const kundeA = await post("/api/pay", { z: zidA, inhaltOk: true });
    const dashA = await post("/api/portal/stripe-dashboard", {}, ckA);
    check(wegeA.every((x) => x.status === 403 && x.data.code === "abo_gesperrt") && kundeA.status === 409 && kundeA.data.code === "studio_pausiert" && dashA.status === 200,
      "Gesperrt: Zahlungslink anlegen, Checkliste, Stripe-Bausteine → 403 abo_gesperrt; vorher verschickter Link → Kunde 409 „derzeit nicht möglich“; Stripe-Konto bleibt offen", `${wegeA.map((x) => x.status).join(",")} kunde=${kundeA.status} dash=${dashA.status}`);
    { const common = fs.readFileSync(path.join(root, "public/js/common.js"), "utf8");
      check(/Deine Testwoche ist vorbei\. Karte hinterlegen und weitermachen/.test(common) && /data-sperre="' \+ art/.test(common) && /"Karte hinterlegen und weitermachen"/.test(common) && /\/api\/portal\/karte/.test(common),
        "Sperr-Hinweis im Studio-Bereich: „Deine Testwoche ist vorbei. Karte hinterlegen und weitermachen“ mit Knopf (POST /api/portal/karte)", ""); }
    // (c) Karte hinterlegen und weitermachen (im gesperrten Zustand erreichbar) → neues Abo, Sperre sofort weg, Funktionen gehen wieder
    const w = await post("/api/portal/karte", {}, ckA);
    const csW = (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === a.id).at(-1) || {};
    check(w.status === 200 && csW.metadata?.neustart === "1" && !csW.subscription_data?.trial_period_days && !csW.subscription_data?.trial_end && Number(csW.amount_total) === 4990 && !csW.payment_method_collection,
      "(c) Knopf im gesperrten Zustand: Stripe-Checkout neues Abo ohne zweite Testwoche, erste Monatszahlung 49,90 € sofort", `${w.status} ${JSON.stringify(csW.metadata)}`);
    await stripeBezahlen(w.data.url, "card"); await wait(500);
    const a4 = (await detail(a.id)).studio || {};
    const subNeu = ((await mockState()).sessions[csW.id] || {}).subscription;
    check(!a4.aboSperre && a4.status === "einrichtung" && Boolean(a4.bezahltAm) && Boolean(subNeu) && subNeu !== a1.stripe.subscriptionId && a4.stripe?.subscriptionId === subNeu && !a4.kuendigung && Boolean(mailAnMit(EA, /Paket Monatlich läuft/))
      && (a4.aboSperreHistorie || []).some((x) => x.grund === "testende_ohne_karte" && x.aufgehoben === "neustart_mit_karte") && (a4.testendeHistorie || []).length === 1
      && mailsAn("admin@betrieb.test").some((m) => /Sperre aufgehoben/.test(m.subject) && m.html.includes("Ohne Karte Studio")),
      "Nach der Zahlung: Sperre sofort aufgehoben (Historie), neues Abo, bezahlt, Mail „Paket Monatlich läuft“, Admin-Mail", `${a4.status} ${a4.stripe?.subscriptionId} sperre=${Boolean(a4.aboSperre)}`);
    const pA2 = await json("/api/portal", {}, ckA);
    const zlA2 = await post("/api/portal/zahlung", { betrag: "150", kunde: "Mo Kunde", beschreibung: "Linie" }, ckA);
    const kundeA2 = await post("/api/pay", { z: zidA, inhaltOk: true });
    check(pA2.status === 200 && Boolean(pA2.data.studio) && zlA2.status === 201 && kundeA2.status === 200 && Boolean(kundeA2.data.url),
      "Danach: Studio-Bereich offen, neuer Zahlungslink geht, der vorher verschickte Link funktioniert wieder (neue Kasse)", `${pA2.status} ${zlA2.status} ${kundeA2.status}`);

    // B) Studio mit Karte (wie vor dem 25.12.2026 gestartet): keine Karten-Mail, Erinnerung „läuft einfach weiter“, erste Abbuchung danach
    const EB = "mit-karte@betrieb.test";
    const b = await anmelden("monatlich", EB, "Mit Karte Studio");
    await stripeBezahlen(b.r.data.url, "card"); await wait(400);
    const b0 = (await detail(b.id)).studio || {};
    await stripePost(`/subscriptions/${b0.stripe.subscriptionId}`, { default_payment_method: "pm_alt_karte" });
    { const sb = await storeMod0.getStudio(b.id); delete sb.testKarte; await storeMod0.saveStudio(sb); }   // Start vor dem 25.12.: Karte unbekannt
    // Prüfer-Hinweis (26.12.2026): altes Studio mit Karte wird nicht in die Karten-Kasse geschickt
    const setupB0 = (await sessions()).filter((x) => x.mode === "setup" && x.client_reference_id === b.id).length;
    const kB = await post("/api/portal/karte", {}, b.cookie);
    check(kB.status === 409 && /schon hinterlegt/.test(kB.data.error || "") && (await sessions()).filter((x) => x.mode === "setup" && x.client_reference_id === b.id).length === setupB0 && (await storeMod0.getStudio(b.id)).testKarte === true,
      "Altes Teststudio mit Karte (Karte unbekannt): POST /api/portal/karte → 409 „schon hinterlegt“, keine Karten-Kasse", `${kB.status} ${kB.data.error}`);
    await mock(`trial-will-end/${b0.stripe.subscriptionId}`); await wait(300);
    const b1 = (await detail(b.id)).studio || {};
    check(!mailAnMit(EB, /Karte hinterlegen/) && !b1.karteErinnertAm && b1.testKarte === true, "trial_will_end MIT Karte → keine Mail, Studio merkt sich die Karte", `karte=${b1.testKarte}`);
    const pB = ((await json("/api/portal", {}, b.cookie)).data || {}).studio || {};
    const rB = await domain.taeglicheJobs(new Date(Date.parse(b0.testBis) - 2 * 864e5));
    const mB = mailsAn(EB).filter((m) => /Deine Testwoche endet am/.test(m.subject));
    check(pB.testwoche?.karteFehlt === false && rB.some((x) => x[0] === "testwoche-endet-bald" && x[1] === "Mit Karte Studio") && mB.length === 1 && /Wenn du nichts tust, läuft Tattoofin einfach weiter/.test(tx(mB[0])),
      "Mit Karte unverändert: kein Hinweis im Studio-Bereich, 2 Tage vorher „Deine Testwoche endet … läuft einfach weiter“", mB[0]?.subject);
    await mock(`testende/${b0.stripe.subscriptionId}`); await wait(400);
    const b2 = (await detail(b.id)).studio || {};
    await domain.taeglicheJobs(new Date(Date.parse(b0.testBis) + 864e5));
    const b3 = (await detail(b.id)).studio || {};
    check(b2.status === "einrichtung" && Boolean(b2.bezahltAm) && !b2.kuendigung && !b2.aboSperre && !b3.aboSperre && Boolean(mailAnMit(EB, /Paket Monatlich läuft/)) && !mailAnMit(EB, /Zugang pausiert/)
      && (await json("/api/portal", {}, b.cookie)).status === 200,
      "(d) Mit Karte: am Ende erste Abbuchung (invoice.paid), NICHT gesperrt (auch nicht nach dem Tagesjob), keine „Zugang pausiert“-Mail", `${b2.status} sperre=${Boolean(b3.aboSperre)}`);

    // C) Rückfall ohne Webhook customer.subscription.deleted: der Tagesjob sieht das beendete Abo und schließt die Testwoche ab
    const EC = "ohne-karte-job@betrieb.test";
    const c = await anmelden("monatlich", EC, "Ohne Karte Job");
    await stripeBezahlen(c.r.data.url, "card"); await wait(400);
    const c0 = (await detail(c.id)).studio || {};
    await mock(`testende/${c0.stripe.subscriptionId}?ereignis=0`); await wait(200);
    const rC = await domain.taeglicheJobs(new Date(Date.parse(c0.testBis) + 864e5));
    const c1 = (await detail(c.id)).studio || {};
    const pC = await json("/api/portal", {}, c.cookie);
    check(rC.some((x) => x[0] === "testwoche-ohne-karte-gesperrt" && x[1] === "Ohne Karte Job") && c1.aboSperre?.grund === "testende_ohne_karte" && c1.aboSperre?.quelle === "taeglich" && c1.status === "einrichtung"
      && mailsAn(EC).filter((m) => /Zugang pausiert/.test(m.subject)).length === 1 && pC.status === 403 && pC.data.code === "abo_gesperrt",
      "(a) Ohne Ereignis customer.subscription.deleted: Tagesjob nach dem Testende → gesperrt + Mail, Studio-Bereich 403", `${c1.status} ${c1.aboSperre?.grund} ${pC.status}`);
    // Tagesjob nochmal und das verspätete Ereignis → keine zweite Mail
    await domain.taeglicheJobs(new Date(Date.parse(c0.testBis) + 2 * 864e5));
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "customer.subscription.deleted", (await mockState()).subscriptions[c0.stripe.subscriptionId]); await wait(300);
    check(mailsAn(EC).filter((m) => /Zugang pausiert/.test(m.subject)).length === 1, "Tagesjob nochmal + verspätetes Stripe-Ereignis → keine zweite Mail", "");
    // Entsperren auch über invoice.paid des neuen Abos (falls checkout.session.completed fehlt bzw. später kommt)
    const wC = await post("/api/portal/karte", {}, c.cookie);
    const csC = (await sessions()).find((x) => x.url === wC.data.url) || (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === c.id).at(-1) || {};
    const subC = "sub_neu_" + c.id.slice(0, 6);
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.paid", { id: "in_neustart_" + c.id.slice(0, 6), object: "invoice", customer: c0.stripe.customerId, amount_paid: 4990, status: "paid",
      parent: { type: "subscription_details", subscription_details: { subscription: subC, metadata: { studioId: c.id, typ: "abo", paket: "monatlich", neustart: "1" } } } }); await wait(300);
    const c2 = (await detail(c.id)).studio || {};
    check(wC.status === 200 && csC.metadata?.neustart === "1" && !c2.aboSperre && c2.stripe?.subscriptionId === subC && Boolean(c2.bezahltAm) && (await json("/api/portal", {}, c.cookie)).status === 200,
      "(c) invoice.paid des neuen Abos (Neustart) kommt vor checkout.session.completed → Sperre sofort weg, neues Abo eingetragen", `${wC.status} sub=${c2.stripe?.subscriptionId} sperre=${Boolean(c2.aboSperre)}`);

    // (e) Demo-Studio wird am Testende nie gesperrt (Ereignis und Tagesjob)
    const EE = "demo-testende@betrieb.test";
    const de = await anmelden("monatlich", EE, "Demo Testende Studio");
    await stripeBezahlen(de.r.data.url, "card"); await wait(400);
    { const sd = await storeMod0.getStudio(de.id); sd.demo = true; await storeMod0.saveStudio(sd); }
    const de0 = (await detail(de.id)).studio || {};
    await mock(`testende/${de0.stripe.subscriptionId}`); await wait(400);
    await domain.taeglicheJobs(new Date(Date.parse(de0.testBis) + 864e5));
    const de1 = (await detail(de.id)).studio || {};
    check(!de1.aboSperre && !mailAnMit(EE, /Zugang pausiert/) && (await json("/api/portal", {}, de.cookie)).status === 200, "(e) Demo-Studio: Testende ohne Karte (Ereignis + Tagesjob) → nie gesperrt, keine Mail", `sperre=${Boolean(de1.aboSperre)}`);

    // ---------- Prüfer-Mängel (25.12.2026) ----------
    const setupSession = async (id) => (await sessions()).filter((x) => x.mode === "setup" && x.client_reference_id === id).at(-1) || null;
    const webhookNochmal = async (cs) => sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "checkout.session.completed", cs);

    // b) Karte in der Testwoche hinterlegt, Stripe schickt das Ereignis zweimal → nur EINE Mail an Studio und Admin
    const ED = "karte-zweimal@betrieb.test";
    const d = await anmelden("monatlich", ED, "Karte Zweimal Studio");
    await stripeBezahlen(d.r.data.url, "card"); await wait(400);
    const kD = await post("/api/portal/karte", {}, d.cookie);
    await stripeBezahlen(kD.data.url, "card"); await wait(400);
    const csD = await setupSession(d.id);
    const wD = await webhookNochmal((await mockState()).sessions[csD?.id]); await wait(300);
    const d1 = (await detail(d.id)).studio || {};
    const subD = (await mockState()).subscriptions[d1.stripe?.subscriptionId] || {};
    const mD = mailsAn(ED).filter((m) => /Karte ist hinterlegt|Karte hinterlegt/i.test(m.subject));
    const aD = mailsAn("admin@betrieb.test").filter((m) => /Karte hinterlegt: Testwoche/.test(m.subject) && m.html.includes("Karte Zweimal Studio"));
    check(kD.status === 200 && wD === 200 && Boolean(d1.karteHinterlegtAm) && Boolean(subD.default_payment_method) && mD.length === 1 && aD.length === 1,
      "Mangel b: Karte hinterlegt, Ereignis kommt zweimal → Webhook 200, Karte am Abo, genau 1 Mail ans Studio und 1 an den Admin", `webhook=${wD} studio=${mD.length} admin=${aD.length}`);

    // a) Karte NACH dem Ende der Testwoche (Kasse vorher geöffnet, Stripe hat das Abo schon beendet): kein 500, Karte beim Kunden, Studio → „Mit Karte weitermachen“
    for (const mitEreignis of [true, false]) {
      const EG = `karte-zu-spaet-${mitEreignis ? "a" : "b"}@betrieb.test`, FG = `Karte Zu Spaet ${mitEreignis ? "A" : "B"}`;
      const g = await anmelden("monatlich", EG, FG);
      await stripeBezahlen(g.r.data.url, "card"); await wait(400);
      const kG = await post("/api/portal/karte", {}, g.cookie);
      const g0 = (await detail(g.id)).studio || {};
      await mock(`testende/${g0.stripe.subscriptionId}${mitEreignis ? "" : "?ereignis=0"}`); await wait(400);
      await stripeBezahlen(kG.data.url, "card"); await wait(400);
      const csG = await setupSession(g.id);
      const wG = await webhookNochmal((await mockState()).sessions[csG?.id]); await wait(300);
      const g1 = (await detail(g.id)).studio || {};
      const st = await mockState();
      const kundeG = st.customers[g1.stripe?.customerId] || {};
      const subG = st.subscriptions[g0.stripe.subscriptionId] || {};
      const pG = await json("/api/portal", {}, g.cookie);
      const wtr = await post("/api/portal/karte", {}, g.cookie);
      const csNeu = (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === g.id).at(-1) || {};
      check(kG.status === 200 && wG === 200 && subG.status === "canceled" && Boolean(kundeG.invoice_settings?.default_payment_method) && g1.aboSperre?.grund === "testende_ohne_karte" && !g1.kuendigung
        && !g1.karteHinterlegtAm && Boolean(g1.karteNachTestendeAm) && pG.status === 403 && pG.data.sperre?.grund === "testende_ohne_karte" && wtr.status === 200 && csNeu.metadata?.neustart === "1"
        && mailsAn("admin@betrieb.test").some((m) => /Karte nach dem Ende der Testwoche hinterlegt/.test(m.subject) && m.html.includes(FG)) && mailsAn(EG).filter((m) => /Zugang pausiert/.test(m.subject)).length === 1,
        `Mangel a: Karte nach dem Testende (${mitEreignis ? "Stripe-Meldung schon da" : "Stripe-Meldung fehlt"}) → Webhook 200, Karte als Standard am Kunden, Studio gesperrt, Knopf „Karte hinterlegen und weitermachen“ (neues Abo), Admin-Hinweis, 1 Mail`,
        `webhook=${wG} sperre=${g1.aboSperre?.grund} pm=${kundeG.invoice_settings?.default_payment_method} neustart=${csNeu.metadata?.neustart}`);
    }

    // Prüfer-Hinweis (26.12.2026): Karte nach dem Testende, Abo bei Stripe aber NICHT beendet (z. B. past_due) → nicht sperren, Admin-Hinweis mit echtem Status
    {
      const EP = "karte-past-due@betrieb.test", FP = "Karte Past Due Studio";
      const g = await anmelden("monatlich", EP, FP);
      await stripeBezahlen(g.r.data.url, "card"); await wait(400);
      const kP = await post("/api/portal/karte", {}, g.cookie);
      const g0 = (await detail(g.id)).studio || {};
      await mock(`abo-status/${g0.stripe.subscriptionId}?status=past_due&ereignis=0`);
      await stripeBezahlen(kP.data.url, "card"); await wait(400);
      const g1 = (await detail(g.id)).studio || {};
      const adm = mailsAn("admin@betrieb.test").filter((m) => m.html.includes(FP));
      check(kP.status === 200 && !g1.aboSperre && g1.status === "einrichtung" && Boolean(g1.karteNachTestendeAm) && adm.some((m) => /Karte hinterlegt, aber Abo läuft nicht/.test(m.subject) && /past_due/.test(m.html))
        && !adm.some((m) => /Karte nach dem Ende der Testwoche hinterlegt/.test(m.subject)) && !mailAnMit(EP, /Zugang pausiert/),
        "Karte nach Testende bei Abo „past_due“: nicht gesperrt/beendet, Admin-Hinweis „Karte hinterlegt, aber Abo läuft nicht“ mit echtem Status", `sperre=${Boolean(g1.aboSperre)} ${g1.status}`);
    }

    // a) Testwoche abgelaufen, Stripe-Meldung fehlt: keine Kasse „Karte fürs alte Abo“ mehr, sondern Neustart (bzw. kurz warten, solange Stripe das Abo noch führt)
    const EH = "test-abgelaufen@betrieb.test";
    const h = await anmelden("monatlich", EH, "Test Abgelaufen Studio");
    await stripeBezahlen(h.r.data.url, "card"); await wait(400);
    const h0 = (await detail(h.id)).studio || {};
    const setupVorher = (await sessions()).filter((x) => x.mode === "setup" && x.client_reference_id === h.id).length;
    process.env.TF_JETZT = new Date(Date.parse(h0.testBis) + 2 * 3600e3).toISOString();
    try {
      let direkt = null; try { await domain.karteCheckout(await storeMod0.getStudio(h.id)); direkt = "ok"; } catch (e) { direkt = e.status || e.message; }
      const pH = ((await json("/api/portal", {}, h.cookie)).data || {}).studio || {};
      const k1 = await post("/api/portal/karte", {}, h.cookie);   // Stripe führt das Abo noch als trialing
      await mock(`testende/${h0.stripe.subscriptionId}?ereignis=0`); await wait(200);
      const k2 = await post("/api/portal/karte", {}, h.cookie);   // Abo bei Stripe beendet → Studio gesperrt, Neustart-Kasse
      const h1 = (await detail(h.id)).studio || {};
      const csH = (await sessions()).filter((x) => x.mode === "subscription" && x.client_reference_id === h.id).at(-1) || {};
      const setupNachher = (await sessions()).filter((x) => x.mode === "setup" && x.client_reference_id === h.id).length;
      check(direkt === 409 && pH.testwoche?.beendetOhneKarte === true && k1.status === 409 && /gerade zu Ende gegangen/.test(k1.data?.error || JSON.stringify(k1.data)) && k2.status === 200 && csH.metadata?.neustart === "1"
        && h1.aboSperre?.grund === "testende_ohne_karte" && h1.aboSperre?.quelle === "knopf" && setupNachher === setupVorher,
        "Mangel a: Testwoche abgelaufen → keine Karten-Kasse fürs alte Abo (409), Studio-Bereich zeigt „Mit Karte weitermachen“; ist das Abo bei Stripe beendet → gesperrt + Neustart-Kasse",
        `direkt=${direkt} k1=${k1.status} k2=${k2.status} sperre=${h1.aboSperre?.grund} setup=${setupVorher}/${setupNachher}`);
    } finally { delete process.env.TF_JETZT; }

    // c) Demo-Studio: POST /api/portal/karte wird abgewiesen (wie /api/karte)
    const EF = "demo-karte@betrieb.test";
    const f = await anmelden("monatlich", EF, "Demo Karte Studio");
    await stripeBezahlen(f.r.data.url, "card"); await wait(400);
    { const sf = await storeMod0.getStudio(f.id); sf.demo = true; await storeMod0.saveStudio(sf); }
    const vorF = (await sessions()).filter((x) => x.client_reference_id === f.id).length;
    const kF = await post("/api/portal/karte", {}, f.cookie);
    const nachF = (await sessions()).filter((x) => x.client_reference_id === f.id).length;
    check(kF.status === 403 && nachF === vorF, "Mangel c: Demo-Studio → POST /api/portal/karte 403, keine Stripe-Kasse", `${kF.status} ${vorF}/${nachF}`);
    { const sf = await storeMod0.getStudio(f.id); delete sf.demo; await storeMod0.saveStudio(sf); }

    // e) Hinweis unter dem Knopf auf /start.html: auf 320–430 px ganz zu sehen (nicht abgeschnitten, höchstens 2 Zeilen, ganz im Bild, wenn der Knopf im Bild ist)
    const fehlerE = [];
    for (const [w, hh] of [[320, 460], [320, 568], [375, 548], [375, 667], [390, 664], [390, 844], [412, 839], [414, 896], [430, 739], [430, 932], [1280, 720], [1366, 768]]) {
      const cx = await browser.newContext({ viewport: { width: w, height: hh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      const pe = await cx.newPage();
      await pe.goto(BASE + "/start.html", { waitUntil: "networkidle" }); await wait(150);
      const m = await pe.evaluate(() => { const e = document.getElementById("anm-sicher"), k = document.getElementById("submit"), b = e.getBoundingClientRect(), kb = k.getBoundingClientRect();
        return { text: e.textContent, oben: b.top, unten: b.bottom, links: b.left, rechts: b.right, zeilen: Math.round(b.height / parseFloat(getComputedStyle(e).lineHeight)), sw: e.scrollWidth, cw: e.clientWidth, knopfUnten: kb.bottom, vh: innerHeight, vw: innerWidth }; });
      const ok = /Heute 0 €, keine Karte nötig\.\s*Karte erst, wenn du weitermachen willst\./.test(m.text.replace(/\u00a0/g, " ")) && m.zeilen <= 2 && m.sw <= m.cw + 1 && m.links >= 0 && m.rechts <= m.vw + 1 && (m.knopfUnten > m.vh || m.unten <= m.vh);
      if (!ok) fehlerE.push(`${w}×${hh}: ${m.zeilen} Zeilen, unten ${Math.round(m.unten)}/${m.vh}, Knopf ${Math.round(m.knopfUnten)}`);
      await cx.close();
    }
    check(!fehlerE.length, "Mangel e: Hinweis „🔒 Heute 0 €, keine Karte nötig. Karte erst, wenn du weitermachen willst.“ auf 320–430 px (und Laptops 1280×720, 1366×768) ganz sichtbar (≤ 2 Zeilen, nichts abgeschnitten, mit dem Knopf im Bild)", fehlerE.join("; "));
  } finally {
    CFG.testTage = vorher;
    process.env.TF_JETZT = BASIS_ZEIT;
  }
});

// =====================================================================================================
await abschnitt("22 Abo-Sperre (Domenic 30.11.2026): unbezahltes Monatsabo → alles gesperrt, Kunden zahlen nicht, automatisch wieder offen", async () => {
  const { CFG } = await import("../netlify/functions/_lib/config.mjs");
  const { sendeWebhook } = await import("../netlify/functions/_lib/stripe-sim.mjs");
  const { execFile } = await import("node:child_process");
  // async: Dev-Server und Stripe-Nachbau laufen in DIESEM Prozess, ein blockierender Aufruf würde das Skript aussperren
  const execFileA = (cmd, args, opts) => new Promise((ok, no) => execFile(cmd, args, opts, (e, out) => (e ? no(e) : ok(out))));
  const crypto = await import("node:crypto");
  const vorherTest = CFG.testTage;
  const s0 = async (id) => (await detail(id)).studio || {};
  const abo = (sub, q) => mock(`abo-rechnung/${sub}?${q}`);
  const status = (sub, q) => mock(`abo-status/${sub}?${q}`);
  const portal = (cookie) => json("/api/portal", {}, cookie);
  try {
    // Studio A: Paket Monatlich, Abo aktiv, Stripe-Konto frei, live
    CFG.testTage = 0;
    const A = await anmelden("monatlich", "sperre@betrieb.test", "Sperre Studio");
    await stripeBezahlen(A.r.data.url, "card");
    await einrichten(A.id, A.cookie);
    await admin(`studio/${A.id}/live`, { body: {} });
    let a = await s0(A.id);
    const sub = a.stripe?.subscriptionId;
    check(a.status === "live" && Boolean(sub) && a.stripe.chargesEnabled && !a.aboSperre, "Vorbedingung: Studio Monatlich live, Abo aktiv, nicht gesperrt", `${a.status} ${sub}`);
    const zl = await post("/api/portal/zahlung", { betrag: "300", kunde: "Kim Kunde", email: "kim@kunde.test", beschreibung: "Rose Unterarm" }, A.cookie);
    const zid = zl.data.zahlung?.id;
    const st1 = await post("/api/pay", { z: zid, inhaltOk: true });
    const cs1 = (await sessions()).find((x) => x.metadata?.tattoofinZahlung === zid);
    check(zl.status === 201 && Boolean(st1.data.url) && cs1?.status !== "expired", "Vorher: Zahlungslink angelegt, Kunde hat die Kasse schon geöffnet", `${zl.status} ${cs1?.id}`);
    const vorschauVor = await (await fetch(`${BASE}/z/${zid}`, { headers: { "user-agent": "WhatsApp/2.24.21.80 A" } })).text();

    // Rechnungen OHNE Abo (Setup/Einmal/Provision) sperren nie
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.payment_failed", { id: "in_ohne_abo", object: "invoice", customer: a.stripe.customerId, metadata: { studioId: A.id, typ: "provision" }, amount_due: 1190, number: "TEST-PROV" });
    check(!(await s0(A.id)).aboSperre && (await portal(A.cookie)).status === 200, "Fehlgeschlagene Rechnung ohne Abo (z. B. Provision/Setup) → keine Sperre", "");

    // Folgerechnung des Abos fehlgeschlagen → gesperrt
    const fehl = await abo(sub, "ergebnis=fehlgeschlagen");
    await wait(400);
    a = await s0(A.id);
    check(fehl.ok && a.aboSperre?.grund === "zahlung_fehlgeschlagen" && a.aboSperre?.invoiceId === fehl.invoice && /invoice/.test(a.aboSperre?.rechnungUrl || "") && a.status === "live",
      "invoice.payment_failed der Abo-Rechnung → Studio gesperrt (Grund, Rechnung, Link zur offenen Rechnung), Status bleibt live", JSON.stringify(a.aboSperre || {}).slice(0, 150));
    const mF = mailsAn("sperre@betrieb.test").filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).at(-1);
    check(Boolean(mF) && /gesperrt/.test(mF.html) && /von selbst wieder an/.test(mF.html) && mails().some((m) => m.to === "admin@betrieb.test" && /Studio gesperrt/.test(m.subject) && /Sperre Studio/.test(m.subject)),
      "Mail ans Studio nennt die Sperre und das automatische Entsperren; Admin-Mail „Studio gesperrt“", mF?.subject);

    // Website-Dashboard: nur Hinweis
    const p1 = await portal(A.cookie);
    check(p1.status === 403 && p1.data.code === "abo_gesperrt" && p1.data.error === "Dein Abo ist nicht bezahlt" && p1.data.sperre?.rechnungUrl === a.aboSperre.rechnungUrl && !p1.data.zahlungen,
      "Dashboard (Web): GET /api/portal → 403 abo_gesperrt mit Link zur offenen Rechnung, keine Daten", `${p1.status} ${p1.data.code}`);
    const gesperrtWege = [await post("/api/portal/zahlung", { betrag: "100", kunde: "X" }, A.cookie), await post("/api/portal/checkliste", { punkt: "theke", erledigt: true }, A.cookie),
      await post("/api/portal/stripe-session", {}, A.cookie), await post(`/api/portal/gutschein/${zid}/senden`, {}, A.cookie), await post("/api/portal/adresse", { strasse: "x", plz: "1", ort: "y" }, A.cookie)];
    check(gesperrtWege.every((r) => r.status === 403 && r.data.code === "abo_gesperrt"), "Gesperrt: Zahlungslink anlegen, Checkliste, Stripe-Bausteine, Gutschein senden, Adresse (403)", gesperrtWege.map((r) => r.status).join(","));
    const sDash = await post("/api/portal/stripe-dashboard", {}, A.cookie), sErst = await post(`/api/portal/erstattung/${zid}`, { betrag: "1" }, A.cookie);
    check(sDash.status === 200 && Boolean(sDash.data.url) && sErst.status !== 403 && sErst.data.code !== "abo_gesperrt", "Bei Sperre offen: Stripe-Konto (Auszahlungen, Erstattungen) und Erstattung an Endkunden", `${sDash.status} ${sErst.status} ${sErst.data.error || ""}`);
    check(Boolean(a.aboSperre?.kassenBeendet), "Offene Kassen vollständig beendet und an der Sperre vermerkt (kassenBeendet)", a.aboSperre?.kassenBeendet || "");
    const rech = await post("/api/portal/rechnungen", {}, A.cookie);
    const nachweis = await json(`/api/portal/nachweis/${zid}`, {}, A.cookie);
    check(rech.status === 200 && Boolean(rech.data.url) && nachweis.status === 200, "Offen: „Rechnung bezahlen / Zahlungsmittel ändern“ (Stripe-Kundenportal) und Nachweis (lesen)", `${rech.status} ${nachweis.status}`);
    const connect = await fetch(`${BASE}/api/connect`, { redirect: "manual", headers: { cookie: A.cookie } });
    check(connect.status === 302 && connect.headers.get("location") === "/app.html", "Stripe-Einrichtung (/api/connect) → zurück zum Hinweis im Dashboard", connect.headers.get("location"));
    const appJs = fs.readFileSync(path.join(root, "public/js/app.js"), "utf8"), common = fs.readFileSync(path.join(root, "public/js/common.js"), "utf8");
    check(/abo_gesperrt/.test(appJs) && /Rechnung jetzt bezahlen/.test(common) && /Zahlungsmittel ändern/.test(common) && /Abmelden/.test(common), "Dashboard-Seite zeigt bei abo_gesperrt nur den Hinweis mit „Rechnung jetzt bezahlen“, „Zahlungsmittel ändern“, „Abmelden“", "");
    check(/Stripe-Konto öffnen \(Auszahlungen und Erstattungen\)/.test(common) && /Uns schreiben/.test(common) && /einmal neu an/.test(common), "Hinweis: Knopf „Stripe-Konto öffnen“, bei beendetem Abo „Uns schreiben“ statt Bezahl-Knopf, Hinweis auf neue Anmeldung in der App", "");

    // Endkunden: keine neuen Zahlungen, neutraler Text ohne Abo-Hinweis
    const info = await json(`/api/pay?z=${zid}`);
    const nZahlVor = (await detail(A.id)).zahlungen.length;
    const pz = await post("/api/pay", { z: zid, inhaltOk: true });
    const pAus = await post("/api/pay", { z: zid, inhaltOk: true, bedingungen: true, ausweich: "anzahlung" });
    const pS = await post("/api/pay", { s: a.slug, betrag: "100", kunde: "Kim", inhaltOk: true });
    const NEUTRAL = /^Bei Sperre Studio ist die Online-Zahlung derzeit nicht möglich\. Bitte wende dich direkt an das Studio\.$/;
    check(info.data.studio?.aktiv === false && [pz, pAus, pS].every((r) => r.status === 409 && NEUTRAL.test(r.data.error || "") && r.data.code === "studio_pausiert") && (await detail(A.id)).zahlungen.length === nZahlVor,
      "Kunden: Zahlungslink, Klarna-Ausweg „Anzahlung“ und Zahlseite (Theken-QR) → 409 mit neutralem Text, keine neue Zahlung angelegt", `${pz.status}/${pAus.status}/${pS.status} ${pz.data.error}`);
    check(![pz, pAus, pS].some((r) => /Abo|Tattoofin|gesperrt/.test(r.data.error || "")), "Kundentext verrät nichts über das Abo des Studios", "");
    const cs1n = (await sessions()).find((x) => x.id === cs1?.id);
    check(cs1n?.status === "expired", "Schon geöffnete Kasse des Kunden wurde beim Sperren beendet (kein Bezahlen über die alte Stripe-Seite)", cs1n?.status);
    const vorschauNach = await (await fetch(`${BASE}/z/${zid}`, { headers: { "user-agent": "WhatsApp/2.24.21.80 A" } })).text();
    check(/Sperre Studio/.test(vorschauVor) && !/Sperre Studio|300/.test(vorschauNach), "Link-Vorschau (WhatsApp) zeigt bei Sperre nur die neutrale Vorschau", "");
    const zahlenHtml = fs.readFileSync(path.join(root, "public/zahlen.html"), "utf8"), zahlungHtml = fs.readFileSync(path.join(root, "public/zahlung.html"), "utf8");
    check(!/richtet die Zahlung noch ein/.test(zahlenHtml) && /derzeit nicht möglich/.test(zahlenHtml) && /d\.studio\.aktiv === false/.test(zahlungHtml), "Zahlseite und Zahlungslink-Seite: neutraler Hinweis „derzeit nicht möglich, bitte direkt ans Studio wenden“", "");
    // Gutschein-Shop: Studio bekommt testweise einen Shop-Slug (lokal gilt jeder Studio-Datensatz mit diesem Slug)
    const SHOP = "tattoo-fashion-landshut";
    if (!blob("idx/slug/" + SHOP)) {
      setBlob("studio/" + A.id, { ...blob("studio/" + A.id), slug: SHOP }); setBlob("idx/slug/" + SHOP, A.id);
      const gsGet = await json(`/api/gutschein-shop?s=${SHOP}`);
      const gsPost = await post("/api/gutschein-shop", { s: SHOP, kunde: "Kim", email: "kim@kunde.test", betrag: "100", wahl: "frei" });
      check(gsGet.data.studio?.aktiv === false && gsPost.data.code === "zu" && /Bitte wende dich direkt an das Studio/.test(gsPost.data.error || "") && !/Abo/.test(gsPost.data.error || ""), "Gutschein-Shop: Seite „nicht aktiv“, Kauf abgelehnt mit neutralem Text", `${gsPost.data.code} ${gsPost.data.error}`);
      setBlob("studio/" + A.id, { ...blob("studio/" + A.id), slug: a.slug }); fs.rmSync(path.join(dataDir, encodeURIComponent("idx/slug/" + SHOP) + ".json"), { force: true });
    } else check(false, "Gutschein-Shop: Test-Slug schon belegt", SHOP);

    // Admin sieht die Sperre, Admin-Ansicht bleibt offen
    const ue = await admin("uebersicht");
    const kA = (ue.studios || []).find((x) => x.id === A.id) || {};
    const liste = (await studios()).find((x) => x.id === A.id) || {};
    check(kA.aboGesperrt === true && kA.aboSperre?.grund === "zahlung_fehlgeschlagen" && ue.kennzahlen.aboGesperrt >= 1 && liste.aboGesperrt === true, "Admin-Übersicht und Studio-Liste: „gesperrt“ mit Grund, Kennzahl gesperrte Studios", JSON.stringify(kA.aboSperre || {}));
    const ro = auth.ansichtCookie(A.id, "admin@betrieb.test").split(";")[0];
    const pAns = await portal(ro);
    check(pAns.status === 200 && pAns.data.adminAnsicht?.aboSperre?.grund === "zahlung_fehlgeschlagen" && Array.isArray(pAns.data.zahlungen), "Admin-Ansicht („Dashboard ansehen“) bleibt offen und zeigt die Sperre", `${pAns.status}`);
    const adminJs = fs.readFileSync(path.join(root, "public/js/admin.js"), "utf8");
    check(/Von Hand freischalten/.test(adminJs) && /Abo bei Stripe prüfen/.test(adminJs) && /Gesperrt: Abo nicht bezahlt/.test(adminJs), "Admin-Oberfläche: Plakette „Gesperrt“, Knöpfe „Abo bei Stripe prüfen“ und „Von Hand freischalten“", "");

    // Admin: Urteil bei Stripe, Trockenlauf, Bestands-Skript (nur lesen)
    const pr = await admin(`studio/${A.id}/abo-pruefen`, { body: {} });
    check(pr.urteil === "sperren" && pr.aboStatus === "past_due" && pr.offenCent === 4990 && pr.ausgefuehrt === "", "Admin „Abo bei Stripe prüfen“: past_due, 49,90 € offen → Urteil sperren (ohne ausführen ändert sich nichts)", `${pr.urteil} ${pr.aboStatus} ${pr.offenCent}`);
    const hashStudios = () => crypto.createHash("sha256").update(fs.readdirSync(dataDir).filter((f) => f.startsWith("studio%2F")).sort().map((f) => f + fs.readFileSync(path.join(dataDir, f), "utf8")).join("|")).digest("hex");
    const h0 = hashStudios(), mails0 = mails().length;
    const tr = await admin("abos-abgleichen", { body: {} });
    const zA = (tr.zeilen || []).find((x) => x.id === A.id), nbRf = (tr.nichtBetroffen || []).find((x) => x.id === ST.rf.id);
    check(tr._status === 200 && tr.ausgefuehrt === false && zA?.urteil === "sperren" && zA.gesperrt === true && /kein Abo/.test(nbRf?.grund || "") && hashStudios() === h0, "Admin „Abos prüfen“ (Trockenlauf): Liste mit Urteil, Risikofrei als „nicht betroffen, kein Abo“, nichts geändert", `${zA?.urteil} ${nbRf?.grund}`);
    let skript = null;
    try {
      const env = { ...process.env, DATA_DIR: dataDir, STRIPE_API_BASE: STRIPE, STRIPE_SECRET_KEY: "sk_test_mock" };
      delete env.TF_VORSCHAU; delete env.NETLIFY_BLOBS_CONTEXT;
      skript = JSON.parse(await execFileA(process.execPath, [path.join(root, "dev/abo-bestand.mjs"), "--json"], { env, encoding: "utf8", timeout: 60000, maxBuffer: 20e6 }));
    } catch (e) { skript = { fehler: String(e.message).slice(0, 200) }; }
    const sA = skript?.zeilen?.find((x) => x.id === A.id);
    check(sA?.urteil === "sperren" && skript.nichtBetroffen?.some((x) => x.id === ST.rf.id) && hashStudios() === h0 && mails().length === mails0, "Bestands-Skript dev/abo-bestand.mjs: gleiche Liste, schreibt nichts, keine Mails", skript?.fehler || `${sA?.urteil}`);

    // Hand-Freischaltung
    const fr = await admin(`studio/${A.id}/abo-freischalten`, { body: { grund: "Zahlung per Überweisung angekündigt" } });
    const pFrei = await portal(A.cookie), infoFrei = await json(`/api/pay?z=${zid}`);
    check(fr.aboGesperrt === false && pFrei.status === 200 && infoFrei.data.studio?.aktiv === true && (await s0(A.id)).aboSperre?.grund === "zahlung_fehlgeschlagen", "Admin „Von Hand freischalten“ → Dashboard und Kasse offen, Sperre bleibt zur Ansicht stehen", `${pFrei.status}`);
    const weg = await admin(`studio/${A.id}/abo-freischalten`, { method: "DELETE" });
    check(weg.aboGesperrt === true && (await portal(A.cookie)).status === 403, "Freischaltung aufheben → wieder gesperrt", "");

    // Rechnung bezahlt → automatisch entsperrt
    await abo(sub, "ergebnis=bezahlt");
    await wait(400);
    a = await s0(A.id);
    const pOk = await portal(A.cookie), infoOk = await json(`/api/pay?z=${zid}`), neuKasse = await post("/api/pay", { z: zid, inhaltOk: true });
    check(!a.aboSperre && a.aboSperreHistorie?.at(-1)?.aufgehoben === "rechnung_bezahlt" && pOk.status === 200 && infoOk.data.studio?.aktiv === true && Boolean(neuKasse.data.url), "invoice.paid → automatisch entsperrt: Dashboard offen, Kunde kann wieder zahlen (neue Kasse)", `${pOk.status} ${neuKasse.status}`);
    check(mails().some((m) => m.to === "admin@betrieb.test" && /Studio entsperrt/.test(m.subject)), "Admin-Mail „Studio entsperrt“", "");

    // Verspätete bzw. erneut zugestellte Ereignisse (Stripe garantiert keine Reihenfolge): Stand bei Stripe zählt, nicht das Ereignis
    const gesperrtMails = () => mails().filter((m) => m.to === "admin@betrieb.test" && /Studio gesperrt/.test(m.subject) && /Sperre Studio/.test(m.subject)).length;
    const gm0 = gesperrtMails(), fm0 = mailsAn("sperre@betrieb.test").filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).length;
    const altRechnung = (await mockState()).invoices[fehl.invoice];
    const wAlt = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.payment_failed", { ...altRechnung, status: "open" });
    const wAlt2 = await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "customer.subscription.updated", { id: sub, object: "subscription", status: "past_due", customer: a.stripe.customerId, metadata: { studioId: A.id } });
    const vs = await s0(A.id);
    check(wAlt === 200 && wAlt2 === 200 && !vs.aboSperre && gesperrtMails() === gm0 && mailsAn("sperre@betrieb.test").filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).length === fm0 && (await portal(A.cookie)).status === 200,
      "Verspätetes invoice.payment_failed (Rechnung schon bezahlt) und subscription.updated past_due (Abo aktiv) → keine Sperre, keine Mails", `${Boolean(vs.aboSperre)} ${gesperrtMails() - gm0}`);

    // Neueres Stripe-Format („basil“: Abo nur unter parent.subscription_details)
    await abo(sub, "ergebnis=fehlgeschlagen&basil=1"); await wait(400);
    const b1 = await s0(A.id);
    await abo(sub, "ergebnis=bezahlt&basil=1"); await wait(400);
    const b2 = await s0(A.id);
    check(b1.aboSperre?.grund === "zahlung_fehlgeschlagen" && !b2.aboSperre, "Rechnung im neuen Stripe-Format (ohne invoice.subscription): sperrt und entsperrt genauso", `${Boolean(b1.aboSperre)} ${Boolean(b2.aboSperre)}`);

    // customer.subscription.updated
    await status(sub, "status=past_due"); await wait(400);
    const u1 = await s0(A.id);
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "customer.subscription.updated", { id: sub, object: "subscription", status: "active", customer: a.stripe.customerId, metadata: { studioId: A.id } });
    check(Boolean((await s0(A.id)).aboSperre), "Verspätetes subscription.updated „active“ (Abo bei Stripe überfällig) → bleibt gesperrt", "");
    await status(sub, "status=active"); await wait(400);
    const u2 = await s0(A.id);
    check(Boolean(u1.aboSperre) && !u2.aboSperre && u2.aboSperreHistorie?.at(-1)?.aufgehoben === "abo_aktiv", "customer.subscription.updated: past_due → gesperrt, active → entsperrt", "");

    // Atomar: zwei gleichzeitige Sperr-Aufrufe sperren nur einmal (eine Admin-Mail); ein veraltetes saveStudio bringt Sperre/Entsperrung nicht durcheinander
    {
      const sp = await import("../netlify/functions/_lib/abo-sperre.mjs"), st = await import("../netlify/functions/_lib/store.mjs");
      const x0 = await st.getStudio(A.id), x1 = await st.getStudio(A.id), x2 = await st.getStudio(A.id);
      const gm1 = gesperrtMails();
      const r = await Promise.all([sp.aboSperren(x1, { quelle: "test" }), sp.aboSperren(x2, { quelle: "test" })]);
      check(r.filter(Boolean).length === 1 && gesperrtMails() === gm1 + 1 && Boolean((await s0(A.id)).aboSperre), "Zwei gleichzeitige Sperr-Aufrufe → genau eine Sperre und eine Admin-Mail", `${r} ${gesperrtMails() - gm1}`);
      x0.notizTest = "veraltet"; await st.saveStudio(x0);
      const nachAlt = await s0(A.id);
      check(Boolean(nachAlt.aboSperre) && nachAlt.notizTest === "veraltet", "Veraltetes Speichern (Studio vor der Sperre geladen) löscht die Sperre nicht", "");
      const x3 = await st.getStudio(A.id), x4 = await st.getStudio(A.id);
      await sp.aboEntsperren(x3, "test", "test");
      x4.notizTest = "veraltet2"; await st.saveStudio(x4);
      const nachAlt2 = await s0(A.id);
      check(!nachAlt2.aboSperre && nachAlt2.notizTest === "veraltet2", "Veraltetes Speichern (Studio vor der Entsperrung geladen) bringt die Sperre nicht zurück", `${Boolean(nachAlt2.aboSperre)}`);
    }

    // Täglicher Abgleich (Ereignis fehlt): ohne Schalter nur Meldung, mit TF_ABO_ABGLEICH=sperren gesperrt, active → entsperrt
    await status(sub, "status=past_due&ereignis=0");
    const j1 = await domain.taeglicheJobs();
    const g1 = await s0(A.id);
    process.env.TF_ABO_ABGLEICH = "sperren";
    const j2 = await domain.taeglicheJobs();
    delete process.env.TF_ABO_ABGLEICH;
    const g2 = await s0(A.id);
    await status(sub, "status=active&ereignis=0");
    const j3 = await domain.taeglicheJobs();
    const g3 = await s0(A.id);
    check(j1.some((x) => x[0] === "abo-wuerde-sperren" && x[1] === "Sperre Studio") && !g1.aboSperre && j2.some((x) => x[0] === "abo-gesperrt" && x[1] === "Sperre Studio") && g2.aboSperre?.quelle === "taeglich"
      && j3.some((x) => x[0] === "abo-entsperrt" && x[1] === "Sperre Studio") && !g3.aboSperre, "Täglicher Abgleich: ohne Schalter nur Meldung, mit TF_ABO_ABGLEICH=sperren gesperrt, Stripe aktiv → entsperrt", JSON.stringify([j1, j2, j3].map((j) => j.filter((x) => /^abo-/.test(x[0])))).slice(0, 160));

    // Unbezahlt beendetes Abo: bleibt gesperrt, auch im täglichen Abgleich (Abo wird bei Stripe nicht von selbst wieder aktiv)
    await abo(sub, "ergebnis=fehlgeschlagen"); await wait(400);
    await status(sub, "status=canceled&grund=payment_failed"); await wait(400);
    const j4 = await domain.taeglicheJobs();
    const e1 = await s0(A.id);
    check(Boolean(e1.aboSperre) && e1.stripe.aboBeendetAm && !j4.some((x) => x[0] === "abo-entsperrt" && x[1] === "Sperre Studio"), "Abo unbezahlt beendet → bleibt gesperrt (nur Admin kann freischalten)", e1.aboSperre?.grund);
    const pBe = await portal(A.cookie);
    check(e1.aboSperre?.grund === "abo_beendet" && pBe.status === 403 && pBe.data.sperre?.grund === "abo_beendet" && pBe.data.sperre?.rechnungUrl === "", "Abo beendet: Grund „abo_beendet“, Hinweis ohne Bezahl-Link (Uns schreiben)", JSON.stringify(pBe.data.sperre || {}));
    await mock(`pay-invoice/${e1.aboSperre.invoiceId}`); await wait(400);
    const e2 = await s0(A.id);
    check(Boolean(e2.aboSperre) && mails().some((m) => m.to === "admin@betrieb.test" && /Rechnung bezahlt, aber Abo beendet/.test(m.subject)), "Alte Rechnung nach Abo-Ende bezahlt → bleibt gesperrt, Admin-Mail „Rechnung bezahlt, aber Abo beendet“", `${Boolean(e2.aboSperre)}`);

    // Kündigen und Kündigung zurücknehmen bleiben bei Sperre möglich; Abmelden auch
    const k1 = await post("/api/portal/kuendigung", { grund: "Test" }, A.cookie);
    const k2 = await json("/api/portal/kuendigung", { method: "DELETE" }, A.cookie);
    const ab = await post("/api/portal/abmelden", {}, A.cookie);
    check(Boolean((await s0(A.id)).aboSperre) && k1.status === 200 && k1.data.status === "gekuendigt" && k2.status !== 403 && k2.data.code !== "abo_gesperrt" && ab.status === 200, "Bei Sperre offen: Kündigen, Kündigung zurücknehmen, auf allen Geräten abmelden", `${k1.status} ${k2.status} ${ab.status}`);

    // Testwoche: erste Abbuchung nach der Testwoche schlägt fehl → gesperrt; dann bezahlt → entsperrt und zahlend
    CFG.testTage = 7;
    const T = await anmelden("monatlich", "sperre-testwoche@betrieb.test", "Sperre Testwoche");
    await stripeBezahlen(T.r.data.url, "card");
    const t0 = await s0(T.id);
    await abo(t0.stripe.subscriptionId, "ergebnis=fehlgeschlagen"); await wait(400);
    const t1 = await s0(T.id);
    await abo(t0.stripe.subscriptionId, "ergebnis=bezahlt"); await wait(400);
    const t2 = await s0(T.id);
    check(Boolean(t0.testBis) && !t0.bezahltAm && t1.aboSperre?.grund === "zahlung_fehlgeschlagen" && !t2.aboSperre && Boolean(t2.bezahltAm), "Testwoche: erste Abbuchung fehlgeschlagen → gesperrt; danach bezahlt → entsperrt und zählt als zahlend", `${t1.aboSperre?.grund} ${t2.bezahltAm}`);

    // Ankündigungsfrist (Vertrag § 5 Abs. 3, Schalter TF_ABO_SPERRFRIST_TAGE): erst angekündigt, nach der Frist gesperrt.
    // Live ist der Schalter NICHT gesetzt → Standard 7 Tage (Domenic 30.11.2026: Weg B). Darum hier ohne Schalter prüfen.
    {
      const { aboSperrFristTage } = await import("../netlify/functions/_lib/config.mjs");
      delete process.env.TF_ABO_SPERRFRIST_TAGE; const ohne = aboSperrFristTage();
      process.env.TF_ABO_SPERRFRIST_TAGE = "0"; const null0 = aboSperrFristTage();
      process.env.TF_ABO_SPERRFRIST_TAGE = "abc"; const kaputt = aboSperrFristTage();
      check(ohne === 7 && null0 === 0 && kaputt === 7, "Standard ohne Schalter (live): 7 Tage Ankündigung; 0 = sofort; Unsinn → 7", `${ohne} ${null0} ${kaputt}`);
      // Frist je Vertragsfassung (Domenic 30.11.2026 „neu machen“): ab 2026-12g sofort, ältere/fehlende/unbekannte Fassung 7 Tage; Schalter gewinnt
      const { vertragMindestens, VERTRAG_FASSUNGEN, CFG: C } = await import("../netlify/functions/_lib/config.mjs");
      delete process.env.TF_ABO_SPERRFRIST_TAGE;
      const alt = ["2026-10b", "2026-10c", "2026-10d", "2026-11", "2026-12", "2026-12b", "2026-12c", "2026-12d", "2026-12e", "2026-12f"];
      const fr = (v) => aboSperrFristTage(v === undefined ? {} : { vertrag: { version: v } });
      const altOk = alt.every((v) => fr(v) === 7 && !vertragMindestens(v, "2026-12g")), neuOk = fr("2026-12g") === 0 && vertragMindestens("2026-12g", "2026-12g") && fr("2026-12h") === 0 && vertragMindestens("2026-12h", "2026-12g");
      const randOk = fr(undefined) === 7 && fr("") === 7 && fr("2026-12z") === 7 && aboSperrFristTage(null) === 7 && vertragMindestens("2026-12f", "2026-10b") && !vertragMindestens("2026-12", "2026-12b") && vertragMindestens("2026-12b", "2026-12");
      const listeOk = VERTRAG_FASSUNGEN.at(-1) === "2026-12i" && VERTRAG_FASSUNGEN.includes(C.vertragVersion) && alt.every((v, i) => VERTRAG_FASSUNGEN[i] === v);
      process.env.TF_ABO_SPERRFRIST_TAGE = "7"; const schalter7 = fr("2026-12g");
      process.env.TF_ABO_SPERRFRIST_TAGE = "0"; const schalter0 = fr("2026-12f");
      delete process.env.TF_ABO_SPERRFRIST_TAGE;
      check(altOk && neuOk && randOk && listeOk && schalter7 === 7 && schalter0 === 0,
        "Frist je Vertragsfassung: 2026-10b … 2026-12f → 7 Tage, 2026-12g → sofort; ohne/unbekannte Fassung → 7; Liste endet mit der aktuellen Fassung; Schalter überschreibt", `${altOk} ${neuOk} ${randOk} ${listeOk} ${schalter7} ${schalter0}`);
    }
    delete process.env.TF_ABO_SPERRFRIST_TAGE;
    // Dieses Studio hat mit der aktuellen Fassung (2026-12g, sofort) abgeschlossen. Für die 7-Tage-Fälle als Bestandsstudio mit 2026-12f führen.
    const fassungSetzen = async (id, version) => {
      const storeMod = await import("../netlify/functions/_lib/store.mjs");
      const roh = await storeMod.getStudio(id); roh.vertrag = { ...(roh.vertrag || {}), version }; await storeMod.store.set("studio/" + id, roh);
    };
    await fassungSetzen(T.id, "2026-12f");
    await abo(t0.stripe.subscriptionId, "ergebnis=fehlgeschlagen"); await wait(400);
    const f1 = await s0(T.id), pF1 = await portal(T.cookie);
    const mFr = mailsAn("sperre-testwoche@betrieb.test").filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).at(-1);
    check(Boolean(f1.aboSperre?.ab) && pF1.status === 200 && /bis einschließlich <b>\d{2}\.\d{2}\.\d{4}<\/b> nicht da, sperren wir ab dem <b>\d{2}\.\d{2}\.\d{4}<\/b>/.test(mFr?.html || "") && new Date(f1.aboSperre.ab).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" }) === "00:00:00" && Boolean(f1.aboSperre.angekuendigtPerMail) && mails().some((m) => m.to === "admin@betrieb.test" && /Sperre angekündigt/.test(m.subject) && /Sperre Testwoche/.test(m.subject)),
      "Frist 7 Tage: Fehlschlag → Sperre nur angekündigt (Datum in der Mail), Dashboard bleibt offen", `${f1.aboSperre?.ab} ${pF1.status}`);
    // Ankündigung per Mail nicht vermerkt (z. B. gleichzeitige Stripe-Ereignisse): täglicher Lauf holt sie nach und setzt die Frist neu
    {
      const storeMod = await import("../netlify/functions/_lib/store.mjs");
      const roh = await storeMod.getStudio(T.id); const abAlt = roh.aboSperre.ab;
      delete roh.aboSperre.angekuendigtPerMail; roh.aboSperre.seit = new Date(Date.now() - 3600e3).toISOString(); await storeMod.store.set("studio/" + T.id, roh); // roh: saveStudio würde die Felder bewusst zurückholen
      const vorN = mailsAn("sperre-testwoche@betrieb.test").length;
      const jN = await domain.taeglicheJobs();
      const nach = await storeMod.getStudio(T.id);
      const neueMails = mailsAn("sperre-testwoche@betrieb.test").slice(vorN);
      const jN2 = await domain.taeglicheJobs();
      check(jN.some((x) => x[0] === "abo-ankuendigung-nachgeholt") && Boolean(nach.aboSperre.angekuendigtPerMail) && neueMails.some((m) => /wird am \d{2}\.\d{2}\.\d{4} gesperrt/.test(m.subject)) && Date.parse(nach.aboSperre.ab) >= Date.parse(abAlt) && !jN2.some((x) => x[0] === "abo-ankuendigung-nachgeholt"),
        "Ankündigung fehlt → täglicher Lauf schickt sie nach (genau einmal) und setzt die Frist ab heute neu", `${JSON.stringify(jN.filter((x) => /^abo-/.test(x[0])))} ${neueMails.length}`);
    }
    process.env.TF_JETZT = new Date(Date.now() + 8 * 864e5).toISOString();
    const pF2 = await portal(T.cookie);
    const jF = await domain.taeglicheJobs();
    delete process.env.TF_JETZT;
    check(pF2.status === 403 && pF2.data.code === "abo_gesperrt" && jF.some((x) => x[0] === "abo-sperre-wirksam" && x[1] === "Sperre Testwoche") && Boolean((await s0(T.id)).aboSperre?.kassenBeendet),
      "Nach Ablauf der Frist: gesperrt, täglicher Lauf beendet offene Kassen und meldet „jetzt gesperrt“", `${pF2.status} ${JSON.stringify(jF.filter((x) => /^abo-/.test(x[0])))}`);
    process.env.TF_ABO_SPERRFRIST_TAGE = "0";
    await abo(t0.stripe.subscriptionId, "ergebnis=bezahlt"); await wait(400);
    check(!(await s0(T.id)).aboSperre, "Frist-Sperre: bezahlt → entsperrt", "");

    // Vertragsfassung 2026-12g (§ 5 Abs. 3 neu, Domenic 30.11.2026) OHNE Schalter: Fehlschlag → sofort gesperrt, Mail mit Sperr-Satz (Textform)
    delete process.env.TF_ABO_SPERRFRIST_TAGE;
    await fassungSetzen(T.id, "2026-12g");
    {
      const vorG = mailsAn("sperre-testwoche@betrieb.test").length;
      await abo(t0.stripe.subscriptionId, "ergebnis=fehlgeschlagen"); await wait(400);
      const g1 = await s0(T.id), pG1 = await portal(T.cookie);
      const mG = mailsAn("sperre-testwoche@betrieb.test").slice(vorG);
      const mGf = mG.filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).at(-1);
      check(Boolean(g1.aboSperre?.seit) && !g1.aboSperre?.ab && pG1.status === 403 && pG1.data.code === "abo_gesperrt"
        && /Bis die Zahlung da ist, sind dein Studio-Bereich, deine Zahlungslinks, deine Zahlseite und dein Gutschein-Verkauf gesperrt/.test(mGf?.html || "") && !/sperren wir ab dem/.test(mGf?.html || "")
        && !mG.some((m) => /gesperrt/.test(m.subject) && !/Zahlung fehlgeschlagen/.test(m.subject)),
        "Vertrag 2026-12g ohne Schalter: Fehlschlag → sofort gesperrt (kein Datum), Mail „Zahlung fehlgeschlagen“ mit Sperr-Satz, keine zweite Mail", `${g1.aboSperre?.ab} ${pG1.status} ${mG.map((m) => m.subject).join(" | ")}`);
      await abo(t0.stripe.subscriptionId, "ergebnis=bezahlt"); await wait(400);
      check(!(await s0(T.id)).aboSperre && (await portal(T.cookie)).status === 200, "Vertrag 2026-12g: bezahlt → Sperre endet von selbst", "");
    }
    // Vertragsfassung 2026-12f ohne Schalter: nur angekündigt (Datum), Dashboard offen
    await fassungSetzen(T.id, "2026-12f");
    {
      const vorF = mailsAn("sperre-testwoche@betrieb.test").length;
      await abo(t0.stripe.subscriptionId, "ergebnis=fehlgeschlagen"); await wait(400);
      const h1 = await s0(T.id), pH1 = await portal(T.cookie);
      const mH = mailsAn("sperre-testwoche@betrieb.test").slice(vorF).filter((m) => /Zahlung fehlgeschlagen/.test(m.subject)).at(-1);
      check(Boolean(h1.aboSperre?.ab) && pH1.status === 200 && /sperren wir ab dem <b>\d{2}\.\d{2}\.\d{4}<\/b>/.test(mH?.html || "") && !/Bis die Zahlung da ist/.test(mH?.html || ""),
        "Vertrag 2026-12f ohne Schalter: Fehlschlag → nur angekündigt (Datum in der Mail), Dashboard offen", `${h1.aboSperre?.ab} ${pH1.status}`);
      await abo(t0.stripe.subscriptionId, "ergebnis=bezahlt"); await wait(400);
      check(!(await s0(T.id)).aboSperre, "Vertrag 2026-12f: bezahlt → angekündigte Sperre aufgehoben", "");
    }
    // Vertragsfassung 2026-12g, Sperre ohne eigene Fehlschlag-Mail (z. B. Abo überfällig, täglicher Abgleich): Studio bekommt die Mail „gesperrt“
    await fassungSetzen(T.id, "2026-12g");
    {
      const sperreMod = await import("../netlify/functions/_lib/abo-sperre.mjs");
      const storeMod = await import("../netlify/functions/_lib/store.mjs");
      const vorA = mailsAn("sperre-testwoche@betrieb.test").length;
      const sA = await storeMod.getStudio(T.id);
      const neu = await sperreMod.aboSperren(sA, { grund: "abo_unbezahlt", rechnungUrl: "https://invoice.stripe.test/i/x", betragCent: 4990, quelle: "test" });
      const a1 = await s0(T.id);
      const mA = mailsAn("sperre-testwoche@betrieb.test").slice(vorA).filter((m) => /Dein Tattoofin-Zugang ist gesperrt/.test(m.subject));
      check(neu && Boolean(a1.aboSperre?.seit) && !a1.aboSperre?.ab && mA.length === 1 && /49,90/.test(mA[0].html) && /Bis die Zahlung da ist, sind dein Studio-Bereich/.test(mA[0].html) && /invoice\.stripe\.test/.test(mA[0].html),
        "Vertrag 2026-12g, Abo überfällig (ohne Fehlschlag-Mail): sofort gesperrt, eine Mail „Dein Tattoofin-Zugang ist gesperrt“ mit Betrag, Sperr-Satz und Bezahl-Knopf", `${neu} ${a1.aboSperre?.ab} ${mA.length}`);
      await sperreMod.aboEntsperren(await storeMod.getStudio(T.id), "test", "test");
      check(!(await s0(T.id)).aboSperre, "Test-Sperre wieder aufgehoben", "");
      // Von Hand freigeschaltet (aboAusnahme): Sperre wird vermerkt, wirkt aber nicht → keine Mail „Dein Tattoofin-Zugang ist gesperrt“
      const sX = await storeMod.getStudio(T.id);
      sX.aboAusnahme = { am: new Date().toISOString(), durch: "test", grund: "test" };
      await storeMod.saveStudio(sX);
      const vorX = mailsAn("sperre-testwoche@betrieb.test").length;
      await sperreMod.aboSperren(await storeMod.getStudio(T.id), { grund: "abo_unbezahlt", rechnungUrl: "https://invoice.stripe.test/i/x", betragCent: 4990, quelle: "test" });
      const x1 = await s0(T.id);
      const mX = mailsAn("sperre-testwoche@betrieb.test").slice(vorX).filter((m) => /Dein Tattoofin-Zugang ist gesperrt/.test(m.subject));
      check(Boolean(x1.aboSperre?.seit) && mX.length === 0 && (await portal(T.cookie)).status === 200,
        "Vertrag 2026-12g, von Hand freigeschaltet: Sperre vermerkt, Portal bleibt offen, keine Mail „gesperrt“", `${Boolean(x1.aboSperre?.seit)} ${mX.length}`);
      const sY = await storeMod.getStudio(T.id); delete sY.aboAusnahme; await storeMod.saveStudio(sY);
      await sperreMod.aboEntsperren(await storeMod.getStudio(T.id), "test", "test");
      check(!(await s0(T.id)).aboSperre && !(await storeMod.getStudio(T.id)).aboAusnahme, "Test-Freischaltung und Test-Sperre wieder aufgehoben", "");
    }
    process.env.TF_ABO_SPERRFRIST_TAGE = "0";

    // Andere Pakete: Risikofrei (Provision) und Einmalzahlung nie gesperrt, auch nicht bei fehlgeschlagener Rechnung
    const rf = await s0(ST.rf.id);
    await sendeWebhook(`${BASE}/api/stripe-webhook`, "whsec_mock", "invoice.payment_failed", { id: "in_rf_fail", object: "invoice", customer: rf.stripe?.customerId, metadata: { studioId: ST.rf.id, typ: "provision" }, amount_due: 500, number: "TEST-RF", subscription: "sub_fremd" });
    check(!(await s0(ST.rf.id)).aboSperre, "Paket Risikofrei: fehlgeschlagene Rechnung → keine Sperre (kein Tattoofin-Abo)", "");
  } finally {
    CFG.testTage = vorherTest;
    delete process.env.TF_ABO_ABGLEICH; process.env.TF_ABO_SPERRFRIST_TAGE = "0"; delete process.env.TF_JETZT;
  }
});

await browser.close();
console.log(`\nRunde ${RUNDE}: ${ok} ok, ${fehler} Fehler · Screenshots: ${shots}`);
if (process.env.PROTOKOLL) fs.writeFileSync(process.env.PROTOKOLL, ["| Runde | Bereich | Schritt | Ergebnis | Beweis |", "|---|---|---|---|---|", ...zeilen, "", `Runde ${RUNDE}: ${ok} ok, ${fehler} Fehler`].join("\n"));
process.exit(fehler ? 1 : 0);

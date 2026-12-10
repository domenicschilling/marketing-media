// Test Server-Teil der Tattoofin-App 1.2 (08.12.2026): Trinkgeld, Geld zurückgeben aus der App, Wallet-Zahlarten, Heute, Erinnern,
// Monatsbericht (JSON + CSV), Gutschein bar, Admin aus der App, Tap to Pay (Stripe Terminal). Nur lokal gegen den Stripe-Nachbau,
// eigener Datenordner, keine echten Studios, kein echtes Geld, keine echten Mails.
//   NODE_PATH=… node dev/app-1-2-test.mjs        (Ports: APP12_PORT, Standard 8996 / STRIPE_MOCK_PORT 12996)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { startDev } from "./server.mjs";

const require = createRequire(import.meta.url);
const PORT = Number(process.env.APP12_PORT || 8996), BASE = `http://localhost:${PORT}`, MOCK_PORT = Number(process.env.STRIPE_MOCK_PORT || 12996), STRIPE = `http://localhost:${MOCK_PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-app-1-2-"));
for (const k of ["RESEND_API_KEY", "SMTP_HOST", "TF_JETZT", "RISIKOFREI_DIRECT", "ADMIN_EMAILS", "APP_REVIEW_EMAIL", "APP_REVIEW_CODE", "APP_REVIEW_STUDIO_ID"]) delete process.env[k];
process.env.ADMIN_EMAIL = "chef@admin-studio.test";
process.env.TF_BEZAHLFELD = "aus"; // wie live: Stripe-Checkout (einzelne Teile schalten das Bezahlfeld an)
await startDev({ port: PORT, mock: true, dataDir, quiet: true, mockPort: MOCK_PORT });
const { saveStudio, getStudio, getZahlung, saveZahlung, store } = await import("../netlify/functions/_lib/store.mjs");
const { sessionCookie } = await import("../netlify/functions/_lib/auth.mjs");
const { geraetAnlegen } = await import("../netlify/functions/_lib/app-geraete.mjs");
const { geraetFertig } = await import("../netlify/functions/_lib/app-code.mjs");
const kasse = await import("../netlify/functions/_lib/app-kasse.mjs");

let ok = 0, fail = 0;
const check = (c, name, info) => { if (c) { ok++; console.log("  ✓", name); } else { fail++; console.log("  ✗", name, info !== undefined ? "→ " + JSON.stringify(info).slice(0, 500) : ""); } };
const teil = (t) => console.log("\n" + t);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (method, url, { token, cookie, body, headers = {} } = {}) => {
  const r = await fetch(BASE + url, { method, redirect: "manual", headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}), ...(cookie ? { cookie } : {}), ...headers }, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data = {}; try { data = JSON.parse(text); } catch { data = { _text: text }; }
  return { status: r.status, data, text, headers: r.headers };
};
const mockState = () => fetch(`${STRIPE}/mock/state`).then((r) => r.json());
const mock = (p, body) => fetch(`${STRIPE}/mock/${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) }).then((r) => r.json());
const stripeForm = async (url, felder) => { await fetch(STRIPE + new URL(url).pathname, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(felder) }); await wait(250); };
const konto = async (type) => (await fetch(`${STRIPE}/v1/accounts`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ type, country: "DE" }) }).then((r) => r.json())).id;
const mails = () => fs.readdirSync(dataDir).filter((f) => f.startsWith("mail%2F"));
const logs = async (type) => (await store.all("log/")).filter((x) => x.type === type);
const berlinTag = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

const studio = async (id, firma, extra = {}) => {
  const provision = extra.modell === "provision";
  const s = { id, firma, slug: id.replace(/_/g, "-"), email: `${id}@example.test`, inhaber: "Test Inhaber", strasse: "Musterstr. 1", plz: "96047", ort: "Bamberg", land: "DE",
    modell: "kauf", paket: "monatlich", zahlart: "abo", status: "live", createdAt: new Date().toISOString(), teamEmails: [`team@${id}.test`],
    stripe: { accountId: await konto(provision ? "express" : "standard"), chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, kontoTyp: provision ? "express" : "standard" }, ...extra };
  await saveStudio(s);
  const inhaber = (await geraetAnlegen(s, { email: s.email, rolle: "inhaber", platform: "ios", name: "iPhone Inhaber" })).token;
  const team = (await geraetAnlegen(s, { email: `team@${id}.test`, rolle: "team", platform: "ios", name: "iPhone Team" })).token;
  return { s, id, inhaber, team, cookie: sessionCookie(s, { inhaber: true }).split(";")[0] };
};
const link = async (st, body) => call("POST", "/api/portal/zahlung", { token: st.inhaber, body: { betrag: "100", kunde: "Mia Muster", email: "mia@kunde.test", beschreibung: "Rose Unterarm", ...body } });
const letzteSitzung = async () => Object.values((await mockState()).sessions).at(-1);
const piVon = async (piId) => (await mockState()).paymentIntents[piId];
// Link über den Stripe-Checkout (Nachbau) bezahlen
async function bezahlen(zid, { trinkgeldCent, pm = "card" } = {}) {
  const p = await call("POST", "/api/pay", { body: { z: zid, inhaltOk: true, bedingungen: true, ...(trinkgeldCent !== undefined ? { trinkgeldCent } : {}) } });
  if (p.status !== 200 || !p.data.url) return { p };
  const cs = await letzteSitzung();
  await stripeForm(p.data.url, { pm });
  return { p, cs };
}

const P = await studio("st_prov", "Provision Ink", { modell: "provision", paket: "risikofrei", zahlart: "provision", provisionProzent: 10 });
const K = await studio("st_kauf", "Kauf Ink");
const A = await studio("st_admin", "Admin Ink", { email: "chef@admin-studio.test" });
const D = await studio("st_demo", "Demo Ink", { demo: true });

try {
  // ==================================================================================================
  teil("1 Trinkgeld: Einstellung, Link-Anlage, Zahlseite, Checkout, Bezahlfeld, Provision nur ohne Trinkgeld");
  const start = await call("GET", "/api/portal", { token: P.inhaber });
  check(start.status === 200 && start.data.studio.trinkgeld === true, "Studio-Einstellung trinkgeld: Standard an", start.data.studio?.trinkgeld);
  const aus = await call("PATCH", "/api/portal/kontakt", { token: P.inhaber, body: { trinkgeld: false } });
  check(aus.status === 200 && aus.data.trinkgeld === false, "PATCH kontakt { trinkgeld: false } → aus", aus.data);
  check((await call("PATCH", "/api/portal/kontakt", { token: P.team, body: { trinkgeld: true } })).status === 403, "Team darf die Einstellung nicht ändern (403)");
  const lAus = await link(P, {});
  check(lAus.status === 201 && lAus.data.zahlung.trinkgeld === false && lAus.data.zahlung.trinkgeldCent === 0, "Neuer Link übernimmt Studio-Einstellung (aus)", lAus.data.zahlung);
  await call("PATCH", "/api/portal/kontakt", { token: P.inhaber, body: { trinkgeld: true } });
  const l1 = await link(P, {});
  const z1 = l1.data.zahlung;
  check(l1.status === 201 && z1.trinkgeld === true && z1.trinkgeldCent === 0 && z1.gesamtpreisCent === null, "Link mit Trinkgeld (Standard an), JSON mit trinkgeldCent/gesamtpreisCent", z1);
  const lOhne = await link(P, { trinkgeld: false });
  check(lOhne.data.zahlung.trinkgeld === false, "trinkgeld: false beim Anlegen überschreibt die Einstellung");
  const lAnz = await link(P, { art: "anzahlung", betrag: "100", gesamtpreisCent: 50000 });
  check(lAnz.status === 201 && lAnz.data.zahlung.gesamtpreisCent === 50000 && lAnz.data.zahlung.restCent === 40000, "Anzahlung mit Gesamtpreis: gesamtpreisCent 50000, Rest 40000", lAnz.data.zahlung);
  const lFalsch = await link(P, { art: "anzahlung", gesamtpreis: "80" });
  check(lFalsch.status === 400, "Gesamtpreis kleiner als Betrag → 400", lFalsch.data);
  const lGs = await link(P, { art: "gutschein", trinkgeld: true });
  check(lGs.data.zahlung.trinkgeld === false, "Gutschein-Link: nie Trinkgeld");
  const gi = await call("GET", `/api/pay?z=${lGs.data.zahlung.id}`);
  check(gi.data.zahlung.trinkgeld === null, "Zahlseite Gutschein: keine Trinkgeld-Stufen");

  const info1 = (await call("GET", `/api/pay?z=${z1.id}`)).data.zahlung;
  check(JSON.stringify(info1.trinkgeld?.stufen) === JSON.stringify([{ prozent: 0, cent: 0 }, { prozent: 5, cent: 500 }, { prozent: 10, cent: 1000 }]) && info1.trinkgeld.maxCent === 10000,
    "Zahlseite: Stufen 0 / 5 / 10 % mit Beträgen (auf Cent), maxCent", info1.trinkgeld);
  const l133 = await link(P, { betrag: "133,33" });
  const i133 = (await call("GET", `/api/pay?z=${l133.data.zahlung.id}`)).data.zahlung.trinkgeld;
  check(i133.stufen[1].cent === 667 && i133.stufen[2].cent === 1333, "5 % / 10 % von 133,33 € auf Cent gerundet (6,67 € / 13,33 €)", i133.stufen);
  check((await call("POST", "/api/pay", { body: { z: z1.id, inhaltOk: true, trinkgeldCent: 10001 } })).status === 400, "Trinkgeld über dem Betrag → 400");
  check((await call("POST", "/api/pay", { body: { z: z1.id, inhaltOk: true, trinkgeldCent: -5 } })).status === 400, "Negatives Trinkgeld → 400");
  check((await call("POST", "/api/pay", { body: { z: z1.id, inhaltOk: true, trinkgeldCent: 1.5 } })).status === 400, "Trinkgeld nicht in ganzen Cent → 400");

  // Checkout (Provision, Destination Charge): 100 € + 10 € Trinkgeld, Plattformgebühr 10 € (10 % von 100 €, nicht von 110 €)
  const b1 = await bezahlen(z1.id, { trinkgeldCent: 1000, pm: "apple_pay" });
  check(b1.p.status === 200 && b1.cs.amount_total === 11000 && b1.cs.line_items.length === 2 && Number(b1.cs.line_items[1].price_data.unit_amount) === 1000,
    "Checkout: zweiter Posten Trinkgeld, Summe 110 €", { amount: b1.cs?.amount_total, li: b1.cs?.line_items });
  check(Number(b1.cs.payment_intent_data.application_fee_amount) === 1000 && b1.cs.payment_intent_data.transfer_data?.destination === P.s.stripe.accountId,
    "Provision nur auf den Betrag ohne Trinkgeld (10 € statt 11 €), Rest ans Studio", b1.cs.payment_intent_data);
  let zb1 = await getZahlung(P.id, z1.id);
  check(zb1.status === "bezahlt" && zb1.trinkgeldCent === 1000 && zb1.gebuehrBruttoCent === 1000, "Bezahlt, trinkgeldCent 1000 gespeichert", { status: zb1.status, tg: zb1.trinkgeldCent, fee: zb1.gebuehrBruttoCent });
  check(/freiwillig 10,00 € Trinkgeld \(zusammen 110,00 €\)/.test(zb1.kundeBestaetigt?.inhalt || ""), "Bestätigter Inhalt nennt das Trinkgeld", zb1.kundeBestaetigt?.inhalt);
  check(zb1.zahlart === "apple_pay" && zb1.zahlartText === "Apple Pay", "Wallet: card.wallet.type apple_pay → zahlart apple_pay, Text „Apple Pay“", { za: zb1.zahlart, t: zb1.zahlartText });
  const appZ = await call("GET", `/api/portal/zahlung/${z1.id}`, { token: P.team });
  check(appZ.status === 200 && appZ.data.zahlung.trinkgeldCent === 1000 && "gesamtpreisCent" in appZ.data.zahlung, "Zahlungs-JSON an die App: trinkgeldCent + gesamtpreisCent", appZ.data.zahlung);

  // Ohne Trinkgeld-Auswahl: wie bisher
  const lNull = await link(P, {});
  const bNull = await bezahlen(lNull.data.zahlung.id);
  check(bNull.cs.amount_total === 10000 && bNull.cs.line_items.length === 1, "Trinkgeld 0: ein Posten, Betrag unverändert", bNull.cs?.line_items?.length);
  // Alter Link ohne Feld trinkgeld: kein Trinkgeld, auch wenn der Kunde eins schickt
  const lAlt = await link(P, {});
  const zAlt = await getZahlung(P.id, lAlt.data.zahlung.id); delete zAlt.trinkgeld; await saveZahlung(zAlt);
  const iAlt = (await call("GET", `/api/pay?z=${zAlt.id}`)).data.zahlung;
  const bAlt = await bezahlen(zAlt.id, { trinkgeldCent: 500 });
  check(iAlt.trinkgeld === null && bAlt.cs.amount_total === 10000 && !(await getZahlung(P.id, zAlt.id)).trinkgeldCent, "Bestehender Link ohne Feld: verhält sich wie bisher (kein Trinkgeld)", { info: iAlt.trinkgeld, amt: bAlt.cs?.amount_total });
  // Link mit trinkgeld: false
  const bOhne = await bezahlen(lOhne.data.zahlung.id, { trinkgeldCent: 500 });
  check(bOhne.cs.amount_total === 10000, "Link mit trinkgeld: false ignoriert ein geschicktes Trinkgeld", bOhne.cs?.amount_total);

  // Kauf-Studio (Direct Charge auf dem eigenen Konto): Trinkgeld drauf, keine Plattformgebühr
  const lK = await link(K, {});
  const bK = await bezahlen(lK.data.zahlung.id, { trinkgeldCent: 500, pm: "google_pay" });
  const zK = await getZahlung(K.id, lK.data.zahlung.id);
  check(bK.cs.account === K.s.stripe.accountId && bK.cs.amount_total === 10500 && !bK.cs.payment_intent_data?.application_fee_amount && zK.status === "bezahlt",
    "Kauf-Studio: 105 € auf dem Studio-Konto, ohne Plattformgebühr", { acc: bK.cs?.account, amt: bK.cs?.amount_total });
  check(zK.zahlart === "google_pay" && zK.zahlartText === "Google Pay", "Wallet: google_pay → „Google Pay“", zK.zahlart);

  // Eingebettetes Bezahlfeld: PaymentIntent über Betrag + Trinkgeld; Änderung des Trinkgelds → neuer PaymentIntent
  process.env.TF_BEZAHLFELD = "an";
  const lB = await link(P, {});
  const pb1 = await call("POST", "/api/pay", { body: { z: lB.data.zahlung.id, inhaltOk: true, trinkgeldCent: 500 } });
  const pi1 = await piVon((await getZahlung(P.id, lB.data.zahlung.id)).paymentIntentId);
  check(pb1.status === 200 && pb1.data.clientSecret && pb1.data.betragCent === 10500 && pi1.amount === 10500 && pi1.application_fee_amount === 1000,
    "Bezahlfeld: PaymentIntent 105 €, Plattformgebühr 10 € (ohne Trinkgeld)", { st: pb1.status, d: pb1.data.betragCent, amt: pi1?.amount, fee: pi1?.application_fee_amount });
  const pb2 = await call("POST", "/api/pay", { body: { z: lB.data.zahlung.id, inhaltOk: true, trinkgeldCent: 1000 } });
  const zB2 = await getZahlung(P.id, lB.data.zahlung.id);
  const pi2 = await piVon(zB2.paymentIntentId);
  check(pb2.status === 200 && pi2.id !== pi1.id && pi2.amount === 11000, "Anderes Trinkgeld → neuer PaymentIntent über 110 €", { amt: pi2?.amount });
  await fetch(`${STRIPE}/bestaetigen`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pi: pi2.id, client_secret: pi2.client_secret, pm: "card" }) });
  await wait(250);
  const zB3 = await getZahlung(P.id, lB.data.zahlung.id);
  check(zB3.status === "bezahlt" && zB3.zahlart === "card" && zB3.trinkgeldCent === 1000, "Bezahlfeld bezahlt (Karte), Trinkgeld 10 €", { st: zB3.status, za: zB3.zahlart });
  process.env.TF_BEZAHLFELD = "aus";

  // Zahlseite im Browser: Stufen, „Du zahlst …“, eigener Betrag
  let chromium = null;
  try { ({ chromium } = require("playwright")); } catch { try { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); } catch { /* fehlt */ } }
  if (chromium) {
    const lUi = await link(P, { betrag: "200" });
    const browser = await chromium.launch();
    try {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
      const jsFehler = []; page.on("pageerror", (e) => jsFehler.push(e.message));
      await page.goto(`${BASE}/zahlung.html?z=${lUi.data.zahlung.id}`);
      await page.waitForSelector("#tg:not(.hidden)", { timeout: 8000 });
      const labels = await page.$$eval("#tg-stufen label", (ls) => ls.map((l) => l.textContent.replace(/\s+/g, " ").trim()));
      const s0 = await page.textContent("#tg-summe");
      await page.click("text=10 %");
      const s10 = await page.textContent("#tg-summe");
      await page.click("text=Eigener");
      await page.fill("#tg-eigen", "7,50");
      const sE = await page.textContent("#tg-summe");
      check(labels.length === 4 && /Keins/.test(labels[0]) && /5 %.*10,00/.test(labels[1]) && /10 %.*20,00/.test(labels[2]) && /Eigener/.test(labels[3]), "Zahlseite zeigt 0 % / 5 % / 10 % (mit Beträgen) / Eigener Betrag", labels);
      check(/200,00/.test(s0) && /220,00/.test(s10) && /207,50/.test(sE) && /7,50 € Trinkgeld/.test(sE), "Zeile „Du zahlst …“ rechnet mit", [s0, s10, sE]);
      await page.check("#inhalt-ok");
      await page.click("#weiter");
      await page.waitForTimeout(800);
      const zUi = await getZahlung(P.id, lUi.data.zahlung.id);
      check(zUi.trinkgeldCent === 750, "Eigener Betrag kommt als trinkgeldCent 750 an", zUi.trinkgeldCent);
      check(!jsFehler.length, "Keine JavaScript-Fehler auf der Zahlseite", jsFehler);
    } finally { await browser.close(); }
  } else check(false, "Playwright für den Browser-Teil gefunden (NODE_PATH)");

  // ==================================================================================================
  teil("2 Geld zurückgeben aus der App (nur Inhaber, mit Grund, inkl. Trinkgeld, Klarna)");
  const rTeam = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.team, body: { betragCent: 1000, grund: "abgesagt" } });
  check(rTeam.status === 403 && rTeam.data.code === "nur_inhaber", "Team-Gerät → 403 nur_inhaber", rTeam.data);
  const rOhne = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.inhaber, body: { betragCent: 1000 } });
  check(rOhne.status === 400 && rOhne.data.code === "grund", "Ohne Grund → 400 grund", rOhne.data);
  const rZuViel = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.inhaber, body: { betragCent: 11001, grund: "abgesagt" } });
  check(rZuViel.status === 400 && rZuViel.data.maxCent === 11000, "Mehr als Betrag + Trinkgeld → 400 (max 110 €)", rZuViel.data);
  const r1 = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.inhaber, body: { betragCent: 3000, grund: "falscher_betrag", grundText: "Preis war 80 €" } });
  check(r1.status === 200 && r1.data.zurueckUeber === "karte" && r1.data.zahlung.erstattetCent === 3000 && r1.data.zahlung.status === "bezahlt" && r1.data.ausstehend === false,
    "Teil-Rückzahlung 30 €: neuer Stand in der Antwort, zurueckUeber karte (Apple Pay)", r1.data);
  check(r1.data.zahlung.erstattungGrund === "falscher_betrag" && r1.data.zahlung.erstattungGrundText === "Preis war 80 €" && r1.data.zahlung.erstattungen?.length === 1, "Grund gespeichert (erstattungGrund + Text + Verlauf)", r1.data.zahlung);
  const st1 = await mockState();
  const re1 = st1.refunds.at(-1);
  check(re1.amount === 3000 && re1.reverse_transfer === true && re1.payment_intent === zb1.paymentIntentId, "Stripe-Refund 30 € auf dem Plattformkonto mit reverse_transfer", re1);
  const r2 = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.inhaber, body: { betrag: "80", grund: "abgesagt" } });
  check(r2.status === 200 && r2.data.zahlung.erstattetCent === 11000 && r2.data.zahlung.status === "erstattet", "Rest 80 € (Betrag wie bisher als Euro): voll erstattet inkl. Trinkgeld", r2.data.zahlung);
  const r3 = await call("POST", `/api/portal/erstattung/${z1.id}`, { token: P.inhaber, body: { betragCent: 100, grund: "abgesagt" } });
  check(r3.status === 400, "Erstattete Zahlung: keine weitere Rückzahlung", r3.data);
  const rK = await call("POST", `/api/portal/erstattung/${zK.id}`, { token: K.inhaber, body: { betragCent: 10500, grund: "doppelt" } });
  const reK = (await mockState()).refunds.at(-1);
  check(rK.status === 200 && rK.data.zahlung.status === "erstattet" && reK.reverse_transfer === false && (await piVon(zK.paymentIntentId)).account === K.s.stripe.accountId,
    "Kauf-Studio (eigenes Stripe-Konto): Rückzahlung über das Studio-Konto", { st: rK.status, d: rK.data });
  const rWeb = await call("POST", `/api/portal/erstattung/${lNull.data.zahlung.id}`, { cookie: K.cookie, body: { betrag: "10" } });
  check(rWeb.status === 404, "Fremde Zahlung (anderes Studio) → 404");
  const lKw = await link(K, {}); await bezahlen(lKw.data.zahlung.id);
  const rWebK = await call("POST", `/api/portal/erstattung/${lKw.data.zahlung.id}`, { cookie: K.cookie, body: { betrag: "10" } });
  check(rWebK.status === 400 && /Stripe-Dashboard/.test(rWebK.data.error || ""), "Web (Cookie), Kauf-Studio: unverändert Hinweis aufs Stripe-Dashboard", rWebK.data);
  const lKl = await link(K, {}); await bezahlen(lKl.data.zahlung.id, { pm: "klarna" });
  const zKl = await getZahlung(K.id, lKl.data.zahlung.id);
  const rKl = await call("POST", `/api/portal/erstattung/${zKl.id}`, { token: K.inhaber, body: { betragCent: 2500, grund: "anderer", grundText: "Kulanz" } });
  check(zKl.zahlart === "klarna" && rKl.status === 200 && rKl.data.zurueckUeber === "klarna" && rKl.data.zahlung.erstattetCent === 2500, "Klarna: derselbe Stripe-Refund, zurueckUeber klarna", rKl.data);
  const lOffen = await link(P, {});
  check((await call("POST", `/api/portal/erstattung/${lOffen.data.zahlung.id}`, { token: P.inhaber, body: { betragCent: 100, grund: "abgesagt" } })).status === 400, "Offener Link: keine Rückzahlung");

  // ==================================================================================================
  teil("3 Zahlart Tap to Pay (Stripe Terminal)");
  const tok = await call("POST", "/api/app/terminal/token", { token: P.team });
  const tok2 = await call("POST", "/api/app/terminal/token", { token: P.inhaber });
  const locs = (await mockState()).terminalLocations || {};
  check(tok.status === 200 && /^pst_test_/.test(tok.data.secret) && /^tml_/.test(tok.data.locationId) && tok2.data.locationId === tok.data.locationId && Object.keys(locs).length === 1,
    "Connection Token + Location (einmal angelegt, wiederverwendet)", tok.data);
  check(locs[tok.data.locationId]?.account === null && (await getStudio(P.id)).terminalLocationId === tok.data.locationId, "Provision über Plattform: Location auf dem Plattformkonto, im Studio gespeichert", locs[tok.data.locationId]);
  const tokK = await call("POST", "/api/app/terminal/token", { token: K.inhaber });
  check(tokK.status === 200 && (await mockState()).terminalLocations[tokK.data.locationId].account === K.s.stripe.accountId, "Kauf-Studio: Location auf dem Studio-Konto (Direct)", tokK.data);
  check((await call("POST", "/api/app/terminal/token", { token: D.inhaber })).data.code === "testmodus", "Demo-Studio: 409 testmodus");
  const tz = await call("POST", "/api/app/terminal/zahlung", { token: P.team, body: { betragCent: 8000, art: "gesamt", kunde: "Lea", trinkgeldCent: 800, gesamtpreisCent: 8000 } });
  const tpi = (await mockState()).paymentIntents[tz.data.paymentIntentId];
  check(tz.status === 201 && /^zl_/.test(tz.data.id) && tz.data.clientSecret === tpi?.client_secret, "Terminal-Zahlung: { id, clientSecret }", tz.data);
  check(JSON.stringify(tpi.payment_method_types) === '["card_present"]' && tpi.capture_method === "automatic" && tpi.amount === 8800 && tpi.application_fee_amount === 800 && tpi.transfer_data?.destination === P.s.stripe.accountId && tpi.metadata.tattoofinZahlung === tz.data.id,
    "PaymentIntent card_present, automatic, 88 € inkl. Trinkgeld, Gebühr nur auf 80 €, Metadaten", tpi);
  let ztz = await getZahlung(P.id, tz.data.id);
  check(ztz.status === "offen" && ztz.quelle === "tap_to_pay" && ztz.trinkgeldCent === 800, "Zahlung angelegt (Quelle tap_to_pay, offen)", ztz);
  await mock(`terminal-zahlen/${tz.data.paymentIntentId}`); await wait(250);
  ztz = await getZahlung(P.id, tz.data.id);
  check(ztz.status === "bezahlt" && ztz.zahlart === "tap_to_pay" && ztz.zahlartText === "Tap to Pay", "Bezahlt über den Webhook, zahlart tap_to_pay „Tap to Pay“", { st: ztz.status, za: ztz.zahlart });
  // Ohne Webhook: Abgleich über GET /api/portal/zahlung/:id?abgleich=1
  const tzK = await call("POST", "/api/app/terminal/zahlung", { token: K.inhaber, body: { betragCent: 2000, art: "gesamt", kunde: "Ben" } });
  check(tzK.status === 201 && (await mockState()).paymentIntents[tzK.data.paymentIntentId].account === K.s.stripe.accountId, "Kauf-Studio: Terminal-Zahlung auf dem Studio-Konto");
  await fetch(`${STRIPE}/mock/webhooks?an=0`, { method: "POST" });
  await mock(`terminal-zahlen/${tzK.data.paymentIntentId}`);
  await fetch(`${STRIPE}/mock/webhooks?an=1`, { method: "POST" });
  const ab = await call("GET", `/api/portal/zahlung/${tzK.data.id}?abgleich=1`, { token: K.inhaber });
  check(ab.data.zahlung.status === "bezahlt" && ab.data.zahlung.zahlart === "tap_to_pay", "Ohne Webhook: Abgleich erkennt die Terminal-Zahlung", ab.data.zahlung?.status);
  check((await call("POST", "/api/app/terminal/zahlung", { token: P.inhaber, body: { betragCent: 50, art: "gesamt" } })).status === 400, "Betrag unter 1 € → 400");
  check((await call("POST", "/api/app/terminal/zahlung", { token: P.inhaber, body: { betragCent: 1000, trinkgeldCent: 2000 } })).data.code === "trinkgeld", "Trinkgeld höher als Betrag → 400 trinkgeld");

  // ==================================================================================================
  teil("4 Heute (Summen ohne Erstattetes, Woche Mo–So, offene Links, nächste Auszahlung)");
  // Eigene Zahlungsdaten in einem frischen Studio H, Zeiten gezielt gesetzt
  const H = await studio("st_heute", "Heute Ink");
  const jetzt = Date.now(), heuteTag = berlinTag(jetzt);
  const wd = (new Date(heuteTag + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = Montag
  const z = (id, extra) => saveZahlung({ id, studioId: H.id, createdAt: new Date(jetzt - 3600e3).toISOString(), art: "gesamt", status: "bezahlt", betragCent: 10000, kunde: "K " + id, beschreibung: "Tattoo", zahlart: "card", bezahltAm: new Date(jetzt - 60e3).toISOString(), ...extra });
  await z("zl_h1", { trinkgeldCent: 500 });                                   // heute 105 €
  await z("zl_h2", { erstattetCent: 4000, bezahltAm: new Date(jetzt - 120e3).toISOString(), zahlart: "klarna" }); // heute 60 €
  await z("zl_h3", { status: "erstattet", erstattetCent: 10000 });           // heute 0 €
  await z("zl_h4", { bezahltAm: new Date(jetzt - 8 * 864e5).toISOString(), betragCent: 7000 }); // letzte Woche
  if (wd > 0) await z("zl_h5", { bezahltAm: new Date(Date.parse(heuteTag + "T12:00:00Z") - 864e5).toISOString(), betragCent: 2000, zahlart: "tap_to_pay" }); // gestern (gleiche Woche)
  await z("zl_o1", { status: "offen", bezahltAm: undefined, createdAt: new Date(jetzt - 5 * 864e5).toISOString(), art: "anzahlung", gesamtpreisCent: 40000 });
  await z("zl_o2", { status: "offen", bezahltAm: undefined, createdAt: new Date(jetzt - 2 * 864e5).toISOString(), betragCent: 30000 });
  await z("zl_o3", { status: "storniert", bezahltAm: undefined });
  await z("zl_o4", { status: "offen", bezahltAm: undefined, art: "zahlseite" });
  await z("zl_o5", { status: "offen", bezahltAm: undefined, quelle: "tap_to_pay" });
  await z("zl_o6", { status: "abgebrochen", bezahltAm: undefined, createdAt: new Date(jetzt - 1 * 864e5).toISOString(), betragCent: 5000 });
  const h = (await call("GET", "/api/app/heute", { token: H.team })).data;
  check(h.heuteCent === 16500 && h.heuteAnzahl === 2, "heuteCent 165 € (105 + 60, voll Erstattetes 0), heuteAnzahl 2", { c: h.heuteCent, n: h.heuteAnzahl });
  check(h.letzte?.kunde === "K zl_h1" && h.letzte.betragCent === 10500 && h.letzte.bezahltAm, "letzte: jüngste Zahlung", h.letzte);
  const sollWoche = Array(7).fill(0); sollWoche[wd] = 16500; if (wd > 0) sollWoche[wd - 1] = 2000;
  check(JSON.stringify(h.woche) === JSON.stringify(sollWoche) && h.wocheCent === sollWoche.reduce((a, x) => a + x, 0), "woche: 7 Werte Mo..So, letzte Woche nicht dabei", { ist: h.woche, soll: sollWoche });
  check(JSON.stringify(h.offen.map((x) => x.id)) === '["zl_o1","zl_o2","zl_o6"]' && h.offenCent === 45000 && h.offenAnzahl === 3, "offen: vom Studio erstellte Links, älteste zuerst (ohne storniert/Zahlseite/Tap to Pay)", h.offen);
  check(h.offen[0].gesamtpreisCent === 40000 && h.offen[0].art === "anzahlung" && h.offen[0].erinnertAm === null && h.offen[0].createdAt, "offen: Felder id, kunde, art, betragCent, gesamtpreisCent, createdAt, erinnertAm", h.offen[0]);
  check(h.naechsteAuszahlung === null, "Keine offene Auszahlung → null");
  const ankunft = (t) => Math.floor(Date.parse(t + "T12:00:00Z") / 1000);
  await mock("payout", { account: H.s.stripe.accountId, amount: 9000, status: "paid", arrival_date: ankunft(heuteTag) });
  await mock("payout", { account: H.s.stripe.accountId, amount: 12000, status: "in_transit", arrival_date: ankunft(new Date(jetzt + 3 * 864e5).toISOString().slice(0, 10)) });
  await mock("payout", { account: H.s.stripe.accountId, amount: 4500, status: "pending", arrival_date: ankunft(new Date(jetzt + 1 * 864e5).toISOString().slice(0, 10)) });
  const h2 = (await call("GET", "/api/app/heute", { token: H.inhaber })).data;
  check(h2.naechsteAuszahlung?.betragCent === 4500 && h2.naechsteAuszahlung.ankunftAm === new Date(jetzt + 864e5).toISOString().slice(0, 10), "naechsteAuszahlung: früheste pending/in_transit", h2.naechsteAuszahlung);
  const hD = await call("GET", "/api/app/heute", { token: D.inhaber });
  check(hD.status === 200 && hD.data.naechsteAuszahlung?.betragCent === 48000, "Demo-Studio: Beispiel-Auszahlung", hD.data.naechsteAuszahlung);
  check((await call("GET", "/api/app/heute", { cookie: H.cookie })).status === 401, "Nur mit App-Token (Cookie → 401)");

  // ==================================================================================================
  teil("5 Erinnern (nur vermerken, nichts senden)");
  const mVorher = mails().length;
  const e1 = await call("POST", "/api/app/zahlung/zl_o1/erinnert", { token: H.team });
  check(e1.status === 200 && e1.data.erinnertAm && e1.data.id === "zl_o1", "erinnertAm gesetzt, Antwort = Zahlung", e1.data);
  check(mails().length === mVorher, "Server sendet keine Mail");
  check((await call("GET", "/api/app/heute", { token: H.inhaber })).data.offen[0].erinnertAm === e1.data.erinnertAm, "Heute zeigt erinnertAm");
  check((await call("POST", "/api/app/zahlung/zl_h1/erinnert", { token: H.inhaber })).data.code === "nicht_offen", "Bezahlte Zahlung → 409 nicht_offen");
  check((await call("POST", "/api/app/zahlung/zl_o3/erinnert", { token: H.inhaber })).status === 409, "Stornierte Zahlung → 409");
  check((await call("POST", "/api/app/zahlung/zl_gibtsnicht/erinnert", { token: H.inhaber })).status === 404, "Unbekannt → 404");
  check((await call("POST", "/api/app/zahlung/zl_o1/erinnert", { token: P.inhaber })).status === 404, "Fremdes Studio → 404");

  // ==================================================================================================
  teil("6 Monatsbericht (JSON + CSV)");
  const monat = heuteTag.slice(0, 7);
  const vormonat = new Date(Date.parse(monat + "-01T12:00:00Z") - 5 * 864e5).toISOString().slice(0, 7);
  await z("zl_h6", { bezahltAm: new Date(Date.parse(vormonat + "-15T10:00:00Z")).toISOString(), betragCent: 9900, kunde: "Vormonat" });
  await z("zl_h7", { kunde: "=SUMME(A1)", zahlart: "apple_pay", zahlartText: "Apple Pay", trinkgeldCent: 250, beschreibung: "Formel; Test" });
  const be = await call("GET", `/api/app/bericht?monat=${monat}`, { token: H.team });
  const d = be.data;
  const imMonat = ["zl_h1", "zl_h2", "zl_h3", "zl_h7", ...(wd > 0 && berlinTag(Date.parse(heuteTag + "T12:00:00Z") - 864e5).slice(0, 7) === monat ? ["zl_h5"] : []), ...(berlinTag(jetzt - 8 * 864e5).slice(0, 7) === monat ? ["zl_h4"] : [])];
  const nettoSoll = { zl_h1: 10500, zl_h2: 6000, zl_h3: 0, zl_h7: 10250, zl_h5: 2000, zl_h4: 7000 };
  const summeSoll = imMonat.reduce((a, id) => a + nettoSoll[id], 0);
  check(be.status === 200 && d.monat === monat && d.summeCent === summeSoll && d.anzahl === imMonat.length - 1, "summeCent/anzahl wie Heute-Regeln (Erstattetes zählt nicht)", { d: { s: d.summeCent, n: d.anzahl }, soll: summeSoll, imMonat });
  check(d.trinkgeldCent === 750 && d.zurueckCent === 14000 && d.zurueckAnzahl === 2, "trinkgeldCent 7,50 €, zurueckCent 140 € in 2 Zahlungen", { tg: d.trinkgeldCent, z: d.zurueckCent, n: d.zurueckAnzahl });
  const gK = d.nachZahlart.find((x) => x.zahlart === "karte"), gKl = d.nachZahlart.find((x) => x.zahlart === "klarna"), gA = d.nachZahlart.find((x) => x.zahlart === "apple_pay");
  check(gKl?.summeCent === 6000 && gKl.text === "Klarna" && gA?.summeCent === 10250 && gA.text === "Apple Pay" && gK?.text === "Karte" && d.nachZahlart.reduce((a, x) => a + x.summeCent, 0) === d.summeCent,
    "nachZahlart zusammengefasst (Karte, Klarna, Apple Pay …), Summe passt", d.nachZahlart);
  const zl = d.zahlungen.find((x) => x.id === "zl_h2");
  check(zl && zl.betragCent === 10000 && zl.erstattetCent === 4000 && zl.zahlart === "klarna" && zl.zahlartText && "trinkgeldCent" in zl && zl.bezahltAm && zl.art === "gesamt" && "beschreibung" in zl,
    "zahlungen[]: id, bezahltAm, kunde, art, beschreibung, zahlart, zahlartText, betragCent, trinkgeldCent, erstattetCent", zl);
  check(!d.zahlungen.some((x) => x.id === "zl_h6") && !d.zahlungen.some((x) => x.status === "offen"), "Vormonat und offene Links nicht im Bericht");
  const bv = (await call("GET", `/api/app/bericht?monat=${vormonat}`, { token: H.inhaber })).data;
  check(bv.zahlungen.some((x) => x.id === "zl_h6"), "Vormonat: eigener Bericht");
  check((await call("GET", "/api/app/bericht?monat=2026-13", { token: H.inhaber })).data.code === "monat", "Ungültiger Monat → 400");
  const csv = await call("GET", `/api/app/bericht?monat=${monat}&format=csv`, { token: H.inhaber });
  const zeilen = csv.text.split("\r\n");
  check(csv.status === 200 && /text\/csv/.test(csv.headers.get("content-type")) && /attachment; filename="tattoofin-/.test(csv.headers.get("content-disposition")) && csv.headers.get("cache-control") === "no-store", "CSV: Content-Type, Dateiname, no-store");
  const roh = Buffer.from(await (await fetch(`${BASE}/api/app/bericht?monat=${monat}&format=csv`, { headers: { authorization: "Bearer " + H.inhaber } })).arrayBuffer());
  check(roh[0] === 0xef && roh[1] === 0xbb && roh[2] === 0xbf && zeilen[0] === "Datum;Uhrzeit;Kunde;Art;Zahlart;Betrag;Trinkgeld;Zurückgegeben", "CSV: UTF-8 mit BOM (Bytes EF BB BF), Spalten", [[...roh.subarray(0, 3)], zeilen[0]]);
  const zH2 = zeilen.find((x) => x.includes("K zl_h2"));
  check(zH2 && /^\d{2}\.\d{2}\.\d{4};\d{2}:\d{2};K zl_h2;Tattoo;Klarna;100,00;0,00;40,00$/.test(zH2), "CSV-Zeile: deutsches Datum, Komma-Beträge, Semikolon", zH2);
  check(zeilen.some((x) => x.includes(";'=SUMME(A1);Tattoo;Apple Pay;100,00;2,50;0,00")), "CSV: Formeln entschärft", zeilen.find((x) => x.includes("SUMME")));

  // ==================================================================================================
  teil("7 Gutschein bar verkauft");
  const mVorGs = mails().length;
  const gb = await call("POST", "/api/app/gutschein-bar", { token: H.team, body: { betragCent: 5000, fuer: "Mia", schluessel: "bar-test-0001" } });
  check(gb.status === 201 && /^GS-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(gb.data.code) && gb.data.gutschein.gutschein.code === gb.data.code, "Code GS-XXXX-XXXX, Antwort mit Gutschein-JSON", gb.data);
  const g = gb.data.gutschein;
  check(g.art === "gutschein" && g.status === "bezahlt" && g.zahlart === "bar" && g.zahlartText === "Bar" && g.gutschein.status === "gueltig" && g.gutschein.empfaenger === "Mia" && g.gutschein.wertCent === 5000 && g.betragCent === 5000,
    "Gültig, zahlart bar, Empfänger, Wert 50 €", g);
  check(g.gutschein.gueltigBis === new Date(Date.UTC(new Date().getUTCFullYear() + 3, 11, 31, 22, 59, 59)).toISOString(), "Gleiche Gültigkeit wie verkaufte Gutscheine (31.12. drittes Folgejahr)", g.gutschein.gueltigBis);
  check(mails().length === mVorGs, "Keine Mail");
  const gb2 = await call("POST", "/api/app/gutschein-bar", { token: H.team, body: { betragCent: 5000, fuer: "Mia", schluessel: "bar-test-0001" } });
  check(gb2.data.code === gb.data.code && gb2.data.doppelt === true, "Gleicher Schlüssel (Doppeltippen) → derselbe Gutschein");
  const liste = (await call("GET", "/api/portal", { token: H.inhaber })).data.zahlungen.filter((x) => x.art === "gutschein");
  check(liste.length === 1 && liste[0].gutschein.code === gb.data.code, "Erscheint in der Gutscheinliste (/api/portal)", liste.length);
  const such = await call("GET", `/api/portal/gutschein-code?code=${gb.data.code}`, { token: H.inhaber });
  check(such.status === 200 && such.data.id === g.id, "Per Code auffindbar");
  check((await call("POST", "/api/app/gutschein-bar", { token: H.inhaber, body: { betragCent: 50 } })).data.code === "betrag", "Unter 1 € → 400 betrag");
  check((await call("POST", "/api/app/gutschein-bar", { token: H.inhaber, body: { betragCent: "abc" } })).status === 400, "Kein ganzzahliger Cent-Betrag → 400");
  const rBar = await call("POST", `/api/portal/erstattung/${g.id}`, { token: H.inhaber, body: { betragCent: 5000, grund: "anderer" } });
  check(rBar.status === 409 && rBar.data.code === "nicht_stripe", "Bar-Gutschein: Rückzahlung nicht über Stripe (409 nicht_stripe)", rBar.data);
  const ein = await call("POST", `/api/portal/gutschein/${g.id}/einloesen`, { token: H.team, body: { betrag: "20" } });
  check(ein.status === 200 && ein.data.gutschein.restCent === 3000, "Bar-Gutschein lässt sich teilweise einlösen", ein.data.gutschein);

  // ==================================================================================================
  teil("8 Admin aus der App");
  const nA = await call("GET", "/api/admin/studios", { token: P.inhaber });
  check(nA.status === 401, "Normales Studio-Token → 401 auf /api/admin/studios", nA.status);
  const aA = await call("GET", "/api/admin/studios", { token: A.inhaber });
  check(aA.status === 200 && Array.isArray(aA.data) && aA.data.some((x) => x.id === P.id), "Token eines Inhabers mit Admin-Adresse → 200", aA.status);
  check((await call("GET", "/api/admin/studios", { token: A.team })).status === 401, "Team-Gerät desselben Studios → 401");
  check((await call("GET", "/api/admin/studios", { token: A.inhaber.slice(0, -2) + "xx" })).status === 401, "Verfälschtes Token → 401");
  check((await call("GET", "/api/admin/studios", { headers: { authorization: "Bearer admin" } })).status === 200, "ADMIN_TOKEN geht weiter");
  check((await call("GET", "/api/admin/studios", { cookie: A.cookie })).status === 401, "Studio-Cookie des Admin-Studios ist kein Admin-Zugang");
  const ll = await call("POST", `/api/admin/studio/${P.id}/login-link`, { token: A.inhaber });
  const llLog = (await logs("admin-link")).at(-1);
  check(ll.status === 200 && llLog?.admin === "chef@admin-studio.test", "adminName = Mail des Admin-Geräts (Protokoll)", llLog);
  const pA = (await call("GET", "/api/portal", { token: A.inhaber })).data.studio, pN = (await call("GET", "/api/portal", { token: P.inhaber })).data.studio;
  const pAT = (await call("GET", "/api/portal", { token: A.team })).data.studio;
  check(pA.admin === true && pN.admin === undefined && pAT.admin === undefined, "Studio-JSON der App: admin: true nur für den Admin-Inhaber", { a: pA.admin, n: pN.admin, t: pAT.admin });
  const stA = (await call("GET", "/api/app/start", { token: A.inhaber })).data, stN = (await call("GET", "/api/app/start", { token: P.inhaber })).data;
  check(stA.admin === true && stN.admin === undefined, "GET /api/app/start: admin: true nur für den Admin-Inhaber");
  const fA = await geraetFertig(await getStudio(A.id), "chef@admin-studio.test", { platform: "ios", name: "Test" });
  const fN = await geraetFertig(await getStudio(P.id), P.s.email, { platform: "ios", name: "Test" });
  check(fA.admin === true && fA.studio.admin === true && !fN.admin && !fN.studio.admin, "Anmelde-Antwort (POST /api/app/anmelden): admin: true für Admin-Konten", { a: fA.studio, n: fN.studio });
  process.env.ADMIN_EMAILS = "jemand-anders@example.test";
  check((await call("GET", "/api/admin/studios", { token: A.inhaber })).status === 401, "Adresse nicht mehr in der Admin-Liste → sofort 401");
  delete process.env.ADMIN_EMAILS;

  // App 1.2: Abo gesperrt → 403 zugang_gesperrt statt 401 (nur mit Kopfzeile X-TF-Sperre: 403, ältere Apps weiter 401)
  teil("Zugang gesperrt (App 1.2)");
  const G = await studio("st_gesperrt", "Gesperrt Ink");
  await saveStudio({ ...(await getStudio(G.id)), stripe: { ...(await getStudio(G.id)).stripe, subscriptionId: "sub_g" }, aboSperre: { seit: new Date(Date.now() - 86400000).toISOString(), ab: new Date(Date.now() - 86400000).toISOString(), grund: "zahlung_fehlgeschlagen" } });
  const neuKopf = { "x-tf-sperre": "403" };
  const g1 = await call("GET", "/api/app/heute", { token: G.inhaber, headers: neuKopf });
  const g2 = await call("GET", "/api/portal", { token: G.inhaber, headers: neuKopf });
  const g3 = await call("GET", "/api/app/heute", { token: G.inhaber });
  const g4 = await call("GET", "/api/portal", { token: G.team });
  check(g1.status === 403 && g1.data.code === "zugang_gesperrt" && g1.data.error.includes("Zugang ist gesperrt"), "App 1.2: /api/app/* → 403 zugang_gesperrt", g1);
  check(g2.status === 403 && g2.data.code === "zugang_gesperrt", "App 1.2: /api/portal → 403 zugang_gesperrt", g2);
  check(g3.status === 401 && g4.status === 401, "Ältere App ohne Kopfzeile → weiter 401", [g3.status, g4.status]);
  const g5 = await call("GET", "/api/app/heute", { token: "tfa_kaputt.x", headers: neuKopf });
  check(g5.status === 401, "Ungültiges Token mit Kopfzeile → 401 (kein Sperrtext)", g5.status);
  const g6 = await call("POST", "/api/app/abmelden", { token: G.team, headers: neuKopf, body: {} });
  check(g6.status === 200, "Abmelden geht trotz Sperre", g6.status);
  const P2 = await studio("st_offen", "Offen Ink");
  check((await call("GET", "/api/app/heute", { token: P2.inhaber, headers: neuKopf })).status === 200, "Nicht gesperrtes Studio mit Kopfzeile → 200");

  // Sanity: Hilfsfunktionen
  check(kasse.zahlartGruppe("card") === "karte" && kasse.zahlartGruppe("sepa_debit") === "andere" && kasse.zahlartGruppe("bar") === "andere", "Zahlart-Gruppen");
} catch (e) {
  fail++; console.log("  ✗ Abbruch:", e.stack || e.message);
}

console.log(`\n${ok} ok, ${fail} Fehler`);
fs.rmSync(dataDir, { recursive: true, force: true });
process.exit(fail ? 1 : 0);

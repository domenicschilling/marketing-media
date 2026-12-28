// Handy-Bilder Wochenpreis (390×844, Playwright) gegen den lokalen Nachbau: /studios-raten, /preis, /start, Studio-Bereich (Testwoche, Wochen-Studio), Portal „Vertrag“, /vertrag § 5.
//   NODE_PATH=…/node_modules node dev/wochenpreis-bilder.mjs <zielordner>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { startDev } from "./server.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }
const ziel = path.resolve(process.argv[2] || path.join(os.tmpdir(), "tf-wochenpreis-bilder"));
fs.mkdirSync(ziel, { recursive: true });
const PORT = 8997, BASE = `http://localhost:${PORT}`, MOCK = 12997, STRIPE = `http://localhost:${MOCK}`;
process.env.TF_BEZAHLFELD = "aus";
delete process.env.TF_JETZT; delete process.env.ABO_INTERVALL;
await startDev({ port: PORT, mock: true, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), "tf-wp-bilder-")), quiet: true, mockPort: MOCK });

// Wochen-Studio in der Testwoche (ohne Karte)
const r = await fetch(BASE + "/api/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firma: "Ink Woche", inhaber: "Alex Muster", email: "bild@woche.test", telefon: "0151 1234567", paket: "monatlich", unterzeichner: "Alex Muster", akzeptiert: { vertrag: true, avv: true, unternehmer: true, kmu: true, art: "knopf" } }) });
const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
const d = await r.json();
await fetch(STRIPE + new URL(d.url).pathname, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ pm: "card" }) });
await new Promise((x) => setTimeout(x, 500));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "de-DE" });
const [name, value] = cookie.split("=");
await ctx.addCookies([{ name, value, url: BASE }]);
const p = await ctx.newPage();
const nein = async () => { const n = await p.waitForSelector(".tf-cc .nein", { timeout: 1500 }).catch(() => null); if (n) await n.click(); };
const bild = async (datei, url, sel, voll = false) => {
  await p.goto(BASE + url, { waitUntil: "networkidle" }); await nein();
  if (sel) { await p.waitForSelector(sel, { state: "visible", timeout: 8000 }).catch(() => null); await p.locator(sel).first().scrollIntoViewIfNeeded().catch(() => {}); await p.evaluate((s) => { const e = document.querySelector(s); if (e) window.scrollBy(0, e.getBoundingClientRect().top - 60); }, sel); }
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(ziel, datei), fullPage: voll });
  console.log("Bild:", datei);
};
await bild("01-studios-raten-hero.png", "/studios-raten.html", null);
await bild("02-studios-raten-preis.png", "/studios-raten.html", ".anhaenger");
await bild("03-preis.png", "/preis/", null);
await bild("04-preis-fragen.png", "/preis/", ".fragen-kurz");
await p.goto(BASE + "/preis/", { waitUntil: "networkidle" }); await nein();
for (const q of ["Was kostet das im Monat?", "Kostet es in der iPhone-App dasselbe?"]) await p.locator("summary", { hasText: q }).first().click();
await p.locator("summary", { hasText: "Was kostet das im Monat?" }).first().evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 40));
await p.waitForTimeout(500); await p.screenshot({ path: path.join(ziel, "04b-preis-fragen-offen.png") }); console.log("Bild: 04b-preis-fragen-offen.png");
await bild("05-start.png", "/start.html", null);
await bild("06-studio-bereich-testwoche.png", "/app.html", "#tw-karte");
await bild("07-portal-vertrag.png", "/portal.html#vertrag", "#vertrag-info");
await bild("08-vertrag-paragraf-5.png", "/vertrag.html", "#p5");
// Nach der Prüfung (28.12.2026): Kündigungs-Frage auf /studios-raten, App-Seite, Vertrag in der App-Ansicht (§ 7 Monat über Apple)
await p.goto(BASE + "/studios-raten.html", { waitUntil: "networkidle" }); await nein();
await p.locator("summary", { hasText: "Wie kündige ich?" }).first().click();
await p.locator("summary", { hasText: "Wie kündige ich?" }).first().evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 40));
await p.waitForTimeout(500); await p.screenshot({ path: path.join(ziel, "09-studios-raten-kuendigen.png") }); console.log("Bild: 09-studios-raten-kuendigen.png");
await p.goto(BASE + "/funktionen/app/", { waitUntil: "networkidle" }); await nein();
await p.locator("p", { hasText: "Noch kein Konto?" }).first().evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 120));
await p.waitForTimeout(500); await p.screenshot({ path: path.join(ziel, "10-app-seite-preis.png") }); console.log("Bild: 10-app-seite-preis.png");
await p.goto(BASE + "/vertrag.html?app=1", { waitUntil: "networkidle" }); await nein();
await p.locator("h2", { hasText: "§ 7 Laufzeit" }).first().evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 20));
await p.waitForTimeout(500); await p.screenshot({ path: path.join(ziel, "11-vertrag-app-paragraf-7.png") }); console.log("Bild: 11-vertrag-app-paragraf-7.png");
await browser.close();
process.exit(0);

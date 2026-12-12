// Eine Test-Teilnahme (iPhone, WebKit) mit Belegen: Screens je Schritt, Webhook-Antwort, Pixel-Lead, CAPI-Antwort.
// node .tmp-gs/test-teilnahme.mjs <url> <ausgabeordner> [--absenden]
import { webkit, devices } from "playwright";
import fs from "node:fs";
const [url, out] = process.argv.slice(2), ABSENDEN = process.argv.includes("--absenden");
fs.mkdirSync(out, { recursive: true });
const browser = await webkit.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15"], locale: "de-DE" });
const p = await ctx.newPage();
const log = [];
p.on("request", (r) => { const u = r.url(); if (/facebook\.com\/tr/.test(u) && /ev=Lead/.test(u)) log.push("PIXEL Lead gesendet: " + u.split("?")[0] + " ev=Lead"); });
p.on("response", async (r) => {
  const u = r.url();
  if (/hook\.eu2\.make\.com/.test(u)) log.push(`WEBHOOK ${r.status()} ${await r.text().catch(() => "")}`);
  if (/\/api\/capi/.test(u)) { let b = ""; try { b = await r.text(); } catch {} const req = r.request().postDataJSON?.() || {}; log.push(`CAPI ${req.event_name} ${r.status()} ${b}`); }
});
await p.goto(url, { waitUntil: "networkidle" });
const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
await shot("00-start-mit-cookie");
await p.getByRole("button", { name: "Alle akzeptieren" }).click();
await p.waitForTimeout(1500);
await p.locator(".hero [data-funnel-oeffnen]").first().click();
await p.waitForTimeout(700); await shot("01-schritt1");
const aktiv = () => p.locator("[data-funnel-schritt]:not([hidden])");
await aktiv().locator("[data-funnel-antwort]").nth(1).click(); // Studio mit 2–3 Artists
await p.waitForTimeout(700); await shot("02-schritt2");
await aktiv().locator("[data-funnel-antwort]").nth(0).click(); // Fast leer
await p.waitForTimeout(700); await shot("03-schritt3");
await p.locator("input[name=studio]").fill("TEST Ultron – bitte ignorieren");
await p.locator("input[name=stadt]").fill("Test");
await shot("03-schritt3-ausgefuellt");
await aktiv().locator("[data-funnel-weiter]").click();
await p.waitForTimeout(700); await shot("04-schritt4");
await p.locator("input[name=name]").fill("TEST Ultron – bitte ignorieren");
await p.locator("input[name=whatsapp]").fill("+49 000 0000000");
await shot("04-schritt4-ausgefuellt");
await aktiv().locator("[data-funnel-weiter]").click();
await p.waitForTimeout(700); await shot("05-schritt5");
if (ABSENDEN) {
  await p.waitForTimeout(3500); // Bot-Falle: mind. 3 s seit Start
  await aktiv().locator("[type=submit]").click();
  await p.waitForSelector("[data-funnel-schritt=danke]:not([hidden])", { timeout: 20000 });
  await p.waitForTimeout(3000); await shot("06-danke");
  log.push("DANKE-SEITE sichtbar, Losnummer " + (await p.locator("[data-funnel-losnr-text]").first().textContent()));
}
console.log(log.join("\n") || "(keine Netz-Belege)");
await browser.close();

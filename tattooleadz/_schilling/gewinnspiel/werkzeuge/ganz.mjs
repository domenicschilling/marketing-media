import { webkit, devices } from "playwright";
const b = await webkit.launch(); const c = await b.newContext({ ...devices["iPhone 15"], locale: "de-DE" }); const p = await c.newPage();
await p.goto(process.argv[2], { waitUntil: "networkidle" });
await p.getByRole("button", { name: "Nur notwendige" }).click(); await p.waitForTimeout(800);
for (let y = 0; y < 12000; y += 500) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(120); }
await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(800);
await p.screenshot({ path: process.argv[3], fullPage: true }); await b.close();

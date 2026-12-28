// Rendert die Anzeigenbilder (1–7) in 4:5 (feed) und 9:16 (story) und prüft, ob Text über den Rand läuft.
// Aufruf: node content/tattoofin/gta-kampagne-2026-11-24/bilder/render.mjs
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { chromium } from "playwright";
const dir = path.dirname(fileURLToPath(import.meta.url));
const NAMEN = { 1: "1-auftrag-fehlgeschlagen", 2: "2-deine-antwort", 3: "3-ohne-mit", 4: "4-auftrag-erledigt", 5: "5-neuer-auftrag-testwoche", 6: "6-einwand-geknackt", 7: "7-kunde-sieht-raten" };
const NUR = process.argv.slice(2).map(Number).filter(Boolean); // z. B. „6 7“ rendert nur diese
const browser = await chromium.launch();
let fehler = 0;
for (const f of ["feed", "story"]) {
  const H = f === "feed" ? 1350 : 1920;
  const page = await browser.newPage({ viewport: { width: 1080, height: H } });
  for (const c of NUR.length ? NUR : [1, 2, 3, 4, 5, 6, 7]) {
    await page.goto(pathToFileURL(path.join(dir, "creative.html")).href + `?c=${c}&f=${f}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    // Prüfung: nichts ragt über den Rand, Story: Text nur zwischen 250 und 1570 px
    const raus = await page.evaluate((H) => {
      const out = [];
      const oben = H === 1920 ? 250 : 0, unten = H === 1920 ? 1570 : H;
      const w = document.createTreeWalker(document.getElementById("b"), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.left < 36 || r.right > 1044 || r.top < oben || r.bottom > unten) out.push(`„${n.textContent.trim().slice(0, 24)}“ ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)}`); }
      return out;
    }, H);
    if (raus.length) { fehler++; console.log(`RAND ${f} ${c}:`, raus.slice(0, 6).join(" | ")); }
    const aus = path.join(dir, `${NAMEN[c]}-${f === "feed" ? "4x5" : "9x16"}.png`);
    await page.locator("#b").screenshot({ path: aus });
    console.log("ok", path.basename(aus));
  }
  await page.close();
}
await browser.close();
console.log(fehler ? `${fehler} Bilder mit Rand-Problem` : "Rand-Prüfung BESTANDEN");

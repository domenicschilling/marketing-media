// Rendert die 6 Probebilder (Start, Mitte, Ende je Spot) als PNG 1080×1920 und prüft das sichere Feld (Text nur y 269–1248).
// Aufruf: node content/tattoofin/kampagne-2026-12-10/video/render-probe.mjs
import path from "path";
import fs from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";
const { chromium } = createRequire("/Users/domi/Marketing-Maschine/x.js")("playwright");
const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
let fehler = 0; const namen = [];
for (const s of ["v1", "v2"]) for (const [i, b] of ["start", "mitte", "ende"].entries()) {
  await page.goto(pathToFileURL(path.join(dir, "probe.html")).href + `?s=${s}&b=${b}`);
  await page.evaluate(() => document.fonts.ready); await page.waitForLoadState("networkidle");
  const out = await page.evaluate(() => {
    const o = []; const w = document.createTreeWalker(document.getElementById("b"), NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim() || n.parentElement.closest(".frei")) continue;
      if (parseFloat(getComputedStyle(n.parentElement).fontSize) < 20) o.push("SCHRIFT<20 " + n.textContent.trim().slice(0, 20));
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.left < 40 || r.right > 1040 || r.top < 269 || r.bottom > 1248) o.push(`RAND „${n.textContent.trim().slice(0, 22)}“ ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)}`); }
    for (const img of document.images) if (!img.naturalWidth) o.push("BILD lädt nicht: " + img.src.split("/").pop());
    if (!document.getElementById("b").innerText.includes("*Raten über Klarna")) o.push("FUSSNOTE fehlt");
    return o;
  });
  if (out.length) { fehler++; console.log(`FEHLER ${s} ${b}:`, out.slice(0, 6).join(" | ")); }
  const name = `${s}-${i + 1}-${b}.png`; namen.push(name);
  await page.locator("#b").screenshot({ path: path.join(dir, name) }); console.log("ok", name);
}
const tmp = path.join(dir, "_tmp.html");
fs.writeFileSync(tmp, `<!doctype html><body style="margin:0;background:#0b1422"><div id="u" style="display:inline-flex;gap:20px;padding:24px">${namen.map((n) => `<img src="${n}" style="height:800px">`).join("")}</div></body>`);
await page.setViewportSize({ width: 3000, height: 900 }); await page.goto(pathToFileURL(tmp).href); await page.waitForLoadState("networkidle");
await page.locator("#u").screenshot({ path: path.join(dir, "probebilder-uebersicht.jpg"), type: "jpeg", quality: 85 });
fs.unlinkSync(tmp); await browser.close();
console.log(fehler ? `${fehler} Bilder mit Fehlern` : "Prüfung BESTANDEN (sicheres Feld 269–1248, Mindestschrift, Fußnote)");

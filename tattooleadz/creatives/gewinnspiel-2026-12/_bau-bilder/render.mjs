// Rendert die 4 Bildmotive als Feed (1080×1350) und Story (1080×1920).
// node content/tattooleadz/creatives/gewinnspiel-2026-12/_bau-bilder/render.mjs [motiv]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const bau = path.dirname(fileURLToPath(import.meta.url));
const MOTIVE = { 1: "1-verschenken", 2: "2-goldenes-los", 4: "4-andy-danke", 5: "5-wert" }; // Motiv 3 „Januar voll“ am 04.12. gestrichen (Runde 2)
const nur = process.argv[2];
const b = await chromium.launch();
for (const [m, name] of Object.entries(MOTIVE)) {
  if (nur && nur !== m) continue;
  const ziel = path.join(bau, "..", name); fs.mkdirSync(ziel, { recursive: true });
  for (const [f, h] of [["feed", 1350], ["story", 1920]]) {
    const p = await b.newPage({ viewport: { width: 1080, height: h } });
    await p.goto(`file://${path.join(bau, "motive.html")}?m=${m}&f=${f}`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(ziel, `${f}.jpg`), type: "jpeg", quality: 92 });
    await p.close();
  }
  console.log("ok", name);
}
await b.close();

// Endkarten-Overlay (transparentes PNG 1080x1920) je Video aus card.html.
// Aufruf im Repo-Root: node content/kreativ-kuechen/videos-2026-12/end/shot.mjs
import { chromium } from "playwright"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url)); const t = fs.readFileSync(dir + "/card.html", "utf8");
const V = { "video1-keine-90": "Keine 90&nbsp;% Rabatt.<br><em>100&nbsp;% Qualität.</em>", "video2-15-20-jahre": "Eine Küche für<br><em>15 bis 20 Jahre.</em>" };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, h] of Object.entries(V)) {
  fs.writeFileSync(dir + "/" + k + ".html", t.replace("HEAD", h));
  await p.goto("file://" + dir + "/" + k + ".html"); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: dir + "/" + k + ".png", omitBackground: true });
}
await b.close();

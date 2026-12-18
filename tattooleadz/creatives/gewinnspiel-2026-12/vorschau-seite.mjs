// Baut eine Vorschau-Seite aller Gewinnspiel-Creatives (zum Ansehen für Domenic/Andy, noindex).
// node content/tattooleadz/creatives/gewinnspiel-2026-12/vorschau-seite.mjs <zielordner>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ord = path.dirname(fileURLToPath(import.meta.url));
const ziel = process.argv[2]; if (!ziel) throw new Error("Zielordner fehlt");
fs.rmSync(ziel, { recursive: true, force: true }); fs.mkdirSync(ziel, { recursive: true });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const plan = JSON.parse(fs.readFileSync(path.join(ord, "../../../../plans/tl-gewinnspiel-dez.json"), "utf8"));
let karten = "";
for (const a of plan.ads) {
  const key = a.creative.split("/")[1], c = JSON.parse(fs.readFileSync(path.join(ord, key, "creative.json"), "utf8"));
  fs.mkdirSync(path.join(ziel, key));
  const dateien = key === "video" ? ["reel.mp4", "feed.mp4", "cover.jpg", "cover-feed.jpg"] : ["feed.jpg", "story.jpg"];
  // zusätzlich unter dem Pfad, den scripts/ads-build-pro.mjs mit plan.medienBasis erwartet
  const spiegel = path.join(ziel, plan.brand, "creatives", a.creative);
  fs.mkdirSync(spiegel, { recursive: true });
  for (const f of dateien) { fs.copyFileSync(path.join(ord, key, f), path.join(ziel, key, f)); fs.copyFileSync(path.join(ord, key, f), path.join(spiegel, f)); }
  const medien = key === "video"
    ? `<figure><video src="video/reel.mp4" poster="video/cover.jpg" controls playsinline preload="none"></video><figcaption>Reels/Story 9:16</figcaption></figure><figure><video src="video/feed.mp4" poster="video/cover-feed.jpg" controls playsinline preload="none"></video><figcaption>Feed 4:5</figcaption></figure>`
    : `<figure><img src="${key}/feed.jpg" alt="" loading="lazy"><figcaption>Feed 4:5</figcaption></figure><figure><img src="${key}/story.jpg" alt="" loading="lazy"><figcaption>Story/Reels 9:16</figcaption></figure>`;
  karten += `<section><h2>${esc(a.label.replace(/^GS-Dez · /, ""))}</h2><p class="idee">${esc(c.angle)}</p><div class="medien">${medien}</div>
<div class="text"><p class="k">Anzeigentext</p><p>${esc(a.copy.text).replace(/\n/g, "<br>")}</p><p class="k">Überschrift</p><p><b>${esc(a.copy.headline)}</b></p><p class="k">Beschreibung</p><p>${esc(a.copy.description)}</p></div></section>`;
}
fs.writeFileSync(path.join(ziel, "index.html"), `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Vorschau Creatives – TattooLeadz Gewinnspiel Dezember</title><style>
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#F6F1E7;color:#14110E}main{max-width:1100px;margin:0 auto;padding:28px 18px 80px}
h1{font-size:28px;margin:0 0 6px}.unter{color:#5A544B;margin:0 0 28px}section{background:#fff;border-radius:18px;padding:20px;margin:0 0 22px;box-shadow:0 2px 0 #E4DACA}
h2{margin:0 0 4px;font-size:21px}.idee{color:#5A544B;margin:0 0 14px}.medien{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}
figure{margin:0;width:260px}img,video{width:100%;border-radius:10px;background:#000;display:block}figcaption{font-size:13px;color:#5A544B;margin-top:4px}
.text{margin-top:16px;border-top:1px solid #E4DACA;padding-top:10px}.k{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#5A544B;margin:10px 0 2px}.text p{margin:0}
</style></head><body><main><h1>TattooLeadz Gewinnspiel Dezember – Creatives</h1>
<p class="unter">Entwurf ${esc(plan.id)} · ${plan.ads.length} Anzeigen · ${plan.budget} €/Tag bis 31.12.2026 · noch nicht freigegeben, nichts geschaltet.<br>Landingpage: <a href="https://gewinnspiel-r4--tattooleadz.netlify.app/gewinnspiel/">Testkopie Runde 4</a></p>
${karten}</main></body></html>\n`);
fs.writeFileSync(path.join(ziel, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
console.log("ok", ziel);

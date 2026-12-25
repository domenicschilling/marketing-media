// Baut 3 Anzeigenbilder (je 4:5 und 9:16) aus Attilas echten Tattoo-Fotos.
import { chromium } from "/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs";
import path from "node:path";
import fs from "node:fs";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(DIR, "out");
fs.mkdirSync(OUT, { recursive: true });
const f = (n) => "file://" + path.join(DIR, n);

const css = (W, H) => `
@font-face{font-family:Cinzel;src:url(${f("Cinzel.ttf")})}
@font-face{font-family:InterS;src:url(${f("Inter-SemiBold.ttf")})}
@font-face{font-family:InterX;src:url(${f("Inter-ExtraBold.ttf")})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;background:#0b0b0b;overflow:hidden}
.ph{position:absolute;inset:0;background-size:cover}
.shade{position:absolute;left:0;right:0;bottom:0}
.logo{position:absolute;left:50%;transform:translateX(-50%);width:300px}
.box{position:absolute;left:72px;right:72px;color:#fff}
.kick{font:600 30px/1.2 InterS;letter-spacing:.14em;text-transform:uppercase;color:#d4a23a}
.h{font:700 76px/1.08 Cinzel;margin-top:18px;letter-spacing:-.005em}
.p{font:600 34px/1.35 InterS;color:#e9e4da;margin-top:22px}
.cta{display:inline-flex;align-items:center;gap:16px;margin-top:34px;background:#d4a23a;color:#111;font:800 32px/1 InterX;padding:24px 34px;border-radius:999px}
.cta svg{width:34px;height:34px}
.lbl{position:absolute;font:600 24px/1 InterS;letter-spacing:.12em;text-transform:uppercase;color:#fff;background:rgba(0,0,0,.55);padding:12px 18px;border-radius:6px}
`;
const ig = `<svg viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>`;

function single(W, H, photo, pos, kick, h, p, cta) {
  const tall = H > 1500;
  const bg = tall ? `background:url(${f(photo)}) center -40px/1080px auto no-repeat` : `background:url(${f(photo)}) ${pos}/cover no-repeat`;
  return `<style>${css(W, H)}</style>
  <div class="ph" style="${bg}"></div>
  <div class="shade" style="top:0;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0) ${tall ? 50 : 52}%,rgba(0,0,0,.9) ${tall ? 70 : 72}%,#000 ${tall ? 76 : 90}%)"></div>
  <div class="box" style="bottom:${tall ? 330 : 64}px">
    <img src="${f("logo.png")}" style="width:${tall ? 250 : 210}px;display:block;margin:0 0 14px -8px">
    <div class="kick">${kick}</div><div class="h" style="font-size:${tall ? 76 : 68}px">${h}</div>${tall ? `<div class="p">${p}</div>` : ""}
    <div class="cta" style="margin-top:${tall ? 34 : 26}px">${ig}${cta}</div>
  </div>`;
}

function duo(W, H) {
  const tall = H > 1500;
  const top = tall ? 300 : 150, ph = tall ? 820 : 640, gap = 14, w = (W - 72 * 2 - gap) / 2;
  return `<style>${css(W, H)}</style>
  <img class="logo" src="${f("logo.png")}" style="top:${tall ? 150 : 34}px;width:${tall ? 260 : 220}px">
  <div style="position:absolute;top:${top}px;left:72px;width:${w}px;height:${ph}px;border-radius:10px;background:url(${f("t1.jpg")}) 46% 40%/cover"></div>
  <div style="position:absolute;top:${top}px;left:${72 + w + gap}px;width:${w}px;height:${ph}px;border-radius:10px;background:url(${f("t2.jpg")}) 62% 45%/cover"></div>
  <div class="lbl" style="top:${top + 20}px;left:92px">Gestochen von Attila</div>
  <div class="box" style="top:${top + ph + (tall ? 70 : 46)}px">
    <div class="kick">Gasttätowierer · nur 7 Tage</div>
    <div class="h" style="font-size:${tall ? 72 : 62}px">04.–10.01.2027 in Bremerhaven</div>
    <div class="p" style="font-size:${tall ? 34 : 30}px">Schreib uns „Attila“ per Nachricht. Wir planen deinen Termin.</div>
    <div class="cta" style="margin-top:${tall ? 34 : 26}px">${ig}Nachricht senden</div>
  </div>`;
}

const jobs = [];
for (const [fmt, W, H] of [["4x5", 1080, 1350], ["9x16", 1080, 1920]]) {
  jobs.push([`attila-schrift-${fmt}`, W, H, single(W, H, "t1.jpg", "48% 0%", "Gasttätowierer · 04.–10.01.2027", "Attila ist wieder in Bremerhaven.", "Termine bei Tattoo Fashion Bremerhaven werden jetzt vergeben.", "Termin per Nachricht")]);
  jobs.push([`attila-lilien-${fmt}`, W, H, single(W, H, "t2.jpg", "60% 0%", "Attila · 04.–10.01.2027", "Black &amp; Grey. Realismus. Cover.", "Eine Woche bei Tattoo Fashion Bremerhaven. Schreib uns dein Motiv.", "Motiv schicken")]);
  jobs.push([`attila-duo-${fmt}`, W, H, duo(W, H)]);
}

const browser = await chromium.launch();
for (const [name, W, H, html] of jobs) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const hf = path.join(OUT, `${name}.html`); fs.writeFileSync(hf, `<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`); await page.goto("file://" + hf, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 92 });
  await page.close();
  console.log("✓", name);
}
await browser.close();

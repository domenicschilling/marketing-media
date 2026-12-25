// Rendert Feed-Bilder (1080x1350) aus Seiten-Beschreibungen mit Playwright.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { seite } from './design.mjs';

let browser;
export async function start() { browser ??= await chromium.launch(); return browser; }
export async function ende() { await browser?.close(); browser = null; }

export async function renderSeite(s, ziel, W = 1080, H = 1350) {
  const b = await start();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const html = seite(s, W, H);
  const tmp = ziel.replace(/\.(jpg|png)$/, '.tmp.html');
  fs.writeFileSync(tmp, html);
  await p.goto('file://' + tmp, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(60);
  // Prüfen, ob Text über den Rand läuft
  const ueber = await p.evaluate(({ W, H }) => {
    const out = [];
    for (const el of document.querySelectorAll('.f *')) {
      if (!el.childElementCount && el.textContent.trim()) {
        const r = el.getBoundingClientRect();
        if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) out.push(el.textContent.trim().slice(0, 40));
      }
    }
    return out;
  }, { W, H });
  await p.screenshot({ path: ziel, type: ziel.endsWith('.png') ? 'png' : 'jpeg', quality: ziel.endsWith('.png') ? undefined : 90 });
  await p.close();
  fs.unlinkSync(tmp);
  return ueber;
}

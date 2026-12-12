// Web-Bildschirmfotos der Übersicht (Reiter, 0021) ohne Live-Datenbank: HTML aus dem Render-Test + echtes Tailwind-CSS.
// 1) cd apps/inbox && RENDER_OUT=<ordner> npx vitest run "src/app/(app)/anfragen/page.test.ts"
// 2) node content/tattooleadz/werkzeug/uebersicht-bilder.mjs <ordner> <ziel-ordner>
// Schrift ist eine Ersatzschrift (next/font läuft hier nicht), Navigation fehlt (kommt aus dem Layout). Nur für Vorschau-Bilder.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const INBOX = new URL('../../../apps/inbox/', import.meta.url).pathname;
const req = createRequire(join(INBOX, 'package.json'));
const postcss = req('postcss');
const tw = req('@tailwindcss/postcss');
const { chromium } = await import('/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs');
const [src, out] = process.argv.slice(2);
const cssIn = readFileSync(join(INBOX, 'src/app/globals.css'), 'utf8');
const css = (await postcss([tw({ base: INBOX })]).process(cssIn, { from: join(INBOX, 'src/app/globals.css') })).css;
const browser = await chromium.launch();
const VIEWS = { handy: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } };
for (const f of readdirSync(src).filter((x) => x.endsWith('.html'))) {
  const body = readFileSync(join(src, f), 'utf8');
  const html = `<!doctype html><html lang="de" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div style="height:100vh">${body}</div></body></html>`;
  for (const [name, opts] of Object.entries(VIEWS)) {
    const ctx = await browser.newContext({ ...opts, locale: 'de-DE' });
    const p = await ctx.newPage();
    await p.setContent(html, { waitUntil: 'load' });
    await p.screenshot({ path: join(out, `web-${name}-${f.replace('.html', '')}.png`) });
    await ctx.close();
  }
}
await browser.close();
console.log('ok');

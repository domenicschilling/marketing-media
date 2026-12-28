// Bildschirmfotos der Web-Version mit dem Prüf-Testkonto (Studio meta-pruefung, nur Test-Chats).
// node --env-file=<inbox .env.local> shot.mjs <basis-url> <prefix> [light|dark|system]
import { chromium } from '/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs';
const [base, prefix, theme = 'dark'] = process.argv.slice(2);
async function token() {
  const r = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/admin/generate_link', { method: 'POST',
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email: 'meta-review@tattooleadz.de' }) });
  const j = await r.json(); if (!j.hashed_token && !j.properties?.hashed_token) throw new Error('kein Token ' + r.status);
  return j.hashed_token ?? j.properties.hashed_token;
}
const ALLE = { handy: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, d1280: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
const VIEWS = Object.fromEntries((process.env.VIEWS || 'handy,desktop').split(',').map((k) => [k, ALLE[k]]));
const PAGES = (process.env.PAGES || 'login,heute,postfach,chat,anfragen,mehr').split(',');
const browser = await chromium.launch();
for (const [name, opts] of Object.entries(VIEWS)) {
  const ctx = await browser.newContext({ ...opts, colorScheme: theme === 'light' ? 'light' : 'dark', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const host = new URL(base).hostname;
  await ctx.addCookies([{ name: 'theme', value: theme, domain: host, path: '/' }]);
  const p = await ctx.newPage();
  if (PAGES.includes('login')) { await p.goto(base + '/login', { waitUntil: 'networkidle' }); await p.screenshot({ path: `${prefix}-${name}-login.png` }); }
  await p.goto(`${base}/auth/confirm?token_hash=${await token()}&type=magiclink&next=/heute`, { waitUntil: 'networkidle' });
  if (p.url().includes('/login')) throw new Error('Anmeldung fehlgeschlagen: ' + p.url());
  for (const pg of PAGES.filter(x => x !== 'login')) {
    if (pg.startsWith('anfragen?')) { await p.goto(base + '/' + pg, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); }
    else if (pg === 'chat') {
      await p.goto(base + '/postfach?c=' + (process.env.CHAT || 'cv_vCsW8NJqjd1uRwz5P00FM'), { waitUntil: 'networkidle' });
      await p.waitForTimeout(1500);
    } else { await p.goto(base + '/' + pg, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); }
    await p.screenshot({ path: `${prefix}-${name}-${pg.replace(/[?=]/g,'_')}.png` });
  }
  await ctx.close();
}
await browser.close();
console.log('ok', prefix);

// axe auf der Vorschau, hell und dunkel, Handy und Desktop, mit dem Prüf-Testkonto (nur Studio meta-pruefung)
import { chromium } from '/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs';
import { AxeBuilder } from '/Users/domi/Marketing-Maschine/node_modules/@axe-core/playwright/dist/index.js';
const base = process.argv[2];
async function token() {
  const r = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/admin/generate_link', { method: 'POST',
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', email: 'meta-review@tattooleadz.de' }) });
  const j = await r.json(); return j.hashed_token ?? j.properties.hashed_token;
}
const PAGES = ['/postfach', '/anfragen', '/anfragen?s=contacted', '/monat', '/chatcheck', '/postfach?c=cv_vCsW8NJqjd1uRwz5P00FM', '/mehr', '/kontakte', '/bots', '/vorlagen', '/agenten', '/einstellungen/benachrichtigungen', '/einstellungen/team', '/einstellungen/konto', '/einstellungen/kanaele'];
const browser = await chromium.launch();
let total = 0;
for (const theme of ['light', 'dark']) for (const [vn, vp] of [['handy', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: theme, locale: 'de-DE' });
  await ctx.addCookies([{ name: 'theme', value: theme, domain: new URL(base).hostname, path: '/' }]);
  const p = await ctx.newPage();
  // Anmeldeseite ohne Sitzung
  await p.goto(base + '/login', { waitUntil: 'networkidle' });
  const all = [['/login', await new AxeBuilder({ page: p }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()]];
  await p.goto(`${base}/auth/confirm?token_hash=${await token()}&type=magiclink&next=/postfach`, { waitUntil: 'networkidle' });
  for (const pg of PAGES) { await p.goto(base + pg, { waitUntil: 'networkidle' }); await p.waitForTimeout(600); all.push([pg, await new AxeBuilder({ page: p }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()]); }
  for (const [pg, r] of all) for (const v of r.violations) { total++; console.log(`${theme} ${vn} ${pg}: ${v.id} (${v.impact}) ×${v.nodes.length} – ${v.nodes[0].target.join(' ')} ${(v.nodes[0].any[0]?.message||'').slice(0,140)}`); }
  await ctx.close();
}
await browser.close();
console.log('Verstöße gesamt:', total);

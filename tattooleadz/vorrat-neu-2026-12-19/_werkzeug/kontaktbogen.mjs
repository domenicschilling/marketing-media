// node kontaktbogen.mjs <zielordner>  → Kontaktbogen (JPG) + kurze PDF mit allen Motiven
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { FEED } from './inhalt-feed.mjs';
import { REELS } from './inhalt-reels.mjs';
import { VORRAT, basisCss } from './design.mjs';

const ZIEL = process.argv[2];
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const praefix = (p) => (p.slot === 'b2' ? 'b2-' : '');

const alle = [...FEED.map((p) => ({ ...p, bilder: p.seiten.map((_, i) => path.join(VORRAT, p.datum, p.format === 'bild' ? `${praefix(p)}bild.jpg` : `${praefix(p)}folie-${i + 1}.jpg`)) })),
  ...REELS.map((r) => ({ ...r, bilder: [1, 2, 3].map((i) => path.join(VORRAT, '_standbilder', `${r.datum}-${praefix(r) || 'post-'}${r.thema}-${i}.jpg`)) }))]
  .sort((a, b) => (a.datum + (a.slot === 'b2' ? 'b' : 'a')).localeCompare(b.datum + (b.slot === 'b2' ? 'b' : 'a')));

const wann = (p) => (/^\d/.test(p.datum) ? `${p.datum.slice(8, 10)}.12. ${p.slot === 'b2' ? '20:05' : '12:35'}` : `Reserve ${p.datum.slice(-1)}`);
const formatName = { slider: 'Slider', bild: 'Bild', video: 'Reel' };
const titelZeile = (p) => p.caption.split('\n')[0];

// ---------- Kontaktbogen ----------
const kb = `<!doctype html><html><head><meta charset="utf-8"><style>${basisCss(2400, 100)}
html,body{height:auto;overflow:visible;background:#1a181c}
.r{display:flex;gap:14px;align-items:flex-start;padding:18px 24px;border-bottom:1px solid #333}
.k{width:300px;flex:none;color:#f1ebe0;font:600 22px/1.3 Inter}.k b{display:block;color:#ff4255;font-size:20px;letter-spacing:1px;margin-bottom:6px}.k i{display:block;font-style:normal;font-weight:400;color:#bdb5aa;font-size:19px;margin-top:8px}
img{height:300px;border-radius:6px}</style></head><body>
<div style="padding:30px 24px;color:#f1ebe0;font:800 40px Inter">TattooLeadz Instagram 19.–28.12.2026 · 22 Entwürfe <span style="font-weight:400;font-size:26px;color:#bdb5aa">(Reels: 3 Standbilder je Reel)</span></div>
${alle.map((p) => `<div class="r"><div class="k"><b>${wann(p)} · ${formatName[p.format]} · ${esc(p.art)}</b>${esc(titelZeile(p))}<i>${esc(p.thema)}</i></div>${p.bilder.map((b) => `<img src="file://${b}">`).join('')}</div>`).join('')}
</body></html>`;

// ---------- PDF ----------
const seiteTage = [];
for (const p of alle) {
  const key = /^\d/.test(p.datum) ? p.datum : 'reserve';
  (seiteTage.find((s) => s.key === key) || seiteTage[seiteTage.push({ key, posts: [] }) - 1]).posts.push(p);
}
const tagName = (k) => (k === 'reserve' ? 'Reserve (2 zusätzliche Entwürfe)' : new Date(k + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));
const pdf = `<!doctype html><html><head><meta charset="utf-8"><style>${basisCss(794, 1123)}
html,body{width:auto;height:auto;overflow:visible;background:#fff}
@page{size:A4;margin:14mm 13mm}
body{font:400 10.5pt/1.45 Inter;color:#1b1916}
h1{font:800 22pt/1.15 Inter;letter-spacing:-.5px;margin:0 0 6pt}
h2{font:800 14pt Inter;margin:0 0 8pt;padding-bottom:4pt;border-bottom:2px solid #d70f27}
.sub{color:#5c564e;margin-bottom:14pt}
.box{border-radius:6pt;padding:10pt 12pt;margin:0 0 10pt}
.gut{background:#f1ebe0}.offen{background:#fde8ea}
.box b{display:block;font-weight:800;margin-bottom:4pt}
ul{margin:0;padding-left:14pt}li{margin:2pt 0}
.tag{page-break-before:always}
.p{display:flex;gap:10pt;margin-bottom:12pt;page-break-inside:avoid}
.p img{height:118pt;border-radius:3pt;border:1px solid #ddd}
.m{flex:none;display:flex;gap:4pt}
.t{font-size:9pt;color:#3d3832;white-space:pre-wrap}
.kopf{font:700 9pt Inter;color:#d70f27;letter-spacing:.5px;text-transform:uppercase;margin-bottom:2pt}
</style></head><body>
<h1>TattooLeadz Instagram 19.–28.12.<br>22 neue Entwürfe</h1>
<div class="sub">Stand 19.12.2026 · freigegeben (Domenic über Ultron), noch nicht auf dem Server</div>
<div class="box gut"><b>Das haben wir</b><ul>
<li>20 Beiträge für 19.–28.12. (2 pro Tag) plus 2 Reserven: 9 überarbeitet, 13 neu.</li>
<li>Jeder Beitrag verkauft: Nutzen vorne, am Ende „Kostenloses Beratungsgespräch, 15 Minuten: Link im Profil.“</li>
<li>Neue Optik: echte Studio-Fotos und -Clips, Rechnung als Kassenbon, Kalender, helle App-Seiten. Farben wie tattooleadz.de.</li>
<li>Echte App 1.7 (Build 14), neu im Simulator aufgenommen, Demo „Ansehen ohne Konto“, als „Beispieldaten“ markiert.</li>
<li>Alle Preise gegen tattooleadz.de/preise geprüft. Fehler behoben: Solo rechnet jetzt mit 600 € Werbebudget (vorher 300 €).</li>
<li>8 Reels mit Stimme (Julian), Musik leise darunter. In den ersten 2 Sekunden: Hook, Nutzen und Knopf „Kostenloses Beratungsgespräch“.</li></ul></div>
<div class="box offen"><b>Muss noch erledigt werden</b><ul>
<li>Hochladen auf den Server und „bereit“ setzen: macht Ultron (Skript liegt bereit).</li>
<li>Die 2 Reserven bleiben Reserve. Die Beiträge vom 18.12. bleiben im Profil.</li></ul></div>
${seiteTage.map((s) => `<div class="tag"><h2>${tagName(s.key)}</h2>${s.posts.map((p) => `<div class="p"><div class="m">${p.bilder.slice(0, p.format === 'video' ? 3 : 3).map((b) => `<img src="file://${b}">`).join('')}</div>
<div><div class="kopf">${wann(p)} · ${formatName[p.format]}${p.format === 'slider' ? ` · ${p.bilder.length} Folien` : ''} · ${esc(p.art)}</div><div class="t">${esc(p.caption)}</div></div></div>`).join('')}</div>`).join('')}
</body></html>`;

const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 2400, height: 1000 } });
const tmp1 = path.join(VORRAT, '_kb.tmp.html');
fs.writeFileSync(tmp1, kb);
await pg.goto('file://' + tmp1, { waitUntil: 'load' });
await pg.evaluate(() => document.fonts.ready);
await pg.screenshot({ path: path.join(ZIEL, 'TL-Vorrat-19-28-12-Kontaktbogen.jpg'), fullPage: true, type: 'jpeg', quality: 82 });
const tmp2 = path.join(VORRAT, '_pdf.tmp.html');
fs.writeFileSync(tmp2, pdf);
const p2 = await b.newPage();
await p2.goto('file://' + tmp2, { waitUntil: 'load' });
await p2.evaluate(() => document.fonts.ready);
await p2.pdf({ path: path.join(ZIEL, 'TL-Vorrat-19-28-12-Entwuerfe.pdf'), format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '13mm', right: '13mm' } });
await b.close();
fs.unlinkSync(tmp1); fs.unlinkSync(tmp2);
console.log('ok', alle.length, 'Beiträge');

// Gestaltung TattooLeadz-Vorrat 19.–28.12.2026
// Vier Bildsysteme statt einer Vorlage: foto (Plakat mit echtem Foto), hell (Produkt mit echter App 1.7),
// bon (Rechnung als Kassenbon), kalender. Farben und Schriften wie tattooleadz.de (ink/bone/rot, Anton + Inter).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const VORRAT = path.resolve(HIER, '..');
const REPO = path.resolve(VORRAT, '../../..');
const FONTS = path.join(REPO, 'sites/tattooleadz-de/fonts');
const url = (p) => 'file://' + (p.startsWith('/') ? p : path.join(VORRAT, '_assets', p));

export const CTA_SATZ = 'Kostenloses Beratungsgespräch, 15 Minuten: Link im Profil.';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// *wort* = Akzent, \n = Umbruch
export const fmt = (s = '') => esc(s).replace(/\*([\s\S]+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');

const GRAIN = `url("data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>')}")`;

export function basisCss(W, H) {
  return `
@font-face{font-family:Anton;src:url(file://${FONTS}/Anton-latin.woff2) format('woff2');}
@font-face{font-family:Inter;font-weight:100 900;src:url(file://${FONTS}/Inter-latin-1.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215;}
@font-face{font-family:Inter;font-weight:100 900;src:url(file://${FONTS}/Inter-latin-ext-0.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+1E00-1EFF,U+20A0-20AB,U+20AD-20C4,U+2C60-2C7F;}
:root{--ink:#07060a;--ink2:#121016;--bone:#f1ebe0;--bone2:#e6ded0;--mut:#bdb5aa;--mut2:#7d766d;--rot:#ff4255;--rotbtn:#d70f27;--gold:#d9a521}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:transparent}
body{font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;font-feature-settings:"tnum" 1,"cv11" 1}
.f{position:relative;width:${W}px;height:${H}px;overflow:hidden}
.disp{font-family:Anton,Impact,sans-serif;font-weight:400;letter-spacing:.2px;line-height:.98}
.grain:after{content:"";position:absolute;inset:0;background:${GRAIN};opacity:.16;mix-blend-mode:overlay;pointer-events:none;z-index:50}
.badge{position:absolute;top:64px;left:72px;width:92px;height:92px;border-radius:22px;background:#0b0a0d url(${url('logo-gold.png')}) center/84% no-repeat;box-shadow:0 6px 18px rgba(0,0,0,.28)}
.nr{position:absolute;top:92px;right:76px;font:600 26px/1 Inter;letter-spacing:2px}
.kicker{font:700 27px/1.2 Inter;letter-spacing:3px;text-transform:uppercase}
.cta-pill{display:inline-flex;align-items:center;gap:18px;background:var(--rotbtn);color:#fff;border-radius:999px;padding:24px 38px;font:700 31px/1.15 Inter}
.cta-pill b{font-weight:800}
.cta-pill .pf{font-size:36px;line-height:1}
.klein{font:500 22px/1.4 Inter}
/* Handy mit echtem App-Bild */
.phone{position:absolute;background:#0c0b0e;padding:13px;border-radius:72px;box-shadow:0 40px 80px rgba(0,0,0,.35),0 0 0 2px #2a282e inset}
.phone .scr{position:relative;width:100%;height:100%;border-radius:60px;overflow:hidden;background:#f2f2f7}
.phone .scr img{display:block;width:100%;position:absolute;left:0}
.phone .ring{position:absolute;border:6px solid var(--rot);border-radius:28px;box-shadow:0 0 0 6px rgba(255,66,85,.18)}
.phone .tag{position:absolute;bottom:-58px;left:0;right:0;text-align:center;font:600 20px/1 Inter;letter-spacing:1.5px;text-transform:uppercase}
`;
}

// Handy: src (Datei in _assets/app), x,y,w (Breite außen), h (sichtbare Höhe, sonst ganzes Bild), top (Bruchteil, ab wo das Bild gezeigt wird), ring:[x0,y0,x1,y1] als Bruchteile des ganzen Screens, rot (Grad)
export function phone({ src, x, y, w, h, top = 0, ring, ringD, rot = 0, tag, tagFarbe = 'var(--mut2)', z = 5, schatten }) {
  const inner = w - 26;
  const imgH = inner * 2622 / 1206;
  const sichtbar = h ? h - 26 : imgH;
  const off = -top * imgH;
  let ringHtml = '';
  if (ring) {
    const [x0, y0, x1, y1] = ring;
    ringHtml = `<div class="ring" ${ringD != null ? `data-a="pop" data-d="${ringD}"` : ''} style="left:${x0 * inner - 10}px;top:${y0 * imgH + off - 10}px;width:${(x1 - x0) * inner + 20}px;height:${(y1 - y0) * imgH + 20}px"></div>`;
  }
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;height:${sichtbar + 26}px;transform:rotate(${rot}deg);z-index:${z};${schatten ? 'box-shadow:' + schatten : ''}">
<div class="scr"><img src="${url('app/' + src)}" style="top:${off}px">${ringHtml}</div>
${tag ? `<div class="tag" style="color:${tagFarbe}">${esc(tag)}</div>` : ''}</div>`;
}

const ctaBlock = (farbe = '#fff') => `<div class="cta-pill"><span>Kostenloses Beratungsgespräch, 15 Min.<br><b>Link im Profil</b></span><span class="pf">→</span></div>`;

// ---------- Systeme ----------
function sysFoto(s, W, H) {
  const pos = s.pos || 'center';
  const grad = s.grad || 'linear-gradient(180deg,rgba(7,6,10,.55) 0%,rgba(7,6,10,.08) 28%,rgba(7,6,10,.15) 45%,rgba(7,6,10,.88) 72%,rgba(7,6,10,.96) 100%)';
  return `<div class="f grain" style="background:#111 url(${url('fotos/' + s.bild)}) ${pos}/cover no-repeat;${s.filter ? 'filter:' + s.filter : ''}">
<div style="position:absolute;inset:0;background:${grad}"></div>
<div class="badge"></div>
${s.nr ? `<div class="nr" style="color:rgba(241,235,224,.75)">${s.nr}</div>` : ''}
${s.phone ? phone({ tagFarbe: 'rgba(241,235,224,.7)', ...s.phone }) : ''}
<div style="position:absolute;left:72px;right:${s.rechts ?? 72}px;bottom:${s.unten ?? 90}px;color:var(--bone);z-index:10">
${s.kicker ? `<div class="kicker" style="color:var(--rot);margin-bottom:26px">${fmt(s.kicker)}</div>` : ''}
<div class="disp titel" style="font-size:${s.gr || 104}px">${fmt(s.titel)}</div>
${s.text ? `<div style="font:500 34px/1.38 Inter;color:rgba(241,235,224,.9);margin-top:30px;max-width:${s.textBreite || 860}px">${fmt(s.text)}</div>` : ''}
${s.cta ? `<div style="margin-top:44px">${ctaBlock()}</div>` : ''}
${s.klein ? `<div class="klein" style="color:rgba(241,235,224,.6);margin-top:26px">${fmt(s.klein)}</div>` : ''}
</div>
<style>.titel em{font-style:normal;color:var(--rot)}</style>
</div>`;
}

function sysHell(s, W, H) {
  const dunkel = s.dunkel;
  const bg = dunkel ? 'var(--ink2)' : 'var(--bone)';
  const fg = dunkel ? 'var(--bone)' : 'var(--ink)';
  const sub = dunkel ? 'rgba(241,235,224,.78)' : '#3d3832';
  return `<div class="f grain" style="background:${bg};color:${fg}">
<div class="badge"></div>
${s.nr ? `<div class="nr" style="color:${dunkel ? 'rgba(241,235,224,.6)' : 'var(--mut2)'}">${s.nr}</div>` : ''}
<div style="position:absolute;left:72px;top:${s.oben ?? 210}px;width:${s.breite || 936}px;z-index:10">
${s.kicker ? `<div class="kicker" style="color:var(--rotbtn);margin-bottom:24px">${fmt(s.kicker)}</div>` : ''}
<div class="titel" style="font:800 ${s.gr || 76}px/1.04 Inter;letter-spacing:-2px">${fmt(s.titel)}</div>
${s.text ? `<div style="font:500 33px/1.4 Inter;color:${sub};margin-top:28px">${fmt(s.text)}</div>` : ''}
${s.liste ? `<div style="margin-top:34px">${s.liste.map((l) => `<div style="display:flex;gap:20px;font:500 32px/1.35 Inter;margin:0 0 20px;color:${fg}"><span style="color:var(--rotbtn);font-weight:800">+</span><span>${fmt(l)}</span></div>`).join('')}</div>` : ''}
${s.cta && !s.ctaUnten ? `<div style="margin-top:44px">${ctaBlock()}</div>` : ''}
</div>
${s.ctaUnten ? `<div style="position:absolute;left:72px;bottom:${s.klein ? 150 : 90}px;z-index:10">${ctaBlock()}</div>` : ''}
${s.phone ? phone({ tagFarbe: dunkel ? 'rgba(241,235,224,.55)' : 'var(--mut2)', ...s.phone }) : ''}
${s.klein ? `<div class="klein" style="position:absolute;left:72px;right:72px;bottom:56px;color:${dunkel ? 'rgba(241,235,224,.55)' : 'var(--mut2)'}">${fmt(s.klein)}</div>` : ''}
<style>.titel em{font-style:normal;color:var(--rotbtn)}</style>
</div>`;
}

function bonHtml(b, breite) {
  const zeile = ([l, r, k]) => `<div style="display:flex;justify-content:space-between;gap:20px;font:${k ? '400 24px' : '500 31px'}/1.35 Menlo,monospace;margin:${k ? '-6px 0 18px' : '0 0 8px'};color:${k ? '#7a736a' : '#1b1916'}"><span>${esc(l)}</span><span>${esc(r || '')}</span></div>`;
  return `<div class="bon" style="width:${breite}px;background:#fbf8f2;padding:54px 50px 70px;color:#1b1916;position:relative">
<div style="text-align:center;font:400 24px/1.3 Menlo,monospace;letter-spacing:3px;color:#5c564e;margin-bottom:26px">${esc(b.kopf || 'TATTOOLEADZ')}</div>
<div style="border-top:2px dashed #c9c1b4;margin:0 0 26px"></div>
${b.zeilen.map(zeile).join('')}
<div style="border-top:2px dashed #c9c1b4;margin:22px 0 22px"></div>
${b.summe ? `<div style="display:flex;justify-content:space-between;font:700 40px/1.2 Menlo,monospace"><span>${esc(b.summe[0])}</span><span>${esc(b.summe[1])}</span></div>` : ''}
${b.fuss ? `<div style="text-align:center;font:400 21px/1.4 Menlo,monospace;color:#7a736a;margin-top:30px">${esc(b.fuss)}</div>` : ''}
</div>`;
}

function sysBon(s, W, H) {
  const bg = s.rot ? 'var(--rotbtn)' : 'var(--ink2)';
  return `<div class="f grain" style="background:${bg};color:var(--bone)">
<div class="badge"></div>
${s.nr ? `<div class="nr" style="color:rgba(241,235,224,.7)">${s.nr}</div>` : ''}
<div style="position:absolute;left:72px;right:72px;top:${s.oben ?? 210}px;z-index:10">
${s.kicker ? `<div class="kicker" style="color:${s.rot ? '#ffd9dd' : 'var(--rot)'};margin-bottom:22px">${fmt(s.kicker)}</div>` : ''}
<div class="disp titel" style="font-size:${s.gr || 96}px">${fmt(s.titel)}</div>
${s.text ? `<div style="font:500 33px/1.4 Inter;color:rgba(241,235,224,.88);margin-top:26px">${fmt(s.text)}</div>` : ''}
</div>
${s.bon ? `<div style="position:absolute;left:${s.bonX ?? 150}px;top:${s.bonY ?? 560}px;transform:rotate(${s.bonRot ?? -2}deg);filter:drop-shadow(0 30px 40px rgba(0,0,0,.4));z-index:6">${bonHtml(s.bon, s.bonBreite || 780)}</div>` : ''}
${s.gleichung ? `<div style="position:absolute;left:72px;right:72px;top:${s.gleichungY ?? 560}px;z-index:6"><div style="display:inline-block;background:#fbf8f2;color:#1b1916;padding:40px 52px;transform:rotate(-1.5deg);font:700 ${s.gleichungGr || 84}px/1 Menlo,monospace;letter-spacing:-2px;box-shadow:0 30px 50px rgba(0,0,0,.35);white-space:nowrap">${esc(s.gleichung)}</div>${s.unterGleichung ? `<div style="font:500 33px/1.4 Inter;margin-top:56px;color:rgba(241,235,224,.9)">${fmt(s.unterGleichung)}</div>` : ''}</div>` : ''}
${s.phone ? phone({ tagFarbe: 'rgba(241,235,224,.6)', ...s.phone }) : ''}
${s.cta ? `<div style="position:absolute;left:72px;bottom:${s.klein ? 150 : 90}px;z-index:10">${ctaBlock()}</div>` : ''}
${s.klein ? `<div class="klein" style="position:absolute;left:72px;right:72px;bottom:56px;color:rgba(241,235,224,.62)">${fmt(s.klein)}</div>` : ''}
<style>.titel em{font-style:normal;color:${s.rot ? 'var(--ink)' : 'var(--rot)'}}</style>
</div>`;
}

function sysTabelle(s, W, H) {
  const rows = s.zeilen.map((z, i) => `<tr style="background:${i % 2 ? 'transparent' : 'rgba(0,0,0,.035)'}">${z.map((c, j) => `<td style="padding:26px 22px;font:${j ? '700 44px Menlo,monospace' : '600 32px Inter'};text-align:${j ? 'center' : 'left'}">${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<div class="f grain" style="background:var(--bone);color:var(--ink)">
<div class="badge"></div>
<div style="position:absolute;left:72px;right:72px;top:200px">
<div class="kicker" style="color:var(--rotbtn);margin-bottom:22px">${fmt(s.kicker)}</div>
<div style="font:800 70px/1.04 Inter;letter-spacing:-2px">${fmt(s.titel)}</div>
<div style="font:500 30px/1.4 Inter;color:#3d3832;margin-top:22px">${fmt(s.text)}</div>
</div>
<div style="position:absolute;left:72px;top:${s.tabY || 600}px;width:${s.tabBreite || 600}px;background:#fbf8f2;box-shadow:0 20px 40px rgba(0,0,0,.12);border-radius:8px;overflow:hidden">
<table style="width:100%;border-collapse:collapse">
<tr style="background:var(--ink);color:var(--bone)">${s.kopf.map((c, j) => `<th style="padding:22px;font:700 22px/1.25 Inter;letter-spacing:1px;text-align:${j ? 'center' : 'left'}">${fmt(c)}</th>`).join('')}</tr>
${rows}</table></div>
${s.phone ? phone(s.phone) : ''}
${s.cta ? `<div style="position:absolute;left:72px;bottom:150px">${ctaBlock()}</div>` : ''}
<div class="klein" style="position:absolute;left:72px;right:72px;bottom:56px;color:var(--mut2)">${fmt(s.klein)}</div>
<style>em{font-style:normal;color:var(--rotbtn)}</style>
</div>`;
}

function sysKalender(s, W, H) {
  // s.monat: {name, start (0=Mo), tage, markiert:{tag:'text'}, gefuellt:[tage]}
  const m = s.monat;
  let zellen = '';
  for (let i = 0; i < m.start; i++) zellen += '<div></div>';
  for (let d = 1; d <= m.tage; d++) {
    const mk = m.markiert?.[d];
    const voll = m.gefuellt?.includes(d);
    zellen += `<div style="height:${s.zelleH || 104}px;border-radius:14px;padding:12px 14px;background:${mk ? 'var(--rotbtn)' : voll ? 'var(--ink)' : 'rgba(255,255,255,.55)'};color:${mk || voll ? '#fff' : 'var(--ink)'};position:relative">
<div style="font:700 26px/1 Inter">${d}</div>${mk ? `<div style="position:absolute;left:12px;bottom:12px;font:700 18px/1.1 Inter">${esc(mk)}</div>` : ''}</div>`;
  }
  return `<div class="f grain" style="background:var(--bone);color:var(--ink)">
<div class="badge"></div>
<div style="position:absolute;left:72px;right:72px;top:${s.oben ?? 200}px">
${s.kicker ? `<div class="kicker" style="color:var(--rotbtn);margin-bottom:22px">${fmt(s.kicker)}</div>` : ''}
<div class="titel" style="font:800 ${s.gr || 72}px/1.04 Inter;letter-spacing:-2px">${fmt(s.titel)}</div>
${s.text ? `<div style="font:500 31px/1.4 Inter;color:#3d3832;margin-top:24px;max-width:${s.textBreite || 936}px">${fmt(s.text)}</div>` : ''}
</div>
<div style="position:absolute;left:72px;top:${s.kalY || 640}px;width:${s.kalBreite || 640}px">
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:16px"><div style="font:800 34px Inter">${esc(m.name)}</div></div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;font:600 18px Inter;color:var(--mut2);margin-bottom:8px">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div style="padding-left:14px">${t}</div>`).join('')}</div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">${zellen}</div></div>
${s.phone ? phone(s.phone) : ''}
${s.cta ? `<div style="position:absolute;left:72px;bottom:${s.klein ? 150 : 90}px">${ctaBlock()}</div>` : ''}
${s.klein ? `<div class="klein" style="position:absolute;left:72px;right:72px;bottom:56px;color:var(--mut2)">${fmt(s.klein)}</div>` : ''}
<style>.titel em{font-style:normal;color:var(--rotbtn)}</style>
</div>`;
}

function sysPaket(s, W, H) {
  return `<div class="f grain" style="background:${s.empfohlen ? 'var(--ink2)' : 'var(--bone)'};color:${s.empfohlen ? 'var(--bone)' : 'var(--ink)'}">
<div class="badge"></div>
${s.nr ? `<div class="nr" style="color:var(--mut2)">${s.nr}</div>` : ''}
<div style="position:absolute;left:72px;right:72px;top:210px">
<div class="kicker" style="color:${s.empfohlen ? 'var(--rot)' : 'var(--rotbtn)'};margin-bottom:20px">${fmt(s.kicker)}</div>
<div style="font:800 78px/1 Inter;letter-spacing:-2px">${esc(s.name)}</div>
<div style="display:flex;align-items:baseline;gap:16px;margin-top:26px"><span class="disp" style="font-size:150px;line-height:.9">${esc(s.preis)}</span><span style="font:500 30px Inter;opacity:.7">${esc(s.preisZusatz || 'im Monat, netto')}</span></div>
<div style="font:600 40px/1.32 Inter;margin-top:40px;max-width:${s.phone ? 560 : 936}px">${fmt(s.fuer)}</div>
<div style="margin-top:40px;max-width:${s.phone ? 560 : 936}px">${s.liste.map((l) => `<div style="display:flex;gap:18px;font:500 35px/1.35 Inter;margin:0 0 22px;opacity:.9"><span style="color:${s.empfohlen ? 'var(--rot)' : 'var(--rotbtn)'};font-weight:800">+</span><span>${fmt(l)}</span></div>`).join('')}</div>
</div>
${s.band ? `<div style="position:absolute;left:0;right:0;bottom:0;height:${s.bandH || 400}px;background:url(${url('fotos/' + s.band)}) ${s.bandPos || 'center'}/cover"><div style="position:absolute;inset:0;background:linear-gradient(180deg,var(--bone) 0%,rgba(241,235,224,0) 38%,rgba(7,6,10,.15) 60%,rgba(7,6,10,.82) 100%)"></div></div>` : ''}
${s.phone ? phone({ tagFarbe: s.empfohlen ? 'rgba(241,235,224,.55)' : 'var(--mut2)', ...s.phone }) : ''}
${s.klein ? `<div class="klein" style="position:absolute;left:72px;right:72px;bottom:56px;color:${s.band ? 'rgba(241,235,224,.85)' : s.empfohlen ? 'rgba(241,235,224,.55)' : 'var(--mut2)'}">${fmt(s.klein)}</div>` : ''}
</div>`;
}

const SYS = { foto: sysFoto, hell: sysHell, bon: sysBon, tabelle: sysTabelle, kalender: sysKalender, paket: sysPaket };

export function seite(s, W = 1080, H = 1350) {
  const f = SYS[s.sys];
  if (!f) throw new Error('Unbekanntes System ' + s.sys);
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${basisCss(W, H)}</style></head><body>${f(s, W, H)}</body></html>`;
}

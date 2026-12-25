// Reel-Renderer: Hintergrund aus echten Clips (ffmpeg), darüber eine transparente Text-/App-Ebene,
// Bild für Bild mit Playwright gerendert (deterministisch), dann Musik (CC0) auf -14 LUFS. Ohne Stimme.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { basisCss, fmt, phone, VORRAT } from './design.mjs';

const REPO = path.resolve(VORRAT, '../../..');
// Footage liegt (noch) nur im lokalen main-Checkout, nicht auf GitHub (Dateien > 100 MB) – darum Rückfall auf den Hauptordner
const FOOT_REL = 'content/tattoofin/spots-2026-11/footage';
const FOOT = [process.env.TL_FOOTAGE, path.join(REPO, FOOT_REL), path.join(process.env.HOME, 'Marketing-Maschine', FOOT_REL)]
  .find((d) => d && fs.existsSync(path.join(d, '01-ruecken-projekt-totale'))) || path.join(REPO, FOOT_REL);
const FPS = 30, W = 1080, H = 1920;

const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status) throw new Error('ffmpeg: ' + r.stderr);
};
const clipDatei = (name) => {
  const d = path.join(FOOT, name);
  return path.join(d, fs.readdirSync(d).find((f) => f.endsWith('.mp4')));
};

// ---------- Bausteine für Szenen (HTML in 1080x1920) ----------
export const T = {
  titel: (txt, { y = 1180, gr = 132, d = 0.1, a = 'rise', farbe = 'var(--bone)', align = 'left', breite = 900 } = {}) =>
    `<div data-a="${a}" data-d="${d}" class="disp t" style="position:absolute;left:80px;width:${breite}px;top:${y}px;font-size:${gr}px;color:${farbe};text-align:${align}">${fmt(txt)}</div>`,
  text: (txt, { y = 1500, gr = 42, d = 0.35, farbe = 'rgba(241,235,224,.92)', breite = 880, gew = 500 } = {}) =>
    `<div data-a="rise" data-d="${d}" style="position:absolute;left:80px;width:${breite}px;top:${y}px;font:${gew} ${gr}px/1.35 Inter;color:${farbe}">${fmt(txt)}</div>`,
  kicker: (txt, { y = 1100, d = 0, farbe = 'var(--rot)' } = {}) =>
    `<div data-a="fade" data-d="${d}" class="kicker" style="position:absolute;left:80px;top:${y}px;color:${farbe};font-size:30px">${fmt(txt)}</div>`,
  verlauf: (oben = 0.35, unten = 0.85) =>
    `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,6,10,${oben}) 0%,rgba(7,6,10,.05) 30%,rgba(7,6,10,.2) 50%,rgba(7,6,10,${unten}) 78%,rgba(7,6,10,.95) 100%)"></div>`,
  badge: () => `<div class="badge" style="top:150px;left:80px"></div>`,
  phone: (o, d = 0.15) => `<div data-a="phone" data-d="${d}" data-du=".7" style="position:absolute;inset:0">${phone({ tagFarbe: 'var(--mut2)', ...o })}</div>`,
  zaehler: (bis, { y = 760, gr = 250, d = 0.1, du = 1.6, suf = '+' } = {}) =>
    `<div data-a="count" data-to="${bis}" data-suf="${suf}" data-d="${d}" data-du="${du}" class="disp" style="position:absolute;left:80px;top:${y}px;font-size:${gr}px;color:var(--bone)">0</div>`,
  blase: (txt, { y = 640, d = 0.2 } = {}) =>
    `<div data-a="pop" data-d="${d}" style="position:absolute;left:80px;top:${y}px;background:#fff;color:#111;border-radius:40px 40px 40px 10px;padding:30px 40px;font:500 46px/1.25 Inter;box-shadow:0 20px 40px rgba(0,0,0,.35)">${fmt(txt)}</div>`,
  schritt: (nr, txt, { y, d }) =>
    `<div data-a="rise" data-d="${d}" style="position:absolute;left:80px;right:100px;top:${y}px;display:flex;gap:34px;align-items:center"><div class="disp" style="font-size:120px;color:var(--rot);width:90px">${nr}</div><div style="font:700 56px/1.2 Inter;color:var(--bone)">${fmt(txt)}</div></div>`,
  chip: (txt, { x, y, d }) =>
    `<div data-a="pop" data-d="${d}" style="position:absolute;left:${x}px;top:${y}px;background:var(--rotbtn);color:#fff;border-radius:999px;padding:16px 30px;font:700 36px/1 Inter">${fmt(txt)}</div>`,
  cta: ({ y = 1330, d = 0.6, dunkel = true } = {}) =>
    `<div data-a="pop" data-d="${d}" style="position:absolute;left:80px;top:${y}px"><div class="cta-pill" style="background:${dunkel ? 'var(--ink)' : 'var(--rotbtn)'};font-size:38px;padding:30px 46px"><span>Kostenloses Beratungsgespräch,<br>15 Minuten: <b>Link im Profil</b></span><span class="pf">→</span></div></div>`,
  klein: (txt, { y = 1530, d = 0.8, farbe = 'rgba(255,255,255,.8)' } = {}) =>
    `<div data-a="fade" data-d="${d}" style="position:absolute;left:80px;right:120px;top:${y}px;font:500 28px/1.4 Inter;color:${farbe}">${fmt(txt)}</div>`,
  kalender: ({ name, start, tage, voll = [], x = 80, y = 820, breite = 920, zelleH = 112, d = 0.5, schritt = 0.08 }) => {
    let z = '';
    for (let i = 0; i < start; i++) z += '<div></div>';
    let k = 0;
    for (let t = 1; t <= tage; t++) {
      const v = voll.includes(t);
      z += `<div style="position:relative;height:${zelleH}px;border-radius:16px;background:rgba(255,255,255,.6);padding:12px 14px;font:700 28px/1 Inter;color:var(--ink)">${t}${v ? `<div data-a="pop" data-d="${(d + k++ * schritt).toFixed(2)}" data-du=".3" style="position:absolute;inset:0;border-radius:16px;background:var(--ink);color:#fff;padding:12px 14px">${t}<div style="position:absolute;left:12px;bottom:12px;width:34px;height:8px;border-radius:4px;background:var(--rot)"></div></div>` : ''}</div>`;
    }
    return `<div style="position:absolute;left:${x}px;top:${y}px;width:${breite}px"><div style="font:800 40px Inter;margin-bottom:18px;color:var(--ink)">${name}</div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:10px;font:600 22px Inter;color:var(--mut2);margin-bottom:10px">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div style="padding-left:14px">${t}</div>`).join('')}</div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:10px">${z}</div></div>`;
  },
};

const FARBEN = { bone: '0xf1ebe0', ink: '0x121016', rot: '0xd70f27' };

export function overlayHtml(reel) {
  const sz = reel.szenen.map((s) => {
    const cls = s.bg.farbe === 'bone' ? ' hell' : s.bg.farbe === 'rot' ? ' rotbg' : '';
    return `<div class="sz${cls}" data-t0="${s.t0}" data-t1="${s.t1}" style="position:absolute;inset:0;display:none">${s.html}</div>`;
  }).join('\n');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${basisCss(W, H)}
.t em{font-style:normal;color:var(--rot)} .hell .t{color:var(--ink)!important} .hell .t em{color:var(--rotbtn)}
.sz.rotbg .t em{color:var(--ink)}
</style></head><body><div class="f">${sz}</div>
<script>
const ease=(p)=>1-Math.pow(1-p,3), back=(p)=>{const c1=1.5,c3=c1+1;return 1+c3*Math.pow(p-1,3)+c1*Math.pow(p-1,2)};
window.setT=(t)=>{document.querySelectorAll('.sz').forEach(sz=>{const a=+sz.dataset.t0,b=+sz.dataset.t1,on=t>=a&&t<b;sz.style.display=on?'block':'none';if(!on)return;const lt=t-a;
sz.querySelectorAll('[data-a]').forEach(el=>{const d=+(el.dataset.d||0),du=+(el.dataset.du||.45),p=Math.min(1,Math.max(0,(lt-d)/du)),e=ease(p),ty=el.dataset.a;
if(ty==='rise'){el.style.opacity=Math.min(1,p*1.6);el.style.transform='translateY('+((1-e)*70)+'px)'}
else if(ty==='fade'){el.style.opacity=e}
else if(ty==='pop'){el.style.opacity=Math.min(1,p*2);el.style.transform='scale('+(0.82+0.18*back(p))+')';el.style.transformOrigin='left center'}
else if(ty==='phone'){el.style.opacity=Math.min(1,p*2.5);el.style.transform='translateY('+((1-back(p))*620)+'px)'}
else if(ty==='count'){el.textContent=Math.round(+el.dataset.to*e).toLocaleString('de-DE')+(p>=1?(el.dataset.suf||''):'')}
})})};
</script></body></html>`;
}

function hintergrund(s, ziel) {
  const dur = (s.t1 - s.t0).toFixed(3);
  const b = s.bg;
  if (b.farbe) {
    ff(['-f', 'lavfi', '-i', `color=c=${FARBEN[b.farbe]}:s=${W}x${H}:r=${FPS}:d=${dur}`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', ziel]);
    return;
  }
  const zoom = b.zoom ?? 0.06;
  const vf = [
    `scale=w='trunc(${W}*(1+${zoom}*t/${dur})/2)*2':h='trunc(${H}*(1+${zoom}*t/${dur})/2)*2':force_original_aspect_ratio=increase:eval=frame`,
    `crop=${W}:${H}:(iw-${W})*${b.x ?? 0.5}:(ih-${H})*${b.y ?? 0.5}`,
    `eq=brightness=${b.hell ?? -0.04}:contrast=1.06:saturation=${b.sat ?? 0.88}`,
    `fps=${FPS}`, 'setsar=1',
  ].join(',');
  ff(['-ss', String(b.ss ?? 0), '-t', dur, '-i', clipDatei(b.clip), '-vf', vf, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-frames:v', String(Math.round((s.t1 - s.t0) * FPS)), ziel]);
}

export async function renderReel(reel, zielVideo, zielCover, arbeit) {
  fs.rmSync(arbeit, { recursive: true, force: true });
  fs.mkdirSync(path.join(arbeit, 'fr'), { recursive: true });
  const dauer = reel.szenen.at(-1).t1;
  // 1) Hintergründe
  const teile = [];
  for (const [i, s] of reel.szenen.entries()) {
    const z = path.join(arbeit, `bg${i}.mp4`);
    hintergrund(s, z);
    teile.push(z);
  }
  fs.writeFileSync(path.join(arbeit, 'liste.txt'), teile.map((t) => `file '${t}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(arbeit, 'liste.txt'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-r', String(FPS), path.join(arbeit, 'bg.mp4')]);
  // 2) Ebene Bild für Bild
  const html = path.join(arbeit, 'ebene.html');
  fs.writeFileSync(html, overlayHtml(reel));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const n = Math.round(dauer * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.setT(t), i / FPS + 0.0001);
    await p.screenshot({ path: path.join(arbeit, 'fr', String(i).padStart(4, '0') + '.png'), omitBackground: true });
  }
  await b.close();
  // 3) Zusammensetzen + Musik
  const musik = path.join(REPO, 'music', reel.musik);
  // Mit Stimme: Musik auf ca. -24 LUFS unter die Stimme (-16 LUFS je Zeile), danach gesamt -14 LUFS
  const stimme = reel.stimme || [];
  const musikKette = `[2:a]atrim=${reel.musikStart ?? 0}:${(reel.musikStart ?? 0) + dauer},asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st=${(dauer - 1.2).toFixed(2)}:d=1.2`;
  const ton = stimme.length
    ? `${musikKette},loudnorm=I=-14:TP=-1.5:LRA=11,volume=0.32,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[m];` +
      stimme.map((z, i) => `[${3 + i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${Math.round(z.t * 1000)}:all=1[s${i}]`).join(';') + ';' +
      `[m]${stimme.map((_, i) => `[s${i}]`).join('')}amix=inputs=${stimme.length + 1}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a]`
    : `${musikKette},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a]`;
  ff(['-i', path.join(arbeit, 'bg.mp4'), '-framerate', String(FPS), '-i', path.join(arbeit, 'fr', '%04d.png'), '-stream_loop', '-1', '-i', musik,
    ...stimme.flatMap((z) => ['-i', z.datei]),
    '-filter_complex', `[0:v][1:v]overlay=0:0:format=auto,noise=alls=5:allf=t,format=yuv420p[v];${ton}`,
    '-map', '[v]', '-map', '[a]', '-t', String(dauer), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '20', '-maxrate', '8M', '-bufsize', '16M', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', zielVideo]);
  ff(['-ss', String(reel.cover ?? 1.5), '-i', zielVideo, '-frames:v', '1', '-q:v', '2', zielCover]);
  return dauer;
}

// 3 Standbilder je Reel für den Kontaktbogen
export function standbilder(video, zielPraefix, zeiten) {
  return zeiten.map((t, i) => {
    const z = `${zielPraefix}-${i + 1}.jpg`;
    ff(['-ss', String(t), '-i', video, '-frames:v', '1', '-q:v', '3', z]);
    return z;
  });
}

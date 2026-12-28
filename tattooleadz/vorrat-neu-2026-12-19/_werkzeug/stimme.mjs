// Stimme (Julian, Freigabe Domenic 19.12. über Ultron) auf die Reels legen:
// je Szene eine Zeile aus sprechtext.json, Szenen werden bei Bedarf verlängert, damit die Zeile ausgesprochen ist.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { VORRAT } from './design.mjs';

const TEXT = JSON.parse(fs.readFileSync(new URL('./sprechtext.json', import.meta.url), 'utf8'));
const DIR = path.join(VORRAT, '_assets/stimme');
const VOR = 0.2, NACH = 0.45; // Einsatz nach Szenenbeginn, Luft nach dem letzten Wort

const dauerVon = (f) => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();

export function zeilen(thema) {
  const z = TEXT[thema];
  if (!z) return null;
  return z.map((t, i) => (t === '@cta'
    ? { text: TEXT.cta, datei: path.join(DIR, 'cta.mp3') }
    : t ? { text: t, datei: path.join(DIR, `${thema}-${i + 1}.mp3`) } : null));
}

export const skript = (thema) => zeilen(thema)?.filter(Boolean).map((z) => z.text).join(' ') ?? '';

// Gibt eine Kopie des Reels mit neuen Szenenzeiten, Stimm-Einsätzen und umgerechneten Standbild-/Cover-Zeiten zurück.
export function mitStimme(reel) {
  const zl = zeilen(reel.thema);
  if (!zl) return reel;
  if (zl.length !== reel.szenen.length) throw new Error(`${reel.thema}: ${zl.length} Zeilen für ${reel.szenen.length} Szenen`);
  let t = 0;
  const alt = [], stimme = [];
  const szenen = reel.szenen.map((s, i) => {
    const d0 = s.t1 - s.t0;
    const vd = zl[i] ? dauerVon(zl[i].datei) : 0;
    const d = Math.max(d0, zl[i] ? VOR + vd + NACH : 0);
    const neu = { ...s, t0: +t.toFixed(3), t1: +(t + d).toFixed(3) };
    alt.push({ a0: s.t0, a1: s.t1, n0: neu.t0, n1: neu.t1 });
    if (zl[i]) stimme.push({ datei: zl[i].datei, t: +(t + VOR).toFixed(3) });
    t += d;
    return neu;
  });
  const umrechnen = (x) => {
    const s = alt.find((a) => x >= a.a0 && x < a.a1) || alt.at(-1);
    return +(s.n0 + (x - s.a0) * (s.n1 - s.n0) / (s.a1 - s.a0)).toFixed(2);
  };
  return { ...reel, szenen, stimme, cover: umrechnen(reel.cover ?? 1.5), stand: reel.stand.map(umrechnen), skript: skript(reel.thema) };
}

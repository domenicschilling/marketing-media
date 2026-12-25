// node render-reels.mjs [thema…]  → rendert die Reels, Cover, 3 Standbilder und schreibt die JSONs.
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { REELS } from './inhalt-reels.mjs';
import { renderReel, standbilder } from './reel.mjs';
import { mitStimme } from './stimme.mjs';
import { schreibeJson, ordner, praefix } from './json.mjs';
import { VORRAT } from './design.mjs';

const nur = process.argv.slice(2);
const ARBEIT = process.env.ARBEIT || '/private/tmp/claude-501/s/326227309523/scratchpad/reels';
const MUSIK_QUELLE = {
  'hiphop-moving-on-paynesbeats.mp3': 'https://freesound.org/s/268766/', 'hiphop-chill-rap-t0xlc.mp3': 'https://freesound.org/s/555688/',
  'hiphop-suspense-paynesbeats.mp3': 'https://freesound.org/s/249730/', 'hiphop-vlog-seth.mp3': 'https://freesound.org/s/720964/',
  'hiphop-tunnel-vision-audioway.mp3': 'https://freesound.org/s/546149/', 'hiphop-shadow-souljaunit.mp3': 'https://freesound.org/s/620197/',
  'lofi-jazz-organ-holizna.mp3': 'https://freesound.org/s/629154/', 'lofi-fat-seth.mp3': 'https://freesound.org/s/680333/',
};
for (const r0 of REELS) {
  if (nur.length && !nur.includes(r0.thema)) continue;
  const r = process.env.OHNE_STIMME ? r0 : mitStimme(r0);
  const o = ordner(r), pre = praefix(r);
  const video = path.join(o, `${pre}reel.mp4`), cover = path.join(o, `${pre}cover.jpg`);
  const t0 = Date.now();
  const dauer = await renderReel(r, video, cover, path.join(ARBEIT, r.thema));
  const stand = path.join(VORRAT, '_standbilder');
  fs.mkdirSync(stand, { recursive: true });
  standbilder(video, path.join(stand, `${r.datum}-${pre || 'post-'}${r.thema}`.replace(/-$/, '')), r.stand);
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=size', '-of', 'csv=p=0', video], { encoding: 'utf8' }).stdout.trim();
  schreibeJson(r, { feed: [`${pre}reel.mp4`], cover: `${pre}cover.jpg` }, {
    video: { dauer: +dauer.toFixed(1), info: `1080×1920, h264 High/aac, yuv420p, 30 fps, ${dauer.toFixed(1)} s, ${(probe / 1e6).toFixed(1)} MB`, lufs: -14, ohneStimme: !r.stimme, ...(r.skript ? { skript: r.skript } : {}) },
    ton: { ...(r.stimme ? { stimme: 'Julian', modell: 'elevenlabs_v4 (Higgsfield, preset 95429266-c0ac-4137-a209-63b8812b0f23)' } : {}), musik: `${r.musik} (CC0, freesound.org, music/${r.musik})`, quelle: MUSIK_QUELLE[r.musik] },
    clips: 'echte Aufnahmen aus content/tattoofin/spots-2026-11/footage (Pexels/Mixkit, Lizenz siehe FOOTAGE.md)',
  });
  console.log('ok', r.datum, r.slot, r.thema, dauer + ' s', Math.round((Date.now() - t0) / 1000) + ' s Renderzeit');
}

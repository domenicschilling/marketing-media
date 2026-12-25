// Schreibt post.json / b2-post.json im Format des Content-Servers, Status immer „entwurf“.
import fs from 'node:fs';
import path from 'node:path';
import { VORRAT } from './design.mjs';

export const HASHTAGS = ['#tattoostudio', '#tattooartist', '#tätowierer', '#studioinhaber', '#tattoobusiness', '#tattooleadz'];

export function ordner(p) {
  const o = path.join(VORRAT, p.datum);
  fs.mkdirSync(o, { recursive: true });
  return o;
}
export const praefix = (p) => (p.slot === 'b2' ? 'b2-' : '');

export function schreibeJson(p, media, extra = {}) {
  const istDatum = /^\d{4}-\d{2}-\d{2}$/.test(p.datum);
  const j = {
    marke: 'tattooleadz',
    datum: istDatum ? p.datum : null,
    ...(p.slot === 'b2' ? { nr: 2 } : {}),
    format: p.format,
    thema: p.thema,
    status: 'entwurf',
    erzeugt: new Date().toISOString(),
    plannedAt: istDatum ? `${p.datum}T${p.slot === 'b2' ? '20:05' : '12:35'}:00+01:00` : null,
    pruefung: [],
    text: { quelle: 'handarbeit', versuche: [{ anbieter: 'claude-entwurf', ok: true }] },
    caption: p.caption,
    hashtags: HASHTAGS,
    ...extra,
    media,
    alt_text: p.alt,
    entwurf: {
      art: p.art,
      ersetzt: p.alt_thema || null,
      quelle: 'Prüfbericht Zentrale/Sicherungen/2026-12-18-tl-content/PRUEFUNG.md',
      preise_geprueft: 'tattooleadz.de/preise am 18.12.2026',
      app: 'TattooLeadz 1.7 (Build 14), Simulator, Demo „Ansehen ohne Konto“, 18.12.2026',
      freigabe: 'offen, wartet auf Domenic',
    },
  };
  const datei = path.join(ordner(p), `${praefix(p)}post.json`);
  fs.writeFileSync(datei, JSON.stringify(j, null, 2) + '\n');
  return datei;
}

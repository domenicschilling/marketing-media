// node render-feed.mjs [thema…]  → rendert Bilder/Slider in die Tagesordner und schreibt die JSONs.
import path from 'node:path';
import { FEED } from './inhalt-feed.mjs';
import { renderSeite, ende } from './bild.mjs';
import { schreibeJson, ordner, praefix } from './json.mjs';

const nur = process.argv.slice(2);
const probleme = [];
for (const p of FEED) {
  if (nur.length && !nur.includes(p.thema)) continue;
  const o = ordner(p);
  const pre = praefix(p);
  const dateien = [];
  for (const [i, s] of p.seiten.entries()) {
    const name = p.format === 'bild' ? `${pre}bild.jpg` : `${pre}folie-${i + 1}.jpg`;
    const ueber = await renderSeite(s, path.join(o, name));
    if (ueber.length) probleme.push(`${p.datum} ${p.thema} ${name}: ${ueber.join(' | ')}`);
    dateien.push(name);
  }
  schreibeJson(p, { feed: dateien });
  console.log('ok', p.datum, p.slot, p.thema, dateien.length);
}
await ende();
if (probleme.length) console.log('ÜBERLAUF:\n' + probleme.join('\n'));

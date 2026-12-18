// Übersicht und Kontaktbogen der Store-Bilder v2 (25.11.2026). Aufruf: node uebersicht-v2.mjs
// → store-v2/uebersicht-6.9.png, uebersicht-6.7.png, uebersicht.png (= 6,9) und kontaktbogen-6.9-6.7.png (beide Größen untereinander).
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const sharp = createRequire("/Users/domi/mm-tk-app/apps/tf-studio/package.json")("sharp");
const st = join(dirname(fileURLToPath(import.meta.url)), "..", "store-v2");
const H = 1000, GAP = 24, BG = "#ffffff";
async function reihe(gr) {
  const dateien = readdirSync(join(st, gr)).filter((f) => /^\d\d-.*\.png$/.test(f)).sort();
  const bilder = await Promise.all(dateien.map((f) => sharp(join(st, gr, f)).resize({ height: H }).png().toBuffer({ resolveWithObject: true })));
  const W = bilder.reduce((s, b) => s + b.info.width, 0) + GAP * (bilder.length - 1);
  let x = 0; const comp = bilder.map((b) => { const c = { input: b.data, left: x, top: 0 }; x += b.info.width + GAP; return c; });
  return { buf: await sharp({ create: { width: W, height: H, channels: 3, background: BG } }).composite(comp).png().toBuffer(), W, n: dateien.length };
}
const a = await reihe("6.9"), b = await reihe("6.7");
await sharp(a.buf).toFile(join(st, "uebersicht-6.9.png"));
await sharp(a.buf).toFile(join(st, "uebersicht.png"));
await sharp(b.buf).toFile(join(st, "uebersicht-6.7.png"));
const W = Math.max(a.W, b.W);
await sharp({ create: { width: W, height: 2 * H + GAP, channels: 3, background: BG } })
  .composite([{ input: a.buf, left: 0, top: 0 }, { input: b.buf, left: 0, top: H + GAP }]).png().toFile(join(st, "kontaktbogen-6.9-6.7.png"));
console.log("ok", a.n, b.n, W);

// Store-Bilder v2 (24.11.2026): 7 Bilder, je ein Nutzen. Überschrift + Unterzeile + Gerät mit echtem App-Bildschirm.
// Aufruf: node render-v2.mjs <6.9|6.7> <ausgabeordner> [dateipräfix]
//   6.9 → 1320 × 2868, 6.7 → 1290 × 2796. Ausgabe PNG ohne Alpha. Rohfotos aus ./roh, Schrift ./archivo.woff2.
import { chromium } from "/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const sharp = createRequire("/Users/domi/mm-tk-app/apps/tf-studio/package.json")("sharp");
const hier = dirname(fileURLToPath(import.meta.url));
const roh = join(hier, "roh");
const GROESSEN = { "6.9": [1320, 2868], "6.7": [1290, 2796] };
const groesse = process.argv[2] ?? "6.9";
if (!GROESSEN[groesse]) throw new Error("Größe 6.9 oder 6.7");
const [W, H] = GROESSEN[groesse];
const aus = process.argv[3] ?? join(hier, "out-" + groesse);
const nur = process.argv[4];
mkdirSync(aus, { recursive: true });
const font = readFileSync(join(hier, "archivo.woff2")).toString("base64");

// z1/z2 = Zeilen der Überschrift (HTML, <g>…</g> = gold hervorgehoben), sub = Unterzeile
const BILDER = [
  { datei: "01-kalender.png", bild: "wue-kalender.png",
    z1: "Der Kalender", z2: "fürs <g>Tattoostudio</g>",
    sub: "Termine, Anzahlung und Einwilligung<br>an einem Ort." },
  // 25.11.2026: ohne KI-Assistent (Entscheidung Domenic: KI bleibt inaktiv, wird nicht beworben). Chat mit Antworten aus dem Team.
  { datei: "02-tattoochat.png", bild: "chat-team-tom.png",
    z1: "Dein Team antwortet", z2: "auf <g>WhatsApp</g>",
    sub: "Alle Anfragen in einem Postfach, mit deiner Nummer.<br>Im Paket <span class=nw>Kalender + Tattoochat</span>." },
  { datei: "03-anzahlung.png", bild: "wue-anzahlung.png",
    z1: "Anzahlung", z2: "<g>per Link</g>",
    sub: "Direkt aus dem Termin,<br>auf dein eigenes Stripe-Konto." },
  { datei: "04-einwilligung.png", bild: "wue-einwilligung.png",
    z1: "Einwilligung", z2: "<g>digital</g> unterschreiben",
    sub: "Am Handy oder Tablet im Studio.<br>Ohne Papierstapel." },
  { datei: "05-heute.png", bild: "heute.png",
    z1: "Sehen, was", z2: "<g>heute</g> fehlt",
    sub: "Fehlende Einwilligungen, offene Anfragen<br>und überfällige Zahlungen." },
  { datei: "06-anfragen.png", bild: "anfragen.png",
    z1: "Jede <g>Anfrage</g>", z2: "an einem Ort",
    sub: "Neue Anfragen mit Motiv<br>auf einen Blick." },
  // 27.11.2026: Apple 2.3.7 (Preis-/Gratis-Hinweise) – Bild 7 „7 Tage gratis testen“ ersetzt durch Kundenkartei, keine €-Beträge in keinem Bild.
  { datei: "07-kunden.png", bild: "kunden.png",
    z1: "Jeder <g>Kunde</g>", z2: "mit Verlauf",
    sub: "Termine, Anfragen und Notizen<br>an einem Ort." },
];

const k = W / 1320; // alle Maße in 6,9-Pixeln entworfen
const px = (v) => Math.round(v * k);
const DEV_TOP = px(730), RAND = px(22), UNTEN = px(80);
const DEV_H = H - DEV_TOP - UNTEN, SCREEN_H = DEV_H - 2 * RAND;
const SCREEN_W = Math.round(SCREEN_H * 1320 / 2868), DEV_W = SCREEN_W + 2 * RAND;

const gold = (s) => s.replace(/<g>(.*?)<\/g>/g, '<span class="gold">$1</span>');

function html(b, png) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:A;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-stretch:62% 125%}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:#f6f3ed;font-family:A,sans-serif;color:#0b0b0b;position:relative}
.verlauf{position:absolute;inset:0;background:linear-gradient(180deg,#fbf9f5 0%,#f6f3ed 38%,#ede4d3 100%)}
.glow{position:absolute;left:50%;top:${DEV_TOP + px(300)}px;width:${px(1600)}px;height:${px(1600)}px;transform:translateX(-50%);
  background:radial-gradient(closest-side,rgba(200,163,90,.32),rgba(200,163,90,.10) 55%,rgba(246,243,237,0) 100%)}
.kopf{position:absolute;left:0;right:0;top:${px(150)}px;text-align:center;padding:0 ${px(70)}px}
.marke{display:inline-flex;align-items:center;gap:${px(22)}px;font-weight:700;font-size:${px(30)}px;letter-spacing:.32em;color:#7d5f22;text-transform:uppercase;margin-bottom:${px(40)}px}
.marke i{display:block;width:${px(56)}px;height:${px(3)}px;background:#c8a35a;border-radius:2px}
h1{font-weight:800;font-stretch:78%;font-size:${px(140)}px;line-height:1.0;letter-spacing:-.008em}
h1 .z{display:block;white-space:nowrap}
.gold{color:#7d5f22;position:relative;white-space:nowrap;isolation:isolate;display:inline-block}
.gold::after{content:"";position:absolute;left:-2%;right:-2%;bottom:-.05em;height:.15em;border-radius:.1em;
  background:linear-gradient(90deg,rgba(200,163,90,0),rgba(200,163,90,.85) 12%,rgba(200,163,90,.85) 88%,rgba(200,163,90,0));z-index:-1}
p.sub{margin-top:${px(40)}px;font-size:${px(44)}px;line-height:1.3;color:#4b453c;font-weight:500}
.nw{white-space:nowrap}
.geraet{position:absolute;left:${Math.round((W - DEV_W) / 2)}px;top:${DEV_TOP}px;width:${DEV_W}px;height:${DEV_H}px;border-radius:${px(132)}px;
  background:#0c0c0d;box-shadow:0 ${px(60)}px ${px(120)}px -${px(30)}px rgba(60,42,10,.45),0 ${px(20)}px ${px(40)}px -${px(10)}px rgba(0,0,0,.25),inset 0 0 0 ${px(3)}px #2a2a2c}
.geraet img{position:absolute;left:${RAND}px;top:${RAND}px;width:${SCREEN_W}px;height:${SCREEN_H}px;border-radius:${px(112)}px;display:block}
</style></head><body>
<div class="verlauf"></div><div class="glow"></div>
<div class="kopf"><div class="marke"><i></i>Tattookalender<i></i></div>
<h1><span class="z">${gold(b.z1)}</span><span class="z">${gold(b.z2)}</span></h1><p class="sub">${b.sub}</p></div>
<div class="geraet"><img src="data:image/png;base64,${png}"></div>
</body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
let fehler = 0;
for (const b of BILDER) {
  if (nur && !b.datei.startsWith(nur)) continue;
  let png;
  try { png = readFileSync(join(roh, b.bild)).toString("base64"); } catch { console.log("FEHLT", b.bild); fehler++; continue; }
  await page.setContent(html(b, png), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Überschrift einpassen: jede Zeile höchstens Breite − 2 × 70 px, gleiche Größe auf allen Bildern so weit möglich
  const fs = await page.evaluate(({ max, start }) => {
    const h = document.querySelector("h1");
    let fs = start;
    const breit = () => Math.max(...[...h.querySelectorAll(".z")].map((z) => z.scrollWidth));
    while (breit() > max && fs > start * 0.6) { fs -= 2; h.style.fontSize = fs + "px"; }
    return fs;
  }, { max: W - 2 * px(70), start: px(140) });
  const unterkante = await page.evaluate(() => document.querySelector(".sub").getBoundingClientRect().bottom);
  const abstand = DEV_TOP - unterkante;
  if (abstand < px(40)) { console.log("WARNUNG Kopf zu nah am Gerät", b.datei, Math.round(abstand)); fehler++; }
  const bild = await page.screenshot({ type: "png" });
  const ziel = join(aus, b.datei);
  await sharp(bild).flatten({ background: "#f6f3ed" }).removeAlpha().png({ compressionLevel: 9 }).toFile(ziel);
  console.log("ok", ziel, `Überschrift ${fs}px, Abstand zum Gerät ${Math.round(abstand)}px`);
}
await browser.close();
process.exit(fehler ? 1 : 0);

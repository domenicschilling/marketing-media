// App-Store-Werbebilder TattooLeadz (24.11.2026): je Bild EIN Nutzen als Überschrift + echtes Bildschirmfoto (Beispieldaten)
// im Gerätrahmen. Stil wie tattooleadz.de (Papier-Creme, Tinte, Rot, Anton). Aufruf: node bilder.mjs
// Liest roh/<name>.png (Simulator iPhone 18 Pro Max, 1320×2868, hell, Beispieldaten) und schreibt render/69/… + render/67/….
import { chromium } from "/Users/domi/Marketing-Maschine/node_modules/playwright/index.mjs";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));
const font = (f) => `data:font/woff2;base64,${readFileSync(join(dir, f)).toString("base64")}`;

// Reihenfolge = Reihenfolge im App Store. Bild 1 und 2 müssen allein verkaufen.
export const BILDER = [
  { name: "heute", kicker: "Heute", h: ["Sieh sofort, wer", "auf <em>Antwort</em> wartet."], sub: "Wartende Anfragen stehen oben, mit der Zeit seit der letzten Nachricht." },
  { name: "chats", kicker: "Postfach", h: ["Dein ganzes Team", "in <em>einem</em>", "WhatsApp-Postfach."], hs: 9.2, sub: "Alle arbeiten in denselben Chats, ohne geteiltes Handy." },
  { name: "chat", kicker: "Chat", h: ["Antworten,", "wo du <em>gerade</em> bist."], sub: "Text, Fotos, Sprachnachrichten und freigegebene Vorlagen." },
  { name: "status", kicker: "Status", h: ["Jede Anfrage bis", "zum <em>Tattoo</em> im Blick."], sub: "Neu, Beratung, gebucht, gestochen: mit einem Tipp gesetzt." },
  { name: "anfragen", kicker: "Übersicht", h: ["Alle Anfragen", "nach <em>Stufe</em> sortiert."], sub: "So siehst du, was als Nächstes zu tun ist." },
  { name: "monat", kicker: "Monat", h: ["Was deine Anfragen", "<em>wirklich</em> bringen."], sub: "Umsatz, Werbekosten und Antwortzeit für jeden Monat." },
  { name: "chatcheck", kicker: "Chatcheck", h: ["Finde Chats, die", "<em>liegen</em> bleiben."], sub: "Der Chatcheck zeigt, wo dein Team nachfassen sollte." },
  { name: "automatik", kicker: "Automatik", h: ["Nachfassen und", "Erinnern ohne", "<em>Zettel</em>."], sub: "Du schaltest ein, was die App automatisch für dich verschickt." },
];

const GROESSEN = [
  { ordner: "69", w: 1320, h: 2868 },
  { ordner: "67", w: 1290, h: 2796 },
];

function html(b, shot, i) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(${font("Anton-latin.woff2")}) format("woff2")}
@font-face{font-family:Inter;src:url(${font("Inter-latin-1.woff2")}) format("woff2");font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100vw;height:100vh;overflow:hidden}
body{background:#f3ede2;color:#15111a;font-family:Inter,sans-serif;position:relative}
/* feines Papierkorn statt Verlauf */
body:before{content:"";position:absolute;inset:0;opacity:.35;mix-blend-mode:multiply;
  background-image:radial-gradient(rgba(21,17,26,.06) 1px,transparent 1.2px);background-size:0.6vw 0.6vw}
.seite{position:relative;height:100%;display:flex;flex-direction:column;padding:7.2vw 7.6vw 0}
.marke{display:flex;align-items:center;gap:1.8vw;font:400 3.2vw/1 Anton,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#b10e25}
.marke b{display:inline-block;width:5.2vw;height:.55vw;background:#b10e25}
.marke i{margin-left:auto;font:600 2.5vw/1 Inter,sans-serif;font-style:normal;letter-spacing:.02em;text-transform:none;color:#8a8079}
h1{margin-top:3.6vw;font:400 10.4vw/1.02 Anton,Impact,sans-serif;text-transform:uppercase;letter-spacing:.005em}
h1 em{font-style:normal;color:#d70f27}
p{margin-top:3vw;font:500 3.8vw/1.32 Inter,sans-serif;color:#5c534c;max-width:82vw}
/* Gerät beginnt unter dem Text und läuft unten aus dem Bild (großer, lesbarer Bildschirm) */
.geraet{position:absolute;left:8vw;top:66vw;width:84vw;aspect-ratio:1320/2868;
  border-radius:12.6vw;background:#15111a;padding:2.2vw;box-shadow:0 4vw 9vw rgba(21,17,26,.28),0 .6vw 1.4vw rgba(21,17,26,.25)}
.geraet:after{content:"";position:absolute;top:3.9vw;left:50%;transform:translateX(-50%);width:25vw;height:7.2vw;border-radius:4.4vw;background:#000}
.geraet img{display:block;width:100%;height:100%;border-radius:10.4vw;object-fit:cover}
</style></head><body>
<div class="seite"><div class="marke"><b></b>${b.kicker}<i>Ansicht mit Beispieldaten</i></div><h1${b.hs ? ` style="font-size:${b.hs}vw"` : ""}>${b.h.join("<br>")}</h1><p>${b.sub}</p>
<div class="geraet"><img src="data:image/png;base64,${shot}"></div></div>
</body></html>`;
}

const browser = await chromium.launch();
for (const g of GROESSEN) {
  mkdirSync(join(dir, "render", g.ordner), { recursive: true });
  const page = await browser.newPage({ viewport: { width: g.w, height: g.h }, deviceScaleFactor: 1 });
  for (const [i, b] of BILDER.entries()) {
    const f = join(dir, "roh", `${b.name}.png`);
    if (!existsSync(f)) { console.log("fehlt:", f); continue; }
    await page.setContent(html(b, readFileSync(f).toString("base64"), i), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const out = join(dir, "render", g.ordner, `${String(i + 1).padStart(2, "0")}-${b.name}.png`);
    await page.screenshot({ path: out, type: "png" });
    console.log(out);
  }
  await page.close();
}
await browser.close();

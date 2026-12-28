// DSX · Küchenstudios (Dez. 2026): 4 Bildmotive mit der Moderatorin aus dem Spot dsx-kuechen1
// Je Motiv feed.jpg (1080×1350) und story.jpg (1080×1920, Schutzzonen oben 250 px, unten 420 px).
// Aufruf: node content/dsx/creatives/kuechenstudios-2026-12/_quelle/motive.mjs
// Moderatorin = KI-generiert (Higgsfield, Spot dsx-kuechen1); Kennzeichnung „KI-generiert“ steht auf jedem Motiv.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const HIER = path.dirname(new URL(import.meta.url).pathname);
const ZIEL = path.resolve(HIER, "..");
const REPO = path.resolve(HIER, "../../../../..");
const FIGUR = process.env.FIGUR || "/Users/domi/Marketing-Maschine/content/dsx/kuechen-spot-2026-12/figur";
const SCHRIFT = path.join(REPO, "landingpages/dsxmediasolutions/fonts/bricolage.woff2");
const LOGO = path.join(REPO, "landingpages/dsxmediasolutions/img/dsx-800.webp");
const url = (p) => "file://" + p;

const MOTIVE = [
  {
    nr: "01", bild: "c-beratung.png", pos: "50% 18%",
    h1: 'Jede Anfrage<br><span class="v">aufs Handy.</span>',
    unter: "Name, Telefon und Küchenwunsch. Für Küchenstudios.",
    extra: `<div class="meldung"><i>KL</i><div><b>Neue Anfrage: L-Küche</b><span>Planung in 3 Monaten · bitte zurückrufen</span></div><em>Beispiel</em></div>`,
    fuss: "ab 399 € netto/Monat · 0 € Einrichtung · monatlich kündbar",
  },
  {
    nr: "02", bild: "d-gang.png", pos: "50% 16%",
    h1: 'Was kostet das?<br><span class="v">Steht hier.</span>',
    unter: "",
    extra: `<div class="preise">
      <div><b>399 €</b><span>Sichtbar<br>für Anlässe</span></div>
      <div><b>799 €</b><span>Anfragen<br>1 Person berät</span></div>
      <div><b>999 €</b><span>Anfragen Plus<br>2–3 Personen</span></div>
      <div><b>1.299 €</b><span>Anfragen Groß<br>ab 4 Personen</span></div>
    </div>`,
    fuss: "Netto im Monat zzgl. USt. · 0 € Einrichtung · monatlich kündbar · Werbebudget zahlen Sie direkt an Meta",
  },
  {
    nr: "03", bild: "a-insel.png", pos: "50% 20%",
    h1: '<span class="zahl v">13.000+</span><br>Anfragen generiert.',
    unter: "Jetzt holen wir Planungsanfragen für Küchenstudios.",
    extra: "",
    fuss: "Für unsere Kunden, Stand November 2026 · ab 399 € netto/Monat",
  },
  {
    nr: "04", bild: "b-front.png", pos: "50% 16%",
    h1: 'Wir arbeiten nur mit<br>wenigen Küchenstudios<br><span class="v">je Region.</span>',
    unter: "Fragen Sie an, wie es in Ihrer Gegend aussieht.",
    extra: "",
    fuss: "0 € Einrichtung · monatlich kündbar · kostenloses Erstgespräch",
  },
];

const css = (story) => `
@font-face { font-family: B; src: url("${url(SCHRIFT)}") format("woff2"); font-weight: 400 800; }
* { box-sizing: border-box; margin: 0; }
body { width: 1080px; height: ${story ? 1920 : 1350}px; overflow: hidden; background: #0a0f20; font-family: B, sans-serif; color: #f1f3fa; }
.foto { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.schleier { position: absolute; inset: 0; background:
  linear-gradient(to top, #0a0f20 0%, rgba(10,15,32,.96) ${story ? 34 : 36}%, rgba(10,15,32,.55) ${story ? 52 : 58}%, rgba(10,15,32,0) ${story ? 66 : 74}%),
  linear-gradient(to bottom, rgba(10,15,32,.55), rgba(10,15,32,0) 16%); }
.logo { position: absolute; left: 64px; top: ${story ? 250 : 56}px; width: 170px; }
.ki { position: absolute; right: 56px; top: ${story ? 262 : 64}px; font-size: 26px; font-weight: 650; background: rgba(10,15,32,.82); border-radius: 99px; padding: 8px 20px; }
.ki::before { content: "• "; color: #7cc4f4; }
.text { position: absolute; left: 64px; right: 64px; bottom: ${story ? 420 : 64}px; }
.pill { display: inline-block; font-size: 28px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #0a0f20; background: linear-gradient(100deg,#7cc4f4,#9aa3f7 50%,#b28cf6); border-radius: 99px; padding: 8px 22px; margin-bottom: 26px; }
h1 { font-size: ${story ? 96 : 88}px; line-height: 1.0; font-weight: 780; letter-spacing: -.025em; }
.v { background: linear-gradient(100deg,#7cc4f4 0%,#9aa3f7 48%,#b28cf6 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.zahl { font-size: ${story ? 200 : 180}px; letter-spacing: -.045em; line-height: .95; }
.unter { margin-top: 24px; font-size: ${story ? 40 : 37}px; line-height: 1.3; color: #d3d8ea; font-weight: 450; }
.fuss { margin-top: 26px; font-size: 27px; line-height: 1.35; color: #b9c1dc; }
.meldung { position: relative; margin-bottom: 34px; background: #fff; color: #172040; border-radius: 34px; padding: 26px 30px; display: grid; grid-template-columns: 78px 1fr auto; gap: 22px; align-items: center; box-shadow: 0 30px 60px -20px rgba(0,0,0,.6); }
.meldung i { width: 78px; height: 78px; border-radius: 20px; background: #c2551d; color: #fff; font-style: normal; font-weight: 800; font-size: 30px; display: grid; place-items: center; }
.meldung b { display: block; font-size: 36px; }
.meldung span { font-size: 28px; color: #4c577a; }
.meldung em { align-self: start; font-style: normal; font-size: 22px; color: #4c577a; }
.preise { margin-top: 30px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.preise div { background: rgba(241,243,250,.97); color: #121a33; border-radius: 24px; padding: 18px 18px; }
.preise b { display: block; font-size: 46px; font-weight: 800; letter-spacing: -.03em; line-height: 1.05; }
.preise span { display: block; font-size: 21px; line-height: 1.25; color: #3a4566; font-weight: 550; }
`;

const html = (m, story) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${css(story)}</style></head><body>
<img class="foto" src="${url(path.join(FIGUR, m.bild))}" style="object-position:${m.pos}">
<div class="schleier"></div>
<img class="logo" src="${url(LOGO)}" alt="DSX">
<span class="ki">KI-generiert</span>
<div class="text">
  ${m.extra.startsWith('<div class="meldung"') ? m.extra : '<span class="pill">Für Küchenstudios</span>'}
  <h1>${m.h1}</h1>
  ${m.unter ? `<p class="unter">${m.unter}</p>` : ""}
  ${m.extra.startsWith('<div class="preise"') ? m.extra : ""}
  <p class="fuss">${m.fuss}</p>
</div></body></html>`;

const b = await chromium.launch();
const p = await b.newPage({ deviceScaleFactor: 1 });
for (const m of MOTIVE) {
  const ordner = path.join(ZIEL, m.nr);
  fs.mkdirSync(ordner, { recursive: true });
  for (const [name, story] of [["feed", false], ["story", true]]) {
    await p.setViewportSize({ width: 1080, height: story ? 1920 : 1350 });
    const tmp = path.join(ordner, `_${name}.html`);
    fs.writeFileSync(tmp, html(m, story));
    await p.goto(url(tmp), { waitUntil: "load" });
    fs.rmSync(tmp);
    await p.evaluate(() => document.fonts.ready);
    const png = path.join(ordner, name + ".png");
    await p.screenshot({ path: png });
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", png, "-q:v", "2", path.join(ordner, name + ".jpg")]);
    fs.rmSync(png);
  }
  console.log("✓", m.nr);
}
await b.close();

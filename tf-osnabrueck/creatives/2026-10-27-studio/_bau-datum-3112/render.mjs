// Endbild des Studio-Reels exakt wie spots/tf-osnabrueck-studio/build.py (ENDE), nur Datum variabel
import fs from "fs"; import { createRequire } from "module";
const repo = "/Users/domi/mm-aktion-3112", OUT = process.argv[2];
const { chromium } = createRequire(repo + "/package.json")("playwright");
const FONT = repo + "/spots/tf-gutschein-shop-landshut/assets/oswald-var.woff2";
const LOGO = repo + "/landingpages/tf-osnabrueck-gluecksrad/img/logo.png";
const CSS = `@font-face{font-family:Oswald;src:url(file://${FONT});font-weight:200 700}
*{margin:0;padding:0;box-sizing:border-box} html,body{width:1080px;height:1920px;background:transparent;overflow:hidden}
:root{--gold:#C8A35A;--gold2:#E8CD92;--txt:#F4EFE6}`;
const ende = (datum, nurZeile) => `<style>${CSS}
.w{position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,11,11,.62),rgba(11,11,11,.78) 45%,rgba(11,11,11,.9));
display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:var(--txt);padding:0 90px 120px}
img{width:430px;margin-bottom:64px}
h1{font:700 132px/1.02 Oswald;text-transform:uppercase;letter-spacing:.01em}
h1 b{display:block;background:linear-gradient(180deg,#F6E7C3 0%,#E8CD92 40%,#C8A35A 75%,#A9843F 100%);-webkit-background-clip:text;color:transparent}
.cta{margin-top:70px;font:700 54px/1 Oswald;letter-spacing:.06em;text-transform:uppercase;color:#0B0B0B;
background:linear-gradient(180deg,var(--gold2),var(--gold));border-radius:999px;padding:34px 66px;box-shadow:0 20px 60px rgba(200,163,90,.35)}
.klein{margin-top:54px;font:500 30px/1.5 Oswald;letter-spacing:.03em;color:#D9D1C2}
${nurZeile ? ".w{background:none} .w *{visibility:hidden} .w .z1{visibility:visible}" : ""}</style>
<div class="w"><img src="file://${LOGO}"><h1>Dreh am Glücksrad.<b>Bis zu 20 %.</b></h1><div class="cta">Jetzt drehen</div>
<div class="klein"><span class="z1">Gutschein gültig bis ${datum}</span><br><span>nicht mit anderen Aktionen kombinierbar</span><br><span>Tattoo Fashion Osnabrück · Natruper Str. 118</span></div></div>`;
const br = await chromium.launch();
for (const [name, d, z] of [["ende-alt", "30.11.2026", false], ["zeile-alt", "30.11.2026", true], ["zeile-neu", "31.12.2026", true], ["ende-neu", "31.12.2026", false]]) {
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  const f = `${OUT}/${name}.html`; fs.writeFileSync(f, `<!doctype html><meta charset=utf-8>${ende(d, z)}`);
  await pg.goto("file://" + f); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(500);
  if (!z) console.log(name, await pg.evaluate(() => { const r = document.querySelector(".z1").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); }));
  else console.log(name, await pg.evaluate(() => { const r = document.querySelector(".z1").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); }));
  await pg.screenshot({ path: `${OUT}/${name}.png`, omitBackground: true }); await pg.close();
}
await br.close();

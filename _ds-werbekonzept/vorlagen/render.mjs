// DS Werbekonzept Version 2 – rendert DS2-Vorlagen (HTML) zu PNG und erzeugt die Prüfbilder.
// Aufruf (aus dem Repo-Hauptordner):
//   node content/_ds-werbekonzept/vorlagen/render.mjs <datei.html> [weitere.html …] [--pruefung] [--bogen <ziel.jpg>]
// Ergebnis je Datei neben der HTML-Datei:
//   <name>.png                  Export in Originalgröße (data-w × data-h am .ds-Element), deviceScaleFactor 1
//   mit --pruefung zusätzlich:
//   <name>.pruef-daumen.png     auf 270 px Breite verkleinert (Stopp-Test: 1 Sekunde ansehen – für wen ist es, was ist los?)
//   <name>.pruef-zone.png       9:16 mit Meta-Safe-Zone, 4:5 mit quadratischem Ausschnitt (rot = abgeschnitten/verdeckt)
//   --bogen <ziel.jpg>          alle gerenderten PNGs nebeneinander in einem Bild (z. B. Vergleich mehrerer Varianten
//                               oder Karussell-Folien), Höhe je Bild 675 px
// Prüfbilder (*.pruef-*.png) sind nur zum Ansehen, nie hochladen.
import path from "path";
import fs from "fs";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const pruefung = args.includes("--pruefung");
const bi = args.indexOf("--bogen");
const bogen = bi >= 0 ? path.resolve(args[bi + 1]) : null;
const dateien = args.filter((a, i) => !a.startsWith("--") && !(bi >= 0 && i === bi + 1)).map((d) => path.resolve(d));
if (!dateien.length) { console.error("Aufruf: node content/_ds-werbekonzept/vorlagen/render.mjs <datei.html> … [--pruefung] [--bogen ziel.jpg]"); process.exit(1); }

const browser = await chromium.launch();
const fertig = [];
for (const datei of dateien) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto("file://" + datei);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const box = await page.evaluate(() => { const d = document.querySelector(".ds"); return { w: +d.dataset.w, h: +d.dataset.h }; });
  await page.setViewportSize({ width: box.w, height: box.h });
  const basis = datei.replace(/\.html$/, "");
  const clip = { x: 0, y: 0, width: box.w, height: box.h };
  await page.screenshot({ path: basis + ".png", clip });
  fertig.push(basis + ".png");
  // Hinweise: was einer Verkaufsanzeige fehlt oder sie schwächt (referenzen/05-bild-formate.md §2, §5)
  const warn = await page.evaluate(() => {
    const w = [];
    const ds = document.querySelector(".ds"), H = +ds.dataset.h, top0 = ds.getBoundingClientRect().top;
    if (!ds.querySelector(".angebot, .cta")) w.push("kein Angebot/Knopf (.angebot oder .cta) – wo ist der Klickgrund?");
    for (const e of ds.querySelectorAll("*")) {
      const s = getComputedStyle(e);
      if (s.visibility === "hidden" || s.display === "none") continue;
      const eigenText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!eigenText) continue;
      const fs = parseFloat(s.fontSize), r = e.getBoundingClientRect(), pflicht = !!e.closest(".pflicht");
      if (!pflicht && fs < 26) w.push(`Text ${Math.round(fs)} px zu klein (unter 26 px): „${e.textContent.trim().slice(0, 30)}“`);
      if (pflicht && fs < 22) w.push(`Pflichtsatz ${Math.round(fs)} px (unter 22 px)`);
      if (H === 1920 && !pflicht && (r.bottom - top0 > 1248 || r.top - top0 < 269) && !e.closest(".pfeil-gross")) w.push(`Text außerhalb der Reels-Safe-Zone (y 269–1248): „${e.textContent.trim().slice(0, 30)}“`);
    }
    const h1 = ds.querySelector(".zeile, .zahl, .zettel, .etikett");
    if (!h1) w.push("keine Hauptzeile (.zeile, .zahl, .zettel oder .etikett)");
    else if (parseFloat(getComputedStyle(h1).fontSize) < (h1.matches(".zettel, .etikett") ? 56 : 90)) w.push("Hauptzeile zu klein – im Feed zu leise (Ziel ab 90 px, Zettel/Etikett ab 56 px)");
    return [...new Set(w)];
  });
  if (pruefung) {
    await page.evaluate(() => document.body.classList.add(document.querySelector(".ds").dataset.h === "1920" ? "safe" : "quadrat"));
    await page.screenshot({ path: basis + ".pruef-zone.png", clip });
    const klein = await browser.newPage({ viewport: { width: 270, height: Math.round((270 * box.h) / box.w) } });
    await klein.setContent(`<body style="margin:0"><img src="data:image/png;base64,${fs.readFileSync(basis + ".png").toString("base64")}" style="width:270px;display:block"></body>`);
    await klein.screenshot({ path: basis + ".pruef-daumen.png" });
    await klein.close();
  }
  console.log("ok:", path.relative(process.cwd(), basis + ".png"), warn.length ? "\n  Hinweis: " + warn.join("; ") : "");
  await page.close();
}
if (bogen) {
  const h = 675, bilder = fertig.map((f) => `<img src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}" style="height:${h}px;display:block">`).join("");
  const page = await browser.newPage({ viewport: { width: 400, height: h + 40 } });
  await page.setContent(`<body style="margin:0;background:#5a5a5a"><div id="b" style="display:inline-flex;gap:20px;padding:20px">${bilder}</div></body>`);
  const b = await page.$("#b");
  await b.screenshot({ path: bogen, type: "jpeg", quality: 88 });
  console.log("Bogen:", path.relative(process.cwd(), bogen));
}
await browser.close();

// Rendert die 4 Anzeigenbilder in 4:5 (feed) und 9:16 (story), prüft Ränder, Mindestschrift und Fußnote,
// baut die 270-px-Daumenfassungen (daumen/) und die Übersicht (uebersicht.jpg).
// Aufruf: node content/tattoofin/kampagne-2026-12-10/bilder/render.mjs [nur z. B. 2]
import path from "path";
import fs from "fs";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";
const { chromium } = createRequire("/Users/domi/Marketing-Maschine/x.js")("playwright");
const dir = path.dirname(fileURLToPath(import.meta.url));
const NAMEN = { 1: "1-frage", 2: "2-ping", 3: "3-echt-passiert", 4: "4-so-einfach" };
const nur = process.argv[2] ? [+process.argv[2]] : [1, 2, 3, 4];
const FUSSNOTE = "*Raten über Klarna, nach deren Bonitätsprüfung. Vertragspartner der Raten ist Klarna, nicht Tattoofin. Achtung! Kreditaufnahme kostet Geld.";
fs.mkdirSync(path.join(dir, "daumen"), { recursive: true });
const browser = await chromium.launch();
let fehler = 0;
const dateien = [];
for (const f of ["feed", "story"]) {
  const H = f === "feed" ? 1350 : 1920;
  const page = await browser.newPage({ viewport: { width: 1080, height: H } });
  for (const c of nur) {
    await page.goto(pathToFileURL(path.join(dir, "creative.html")).href + `?c=${c}&f=${f}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    const bericht = await page.evaluate(({ H, FUSSNOTE }) => {
      const out = [];
      const oben = H === 1920 ? 250 : 0, unten = H === 1920 ? 1570 : H;
      const w = document.createTreeWalker(document.getElementById("b"), NodeFilter.SHOW_TEXT);
      let klein = 999, kleinText = "";
      while (w.nextNode()) {
        const n = w.currentNode; if (!n.textContent.trim() || n.parentElement.closest(".frei")) continue;
        const fs = parseFloat(getComputedStyle(n.parentElement).fontSize);
        if (fs < klein) { klein = fs; kleinText = n.textContent.trim().slice(0, 30); }
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const r of rg.getClientRects())
          if (r.left < 30 || r.right > 1050 || r.top < oben || r.bottom > unten)
            out.push(`RAND „${n.textContent.trim().slice(0, 24)}“ ${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)}`);
      }
      if (klein < 20) out.push(`SCHRIFT ${klein}px „${kleinText}“ (unter 20 px)`);
      const fn = document.querySelector(".fn");
      const ohneRaten = !/raten\*/i.test(document.getElementById("b").textContent);
      if (ohneRaten) { if (fn) out.push("FUSSNOTE obwohl keine Raten* im Bild"); }
      else if (!fn || fn.textContent.trim() !== FUSSNOTE) out.push("FUSSNOTE fehlt oder weicht ab");
      else if (parseFloat(getComputedStyle(fn).fontSize) < 20) out.push("FUSSNOTE unter 20 px");
      for (const img of document.images) if (!img.naturalWidth) out.push("BILD lädt nicht: " + img.src.split("/").pop());
      const t = document.getElementById("b").innerText;
      if (!/7 Tage\s+kostenlos\s+testen/i.test(t)) out.push("Testformel fehlt");
      if (!t.includes("tattoofin.de")) out.push("Adresse fehlt");
      return { out, klein };
    }, { H, FUSSNOTE });
    if (bericht.out.length) { fehler++; console.log(`FEHLER ${f} ${c}:`, bericht.out.slice(0, 8).join(" | ")); }
    const name = `${NAMEN[c]}-${f === "feed" ? "4x5" : "9x16"}.png`;
    await page.locator("#b").screenshot({ path: path.join(dir, name) });
    dateien.push(name);
    console.log("ok", name, `kleinste Schrift ${bericht.klein}px`);
  }
  await page.close();
}
// Daumenfassungen (270 px breit) und Übersicht
const alle = [1, 2, 3, 4].flatMap((c) => [`${NAMEN[c]}-4x5.png`, `${NAMEN[c]}-9x16.png`]).filter((n) => fs.existsSync(path.join(dir, n)));
const tmp = path.join(dir, "_tmp.html");
const zeig = async (pg, html) => { fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8">${html}`); await pg.goto(pathToFileURL(tmp).href); await pg.waitForLoadState("networkidle"); };
const klein = await browser.newPage({ viewport: { width: 270, height: 480 } });
for (const n of alle) {
  await zeig(klein, `<body style="margin:0;background:#000"><img id="i" src="${n}" style="width:270px;display:block"></body>`);
  await klein.locator("#i").screenshot({ path: path.join(dir, "daumen", n.replace(".png", "-270.jpg")), type: "jpeg", quality: 88 });
}
await klein.close();
const ueb = await browser.newPage({ viewport: { width: 2400, height: 900 } });
const zeile = (suffix, h) => `<div style="display:flex;gap:24px;margin-bottom:24px">${[1, 2, 3, 4].map((c) => `<img src="${NAMEN[c]}-${suffix}.png" style="height:${h}px">`).join("")}</div>`;
await zeig(ueb, `<body style="margin:0;background:#0b1422"><div id="u" style="display:inline-block;padding:28px 28px 4px">${zeile("4x5", 700)}${zeile("9x16", 996)}</div></body>`);
await ueb.locator("#u").screenshot({ path: path.join(dir, "uebersicht.jpg"), type: "jpeg", quality: 86 });
fs.unlinkSync(tmp);
await browser.close();
console.log(fehler ? `${fehler} Bilder mit Fehlern` : "Prüfung BESTANDEN (Rand, Mindestschrift 20 px, Fußnote, Testformel, Adresse)");
process.exit(fehler ? 1 : 0);

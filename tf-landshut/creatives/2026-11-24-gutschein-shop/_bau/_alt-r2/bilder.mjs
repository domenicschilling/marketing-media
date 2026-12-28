// Baut die Bildmotive (Feed 1080x1350, Story 1080x1920) als HTML und rendert sie mit Playwright.
// Aufruf (Repo-Hauptordner): node content/tf-landshut/creatives/2026-11-24-gutschein-shop/_bau/bilder.mjs [01 02 …]
// Ergebnis: <motiv>/feed.jpg, <motiv>/story.jpg (04 zusätzlich *-ohne-foto.jpg); HTML in _bau/html/, Zonen-Prüfbilder in _bau/pruef/
// Runde 1 (Korrektur 23.11.2026): Lichterkette sichtbar, Frist groß oben rechts, Tannenzweig statt Glitzersterne,
// Bildfläche wird automatisch eingepasst (Raster: 56 px Rand, 40 px Abstand zum Knopf, 30 px zur Unterzeile) und geprüft.
import fs from "fs";
import path from "path";
import { chromium } from "playwright";
import { HIER, u, STUFEN, STUDIO, FUSSNOTE, seite, karte, siegel, stern, pfeil, mail, schleife, lockup, girlande, tannenzweig, frist } from "./bauteile.mjs";

const ZIEL = path.resolve(HIER, "..");
const RAND = 56, ABST_KNOPF = 40, ABST_SUB = 30;
// Story: oben 270 px und unten 384 px (20 %) frei von Text/Logo/Knopf (Meta-Bedienleisten), dort nur Hintergrund
const FMT = {
  feed: { w: 1080, h: 1350, oben: 92, unten: 1314, kette: { y: 6, durchhang: 64 }, zone: [0, 1350], smax: 1.08 },
  story: { w: 1080, h: 1920, oben: 354, unten: 1524, kette: { y: 280, durchhang: 54 }, zone: [270, 1536], smax: 1.2, story: true },
};

// ---- gemeinsame Teile --------------------------------------------------------
function hintergrund(f, glowY = 0.58) {
  const { h } = f;
  const weich = (list) => list.map(([x, y, d, o]) => `<div class="bokeh" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;opacity:${o};filter:blur(10px)"></div>`).join("");
  return `<div class="hg" style="background:
      radial-gradient(ellipse 75% 34% at 50% ${glowY * 100}%,rgba(200,163,90,.20),rgba(200,163,90,0) 70%),
      radial-gradient(ellipse 120% 55% at 50% -12%,rgba(64,50,30,.6),rgba(11,11,11,0) 62%),
      radial-gradient(ellipse 120% 45% at 50% 112%,rgba(74,40,18,.4),rgba(11,11,11,0) 60%),#0B0B0B"></div>
    ${girlande({ y: f.kette.y, durchhang: f.kette.durchhang, n: 15, seed: 11 })}
    ${f.story ? tannenzweig({ x: 1130, y: 1760, laenge: 420, rot: 200, seed: 61, o: 0.55, breite: 2 }) + tannenzweig({ x: -50, y: 1840, laenge: 400, rot: -18, seed: 62, o: 0.5, breite: 2, spiegel: true }) : ""}
    ${f.story ? weich([[120, 120, 90, 0.22], [420, 70, 60, 0.18], [760, 140, 110, 0.2], [980, 60, 70, 0.16], [90, 1700, 120, 0.2], [380, 1800, 70, 0.16], [700, 1690, 90, 0.18], [990, 1820, 120, 0.2]]) : ""}`;
}

const NUR = (n) => `Nur ${n}&nbsp;Stück`;
// Runde 2: Stückzahl groß als goldene Pille in der Unterzeile (vorher nur winzig im Siegel, am Handy nicht lesbar)
const STK = (n) => `<span class="hf" style="flex:0 0 auto;display:inline-flex;align-items:center;font:600 36px/1 Oswald,sans-serif;letter-spacing:.12em;padding:13px 24px 13px 26px;color:var(--gold2);border:2px solid rgba(232,205,146,.85);border-radius:999px;background:#0B0B0B;white-space:nowrap;box-shadow:0 0 0 5px rgba(200,163,90,.12)">${NUR(n)}</span>`;
const SUBSTK = (n, text) => `<span style="display:flex;align-items:center;gap:20px">${STK(n)}<span>${text}</span></span>`;
const FRIST_AKTION = () => frist("Weihnachtsaktion", "Nur bis 24.12., 16&nbsp;Uhr");

function stapel(f, m) {
  return hintergrund(f, m.glowY ?? 0.6) + `
  <div class="spalte" style="position:absolute;left:${RAND}px;right:${RAND}px;top:${f.oben}px;height:${f.unten - f.oben}px;display:flex;flex-direction:column;z-index:20">
    <div class="kopf" style="display:flex;justify-content:space-between;align-items:center">${lockup(210)}${m.frist || FRIST_AKTION()}</div>
    <div class="h1" style="margin-top:${m.hAbstand ?? 30}px;font-size:${m.hs}px">${m.h1}</div>
    ${m.preiszeile ? `<div class="preiszeile h1" style="margin-top:14px;font-size:${m.preiszeile[1]}px;line-height:1.05">${m.preiszeile[0]}</div>` : ""}
    ${m.sub ? `<div class="sub" style="margin-top:16px;font-size:31px">${m.sub}</div>` : ""}
    <div class="vis" style="flex:1;position:relative;margin:0 -${RAND}px">
      <div class="visin" style="position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0">${m.vis(f)}</div>
    </div>
    <div class="btn" style="height:110px;font-size:41px;flex:0 0 auto">${m.knopf || "Gutschein online kaufen"}${pfeil(40)}</div>
    <div class="info" style="margin-top:20px;font-size:26.5px">${stern(28)}<span><b>${STUDIO.google}</b> bei Google · ${STUDIO.bewertungen}&nbsp;Bewertungen</span></div>
    <div class="fuss" style="margin-top:12px;font-size:19.5px">${m.fuss ?? "* " + FUSSNOTE}</div>
  </div>`;
}

// Kalenderblatt „24. Dezember“ (wie im Video)
function kalender(x, y, w, rot = -6, z = 4) {
  const h = Math.round(w * 1.16), kh = Math.round(w * 0.24);
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${rot}deg);z-index:${z}">
    <div style="position:absolute;inset:0;border-radius:${w * 0.07}px;overflow:hidden;background:linear-gradient(180deg,#1E1A14,#0F0E0C);border:2px solid rgba(200,163,90,.6);box-shadow:0 ${w * 0.1}px ${w * 0.2}px rgba(0,0,0,.7)">
      <div style="height:${kh}px;background:linear-gradient(180deg,#B3202B,#7E1119);border-bottom:3px solid #C8A35A;display:flex;align-items:center;justify-content:center;font:600 ${w * 0.1}px/1 Oswald,sans-serif;letter-spacing:.28em;padding-left:.28em;color:#F6E7C3;text-transform:uppercase">Dezember</div>
      <div class="g" style="position:absolute;left:0;right:0;top:${kh}px;bottom:0;display:flex;align-items:center;justify-content:center;font:700 ${w * 0.62}px/1 Oswald,sans-serif">24</div>
    </div>
    <div style="position:absolute;left:${w * 0.22}px;top:${-w * 0.05}px;width:${w * 0.06}px;height:${w * 0.14}px;border-radius:${w * 0.03}px;background:linear-gradient(180deg,#F6E7C3,#A9843F)"></div>
    <div style="position:absolute;right:${w * 0.22}px;top:${-w * 0.05}px;width:${w * 0.06}px;height:${w * 0.14}px;border-radius:${w * 0.03}px;background:linear-gradient(180deg,#F6E7C3,#A9843F)"></div>
  </div>`;
}

// Gutschein-Karte ohne Nummer und ohne Betrag (Wertgutschein, bleibt immer wahr)
const NEUTRAL = { nr: 0, wertHtml: `<div class="kwert g" style="font-size:calc(var(--kw)*.15);top:calc(var(--kw)*.335);text-transform:uppercase">Gutschein</div>`, gs: "Weihnachten 2026" };

// ---- Motive --------------------------------------------------------------------
const MOTIVE = {
  // 01 – Übersicht: alle fünf Aktions-Gutscheine als Preisliste, als Geschenk verpackt (Band quer + Schleife)
  "01-uebersicht": {
    hs: 108,
    h1: `<span class="w">Tattoo-Gutscheine</span><br><span class="g">unter Wert*</span>`,
    sub: `Du zahlst weniger, als draufsteht. <b>Online kaufen, sofort als PDF.</b>`,
    vis: () => {
      const W = 1080 - 2 * RAND, rh = 74, gap = 8, pad = 16, HH = 74;
      const H = HH + 5 * rh + 4 * gap + pad;
      const reihen = [1, 2, 3, 4, 5].map((nr, i) => {
        const st = STUFEN[nr];
        return `<div style="position:absolute;left:${pad}px;right:${pad}px;top:${HH + i * (rh + gap)}px;height:${rh}px;border-radius:16px;background:linear-gradient(90deg,rgba(48,41,30,.95),rgba(24,22,19,.95));border:1.5px solid rgba(200,163,90,${nr === 1 ? 0.8 : 0.3});display:flex;align-items:center;padding:0 20px 0 24px">
          <div class="hf" style="font:600 20px/1 Oswald;letter-spacing:.16em;color:var(--mute);width:74px">Nr.&nbsp;${nr}</div>
          <div class="hf g" style="font:700 52px/1 Oswald;width:214px;white-space:nowrap">${st.wert}</div>
          <div style="font:500 23px/1 Inter;color:var(--mute);width:116px">du zahlst</div>
          <div class="hf" style="font:700 44px/1 Oswald;color:#fff;flex:1;white-space:nowrap">${st.preis}</div>
          <div class="hf" style="font:600 19px/1 Oswald;letter-spacing:.1em;color:#0B0B0B;background:linear-gradient(180deg,var(--gold2),var(--gold));border-radius:999px;padding:9px 13px 9px 15px;white-space:nowrap">${NUR(st.stueck)}</div>
        </div>`;
      }).join("");
      // Band quer über den Kopf der Karte, Schleife darauf (dort, wo in Zeile 1 nichts steht)
      const band = `<div style="position:absolute;left:0;right:0;top:20px;height:32px;background:linear-gradient(180deg,#5C0A12 0%,#A51C27 22%,#D9414B 48%,#C22A35 56%,#8E1520 80%,#4A070D 100%);box-shadow:0 6px 14px rgba(0,0,0,.45)">
          <div style="position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,#8a6a2c,var(--gold3),var(--gold) 60%,#8a6a2c)"></div>
          <div style="position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#8a6a2c,var(--gold3),var(--gold) 60%,#8a6a2c)"></div></div>`;
      return `<div style="position:absolute;left:${-W / 2}px;top:${-H / 2}px;width:${W}px;height:${H}px">
        <div style="position:absolute;inset:0;border-radius:26px;overflow:hidden;background:rgba(14,13,11,.92);border:1.5px solid rgba(200,163,90,.45);box-shadow:0 40px 90px rgba(0,0,0,.6),0 0 100px rgba(200,163,90,.12)">${band}</div>
        ${reihen}
        ${schleife(700, 36, 150, -5)}
      </div>`;
    },
  },

  // 02 – Nr. 5: 300 € Tattoo für 200 €
  "02-nr5": {
    hs: 134,
    h1: `<span class="w">300&nbsp;€ Tattoo*</span><br><span class="g">für 200&nbsp;€</span>`,
    sub: SUBSTK(10, `Weihnachtsgutschein,<br>sofort als PDF per E-Mail`),
    vis: () => {
      const w = 560, h = w / 1.62;
      return tannenzweig({ x: -200, y: 70, laenge: 400, rot: 165, seed: 4, breite: 2 }) + tannenzweig({ x: -200, y: -40, laenge: 340, rot: 202, seed: 9, spiegel: true, breite: 2 }) +
        karte({ nr: 5, x: -w / 2 - 80, y: -h / 2, w, rot: -7 }) +
        siegel({ x: 150, y: -10, d: 240, rot: 9, preis: "200 €" });
    },
  },

  // 03 – Nr. 4: Einwand „Keine Ahnung, welches Tattoo?“ – reine Typografie mit Preis im Tannenkranz (sichtbar anderes Motiv)
  "03-nr4": {
    hs: 118,
    h1: `<span class="w">Keine Ahnung,</span><br><span class="g">welches Tattoo?</span>`,
    sub: `Das Motiv sucht sich der Beschenkte <b>selbst aus.</b>`,
    vis: () => {
      return tannenzweig({ x: -195, y: 215, laenge: 340, rot: 192, seed: 21, z: 1 }) + tannenzweig({ x: 195, y: 215, laenge: 340, rot: -12, seed: 22, spiegel: true, z: 1 }) +
        `<div style="position:absolute;left:-400px;width:800px;top:-205px;text-align:center;z-index:5">
          <div class="hf" style="font:600 28px/1 Oswald;letter-spacing:.32em;padding-left:.32em;color:var(--gold2)">Weihnachtsgutschein*</div>
          <div class="hf g" style="font:700 250px/1 Oswald;margin-top:6px;letter-spacing:-.01em;white-space:nowrap">500<span style="font-size:.6em;vertical-align:.55em;margin-left:.05em">€</span></div>
          <div style="display:inline-flex;align-items:center;gap:18px;margin-top:2px">
            <span class="hf" style="font:700 52px/1 Oswald;color:#0B0B0B;background:linear-gradient(180deg,var(--gold2),var(--gold));border-radius:999px;padding:14px 30px 15px;box-shadow:0 14px 40px rgba(200,163,90,.3)">Du zahlst 375&nbsp;€</span>
            <span class="hf" style="font:600 30px/1 Oswald;letter-spacing:.12em;color:var(--gold2);border:1.5px solid rgba(200,163,90,.65);border-radius:999px;padding:16px 22px;background:#0B0B0B">${NUR(6)}</span>
          </div>
        </div>`;
    },
  },

  // 04 – Nr. 1: 2.000 € für 1.500 €, nur 1 Stück, echtes Studio-Foto (Fassung ohne Foto: 04-ohne)
  "04-nr1": {
    hs: 134,
    h1: `<span class="w">2.000&nbsp;€ Tattoo*</span><br><span class="g">für 1.500&nbsp;€</span>`,
    sub: SUBSTK(1, `für ein großes Motiv<br>oder mehrere Sitzungen.`),
    vis: () => {
      const fw = 330, fh = 420, w = 480, h = w / 1.62;
      const foto = `<div class="foto" style="left:-450px;top:${-fh / 2}px;width:${fw}px;height:${fh}px;border-radius:24px;transform:rotate(-4deg);border:2px solid rgba(232,205,146,.55);box-shadow:0 40px 80px rgba(0,0,0,.7);z-index:5">
          <img src="${u("img/ig-18124643785604065-1.jpg")}" style="object-position:58% 46%;transform:scale(1.32);transform-origin:58% 44%;filter:contrast(1.04) saturate(.94)">
          <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(11,11,11,0) 72%,rgba(11,11,11,.78))"></div>
          <div style="position:absolute;left:18px;top:18px;font:600 18px/1 Oswald;letter-spacing:.18em;color:var(--gold2);text-transform:uppercase">Aus unserem Studio</div>
        </div>`;
      return foto + karte({ nr: 1, x: -190, y: -h / 2 + 10, w, rot: 4, z: 10 }) +
        siegel({ x: 200, y: 40, d: 220, rot: 10, preis: "1.500 €", z: 30 });
    },
  },
  "04-ohne": {
    ordner: "04-nr1", suffix: "-ohne-foto",
    hs: 134,
    h1: `<span class="w">2.000&nbsp;€ Tattoo*</span><br><span class="g">für 1.500&nbsp;€</span>`,
    sub: SUBSTK(1, `für ein großes Motiv<br>oder mehrere Sitzungen.`),
    vis: () => {
      const w = 580, h = w / 1.62;
      return tannenzweig({ x: -200, y: 70, laenge: 400, rot: 165, seed: 5, breite: 2 }) + tannenzweig({ x: -200, y: -40, laenge: 340, rot: 202, seed: 8, spiegel: true, breite: 2 }) +
        karte({ nr: 1, x: -w / 2 - 80, y: -h / 2, w, rot: -6 }) +
        siegel({ x: 160, y: -10, d: 250, rot: 9, preis: "1.500 €" });
    },
  },

  // 05 – Letzte Chance: Wertgutschein mit Wunschbetrag (ohne Aktions-Bezug → bleibt bis zum Schluss wahr)
  "05-letzte-chance": {
    frist: frist("Sofort per E-Mail", "Auch an Heiligabend", "mail"),
    hs: 120,
    h1: `<span class="w">Noch kein</span><br><span class="g">Geschenk?</span>`,
    preiszeile: [`<span class="w">Tattoo-Gutschein</span> <span class="g">ab 50&nbsp;€</span>`, 68],
    sub: `Online kaufen, <b>sofort als PDF per E-Mail.</b> Betrag frei wählbar.`,
    fuss: `Wertgutschein mit Wunschbetrag von 50 bis 2.000&nbsp;€, in Teilen einlösbar.<br>Für alle Leistungen bei Tattoo Fashion Landshut, auch Piercing.`,
    vis: () => {
      const w = 460, h = w / 1.62;
      const chip = `<div class="chip" style="position:absolute;left:-150px;top:${h / 2 + 28}px;padding:15px 22px 15px 18px;font-size:25px;z-index:40;box-shadow:0 20px 40px rgba(0,0,0,.6)">${mail(30)}<span>Gutschein.pdf <span style="color:var(--mute);font-weight:500">· sofort per E-Mail</span></span></div>`;
      return tannenzweig({ x: 40, y: -60, laenge: 300, rot: -24, seed: 41 }) + tannenzweig({ x: -60, y: 70, laenge: 320, rot: 170, seed: 43 }) +
        kalender(-430, -150, 220, -7, 6) +
        karte({ ...NEUTRAL, x: -170, y: -h / 2 - 10, w, rot: 4, z: 10 }) + chip;
    },
  },
};

// ---- Rendern ----------------------------------------------------------------------
const wahl = process.argv.slice(2);
const liste = Object.keys(MOTIVE).filter((k) => !wahl.length || wahl.some((w) => k.startsWith(w)));
fs.mkdirSync(path.join(HIER, "html"), { recursive: true });
fs.mkdirSync(path.join(HIER, "pruef"), { recursive: true });
const browser = await chromium.launch();
let fehler = 0;
for (const key of liste) {
  const m = MOTIVE[key];
  const ordner = path.join(ZIEL, m.ordner || key);
  fs.mkdirSync(ordner, { recursive: true });
  for (const [name, f] of Object.entries(FMT)) {
    const html = seite({ w: f.w, h: f.h, inhalt: stapel(f, m) });
    const datei = path.join(HIER, "html", `${key}-${name}.html`);
    fs.writeFileSync(datei, html);
    const p = await browser.newPage({ viewport: { width: f.w, height: f.h }, deviceScaleFactor: 1 });
    await p.goto("file://" + datei);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    // Bildfläche einpassen: Hülle aller Bauteile → in [56, 1024] × [Unterzeile + 30, Knopf − 40] zentrieren
    const pr = await p.evaluate(([W, RAND, AK, AS, smax, zone]) => {
      const vin = document.querySelector(".visin");
      const huelle = () => {
        let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (const e of vin.querySelectorAll("*")) {
          if (e.tagName === "svg" || e.tagName === "defs" || e.closest("defs") || e.tagName === "clipPath") continue;
          if (e.parentElement?.closest(".foto")) continue; // Foto-Inhalt ist beschnitten, zählt nur der Rahmen
          const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1) continue;
          l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
        }
        return { l, t, r, b };
      };
      const textOben = [...document.querySelectorAll(".spalte > .sub, .spalte > .preiszeile, .spalte > .h1")].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
      const knopf = document.querySelector(".btn").getBoundingClientRect();
      const ziel = { l: RAND, r: W - RAND, t: textOben + AS, b: knopf.top - AK };
      const o = vin.getBoundingClientRect();
      const h0 = huelle();
      const s = Math.min(smax, (ziel.r - ziel.l) / (h0.r - h0.l), (ziel.b - ziel.t) / (h0.b - h0.t));
      const cx = (h0.l + h0.r) / 2, cy = (h0.t + h0.b) / 2, Tx = (ziel.l + ziel.r) / 2, Ty = (ziel.t + ziel.b) / 2;
      vin.style.transform = `translate(${(Tx - o.left - s * (cx - o.left)).toFixed(1)}px, ${(Ty - o.top - s * (cy - o.top)).toFixed(1)}px) scale(${s.toFixed(4)})`;
      const h1 = huelle();
      // Prüfungen
      const meld = [];
      if (h1.l < RAND - 1 || h1.r > W - RAND + 1) meld.push(`Bildfläche seitlich ${Math.round(h1.l)}–${Math.round(h1.r)}`);
      if (h1.b > knopf.top - AK + 1) meld.push(`Bildfläche zu nah am Knopf (${Math.round(knopf.top - h1.b)} px)`);
      if (h1.t < textOben + AS - 1) meld.push(`Bildfläche zu nah an der Unterzeile (${Math.round(h1.t - textOben)} px)`);
      for (const e of document.querySelectorAll(".spalte .h1,.spalte .sub,.btn,.info,.fuss,.frist,.kopf > div")) {
        const q = e.getBoundingClientRect();
        if (q.left < RAND - 1 || q.right > W - RAND + 1) meld.push(`${e.className || "logo"} seitlich ${Math.round(q.left)}–${Math.round(q.right)}`);
        if (q.top < zone[0] || q.bottom > zone[1]) meld.push(`${e.className || "logo"} in Sperrzone ${Math.round(q.top)}–${Math.round(q.bottom)}`);
        if (e.scrollWidth > e.clientWidth + 2) meld.push(`${e.className} Überlauf`);
      }
      return { s: +s.toFixed(3), abstKnopf: Math.round(knopf.top - h1.b), abstSub: Math.round(h1.t - textOben), seite: [Math.round(h1.l), Math.round(h1.r)], text: [Math.round(document.querySelector(".kopf").getBoundingClientRect().top), Math.round(document.querySelector(".fuss").getBoundingClientRect().bottom)], meld };
    }, [f.w, RAND, ABST_KNOPF, ABST_SUB, f.smax, f.zone]);
    await p.waitForTimeout(80);
    if (pr.meld.length) { fehler++; console.log("  FEHLER", key, name, pr.meld.join(" | ")); }
    console.log(`  ${key} ${name}: Maßstab ${pr.s}, Abstand Knopf ${pr.abstKnopf} px, Unterzeile ${pr.abstSub} px, seitlich ${pr.seite.join("–")}, Text ${pr.text.join("–")}`);
    await p.screenshot({ path: path.join(ordner, `${name}${m.suffix || ""}.jpg`), type: "jpeg", quality: 95 });
    if (f.story) {
      await p.evaluate(() => { const z = (t, h) => { const d = document.createElement("div"); d.style.cssText = `position:absolute;left:0;right:0;${t}:0;height:${h}px;background:rgba(255,0,80,.28);z-index:999;border-${t === "top" ? "bottom" : "top"}:3px dashed #ff2d6f`; document.querySelector(".bühne").appendChild(d); }; z("top", 270); z("bottom", 384); });
      await p.screenshot({ path: path.join(HIER, "pruef", `${key}-story-zonen.jpg`), type: "jpeg", quality: 70 });
    }
    await p.close();
  }
}
await browser.close();
if (fehler) { console.log(`${fehler} Bild(er) mit Fehlern`); process.exit(1); }
console.log("ok, alle Bilder bestanden");

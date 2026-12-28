// Baut die Bildmotive (Feed 1080x1350, Story 1080x1920) als HTML und rendert sie mit Playwright.
// Aufruf (Repo-Hauptordner): node content/tf-landshut/creatives/2026-11-24-gutschein-shop/_bau/bilder.mjs [01 02 …]
// Ergebnis: <motiv>/feed.jpg, <motiv>/story.jpg (nur Stories), <motiv>/reels.jpg (nur Reels; Korrektur-Runde 2), 04 zusätzlich
// *-ohne-foto.jpg in _varianten/04-nr1/; HTML in _bau/html/, Zonen-Prüfbilder in _bau/pruef/
// Runde 1 (Korrektur 23.11.2026): Lichterkette sichtbar, Frist groß oben rechts, Tannenzweig statt Glitzersterne,
// Bildfläche wird automatisch eingepasst (Raster: 56 px Rand, 40 px Abstand zum Knopf, 30 px zur Unterzeile) und geprüft.
// Korrektur-Runde 1 (24.11.2026): Gutschein-Karte im Look des echten PDFs (bauteile.mjs karte()), unter dem Knopf auf 02–05
// die Zeile „Oder direkt bei uns im Studio“ (01 sagt es schon in der Unterzeile).
// Botschaft „kaufen, bekommen“ (Domenic 24.11.2026, Sicherung _alt-endspurt/kaufen-bekommen/): bezahlter Betrag zuerst, Wert danach
// betont („Für 200 € kaufen, / 300 € bekommen*“ mit Eyebrow „Tattoo-Gutschein“), Siegel „+100 € geschenkt*“ statt „Du zahlst“,
// Liste 01 mit Spalten „Du zahlst → Du bekommst“, „Du bekommst mehr, als du zahlst.“; nie mehr „<Betrag> € Tattoo“.
// Prüfrunde 1 dazu (24.11.2026, Sicherung _alt-endspurt/kaufen-bekommen-k1/): Bild 01 groß „Du bekommst mehr, / als du zahlst*“,
// „Tattoo-Gutscheine zum Weihnachtspreis“ nur noch klein als Eyebrow darüber.
// Unbegrenzt (Domenic 24.11.2026, Sicherung _alt-endspurt/vor-unbegrenzt/): Alle Aktions-Gutscheine sind unbegrenzt kaufbar,
// Knappheit nur noch über die Frist (oben rechts „Nur bis 24.12., 16 Uhr“). Darum keine Stückzahl mehr auf den Bildern (Pillen
// „Nur 10/6/1 Stück“ und die Stück-Spalte in Liste 01 entfallen ersatzlos, die Frist steht schon oben). Harte Prüfung beim Rendern:
// kein „Stück“, „ausverkauft“, „vergeben“, „einmal“ im Bild. Siegel auf 02/04 so gesetzt, dass es den QR-Code der Karte ganz frei
// lässt (vorher deckte es ihn fast ganz ab, ein heller Rest sah aus wie ein „F“); auch das wird hart geprüft.
// Korrektur-Runde 1 nach „unbegrenzt“ (24.11.2026, Sicherung _alt-endspurt/unbegrenzt-k1/): ads-build-pro.mjs Z. 359 hängt jede
// story.jpg an Stories UND Reels, Platzierungen gelten je Anzeigengruppe („Reels abwählen“ ging nicht). Darum ist das Story-Format
// jetzt für Stories und Reels gebaut: alle Schrift, Logo, Knopf, Studio-/Google-Zeile und die Bedingung liegen im sicheren Feld
// x 72–1008, y 270–1240 (wie München reels.jpg), die Bedingung steht direkt unter dem Angebot (über dem Knopf). Unter y 1240
// (Reels-Leiste) nur Hintergrund. Harte Prüfung beim Rendern; Zonen-Bilder in _bau/pruef/ zeigen Reels- und Story-Zonen.
// Liste 01: Spaltenkopf „Du bekommst*“ mit Sternchen; Eyebrow 01 „Tattoo-Gutscheine zur Weihnachtsaktion“ (kein Preis-Wort mehr).
// Korrektur-Runde 2 nach „unbegrenzt“ (24.11.2026, Sicherung _alt-endspurt/unbegrenzt-k2/): Drei Dateien je Motiv statt zwei.
// reels.jpg = das bisherige Story-Format (alle Schrift in x 72–1008, y 270–1240, für FB-/IG-Reels), story.jpg = nur noch Stories
// (Schrift bis y 1530, Story-Leiste erst ab ca. 1536): Bildfläche im Feed-Aufbau, Karte und Angebot deutlich größer.
// ads-build-pro.mjs hängt files.reels nur an Reels und story.jpg dann nur an Stories (Z. 351–364). 03 Reels: Tannenzweige neben
// der 500 weg (steckten hinter der „5“ und der Pille). 01: fester Satz mit Punkt „als du zahlst.*“ (wie im Video). 02: Schreibweise
// „Weihnachts-Gutschein“ wie auf der Karte und im echten PDF. 05: Ringe des Kalenderblatts 7 px höher (saßen auf „DEZEMBER“).
// Mehrkauf (Domenic 27.11.2026, Sicherung _alt-endspurt/vor-mehrfachkauf/): Kunden dürfen mehrere Aktions-Gutscheine kaufen.
// Fußnote Zeile 2 nur noch „Solange verfügbar.“ (bauteile.mjs FUSSNOTE), sonst nichts geändert. Harte Prüfung beim Rendern: keine
// Grenze je Person/Käufer im Bild, „solange verfügbar“ steht genau einmal in der Standard-Fußnote (01–04).
import fs from "fs";
import path from "path";
import { chromium } from "playwright";
import { HIER, u, STUFEN, STUDIO, FUSSNOTE, seite, karte, siegel, stern, pfeil, mail, schleife, lockup, girlande, tannenzweig, frist } from "./bauteile.mjs";

const ZIEL = path.resolve(HIER, "..");
const RAND = 56, ABST_KNOPF = 40, ABST_SUB = 30;
// Story (für Stories UND Reels, eine Datei wie München reels.jpg): alle Schrift, Logo, Knopf, Studio-/Google-Zeile und Bedingung
// nur in x 72–1008, y 270–1240 (Reels: oben 14 %, unten ca. 35 % für Metas Text und Knöpfe, rechts die Symbolleiste frei);
// darunter nur Hintergrund. Feed unverändert.
// Korrektur-Runde 2: story = nur Stories (sicheres Feld y 270–1530, Bildfläche im Feed-Aufbau), reels = nur Reels (wie vorher story)
const FMT = {
  feed: { w: 1080, h: 1350, oben: 92, unten: 1314, kette: { y: 6, durchhang: 64 }, zone: [0, 1350], smax: 1.08 },
  story: { w: 1080, h: 1920, oben: 284, unten: 1524, rand: 72, kette: { y: 150, durchhang: 58 }, zone: [270, 1530], smax: 1.3, story: true, stories: true },
  reels: { w: 1080, h: 1920, oben: 284, unten: 1234, rand: 72, kette: { y: 150, durchhang: 58 }, zone: [270, 1240], smax: 1.2, story: true, reels: true },
};
// Maße je Format: Feed wie bisher; Story etwas kompakter (das sichere Feld ist 978 statt 1222 px hoch), Bedingung größer (23 px)
const MASS = {
  feed: { hs: 1, sub: 31, btnH: 110, btnF: 41, pf: 40, studio: 26, studioM: 13, info: 26.5, st: 28, fuss: 19.5, logo: 210, ey: 24 },
  story: { hs: 0.8, sub: 28, btnH: 90, btnF: 36, pf: 35, studio: 24, studioM: 10, info: 24, st: 25, fuss: 22.5, logo: 190, ey: 18 },
  // Korrektur-Runde 2: nur Stories, mehr Höhe (1240 statt 950 px) → fast Feed-Maße
  stories: { hs: 0.92, sub: 30, btnH: 100, btnF: 39, pf: 38, studio: 25, studioM: 11, info: 25, st: 26, fuss: 22.5, logo: 200, ey: 22 },
};
const ABST_FUSS = 18, ABST_SUB_STORY = 22; // Story: Abstand Bildfläche → Bedingung bzw. Unterzeile → Bildfläche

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
    ${f.reels ? tannenzweig({ x: 1150, y: 1430, laenge: 470, rot: 194, seed: 63, o: 0.5, breite: 2 }) + tannenzweig({ x: -70, y: 1500, laenge: 450, rot: -12, seed: 64, o: 0.45, breite: 2, spiegel: true }) + `<div style="position:absolute;left:0;right:0;top:1248px;height:420px;background:radial-gradient(ellipse 60% 50% at 50% 30%,rgba(200,163,90,.10),rgba(200,163,90,0) 70%)"></div>` : ""}
    ${f.story ? weich([[120, 120, 90, 0.22], [420, 70, 60, 0.18], [760, 140, 110, 0.2], [980, 60, 70, 0.16], [90, 1700, 120, 0.2], [380, 1800, 70, 0.16], [700, 1690, 90, 0.18], [990, 1820, 120, 0.2]]) : ""}`;
}

// Botschaft „kaufen, bekommen“ (Domenic 24.11.2026): bezahlter Betrag zuerst (weiß), Wert danach gold und größer, mit Sternchen
// auf die Bedingung. Zeilen brechen nie um (nowrap): ist eine Zeile zu breit, meldet die Prüfung „Überlauf“.
const nb = (s) => s.replace(/ /g, "&nbsp;");
const KB = (preis, wert) => `<span class="w" style="display:block;font-size:.8em;white-space:nowrap">Für ${nb(preis)} kaufen,</span><span class="g" style="display:inline-block;margin-top:.03em;white-space:nowrap">${nb(wert)} bekommen*</span>`;
// Siegel „+100 € geschenkt*“ (= Wert minus Preis) statt „Du zahlst 200 €“
const GESCHENKT = (nr) => `+${(STUFEN[nr].wertZahl - STUFEN[nr].preisZahl).toLocaleString("de-DE")}&nbsp;€`;
// Prüfrunde 2 (Werberecht, 24.11.2026, Sicherung _alt-endspurt/kaufen-bekommen-k2/): „geschenkt“ ist eine Gratis-Aussage
// (UWG Anhang Nr. 20, § 5a UWG, § 6 Abs. 1 Nr. 3 DDG) und gilt nur bis 31.03.2027. Darum trägt jedes „geschenkt“ auf dem Bild das
// Sternchen auf die Bedingung (Siegel „+100 € / GESCHENKT*“, Pille „+125 € geschenkt*“). Harte Prüfung unten beim Rendern.
const GESCHENKT_U = "Geschenkt*";
const FRIST_AKTION = () => frist("Weihnachtsaktion", "Nur bis 24.12., 16&nbsp;Uhr");

function stapel(f, m) {
  const R = f.rand ?? RAND, M = f.reels ? MASS.story : f.stories ? MASS.stories : MASS.feed, K = f.reels || f.stories; // K: Bedingung über dem Knopf
  const knopf = `<div class="btn" style="height:${M.btnH}px;font-size:${M.btnF}px;flex:0 0 auto${K ? ";margin-top:20px" : ""}">${m.knopf || "Gutschein online kaufen"}${pfeil(M.pf)}</div>
    ${m.studio === false ? "" : `<div class="studio" style="margin-top:${M.studioM}px;text-align:center;font:600 ${M.studio}px/1 Inter,sans-serif;color:var(--gold2);white-space:nowrap">Oder direkt bei uns im Studio</div>`}
    <div class="info" style="margin-top:${m.studio === false ? (f.reels ? 14 : 20) : f.reels ? 9 : 11}px;font-size:${M.info}px">${stern(M.st)}<span><b>${STUDIO.google}</b> bei Google · ${STUDIO.bewertungen}&nbsp;Bewertungen</span></div>`;
  // Story (Stories + Reels): Bedingung direkt unter dem Angebot, über dem Knopf; Feed: wie bisher ganz unten
  const fuss = `<div class="fuss" style="margin-top:${K ? 0 : 12}px;font-size:${M.fuss}px">${m.fuss ?? "* " + FUSSNOTE}</div>`;
  return hintergrund(f, m.glowY ?? 0.6) + `
  <div class="spalte" style="position:absolute;left:${R}px;right:${R}px;top:${f.oben}px;height:${f.unten - f.oben}px;display:flex;flex-direction:column;z-index:20">
    <div class="kopf" style="display:flex;justify-content:space-between;align-items:center">${lockup(M.logo)}${m.frist || FRIST_AKTION()}</div>
    ${m.eyebrow ? `<div class="ey" style="margin-top:${M.ey}px"><span class="eyebrow"><span class="dot"></span>${m.eyebrow}</span></div>` : ""}
    <div class="h1" style="margin-top:${m.eyebrow ? 14 : m.hAbstand ?? 30}px;font-size:${+(m.hs * (f.reels ? m.hsStory ?? M.hs : M.hs)).toFixed(1)}px">${m.h1}</div>
    ${m.preiszeile ? `<div class="preiszeile h1" style="margin-top:14px;font-size:${+(m.preiszeile[1] * M.hs).toFixed(1)}px;line-height:1.05">${m.preiszeile[0]}</div>` : ""}
    ${m.sub ? `<div class="sub" style="margin-top:${f.reels ? 12 : 16}px;font-size:${M.sub}px">${m.sub}</div>` : ""}
    <div class="vis" style="flex:1;position:relative;margin:0 -${R}px">
      <div class="visin" style="position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0">${m.vis(f)}</div>
    </div>
    ${K ? fuss + knopf : knopf + fuss}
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
    <div class="ring" style="position:absolute;left:${w * 0.22}px;top:${-w * 0.08}px;width:${w * 0.06}px;height:${w * 0.14}px;border-radius:${w * 0.03}px;background:linear-gradient(180deg,#F6E7C3,#A9843F)"></div>
    <div class="ring" style="position:absolute;right:${w * 0.22}px;top:${-w * 0.08}px;width:${w * 0.06}px;height:${w * 0.14}px;border-radius:${w * 0.03}px;background:linear-gradient(180deg,#F6E7C3,#A9843F)"></div>
  </div>`;
}

// Gutschein-Karte ohne Nummer und ohne Betrag (Wertgutschein, bleibt immer wahr)
// Korrektur-Runde 1: Karte im Look des echten PDFs; statt Betrag „Wunschbetrag“ in Gold, darunter „Gutschein“ wie im PDF eines Wertgutscheins
const NEUTRAL = { nr: 0, wert: "Wunschbetrag", gs: "Gutschein" };

// ---- Motive --------------------------------------------------------------------
const MOTIVE = {
  // 01 – Übersicht: alle fünf Aktions-Gutscheine als Preisliste, als Geschenk verpackt (Band quer + Schleife)
  "01-uebersicht": {
    studio: false, // steht schon in der Unterzeile
    // Prüfrunde 1 (24.11., Sicherung _alt-endspurt/kaufen-bekommen-k1/): Das größte Element ist jetzt die Botschaft
    // „Du bekommst mehr, / als du zahlst*“ (weiß / gold, wie Video-Szene B); „Tattoo-Gutscheine zum Weihnachtspreis“ (vorher die
    // große Überschrift, Rahmen „du zahlst weniger“) steht nur noch klein als Eyebrow darüber. Zeilen brechen nie um (nowrap),
    // ist eine Zeile zu breit, meldet die Prüfung „Überlauf“.
    hsStory: 0.72, // Story: Liste ist der Inhalt, Überschrift etwas kleiner
    eyebrow: "Tattoo-Gutscheine zur Weihnachtsaktion", // Korrektur-Runde 1 nach „unbegrenzt“: kein Preis-Wort (Botschaft „mehr bekommen“)
    hs: 108,
    h1: `<span class="w" style="display:block;white-space:nowrap">Du bekommst mehr,</span><span class="g" style="display:inline-block;margin-top:.03em;white-space:nowrap">als du zahlst.*</span>`, // Korrektur-Runde 2: mit Punkt wie im Video
    sub: `<b>Online sofort als PDF oder direkt im Studio.</b>`,
    vis: (f) => {
      // Liste wie auf der Seite: Spalten „Du zahlst“ → „Du bekommst*“, je Zeile „1.500 € → 2.000 €“, der Wert gold und größer
      // Story (Stories + Reels): Zeilen niedriger, damit die Liste im sicheren Feld größer stehen kann
      const W = 1080 - 2 * RAND, rh = f.reels ? 62 : 74, gap = f.reels ? 6 : 8, pad = 16, HH = f.reels ? 96 : 104;
      const H = HH + 5 * rh + 4 * gap + pad;
      const SP = { nr: 74, preis: 186, pfeil: 62 }; // Spaltenbreiten (Zeile innen ab 24 px)
      const kopfzeile = `<div class="hf" style="position:absolute;left:${pad + 24 + SP.nr}px;top:66px;font:600 21px/1 Oswald;letter-spacing:.16em;color:var(--mute);white-space:nowrap">Du zahlst</div>
        <div class="hf" style="position:absolute;left:${pad + 24 + SP.nr + SP.preis + SP.pfeil}px;top:66px;font:600 21px/1 Oswald;letter-spacing:.16em;color:var(--gold2);white-space:nowrap">Du bekommst*</div>`;
      const reihen = [1, 2, 3, 4, 5].map((nr, i) => {
        const st = STUFEN[nr];
        return `<div style="position:absolute;left:${pad}px;right:${pad}px;top:${HH + i * (rh + gap)}px;height:${rh}px;border-radius:16px;background:linear-gradient(90deg,rgba(48,41,30,.95),rgba(24,22,19,.95));border:1.5px solid rgba(200,163,90,${nr === 1 ? 0.8 : 0.3});display:flex;align-items:center;padding:0 20px 0 24px">
          <div class="hf" style="font:600 20px/1 Oswald;letter-spacing:.16em;color:var(--mute);width:${SP.nr}px">Nr.&nbsp;${nr}</div>
          <div class="hf" style="font:700 40px/1 Oswald;color:#fff;width:${SP.preis}px;white-space:nowrap">${st.preis}</div>
          <div style="width:${SP.pfeil}px;display:flex;align-items:center">${pfeil(34, "#C8A35A")}</div>
          <div class="hf g" style="font:700 56px/1 Oswald;flex:1;white-space:nowrap">${st.wert}</div>
        </div>`;
      }).join("") + kopfzeile;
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

  // 02 – Nr. 5: für 200 € kaufen, 300 € bekommen (Botschaft 24.11.: vorher „300 € Tattoo* für 200 €“, Siegel „Du zahlst 200 €“)
  "02-nr5": {
    hs: 122, eyebrow: "Tattoo-Gutschein",
    h1: KB("200 €", "300 €"),
    sub: `Weihnachts-Gutschein, <b>sofort als PDF per E-Mail.</b>`, // Korrektur-Runde 2: Schreibweise wie auf der Karte/im PDF
    vis: (f) => {
      // Story (Stories + Reels): breite Anordnung ohne Zweige (Zweige stehen im Hintergrund), Karte größer, Siegel rechts daneben
      if (f.reels) { const w = 600, h = w / 1.62; return karte({ nr: 5, x: -480, y: -h / 2, w, rot: -4 }) + siegel({ x: 150, y: -40, d: 220, rot: 9, oben: "", preis: GESCHENKT(5), unten: GESCHENKT_U, f2: 0.21, f3: 0.095 }); }
      const w = 560, h = w / 1.62;
      return tannenzweig({ x: -200, y: 70, laenge: 400, rot: 165, seed: 4, breite: 2 }) + tannenzweig({ x: -200, y: -40, laenge: 340, rot: 202, seed: 9, spiegel: true, breite: 2 }) +
        karte({ nr: 5, x: -w / 2 - 80, y: -h / 2, w, rot: -7 }) +
        siegel({ x: 222, y: 34, d: 240, rot: 9, oben: "", preis: GESCHENKT(5), unten: GESCHENKT_U, f2: 0.21, f3: 0.095 });
    },
  },

  // 03 – Nr. 4: Einwand „Keine Ahnung, welches Tattoo?“ – reine Typografie mit Preis im Tannenkranz (sichtbar anderes Motiv)
  "03-nr4": {
    hs: 118,
    h1: `<span class="w">Keine Ahnung,</span><br><span class="g">welches Tattoo?</span>`,
    sub: `Das Motiv sucht sich der Beschenkte <b>selbst aus.</b>`,
    // Botschaft 24.11.: „Tattoo-Gutschein“ klein, „Für 375 € kaufen,“ weiß, „500 €“ riesig in Gold, „bekommen*“ gold darunter,
    // Pille „+125 € geschenkt*“ (vorher mit einer zweiten Pille und „Weihnachts-Gutschein* · 500 € · Du zahlst 375 €“). Tannenzweige links und
    // rechts neben der 500 statt darunter (sie zählen zur Bildfläche; darunter hätten sie den ganzen Block verkleinert)
    vis: (f) => {
      // Story (Stories + Reels): „Für 375 € kaufen,“ oben, darunter „500 €“ groß links und rechts daneben „bekommen*“ mit der Pille
      // (liest sich „500 € bekommen*“), flacher Block, damit er im sicheren Feld groß steht
      // Korrektur-Runde 2: ohne Tannenzweige (steckten hinter der „5“ und dem Ende der Pille); Zweige stehen im Reels-Hintergrund unten
      if (f.reels) return `<div style="position:absolute;left:-470px;width:940px;top:-200px;text-align:center;z-index:5">
          <div class="hf" style="font:600 28px/1 Oswald;letter-spacing:.32em;padding-left:.32em;color:var(--gold2)">Tattoo-Gutschein</div>
          <div class="hf" style="font:700 74px/1 Oswald;color:#fff;margin-top:16px;white-space:nowrap">Für 375&nbsp;€ kaufen,</div>
          <div style="display:flex;align-items:center;justify-content:center;gap:26px;margin-top:6px">
            <div class="hf g" style="font:700 250px/1 Oswald;letter-spacing:-.01em;white-space:nowrap">500<span style="font-size:.6em;vertical-align:.55em;margin-left:.05em">€</span></div>
            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:20px">
              <div class="hf g" style="font:700 92px/1 Oswald;letter-spacing:.02em;white-space:nowrap">bekommen*</div>
              <span class="hf" style="font:700 44px/1 Oswald;color:#0B0B0B;background:linear-gradient(180deg,var(--gold2),var(--gold));border-radius:999px;padding:14px 28px 15px;box-shadow:0 14px 40px rgba(200,163,90,.3);white-space:nowrap">${GESCHENKT(4)} geschenkt*</span>
            </div>
          </div>
        </div>`;
      return tannenzweig({ x: -262, y: 70, laenge: 300, rot: 196, seed: 21, z: 1 }) + tannenzweig({ x: 262, y: 70, laenge: 300, rot: -16, seed: 22, spiegel: true, z: 1 }) +
        `<div style="position:absolute;left:-400px;width:800px;top:-290px;text-align:center;z-index:5">
          <div class="hf" style="font:600 28px/1 Oswald;letter-spacing:.32em;padding-left:.32em;color:var(--gold2)">Tattoo-Gutschein</div>
          <div class="hf" style="font:700 74px/1 Oswald;color:#fff;margin-top:20px;white-space:nowrap">Für 375&nbsp;€ kaufen,</div>
          <div class="hf g" style="font:700 250px/1 Oswald;margin-top:4px;letter-spacing:-.01em;white-space:nowrap">500<span style="font-size:.6em;vertical-align:.55em;margin-left:.05em">€</span></div>
          <div class="hf g" style="font:700 92px/1 Oswald;margin-top:-6px;letter-spacing:.02em;white-space:nowrap">bekommen*</div>
          <div style="display:inline-flex;align-items:center;gap:18px;margin-top:22px">
            <span class="hf" style="font:700 46px/1 Oswald;color:#0B0B0B;background:linear-gradient(180deg,var(--gold2),var(--gold));border-radius:999px;padding:14px 30px 15px;box-shadow:0 14px 40px rgba(200,163,90,.3);white-space:nowrap">${GESCHENKT(4)} geschenkt*</span>
          </div>
        </div>`;
    },
  },

  // 04 – Nr. 1: 2.000 € für 1.500 €, nur 1 Stück, echtes Studio-Foto (Fassung ohne Foto: 04-ohne)
  "04-nr1": {
    hs: 112, eyebrow: "Tattoo-Gutschein",
    h1: KB("1.500 €", "2.000 €"),
    sub: `Für ein großes Motiv <b>oder mehrere Sitzungen.</b>`,
    vis: (f) => {
      // Story (Stories + Reels): Foto etwas niedriger (gleicher Ausschnitt, nur oben/unten knapper), damit alles im sicheren Feld größer steht
      const fw = f.reels ? 300 : 330, fh = f.reels ? 340 : 420, w = 480, h = w / 1.62;
      const foto = `<div class="foto" style="left:-450px;top:${-fh / 2}px;width:${fw}px;height:${fh}px;border-radius:24px;transform:rotate(-4deg);border:2px solid rgba(232,205,146,.55);box-shadow:0 40px 80px rgba(0,0,0,.7);z-index:5">
          <img src="${u("img/ig-18124643785604065-1.jpg")}" style="object-position:58% 46%;transform:scale(1.32);transform-origin:58% 44%;filter:contrast(1.04) saturate(.94)">
          <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(11,11,11,0) 72%,rgba(11,11,11,.78))"></div>
          <div style="position:absolute;left:18px;top:18px;font:600 18px/1 Oswald;letter-spacing:.18em;color:var(--gold2);text-transform:uppercase">Aus unserem Studio</div>
        </div>`;
      return foto + karte({ nr: 1, x: -190, y: -h / 2 + 10, w, rot: 4, z: 10 }) +
        siegel({ x: 262, y: f.reels ? 40 : 92, d: 220, rot: 10, oben: "", preis: GESCHENKT(1), unten: GESCHENKT_U, f2: 0.21, f3: 0.095, z: 30 });
    },
  },
  "04-ohne": {
    ordner: "_varianten/04-nr1", suffix: "-ohne-foto", // Upload-Schutz 24.11.: nicht in 04-nr1/, die Anzeige braucht nur feed.jpg/story.jpg
    hs: 112, eyebrow: "Tattoo-Gutschein",
    h1: KB("1.500 €", "2.000 €"),
    sub: `Für ein großes Motiv <b>oder mehrere Sitzungen.</b>`,
    vis: (f) => {
      if (f.reels) { const w = 600, h = w / 1.62; return karte({ nr: 1, x: -480, y: -h / 2, w, rot: -4 }) + siegel({ x: 150, y: -40, d: 220, rot: 9, oben: "", preis: GESCHENKT(1), unten: GESCHENKT_U, f2: 0.21, f3: 0.095 }); }
      const w = 580, h = w / 1.62;
      return tannenzweig({ x: -200, y: 70, laenge: 400, rot: 165, seed: 5, breite: 2 }) + tannenzweig({ x: -200, y: -40, laenge: 340, rot: 202, seed: 8, spiegel: true, breite: 2 }) +
        karte({ nr: 1, x: -w / 2 - 80, y: -h / 2, w, rot: -6 }) +
        siegel({ x: 238, y: 36, d: 250, rot: 9, oben: "", preis: GESCHENKT(1), unten: GESCHENKT_U, f2: 0.21, f3: 0.095 });
    },
  },

  // 05 – Letzte Chance: Wertgutschein mit Wunschbetrag (ohne Aktions-Bezug → bleibt bis zum Schluss wahr)
  "05-letzte-chance": {
    frist: frist("Sofort per E-Mail", "Auch an Heiligabend", "mail"),
    hs: 120,
    h1: `<span class="w">Noch kein</span><br><span class="g">Geschenk?</span>`,
    preiszeile: [`<span class="w">Tattoo-Gutschein</span> <span class="g">ab 50&nbsp;€</span>`, 68],
    // Runde 3: „sofort per E-Mail“ steht nur noch oben im Kasten (vorher dreimal im Bild), Pille unter der Karte gestrichen
    sub: `Online kaufen, <b>Betrag frei wählbar.</b>`,
    fuss: `Wertgutschein mit Wunschbetrag von 50 bis 2.000&nbsp;€, in Teilen einlösbar.<br>Für alle Leistungen bei Tattoo Fashion Landshut, auch Piercing.`,
    vis: (f) => {
      if (f.reels) { const w = 500, h = w / 1.62; return kalender(-470, -140, 230, -6, 6) + karte({ ...NEUTRAL, x: -180, y: -h / 2, w, rot: 3, z: 10 }); }
      const w = 460, h = w / 1.62;
      return tannenzweig({ x: 40, y: -60, laenge: 300, rot: -24, seed: 41 }) + tannenzweig({ x: -60, y: 70, laenge: 320, rot: 170, seed: 43 }) +
        kalender(-430, -150, 220, -7, 6) +
        karte({ ...NEUTRAL, x: -170, y: -h / 2 - 10, w, rot: 4, z: 10 });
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
    const pr = await p.evaluate(([W, RAND, AK, AS, smax, zone, reels, AF, ASS, STANDARD_FUSS]) => {
      const vin = document.querySelector(".visin");
      const huelle = () => {
        let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (const e of vin.querySelectorAll("*")) {
          if (e.tagName === "svg" || e.tagName === "defs" || e.closest("defs") || e.tagName === "clipPath") continue;
          if (e.parentElement?.closest(".foto")) continue; // Foto-Inhalt ist beschnitten, zählt nur der Rahmen
          if (e.parentElement?.closest(".karte")) continue; // Karten-Inhalt ist beschnitten (Glanz ragt weit hinaus), zählt nur die Karte
          const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1) continue;
          l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
        }
        return { l, t, r, b };
      };
      const textOben = [...document.querySelectorAll(".spalte > .sub, .spalte > .preiszeile, .spalte > .h1")].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
      const knopf = document.querySelector(".btn").getBoundingClientRect();
      const fussQ = document.querySelector(".fuss").getBoundingClientRect();
      // Story (Stories + Reels): Bildfläche endet über der Bedingung, die direkt über dem Knopf steht
      const unterGrenze = reels ? fussQ.top - AF : knopf.top - AK;
      const ziel = { l: RAND, r: W - RAND, t: textOben + (reels ? ASS : AS), b: unterGrenze };
      const o = vin.getBoundingClientRect();
      const h0 = huelle();
      const s = Math.min(smax, (ziel.r - ziel.l) / (h0.r - h0.l), (ziel.b - ziel.t) / (h0.b - h0.t));
      const cx = (h0.l + h0.r) / 2, cy = (h0.t + h0.b) / 2, Tx = (ziel.l + ziel.r) / 2, Ty = (ziel.t + ziel.b) / 2;
      vin.style.transform = `translate(${(Tx - o.left - s * (cx - o.left)).toFixed(1)}px, ${(Ty - o.top - s * (cy - o.top)).toFixed(1)}px) scale(${s.toFixed(4)})`;
      const h1 = huelle();
      // Prüfungen
      const meld = [];
      if (h1.l < RAND - 1 || h1.r > W - RAND + 1) meld.push(`Bildfläche seitlich ${Math.round(h1.l)}–${Math.round(h1.r)}`);
      if (h1.b > unterGrenze + 1) meld.push(`Bildfläche zu nah am ${reels ? "Kleingedruckten" : "Knopf"} (${Math.round(unterGrenze + (reels ? AF : AK) - h1.b)} px)`);
      // Story: Bedingung steht über dem Knopf und ganz im sicheren Feld; Knopf, Studio-, Google-Zeile ebenfalls (Zonen-Prüfung unten)
      if (reels && !(fussQ.bottom <= knopf.top)) meld.push(`Bedingung nicht über dem Knopf`);
      // Sternchen im Bild (bekommen*, geschenkt*, Du bekommst*) → Bedingung wortgleich im Kleingedruckten desselben Bilds
      const ohneFuss = [...document.querySelectorAll(".bühne *")].filter((e) => !e.closest(".fuss") && e.children.length === 0).map((e) => e.textContent).join(" ");
      if (/\*/.test(ohneFuss) && !document.querySelector(".fuss").innerText.replace(/\s+/g, " ").includes("Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.")) meld.push(`Sternchen ohne wortgleiche Bedingung im Kleingedruckten`);
      if (h1.t < textOben + (reels ? ASS : AS) - 1) meld.push(`Bildfläche zu nah an der Unterzeile (${Math.round(h1.t - textOben)} px)`);
      for (const e of document.querySelectorAll(".spalte .eyebrow,.spalte .h1,.spalte .sub,.btn,.studio,.info,.fuss,.frist,.kopf > div")) {
        const q = e.getBoundingClientRect();
        if (q.left < RAND - 1 || q.right > W - RAND + 1) meld.push(`${e.className || "logo"} seitlich ${Math.round(q.left)}–${Math.round(q.right)}`);
        if (q.top < zone[0] || q.bottom > zone[1]) meld.push(`${e.className || "logo"} in Sperrzone ${Math.round(q.top)}–${Math.round(q.bottom)}`);
        if (e.scrollWidth > e.clientWidth + 2) meld.push(`${e.className} Überlauf`);
      }
      // Unbegrenzt (24.11.2026): keine Stückzahl und keine Mengen-Andeutung im Bild. „solange verfügbar“ nur in der Fußnote (stand dort schon)
      const bildText = document.querySelector(".bühne").innerText;
      const menge = bildText.match(/(\bst(ü|ue)ck\b|ausverkauft|vergeben|nur\s+(ein|\d+)\s*(mal|x)\b|einmal|einzig|insgesamt|\bnoch\s+\d+|vorrat|limitiert|begrenzt|solange\s+(er|sie|es)\b|weihnachtspreis)/i);
      if (menge) meld.push(`Mengenaussage im Bild: „${menge[0]}“`);
      const sv = (bildText.match(/solange verfügbar/gi) || []).length, svFuss = (document.querySelector(".fuss")?.innerText.match(/solange verfügbar/gi) || []).length;
      if (sv !== svFuss) meld.push(`„solange verfügbar“ außerhalb der Fußnote`);
      // Mehrkauf (Domenic 27.11.2026): Kunden dürfen mehrere Aktions-Gutscheine kaufen → keine Grenze je Person/Käufer im Bild.
      // „solange verfügbar“ bleibt Pflicht in der Fußnote jedes Bilds mit der Standard-Fußnote (01–04; 05 hat eine eigene Fußnote).
      const proPerson = bildText.replace(/\s+/g, " ").match(/(\b(pro|je)\s+(person|kopf|käufer\S*|kunde\S*)\b|\b(1|ein|einen)\s+(aktions-)?gutschein(e)?\s+(pro|je)\b)/i);
      if (proPerson) meld.push(`Grenze je Person im Bild: „${proPerson[0]}“`);
      if (STANDARD_FUSS && svFuss !== 1) meld.push(`„solange verfügbar“ fehlt in der Fußnote (${svFuss}×)`);
      // Korrektur-Runde 2: eine Schreibweise wie auf der Karte und im echten PDF („Weihnachts-Gutschein“)
      if (/weihnachtsgutschein/i.test(bildText)) meld.push(`Schreibweise „Weihnachtsgutschein“ statt „Weihnachts-Gutschein“`);
      // fester Satz „Du bekommst mehr, als du zahlst.“ immer mit Punkt (wie im Video)
      if (/als du zahlst(?!\.)/i.test(bildText.replace(/\s+/g, " "))) meld.push(`„als du zahlst“ ohne Punkt`);
      // Siegel und QR-Code der Karte: entweder ganz frei oder ganz verdeckt, nie ein Rest (Prüfung 24.11.: Rest sah aus wie ein „F“)
      const qrInfo = [];
      for (const qr of document.querySelectorAll(".kcode > svg")) {
        const q = qr.getBoundingClientRect(); let n = 0, zu = 0;
        for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
          const x = q.left + 1 + ((q.width - 2) * i) / 8, y = q.top + 1 + ((q.height - 2) * j) / 8;
          const e = document.elementFromPoint(x, y); if (!e) continue; n++;
          // verdeckt nur, wo das Siegel wirklich malt (Stern-Fläche oder Schrift), nicht im durchsichtigen Eck seines Kastens
          if (e.closest(".siegel") && (/^(polygon|circle)$/i.test(e.tagName) || e.closest(".siegel .in"))) zu++;
        }
        if (zu > 0 && zu < n) meld.push(`Siegel deckt den QR-Code nur teilweise ab (${zu}/${n} Punkte)`);
        qrInfo.push(`${zu}/${n}`);
      }
      // Prüfrunde 2: kein „geschenkt“ ohne Sternchen auf die Bedingung
      const ohneStern = (document.querySelector(".bühne").innerText.match(/geschenkt(?!\s*\*)/gi) || []).length;
      if (ohneStern) meld.push(`${ohneStern}× „geschenkt“ ohne Sternchen`);
      return { huelle: `${Math.round(h0.r - h0.l)}x${Math.round(h0.b - h0.t)} in ${Math.round(ziel.r - ziel.l)}x${Math.round(ziel.b - ziel.t)}`, qr: qrInfo.join(","), s: +s.toFixed(3), abstKnopf: Math.round(knopf.top - h1.b), abstSub: Math.round(h1.t - textOben), seite: [Math.round(h1.l), Math.round(h1.r)], text: [Math.round(document.querySelector(".kopf").getBoundingClientRect().top), Math.round(document.querySelector(".fuss").getBoundingClientRect().bottom)], meld };
    }, [f.w, f.rand ?? RAND, ABST_KNOPF, ABST_SUB, f.smax, f.zone, !!(f.reels || f.stories), ABST_FUSS, ABST_SUB_STORY, m.fuss == null]);
    await p.waitForTimeout(80);
    if (pr.meld.length) { fehler++; console.log("  FEHLER", key, name, pr.meld.join(" | ")); }
    console.log(`  ${key} ${name}: Hülle ${pr.huelle}, Maßstab ${pr.s}, Abstand Knopf ${pr.abstKnopf} px, Unterzeile ${pr.abstSub} px, seitlich ${pr.seite.join("–")}, Text ${pr.text.join("–")}${pr.qr ? `, QR vom Siegel verdeckt ${pr.qr}` : ""}`);
    await p.screenshot({ path: path.join(ordner, `${name}${m.suffix || ""}.jpg`), type: "jpeg", quality: 95 });
    if (f.stories) {
      // Korrektur-Runde 2: Zonen nur Stories: rot = Story-Kopf (oben 270) und Story-Leiste (unten ab 1530), seitlich 72 px
      await p.evaluate(() => { const z = (css) => { const d = document.createElement("div"); d.style.cssText = `position:absolute;background:rgba(255,0,80,.28);z-index:999;${css}`; document.querySelector(".bühne").appendChild(d); }; z("left:0;right:0;top:0;height:270px;border-bottom:3px dashed #ff2d6f"); z("left:0;right:0;top:1530px;bottom:0;border-top:3px dashed #ff2d6f"); z("left:0;width:72px;top:270px;height:1260px"); z("right:0;width:72px;top:270px;height:1260px"); });
      await p.screenshot({ path: path.join(HIER, "pruef", `${key}-story-zonen.jpg`), type: "jpeg", quality: 70 });
    }
    if (f.reels) {
      // Zonen: rot = Reels-Leisten (oben 270, unten ab 1240) und seitlich 72 px (rechts Symbolleiste); gestrichelt = Story-Leiste unten (ab 1536)
      await p.evaluate(() => { const z = (css) => { const d = document.createElement("div"); d.style.cssText = `position:absolute;background:rgba(255,0,80,.28);z-index:999;${css}`; document.querySelector(".bühne").appendChild(d); }; z("left:0;right:0;top:0;height:270px;border-bottom:3px dashed #ff2d6f"); z("left:0;right:0;top:1240px;bottom:0;border-top:3px dashed #ff2d6f"); z("left:0;width:72px;top:270px;height:970px"); z("right:0;width:72px;top:270px;height:970px"); const l = document.createElement("div"); l.style.cssText = "position:absolute;left:0;right:0;top:1536px;border-top:3px dotted #fff;z-index:1000"; document.querySelector(".bühne").appendChild(l); });
      await p.screenshot({ path: path.join(HIER, "pruef", `${key}-reels-zonen.jpg`), type: "jpeg", quality: 70 });
    }
    await p.close();
  }
}
await browser.close();
if (fehler) { console.log(`${fehler} Bild(er) mit Fehlern`); process.exit(1); }
console.log("ok, alle Bilder bestanden");

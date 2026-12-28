// Baut die 6 Karussell-Folien (DS-Vorlage ds-karussell-folie.html, Welt "Blau") für Tattoofin.
import fs from "fs";
const ziel = "/Users/domi/Marketing-Maschine/content/tattoofin/ds-2026-11-18/karussell";
fs.mkdirSync(ziel, { recursive: true });

// bild: {src, box:{l,t,w,h}, img:{w,l,t}} – Bildschirm-Ausschnitt in festem Feld
const folien = [
  { titel: "So kommt die Anzahlung, ohne dass du fragst.",
    bild: { src: "14-zahlseite-anzahlung.jpg", alt: "Zahlseite für den Kunden mit Auswahl Anzahlung (Beispiel-Studio)", box: { l: 80, t: 640, w: 1000, h: 580 }, img: { w: 1000, l: 0, t: 0 } }, bsp: true },
  { gelb: true, titel: "„Schick mir mal deine PayPal.“",
    text: "Kennst du. Danach schreibst du zweimal nach und hoffst, dass er zum Termin kommt. Mit Tattoofin schickst du stattdessen einen Zahlungslink." },
  { titel: "Betrag tippen.",
    text: "Du tippst in der App den Betrag ein und wählst Gesamtpreis oder Anzahlung. Das Motiv kannst du dazuschreiben, mehr braucht der Link nicht.",
    bild: { src: "06-kasse-motiv-hell.png", alt: "Tattoofin-App: Kasse mit 300 €, Auswahl Gesamtpreis oder Anzahlung", box: { l: 80, t: 700, w: 920, h: 520 }, img: { w: 1104, l: -92, t: -300 } }, bsp: true },
  { titel: "Per WhatsApp raus.",
    text: "Den Link teilst du per WhatsApp. Dein Kunde zahlt am Handy mit Karte, Apple Pay, Google Pay oder Klarna. Eine App braucht er dafür nicht.",
    bild: { src: "07-zahlungslink-offen-hell.png", alt: "Tattoofin-App: Zahlungslink über 480,00 €, wartet auf Zahlung, Knopf Teilen", box: { l: 80, t: 700, w: 920, h: 520 }, img: { w: 1104, l: -92, t: -1425 } }, bsp: true },
  { titel: "Er bestätigt deine Regeln.",
    text: "Vor dem Bezahlen hakt dein Kunde deine Anzahlungsbedingungen ab. Wir speichern das mit Uhrzeit. Eine Vorlage für die Bedingungen bekommst du von uns.",
    bild: { src: "kunde-anzahlung-haken.png", alt: "Zahlseite: Anzahlungsbedingungen des Studios, Haken bei einverstanden", box: { l: 80, t: 700, w: 920, h: 520 }, img: { w: 1170, l: -115, t: -2196 } }, bsp: true },
  // 6a: erst verwenden, wenn neue Studios die iPhone-App bekommen (Mitteilung nur in der App)
  { datei: "6a", titel: "Bezahlt? Die App sagt es dir.",
    text: "Keine Provision, monatlich kündbar. Anmelden kannst du dich selbst auf tattoofin.de/start.",
    bild: { src: "33-push-banner-vordergrund-hell.png", alt: "Mitteilung auf dem iPhone: Zahlung eingegangen, 480,00 €, Unterarm Blackwork", box: { l: 80, t: 700, w: 1000, h: 235, bg: "#fff9ec" }, img: { w: 1290, l: -11, t: -177 } }, bsp: true },
  // 6b: ohne Mitteilungs-Versprechen, gilt sofort
  { datei: "6b", titel: "Bezahlt? Steht in deiner Übersicht.",
    text: "Keine Provision, monatlich kündbar. Anmelden kannst du dich selbst auf tattoofin.de/start.",
    bild: { src: "10-zahlungen-hell.png", alt: "Tattoofin-App: Übersicht der Zahlungen mit Status bezahlt und offen", box: { l: 80, t: 700, w: 920, h: 448 }, img: { w: 920, l: 0, t: -955 } }, bsp: true },
];

const kopf = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>DS Tattoofin Karussell – Folie NR</title>
<!-- DS Werbekonzept, Karussell-Folie (vorlagen/ds-karussell-folie.html), Tattoofin Welt „Blau“. Gleiche Positionen auf jeder Folie. -->
<link rel="stylesheet" href="../../../_ds-werbekonzept/vorlagen/ds.css">
<style>
@font-face { font-family:"Luckiest Guy"; font-weight:400; font-display:block; src:url(../fonts/LuckiestGuy.woff2) format("woff2"); }
/* MARKE Tattoofin, Welt „Blau“ */
:root { --grund:#1f3d5c; --flaeche:#162d44; --tinte:#fffdf6; --gedaempft:#dfe8f1; --akzent:#fbb316; --auf-foto:#fffdf6;
        --hf:"DM Sans",sans-serif; --hw:700; --hls:-0.025em; --hlh:1.0; --bf:"DM Sans",sans-serif; --korn:.03;
        --foto-filter:saturate(.95) contrast(1.02); }
/* RASTER KARUSSELL – nicht ändern */
:root { --w:1080px; --h:1350px; --h1:100px; --klein:28px; }
.nr { position:absolute; left:80px; top:80px; font-size:var(--klein); color:var(--gedaempft); font-variant-numeric:tabular-nums; }
.titel { position:absolute; left:80px; top:150px; width:920px; font-family:var(--hf); font-weight:var(--hw); font-size:var(--h1); line-height:var(--hlh); letter-spacing:var(--hls); text-wrap:balance; }
.text { position:absolute; left:80px; top:410px; width:880px; font-size:38px; line-height:1.25; color:var(--tinte); }
.bildfeld { position:absolute; overflow:hidden; background:#fffaf0; }
.bildfeld img { position:absolute; filter:var(--foto-filter); }
.ds .marke { left:80px; bottom:80px; font-size:var(--klein); color:var(--gedaempft); font-weight:400; display:flex; align-items:baseline; gap:18px; }
.wortmarke { font-family:"Luckiest Guy",sans-serif; font-size:40px; line-height:1; color:var(--akzent); letter-spacing:.01em; }
/* Welt „Gelb“ für die Problem-Folie (wie Anzeigenbild M3) */
.ds.gelb { --grund:#fbb316; --tinte:#1f3d5c; --gedaempft:#1f3d5c; --akzent:#1f3d5c; }
.ds.gelb .titel { font-size:132px; line-height:.98; letter-spacing:-.035em; }
.ds.gelb .text { top:620px; }
</style></head><body>
<div class="ds" data-w="1080" data-h="1350">`;

folien.forEach((f, i) => {
  const n = Math.min(i + 1, 6); const name = f.datei || String(n);
  let h = kopf.replace("NR", n);
  if (f.gelb) h = h.replace('<div class="ds"', '<div class="ds gelb"');
  h += `\n  <div class="nr" data-gehoert="titel">${n}/6</div>`;
  h += `\n  <div class="titel">${f.titel}</div>`;
  if (f.text) h += `\n  <div class="text" data-gehoert="titel">${f.text}</div>`;
  if (f.bild) {
    const b = f.bild;
    h += `\n  <div class="bildfeld" style="left:${b.box.l}px; top:${b.box.t}px; width:${b.box.w}px; height:${b.box.h}px${b.box.bg ? "; background:" + b.box.bg : ""}"><img src="../bilder/${b.src}" alt="${b.alt}" style="width:${b.img.w}px; left:${b.img.l}px; top:${b.img.t}px"></div>`;
  }
  h += `\n  <div class="klein marke"><span class="wortmarke">Tattoofin</span>${f.bsp ? "<span>Beispieldaten</span>" : ""}</div>`;
  h += `\n  <div class="korn"></div>\n</div></body></html>\n`;
  fs.writeFileSync(`${ziel}/folie-${name}.html`, h);
});
console.log("geschrieben:", folien.length);

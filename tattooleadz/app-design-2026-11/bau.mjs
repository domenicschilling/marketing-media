// Entwürfe TattooLeadz-App (24.11.2026): HTML-Attrappen im iPhone-17-Maß (402 × 874 pt) → Bilder.
// Aufruf: node content/tattooleadz/app-design-2026-11/bau.mjs   (braucht playwright aus dem Hauptordner)
// Alles hier ist in SwiftUI baubar: Systemschrift, Anton (liegt schon in der App), Linien, keine Verläufe, kein Glas auf Inhalten.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { svg, piktoFuer, PIKTO } from './piktogramme.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(process.env.HOME, 'Marketing-Maschine', 'package.json'));
const { chromium } = require('playwright');
const ANTON = pathToFileURL(join(hier, '../../../apps/tattooleadz-ios/TattooLeadz/Resources/Fonts/Anton.ttf')).href;
const OUT = join(hier, 'bilder');
mkdirSync(OUT, { recursive: true });

// ───────── Farben (Kontrast gemessen: alle Texte ≥ 4,5 : 1, siehe README) ─────────
const T = {
  buch: { grund: '#F3EDE2', karte: '#FBF8F2', text: '#15111A', leise: '#5C534C', leise2: '#6E655D', rot: '#B10E25', knopf: '#D70F27', warn: '#9A4A00', ok: '#1B6B3A',
    linie: 'rgba(21,17,26,.13)', rand: '#8F8478', blaseEin: '#FBF8F2', blaseAus: '#15111A', aufBlaseAus: '#F3EDE2', aufBlaseAusLeise: '#C9C0B2', notiz: '#F4E3A1', notizText: '#4A3A00',
    glas: 'rgba(251,248,242,.78)', glasRand: 'rgba(21,17,26,.10)', chip: 'rgba(21,17,26,.06)', liniert: 'rgba(21,17,26,.055)', dunkel: false },
  buchDunkel: { grund: '#15111A', karte: '#1F1A22', text: '#F1EBE0', leise: '#ADA397', leise2: '#9A9084', rot: '#FF5468', knopf: '#D70F27', warn: '#F2A33A', ok: '#4FCB7E',
    linie: 'rgba(241,235,224,.12)', rand: '#776C74', blaseEin: '#221D26', blaseAus: '#F1EBE0', aufBlaseAus: '#15111A', aufBlaseAusLeise: '#5C534C', notiz: '#3A3216', notizText: '#FFE08A',
    glas: 'rgba(31,26,34,.78)', glasRand: 'rgba(241,235,224,.12)', chip: 'rgba(241,235,224,.08)', liniert: 'rgba(241,235,224,.05)', dunkel: true },
  tinte: { grund: '#0D0B0F', karte: '#18151B', text: '#F1EBE0', leise: '#A39A90', leise2: '#8E857C', rot: '#FF4255', knopf: '#D70F27', warn: '#F2A33A', ok: '#4FCB7E',
    linie: 'rgba(241,235,224,.11)', rand: '#6E6670', blaseEin: '#1C181F', blaseAus: '#3A1219', aufBlaseAus: '#F1EBE0', aufBlaseAusLeise: '#C9A9AE', notiz: '#2E2812', notizText: '#FFE08A',
    glas: 'rgba(24,21,27,.8)', glasRand: 'rgba(241,235,224,.12)', chip: 'rgba(241,235,224,.07)', liniert: 'rgba(241,235,224,.04)', dunkel: true },
  tinteHell: { grund: '#F1EBE0', karte: '#FAF6EE', text: '#0D0B0F', leise: '#5A524B', leise2: '#6B6259', rot: '#B10E25', knopf: '#D70F27', warn: '#9A4A00', ok: '#1B6B3A',
    linie: 'rgba(13,11,15,.13)', rand: '#8F8478', blaseEin: '#FAF6EE', blaseAus: '#0D0B0F', aufBlaseAus: '#F1EBE0', aufBlaseAusLeise: '#B9B0A4', notiz: '#F4E3A1', notizText: '#4A3A00',
    glas: 'rgba(250,246,238,.8)', glasRand: 'rgba(13,11,15,.1)', chip: 'rgba(13,11,15,.06)', liniert: 'rgba(13,11,15,.05)', dunkel: false },
};
const vars = (t) => Object.entries(t).filter(([, v]) => typeof v === 'string').map(([k, v]) => `--${k}:${v}`).join(';');

// ───────── kleine Symbole im SF-Stil ─────────
const ic = {
  zurueck: '<path d="M14.5 5 7.5 12l7 7" stroke-width="2.2"/>',
  mehr: '<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  neu: '<path d="M13.5 4.5H6.8A2.3 2.3 0 0 0 4.5 6.8v10.4a2.3 2.3 0 0 0 2.3 2.3h10.4a2.3 2.3 0 0 0 2.3-2.3v-6.7"/><path d="m18.2 3.8 2 2-8 8-2.8.8.8-2.8Z"/>',
  glocke: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5Z"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0"/>',
  zahnrad: '<circle cx="12" cy="12" r="2.6"/><path d="M10.4 3.6h3.2l.5 2.3 1.7.9 2.2-.8 1.6 2.7-1.7 1.6v2l1.7 1.6-1.6 2.7-2.2-.8-1.7.9-.5 2.3h-3.2l-.5-2.3-1.7-.9-2.2.8-1.6-2.7 1.7-1.6v-2L4.4 8.7 6 6l2.2.8 1.7-.9Z"/>',
  haus: '<path d="M4.5 10.5 12 4.5l7.5 6V19a1 1 0 0 1-1 1h-4.2v-5.2H9.7V20H5.5a1 1 0 0 1-1-1Z"/>',
  ablage: '<path d="M4.5 13.5 6.8 6.2A1.5 1.5 0 0 1 8.2 5.2h7.6a1.5 1.5 0 0 1 1.4 1l2.3 7.3V18a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 18Z"/><path d="M4.5 13.5h4.2l1 2h4.6l1-2h4.2"/>',
  blasen: '<path d="M3.8 11.2c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2-3.1 6.2-7 6.2c-.9 0-1.8-.1-2.6-.4L4.6 18.6l1-3A6 6 0 0 1 3.8 11.2Z"/>',
  balken: '<path d="M6 19.5v-6M12 19.5V5M18 19.5v-9.5" stroke-width="3"/>',
  uhr: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  kamera: '<path d="M4.5 8.5h3l1.5-2h6l1.5 2h3v10h-15Z"/><circle cx="12" cy="13" r="3"/>',
  mikro: '<rect x="9.5" y="3.5" width="5" height="10" rx="2.5"/><path d="M6.5 11a5.5 5.5 0 0 0 11 0M12 16.5v3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  telefon: '<path d="M6.5 4.5h3l1.5 4-2 1.2a10 10 0 0 0 5.3 5.3l1.2-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A15 15 0 0 1 5 6.1 1.5 1.5 0 0 1 6.5 4.5Z"/>',
  haken: '<path d="m5 12.5 4 4 10-10"/>',
  doppelhaken: '<path d="m2.5 12.5 4 4 8.5-8.5M11 16.5l8.5-8.5"/>',
  pfeil: '<path d="m7 10 5 5 5-5"/>',
  kalender: '<rect x="4.5" y="5.5" width="15" height="14" rx="2"/><path d="M4.5 9.5h15M8.5 3.5v4M15.5 3.5v4"/>',
  stern: '<path d="m12 4.5 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7Z"/>',
  funkeln: '<path d="M12 3.5c.6 3.8 2.7 5.9 6.5 6.5-3.8.6-5.9 2.7-6.5 6.5-.6-3.8-2.7-5.9-6.5-6.5 3.8-.6 5.9-2.7 6.5-6.5Z"/>',
  tropfen: '<path d="M12 4c3 4.4 5 7.2 5 9.8a5 5 0 0 1-10 0C7 11.2 9 8.4 12 4Z"/>',
  lupe: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/>',
};
const i = (n, s = 22, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[n]}</svg>`;

// ───────── Beispieldaten (wie DemoData.swift, Studio „Black Rose Tattoo“, alles erfunden) ─────────
const chats = [
  { name: 'Nina Fischer', motiv: 'Rosenranke', stelle: 'Knöchel', groesse: '10 cm', prev: 'Super, danke 🙏', unread: 2, wartet: '3 Std.', dringend: true, stufe: 'Kontaktiert' },
  { name: 'Tom Krüger', motiv: 'Motte, Fineline', stelle: 'Brustbein', groesse: '12 cm', prev: ['kamera', 'Foto'], unread: 1, wartet: '2 Std.', dringend: true, stufe: 'Kontaktiert' },
  { name: 'Emma Klein', motiv: 'Sonne & Mond', stelle: 'Unterarm', groesse: '10 cm', prev: ['mikro', 'Sprachnachricht · 0:14'], unread: 3, wartet: '46 Min.' },
  { name: 'Sarah Brandt', motiv: 'Kompass', stelle: 'Oberarm außen', groesse: '10 cm', prev: 'Ja gern! Habt ihr im Dezember noch was frei? Am liebsten samstags.', unread: 1, wartet: '25 Min.', stufe: 'Kontaktiert', wer: 'Jonas' },
  { name: '+49 151 2345 6790', prev: 'Hallo, habt ihr noch Termine frei?', unread: 1, wartet: '11 Min.' },
  { name: 'Lisa Meier', motiv: 'Rose mit Schriftzug', stelle: 'Unterarm', groesse: 'ca. 15 cm', prev: 'Du: Top, bist eingetragen. Bis dann!', zeit: 'Gestern', stufe: 'Beratung', wer: 'Jonas' },
  { name: 'Kevin Schulz', motiv: 'Mandala', stelle: 'Schulter', groesse: '20 cm', prev: 'Freu mich! Bis Dienstag.', zeit: 'Gestern', stufe: 'Gebucht' },
  { name: 'Sophie Neumann', motiv: 'Cover-up Tribal', stelle: 'Unterer Rücken', groesse: '25 cm', prev: 'Bis später 👋', zeit: 'Mo.' },
  { name: 'Paul Richter', motiv: 'Ärmel Japanisch', stelle: 'Arm', groesse: 'ganzer Arm', prev: 'Ted: Danke! Wir melden uns morgen mit Terminen.', zeit: 'Mo.' },
];
const zettel = (c) => [c.motiv, c.stelle, c.groesse].filter(Boolean).join(' · ');
const vorschau = (p) => Array.isArray(p) ? `<span class="pi">${i(p[0], 15, 1.9)}</span>${p[1]}` : p;

// ───────── Bausteine ─────────
const statusbar = (zeit = '12:41') => `<div class="sb"><span class="uhrzeit">${zeit}</span><span class="insel"></span><span class="sbr">
  <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0Zm-4.6-4.7a6.5 6.5 0 0 1 9.2 0l-1.5 1.5a4.4 4.4 0 0 0-6.2 0ZM1 4.4a9.9 9.9 0 0 1 14 0l-1.5 1.5a7.8 7.8 0 0 0-11 0Z" fill="currentColor"/></svg>
  <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2.5" y="2.5" width="19" height="8" rx="2" fill="currentColor"/><path d="M25 4.5v4a2 2 0 0 0 0-4Z" fill="currentColor" opacity=".45"/></svg></span></div>`;
const rund = (n, label) => `<span class="rund" aria-label="${label}">${i(n, 21)}</span>`;
const tabbar = (aktiv, badge = 5) => {
  const tabs = [['heute', 'Heute', 'haus'], ['anfragen', 'Anfragen', 'ablage'], ['chats', 'Chats', 'blasen'], ['monat', 'Monat', 'balken']];
  return `<nav class="tabs">${tabs.map(([k, l, s]) => `<span class="tab ${k === aktiv ? 'an' : ''}">${i(s, 24, k === aktiv ? 2.1 : 1.8)}${k === 'chats' && badge ? `<b class="tb">${badge}</b>` : ''}<em>${l}</em></span>`).join('')}</nav><div class="home"></div>`;
};
const beispiel = `<span class="beispiel">Beispieldaten</span>`;

// Chat-Zeile: Variante A (kein Symbol) oder B (Motiv-Piktogramm)
function zeile(c, variante) {
  const p = piktoFuer(c.motiv);
  const links = variante === 'B'
    ? `<span class="motiv ${p ? '' : c.motiv ? 'frei' : 'offen'}" title="${c.motiv ?? 'Motiv offen'}">${p ? svg(p, 26) : c.motiv ? svg2('tropfen') : ''}</span>`
    : '';
  const rechts = c.wartet
    ? `<span class="warte ${c.dringend ? 'dr' : ''}">${i('uhr', 14, 2.2)}${c.wartet}</span>`
    : `<span class="zeit">${c.zeit}</span>`;
  const z = zettel(c);
  return `<div class="zeile ${variante}">${links}<div class="zk">
    <div class="z1"><span class="name ${c.unread ? 'fett' : ''}">${c.name}</span>${rechts}</div>
    <div class="z2">${z ? `<span class="zettel">${z}</span>` : `<span class="zettel leer">Motiv noch offen</span>`}${c.stufe ? `<span class="stufe s-${c.stufe}">${c.stufe}</span>` : ''}</div>
    <div class="z3"><span class="prev ${c.unread ? 'ungelesen' : ''}">${vorschau(c.prev)}</span>${c.unread ? `<b class="zahl">${c.unread}</b>` : c.wer ? `<span class="wer">${c.wer}</span>` : ''}</div>
  </div></div>`;
}
const svg2 = (n) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ic[n]}</svg>`;

// ───────── Bildschirme ─────────
function start(stil, fortschritt = 0.62) {
  const lang = 300;
  const strich = `<svg class="nadel" viewBox="0 0 300 18" width="300" height="18" fill="none"><path d="M2 11c40-5 78-6 118-4s92 4 132 0 30-3 46-4" stroke="var(--rot)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${lang}" stroke-dashoffset="${(lang * (1 - fortschritt)).toFixed(1)}"/></svg>`;
  if (stil === 'buch') {
    return `<div class="splash buch-s">${statusbar('12:41')}
      <div class="sp-mitte"><div class="wort"><span>Tattoo</span><span class="r">Leadz</span></div>${strich}</div>
      <div class="sp-unten"><span class="sp-studio">Black Rose Tattoo</span><span class="sp-lade">${fortschritt >= 1 ? 'Bereit' : 'Postfach wird geöffnet'}</span></div><div class="home"></div></div>`;
  }
  const breite = Math.round(354 * fortschritt);
  return `<div class="splash tinte-s">${statusbar('12:41')}
    <div class="ts-oben"><span class="sp-studio">Black Rose Tattoo</span></div>
    <div class="ts-wort"><span>Tattoo</span><span>Leadz</span></div>
    <div class="ts-linie"><span class="ts-spur" style="width:${breite}px"></span><span class="ts-punkt" style="left:${breite}px"></span></div>
    <div class="ts-unten"><span class="sp-lade">${fortschritt >= 1 ? 'Bereit' : 'Postfach wird geöffnet'}</span></div><div class="home"></div></div>`;
}

function chatsListe(variante) {
  return `<div class="bild">${statusbar()}
    <div class="leiste">${beispiel}<span class="rechts">${rund('mehr', 'Mehr')}${rund('neu', 'Neue Nachricht')}</span></div>
    <div class="kopf"><button class="studio">Black Rose Tattoo ${i('pfeil', 14, 2.4)}</button><h1>Chats</h1></div>
    <div class="reiter"><span class="an">Offen <b>5</b></span><span>Mir</span><span>Nicht zugewiesen</span><span>Erledigt</span></div>
    <div class="liste">${chats.map((c) => zeile(c, variante)).join('')}</div>
    ${tabbar('chats')}</div>`;
}

function heute() {
  const warte = chats.filter((c) => c.wartet).slice(0, 4);
  const ted = { 'Nina Fischer': 'will mit dem Artist sprechen', 'Tom Krüger': 'hat Fotos geschickt, braucht deinen Entwurf', 'Emma Klein': 'Sprachnachricht, 0:14', 'Sarah Brandt': 'fragt nach einem Samstag im Dezember' };
  return `<div class="bild">${statusbar()}
    <div class="leiste">${beispiel}<span class="rechts">${rund('glocke', 'Mitteilungen')}${rund('zahnrad', 'Einstellungen')}</span></div>
    <div class="kopf"><span class="datum">Dienstag, 24. November</span><h1>Heute</h1></div>
    <section class="naechstes">
      <div class="n-zeit"><b>14:00</b><span>in 1 Std. 19 Min.</span></div>
      <div class="n-text"><span class="n-art">Beratung</span><b>Lisa Meier</b><span class="n-z">Rose mit Schriftzug · Unterarm</span></div>
    </section>
    <h2 class="abschnitt">Wartet auf dich <span class="anz">4</span><a>Alle</a></h2>
    <div class="liste kurz">${warte.map((c) => `<div class="zeile A"><div class="zk">
        <div class="z1"><span class="name fett">${c.name}</span><span class="warte ${c.dringend ? 'dr' : ''}">${i('uhr', 14, 2.2)}${c.wartet}</span></div>
        <div class="z2"><span class="zettel">${zettel(c)}</span></div>
        <div class="z3"><span class="prev ted">${i('funkeln', 13, 2)}<span>Ted: ${ted[c.name]}</span></span></div></div></div>`).join('')}</div>
    <h2 class="abschnitt">Danach</h2>
    <div class="buchseite">
      <div class="eintrag"><span class="uz">16:30</span><span class="et"><b>Kevin Schulz</b> · Termin, Mandala Schulter</span><span class="ok">Gebucht</span></div>
      <div class="eintrag"><span class="uz">Morgen</span><span class="et">1 Beratung, 2 Termine</span></div>
    </div>
    ${tabbar('heute')}</div>`;
}

function chat() {
  return `<div class="bild chatbild">${statusbar()}
    <div class="leiste chatleiste">${rund('zurueck', 'Zurück')}<div class="cl-mitte"><b>Lisa Meier</b><span>WhatsApp</span></div><span class="rechts"><span class="stufenknopf">Beratung ${i('pfeil', 13, 2.4)}</span>${rund('mehr', 'Mehr')}</span></div>
    <div class="laufzettel">
      <div><span>Motiv</span><b>Rose mit Schriftzug</b></div><div><span>Stelle</span><b>Unterarm</b></div><div><span>Größe</span><b>ca. 15 cm</b></div><div><span>Budget</span><b>300 €</b></div>
    </div>
    <div class="fenster"><span>${i('uhr', 14, 2.2)} Noch 18 Std. frei antworten</span><a>${i('telefon', 15, 2)} Anrufen</a><i style="width:75%"></i></div>
    <div class="verlauf">
      <div class="tag">Gestern</div>
      <div class="msg ein"><p>Hi! Rose mit dem Namen meiner Oma, Unterarm, 15 cm. Was kostet das?</p><time>18:10</time></div>
      <div class="msg aus"><span class="von">${i('funkeln', 12, 2)} Ted · KI</span><p>Hey Lisa, schöne Idee! Den Preis klärt Jonas in der Gratis-Beratung. Passt dir morgen um 14 Uhr?</p><time>18:12 ${i('doppelhaken', 15, 2)}</time></div>
      <div class="msg ein"><p>Ja, passt super!</p><time>18:40</time></div>
      <div class="system">${i('kalender', 14, 2)} Beratung am Di. 24. Nov. um 14 Uhr, aus dem Chat erkannt</div>
      <div class="msg aus"><span class="von">Jonas Wolff</span><p>Top, bist eingetragen. Bis dann!</p><time>18:58 ${i('doppelhaken', 15, 2)}</time></div>
      <div class="msg notiz"><span class="von">Notiz · Jonas Wolff</span><p>Oma hieß Margarete. Schrift schlicht, keine Schnörkel.</p><time>19:04</time></div>
    </div>
    <div class="fuss"><button class="zweit">${i('kalender', 17, 2)} Als gebucht markieren</button>
      <div class="eingabe">${rund('plus', 'Anhang')}<span class="feld">Nachricht</span>${rund('mikro', 'Sprachnachricht')}</div></div>
    <div class="home"></div></div>`;
}

// ───────── Stil ─────────
const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#888;font-family:system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.handy{width:402px;height:874px;position:relative;overflow:hidden;background:var(--grund);color:var(--text)}
.sb{height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 30px 0 50px;font:600 17px/1 system-ui;position:relative;z-index:5}
.insel{position:absolute;left:50%;top:11px;width:124px;height:36px;border-radius:20px;background:#000;transform:translateX(-50%)}
.sbr{display:flex;gap:6px;align-items:center}
.home{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:144px;height:5px;border-radius:3px;background:var(--text);z-index:9}
.leiste{height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
.rechts{display:flex;gap:10px;align-items:center}
.rund{width:44px;height:44px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center;background:var(--glas);border:.5px solid var(--glasRand);backdrop-filter:blur(18px);box-shadow:0 2px 10px rgba(0,0,0,.06);color:var(--text)}
.beispiel{font:600 13px/1 system-ui;color:var(--leise);padding:10px 13px;border-radius:20px;background:var(--glas);border:.5px solid var(--glasRand)}
.kopf{padding:6px 16px 10px}
.kopf h1{font:400 44px/1.02 Anton;text-transform:uppercase;letter-spacing:.012em}
.studio{all:unset;display:inline-flex;gap:5px;align-items:center;font:600 15px/1 system-ui;color:var(--leise);min-height:28px}
.datum{display:flex;gap:10px;align-items:center;font:600 13px/1.2 system-ui;letter-spacing:.14em;text-transform:uppercase;color:var(--rot);min-height:24px}
.datum:before{content:"";width:22px;height:1.5px;background:currentColor}
.reiter{display:flex;gap:22px;padding:4px 16px 0;border-bottom:.5px solid var(--linie);font:500 15px/1 system-ui;color:var(--leise);white-space:nowrap;overflow:hidden}
.reiter span{padding:10px 0 12px;position:relative}
.reiter .an{color:var(--text);font-weight:650}
.reiter .an:after{content:"";position:absolute;left:0;right:0;bottom:-.5px;height:2.5px;border-radius:2px;background:var(--rot)}
.reiter b{font-weight:650;color:var(--rot);margin-left:3px}
.liste{padding-bottom:120px}
.zeile{display:flex;gap:12px;padding:13px 16px 13px;position:relative}
.zeile:after{content:"";position:absolute;bottom:0;right:0;left:16px;border-bottom:.5px solid var(--linie)}
.zeile.B:after{left:72px}
.zk{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.z1,.z2,.z3{display:flex;align-items:baseline;gap:8px;min-width:0}
.name{font:600 17px/1.25 system-ui;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.name.fett{font-weight:700}
.zeit{font:400 15px/1 system-ui;color:var(--leise);font-variant-numeric:tabular-nums}
.warte{display:inline-flex;gap:4px;align-items:center;font:650 14px/1 system-ui;color:var(--warn);font-variant-numeric:tabular-nums;white-space:nowrap}
.warte.dr{color:var(--rot)}
.zettel{font:500 13.5px/1.3 system-ui;color:var(--leise);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.005em}
.zettel.leer{font-style:italic;color:var(--leise2)}
.stufe{font:600 12.5px/1 system-ui;color:var(--leise);border:1px solid var(--rand);border-radius:6px;padding:3px 6px;white-space:nowrap}
.stufe.s-Gebucht{color:var(--ok);border-color:var(--ok)}
.prev{font:400 15px/1.3 system-ui;color:var(--leise);flex:1;min-width:0;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.prev.ungelesen{color:var(--text)}
.prev .pi{display:inline-block;vertical-align:-2px;margin-right:4px}
.prev.ted{display:flex;gap:5px;align-items:center;font-size:14.5px}
.prev.ted svg{flex:none;color:var(--leise)}
.zahl{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--knopf);color:#fff;font:700 13px/22px system-ui;text-align:center}
.wer{font:500 13px/1 system-ui;color:var(--leise2)}
.motiv{width:44px;height:44px;flex:none;border-radius:50%;border:1.2px solid var(--rand);display:flex;align-items:center;justify-content:center;color:var(--text);margin-top:2px;background:var(--karte)}
.motiv.frei{color:var(--leise)}
.motiv.offen{border-style:dashed;background:none}
.tabs{position:absolute;left:20px;right:20px;bottom:24px;height:64px;border-radius:32px;background:var(--glas);border:.5px solid var(--glasRand);backdrop-filter:blur(20px) saturate(1.4);box-shadow:0 8px 30px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:space-around;padding:0 6px;z-index:8}
.tab{flex:1;height:54px;border-radius:27px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--text);position:relative}
.tab em{font:600 10.5px/1 system-ui;font-style:normal}
.tab.an{background:var(--chip);color:var(--rot)}
.tb{position:absolute;top:3px;left:calc(50% + 6px);min-width:19px;height:19px;border-radius:10px;background:var(--knopf);color:#fff;font:700 12px/19px system-ui;text-align:center;padding:0 5px}
/* Heute */
.naechstes{margin:6px 16px 4px;display:flex;gap:16px;padding:16px;border-radius:20px;background:var(--karte);border:.5px solid var(--linie)}
.n-zeit{display:flex;flex-direction:column;gap:4px;padding-right:16px;border-right:1.5px solid var(--rot)}
.n-zeit b{font:400 34px/1 Anton;letter-spacing:.01em}
.n-zeit span{font:500 13px/1.2 system-ui;color:var(--leise);white-space:nowrap}
.n-text{display:flex;flex-direction:column;gap:3px;justify-content:center}
.n-art{font:650 12.5px/1 system-ui;letter-spacing:.12em;text-transform:uppercase;color:var(--rot)}
.n-text b{font:700 18px/1.2 system-ui}
.n-z{font:400 15px/1.3 system-ui;color:var(--leise)}
.abschnitt{display:flex;align-items:baseline;gap:8px;padding:22px 16px 6px;font:700 21px/1.2 system-ui}
.abschnitt .anz{color:var(--rot)}
.abschnitt a{margin-left:auto;font:600 16px/1 system-ui;color:var(--rot)}
.liste.kurz{padding-bottom:0}
.buchseite{margin:4px 16px 130px;border-top:.5px solid var(--linie)}
.eintrag{display:flex;gap:14px;align-items:baseline;padding:13px 0;border-bottom:.5px solid var(--linie);font:400 16px/1.3 system-ui}
.uz{width:62px;font:400 19px/1 Anton;letter-spacing:.02em;color:var(--leise)}
.et{flex:1;color:var(--text)}
.ok{font:600 13px/1 system-ui;color:var(--ok)}
/* Chat */
.chatleiste{gap:10px}
.cl-mitte{flex:1;display:flex;flex-direction:column;gap:2px}
.cl-mitte b{font:700 17px/1.2 system-ui}
.cl-mitte span{font:400 13px/1 system-ui;color:var(--leise)}
.stufenknopf{display:inline-flex;gap:4px;align-items:center;height:44px;padding:0 14px;border-radius:22px;background:var(--glas);border:.5px solid var(--glasRand);font:600 15px/1 system-ui;color:var(--text)}
.laufzettel{margin:6px 16px 0;display:grid;grid-template-columns:1.45fr 1fr .9fr .8fr;border:1.2px solid var(--rand);border-radius:12px;background:var(--karte);overflow:hidden}
.laufzettel div{padding:9px 10px 10px;display:flex;flex-direction:column;gap:3px;border-left:1px dashed var(--rand);min-width:0}
.laufzettel div:first-child{border-left:0}
.laufzettel span{font:650 11.5px/1 system-ui;letter-spacing:.12em;text-transform:uppercase;color:var(--rot)}
.laufzettel b{font:600 14px/1.25 system-ui}
.fenster{position:relative;margin:10px 16px 0;display:flex;justify-content:space-between;align-items:center;font:500 14px/1 system-ui;color:var(--leise);padding-bottom:9px}
.fenster span,.fenster a{display:inline-flex;gap:5px;align-items:center}
.fenster a{color:var(--rot);font-weight:600;min-height:32px}
.fenster i{position:absolute;left:0;bottom:0;height:2px;background:var(--ok);border-radius:1px}
.fenster:before{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--linie)}
.verlauf{position:absolute;left:0;right:0;top:236px;bottom:156px;overflow:hidden;justify-content:flex-end;padding:8px 16px 10px;display:flex;flex-direction:column;gap:8px;background-image:repeating-linear-gradient(to bottom,transparent 0 31px,var(--liniert) 31px 32px)}
.tag{align-self:center;font:600 13px/1 system-ui;color:var(--leise);padding:6px 0}
.msg{max-width:80%;padding:9px 12px 7px;border-radius:18px;font:400 16.5px/1.35 system-ui;display:flex;flex-direction:column;gap:3px}
.msg time{align-self:flex-end;font:400 12.5px/1 system-ui;display:inline-flex;gap:3px;align-items:center;font-variant-numeric:tabular-nums}
.msg .von{font:650 13px/1.2 system-ui;display:inline-flex;gap:4px;align-items:center}
.ein{align-self:flex-start;background:var(--blaseEin);border:.5px solid var(--linie);border-bottom-left-radius:6px}
.ein time{color:var(--leise)}
.aus{align-self:flex-end;background:var(--blaseAus);color:var(--aufBlaseAus);border-bottom-right-radius:6px}
.aus time,.aus .von{color:var(--aufBlaseAusLeise)}
.notiz{align-self:flex-end;background:var(--notiz);color:var(--notizText);border-radius:6px 18px 18px 18px;max-width:84%}
.notiz time,.notiz .von{color:var(--notizText)}
.system{align-self:center;display:inline-flex;gap:6px;align-items:center;font:500 13.5px/1.3 system-ui;color:var(--leise);padding:4px 0}
.fuss{position:absolute;left:0;right:0;bottom:0;padding:10px 16px 34px;background:var(--grund);border-top:.5px solid var(--linie);display:flex;flex-direction:column;gap:10px;z-index:6}
.zweit{all:unset;display:flex;gap:7px;align-items:center;justify-content:center;height:46px;border-radius:23px;border:1.5px solid var(--text);font:650 16px/1 system-ui;color:var(--text)}
.eingabe{display:flex;gap:10px;align-items:center}
.feld{flex:1;height:44px;border-radius:22px;border:1px solid var(--rand);display:flex;align-items:center;padding:0 16px;font:400 17px/1 system-ui;color:var(--leise)}
/* Start */
.splash{height:100%;position:relative}
.buch-s{background:var(--grund);background-image:repeating-linear-gradient(to bottom,transparent 0 35px,var(--liniert) 35px 36px)}
.buch-s:before{content:"";position:absolute;top:0;bottom:0;left:46px;width:1px;background:var(--rot);opacity:.35}
.sp-mitte{position:absolute;left:64px;top:300px}
.wort{display:flex;flex-direction:column;font:400 86px/.94 Anton;text-transform:uppercase;letter-spacing:.006em}
.wort .r{color:var(--rot)}
.nadel{margin-top:14px;margin-left:-2px}
.sp-unten{position:absolute;left:64px;right:24px;bottom:72px;display:flex;flex-direction:column;gap:6px}
.sp-studio{font:700 17px/1.2 system-ui}
.sp-lade{font:500 15px/1.2 system-ui;color:var(--leise)}
.tinte-s{background:var(--grund)}
.handy:has(.blatt){height:auto}
.blatt{display:grid;grid-template-columns:repeat(3,1fr);gap:18px 8px;padding:24px 16px}
.pk{display:flex;flex-direction:column;align-items:center;gap:8px}
.pk em{font:500 13px/1.2 system-ui;font-style:normal;color:var(--leise);text-align:center}
.motiv.gross{width:72px;height:72px;border-width:1.5px}
.ts-oben{position:absolute;top:84px;left:24px}
.ts-oben .sp-studio{font:650 13px/1 system-ui;letter-spacing:.16em;text-transform:uppercase;color:var(--leise)}
.ts-wort{position:absolute;left:20px;bottom:208px;display:flex;flex-direction:column;font:400 118px/.9 Anton;text-transform:uppercase;letter-spacing:-.005em}
.ts-linie{position:absolute;left:24px;right:24px;bottom:166px;height:12px}
.ts-linie:before{content:"";position:absolute;left:0;right:0;top:5px;height:1px;background:var(--linie)}
.ts-spur{position:absolute;left:0;top:4px;height:3px;border-radius:2px;background:var(--rot)}
.ts-punkt{position:absolute;top:0;width:11px;height:11px;margin-left:-5px;border-radius:50%;background:var(--rot);box-shadow:0 0 0 5px rgba(255,66,85,.18)}
.ts-unten{position:absolute;left:24px;bottom:120px}
`;

// ───────── Ist-Zustand vs. Entwürfe: welche Bilder ─────────
const bilder = [
  ['E1-buch-01-start', 'buch', start('buch', 0.62)],
  ['E1-buch-02-heute', 'buch', heute()],
  ['E1-buch-03-chats-A-ohne-symbol', 'buch', chatsListe('A')],
  ['E1-buch-04-chats-B-motiv', 'buch', chatsListe('B')],
  ['E1-buch-05-chat', 'buch', chat()],
  ['E1-buch-06-chats-B-dunkel', 'buchDunkel', chatsListe('B')],
  ['E1-buch-07-chat-dunkel', 'buchDunkel', chat()],
  ['E1-buch-08-start-dunkel', 'buchDunkel', start('buch', 0.62)],
  ['E2-tinte-01-start', 'tinte', start('tinte', 0.62)],
  ['E2-tinte-02-heute', 'tinte', heute()],
  ['E2-tinte-03-chats-A-ohne-symbol', 'tinte', chatsListe('A')],
  ['E2-tinte-04-chats-B-motiv', 'tinte', chatsListe('B')],
  ['E2-tinte-05-chat', 'tinte', chat()],
  ['E2-tinte-06-chats-A-hell', 'tinteHell', chatsListe('A')],
  ['E2-tinte-07-chat-hell', 'tinteHell', chat()],
  // Start-Ablauf (3 Momente der Linie)
  ['E1-buch-start-a', 'buch', start('buch', 0.08)],
  ['E1-buch-start-c', 'buch', start('buch', 1)],
  ['E2-tinte-start-a', 'tinte', start('tinte', 0.08)],
  ['E2-tinte-start-c', 'tinte', start('tinte', 1)],
];

const namen = { rose: 'Rose', motte: 'Motte, Falter', sonneMond: 'Sonne & Mond', kompass: 'Kompass', mandala: 'Mandala', schrift: 'Schriftzug', wolf: 'Wolf, Hund', anker: 'Anker, Schiff', blume: 'Blume, Strauß', welle: 'Japanisch, Welle' };
const blatt = (th) => `<div class="blatt">${Object.keys(PIKTO).map((k) => `<div class="pk"><span class="motiv gross">${svg(k, 40)}</span><span class="motiv">${svg(k, 26)}</span><em>${namen[k]}</em></div>`).join('')}
  <div class="pk"><span class="motiv gross frei">${svg2('tropfen').replace(/20/g, '36')}</span><span class="motiv frei">${svg2('tropfen')}</span><em>Anderes Motiv</em></div>
  <div class="pk"><span class="motiv gross offen"></span><span class="motiv offen"></span><em>Motiv noch offen</em></div></div>`;
bilder.push(['E0-piktogramme-hell', 'buch', blatt()], ['E0-piktogramme-dunkel', 'tinte', blatt()]);
const html = `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${bilder.map(([id, th, inhalt]) => `<div class="handy ${th}" id="${id}" style="${vars(T[th])}">${inhalt}</div>`).join('')}</body>`;
writeFileSync(join(hier, 'entwuerfe.html'), html);

const browser = await chromium.launch();
const seite = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 });
await seite.goto(pathToFileURL(join(hier, 'entwuerfe.html')).href);
await seite.evaluate(() => document.fonts.ready);
for (const [id] of bilder) {
  await seite.locator(`#${id}`).screenshot({ path: join(OUT, `${id}.png`) });
}
await browser.close();
console.log(`${bilder.length} Bilder in ${OUT}`);

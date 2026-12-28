// Fassung 2 (24.11.2026, nach Domenic: „spiegelt nicht unser Logo“, „Notizbuch ja, aber mehr Papier mit Linien“, „Symbole nicht schlecht“).
// Idee: Die App ist ein Notizbuch des Studios. Außen der schwarze Einband mit dem echten Gold-Logo (Startbildschirm),
// innen liniertes Papier mit Rand. Gold aus dem Logo ist die Leitfarbe, Rot nur noch für „dringend“.
// Aufruf: node content/tattooleadz/app-design-2026-11/bau-v2.mjs
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { svg, piktoFuer } from './piktogramme.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(process.env.HOME, 'Marketing-Maschine', 'package.json'));
const { chromium } = require('playwright');
const ANTON = pathToFileURL(join(hier, '../../../apps/tattooleadz-ios/TattooLeadz/Resources/Fonts/Anton.ttf')).href;
const LOGO = pathToFileURL(join(process.env.HOME, 'Marketing-Maschine/sites/tattooleadz-de/tllogooh.png')).href; // Gold-Logo, freigestellt
const OUT = join(hier, 'bilder-v2');
mkdirSync(OUT, { recursive: true });

const RASTER = 26; // Linienabstand in pt
const T = {
  heft: { papier: '#F5F0E4', blatt: '#FFFDF7', text: '#15111A', leise: '#5C534C', leise2: '#6E655D', gold: '#E9B62F', aufGold: '#15111A', goldText: '#7A5600',
    rot: '#B10E25', warn: '#9A4A00', ok: '#1B6B3A', linie: 'rgba(110,140,170,.34)', rand: 'rgba(214,160,30,.75)', strich: '#8F8478', hair: 'rgba(21,17,26,.12)',
    aus: '#15111A', aufAus: '#F5F0E4', aufAusLeise: '#E9B62F', postit: '#FCE88A', aufPostit: '#4A3A00', glas: 'rgba(255,253,247,.8)', glasRand: 'rgba(21,17,26,.1)', marker: 'rgba(233,182,47,.55)', korn: '.07' },
  nacht: { papier: '#141216', blatt: '#1E1B21', text: '#F1EBE0', leise: '#AFA69A', leise2: '#9A9084', gold: '#E9B62F', aufGold: '#15111A', goldText: '#E9B62F',
    rot: '#FF5468', warn: '#F2A33A', ok: '#4FCB7E', linie: 'rgba(241,235,224,.085)', rand: 'rgba(233,182,47,.55)', strich: '#7A7078', hair: 'rgba(241,235,224,.12)',
    aus: '#E9B62F', aufAus: '#15111A', aufAusLeise: '#4A3A00', postit: '#3A3216', aufPostit: '#FFE08A', glas: 'rgba(30,27,33,.8)', glasRand: 'rgba(241,235,224,.12)', marker: 'rgba(233,182,47,.38)', korn: '.05' },
};
const vars = (t) => Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(';');
const KORN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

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
  doppelhaken: '<path d="m2.5 12.5 4 4 8.5-8.5M11 16.5l8.5-8.5"/>',
  pfeil: '<path d="m7 10 5 5 5-5"/>',
  kalender: '<rect x="4.5" y="5.5" width="15" height="14" rx="2"/><path d="M4.5 9.5h15M8.5 3.5v4M15.5 3.5v4"/>',
  funkeln: '<path d="M12 3.5c.6 3.8 2.7 5.9 6.5 6.5-3.8.6-5.9 2.7-6.5 6.5-.6-3.8-2.7-5.9-6.5-6.5 3.8-.6 5.9-2.7 6.5-6.5Z"/>',
  tropfen: '<path d="M12 4c3 4.4 5 7.2 5 9.8a5 5 0 0 1-10 0C7 11.2 9 8.4 12 4Z"/>',
};
const i = (n, s = 22, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[n]}</svg>`;

const chats = [
  { name: 'Nina Fischer', motiv: 'Rosenranke', stelle: 'Knöchel', groesse: '10 cm', prev: 'Super, danke 🙏', unread: 2, wartet: '3 Std.', dringend: true, stufe: 'Kontaktiert', ted: 'will mit dem Artist sprechen' },
  { name: 'Tom Krüger', motiv: 'Motte, Fineline', stelle: 'Brustbein', groesse: '12 cm', prev: ['kamera', 'Foto'], unread: 1, wartet: '2 Std.', dringend: true, stufe: 'Kontaktiert', ted: 'hat Fotos geschickt, braucht deinen Entwurf' },
  { name: 'Emma Klein', motiv: 'Sonne & Mond', stelle: 'Unterarm', groesse: '10 cm', prev: ['mikro', 'Sprachnachricht · 0:14'], unread: 3, wartet: '46 Min.', ted: 'Sprachnachricht, 0:14' },
  { name: 'Sarah Brandt', motiv: 'Kompass', stelle: 'Oberarm außen', groesse: '10 cm', prev: 'Ja gern! Habt ihr im Dezember noch was frei? Am liebsten samstags.', unread: 1, wartet: '25 Min.', stufe: 'Kontaktiert', wer: 'Jonas', ted: 'fragt nach einem Samstag im Dezember' },
  { name: '+49 151 2345 6790', prev: 'Hallo, habt ihr noch Termine frei?', unread: 1, wartet: '11 Min.' },
  { name: 'Lisa Meier', motiv: 'Rose mit Schriftzug', stelle: 'Unterarm', groesse: 'ca. 15 cm', prev: 'Du: Top, bist eingetragen. Bis dann!', zeit: 'Gestern', stufe: 'Beratung', wer: 'Jonas' },
  { name: 'Kevin Schulz', motiv: 'Mandala', stelle: 'Schulter', groesse: '20 cm', prev: 'Freu mich! Bis Dienstag.', zeit: 'Gestern', stufe: 'Gebucht' },
  { name: 'Sophie Neumann', motiv: 'Cover-up Tribal', stelle: 'Unterer Rücken', groesse: '25 cm', prev: 'Bis später 👋', zeit: 'Mo.' },
];
const zettel = (c) => [c.motiv, c.stelle, c.groesse].filter(Boolean).join(' · ');
const vorschau = (p) => Array.isArray(p) ? `<span class="pi">${i(p[0], 15, 1.9)}</span>${p[1]}` : p;
const symbol = (c) => {
  const p = piktoFuer(c.motiv);
  return `<span class="motiv ${p ? '' : c.motiv ? 'frei' : 'offen'}">${p ? svg(p, 26) : c.motiv ? i('tropfen', 20, 1.6) : ''}</span>`;
};

const statusbar = (zeit = '12:41') => `<div class="sb"><span>${zeit}</span><span class="insel"></span><span class="sbr">
  <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0Zm-4.6-4.7a6.5 6.5 0 0 1 9.2 0l-1.5 1.5a4.4 4.4 0 0 0-6.2 0ZM1 4.4a9.9 9.9 0 0 1 14 0l-1.5 1.5a7.8 7.8 0 0 0-11 0Z" fill="currentColor"/></svg>
  <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2.5" y="2.5" width="19" height="8" rx="2" fill="currentColor"/><path d="M25 4.5v4a2 2 0 0 0 0-4Z" fill="currentColor" opacity=".45"/></svg></span></div>`;
const rund = (n, label) => `<span class="rund" aria-label="${label}">${i(n, 21)}</span>`;
const tabbar = (aktiv, badge = 5) => {
  const tabs = [['heute', 'Heute', 'haus'], ['uebersicht', 'Übersicht', 'ablage'], ['chats', 'Chats', 'blasen'], ['monat', 'Monat', 'balken']];
  return `<nav class="tabs">${tabs.map(([k, l, s]) => `<span class="tab ${k === aktiv ? 'an' : ''}">${i(s, 24, k === aktiv ? 2.1 : 1.8)}${k === 'chats' && badge ? `<b class="tb">${badge}</b>` : ''}<em>${l}</em></span>`).join('')}</nav><div class="home"></div>`;
};
const beispiel = `<span class="beispiel">Beispieldaten</span>`;
const seite = (inhalt) => `<div class="seite"><div class="rand"></div>${inhalt}</div>`;

// ───────── Einband (Start) ─────────
function einband(phase) {
  // phase: 'zu' (lädt, Bändchen kurz), 'laedt' (Bändchen lang), 'auf' (Einband klappt auf, Papier darunter)
  const band = phase === 'zu' ? 150 : 430;
  const deckel = `<div class="deckel ${phase === 'auf' ? 'klappt' : ''}">
      <div class="praegung"><img src="${LOGO}" alt="TattooLeadz"></div>
      <div class="etikett"><span>Black Rose Tattoo</span></div>
      <div class="baendchen" style="height:${band}px"></div>
    </div>`;
  return `<div class="startbild">${phase === 'auf' ? `<div class="innen">${seite('')}</div>` : ''}${deckel}${statusbar()}<div class="home hell"></div></div>`;
}

// ───────── Chats ─────────
function zeile(c) {
  const rechts = c.wartet ? `<span class="warte ${c.dringend ? 'dr' : ''}">${i('uhr', 14, 2.2)}${c.wartet}</span>` : `<span class="zeit">${c.zeit}</span>`;
  const z = zettel(c);
  return `<div class="zeile"><div class="randspalte">${symbol(c)}</div><div class="zk">
    <div class="zl"><span class="name ${c.unread ? 'fett' : ''}">${c.name}</span>${rechts}</div>
    <div class="zl"><span class="zettel ${z ? '' : 'leer'}">${z || 'Motiv noch offen'}</span>${c.stufe ? `<span class="stufe s-${c.stufe}">${c.stufe}</span>` : ''}</div>
    <div class="zl"><span class="prev ${c.unread ? 'ungelesen' : ''}">${vorschau(c.prev)}</span>${c.unread ? `<b class="zahl">${c.unread}</b>` : c.wer ? `<span class="wer">${c.wer}</span>` : ''}</div>
  </div></div>`;
}
function chatsListe() {
  return `<div class="bild">${seite(`${statusbar()}
    <div class="leiste">${beispiel}<span class="rechts">${rund('mehr', 'Mehr')}${rund('neu', 'Neue Nachricht')}</span></div>
    <div class="kopf"><button class="studio">Black Rose Tattoo ${i('pfeil', 14, 2.4)}</button><h1>Chats</h1></div>
    <div class="register"><span class="an">Offen 5</span><span>Mir</span><span>Nicht zugewiesen</span><span>Erledigt</span></div>
    <div class="liniert">${chats.map(zeile).join('')}</div>`)}
    ${tabbar('chats')}</div>`;
}

// ───────── Heute ─────────
function heute() {
  const warte = chats.filter((c) => c.wartet && c.ted);
  return `<div class="bild">${seite(`${statusbar()}
    <div class="leiste">${beispiel}<span class="rechts">${rund('glocke', 'Mitteilungen')}${rund('zahnrad', 'Einstellungen')}</span></div>
    <div class="kopf heutekopf"><h1>Heute</h1><span class="datumfeld"><em>Datum</em><b>Di. 24.11.</b></span></div>
    <div class="liniert">
      <h2 class="ab"><span class="mark">Als Nächstes</span></h2>
      <div class="zeile termin"><div class="randspalte zeitrand"><b>14:00</b></div><div class="zk">
        <div class="zl"><span class="name fett">Lisa Meier</span><span class="art">Beratung</span></div>
        <div class="zl"><span class="zettel">Rose mit Schriftzug · Unterarm</span></div>
        <div class="zl"><span class="prev">in 1 Std. 19 Min. · mit Jonas</span></div></div></div>
      <h2 class="ab"><span class="mark">Wartet auf dich</span><span class="anz">4</span><a>Alle</a></h2>
      ${warte.map((c) => `<div class="zeile"><div class="randspalte">${symbol(c)}</div><div class="zk">
        <div class="zl"><span class="name fett">${c.name}</span><span class="warte ${c.dringend ? 'dr' : ''}">${i('uhr', 14, 2.2)}${c.wartet}</span></div>
        <div class="zl"><span class="zettel">${zettel(c)}</span></div>
        <div class="zl"><span class="prev ted">${i('funkeln', 13, 2)}<span>Ted: ${c.ted}</span></span></div></div></div>`).join('')}
      <h2 class="ab"><span class="mark">Danach</span></h2>
      <div class="zeile kurz"><div class="randspalte zeitrand"><b>16:30</b></div><div class="zk"><div class="zl"><span class="name">Kevin Schulz · Mandala, Schulter</span><span class="stufe s-Gebucht">Gebucht</span></div></div></div>
    </div>`)}
    ${tabbar('heute')}</div>`;
}

// ───────── Chat ─────────
function chat() {
  return `<div class="bild">${seite(`${statusbar()}
    <div class="leiste chatleiste">${rund('zurueck', 'Zurück')}<div class="cl-mitte"><b>Lisa Meier</b><span>WhatsApp</span></div><span class="rechts"><span class="stufenknopf">Beratung ${i('pfeil', 13, 2.4)}</span>${rund('mehr', 'Mehr')}</span></div>
    <div class="steckbrief">${symbol(chats[5])}
      <div class="sb-felder"><div><span>Motiv</span><b>Rose mit Schriftzug</b></div><div><span>Stelle</span><b>Unterarm</b></div><div><span>Größe</span><b>ca. 15 cm</b></div><div><span>Budget</span><b>300 €</b></div></div>
    </div>
    <div class="fenster"><span>${i('uhr', 14, 2.2)} Noch 18 Std. frei antworten</span><a>${i('telefon', 15, 2)} Anrufen</a><i style="width:75%"></i></div>
    <div class="verlauf liniert">
      <div class="msg ein"><p>Ja gern! Rose mit dem Namen meiner Oma, Unterarm, 15 cm. Was kostet das?</p><time>18:10</time></div>
      <div class="msg aus"><span class="von">${i('funkeln', 12, 2)} Ted · KI</span><p>Hey Lisa, schöne Idee! Den Preis klärt Jonas in der Gratis-Beratung. Passt dir morgen um 14 Uhr?</p><time>18:12 ${i('doppelhaken', 15, 2)}</time></div>
      <div class="msg ein"><p>Ja, passt super!</p><time>18:40</time></div>
      <div class="system">${i('kalender', 14, 2)} Beratung am Di. 24. Nov. um 14 Uhr, aus dem Chat erkannt</div>
      <div class="msg aus"><span class="von">Jonas Wolff</span><p>Top, bist eingetragen. Bis dann!</p><time>18:58 ${i('doppelhaken', 15, 2)}</time></div>
      <div class="msg postit"><span class="von">Notiz · Jonas Wolff</span><p>Oma hieß Margarete. Schrift schlicht, keine Schnörkel.</p><time>19:04</time></div>
    </div>`)}
    <div class="fuss"><button class="haupt">${i('kalender', 17, 2)} Als gebucht markieren</button>
      <div class="eingabe">${rund('plus', 'Anhang')}<span class="feld">Nachricht</span>${rund('mikro', 'Sprachnachricht')}</div></div>
    <div class="home"></div></div>`;
}

// ───────── Übersicht (Reiter statt „Anfragen“, Domenic 24.11.) ─────────
const stufen = [['Neu', 4], ['Kontaktiert', 6], ['Beratung', 3], ['Gebucht', 5], ['Gestochen', 12], ['Verloren', 4]];
const kunden = [
  { name: 'Nina Fischer', motiv: 'Rosenranke', stelle: 'Knöchel', groesse: '10 cm', stufe: 'Kontaktiert', schritt: 'Antworten · wartet 3 Std.', dringend: true },
  { name: 'Lisa Meier', motiv: 'Rose mit Schriftzug', stelle: 'Unterarm', groesse: 'ca. 15 cm', stufe: 'Beratung', schritt: 'Beratung heute, 14:00 · Jonas' },
  { name: 'Kevin Schulz', motiv: 'Mandala', stelle: 'Schulter', groesse: '20 cm', stufe: 'Gebucht', schritt: 'Termin Di. 1. Dez., 11:00 · 650 €' },
  { name: 'Sarah Brandt', motiv: 'Kompass', stelle: 'Oberarm außen', groesse: '10 cm', stufe: 'Kontaktiert', schritt: 'Termin im Dezember anbieten' },
  { name: 'Emma Klein', motiv: 'Sonne & Mond', stelle: 'Unterarm', groesse: '10 cm', stufe: 'Neu', schritt: 'Sprachnachricht anhören' },
  { name: 'Mia Wagner', motiv: 'Blumenstrauß', stelle: 'Wade', groesse: '18 cm', stufe: 'Beratung', schritt: 'Beratung Do. 26. Nov., 17:00' },
  { name: 'Jana Hoffmann', motiv: 'Schriftzug „Mut“', stelle: 'Handgelenk', groesse: '5 cm', stufe: 'Beratung', schritt: 'Beratung Fr. 27. Nov., 12:00' },
  { name: 'Paul Richter', motiv: 'Ärmel Japanisch', stelle: 'Arm', groesse: 'ganzer Arm', stufe: 'Gestochen', schritt: 'Sitzung 2 von 4 · Fr. 4. Dez.' },
];
const stufenTafel = (aktiv) => `<div class="stufentafel">${stufen.map(([n, z]) => `<div class="st ${n === aktiv ? 'an' : ''} ${n === 'Verloren' ? 'verl' : ''}"><b>${z}</b><span>${n}</span></div>`).join('')}</div>`;
const hinweise = { Neu: 'Hat geschrieben, noch keine Antwort', Kontaktiert: 'Ihr habt geantwortet', Beratung: 'Beratungsgespräch ist ausgemacht', Gebucht: 'Anzahlung ist da, Termin steht', Gestochen: 'Tattoo ist gestochen', Verloren: 'Wird nichts' };
const stufenReiter = (aktiv) => `<div class="register stufenreg" style="${aktiv ? 'padding-left:16px;margin-left:-120px' : ''}"><span class="${aktiv ? '' : 'an'}">Alle 39</span>${stufen.map(([n, z]) => `<span class="${n === aktiv ? 'an' : ''}">${n} <b>${z}</b></span>`).join('')}</div>
  <div class="reghinweis">${aktiv ? `${i('ablage', 15, 2)} ${hinweise[aktiv]}` : `${i('ablage', 15, 2)} Alle Kunden, zuletzt bewegte zuerst`}</div>`;
function uebersicht(filter, alt = false) {
  const liste = filter ? kunden.filter((k) => k.stufe === filter) : kunden;
  return `<div class="bild">${seite(`${statusbar()}
    <div class="leiste">${beispiel}<span class="rechts">${rund('mehr', 'Mehr')}</span></div>
    <div class="kopf"><button class="studio">Black Rose Tattoo · November ${i('pfeil', 14, 2.4)}</button><h1>Übersicht</h1></div>
    ${alt ? stufenTafel(filter) : stufenReiter(filter)}
    <div class="liniert">${filter ? `<h2 class="ab"><span class="mark">${filter}</span><span class="anz">${stufen.find(([n]) => n === filter)[1]}</span><a>Alle zeigen</a></h2>` : ''}
    ${liste.map((k) => `<div class="zeile"><div class="randspalte">${symbol(k)}</div><div class="zk">
      <div class="zl"><span class="name fett">${k.name}</span><span class="stufe s-${k.stufe}">${k.stufe}</span></div>
      <div class="zl"><span class="zettel">${zettel(k)}</span></div>
      <div class="zl"><span class="prev schritt ${k.dringend ? 'dr' : ''}"><em>→</em> ${k.schritt}</span></div></div></div>`).join('')}</div>`)}
    ${tabbar('uebersicht')}</div>`;
}
function kundenkarte() {
  const k = kunden[2];
  const zeilen = [['Motiv', 'Mandala, Linework'], ['Stelle', 'Schulter rechts'], ['Größe', '20 cm'], ['Wunschpreis', 'bis 700 €'], ['Termin', 'Di. 1. Dez., 11:00 · Lea'], ['Umsatz', '650 € · 100 € Anzahlung da']];
  return `<div class="bild">${seite(`${statusbar()}
    <div class="leiste chatleiste">${rund('zurueck', 'Zurück')}<div class="cl-mitte"><b>Kevin Schulz</b><span>+49 160 1234 5675</span></div><span class="rechts"><span class="stufenknopf">Gebucht ${i('pfeil', 13, 2.4)}</span></span></div>
    <div class="karteikarte"><div class="kk-kopf">${symbol(k)}<div><b>Kevin Schulz</b><span>Kunde seit 12. Nov. · Anfrage über WhatsApp</span></div></div>
      ${zeilen.map(([l, w]) => `<div class="kk-z"><span>${l}</span><b>${w}</b></div>`).join('')}</div>
    <div class="liniert kk-unten">
      <h2 class="ab"><span class="mark">Verlauf</span></h2>
      ${[['12.11.', 'Neu', 'Anfrage über WhatsApp'], ['12.11.', 'Kontaktiert', 'Ted hat geantwortet'], ['16.11.', 'Beratung', 'mit Lea im Studio'], ['18.11.', 'Gebucht', 'Anzahlung 100 € erhalten']].map(([d, st, t]) => `<div class="zeile kurz"><div class="randspalte zeitrand"><b class="dat">${d}</b></div><div class="zk"><div class="zl"><span class="name"><b>${st}</b> · ${t}</span></div></div></div>`).join('')}
      <div class="msg postit kk-notiz"><span class="von">Notiz · Lea Hartmann</span><p>Will nur Linework, kein Shading. Bringt eigene Vorlage mit.</p></div>
    </div>`)}
    <div class="fuss"><button class="haupt">${i('blasen', 18, 2)} Zum Chat</button></div>
    <div class="home"></div></div>`;
}

const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#888;font-family:system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.handy{width:402px;height:874px;position:relative;overflow:hidden;background:var(--papier);color:var(--text)}
.bild{height:100%;position:relative}
/* Papier: Korn + Rand + Linien */
.seite{position:absolute;inset:0;background:var(--papier);overflow:hidden}
.seite:before{content:"";position:absolute;inset:0;background-image:${KORN};opacity:var(--korn);pointer-events:none;mix-blend-mode:multiply;z-index:0}
.rand{position:absolute;top:0;bottom:0;left:63px;width:4px;border-left:1px solid var(--rand);border-right:1px solid var(--rand);z-index:1;pointer-events:none}
.seite>*{position:relative;z-index:2}
.seite>.rand{position:absolute;z-index:1}
.liniert{padding-top:${RASTER / 2}px;background-position:0 ${RASTER / 2}px;background-image:repeating-linear-gradient(to bottom,transparent 0 ${RASTER - 1}px,var(--linie) ${RASTER - 1}px ${RASTER}px)}
.sb{height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 30px 0 50px;font:600 17px/1 system-ui;position:relative;z-index:5}
.insel{position:absolute;left:50%;top:11px;width:124px;height:36px;border-radius:20px;background:#000;transform:translateX(-50%)}
.sbr{display:flex;gap:6px;align-items:center}
.home{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:144px;height:5px;border-radius:3px;background:var(--text);z-index:9}
.home.hell{background:#F1EBE0}
.leiste{height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
.rechts{display:flex;gap:10px;align-items:center}
.rund{width:44px;height:44px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center;background:var(--glas);border:.5px solid var(--glasRand);backdrop-filter:blur(18px);box-shadow:0 2px 10px rgba(0,0,0,.06);color:var(--text)}
.beispiel{font:600 13px/1 system-ui;color:var(--leise);padding:10px 13px;border-radius:20px;background:var(--glas);border:.5px solid var(--glasRand)}
.kopf{padding:4px 16px 10px 76px}
.kopf h1{font:400 44px/1.02 Anton;text-transform:uppercase;letter-spacing:.012em}
.studio{all:unset;display:inline-flex;gap:5px;align-items:center;font:600 15px/1 system-ui;color:var(--leise);min-height:26px}
.heutekopf{display:flex;align-items:flex-end;justify-content:space-between;padding-top:14px}
.datumfeld{display:flex;gap:8px;align-items:baseline;padding-bottom:6px}
.datumfeld em{font:500 13px/1 system-ui;font-style:normal;color:var(--leise)}
.datumfeld b{font:600 16px/1 system-ui;border-bottom:1.5px solid var(--strich);padding:0 4px 4px;min-width:96px;text-align:center}
/* Registerreiter */
.register{display:flex;gap:6px;padding:0 16px 0 76px;border-bottom:1.5px solid var(--text);white-space:nowrap;overflow:hidden}
.register span{padding:9px 12px 8px;font:600 14.5px/1 system-ui;color:var(--leise);border:1px solid var(--strich);border-bottom:0;border-radius:8px 8px 0 0;background:var(--blatt)}
.register .an{background:var(--gold);color:var(--aufGold);border-color:var(--text);font-weight:700}
/* Zeilen auf den Linien: jede Textzeile = 1 Linie */
.zeile{display:flex;padding:0 16px ${RASTER}px 0;min-height:${RASTER * 4}px}
.zeile.kurz{min-height:${RASTER * 2}px}
.zeile.termin{min-height:${RASTER * 4}px}
.randspalte{width:64px;flex:none;display:flex;justify-content:center;padding-top:${RASTER - 22}px}
.zk{flex:1;min-width:0;padding-left:12px}
.zl{height:${RASTER}px;display:flex;align-items:flex-end;gap:8px;padding-bottom:5px;min-width:0}
.name{font:600 17px/1 system-ui;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.name.fett{font-weight:700}
.zeit{font:400 15px/1 system-ui;color:var(--leise);font-variant-numeric:tabular-nums}
.warte{display:inline-flex;gap:4px;align-items:center;font:650 14px/1 system-ui;color:var(--warn);font-variant-numeric:tabular-nums;white-space:nowrap}
.warte.dr{color:var(--rot)}
.zettel{font:500 14px/1 system-ui;color:var(--leise);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.zettel.leer{font-style:italic;color:var(--leise2)}
.stufe{font:600 12.5px/1 system-ui;color:var(--leise);border:1px solid var(--strich);border-radius:4px;padding:3px 6px;white-space:nowrap;background:var(--blatt)}
.stufe.s-Gebucht{color:var(--ok);border-color:var(--ok)}
.prev{font:400 15px/1 system-ui;color:var(--leise);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.prev.ungelesen{color:var(--text)}
.prev .pi{display:inline-block;vertical-align:-2px;margin-right:4px}
.prev.ted{display:flex;gap:5px;align-items:center;font-size:14.5px}
.prev.ted svg{flex:none}
.zahl{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--gold);color:var(--aufGold);font:800 13px/22px system-ui;text-align:center;margin-bottom:-3px}
.wer{font:500 13px/1 system-ui;color:var(--leise2)}
.motiv{width:44px;height:44px;flex:none;border-radius:50%;border:1.3px solid var(--text);display:flex;align-items:center;justify-content:center;color:var(--text);background:var(--papier)}
.motiv.frei{color:var(--leise);border-color:var(--strich)}
.motiv.offen{border:1.3px dashed var(--strich);background:none}
.art{font:700 12.5px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:var(--goldText)}
.zeitrand{padding-top:0;align-items:flex-end;height:${RASTER}px}
.zeitrand b{font:400 19px/1 Anton;letter-spacing:.02em;padding-bottom:5px}
.ab{height:${RASTER * 2}px;display:flex;align-items:flex-end;gap:8px;padding:0 16px 5px 76px;font:700 20px/1 system-ui}
.mark{background:linear-gradient(transparent 52%,var(--marker) 52%,var(--marker) 92%,transparent 92%);padding:0 3px;margin-left:-3px}
.ab .anz{color:var(--goldText);font-weight:800}
.ab a{margin-left:auto;font:600 16px/1 system-ui;color:var(--goldText)}
.tabs{position:absolute;left:20px;right:20px;bottom:24px;height:64px;border-radius:32px;background:var(--glas);border:.5px solid var(--glasRand);backdrop-filter:blur(20px) saturate(1.4);box-shadow:0 8px 30px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:space-around;padding:0 6px;z-index:8}
.tab{flex:1;height:54px;border-radius:27px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--text);position:relative}
.tab em{font:600 10.5px/1 system-ui;font-style:normal}
.tab.an{background:var(--gold);color:var(--aufGold)}
.tb{position:absolute;top:3px;left:calc(50% + 6px);min-width:19px;height:19px;border-radius:10px;background:var(--rot);color:#fff;font:700 12px/19px system-ui;text-align:center;padding:0 5px}
/* Chat */
.chatleiste{gap:10px}
.cl-mitte{flex:1;display:flex;flex-direction:column;gap:2px}
.cl-mitte b{font:700 17px/1.2 system-ui}
.cl-mitte span{font:400 13px/1 system-ui;color:var(--leise)}
.stufenknopf{display:inline-flex;gap:4px;align-items:center;height:44px;padding:0 14px;border-radius:22px;background:var(--glas);border:.5px solid var(--glasRand);font:600 15px/1 system-ui}
.steckbrief{margin:6px 16px 0 10px;display:flex;gap:10px;align-items:center}
.sb-felder{flex:1;display:grid;grid-template-columns:1.35fr 1fr .95fr .8fr;border:1.3px solid var(--text);border-radius:4px;background:var(--blatt);box-shadow:2px 2px 0 var(--text)}
.sb-felder div{padding:7px 8px 8px;display:flex;flex-direction:column;gap:3px;border-left:1px dashed var(--strich);min-width:0}
.sb-felder div:first-child{border-left:0}
.sb-felder span{font:700 11px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:var(--goldText)}
.sb-felder b{font:600 13.5px/1.2 system-ui}
.fenster{position:relative;margin:10px 16px 0 76px;display:flex;justify-content:space-between;align-items:center;font:500 14px/1 system-ui;color:var(--leise);padding-bottom:9px}
.fenster span,.fenster a{display:inline-flex;gap:5px;align-items:center}
.fenster a{color:var(--text);font-weight:650;min-height:32px}
.fenster i{position:absolute;left:0;bottom:0;height:2px;background:var(--ok);border-radius:1px}
.fenster:before{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--hair)}
.verlauf{position:absolute!important;left:0;right:0;top:236px;bottom:156px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;padding:8px 16px 10px 76px}
.msg{max-width:92%;padding:8px 12px 7px;border-radius:16px;font:400 16.5px/1.35 system-ui;display:flex;flex-direction:column;gap:3px}
.msg time{align-self:flex-end;font:400 12.5px/1 system-ui;display:inline-flex;gap:3px;align-items:center;font-variant-numeric:tabular-nums}
.msg .von{font:700 13px/1.2 system-ui;display:inline-flex;gap:4px;align-items:center}
.ein{align-self:flex-start;background:var(--blatt);border:1px solid var(--hair);border-bottom-left-radius:4px;box-shadow:0 1px 0 var(--hair)}
.ein time{color:var(--leise)}
.aus{align-self:flex-end;background:var(--aus);color:var(--aufAus);border-bottom-right-radius:4px}
.aus time,.aus .von{color:var(--aufAusLeise)}
.postit{align-self:flex-end;background:var(--postit);color:var(--aufPostit);border-radius:2px;transform:rotate(-1.2deg);box-shadow:0 6px 10px -6px rgba(0,0,0,.35)}
.postit time,.postit .von{color:var(--aufPostit)}
.system{align-self:flex-start;display:inline-flex;gap:6px;align-items:center;font:500 13.5px/1.3 system-ui;color:var(--leise);padding:4px 0}
.fuss{position:absolute;left:0;right:0;bottom:0;padding:10px 16px 34px;background:var(--papier);border-top:1px solid var(--hair);display:flex;flex-direction:column;gap:10px;z-index:6}
.haupt{all:unset;display:flex;gap:7px;align-items:center;justify-content:center;height:48px;border-radius:24px;background:var(--text);color:var(--papier);font:650 16px/1 system-ui}
.eingabe{display:flex;gap:10px;align-items:center}
.feld{flex:1;height:44px;border-radius:22px;border:1px solid var(--strich);background:var(--blatt);display:flex;align-items:center;padding:0 16px;font:400 17px/1 system-ui;color:var(--leise)}

.stufentafel{margin:2px 16px 0 76px;display:grid;grid-template-columns:repeat(3,1fr);border:1.3px solid var(--text);border-radius:4px;background:var(--blatt);box-shadow:2px 2px 0 var(--text);overflow:hidden}
.st{padding:7px 8px 8px;display:flex;flex-direction:column;gap:3px;border-left:1px dashed var(--strich);border-top:1px dashed var(--strich)}
.st:nth-child(3n+1){border-left:0}.st:nth-child(-n+3){border-top:0}
.st b{font:400 24px/1 Anton;letter-spacing:.02em}
.st span{font:600 12.5px/1.1 system-ui;color:var(--leise)}
.st.an{background:var(--gold);color:var(--aufGold)}.st.an span{color:var(--aufGold)}
.st.verl b{color:var(--leise)}
.stufe.s-Beratung,.stufe.s-Gestochen{color:var(--text)}
.stufe.s-Neu{color:var(--goldText);border-color:var(--goldText)}
.schritt{color:var(--text)}.schritt em{font-style:normal;color:var(--goldText);font-weight:700}
.schritt.dr{color:var(--rot)}.schritt.dr em{color:var(--rot)}
.karteikarte{margin:8px 16px 0 16px;border:1.3px solid var(--text);border-radius:6px;background:var(--blatt);box-shadow:3px 3px 0 var(--text);position:relative}
.karteikarte:before{content:"";position:absolute;left:0;right:0;top:66px;height:1.5px;background:var(--gold)}
.kk-kopf{display:flex;gap:12px;align-items:center;padding:10px 12px;height:66px}
.kk-kopf div{display:flex;flex-direction:column;gap:3px}
.kk-kopf b{font:700 18px/1.1 system-ui}.kk-kopf span{font:400 13.5px/1.2 system-ui;color:var(--leise)}
.kk-z{display:flex;gap:10px;align-items:baseline;padding:8px 12px;border-top:1px dashed var(--strich)}
.kk-kopf+.kk-z{border-top:0;padding-top:12px}
.kk-z span{width:96px;flex:none;font:700 11.5px/1 system-ui;letter-spacing:.08em;text-transform:uppercase;color:var(--goldText)}
.kk-z b{font:600 15.5px/1.25 system-ui}
.kk-unten{margin-top:8px}
.zeitrand b.dat{font:600 13px/1 system-ui;letter-spacing:0;color:var(--leise);padding-bottom:6px}
.kk-notiz{margin:10px 16px 0 76px;max-width:none;align-self:auto;display:flex}
.stufenreg{margin-top:2px}.stufenreg b{font-weight:800;margin-left:2px}
.reghinweis{display:flex;gap:6px;align-items:center;padding:8px 16px 2px 76px;font:500 13px/1.2 system-ui;color:var(--leise)}
/* Einband */
.startbild{height:100%;position:relative;background:#0B0A0C;color:#F1EBE0;perspective:1400px}
.startbild .sb{color:#F1EBE0}
.innen{position:absolute;inset:0}
.deckel{position:absolute;inset:0;background:#121013;transform-origin:left center;overflow:hidden;border-right:2px solid #000}
.deckel:before{content:"";position:absolute;inset:0;background-image:${KORN};opacity:.16;mix-blend-mode:screen}
.deckel:after{content:"";position:absolute;left:14px;top:0;bottom:0;width:1px;background:rgba(255,255,255,.06);box-shadow:4px 0 0 rgba(0,0,0,.4)}
.deckel.klappt{transform:rotateY(-58deg);box-shadow:30px 0 60px rgba(0,0,0,.55)}
.praegung{position:absolute;left:50%;top:268px;transform:translateX(-50%);width:270px}
.praegung img{width:100%;display:block;filter:drop-shadow(0 6px 14px rgba(0,0,0,.6))}
.etikett{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);padding:10px 22px;border:1.2px solid rgba(233,182,47,.7);border-radius:3px}
.etikett span{font:650 13px/1 system-ui;letter-spacing:.2em;text-transform:uppercase;color:#E9B62F;white-space:nowrap}
.baendchen{position:absolute;right:34px;top:52px;width:12px;background:#E9B62F;box-shadow:inset -3px 0 0 rgba(0,0,0,.18)}
.baendchen:after{content:"";position:absolute;bottom:-10px;left:0;border-left:6px solid #E9B62F;border-right:6px solid #E9B62F;border-bottom:10px solid transparent}
`;

const bilder = [
  ['N-01-start-laedt', 'heft', einband('zu')],
  ['N-02-start-fast', 'heft', einband('laedt')],
  ['N-03-start-auf', 'heft', einband('auf')],
  ['N-04-heute', 'heft', heute()],
  ['N-05-chats', 'heft', chatsListe()],
  ['N-06-chat', 'heft', chat()],
  ['N-07-heute-nacht', 'nacht', heute()],
  ['N-08-chats-nacht', 'nacht', chatsListe()],
  ['N-09-chat-nacht', 'nacht', chat()],
  ['U-01-uebersicht', 'heft', uebersicht(undefined, true)],
  ['U-08-uebersicht-reiter-alle', 'heft', uebersicht()],
  ['U-06-uebersicht-reiter-beratung', 'heft', uebersicht('Beratung')],
  ['U-07-uebersicht-reiter-nacht', 'nacht', uebersicht()],
  ['U-02-uebersicht-beratung', 'heft', uebersicht('Beratung', true)],
  ['U-03-kundenkarte', 'heft', kundenkarte()],
  ['U-04-uebersicht-nacht', 'nacht', uebersicht(undefined, true)],
  ['U-05-kundenkarte-nacht', 'nacht', kundenkarte()],
];
writeFileSync(join(hier, 'entwuerfe-v2.html'), `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${bilder.map(([id, th, inhalt]) => `<div class="handy" id="${id}" style="${vars(T[th])}">${inhalt}</div>`).join('')}</body>`);
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 });
await p.goto(pathToFileURL(join(hier, 'entwuerfe-v2.html')).href);
await p.evaluate(() => document.fonts.ready);
for (const [id] of bilder) await p.locator(`#${id}`).screenshot({ path: join(OUT, `${id}.png`) });
await browser.close();
console.log(`${bilder.length} Bilder in ${OUT}`);

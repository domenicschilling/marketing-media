// Übersichtstafeln aus den Einzelbildern (für Domenic: alles auf einen Blick)
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const hier = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(process.env.HOME, 'Marketing-Maschine', 'package.json'));
const { chromium } = require('playwright');
const B = (n) => pathToFileURL(join(hier, 'bilder', n)).href;
const IST = (n) => pathToFileURL(join(hier, '../../../apps/tattooleadz-ios/screenshots', n)).href;
const B2 = (n) => pathToFileURL(join(hier, 'bilder-v2', n)).href;
const tafeln = [
  ['T8-uebersicht-kopf-neu', 'Übersicht: Kopf wieder wie früher (Stufen-Leiste)', 'Oben wieder die Stufen mit Zahl wie im alten Reiter „Anfragen“, jetzt als Registerreiter im Notizbuch-Look, darunter der Satz zur gewählten Stufe. Liste und Kundenkarte bleiben wie in T7.',
    [['Alle', B2('U-08-uebersicht-reiter-alle.png')], ['Beratung gewählt', B2('U-06-uebersicht-reiter-beratung.png')], ['Nacht', B2('U-07-uebersicht-reiter-nacht.png')], ['Kundenkarte', B2('U-03-kundenkarte.png')]]],
  ['T7-uebersicht', 'Neuer Reiter „Übersicht“ (statt Anfragen)', 'Oben die Stufen mit Zahl (Tipp filtert), darunter alle Kunden mit Motiv, Stufe und nächstem Schritt. Tipp öffnet die Kundenkarte mit „Zum Chat“. Im Notizbuch-Stil von Fassung 2.',
    [['Übersicht', B2('U-01-uebersicht.png')], ['Gefiltert: Beratung', B2('U-02-uebersicht-beratung.png')], ['Kundenkarte', B2('U-03-kundenkarte.png')], ['Nacht', B2('U-04-uebersicht-nacht.png')], ['Karte Nacht', B2('U-05-kundenkarte-nacht.png')]]],
  ['T5-notizbuch-v2', 'Fassung 2 · Notizbuch', 'Außen der schwarze Einband mit dem echten Gold-Logo, innen liniertes Papier mit Rand. Motiv-Symbole stehen im Rand, Gold aus dem Logo ist die Leitfarbe.',
    [['Start', B2('N-02-start-fast.png')], ['Öffnen', B2('N-03-start-auf.png')], ['Heute', B2('N-04-heute.png')], ['Chats', B2('N-05-chats.png')], ['Chat', B2('N-06-chat.png')]]],
  ['T6-notizbuch-v2-nacht', 'Fassung 2 · Notizbuch bei Nacht', 'Wenn das iPhone dunkel eingestellt ist: schwarzes Papier, Gold-Rand, Gold-Nachrichten.',
    [['Heute', B2('N-07-heute-nacht.png')], ['Chats', B2('N-08-chats-nacht.png')], ['Chat', B2('N-09-chat-nacht.png')], ['Start lädt', B2('N-01-start-laedt.png')]]],
  ['T1-entwurf-1-terminbuch', 'Entwurf 1 · Terminbuch', 'Hell wie tattooleadz.de: Papier, Tinte, Rot sparsam. Folgt dem iPhone (hell/dunkel).',
    [['Start', B('E1-buch-01-start.png')], ['Heute', B('E1-buch-02-heute.png')], ['Chats', B('E1-buch-03-chats-A-ohne-symbol.png')], ['Chat', B('E1-buch-05-chat.png')], ['Dunkel', B('E1-buch-07-chat-dunkel.png')]]],
  ['T2-entwurf-2-tinte', 'Entwurf 2 · Tinte', 'Dunkel zuerst, kräftiger, Studio bei Nacht. Hell gibt es auch.',
    [['Start', B('E2-tinte-01-start.png')], ['Heute', B('E2-tinte-02-heute.png')], ['Chats', B('E2-tinte-03-chats-A-ohne-symbol.png')], ['Chat', B('E2-tinte-05-chat.png')], ['Hell', B('E2-tinte-07-chat-hell.png')]]],
  ['T3-symbole-A-oder-B', 'Symbole vor den Chats: A oder B', 'A ohne Symbol, dafür Motiv · Stelle · Größe als Zeile. B zusätzlich Motiv als Piktogramm. Profilbilder und Initialen fallen in beiden weg.',
    [['A · ohne Symbol', B('E1-buch-03-chats-A-ohne-symbol.png')], ['B · Motiv-Symbol', B('E1-buch-04-chats-B-motiv.png')], ['B · dunkel', B('E1-buch-06-chats-B-dunkel.png')], ['Bisher', IST('v2/027-iphone17-hell-chats.jpg')]]],
  ['T4-start-ablauf', 'Startbildschirm: so läuft er ab', 'Die rote Linie wird wie mit der Nadel gezogen, solange geladen wird (unter 1 s meist nur angedeutet). Bei „Bewegung reduzieren“ steht sie still.',
    [['E1 Anfang', B('E1-buch-start-a.png')], ['E1 lädt', B('E1-buch-01-start.png')], ['E1 fertig', B('E1-buch-start-c.png')], ['E2 Anfang', B('E2-tinte-start-a.png')], ['E2 lädt', B('E2-tinte-01-start.png')], ['E2 fertig', B('E2-tinte-start-c.png')]]],
];
const css = `*{margin:0;box-sizing:border-box}body{background:#E6E1D8;font-family:system-ui;color:#15111A}
.t{padding:56px 56px 64px;display:inline-block}h1{font:800 40px/1.1 system-ui;letter-spacing:-.01em}p{font:400 21px/1.4 system-ui;color:#5C534C;margin:10px 0 36px;max-width:1400px}
.r{display:flex;gap:36px}.f{display:flex;flex-direction:column;gap:14px;align-items:center}.f img{width:330px;border-radius:44px;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 20px 40px -18px rgba(0,0,0,.35)}
.f span{font:650 19px/1 system-ui}`;
const browser = await chromium.launch();
const seite = await browser.newPage({ viewport: { width: 2400, height: 1200 }, deviceScaleFactor: 1.5 });
for (const [id, titel, text, bilder] of tafeln) {
  const datei = join(hier, '_tafel.html');
  writeFileSync(datei, `<!doctype html><meta charset="utf-8"><style>${css}</style><div class="t" id="t"><h1>${titel}</h1><p>${text}</p><div class="r">${bilder.map(([l, s]) => `<div class="f"><img src="${s}"><span>${l}</span></div>`).join('')}</div></div>`);
  await seite.goto(pathToFileURL(datei).href, { waitUntil: 'load' });
  await seite.locator('#t').screenshot({ path: join(hier, `${id}.jpg`), quality: 88, type: 'jpeg' });
}
await browser.close();
console.log('Tafeln fertig');

// Die 8 Reels des TattooLeadz-Vorrats 19.–28.12.2026. Ohne Stimme (Text, Bewegung, CC0-Musik), Stimme auf Wunsch nachrüstbar.
// Clips: echte Aufnahmen (Pexels/Mixkit, Lizenz content/tattoofin/spots-2026-11/footage/FOOTAGE.md), keine KI-Bilder.
import { T } from './reel.mjs';
import { CTA_SATZ, fmt } from './design.mjs';

const TAG = 'App 1.7 · Beispieldaten';
const INK = '#3d3832';
// App-Szene auf hellem Grund: Titel oben, Handy darunter (unten angeschnitten)
const app = (titel, src, { ring, text, gr = 104, top = 0, px = 250, pw = 580 } = {}) =>
  T.titel(titel, { y: 270, gr, a: 'rise' }) +
  (text ? T.text(text, { y: 270 + gr * (titel.split('\n').length) + 30, gr: 38, farbe: INK, d: 0.3 }) : '') +
  T.phone({ src, x: px, y: text ? 760 : 680, w: pw, h: 1150, top, ring, ringD: ring ? 1.0 : undefined, tag: '' }, 0.15) +
  `<div data-a="fade" data-d="0.6" style="position:absolute;right:80px;top:${text ? 700 : 620}px;font:600 22px Inter;letter-spacing:1.5px;text-transform:uppercase;color:var(--mut2)">${TAG}</div>`;
// Abschluss auf Rot
const ende = (titel, klein) =>
  `<div class="badge" style="top:380px;left:80px;width:120px;height:120px;border-radius:28px"></div>` +
  T.titel(titel, { y: 600, gr: 128, d: 0.05 }) + T.cta({ y: 1110, d: 0.35 }) + (klein ? T.klein(klein, { y: 1330, d: 0.6 }) : '');

// Erste 2 Sekunden (Vorgabe Ultron 18.12.): Hook + Verkaufszeile + CTA, alles bis ca. 1,1 s sichtbar
const KICKER = 'Werbung für Tattoostudios';
const start = (titel, nutzen, { gr = 150, extra = '' } = {}) =>
  T.verlauf(0.35, 0.94) + T.badge() + T.cta({ y: 1330, d: 0.55, dunkel: false }) +
  // Block steht unten auf der CTA-Pille auf (bottom 620 px = Oberkante 1300), Zeilen stapeln sich nach oben – nichts überlappt
  `<div style="position:absolute;left:80px;width:930px;bottom:620px;display:flex;flex-direction:column;align-items:flex-start;gap:22px">` +
  extra +
  `<div data-a="fade" data-d="0" class="kicker" style="color:var(--rot);font-size:30px">${KICKER}</div>` +
  `<div data-a="rise" data-d="0.05" class="disp t" style="font-size:${gr}px;color:var(--bone)">${fmt(titel)}</div>` +
  `<div data-a="rise" data-d="0.3" style="font:700 44px/1.3 Inter;color:var(--bone);max-width:900px">${fmt(nutzen)}</div></div>`;

const RING_KAMPAGNE_ANFRAGEN = [0.035, 0.555, 0.965, 0.695];
const RING_MONAT_KACHELN = [0.035, 0.295, 0.965, 0.42];
const RING_KUNDENKARTE = [0.04, 0.142, 0.96, 0.27];

export const REELS = [
  {
    datum: '2026-12-19', slot: 'b2', format: 'video', thema: 'eigene-arbeiten-video', art: 'neu', musik: 'hiphop-moving-on-paynesbeats.mp3', cover: 3.6, stand: [1.2, 6.6, 11.8],
    caption: `Deine besten Arbeiten sind deine beste Werbung.

Wir machen daraus jeden Monat 10 neue Anzeigen für Instagram und Facebook, Bilder und Videos. Leute in deiner Umgebung sehen deinen Stil und fragen genau dafür an, mit Motiv, Stelle und Größe.

Du stichst, wir kümmern uns um die Werbung.

${CTA_SATZ}`,
    alt: 'Reel: Stencil und Tattoo werden gestochen, Text: Deine Arbeiten bringen dir neue Kunden, jeden Monat 10 neue Motive. Danach die TattooLeadz-App mit einer Anfrage.',
    szenen: [
      { t0: 0, t1: 2.6, bg: { clip: '07-stencil-auftragen', ss: 3 }, html: start('Deine Arbeiten\nbringen dir\n*neue Kunden.*', 'Wir machen Werbung daraus. Ab 699 € im Monat, netto.', { gr: 120 }) },
      { t0: 2.6, t1: 5.0, bg: { clip: '04-nadel-haut-unterarm-4k', ss: 10, x: 0.45 }, html: T.verlauf() + T.titel('Jeden Monat\n*10 neue Motive.*', { y: 1080, gr: 150 }) + T.text('Bilder und Videos für Instagram und Facebook.', { y: 1400 }) },
      { t0: 5.0, t1: 8.4, bg: { farbe: 'bone' }, html: app('Kunden fragen\n*genau dafür* an.', '06-kundenkarte.png', { ring: RING_KUNDENKARTE, text: 'Mit Motiv, Stelle und Größe.', gr: 104 }) },
      { t0: 8.4, t1: 10.4, bg: { clip: '01-ruecken-projekt-totale', ss: 3 }, html: T.verlauf() + T.titel('Für deinen\n*Kalender.*', { y: 1150, gr: 170 }) },
      { t0: 10.4, t1: 13.4, bg: { farbe: 'rot' }, html: ende('Neue Kunden\naus *deinen\nArbeiten.*', 'Ab 699 € im Monat, netto · monatlich kündbar') },
    ],
  },
  {
    datum: '2026-12-20', slot: 'post', format: 'video', thema: 'anfragen-13000-video', art: 'überarbeitet', alt_thema: 'anfragen-13000-video', musik: 'hiphop-chill-rap-t0xlc.mp3', cover: 2.4, stand: [2.4, 7.4, 11.0],
    caption: `13.000+ Anfragen für Tattoostudios. Die nächsten für dein Studio?

So viele Kunden haben von Juli 2025 bis November 2026 über unsere Werbung bei Tattoostudios angefragt. Die Anzeigen entstehen aus deinen Arbeiten, die Anfragen landen bei dir, mit Motiv, Stelle, Größe und Telefonnummer.

${CTA_SATZ}`,
    alt: 'Reel: Zähler bis 13.000+ Anfragen für Tattoostudios, dann die TattooLeadz-App mit dem Reiter Kampagne. Text: Die nächsten für dein Studio?',
    szenen: [
      { t0: 0, t1: 3.4, bg: { clip: '01-ruecken-projekt-totale', ss: 0 }, html: start('Anfragen für\n*Tattoostudios.*', 'Über unsere Werbung, Juli 2025 bis November 2026.', { gr: 110, extra: `<div data-a="count" data-to="13000" data-suf="+" data-d="0.05" data-du="1.0" class="disp" style="font-size:230px;line-height:.9;color:var(--bone)">0</div>` }) },
      { t0: 3.4, t1: 5.8, bg: { clip: '03-artist-maschine-ruecken', ss: 2 }, html: T.verlauf() + T.titel('Mit Werbung aus\n*deinen Arbeiten.*', { y: 1080, gr: 130 }) + T.text('10 neue Motive im Monat, ab 699 € im Monat, netto.', { y: 1400 }) },
      { t0: 5.8, t1: 9.2, bg: { farbe: 'bone' }, html: app('Die nächsten\nfür *dein Studio?*', '03-kampagne.png', { ring: RING_KAMPAGNE_ANFRAGEN, gr: 112 }) },
      { t0: 9.2, t1: 12.6, bg: { farbe: 'rot' }, html: ende('Anfragen\nfür *dein\nStudio.*', 'Aus deinen eigenen Arbeiten · ab 699 € im Monat, netto') },
    ],
  },
  {
    datum: '2026-12-21', slot: 'b2', format: 'video', thema: 'januar-fuenf-werktage-video', art: 'überarbeitet', alt_thema: 'fuenf-werktage-video', musik: 'hiphop-suspense-paynesbeats.mp3', cover: 1.8, stand: [1.8, 7.8, 12.4],
    caption: `Leere Wochen im Januar? In ca. 5 Werktagen läuft deine Werbung.

Heute 15 Minuten Gespräch, danach schickst du uns Fotos deiner Arbeiten. Den Rest machen wir: Anzeigen bauen, einrichten, starten. Dann kommen die Anfragen für deinen Kalender.

${CTA_SATZ}`,
    alt: 'Reel: leeres Tattoostudio, Text: Leere Wochen im Januar? Kalender Januar 2027 füllt sich, drei Schritte zum Start, TattooLeadz-App.',
    szenen: [
      { t0: 0, t1: 2.8, bg: { clip: '08-leeres-studio-flash-wand', ss: 0, zoom: 0.08 }, html: start('Leere Wochen\nim *Januar?*', 'Deine Werbung läuft in ca. 5 Werktagen.', { gr: 150 }) },
      { t0: 2.8, t1: 6.2, bg: { farbe: 'bone' }, html: T.titel('In ca. 5 Werktagen\nläuft deine *Werbung.*', { y: 270, gr: 104 }) + T.kalender({ name: 'Januar 2027', start: 4, tage: 31, voll: [7, 8, 9, 12, 13, 14, 15, 16, 19, 20, 21, 22, 23, 26, 27, 28, 29, 30], y: 640, d: 0.9, schritt: 0.09 }) + T.klein('Beispiel: so soll sich dein Kalender füllen.', { y: 1480, farbe: 'var(--mut2)', d: 0.6 }) },
      { t0: 6.2, t1: 9.6, bg: { farbe: 'ink' }, html: T.kicker('So startest du', { y: 420 }) + T.schritt('1', 'Heute 15 Minuten Gespräch', { y: 560, d: 0.1 }) + T.schritt('2', 'Fotos deiner Arbeiten schicken', { y: 820, d: 0.9 }) + T.schritt('3', 'Den Rest machen wir.', { y: 1080, d: 1.7 }) },
      { t0: 9.6, t1: 11.6, bg: { farbe: 'bone' }, html: app('Dann kommen\ndie *Anfragen.*', '03-kampagne.png', { ring: RING_KAMPAGNE_ANFRAGEN, gr: 112 }) },
      { t0: 11.6, t1: 14.4, bg: { farbe: 'rot' }, html: ende('Jetzt starten.\n*Januar füllen.*', 'Werbung läuft ca. 5 Werktage nach dem Gespräch.') },
    ],
  },
  {
    datum: '2026-12-22', slot: 'b2', format: 'video', thema: 'neue-kunden-video', art: 'neu', musik: 'hiphop-vlog-seth.mp3', cover: 1.6, stand: [1.6, 4.4, 7.6],
    caption: `Deine Follower kennen dich schon. Werbung zeigt deine Arbeiten Leuten, die dich noch nicht kennen.

Mit Anzeigen auf Instagram und Facebook sehen Menschen in deiner Umgebung deine Tattoos. Wer Lust auf ein Tattoo hat, fragt direkt bei dir an, mit Motiv, Stelle und Größe.

${CTA_SATZ}`,
    alt: 'Reel: Tattoo-Arbeit am Rücken, Text: Deine Follower kennen dich schon. Werbung zeigt deine Arbeiten neuen Leuten. Danach TattooLeadz-App.',
    szenen: [
      { t0: 0, t1: 2.8, bg: { clip: '02-ruecken-projekt-nah', ss: 1 }, html: start('Deine Follower\nkennen dich *schon.*', 'Wir bringen dir neue Kunden aus deiner Nähe.', { gr: 130 }) },
      { t0: 2.8, t1: 5.8, bg: { clip: '09-gespraech-artist-kunde', ss: 2, x: 0.55 }, html: T.verlauf() + T.titel('Werbung zeigt\ndich *neuen Leuten*\nin deiner Nähe.', { y: 1060, gr: 116, breite: 960 }) },
      { t0: 5.8, t1: 9.0, bg: { farbe: 'bone' }, html: app('Wer Lust hat, fragt\n*direkt bei dir* an.', '05-uebersicht.png', { ring: [0.04, 0.47, 0.96, 0.56], text: 'Mit Motiv, Stelle und Größe.', gr: 96 }) },
      { t0: 9.0, t1: 12.4, bg: { farbe: 'rot' }, html: ende('Neue Kunden\nfür *dein Studio.*', 'Werbung auf Instagram und Facebook · ab 699 € im Monat, netto') },
    ],
  },
  {
    datum: '2026-12-23', slot: 'post', format: 'video', thema: 'planbar-anfragen-video', art: 'neu', musik: 'hiphop-tunnel-vision-audioway.mp3', cover: 1.5, stand: [1.5, 6.4, 8.8],
    caption: `Anfragen jede Woche, statt zu hoffen, dass jemand dein Profil findet.

Deine Werbung läuft jeden Tag. In der TattooLeadz-App siehst du, wie viele Anfragen reinkommen und was daraus wird: Beratung, Termin, Umsatz.

${CTA_SATZ}

Die App gehört zu Komplett und Premium, für Solo-Artists mit Assistent. App-Bilder mit Beispieldaten.`,
    alt: 'Reel: Tätowierer bei der Arbeit, Text: Anfragen jede Woche. Danach die TattooLeadz-App mit Kampagne und Monat, Beispieldaten.',
    szenen: [
      { t0: 0, t1: 2.6, bg: { clip: '05-artist-konzentriert-4k', ss: 14, x: 0.55 }, html: start('Anfragen\n*jede Woche.*', 'Werbung für dein Studio, ab 699 € im Monat, netto.', { gr: 160 }) },
      { t0: 2.6, t1: 4.8, bg: { clip: '10-beratung-motivauswahl-4k', ss: 2 }, html: T.verlauf() + T.titel('Statt zu hoffen,\ndass jemand\ndein Profil *findet.*', { y: 1060, gr: 116, breite: 960 }) },
      { t0: 4.8, t1: 7.6, bg: { farbe: 'bone' }, html: app('Du siehst, was\n*reinkommt.*', '03-kampagne.png', { ring: RING_KAMPAGNE_ANFRAGEN, gr: 112 }) },
      { t0: 7.6, t1: 9.8, bg: { farbe: 'bone' }, html: app('Und was daraus\n*wird.*', '07-monat-umsatz.png', { ring: [0.035, 0.383, 0.965, 0.68], gr: 112 }) },
      { t0: 9.8, t1: 12.8, bg: { farbe: 'rot' }, html: ende('Planbar Anfragen\nfür *dein Studio.*', 'Solo-Artist ab 699 € · Studio ab 990 € · im Monat, netto') },
    ],
  },
  {
    datum: '2026-12-24', slot: 'b2', format: 'video', thema: 'gebietsschutz-video', art: 'neu', musik: 'hiphop-shadow-souljaunit.mp3', musikStart: 4, cover: 3.4, stand: [1.2, 6.2, 10.2],
    caption: `Deine Stadt. Nur dein Studio.

Mit Premium arbeiten wir in deiner Stadt nur für dich. Dazu bekommst du jede Woche einen Strategie-Call, 20 Minuten, und bis zu 3 Aktionen gleichzeitig.

${CTA_SATZ}

TattooLeadz startet bei 699 € im Monat (Solo-Artist), fürs Studio ab 990 €. Premium mit Gebietsschutz: 1.990 € im Monat. Alles netto, monatlich kündbar, dazu 299 € Einrichtung einmalig und Werbebudget ab ca. 600 € im Monat, direkt an Meta.`,
    alt: 'Reel: Tattoostudio, Text: Deine Stadt. Nur dein Studio. Wir werben für kein anderes Studio in deiner Stadt, Premium mit Gebietsschutz, TattooLeadz-App mit laufender Aktion.',
    szenen: [
      { t0: 0, t1: 2.4, bg: { clip: '03-artist-maschine-ruecken', ss: 4 }, html: start('Deine Stadt.\n*Nur dein Studio.*', 'Gebietsschutz im Premium-Paket.', { gr: 140 }) },
      { t0: 2.4, t1: 4.6, bg: { clip: '01-ruecken-projekt-totale', ss: 6 }, html: T.verlauf() + T.titel('Wir werben für\n*kein anderes Studio*\nin deiner Stadt.', { y: 1060, gr: 116, breite: 960 }) },
      { t0: 4.6, t1: 8.4, bg: { farbe: 'bone' }, html: T.kicker('Premium · Gebietsschutz', { y: 250, farbe: 'var(--rotbtn)' }) + app('In deiner Stadt\narbeiten wir\n*nur für dich.*', '03-kampagne.png', { ring: [0.035, 0.33, 0.965, 0.48], gr: 96 }).replace('top:270px', 'top:310px') },
      { t0: 8.4, t1: 12.0, bg: { farbe: 'rot' }, html: ende('Deine Stadt.\n*Deine Anfragen.*', 'Pakete ab 699 € · Premium mit Gebietsschutz 1.990 € · im Monat, netto') },
    ],
  },
  {
    datum: '2026-12-25', slot: 'b2', format: 'video', thema: 'ein-monat-reicht-video', art: 'überarbeitet', alt_thema: 'kuendbar-video', musik: 'lofi-jazz-organ-holizna.mp3', cover: 3.4, stand: [1.4, 6.4, 9.0],
    caption: `Ein Monat reicht, um es zu sehen.

Starte, schau, wie sich dein Kalender füllt, und bleib nur, wenn es sich rechnet. Monatlich kündbar, keine Mindestlaufzeit.

In der TattooLeadz-App siehst du jeden Monat, wie viele Anfragen kamen und was daraus wurde.

${CTA_SATZ}`,
    alt: 'Reel: Stencil wird vorbereitet, Text: Ein Monat reicht zum Testen. Du siehst, was reinkommt. TattooLeadz-App, Reiter Monat. Monatlich kündbar.',
    szenen: [
      { t0: 0, t1: 2.6, bg: { clip: '06-stencil-vorbereiten-4k', ss: 2 }, html: start('Ein Monat\nreicht *zum Testen.*', 'Monatlich kündbar, keine Mindestlaufzeit.', { gr: 140 }) },
      { t0: 2.6, t1: 4.6, bg: { clip: '07-stencil-auftragen', ss: 9 }, html: T.verlauf() + T.titel('Du siehst,\nwas *reinkommt.*', { y: 1150, gr: 150 }) },
      { t0: 4.6, t1: 8.0, bg: { farbe: 'bone' }, html: app('Wie viele Anfragen kamen.\n*Was daraus wurde.*', '04-monat.png', { ring: RING_MONAT_KACHELN, gr: 84 }) },
      { t0: 8.0, t1: 9.8, bg: { farbe: 'ink' }, html: T.titel('Monatlich\nkündbar.', { y: 640, gr: 180 }) + T.titel('Keine\n*Mindestlaufzeit.*', { y: 1040, gr: 130, d: 0.5 }) },
      { t0: 9.8, t1: 12.8, bg: { farbe: 'rot' }, html: ende('Starte und\n*schau selbst.*', 'Ab 699 € im Monat, netto · monatlich kündbar') },
    ],
  },
  {
    datum: '2026-12-27', slot: 'post', format: 'video', thema: 'was-kostet-ein-tattoo-video', art: 'überarbeitet', alt_thema: 'was-antwortest-du-video', musik: 'lofi-fat-seth.mp3', cover: 2.2, stand: [2.2, 5.8, 8.6],
    caption: `Schluss mit „Was kostet ein Tattoo?“

Über deine Anfrageseite kommt jede Anfrage gleich mit Motiv, Stelle, Größe und Telefonnummer. Du rufst an, nennst deinen Preis und machst den Termin.

${CTA_SATZ}`,
    alt: 'Reel: Nachricht „Was kostet ein Tattoo?“, dann eine Anfrage in der TattooLeadz-App mit Motiv, Stelle, Größe und Telefonnummer.',
    szenen: [
      { t0: 0, t1: 3.0, bg: { clip: '05-artist-konzentriert-4k', ss: 22, x: 0.5 }, html: start('Kennst du?\n*Schluss damit.*', 'Anfragen mit Motiv, Stelle, Größe und Telefon.', { gr: 140, extra: `<div data-a="pop" data-d="0" style="background:#fff;color:#111;border-radius:40px 40px 40px 10px;padding:30px 40px;font:500 46px/1.25 Inter;box-shadow:0 20px 40px rgba(0,0,0,.35);margin-bottom:40px">Was kostet ein Tattoo?</div>` }) },
      { t0: 3.0, t1: 7.0, bg: { farbe: 'bone' }, html: app('Jede Anfrage\nkommt *komplett.*', '06-kundenkarte.png', { ring: RING_KUNDENKARTE, gr: 112, px: 440, pw: 540 }) + T.chip('Motiv', { x: 80, y: 820, d: 1.3 }) + T.chip('Stelle', { x: 80, y: 920, d: 1.6 }) + T.chip('Größe', { x: 80, y: 1020, d: 1.9 }) + T.chip('Telefon', { x: 80, y: 1120, d: 2.2 }) },
      { t0: 7.0, t1: 9.6, bg: { clip: '09-gespraech-artist-kunde', ss: 5, x: 0.5 }, html: T.verlauf() + T.titel('Du rufst an,\nnennst *deinen Preis*,\nmachst den Termin.', { y: 1060, gr: 112, breite: 960 }) },
      { t0: 9.6, t1: 13.0, bg: { farbe: 'rot' }, html: ende('Anfragen mit\n*allem, was du\nbrauchst.*', 'Eigene Anfrageseite in jedem Paket · ab 699 € im Monat, netto') },
    ],
  },
];

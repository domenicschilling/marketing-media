// Bilder und Slider des TattooLeadz-Vorrats 19.–28.12.2026 (plus 2 Reserven).
// Preise geprüft gegen tattooleadz.de/preise am 18.12.2026, 21:50 Uhr:
// Solo-Artist ab 699 €, Lead-Liste 990 €, Komplett 1.299 €, Premium 1.990 €, Assistent +149 €,
// Einrichtung 299 € einmalig, Werbebudget ab ca. 600 € im Monat (20 € am Tag) direkt an Meta, 15 € je weiterem Nutzer,
// alles netto, monatlich kündbar. „13.000+ Anfragen, Juli 2025 bis November 2026“ steht so auf tattooleadz.de.
import { CTA_SATZ } from './design.mjs';

const TAG = 'App 1.7 · Beispieldaten';
const PREISE_KLEIN = 'Alle Preise netto im Monat, zzgl. 19 % USt., monatlich kündbar.';

export const FEED = [
  // ---------------- 19.12. 12:35 · überarbeitet (rechnet-sich-das) ----------------
  {
    datum: '2026-12-19', slot: 'post', format: 'slider', thema: 'sieben-tattoos-bezahlt', art: 'überarbeitet', alt_thema: 'rechnet-sich-das',
    caption: `7 Tattoos im Monat. Dann ist deine Werbung bezahlt.

Komplett kostet 1.299 € im Monat. Dazu kommen zum Beispiel 600 € Werbebudget, die direkt an Meta gehen. Zusammen sind das 1.899 €. Bringt dir ein Tattoo im Schnitt 300 €, bist du nach 7 Tattoos durch. Jedes weitere bringt dir Umsatz.

Was deine Anfragen am Ende gebracht haben, siehst du in der TattooLeadz-App im Reiter Monat.

${CTA_SATZ}

Beispielrechnung, netto, ohne die einmalige Einrichtung von 299 €. Das Werbebudget legst du selbst fest. Umsatz ist nicht Gewinn.`,
    alt: 'TattooLeadz: 7 Tattoos im Monat, dann ist deine Werbung bezahlt. Rechnung als Kassenbon: Komplett 1.299 € plus 600 € Werbebudget gleich 1.899 € im Monat.',
    seiten: [
      { sys: 'bon', nr: '1 / 5', kicker: 'Rechnen wir mal', titel: '7 Tattoos im Monat.\n*Dann ist deine\nWerbung bezahlt.*', gr: 112, oben: 220,
        bon: { kopf: 'TATTOOLEADZ · KOMPLETT', zeilen: [['Paket Komplett', '1.299,00 €'], ['Werbebudget an Meta', '600,00 €']], summe: ['Im Monat', '1.899,00 €'] }, bonX: 230, bonY: 830, bonRot: 3, bonBreite: 760 },
      { sys: 'bon', nr: '2 / 5', kicker: 'Das kostet es', titel: '1.899 € im Monat.\n*Alles drin.*', gr: 96,
        bon: { kopf: 'TATTOOLEADZ · KOMPLETT', zeilen: [['Paket Komplett', '1.299,00 €'], ['Werbung, 10 Motive im Monat,', '', 1], ['Anfrageseite, App, Assistent', '', 1], ['Werbebudget an Meta', '600,00 €'], ['20 € am Tag, direkt an Meta', '', 1]], summe: ['Im Monat', '1.899,00 €'], fuss: 'netto · monatlich kündbar' }, bonX: 150, bonY: 500 },
      { sys: 'bon', nr: '3 / 5', kicker: 'Bei 300 € pro Tattoo', titel: 'Nach 7 Tattoos\n*bist du durch.*', gr: 104, gleichung: '1.899 € ÷ 300 € = 6,3', gleichungY: 640, gleichungGr: 60,
        unterGleichung: 'Das 8. Tattoo bringt dir Umsatz. Das 9. auch. Setz deinen eigenen Schnitt ein.' },
      { sys: 'hell', nr: '4 / 5', kicker: 'In der App', titel: 'Was deine\nAnfragen *gebracht\nhaben*, steht im\nReiter Monat.', gr: 64, breite: 520, oben: 230,
        text: 'Nach dem Termin tippst du „Tätowiert“ und trägst den Betrag ein.',
        phone: { src: '07-monat-umsatz.png', x: 618, y: 200, w: 400, ring: [0.035, 0.383, 0.965, 0.68], tag: TAG } },
      { sys: 'foto', nr: '5 / 5', bild: 'f05-artist.jpg', pos: '62% center', titel: 'Rechnen wir es\nfür *dein Studio* durch.', gr: 100, cta: true,
        klein: 'Beispielrechnung, netto, ohne 299 € Einrichtung. Das Werbebudget legst du selbst fest. Umsatz ist nicht Gewinn.' },
    ],
  },

  // ---------------- 20.12. 20:05 · überarbeitet (solo-rechenbeispiel, Budget korrigiert auf 600 €) ----------------
  {
    datum: '2026-12-20', slot: 'b2', format: 'slider', thema: 'solo-fuenf-tattoos', art: 'überarbeitet', alt_thema: 'solo-rechenbeispiel',
    caption: `Allein im Studio? 5 Tattoos, und die Werbung ist drin.

Als Solo-Artist zahlst du ab 699 € im Monat. Dazu kommen zum Beispiel 600 € Werbebudget, direkt an Meta. Zusammen 1.299 €. Bringt dir ein Tattoo im Schnitt 300 €, reichen 5 zusätzliche Tattoos.

Die Werbung läuft nur für dich und deine Arbeiten, mit 10 neuen Motiven im Monat. Jede Anfrage kommt mit Motiv, Stelle, Größe und Telefonnummer in deine Google-Tabelle und per Mail. Mit Assistent (+149 €) landet sie auch in der TattooLeadz-App.

${CTA_SATZ}

Beispielrechnung, netto, ohne die einmalige Einrichtung von 299 €. Umsatz ist nicht Gewinn.`,
    alt: 'TattooLeadz für Solo-Artists: 699 € plus 600 € Werbebudget sind 1.299 € im Monat. Bei 300 € pro Tattoo reichen 5 Tattoos.',
    seiten: [
      { sys: 'bon', rot: true, nr: '1 / 5', kicker: 'Für Solo-Artists', titel: 'Allein im Studio?\n*5 Tattoos, und die\nWerbung ist drin.*', gr: 104, oben: 220,
        bon: { kopf: 'TATTOOLEADZ · SOLO-ARTIST', zeilen: [['Solo-Artist', '699,00 €'], ['Werbebudget an Meta', '600,00 €']], summe: ['Im Monat', '1.299,00 €'] }, bonX: 230, bonY: 840, bonRot: -3, bonBreite: 760 },
      { sys: 'bon', rot: true, nr: '2 / 5', kicker: 'Das kostet es', titel: '1.299 € im Monat.', gr: 96,
        bon: { kopf: 'TATTOOLEADZ · SOLO-ARTIST', zeilen: [['Solo-Artist', '699,00 €'], ['Werbung nur für dich,', '', 1], ['10 neue Motive im Monat', '', 1], ['Werbebudget an Meta', '600,00 €'], ['20 € am Tag, direkt an Meta', '', 1]], summe: ['Im Monat', '1.299,00 €'], fuss: 'netto · monatlich kündbar' }, bonX: 150, bonY: 440, bonRot: 2 },
      { sys: 'bon', rot: true, nr: '3 / 5', kicker: 'Bei 300 € pro Tattoo', titel: 'Nach 5 Tattoos\n*ist alles bezahlt.*', gr: 104, gleichung: '1.299 € ÷ 300 € = 4,3', gleichungY: 640, gleichungGr: 60,
        unterGleichung: 'Jedes weitere Tattoo bringt dir Umsatz. Setz deinen eigenen Schnitt ein.' },
      { sys: 'hell', nr: '4 / 5', kicker: 'Nur für dich', titel: 'Deine Arbeiten.\n*Deine Anfragen.*', gr: 70, breite: 540, oben: 220,
        liste: ['Werbung auf Instagram und Facebook, eingerichtet und betreut', '10 neue Werbemotive im Monat', 'Eigene Anfrageseite: Motiv, Stelle, Größe, Nummer', 'Jede Anfrage in deiner Tabelle plus Mail'],
        phone: { src: '06-kundenkarte.png', x: 650, y: 300, w: 370, tag: 'Mit Assistent +149 € · App 1.7' },
        klein: 'Mit Assistent (+149 € im Monat) kommen die Anfragen auch in die TattooLeadz-App. Beispieldaten.' },
      { sys: 'foto', nr: '5 / 5', bild: 'p33931819.jpg', pos: 'center 30%', titel: 'Damit dein Kalender\n*auch allein voll wird.*', gr: 96, cta: true,
        klein: 'Beispielrechnung, netto, ohne 299 € Einrichtung. Umsatz ist nicht Gewinn.' },
    ],
  },

  // ---------------- 21.12. 12:35 · überarbeitet (schnaeppchenjaeger) ----------------
  {
    datum: '2026-12-21', slot: 'post', format: 'bild', thema: 'dein-motiv-dein-preis', art: 'überarbeitet', alt_thema: 'schnaeppchenjaeger',
    caption: `Anfragen für dein Motiv. Zu deinem Preis.

Deine Anzeigen zeigen deine eigenen Arbeiten. So fragen Kunden an, die genau deinen Stil wollen. Jede Anfrage kommt mit Motiv, Stelle, Größe und Telefonnummer. Du rufst an, nennst deinen Preis und machst den Termin.

${CTA_SATZ}`,
    alt: 'Tattoo-Beratung mit Motivbuch. Text: Anfragen für dein Motiv. Zu deinem Preis. Daneben die TattooLeadz-App mit einer Anfrage: Wolf, Realistic, Wade, 15 cm.',
    seiten: [
      { sys: 'foto', bild: 'f10-beratung.jpg', pos: 'center 28%', titel: 'Anfragen für\n*dein Motiv.*\nZu deinem Preis.', gr: 108, rechts: 72, unten: 90,
        text: 'Deine Anzeigen zeigen deine Arbeiten. Wer anfragt, will genau das.', textBreite: 900, cta: true,
        phone: { src: '06-kundenkarte.png', x: 700, y: 120, w: 320, h: 470, rot: 3, ring: [0.04, 0.142, 0.96, 0.27], tag: TAG } },
    ],
  },

  // ---------------- 22.12. 12:35 · neu ----------------
  {
    datum: '2026-12-22', slot: 'post', format: 'slider', thema: 'zeig-deinen-stil', art: 'neu',
    caption: `Zeig, was du am liebsten stichst. Wir machen Werbung genau damit.

Du schickst uns Fotos und Videos deiner Arbeiten. Wir machen daraus jeden Monat 10 neue Werbemotive für Instagram und Facebook und schneiden deine Videos zu fertigen Clips. Wer die Anzeige sieht, fragt für genau diesen Stil an.

${CTA_SATZ}`,
    alt: 'Slider: Tattoo-Arbeiten als Grundlage für Anzeigen, 10 neue Werbemotive im Monat, Anfrage mit Motiv in der TattooLeadz-App.',
    seiten: [
      { sys: 'foto', nr: '1 / 5', bild: 'p11619031.jpg', pos: 'center 35%', titel: 'Zeig, was du am\nliebsten stichst.', gr: 112, text: 'Wir machen Werbung genau damit.' },
      { sys: 'foto', nr: '2 / 5', bild: 'f07-stencil-arm.jpg', pos: 'center 40%', kicker: 'Schritt 1', titel: 'Du schickst Fotos\nund Videos deiner\n*Arbeiten.*', gr: 96 },
      { sys: 'foto', nr: '3 / 5', bild: 'p8997937.jpg', pos: 'center 40%', kicker: 'Schritt 2', titel: 'Wir machen daraus\n*10 neue Motive*\njeden Monat.', gr: 96, text: 'Bilder und Videos für Instagram und Facebook. Deine Videos schneiden wir zu fertigen Clips.' },
      { sys: 'hell', nr: '4 / 5', kicker: 'Schritt 3', titel: 'Wer die Anzeige\nsieht, fragt für\n*genau diesen\nStil* an.', gr: 66, breite: 540, oben: 230,
        text: 'Mit Motiv, Stelle und Größe.',
        phone: { src: '05-uebersicht.png', x: 620, y: 200, w: 400, h: 960, ring: [0.04, 0.47, 0.96, 0.56], tag: TAG } },
      { sys: 'foto', nr: '5 / 5', bild: 'f04-nadel.jpg', pos: '45% center', titel: 'Mehr Anfragen für\ndie Arbeiten,\n*die du liebst.*', gr: 100, cta: true },
    ],
  },

  // ---------------- 23.12. 20:05 · neu ----------------
  {
    datum: '2026-12-23', slot: 'b2', format: 'bild', thema: 'nur-tattoostudios', art: 'neu',
    caption: `Wir machen Werbung nur für Tattoostudios und Artists.

Darum kennen wir die Fragen, die Tattoo-Kunden stellen, und die Angaben, die du für ein Angebot brauchst: Motiv, Stelle, Größe. Über unsere Werbung haben von Juli 2025 bis November 2026 mehr als 13.000 Kunden bei Tattoostudios angefragt.

${CTA_SATZ}`,
    alt: 'Tätowiererin bei der Arbeit. Text: Wir machen Werbung nur für Tattoostudios. 13.000+ Anfragen für Tattoostudios seit Juli 2025.',
    seiten: [
      { sys: 'foto', bild: 'p33931819.jpg', pos: 'center 25%', kicker: 'Nur Tattoo. Sonst nichts.', titel: 'Wir machen Werbung\n*nur für Tattoostudios.*', gr: 98, unten: 90,
        text: '13.000+ Anfragen für Tattoostudios über unsere Werbung, Juli 2025 bis November 2026.', cta: true,
        phone: { src: '03-kampagne.png', x: 742, y: 120, w: 280, h: 470, rot: 4, tag: TAG } },
    ],
  },

  // ---------------- 24.12. 12:35 · neu ----------------
  {
    datum: '2026-12-24', slot: 'post', format: 'slider', thema: 'jeden-monat-wissen', art: 'neu',
    caption: `Du weißt jeden Monat, was dir deine Werbung bringt.

In der TattooLeadz-App siehst du im Reiter Kampagne, wie viele Anfragen gekommen sind, was die Werbung gekostet hat und was eine Anfrage im Schnitt kostet. Im Reiter Monat siehst du, wie viele daraus Termine wurden und welchen Umsatz sie gebracht haben.

Das Budget geht direkt an Meta, über dein eigenes Werbekonto. So siehst du jeden Euro.

${CTA_SATZ}

Die App gehört zu Komplett und Premium, für Solo-Artists mit Assistent. Bilder mit Beispieldaten.`,
    alt: 'Slider mit der TattooLeadz-App 1.7: Reiter Kampagne mit Anfragen und Werbekosten, Reiter Monat mit Umsatz aus den Anfragen. Beispieldaten.',
    seiten: [
      { sys: 'hell', nr: '1 / 5', titel: 'Du weißt jeden\nMonat, *was dir\ndeine Werbung\nbringt.*', gr: 74, breite: 560, oben: 260,
        phone: { src: '03-kampagne.png', x: 640, y: 170, w: 400, tag: TAG } },
      { sys: 'hell', nr: '2 / 5', kicker: 'Reiter Kampagne', titel: 'Anfragen,\nWerbekosten,\n*Kosten pro\nAnfrage.*', gr: 70, breite: 540, oben: 230, text: 'Für 7 Tage, 30 Tage oder den ganzen Monat.',
        phone: { src: '03-kampagne.png', x: 620, y: 200, w: 400, ring: [0.035, 0.555, 0.965, 0.815], tag: TAG } },
      { sys: 'hell', nr: '3 / 5', kicker: 'Reiter Monat', titel: 'Wie viele\nAnfragen zu\n*Terminen*\nwurden.', gr: 70, breite: 540, oben: 230,
        phone: { src: '04-monat.png', x: 620, y: 200, w: 400, ring: [0.035, 0.295, 0.965, 0.42], tag: TAG } },
      { sys: 'hell', nr: '4 / 5', kicker: 'Reiter Monat', titel: 'Und welchen\n*Umsatz* sie dir\ngebracht haben.', gr: 70, breite: 540, oben: 230, text: 'Das Budget geht direkt an Meta, über dein eigenes Werbekonto.',
        phone: { src: '07-monat-umsatz.png', x: 620, y: 200, w: 400, ring: [0.035, 0.383, 0.965, 0.68], tag: TAG } },
      { sys: 'foto', nr: '5 / 5', bild: 'f01-totale.jpg', pos: 'center 35%', titel: 'Werbung, bei der\ndu *jeden Euro*\nsiehst.', gr: 104, cta: true,
        klein: 'App in Komplett und Premium, für Solo-Artists mit Assistent (+149 €).' },
    ],
  },

  // ---------------- 25.12. 12:35 · neu ----------------
  {
    datum: '2026-12-25', slot: 'post', format: 'bild', thema: 'zwischen-den-jahren', art: 'neu',
    caption: `Frohe Weihnachten von TattooLeadz.

Zwischen den Jahren ist es im Studio oft ruhiger. Nimm dir 15 Minuten. Danach weißt du, ob Werbung für dein Studio im Januar Sinn ergibt und was sie dir bringen kann. Ab dem Gespräch läuft deine Werbung in ca. 5 Werktagen.

${CTA_SATZ}`,
    alt: 'Kalender Dezember 2026 mit markiertem Gesprächstermin zwischen den Jahren. Text: Zwischen den Jahren ist Zeit für 15 Minuten.',
    seiten: [
      { sys: 'kalender', kicker: 'Frohe Weihnachten', titel: 'Zwischen den Jahren\nist Zeit für *15 Minuten.*', gr: 70, oben: 190,
        text: 'Danach weißt du, was Werbung deinem Studio im Januar bringen kann.', textBreite: 900,
        monat: { name: 'Dezember 2026', start: 1, tage: 31, markiert: { 28: '15 Min.' } }, kalY: 520, kalBreite: 620, zelleH: 72,
        phone: { src: '03-kampagne.png', x: 742, y: 520, w: 280, h: 480, rot: 3, tag: TAG }, cta: true, klein: 'Gespräch am Telefon, kostenlos und unverbindlich.' },
    ],
  },

  // ---------------- 26.12. 12:35 · überarbeitet (pakete-nebeneinander) ----------------
  {
    datum: '2026-12-26', slot: 'post', format: 'slider', thema: 'welches-paket', art: 'überarbeitet', alt_thema: 'pakete-nebeneinander',
    caption: `Welches Paket füllt deinen Kalender?

Allein oder ganzes Team, Anfragen selbst beantworten oder sofort antworten lassen:
Solo-Artist ab 699 €, Lead-Liste 990 €, Komplett 1.299 €, Premium 1.990 €, jeweils im Monat.

In jedem Paket machen wir die Werbung für dich, mit 10 neuen Motiven im Monat und deiner eigenen Anfrageseite. Welches passt, klären wir im Gespräch.

${CTA_SATZ}

${PREISE_KLEIN} Dazu kommen 299 € Einrichtung einmalig und das Werbebudget ab ca. 600 € im Monat, direkt an Meta.`,
    alt: 'Slider mit den vier TattooLeadz-Paketen: Solo-Artist ab 699 €, Lead-Liste 990 €, Komplett 1.299 € mit TattooLeadz-App, Premium 1.990 €.',
    seiten: [
      { sys: 'foto', nr: '1 / 6', bild: 'f03-artist.jpg', pos: 'center 30%', titel: 'Welches Paket\n*füllt deinen\nKalender?*', gr: 118, text: 'Ab 699 € im Monat, netto, monatlich kündbar.' },
      { sys: 'paket', nr: '2 / 6', kicker: 'Wenn du allein arbeitest', name: 'Solo-Artist', preis: 'ab 699 €', fuer: 'Werbung nur für dich und deine Arbeiten.',
        liste: ['10 neue Werbemotive im Monat', 'Eigene Anfrageseite', 'Anfragen in deiner Tabelle plus Mail', 'Assistent mit App für 149 € dazu buchbar'], band: 'p29004935.jpg', bandPos: 'center 45%', klein: PREISE_KLEIN },
      { sys: 'paket', nr: '3 / 6', kicker: 'Wenn ihr gern selbst antwortet', name: 'Lead-Liste', preis: '990 €', fuer: 'Werbung für dein Studio, Anfragen direkt in deine Liste.',
        liste: ['10 neue Werbemotive im Monat', 'Deine Videos als fertige Werbeclips', 'Eigene Anfrageseite', 'Jede Anfrage in der Tabelle plus Mail'], band: 'f07-stencil-arm.jpg', bandPos: 'center 55%', klein: PREISE_KLEIN },
      { sys: 'paket', empfohlen: true, nr: '4 / 6', kicker: 'Empfohlen', name: 'Komplett', preis: '1.299 €', fuer: 'Alles aus Lead-Liste. Dazu antwortet ein Assistent sofort und fasst nach.',
        liste: ['Team-Postfach in der TattooLeadz-App', 'Kampagne und Monat auf einen Blick'],
        phone: { src: '04-monat.png', x: 690, y: 640, w: 330, h: 560, tag: TAG }, klein: PREISE_KLEIN },
      { sys: 'paket', nr: '5 / 6', kicker: 'Wenn du in deiner Stadt Gas geben willst', name: 'Premium', preis: '1.990 €', fuer: 'Alles aus Komplett. Dazu ist deine Stadt nur für dich.',
        liste: ['Gebietsschutz in deiner Stadt', 'Strategie-Call jede Woche, 20 Minuten', 'Bis zu 3 Aktionen gleichzeitig', 'TattooLeadz Kalender'], band: 'f01-totale.jpg', bandPos: 'center 40%', klein: PREISE_KLEIN },
      { sys: 'foto', nr: '6 / 6', bild: 'f10-beratung.jpg', pos: 'center 30%', titel: 'Welches passt,\nklären wir in\n*15 Minuten.*', gr: 104, cta: true,
        klein: 'Dazu: 299 € Einrichtung einmalig, Werbebudget ab ca. 600 € im Monat direkt an Meta.' },
    ],
  },

  // ---------------- 26.12. 20:05 · neu ----------------
  {
    datum: '2026-12-26', slot: 'b2', format: 'bild', thema: 'ab-wann-rechnet-es-sich', art: 'neu',
    caption: `Was bringt dir ein Tattoo im Schnitt? Dann weißt du, ab wann sich deine Werbung bezahlt macht.

Solo-Artist ab 699 € plus 600 € Werbebudget, oder fürs Studio Komplett 1.299 € plus 600 € Werbebudget. Bei 300 € pro Tattoo sind das 5 bzw. 7 Tattoos im Monat, bei 500 € 3 bzw. 4, bei 800 € 2 bzw. 3.

Deinen echten Schnitt zeigt dir später die TattooLeadz-App im Reiter Monat.

${CTA_SATZ}

Beispielrechnung, netto, ohne die einmalige Einrichtung von 299 €. Umsatz ist nicht Gewinn.`,
    alt: 'Tabelle: Ab wie vielen Tattoos im Monat sich die Werbung bezahlt macht, bei 300, 500 und 800 € pro Tattoo, für Solo-Artist und Komplett.',
    seiten: [
      { sys: 'tabelle', kicker: 'Rechne mit deinem Schnitt', titel: 'Ab wann rechnet\nsich *deine Werbung?*', text: 'So viele Tattoos im Monat, dann ist alles bezahlt.',
        kopf: ['Pro Tattoo', 'Solo-Artist\nab 699 €', 'Komplett\n1.299 €'], zeilen: [['300 €', '5', '7'], ['500 €', '3', '4'], ['800 €', '2', '3']], tabY: 560, tabBreite: 600,
        phone: { src: '07-monat-umsatz.png', x: 712, y: 540, w: 310, h: 470, top: 0.3, ring: [0.035, 0.383, 0.965, 0.68], tag: 'Dein Schnitt · App 1.7' },
        cta: true, klein: 'Beispiel, netto, je plus 600 € Werbebudget an Meta, ohne 299 € Einrichtung. Umsatz ist nicht Gewinn.' },
    ],
  },

  // ---------------- 27.12. 20:05 · neu ----------------
  {
    datum: '2026-12-27', slot: 'b2', format: 'bild', thema: 'du-stichst-wir-werben', art: 'neu',
    caption: `Du stichst. Wir machen die Werbung.

Wir richten deine Werbung auf Instagram und Facebook ein und betreuen sie laufend. Jeden Monat bekommst du 10 neue Motive, deine Videos schneiden wir zu fertigen Werbeclips. Du kümmerst dich um deine Kunden.

${CTA_SATZ}`,
    alt: 'Nahaufnahme: Tattoo wird gestochen. Text: Du stichst. Wir machen die Werbung. Daneben die TattooLeadz-App mit dem Reiter Kampagne.',
    seiten: [
      { sys: 'foto', bild: 'f04-nadel.jpg', pos: '42% center', titel: 'Du stichst.\n*Wir machen\ndie Werbung.*', gr: 124, unten: 90,
        text: 'Einrichten, betreuen, jeden Monat 10 neue Motive.', textBreite: 900, cta: true,
        phone: { src: '03-kampagne.png', x: 742, y: 120, w: 280, h: 470, rot: -3, tag: TAG } },
    ],
  },

  // ---------------- 28.12. 12:35 · überarbeitet (solo-mythos) ----------------
  {
    datum: '2026-12-28', slot: 'post', format: 'slider', thema: 'solo-mythos', art: 'überarbeitet', alt_thema: 'solo-mythos',
    caption: `Werbung nur für dich, auch wenn du allein arbeitest.

Für Solo-Artists läuft die Werbung nur für dich und deine Arbeiten, mit 10 neuen Motiven im Monat und deiner eigenen Anfrageseite. Damit dein Kalender auch allein voll wird.

Ab 699 € im Monat, plus Werbebudget ab ca. 600 € direkt an Meta. Willst du Anfragen gleich in der App und einen Assistenten, der sofort antwortet, buchst du ihn für 149 € dazu.

${CTA_SATZ}

${PREISE_KLEIN} Einrichtung 299 € einmalig.`,
    alt: 'Slider: Werbung nur für dich. TattooLeadz für Solo-Artists ab 699 € im Monat.',
    seiten: [
      { sys: 'foto', nr: '1 / 5', bild: 'p12802253.jpg', pos: 'center 40%', kicker: 'Für Solo-Artists', titel: 'Werbung\n*nur für dich.*', gr: 124 }, // Verkaufston 19.12. (Teil 5): vorher Einwand + „Falsch.“
      { sys: 'foto', nr: '2 / 5', bild: 'f06-stencil.jpg', pos: 'center 35%', kicker: 'Solo-Artist', titel: 'Ein eigenes Paket\n*für Artists,*\ndie allein arbeiten.', gr: 96 },
      { sys: 'hell', nr: '3 / 5', kicker: 'Jeden Monat', titel: '10 neue Motive.\n*Bilder und Videos.*', gr: 76, breite: 560, oben: 230,
        text: 'Aus deinen Fotos und Videos. Deine Clips schneiden wir zu fertiger Werbung.',
        phone: { src: '06-kundenkarte.png', x: 650, y: 330, w: 370, h: 760, tag: 'Mit Assistent · App 1.7' },
        klein: 'Anfragen kommen in deine Tabelle plus Mail, mit Assistent (+149 €) auch in die App. Beispieldaten.' },
      { sys: 'bon', rot: true, nr: '4 / 5', kicker: 'Was es kostet', titel: 'Ab 699 € im Monat.', gr: 100,
        bon: { kopf: 'TATTOOLEADZ · SOLO-ARTIST', zeilen: [['Solo-Artist', 'ab 699,00 €'], ['Werbebudget an Meta', 'ab ca. 600 €'], ['Assistent mit App', '+149,00 €'], ['nur wenn du willst', '', 1], ['Einrichtung einmalig', '299,00 €']], fuss: 'netto · monatlich kündbar' }, bonX: 120, bonY: 520, bonRot: -2, bonBreite: 840 },
      { sys: 'foto', nr: '5 / 5', bild: 'p13578476.jpg', pos: 'center 35%', titel: 'Damit dein Kalender\n*auch allein* voll wird.', gr: 96, cta: true },
    ],
  },

  // ---------------- 28.12. 20:05 · neu ----------------
  {
    datum: '2026-12-28', slot: 'b2', format: 'bild', thema: 'aktion-als-anlass', art: 'neu',
    caption: `Eine gute Aktion gibt Kunden einen Grund, jetzt anzufragen.

Wir bauen die Aktion mit dir: Angebot, Anzeigen und eigene Anfrageseite. In der TattooLeadz-App siehst du, wie sie läuft, mit Anfragen, Werbekosten und dem, was daraus wurde. Mit Premium laufen bis zu 3 Aktionen gleichzeitig.

${CTA_SATZ}`,
    alt: 'TattooLeadz-App 1.7, Reiter Kampagne: Läuft gerade Wunschtattoo-Aktion, mit Anfragen und Werbekosten. Beispieldaten.',
    seiten: [
      { sys: 'hell', dunkel: true, kicker: 'Aktionen', titel: 'Eine gute Aktion\ngibt Kunden\n*einen Grund,\njetzt anzufragen.*', gr: 66, breite: 560, oben: 230,
        text: 'Wir bauen Angebot, Anzeigen und Anfrageseite. Du siehst in der App, wie sie läuft.',
        phone: { src: '03-kampagne.png', x: 650, y: 170, w: 380, h: 790, ring: [0.035, 0.33, 0.965, 0.48], tag: TAG }, cta: true, ctaUnten: true },
    ],
  },

  // ---------------- Reserve 1 ----------------
  {
    datum: 'reserve-1', slot: 'post', format: 'bild', thema: 'was-willst-du-mehr', art: 'neu (Reserve)',
    caption: `Was willst du für dein Studio mehr?

Mehr Neukunden, größere Projekte, Lücken kurzfristig füllen oder jede Woche planbar Anfragen. Sag es uns im Gespräch. Wir schauen auf deinen Kalender und deine Stadt und sagen dir, ob Werbung bei dir gerade Sinn ergibt.

${CTA_SATZ}`,
    alt: 'Tattoostudio mit Ringlicht. Text: Was willst du mehr? Mehr Neukunden, größere Projekte, Lücken füllen, planbar Anfragen.',
    seiten: [
      { sys: 'foto', bild: 'p10207369.jpg', pos: 'center 30%', kicker: 'Was willst du mehr?', titel: 'Mehr Neukunden.\nGrößere Projekte.\nLücken füllen.\n*Jede Woche Anfragen.*', gr: 88, unten: 90, cta: true,
        phone: { src: '05-uebersicht.png', x: 742, y: 110, w: 280, h: 440, rot: 3, tag: TAG } },
    ],
  },

  // ---------------- Reserve 2 ----------------
  {
    datum: 'reserve-2', slot: 'b2', format: 'bild', thema: 'wir-fuellen-deinen-kalender', art: 'neu (Reserve)',
    caption: `Wir füllen deinen Kalender.

Wir machen Werbung auf Instagram und Facebook für dein Studio, aus deinen eigenen Arbeiten. Neue Kunden fragen direkt bei dir an, mit Motiv, Stelle und Größe. Was daraus wird, siehst du in der TattooLeadz-App.

${CTA_SATZ}`,
    alt: 'Tattoo-Artist bei der Arbeit. Text: Wir füllen deinen Kalender. Daneben die TattooLeadz-App mit dem Reiter Monat.',
    seiten: [
      { sys: 'foto', bild: 'f03-artist.jpg', pos: 'center 25%', titel: 'Wir füllen\n*deinen Kalender.*', gr: 130, unten: 90, cta: true,
        text: 'Werbung auf Instagram und Facebook für dein Studio. Neue Kunden fragen direkt bei dir an.', textBreite: 900,
        phone: { src: '04-monat.png', x: 742, y: 110, w: 280, h: 440, rot: -3, tag: TAG } },
    ],
  },
];

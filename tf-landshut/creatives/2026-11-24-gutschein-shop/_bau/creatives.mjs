// Schreibt texte.md und je Motiv creative.json aus EINER Quelle (damit Texte und Dateien nie auseinanderlaufen).
// Aufruf (Repo-Hauptordner): node content/tf-landshut/creatives/2026-11-24-gutschein-shop/_bau/creatives.mjs
import fs from "fs";
import path from "path";
import { HIER, STUDIO, STUFEN } from "./bauteile.mjs";

const ZIEL = path.resolve(HIER, "..");
const DATUM = "2026-11-24";
const LINK = `${STUDIO.link}?utm_source=meta&utm_campaign=gutschein-2026&utm_content={{ad.name}}`;
// Angebot oben auf der Seite je Anzeige (?g=); ohne Eintrag zeigt die Seite ihr Standard-Angebot Nr. 4 (für 375 € kaufen, 500 € bekommen)
const G = { "02-nr5": "nr5", "03-nr4": "nr4", "04-nr1": "nr1", "05-letzte-chance": "frei", "06-video": "nr5" };
// Prüfrunde 1 (24.11.2026): Anzeige und Seite müssen dasselbe Angebot zeigen. Ohne ?g= zeigt die Seite Nr. 4 (per GET geprüft:
// H1 „Für 375 € kaufen, 500 € bekommen*“, og:title ebenso). Darum steigt 01 (Link ohne ?g=) mit Nr. 4 ein, nicht mit Nr. 5.
// Harte Prüfung unten: stufe eines Motivs = Angebot, das die Seite zu seinem Link oben zeigt.
const SEITE_STANDARD = 4;
const seitenStufe = (ordner) => { const g = G[ordner]; if (!g) return SEITE_STANDARD; const t = /^nr([1-5])$/.exec(g); return t ? Number(t[1]) : null; };
// Korrektur-Runde 1 nach „unbegrenzt“ (24.11.2026, Sicherung _alt-endspurt/unbegrenzt-k1/): ads-build-pro.mjs Z. 359 hängt jede
// story.jpg an Stories UND Reels (story, facebook_reels, reels), der Plan bucht Reels in derselben Anzeigengruppe, und Platzierungen
// gelten in Meta nur je Anzeigengruppe. Ein Vermerk „Reels abwählen“ war darum nicht umsetzbar. Jetzt sind die Story-Bilder für
// Stories UND Reels gebaut: alle Schrift (Logo, Kopfzeile, Formel, Unterzeile, Kleingedrucktes mit Bedingung, Knopf, Studio- und
// Google-Zeile) liegt im sicheren Feld x 72–1008, y 270–1240 (Video: y bis 1248); darunter nur Hintergrund (harte Prüfung in
// bilder.mjs, Zonen-Bilder in _bau/pruef/). Eine Datei für beide Platzierungen.
// Korrektur-Runde 2 nach „unbegrenzt“ (24.11.2026, Sicherung _alt-endspurt/unbegrenzt-k2/): je Motiv drei Dateien. ads-build-pro.mjs
// Z. 351–364 (files.reels): story.jpg nur noch in Stories, reels.jpg nur in Reels. Story-Bild nutzt die Höhe bis y 1530 (Karte und
// Angebot größer), Reels-Bild bleibt im sicheren Reels-Feld y 270–1240. VORAUSSETZUNG: diese files.reels-Stelle in ads-build-pro.mjs
// muss auf main sein (Stand 24.11. nur lokal geändert), sonst liefe story.jpg auch in Reels (Ablauf Schritt 3 im Plan).
const PLATZ_BILD = (feed, story, reels) => `Feed: ${feed}. Stories: ${story} (Schrift, Knopf und Kleingedrucktes in x 72–1008, y 270–1530 von 1920; darunter liegt die Story-Leiste). Reels: ${reels} (alle Schrift in x 72–1008, y 270–1240; unter y 1240, wo in Reels Metas Leiste liegt, nur Hintergrund). ads-build-pro hängt files.reels nur an Reels und story.jpg dann nur an Stories (Z. 351–364). Das Kleingedruckte steht in Stories und Reels direkt unter dem Angebot über dem Knopf.`;
// Korrektur-Runde 2: Meta bekommt je Anzeige nur Primärtext 1, Überschrift 1 und Beschreibung 1 (ads-build-pro.mjs Z. 290 copyOf mit
// v = 0, Z. 349 ohne a.variant, Z. 357 bodies/titles/descriptions je genau ein Text; Plan ohne a.copy/a.variant). Texte 2 und 3 sind
// Reserve für spätere eigene Anzeigen und gehen so NICHT live.
const LIVE_TEXTE = "Live geht nur Primärtext 1, Überschrift 1 und Beschreibung 1 (ads-build-pro.mjs Z. 290 copyOf mit Variante 0, Z. 357 je genau ein Text; der Plan setzt kein a.copy und kein a.variant). Primärtexte 2 und 3 und Überschriften 2 und 3 sind Reserve und gehen so nicht live. Sollen sie laufen: je Variante eine eigene Anzeige im Plan mit a.copy (nur mit Domenics OK).";
const STARTSPERRE = "PFLICHT: Anzeigen erst hochladen und einschalten, wenn die neue Shop-Fassung mit Domenics OK auf tattoofin.de live ist (die alte Live-Seite wertet ?g= nicht aus). Danach jeden Link einmal per GET prüfen: richtiges Angebot oben und im Kauf-Fenster vorgewählt.";
const linkFuer = (ordner) => (G[ordner] ? LINK.replace("?", `?g=${G[ordner]}&`) : LINK);
// Botschaft „kaufen, bekommen“ (Domenic 24.11.2026): bezahlter Betrag zuerst, Wert danach. Bedingung wortgleich mit Seite und München.
const BED = "Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.";
// Einstieg je Stufe (muss in jedem Primärtext der Stufen-Motive in den ersten 125 Zeichen stehen, Prüfung unten)
const EINSTIEG = (nr) => `Du kaufst einen Tattoo-Gutschein für ${STUFEN[nr].preis} und bekommst ${STUFEN[nr].wert}.`;
// Meta-Überschrift je Stufe (Domenic: „Gutschein für 200 € kaufen, 300 € bekommen“)
const UEBERSCHRIFT = (nr) => `Gutschein für ${STUFEN[nr].preis} kaufen, ${STUFEN[nr].wert} bekommen`;
// Ziel-Seite (24.11.2026): Jede Anzeige verlinkt mit ?g=<Nummer> (G unten). Die Seite zeigt diesen Gutschein oben und wählt ihn
// im Kauf-Fenster vor. Gebaut in ~/mm-tfm-design (seiteAnpassen/heroAusLink).
// Vorher stand hier fest ?g=nr5 (auch bei 04-nr1, das aber ?g=nr1 trägt) → jetzt je Motiv aus G.
const SEITE_HERO = (ordner) => `Ziel-Seite: Der Link trägt ?g=${G[ordner]}, die Seite zeigt dieses Angebot oben und wählt es im Kauf-Fenster vor.`;
// Liste in Reihenfolge Nr. 1–5 wie auf Bild 01: bezahlt → bekommen
const LISTE = [1, 2, 3, 4, 5].map((nr) => `${STUFEN[nr].preis} → ${STUFEN[nr].wert}`).join(" · ");
const FOTOS = { datei: "brands/tf-landshut/photos/ (Instagram des Studios)", was: "Echte Arbeiten aus Tattoo Fashion Landshut, auf das Tattoo zugeschnitten, keine Personen/Gesichter erkennbar, Studio-Wasserzeichen weggeschnitten" };
const LOGO = { datei: "brands/tattoofashion-munich/logo.png (Zeile MUNICH weggeschnitten)", was: "Original-Logo Tattoo Fashion, Schriftzug LANDSHUT in Oswald darunter (wie auf den Instagram-Bildern des Studios)" };

const MOTIVE = [
  {
    // Prüfrunde 1 (24.11.): stufe 4 statt 5, weil der Link ohne ?g= auf der Seite oben Nr. 4 zeigt (375 → 500)
    ordner: "01-uebersicht", key: "gs-shop-uebersicht", stufe: 4, angle: "Übersicht: groß „Du bekommst mehr,“ (weiß) und „als du zahlst.*“ (gold, mit Punkt wie im Video), darüber klein „Tattoo-Gutscheine zur Weihnachtsaktion“ als Eyebrow, darunter alle fünf Aktions-Gutscheine als Liste mit Spalten „Du zahlst → Du bekommst*“ (je Zeile z. B. 1.500 € → 2.000 €, der Wert gold und größer), Unterzeile „Online sofort als PDF oder direkt im Studio.“, als Geschenk verpackt (Band quer, Schleife), Lichterkette, Frist oben rechts",
    files: { feed: "feed.jpg", story: "story.jpg", reels: "reels.jpg" }, quellen: [LOGO],
    platzierung: PLATZ_BILD("feed.jpg", "story.jpg", "reels.jpg"),
    primaryTexts: [
      `${EINSTIEG(4)}\nTattoo-Gutscheine zur Weihnachtsaktion gibt es bei Tattoo Fashion Landshut nur bis 24.12. um 16 Uhr. Du bekommst mehr, als du zahlst.\n${LISTE}\nOnline kommt der Gutschein sofort als PDF per E-Mail. Im Studio bekommst du ihn auch.\n${BED}`,
      `${EINSTIEG(4)} Suchst du noch ein Geschenk für einen Tattoo-Fan?\nBeim größten Gutschein von Tattoo Fashion Landshut zahlst du 1.500 € und bekommst 2.000 €.\nDas Motiv sucht sich der Beschenkte selbst aus. Der Gutschein gilt für alle Leistungen, auch für Piercing. Er lässt sich in Teilen einlösen.\nOnline bezahlst du mit Karte, Apple Pay oder Google Pay und bekommst den Gutschein sofort als PDF per E-Mail. Du kannst ihn auch direkt bei uns im Studio kaufen.\nDie Aktion läuft bis 24.12. um 16 Uhr. ${BED}`,
      `${EINSTIEG(4)} Du bekommst mehr, als du zahlst.\nDas ist die Weihnachtsaktion von Tattoo Fashion Landshut. Den Gutschein gibt es online sofort als PDF oder direkt bei uns im Studio.\nBis 24.12. um 16 Uhr. ${BED}`,
    ],
    headlines: [UEBERSCHRIFT(4), "Tattoo-Gutscheine zur Weihnachtsaktion", "Nur bis 24.12., 16 Uhr"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    hinweis: "Ziel-Seite: Der Link trägt kein ?g=, die Seite zeigt oben ihr Standard-Angebot Nr. 4 (Gutschein für 375 € kaufen, 500 € bekommen). Darum steigen Überschrift 1 und alle drei Primärtexte mit Nr. 4 ein (Prüfrunde 1, 24.11.). Bild und Primärtext 1 zeigen alle fünf Stufen, Primärtext 2 nennt Nr. 4 und Nr. 1. Alle Stufen sind bis 24.12., 16 Uhr unbegrenzt kaufbar (Domenic 24.11.).",
  },
  {
    ordner: "02-nr5", key: "gs-shop-nr5", stufe: 5, angle: "Nr. 5: Gutschein für 200 € kaufen, 300 € bekommen (Einstiegsangebot) – oben klein „Tattoo-Gutschein“, groß „Für 200 € kaufen,“ (weiß) und „300 € bekommen*“ (gold, größer), darunter „Weihnachts-Gutschein, sofort als PDF per E-Mail.“ (Schreibweise wie auf der Karte und im echten PDF), Gutschein wie das echte PDF und die Karte oben auf der Seite (schwarz-gold mit Goldrahmen, rotes Band links und oben mit Schleife, „GUTSCHEIN“ in Gold, Betrag in Gold, „Weihnachts-Gutschein“ statt Aktions-Nummer, Logo LANDSHUT, Code-Kasten mit QR) auf Tannenzweigen, Siegel „+100 € geschenkt*“ an der Ecke unten rechts (lässt den QR-Code frei), unter dem Knopf „Oder direkt bei uns im Studio“",
    files: { feed: "feed.jpg", story: "story.jpg", reels: "reels.jpg" }, quellen: [LOGO],
    platzierung: PLATZ_BILD("feed.jpg", "story.jpg", "reels.jpg"),
    primaryTexts: [
      `${EINSTIEG(5)}\nDas ist der Weihnachts-Gutschein von Tattoo Fashion Landshut. Die Aktion endet am 24.12. um 16 Uhr. Du kannst den Gutschein online kaufen und hast ihn sofort als PDF. Oder du holst ihn direkt bei uns im Studio.\n${BED}`,
      `${EINSTIEG(5)} Ein Geschenk für jemanden, der ein neues Tattoo will.\nMotiv und Termin macht der Beschenkte mit Tattoo Fashion Landshut aus. Piercing geht auch.\nDie Aktion läuft nur bis 24.12. um 16 Uhr. Online kommt der Gutschein sofort als PDF per E-Mail. Im Studio bekommst du ihn auch.\n${BED}`,
      `${EINSTIEG(5)} Du bekommst mehr, als du zahlst.\nDas ist das Weihnachtsangebot von Tattoo Fashion Landshut bis 24.12. um 16 Uhr.\nOnline ist der Gutschein sofort als PDF da. Du bekommst ihn auch direkt bei uns im Studio.\n${BED}`,
    ],
    headlines: [UEBERSCHRIFT(5), "Nur bis 24.12., 16 Uhr", "Du bekommst mehr, als du zahlst"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    hinweis: SEITE_HERO("02-nr5"),
  },
  {
    ordner: "03-nr4", key: "gs-shop-nr4", stufe: 4, angle: "Nr. 4 mit Einwand-Haken „Keine Ahnung, welches Tattoo?“ – Gutschein für 375 € kaufen, 500 € bekommen, Motiv sucht der Beschenkte aus; reine Typografie: klein „Tattoo-Gutschein“, „Für 375 € kaufen,“ (weiß), „500 €“ riesig in Gold zwischen zwei Tannenzweigen, „bekommen*“ (gold), Pille „+125 € geschenkt*“; bewusst ohne Karte und Siegel, damit es ein anderes Motiv ist als 02/04; unter dem Knopf „Oder direkt bei uns im Studio“",
    files: { feed: "feed.jpg", story: "story.jpg", reels: "reels.jpg" }, quellen: [LOGO],
    platzierung: PLATZ_BILD("feed.jpg", "story.jpg", "reels.jpg"),
    primaryTexts: [
      `${EINSTIEG(4)} Keine Ahnung, welches Tattoo es werden soll?\nMit dem Gutschein von Tattoo Fashion Landshut sucht sich der Beschenkte das Motiv selbst aus.\nDie Aktion endet am 24.12. um 16 Uhr. Online bezahlst du mit Karte, Apple Pay oder Google Pay und hast das PDF sofort im Postfach. Im Studio gibt es den Gutschein auch.\n${BED}`,
      `${EINSTIEG(4)} Welches Motiv es wird, entscheidet der Beschenkte selbst.\nDen Termin macht er direkt mit Tattoo Fashion Landshut aus. Der Gutschein lässt sich auch in Teilen einlösen.\nDas Angebot gilt nur bis 24.12. um 16 Uhr. Du kaufst ihn online und hast sofort das PDF. Oder du holst ihn bei uns im Studio.\n${BED}`,
      `${EINSTIEG(4)} Das Motiv sucht sich der Beschenkte aus.\nBei Tattoo Fashion Landshut gibt es diesen Gutschein bis 24.12. um 16 Uhr.\nOnline kommt der Gutschein sofort als PDF. Oder du kaufst ihn direkt bei uns im Studio.\n${BED}`,
    ],
    headlines: [UEBERSCHRIFT(4), "Das Motiv sucht der Beschenkte aus", "Nur bis 24.12. · sofort als PDF"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    hinweis: SEITE_HERO("03-nr4"),
  },
  {
    ordner: "04-nr1", key: "gs-shop-nr1", stufe: 1, angle: "Nr. 1: Gutschein für 1.500 € kaufen, 2.000 € bekommen, für ein großes Motiv oder mehrere Sitzungen – oben klein „Tattoo-Gutschein“, groß „Für 1.500 € kaufen,“ (weiß) und „2.000 € bekommen*“ (gold, größer), darunter „Für ein großes Motiv oder mehrere Sitzungen.“, Gutschein wie das echte PDF und die Karte oben auf der Seite (schwarz-gold mit Goldrahmen, rotes Band links und oben mit Schleife, „GUTSCHEIN“ in Gold, Betrag in Gold, „Weihnachts-Gutschein“ statt Aktions-Nummer, Logo LANDSHUT, Code-Kasten mit QR), Siegel „+500 € geschenkt*“ an der Ecke unten rechts (lässt den QR-Code frei), unter dem Knopf „Oder direkt bei uns im Studio“, mit echter Arbeit aus dem Studio (Stier, Oberarm, ohne Farbfilter); Fassung ohne Foto liegt in _varianten/04-nr1/ (wird nicht hochgeladen)",
    files: { feed: "feed.jpg", story: "story.jpg", reels: "reels.jpg" }, varianten: { feedOhneFoto: "../_varianten/04-nr1/feed-ohne-foto.jpg", storyOhneFoto: "../_varianten/04-nr1/story-ohne-foto.jpg", reelsOhneFoto: "../_varianten/04-nr1/reels-ohne-foto.jpg" }, quellen: [LOGO, { datei: "brands/tf-landshut/photos/ig-18124643785604065-1.jpg", was: "Echte Arbeit aus Tattoo Fashion Landshut (Stier, Oberarm), auf das Tattoo zugeschnitten, keine Person/kein Gesicht erkennbar; im Bild beschriftet „Aus unserem Studio“" }],
    platzierung: PLATZ_BILD("feed.jpg", "story.jpg", "reels.jpg"),
    primaryTexts: [
      `${EINSTIEG(1)}\nDer Gutschein reicht für ein großes Motiv oder mehrere Termine bei Tattoo Fashion Landshut.\nOnline kommt er sofort als PDF per E-Mail. Du bekommst ihn auch direkt bei uns im Studio. Die Aktion läuft bis 24.12. um 16 Uhr.\n${BED} Der Gutschein lässt sich in Teilen einlösen.`,
      `${EINSTIEG(1)} Kennst du einen Tattoo-Fan, der ein großes Motiv plant?\nDer Gutschein von Tattoo Fashion Landshut gilt für alle Leistungen, auch für Piercing. Er lässt sich in Teilen einlösen.\nDu kaufst ihn online und hast sofort das PDF. Oder du holst ihn direkt bei uns im Studio. Bis 24.12. um 16 Uhr.\n${BED}`,
      `${EINSTIEG(1)} Du bekommst mehr, als du zahlst.\nDen Weihnachts-Gutschein von Tattoo Fashion Landshut gibt es bis 24.12. um 16 Uhr. Online kommt er sofort als PDF. Du kannst ihn auch direkt bei uns im Studio kaufen.\n${BED}`,
    ],
    headlines: [UEBERSCHRIFT(1), "Nur bis 24.12. · für ein großes Motiv", "Du bekommst mehr, als du zahlst"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    hinweis: `Domenic bei der Freigabe das Foto (Stier) ausdrücklich zeigen. Gefällt es nicht, die Fassung ohne Foto nehmen: _varianten/04-nr1/feed-ohne-foto.jpg, story-ohne-foto.jpg und reels-ohne-foto.jpg vor dem Hochladen als feed.jpg, story.jpg und reels.jpg nach 04-nr1/ kopieren. Sie liegt außerhalb von 04-nr1/, damit push-local-media.sh nur die Bilder hochlädt, die die Anzeige braucht. ${SEITE_HERO("04-nr1")}`,
  },
  {
    ordner: "05-letzte-chance", key: "gs-shop-letzte-chance", angle: "Letzte Chance / Geschenk vergessen: Wertgutschein mit Wunschbetrag ab 50 €, sofort als PDF per E-Mail, auch noch an Heiligabend – Bild ohne Aktions-Gutschein, ohne Nummer und ohne Frist (Kalenderblatt 24, Gutschein wie das echte PDF und die Karte oben auf der Seite, mit „Wunschbetrag“ in Gold statt Betrag; „sofort per E-Mail“ steht nur oben im Kasten; unter dem Knopf „Oder direkt bei uns im Studio“)",
    files: { feed: "feed.jpg", story: "story.jpg", reels: "reels.jpg" }, quellen: [LOGO],
    platzierung: PLATZ_BILD("feed.jpg", "story.jpg", "reels.jpg"),
    primaryTexts: [
      `Noch kein Geschenk? Der Tattoo-Gutschein kommt sofort per E-Mail.\nDu kaufst ihn online bei Tattoo Fashion Landshut und kannst das PDF ausdrucken oder weiterschicken. Das geht auch noch an Heiligabend. Im Studio bekommst du den Gutschein auch.\nDen Wertgutschein gibt es mit Wunschbetrag ab 50 €. Bis 24.12. um 16 Uhr gibt es außerdem die Aktions-Gutscheine der Weihnachtsaktion.\nFür Aktions-Gutscheine gilt: ${BED}`,
      `Geschenk vergessen? Kauf den Tattoo-Gutschein von Tattoo Fashion Landshut jetzt online. Er ist sofort in deinem Postfach.\nDu bezahlst mit Karte, Apple Pay oder Google Pay und kannst das PDF ausdrucken oder weiterschicken.\nDen Betrag ab 50 € wählst du selbst. Online geht das auch noch an Heiligabend. Oder du kaufst den Gutschein direkt bei uns im Studio.`,
      `Noch kein Geschenk für einen Tattoo-Fan?\nBei Tattoo Fashion Landshut gibt es den Gutschein mit Wunschbetrag ab 50 €. Online kommt er sofort als PDF. Im Studio bekommst du ihn auch.`,
    ],
    headlines: ["Noch kein Geschenk? Gutschein ab 50 €", "Sofort als PDF · auch an Heiligabend", "Für alle Leistungen, auch Piercing"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    hinweis: "Fassung Wunschbetrag: Das Bild zeigt keinen Aktions-Gutschein, keine Nummer, keinen festen Betrag und keine Frist (der Wertgutschein ist im Shop ganzjährig kaufbar). Stärkste Phase ab ca. 18.12. Primärtext 1 nennt die Aktions-Gutscheine (bis 24.12., 16 Uhr); läuft die Anzeige über die Frist hinaus, nur noch Primärtext 2 und 3.",
  },
  {
    // Botschaft „kaufen, bekommen“ (Domenic 24.11.2026): nur noch die Fassung ohne Stimme ist Anzeige-Datei. Die Fassungen mit Stimme
    // (reel.mp4, reel-ohne-fotos.mp4, cover.jpg, Kontaktbögen) entfallen; Upload-Schutz 24.11.: unverändert verschoben nach
    // _mit-stimme-entfallen/06-video/, damit push-local-media.sh sie nicht hochlädt. Unbegrenzt (24.11.): keine Stückzahl mehr.
    ordner: "06-video", key: "gs-shop-video", stufe: 5, angle: "Motion-Spot ohne Stimme, 33,9 s, nur Musik, alles als Schrift (Fassungen mit Stimme entfallen, Domenic 24.11.): ab Bild 0 oben klein „Tattoo-Gutschein“ und „Für 200 € kaufen,“ (weiß), darunter fliegt der 300-€-Gutschein herein (Karte wie das echte PDF und die Karte oben auf der Seite: schwarz-gold, rotes Band links und oben, „Weihnachts-Gutschein“, Logo, QR-Code), Schleife springt auf, Siegel „+100 € geschenkt*“ neben der Karte, darunter „300 € bekommen*“ (ganze Zeile gold, größer als Zeile 1), Pille „Nur bis 24.12., 16 Uhr“ und die Bedingung → „Du bekommst mehr,“ (weiß) / „als du zahlst.*“ (gold, wie Bild 01) mit allen fünf Gutscheinen, darüber „Du zahlst → Du bekommst*“, unter jeder Karte „1.500 € → 2.000 €“ usw. (Wert gold) → Karte 2.000 €, darunter klein „Tattoo-Gutschein“, dann zuerst „Für 1.500 € kaufen,“, dann „2.000 € bekommen*“ (ca. 3 s ganz lesbar) → Motiv frei (Arbeiten aus dem Studio im 3D-Karussell) → online, sofort als PDF, darunter „Oder direkt bei uns im Studio“ → bis 24.12., 16 Uhr → Logo, Knopf, Google, Frist „Nur bis 24.12., 16 Uhr“, Karte mit „Tattoo-Gutschein“ (klein) und „Für 200 € kaufen, 300 € bekommen*“ daneben, Bedingung. Bilder, Ablauf und Musik wie vorher.",
    files: { reel: "reel-ohne-stimme.mp4", cover: "cover-ohne-stimme.jpg" },
    fassungen: {
      "reel-ohne-stimme.mp4": "Anzeige-Datei: ohne Stimme, nur Musik (ca. −14 LUFS), mit Arbeiten aus dem Studio, 33,9 s; Schrift „kaufen, bekommen“, ohne Mengenangabe (unbegrenzt, 24.11.); Titelbild cover-ohne-stimme.jpg",
      "../_mit-stimme-entfallen/06-video/reel.mp4": "mit Stimme entfällt (Domenic 24.11.) – alte Botschaft, nicht hochladen; unverändert verschoben (md5 gleich), mit cover.jpg und Kontaktbogen",
      "../_mit-stimme-entfallen/06-video/reel-ohne-fotos.mp4": "mit Stimme entfällt (Domenic 24.11.) – alte Botschaft, nicht hochladen; unverändert verschoben (md5 gleich), mit Kontaktbogen",
      // Korrektur-Runde 1 nach „unbegrenzt“: altes Sprecher-Skript (Mengen-Andeutung, alte Botschaft) aus 06-video verschoben
      "../_mit-stimme-entfallen/06-video/sprechertext.txt": "Sprecher-Skript der entfallenen Fassung mit Stimme (alte Botschaft) – nur Archiv; unverändert verschoben (md5 gleich), mit sprechertext-abgleich.txt",
    }, quellen: [LOGO, FOTOS, { datei: "music/hiphop-tunnel-vision-audioway.mp3", was: "Musik „Tunnel Vision – Hip-Hop/Rap Beat Loop“, AudioWay, CC0 1.0, https://freesound.org/s/546149/ (für den Spot verdichtet; die kurzen Takt-Stopps werden mit demselben Beat auf dem Raster gefüllt, damit es in Pausen und am Ende keine Tonlöcher gibt)" }],
    primaryTexts: [
      `${EINSTIEG(5)} Noch kein Geschenk für einen Tattoo-Fan?\nDu bekommst mehr, als du zahlst. Online kommt der Gutschein bei Tattoo Fashion Landshut sofort als PDF per E-Mail. Oder du kaufst ihn direkt bei uns im Studio. Die Aktion endet am 24.12. um 16 Uhr.\n${BED}`,
      `${EINSTIEG(5)} Du bekommst mehr, als du zahlst.\nDas Motiv sucht sich der Beschenkte selbst aus.\nDu kaufst den Gutschein online bei Tattoo Fashion Landshut und hast sofort das PDF. Oder du holst ihn direkt bei uns im Studio.\nDie Aktion läuft bis 24.12. um 16 Uhr. ${BED}`,
      `${EINSTIEG(5)}\nBei Tattoo Fashion Landshut gibt es Tattoo-Gutscheine zur Weihnachtsaktion.\nOnline hast du den Gutschein sofort als PDF. Im Studio gibt es ihn auch. Bis 24.12. um 16 Uhr.\n${BED}`,
    ],
    headlines: [UEBERSCHRIFT(5), "Du bekommst mehr, als du zahlst", "Nur bis 24.12., 16 Uhr"],
    descriptions: ["Online oder im Studio · Tattoo Fashion Landshut"],
    ton: { musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop (AudioWay, CC0)", quelle: "https://freesound.org/s/546149/", geraeusche: "keine" },
    tonMitStimmeEntfallen: "Fassung ohne Stimme, nur Musik. Die Fassungen mit Sprecherin entfallen (Domenic 24.11.2026) und liegen in _mit-stimme-entfallen/06-video/.",
    platzierung: "Reels, Stories und Feed (ads-build-pro: type „reel“ = ein Creative für alle Platzierungen der Anzeigengruppe). Im Feed zeigt Meta das 9:16-Video im 4:5-Ausschnitt (y 285–1635 von 1920). Korrektur-Runde 2: alle Szenen 5,5 % kleiner und tiefer gesetzt (szenen.js VERD), damit oben im Feed ca. 50 px Rand bleiben. Geprüft: alle Schrift, Logo, Knopf und Bedingung liegen in y 335–1248 (pruefen.mjs --clip ohne-stimme prüft das sichere Feld x 65–1015, y 335–1248), also in Reels, Stories und im 4:5-Ausschnitt des Feeds ganz sichtbar, oben mit Rand.",
    bau: "Botschaft „kaufen, bekommen“ (24.11.2026), nur Fassung ohne Stimme neu: 1) node spots/tf-gutschein-shop-landshut/bauen.mjs · 2) node spots/tf-gutschein-shop-landshut/pruefen.mjs --clip ohne-stimme (sicheres Feld) · 3) node spots/tools/render-spot.mjs tf-gutschein-shop-landshut --clip=ohne-stimme (nur unter der Render-Sperre, nie zwei schwere Jobs gleichzeitig) · 4) bash spots/tf-gutschein-shop-landshut/abschluss.sh ohne-stimme (legt das neue Bild unter die unveränderte Tonspur der vorigen Fassung aus _alt-endspurt/kaufen-bekommen/06-video/reel-ohne-stimme.mp4, Ton kopiert statt neu gemischt; md5 der dekodierten Tonspur vorher = nachher, und macht cover-ohne-stimme.jpg bei 2,5 s) · 5) npm run abnahme -- content/tf-landshut/creatives/2026-11-24-gutschein-shop/06-video/reel-ohne-stimme.mp4. Die Schrift-Änderungen gelten in szenen.js nur für ?clip=ohne-stimme. abschluss.sh ohne Zusatz (Fassungen mit Stimme) bricht ab (Upload-Schutz).",
    hinweis: "Ziel-Seite: Link mit ?g=nr5, die Seite zeigt dieses Angebot (Gutschein für 200 € kaufen, 300 € bekommen) oben und wählt es vor. Primärtexte nennen nur Nr. 5 (keine Liste). Domenic bei der Freigabe ausdrücklich auf die Szene ab ca. 15,5 s zeigen (Arbeiten aus dem Studio im Karussell). Eine Fassung ohne Stimme und ohne Studio-Fotos gibt es nicht; reel-ohne-fotos.mp4 hat Stimme und entfällt. Die Fassung zeigt alles als Schrift: Tattoo-Gutschein für 200 € kaufen, 300 € bekommen, +100 € geschenkt*, nur bis 24.12., 16 Uhr, Du bekommst mehr, als du zahlst (alle fünf), für 1.500 € kaufen, 2.000 € bekommen, Motiv frei, online sofort als PDF per E-Mail oder im Studio, bis 24.12., 16 Uhr, Knopf mit Für 200 € kaufen, 300 € bekommen*. Alle Gutscheine sind bis zur Frist unbegrenzt kaufbar (Domenic 24.11.).",
  },
];

// Prüfungen: Überschriften max. 40 Zeichen, keine verbotenen Wörter, keine Vorlagen-Ketten (Korrektur-Runde 1),
// jeder Primärtext nennt das Studio (Domenic 24.11.: online UND vor Ort; Meta zeigt oft nur eine Textvariante)
// Korrektur-Runde 1 nach „unbegrenzt“: „Weihnachtspreis“ setzt einen Preis-Rahmen („du zahlst weniger“) statt „du bekommst mehr“
// (und liest sich wie eine Preisermäßigung) → raus, ersetzt durch „zur Weihnachtsaktion“
const VERBOTEN = /(nur im studio|nur online|unter\s+wert|beträge|streichpreis|statt\s+\d|gratis|kostenlos|last minute|sale|deal|rabatt|weihnachtspreis)/i;
// Vorlagen-Ketten, die ein Prüfer als KI-Muster gefunden hat (angehängte Kommas ohne eigenes Verb, Doppelpunkt nach dem Studionamen)
const KETTE = /(online kaufen, sofort|, sofort als pdf|, davon gibt es|, bei tattoo fashion|, von tattoo fashion|landshut, nur|landshut: |, oder direkt|nicht\s+\S+(\s+\S+)?,\s+sondern)/i;
// Botschaft „kaufen, bekommen“ (Domenic 24.11.2026): nie mehr „<Betrag> € Tattoo“, nie „weniger, als …“, nie Wert vor Preis
// („300 € für 200 €“), jeder Primärtext eines Stufen-Motivs bringt den Einstieg der Stufe in den ersten 125 Zeichen,
// Überschrift 1 = Formel der Stufe. Die Formel-Überschrift darf länger als 40 Zeichen sein (Domenic gibt den Wortlaut vor,
// „Gutschein für 1.500 € kaufen, 2.000 € bekommen“ hat 46), höchstens 50; alle anderen Überschriften bleiben bei max. 40.
const BETRAG_TATTOO = /\d\s?€\s+Tattoo(?![-\p{L}])/u;
const WENIGER = /(zahlst du weniger|du zahlst weniger|weniger, als|weniger als (drauf|auf dem))/i;
const zahl = (s) => Number(s.replace(/\./g, ""));
// Unbegrenzt (Domenic 24.11.2026): Mengenaussagen sind verboten (harte Prüfung unten, auch über die fertigen Dateien)
// In Bildbeschreibung, Hinweisen und den fertigen Dateien (creative.json, texte.md): jede Knappheits-/Stückaussage
const MENGE_DATEI = /(st(ü|ue)ck|ausverkauft|vergeben|genau\s+einmal|nur\s+einmal|kommt\s+(\S+\s+)?nicht\s+wieder|ist\s+(er|sie|es)\s+weg|insgesamt\s+nur|noch\s+\d+\s+von|solange\s+(er|sie|es|der|vorrat)\b|vorrat|limitiert|pausen-?regel|pausieren,\s+sobald)/i;
const MENGE = /(st(ü|ue)ck|ausverkauft|vergeben|einmal|einzig|insgesamt|\b21\b|noch\s+\d+\s+von|kommt\s+(\S+\s+)?nicht\s+wieder|ist\s+(er|sie|es)\s+weg|solange|vorrat|limitiert|begrenzt|knapp|nur\s+(noch\s+)?\d+(?!\s*(€|uhr|\.\d)))/i;
// Mehrkauf (Domenic 27.11.2026): keine Grenze je Person/Käufer mehr („1 Aktions-Gutschein pro Person“, „pro Person ein …“ usw.)
const PRO_PERSON = /(\b(pro|je)\s+(person|kopf|käufer\S*|kunde\S*)\b|\b(1|ein|einen)\s+(aktions-)?gutschein(e)?\s+(pro|je)\b)/i;
const wertVorPreis = (t) => [...t.matchAll(/([\d.]+)\s?€\s+für\s+([\d.]+)\s?€/g)].find((x) => zahl(x[1]) > zahl(x[2]));
for (const m of MOTIVE) {
  m.headlines.forEach((h, i) => {
    const formel = m.stufe && h === UEBERSCHRIFT(m.stufe);
    if ([...h].length > (formel ? 50 : 40)) throw new Error(`Überschrift zu lang (${[...h].length}): ${h}`);
  });
  if (m.stufe && m.headlines[0] !== UEBERSCHRIFT(m.stufe)) throw new Error(`${m.ordner}: Überschrift 1 ist nicht „${UEBERSCHRIFT(m.stufe)}“`);
  // Prüfrunde 1: Anzeige und Seite zeigen dasselbe Angebot (Link ohne ?g= → Seiten-Standard Nr. 4)
  if (m.stufe && seitenStufe(m.ordner) !== m.stufe) throw new Error(`${m.ordner}: Anzeige steigt mit Nr. ${m.stufe} ein, die Seite zeigt zum Link (${G[m.ordner] ? "?g=" + G[m.ordner] : "ohne ?g="}) oben Nr. ${seitenStufe(m.ordner) ?? "–"}`);
  // Korrektur-Runde 1 nach „unbegrenzt“: ads-build-pro hängt story.jpg an Stories UND Reels (Z. 359), Platzierungen gelten je
  // Anzeigengruppe → kein Vermerk „Reels abwählen“ mehr (nicht umsetzbar). Jedes Bildmotiv mit Story-Datei sagt „Stories und Reels“
  // und nennt jede Story-Datei; das Video läuft auch im Feed (4:5-Ausschnitt geprüft), also kein „Nicht im Feed“.
  if (/abwählen|nicht im feed/i.test(m.platzierung || "")) throw new Error(`${m.ordner}: Platzierungs-Vermerk, der sich in Meta je Anzeige nicht umsetzen lässt: „${m.platzierung.match(/abwählen|nicht im feed/i)[0]}“`);
  // Korrektur-Runde 2: jedes Bildmotiv hat feed, story (nur Stories) und reels (nur Reels); die Platzierung nennt alle drei
  if (m.files.story) {
    if (!m.files.reels || !m.files.feed) throw new Error(`${m.ordner}: files braucht feed, story und reels`);
    for (const d of [m.files.feed, m.files.story, m.files.reels]) if (!m.platzierung.includes(d)) throw new Error(`${m.ordner}: Platzierung nennt ${d} nicht`);
    if (!/Stories: story\.jpg/.test(m.platzierung) || !/Reels: reels\.jpg/.test(m.platzierung)) throw new Error(`${m.ordner}: Platzierung ordnet story/reels nicht zu`);
  }
  for (const t of [...m.primaryTexts, ...m.headlines, ...m.descriptions]) {
    if (VERBOTEN.test(t)) throw new Error(`Verbotenes Wort in ${m.ordner}: ${t.match(VERBOTEN)[0]}`);
    if (BETRAG_TATTOO.test(t)) throw new Error(`${m.ordner}: „<Betrag> € Tattoo“ statt Gutschein: „${t.match(BETRAG_TATTOO)[0]}“`);
    if (WENIGER.test(t)) throw new Error(`${m.ordner}: alte Botschaft „weniger zahlen“: „${t.match(WENIGER)[0]}“`);
    const wv = wertVorPreis(t); if (wv) throw new Error(`${m.ordner}: Wert vor Preis „${wv[0]}“ (erst der bezahlte Betrag, dann der Wert)`);
  }
  // Prüfung 24.11. (Abgleich mit München): jeder Primärtext eines Stufen-Motivs BEGINNT mit dem Formel-Satz
  if (m.stufe) m.primaryTexts.forEach((t, i) => {
    if (!t.startsWith(EINSTIEG(m.stufe))) throw new Error(`${m.ordner} Primärtext ${i + 1}: beginnt nicht mit „${EINSTIEG(m.stufe)}“`);
  });
  // Unbegrenzt (Domenic 24.11.2026): keine Stückzahl, keine Mengen-Andeutung in Anzeigentexten, Bildbeschreibung und Hinweisen.
  // Knappheit nur über die Frist. „solange …“ stand in Landshut nie als „Solange der Vorrat reicht“ in Anzeigentexten → ganz verboten.
  for (const t of [...m.primaryTexts, ...m.headlines, ...m.descriptions]) {
    const mg = MENGE.exec(t); if (mg) throw new Error(`${m.ordner}: Mengenaussage „${mg[0]}“ in „${t.slice(Math.max(0, mg.index - 30), mg.index + 30)}“`);
  }
  for (const t of [m.angle, m.hinweis]) if (/weihnachtspreis/i.test(t)) throw new Error(`${m.ordner}: Preis-Wort „Weihnachtspreis“ in Beschreibung/Hinweis`);
  for (const t of [m.angle, m.hinweis, m.platzierung || "", m.bau || "", JSON.stringify(m.fassungen || {})]) {
    const mg = MENGE_DATEI.exec(t); if (mg) throw new Error(`${m.ordner}: Mengenaussage „${mg[0]}“ in Beschreibung/Hinweis`);
  }
  // Mehrkauf (Domenic 27.11.2026, Sicherung _alt-endspurt/vor-mehrfachkauf/): Kunden dürfen mehrere Aktions-Gutscheine kaufen.
  // Vorher stand hier: Grenze je Käufer bleibt, weil der Shop sie durchsetzt (aktionJeKaeufer: 1). Jetzt hart verboten in allen
  // Texten (auch Reserve), Bildbeschreibung, Hinweisen und den fertigen Dateien (creative.json, texte.md, Prüfung unten).
  for (const t of [...m.primaryTexts, ...m.headlines, ...m.descriptions, m.angle, m.hinweis, m.platzierung || "", m.bau || "", JSON.stringify(m.fassungen || {})]) {
    const pp = PRO_PERSON.exec(t); if (pp) throw new Error(`${m.ordner}: Grenze je Person „${pp[0]}“ (Mehrkauf erlaubt, Domenic 27.11.)`);
  }
  // Bedingung wortgleich mit Seite und München („danach der Kaufpreis“), nie mehr „bezahlte Betrag“
  for (const t of m.primaryTexts) {
    if (/bezahlte Betrag/.test(t)) throw new Error(`${m.ordner}: alte Bedingung „bezahlte Betrag“ statt „Kaufpreis“`);
    // Korrektur-Runde 1 nach „unbegrenzt“: Bedingung immer wortgleich (vorher reichte „danach der Kaufpreis bis 31.12.2029“)
    if (/31\.03\.2027|31\.12\.2029/.test(t) && !t.includes(BED)) throw new Error(`${m.ordner}: Bedingung nicht im Wortlaut „${BED}“`);
    // Korrektur-Runde 1: der feste Satz „Du bekommst mehr, als du zahlst.“ steht immer wortgleich (mit Punkt, eigener Satz)
    const satz = (t.match(/mehr,?\s+als\s+du\s+zahlst/gi) || []).length, wortgleich = t.split("Du bekommst mehr, als du zahlst.").length - 1;
    if (satz !== wortgleich) throw new Error(`${m.ordner}: „Du bekommst mehr, als du zahlst.“ nicht wortgleich in „${t.match(/.{0,40}mehr,?\s+als\s+du\s+zahlst.?/i)[0]}“`);
  }
  // Korrektur-Runde 2: eine Schreibweise wie auf der Karte und im echten PDF: „Weihnachts-Gutschein“
  for (const t of [m.angle, m.hinweis, ...m.primaryTexts, ...m.headlines, ...m.descriptions]) if (/weihnachtsgutschein/i.test(t)) throw new Error(`${m.ordner}: Schreibweise „Weihnachtsgutschein“ statt „Weihnachts-Gutschein“`);
  // Prüfrunde 2 (Werberecht): jedes „geschenkt“ (Bildbeschreibung und Anzeigentexte) trägt das Sternchen auf die Bedingung
  for (const t of [m.angle, ...m.primaryTexts, ...m.headlines, ...m.descriptions]) if (/geschenkt(?!\s*\*)/i.test(t)) throw new Error(`${m.ordner}: „geschenkt“ ohne Sternchen: „${t.match(/.{0,30}geschenkt.{0,10}/i)[0]}“`);
  for (const t of m.primaryTexts) if (KETTE.test(t)) throw new Error(`Vorlagen-Kette in ${m.ordner}: „${t.match(KETTE)[0]}“`);
  // Domenic 24.11.: online UND im Studio. Jede Textvariante und die Beschreibung nennen das Studio.
  m.primaryTexts.forEach((t, i) => { if (!/im Studio/i.test(t)) throw new Error(`${m.ordner} Primärtext ${i + 1} nennt das Studio nicht`); });
  for (const d of m.descriptions) if (!/im Studio/i.test(d)) throw new Error(`${m.ordner} Beschreibung nennt das Studio nicht`);
}

// creative.json je Motiv
for (const m of MOTIVE) {
  const obj = {
    id: `${DATUM}-gutschein-shop/${m.ordner}`, date: DATUM, brand: "tf-landshut", studio: "Tattoo Fashion Landshut (Tattoofin st_ybbij1eOoS9l)",
    key: m.key, angle: m.angle, ctaType: "SHOP_NOW",
    primaryTexts: m.primaryTexts, headlines: m.headlines, descriptions: m.descriptions, liveTexte: LIVE_TEXTE,
    files: m.files, link: linkFuer(m.ordner), pixel: "1324284036136356",
    ...(m.varianten ? { varianten: m.varianten } : {}),
    quellen: m.quellen,
    ...(m.ton ? { ton: m.ton } : {}),
    ...(m.tonMitStimmeEntfallen ? { tonMitStimmeEntfallen: m.tonMitStimmeEntfallen } : {}),
    ...(m.platzierung ? { platzierung: m.platzierung } : {}),
    ...(m.fassungen ? { fassungen: m.fassungen } : {}),
    ...(m.bau ? { bau: m.bau } : {}),
    startsperre: STARTSPERRE,
    hinweis: m.hinweis,
    freigabe: "OFFEN – nur mit Domenics Creative-OK hochladen/einschalten; Ziel-Link erst nach Live-Gang des Shops",
  };
  const json = JSON.stringify(obj, null, 2) + "\n";
  const mgd = MENGE_DATEI.exec(json); if (mgd) throw new Error(`${m.ordner}/creative.json: Mengenaussage „${mgd[0]}“`);
  if (/weihnachtsgutschein/i.test(json)) throw new Error(`${m.ordner}/creative.json: Schreibweise „Weihnachtsgutschein“`);
  { const pp = PRO_PERSON.exec(json); if (pp) throw new Error(`${m.ordner}/creative.json: Grenze je Person „${pp[0]}“`); }
  if (/Pixie/i.test(JSON.stringify([obj.ton, obj.stimme, obj.voice, obj.voiceover, obj.produktion]))) throw new Error(`${m.ordner}: Stimme im Ton-Vermerk`);
  if (obj.id !== `${DATUM}-gutschein-shop/${m.ordner}`) throw new Error(`${m.ordner}: id ≠ Ordnerpfad`);
  fs.mkdirSync(path.join(ZIEL, m.ordner), { recursive: true });
  fs.writeFileSync(path.join(ZIEL, m.ordner, "creative.json"), json);
}

// texte.md
const zeilen = (t) => t.split("\n").map((z) => `> ${z}`).join("\n");
let md = `# Meta-Texte · Weihnachts-Gutscheine (online und im Studio) · Tattoo Fashion Landshut

**${STARTSPERRE}**

Stand 27.11.2026 (Mehrkauf, Domenic 27.11.: Kunden dürfen mehrere Aktions-Gutscheine kaufen. Die Höchstmenge für einen Käufer ist aus allen Primärtexten (auch Reserve), aus Zeile 2 der Fußnote der Bilder 01–04 (Feed, Story, Reels, auch die Fassungen ohne Foto) und aus der Fußnote der Endkarte des Videos raus; „solange verfügbar“ bleibt dort klein an seiner Stelle. Sonst nichts geändert (Pixelvergleich alt/neu: nur das Kleingedruckte, Tonspur bitgleich); Sicherung in \`_alt-endspurt/vor-mehrfachkauf/\`. Davor Korrektur-Runde 2 nach „unbegrenzt“, 24.11.: je Bild drei Dateien, \`story.jpg\` nur für Stories (Schrift bis y 1530, Karte und Angebot größer) und \`reels.jpg\` nur für Reels (wie vorher, y 270–1240), 03 Reels ohne Tannenzweige an der 500, Bild 01 „als du zahlst.*“ mit Punkt, Video Szene B gleich gesetzt (Zeile 2 gold, mit Punkt), Schreibweise „Weihnachts-Gutschein“ wie auf der Karte, Kalender-Ringe auf 05 höher, Video ohne Stimme 5,5 % kleiner und tiefer (im Feed oben ca. 50 px Rand), Puls auf der ganzen Zeile „2.000 € bekommen*“ bzw. „300 € bekommen*“, Primärtexte 02/1, 03/2, 04/3 runder, klar markiert, welche Texte live gehen; Sicherung in \`_alt-endspurt/unbegrenzt-k2/\`. Davor Korrektur-Runde 1 nach „unbegrenzt“: Story-Bilder 01–05 für Stories UND Reels gebaut (Bedingung direkt unter dem Angebot; alle Schrift samt Knopf, Studio- und Google-Zeile in y 270–1240, darunter nur Hintergrund), Vermerk „Reels abwählen“ entfällt; Video läuft auch im Feed (4:5-Ausschnitt geprüft); „Du zahlst → Du bekommst*“ mit Sternchen; Video Szene C und Endkarte mit „Tattoo-Gutschein“ über der Formel; „solange verfügbar“ auf der Endkarte von der goldenen Frist-Zeile in die kleine Fußnote; „zur Weihnachtsaktion“ statt Preis-Wort; fester Satz „Du bekommst mehr, als du zahlst.“ und Bedingung überall wortgleich; alte Sprechertexte nach \`_mit-stimme-entfallen/06-video/\`; Sicherung in \`_alt-endspurt/unbegrenzt-k1/\`. Davor: Unbegrenzt, Domenic 24.11.: alle Aktions-Gutscheine sind bis zur Frist ohne Mengengrenze kaufbar; jede Mengenangabe ist aus Bildern, Video und Texten raus, Knappheit nur noch über die Frist „Nur bis 24.12., 16 Uhr“; Primärtexte beginnen mit dem Formel-Satz; Siegel auf 02/04 lässt den QR-Code frei; Sicherung in \`_alt-endspurt/vor-unbegrenzt/\`. Prüfrunde 2: Siegel und Pille „+100 € geschenkt*“ mit Sternchen auf die Bedingung, Bilder 02–04 neu; Sicherung in \`_alt-endspurt/kaufen-bekommen-k2/\`. Prüfrunde 1 zur Botschaft „kaufen, bekommen“: 01 steigt mit Nr. 4 ein wie die Seite ohne \`?g=\`, Bild 01 groß „Du bekommst mehr, als du zahlst*“, Story-Bilder nur für Stories; Sicherung in \`_alt-endspurt/kaufen-bekommen-k1/\`. Botschaft „kaufen, bekommen“, Domenic 24.11.: erst der bezahlte Betrag, dann der Wert, betont; vorher Korrektur-Runde 1: Studio in jeder Textvariante, ganze Sätze statt Ketten, Gutschein-Karte im Look des echten PDFs; Sicherung der vorigen Fassung in \`_alt-endspurt/kaufen-bekommen/\`) · Entwurf, nichts hochgeladen, nichts live. Freigabe offen (Domenic). Erzeugt aus \`_bau/creatives.mjs\` (dieselbe Quelle wie die creative.json-Dateien).

**Ziel-Link (Grundform, je Anzeige mit \`?g=\` siehe creative.json):**
\`${LINK}\`

**CTA-Typ (alle):** \`SHOP_NOW\` („Jetzt kaufen“) · **Pixel:** 1324284036136356

**Angebot (geprüft gegen die Shop-Vorgabe):** Nr. 1 für 1.500 € kaufen, 2.000 € bekommen · Nr. 2 für 1.250 € kaufen, 1.500 € bekommen · Nr. 3 für 750 € kaufen, 1.000 € bekommen · Nr. 4 für 375 € kaufen, 500 € bekommen · Nr. 5 für 200 € kaufen, 300 € bekommen. Alle ohne Mengengrenze bis zur Frist (Domenic 24.11.2026). Wertgutschein mit Wunschbetrag 50–2.000 €. Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029. Aktion bis 24.12.2026, 16 Uhr. Mehrkauf erlaubt (Domenic 27.11.2026): Kunden dürfen mehrere Aktions-Gutscheine kaufen, darum nennen Texte, Bilder und Video keine Höchstmenge für einen Käufer mehr. Vor dem Hochladen prüfen, dass der Shop das auch zulässt (Stand 24.11. setzte gutschein-shop.mjs Z. 49 aktionJeKaeufer: 1 durch, Z. 214–215 lehnte eine zweite Kasse je E-Mail ab). Google 4,8 Sterne aus 167 Bewertungen (geprüft 24.11.2026, Bildschirmfoto im Shop-Ordner belege/).

**Was live geht (Korrektur-Runde 2):** ${LIVE_TEXTE} Unten ist jeder Text entsprechend markiert.

**Wichtig beim Schalten:** Knappheit kommt nur aus der echten Frist 24.12.2026, 16 Uhr. Die Kampagne endet genau dann (Plan \`plans/tfla-gutschein-shop-2026-11-24.json\`, end 2026-12-24T16:00:00+01:00). Danach zeigt die Seite ihren Zustand „danach“ (wie gebaut). Der Wertgutschein ist im Shop ganzjährig kaufbar, darum steht bei 05 keine Frist. „solange verfügbar“ steht nur noch klein in der Fußnote der Bilder 01–04 (Feed, Story und Reels; stand dort schon vorher, Reels-Bild = bisheriges Story-Bild) und klein in der Fußnote der Endkarte des Videos (stand vorher auf derselben Endkarte in der goldenen Frist-Zeile; Korrektur-Runde 1: in die Fußnote unter die Bedingung verschoben, gleiches Wort, damit es keine große Aussage neben der Frist ist; die Frist-Zeile heißt nur noch „Nur bis 24.12., 16 Uhr“). In Anzeigentexten steht keine Mengen-Andeutung.

**Online und im Studio (Domenic 24.11.2026):** Die Gutscheine gibt es online und direkt im Studio. Jeder Primärtext und jede Beschreibung sagt das (Prüfung in \`_bau/creatives.mjs\`), auf den Bildern 01–05 steht es unter dem Knopf bzw. in der Unterzeile, im Video in Szene E. Nirgends steht „nur online“ oder „nur im Studio“. Online ist der schnellste Weg (sofort als PDF per E-Mail).

**Ziel-Seite und Anzeige:** Jede Anzeige verlinkt mit ihrem Angebot (\`?g=\`): 02 und Video \`nr5\` (200 → 300), 03 \`nr4\` (375 → 500), 04 \`nr1\` (1.500 → 2.000), 05 \`frei\` (Seite oben Gutschein ab 50 €, „Eigener Betrag“ vorgewählt), 01 ohne Zusatz (Seite zeigt ihr Standard-Angebot Nr. 4, 375 → 500; darum steigen Überschrift 1 und alle Primärtexte von 01 mit Nr. 4 ein). Die Seite zeigt den Gutschein des Links oben und wählt ihn im Kauf-Fenster vor. Hart geprüft in \`_bau/creatives.mjs\`: Jede Anzeige steigt mit dem Angebot ein, das die Seite zu ihrem Link oben zeigt.

**Platzierung der Bilder (01–05, Korrektur-Runde 2):** \`feed.jpg\` im Feed. \`story.jpg\` **nur in Stories**: alle Schrift samt Knopf und Kleingedrucktem in x 72–1008, y 270–1530 (darunter die Story-Leiste), Karte und Angebot dadurch deutlich größer. \`reels.jpg\` **nur in Reels**: alle Schrift in x 72–1008, y 270–1240; unter y 1240, wo in Reels Metas Leiste liegt, nur Hintergrund (Tannenzweige). Bei 04 liegen die Varianten ohne Foto in \`_varianten/04-nr1/\` (feed-, story- und reels-ohne-foto.jpg). Die Bedingung steht in Stories und Reels direkt unter dem Angebot, über dem Knopf. Hart geprüft beim Rendern (\`_bau/bilder.mjs\`, Zonen-Bilder \`_bau/pruef/*-story-zonen.jpg\` und \`*-reels-zonen.jpg\`). So verteilt ads-build-pro.mjs die Bilder nur mit der files.reels-Stelle (Z. 351–364): **Diese Stelle ist am 24.11. nur lokal geändert und muss mit dem Plan auf main** (Plan, Ablauf Schritt 3). Ohne sie liefe story.jpg auch in Reels und das Kleingedruckte und der Knopf lägen dort unter Metas Leiste. Das Video 06 läuft in Reels, Stories und im Feed (4:5-Ausschnitt geprüft, oben ca. 50 px Rand).

**Gutschein-Karte auf Bildern und im Video:** sieht aus wie das echte PDF und die Karte oben auf der Seite (schwarz-gold, Goldrahmen, rotes Band mit Schleife, „Weihnachts-Gutschein“ ohne Aktions-Nummer, Logo LANDSHUT, Code-Kasten mit QR). Der Code auf der Karte ist nur angedeutet (GS-••••-••••).

**Botschaft „kaufen, bekommen“ (Domenic 24.11.2026):** Erst der bezahlte Betrag, dann der Wert, betont (gold, größer): „Für 200 € kaufen, 300 € bekommen*“ mit „Tattoo-Gutschein“ darüber. Siegel „+100 € geschenkt*“ (Wert minus Preis) statt „Du zahlst 200 €“. Das Sternchen am Siegel und an der Pille bindet die Geschenk-Aussage an die Bedingung (Prüfrunde 2, Werberecht: „geschenkt“ ist eine Gratis-Aussage, die nur bis 31.03.2027 gilt; ohne Sternchen läse man ein dauerhaftes Geschenk). „Du bekommst mehr, als du zahlst.“ statt „Du zahlst weniger, als draufsteht“. Liste mit Spalten „Du zahlst → Du bekommst*“. Nie „<Betrag> € Tattoo“. Meta-Überschrift 1 je Stufe „Gutschein für 200 € kaufen, 300 € bekommen“; jeder Primärtext der Stufen-Motive bringt „Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.“ (je Stufe) in den ersten 125 Zeichen. Bedingung überall „Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“ Alles hart geprüft in \`_bau/creatives.mjs\`. **Hinweis Überschriften-Länge:** Die Formel-Überschrift hat 42 Zeichen (Nr. 5 und Nr. 4) und 46 (Nr. 1). Meta kürzt Überschriften je nach Platzierung schon ab ca. 40 Zeichen; dann fehlt am Ende ein Teil von „bekommen“. Wortlaut ist Domenics Vorgabe, darum so gelassen.
`;
for (const m of MOTIVE) {
  md += `\n---\n\n## ${m.ordner} · ${m.angle}\n\nDateien: ${Object.values(m.files).filter((v, i, a) => a.indexOf(v) === i).map((f) => `\`${m.ordner}/${f}\``).join(", ")}\n\n**Primärtexte**\n\n`;
  m.primaryTexts.forEach((t, i) => { md += `${i + 1}. ${i ? "(Reserve, geht so nicht live)" : "**(geht live)**"}\n${zeilen(t)}\n\n`; });
  md += `**Überschriften** (max. 40 Zeichen; die Formel-Überschrift „Gutschein für … kaufen, … bekommen“ bis 50)\n${m.headlines.map((h, i) => `${i + 1}. ${h} (${[...h].length})${i ? " – Reserve, geht so nicht live" : " – **geht live**"}`).join("\n")}\n\n**Beschreibung (geht live):** ${m.descriptions[0]}\n\n**Hinweis:** ${m.hinweis}\n`;
  if (m.platzierung) md += `\n**Platzierung:** ${m.platzierung}\n`;
  if (m.ton) md += `\n**Ton:** ohne Stimme, nur Musik ${m.ton.musik} (${m.ton.quelle}) in normaler Lautstärke (ca. −14 LUFS, Spitze ca. −3 dBTP), keine Effektgeräusche. Tonspur bitgleich mit der vorigen Fassung ohne Stimme (nur das Bild ist neu). Fassungen mit Stimme (Pixie) entfallen (Domenic 24.11.).\n`;
  if (m.bau) md += `\n**So wird die Fassung ohne Stimme gebaut:** ${m.bau}\n`;
  if (m.fassungen) md += `\n**Fassungen:**\n${Object.entries(m.fassungen).map(([d, t]) => `- \`${m.ordner}/${d}\`: ${t}`).join("\n")}\n`;
}
{ const mgd = MENGE_DATEI.exec(md); if (mgd) throw new Error(`texte.md: Mengenaussage „${mgd[0]}“ bei „${md.slice(Math.max(0, mgd.index - 60), mgd.index + 30)}“`); }
if (/weihnachtsgutschein/i.test(md)) throw new Error(`texte.md: Schreibweise „Weihnachtsgutschein“`);
{ const pp = PRO_PERSON.exec(md); if (pp) throw new Error(`texte.md: Grenze je Person „${pp[0]}“ bei „${md.slice(Math.max(0, pp.index - 60), pp.index + 30)}“`); }
fs.writeFileSync(path.join(ZIEL, "texte.md"), md);
console.log("ok: texte.md +", MOTIVE.length, "creative.json");

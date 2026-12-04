// Schreibt texte.md und je Motiv creative.json aus EINER Quelle (damit Texte und Dateien nie auseinanderlaufen).
// Aufruf (Repo-Hauptordner): node content/tf-landshut/creatives/2026-11-24-gutschein-shop/_bau/creatives.mjs
import fs from "fs";
import path from "path";
import { HIER, STUDIO } from "./bauteile.mjs";

const ZIEL = path.resolve(HIER, "..");
const DATUM = "2026-11-24";
const LINK = `${STUDIO.link}?utm_source=meta&utm_campaign=gutschein-2026&utm_content={{ad.name}}`;
const BED = "Voller Wert bis 31.03.2027, danach gilt der bezahlte Betrag bis 31.12.2029.";
const LISTE = "2.000 € für 1.500 € · 1.500 € für 1.250 € · 1.000 € für 750 € · 500 € für 375 € · 300 € für 200 €";
const FOTOS = { datei: "brands/tf-landshut/photos/ (Instagram des Studios)", was: "Echte Arbeiten aus Tattoo Fashion Landshut, auf das Tattoo zugeschnitten, keine Personen/Gesichter erkennbar, Studio-Wasserzeichen weggeschnitten" };
const LOGO = { datei: "brands/tattoofashion-munich/logo.png (Zeile MUNICH weggeschnitten)", was: "Original-Logo Tattoo Fashion, Schriftzug LANDSHUT in Oswald darunter (wie auf den Instagram-Bildern des Studios)" };

const MOTIVE = [
  {
    ordner: "01-uebersicht", key: "gs-shop-uebersicht", angle: "Übersicht: alle fünf Aktions-Gutscheine als Preisliste (Wert / du zahlst / Stückzahl), als Geschenk verpackt (Band quer, Schleife), Lichterkette, Frist oben rechts",
    files: { feed: "feed.jpg", story: "story.jpg" }, quellen: [LOGO],
    primaryTexts: [
      `Tattoo-Gutscheine unter Wert, nur bis 24.12., 16 Uhr.\nBei Tattoo Fashion Landshut zahlst du weniger, als auf dem Gutschein steht:\n${LISTE}\nInsgesamt nur 21 Stück. Online kaufen, sofort als PDF per E-Mail.\n${BED} 1 Aktions-Gutschein pro Person.`,
      `Geschenk für einen Tattoo-Fan? Schenk mehr Tattoo, als du bezahlst.\nTattoo Fashion Landshut hat Weihnachtsgutscheine unter Wert, von 300 € für 200 € bis 2.000 € für 1.500 €.\nDas Motiv sucht sich der Beschenkte selbst aus. Gilt für alle Leistungen, auch Piercing, und lässt sich in Teilen einlösen.\nOnline kaufen mit Karte, Apple Pay oder Google Pay. Der Gutschein kommt sofort als PDF per E-Mail.\nNur bis 24.12., 16 Uhr, solange verfügbar. ${BED}`,
      `Weihnachtsaktion bei Tattoo Fashion Landshut: Gutscheine unter Wert.\nNur 21 Stück, 1 pro Person. Online kaufen, sofort als PDF.\nBis 24.12., 16 Uhr. ${BED}`,
    ],
    headlines: ["Tattoo-Gutscheine unter Wert", "Nur 21 Stück · bis 24.12., 16 Uhr", "Online kaufen, sofort als PDF"],
    descriptions: ["Weihnachtsaktion · Tattoo Fashion Landshut"],
    hinweis: "Bild und Primärtext 1 zeigen alle fünf Stufen, Primärtext 2 nennt Nr. 5 und Nr. 1: pausieren, sobald irgendeine Stufe ausverkauft ist. Danach nur mit neu gebautem Bild ohne die ausverkaufte Stufe weiter (node _bau/bilder.mjs 01) und ohne die Liste in Primärtext 1.",
  },
  {
    ordner: "02-nr5", key: "gs-shop-nr5", angle: "Nr. 5: 300 € Tattoo für 200 €, nur 10 Stück (Einstiegsangebot, größte Stückzahl) – „Nur 10 Stück“ groß als goldene Pille unter dem Preis, Karte mit Schleife auf Tannenzweigen, Preis-Siegel „Du zahlst 200 €“",
    files: { feed: "feed.jpg", story: "story.jpg" }, quellen: [LOGO],
    primaryTexts: [
      `300 € Tattoo für 200 €.\nDer Weihnachtsgutschein von Tattoo Fashion Landshut: Du zahlst 200 € und verschenkst 300 € Tattoo.\nNur 10 Stück. Online kaufen, sofort als PDF per E-Mail. Bis 24.12., 16 Uhr.\n${BED} 1 Aktions-Gutschein pro Person.`,
      `Du suchst ein Geschenk für jemanden, der schon lange ein neues Tattoo will?\n300 € Tattoo-Gutschein für 200 €, von Tattoo Fashion Landshut. Motiv und Termin macht der Beschenkte selbst mit dem Studio aus, auch Piercing geht.\nNur 10 Stück, nur bis 24.12., 16 Uhr. Online kaufen, sofort als PDF per E-Mail.\n${BED}`,
      `200 € zahlen, 300 € Tattoo verschenken.\nWeihnachtsaktion bei Tattoo Fashion Landshut, nur 10 Stück.\nOnline kaufen, sofort als PDF. Bis 24.12., 16 Uhr. ${BED}`,
    ],
    headlines: ["300 € Tattoo für 200 €", "Nur 10 Stück · bis 24.12., 16 Uhr", "200 € zahlen, 300 € verschenken"],
    descriptions: ["Tattoo Fashion Landshut · Weihnachtsaktion"],
    hinweis: "Pausieren, sobald Nr. 5 im Shop ausverkauft ist.",
  },
  {
    ordner: "03-nr4", key: "gs-shop-nr4", angle: "Nr. 4 mit Einwand-Haken „Keine Ahnung, welches Tattoo?“ – 500 € für 375 €, Motiv sucht der Beschenkte aus, nur 6 Stück; reine Typografie (500 € im Tannenkranz), bewusst ohne Karte und Siegel, damit es ein anderes Motiv ist als 02/04",
    files: { feed: "feed.jpg", story: "story.jpg" }, quellen: [LOGO],
    primaryTexts: [
      `Keine Ahnung, welches Tattoo es werden soll? Musst du auch nicht wissen.\nMit dem Gutschein von Tattoo Fashion Landshut sucht sich der Beschenkte das Motiv selbst aus.\n500 € Tattoo für 375 €, nur 6 Stück. Online kaufen, sofort als PDF per E-Mail. Bis 24.12., 16 Uhr.\n${BED} 1 Aktions-Gutschein pro Person.`,
      `Welches Motiv es wird, entscheidet der Beschenkte selbst. Du schenkst nur den Wert: 500 € Tattoo für 375 €, bei Tattoo Fashion Landshut.\nMotiv und Termin macht der Beschenkte mit dem Studio aus, auch in Teilen einlösbar.\nNur 6 Stück, nur bis 24.12., 16 Uhr. Online kaufen, sofort als PDF.\n${BED}`,
      `500 € Tattoo, du zahlst 375 €. Das Motiv sucht sich der Beschenkte aus.\nTattoo Fashion Landshut, nur 6 Stück. Online kaufen, sofort als PDF. Bis 24.12., 16 Uhr.\n${BED}`,
    ],
    headlines: ["500 € Tattoo für 375 €", "Das Motiv sucht der Beschenkte aus", "Nur 6 Stück · sofort als PDF"],
    descriptions: ["Weihnachtsgutschein · Tattoo Fashion Landshut"],
    hinweis: "Pausieren, sobald Nr. 4 im Shop ausverkauft ist.",
  },
  {
    ordner: "04-nr1", key: "gs-shop-nr1", angle: "Nr. 1: 2.000 € für 1.500 €, nur 1 Stück, für ein großes Motiv oder mehrere Sitzungen – „Nur 1 Stück“ groß als goldene Pille unter dem Preis, Siegel „Du zahlst 1.500 €“, mit echter Arbeit aus dem Studio (Stier, Oberarm, ohne Farbfilter); Fassung ohne Foto liegt daneben",
    files: { feed: "feed.jpg", story: "story.jpg", feedOhneFoto: "feed-ohne-foto.jpg", storyOhneFoto: "story-ohne-foto.jpg" }, quellen: [LOGO, { datei: "brands/tf-landshut/photos/ig-18124643785604065-1.jpg", was: "Echte Arbeit aus Tattoo Fashion Landshut (Stier, Oberarm), auf das Tattoo zugeschnitten, keine Person/kein Gesicht erkennbar; im Bild beschriftet „Aus unserem Studio“" }],
    primaryTexts: [
      `Nur ein einziger Gutschein: 2.000 € Tattoo für 1.500 €.\nFür ein großes Motiv oder mehrere Termine. Bei Tattoo Fashion Landshut gibt es diesen Gutschein genau einmal.\nOnline kaufen, sofort als PDF per E-Mail. Nur bis 24.12., 16 Uhr, solange er da ist.\n${BED} In Teilen einlösbar.`,
      `Für den Tattoo-Fan, der schon lange ein großes Motiv plant: 2.000 € Tattoo, du zahlst 1.500 €.\nTattoo Fashion Landshut, nur 1 Stück. Einlösbar in Teilen, für alle Leistungen, auch Piercing.\nOnline kaufen, sofort als PDF. Bis 24.12., 16 Uhr.\n${BED}`,
      `2.000 € Tattoo für 1.500 €. Nur 1 Stück.\nWeihnachtsaktion bei Tattoo Fashion Landshut, online kaufen, sofort als PDF.\nBis 24.12., 16 Uhr. ${BED}`,
    ],
    headlines: ["2.000 € Tattoo für 1.500 €", "Nur 1 Stück · für ein großes Motiv", "Ein einziges Mal: 2.000 € für 1.500 €"],
    descriptions: ["Tattoo Fashion Landshut · nur 1 Stück"],
    hinweis: "Sofort pausieren, wenn Nr. 1 verkauft ist (nur 1 Stück). Domenic bei der Freigabe das Foto (Stier) ausdrücklich zeigen; gefällt es nicht, die Fassung ohne Foto nehmen (feed-ohne-foto.jpg, story-ohne-foto.jpg).",
  },
  {
    ordner: "05-letzte-chance", key: "gs-shop-letzte-chance", angle: "Letzte Chance / Geschenk vergessen: Wertgutschein mit Wunschbetrag ab 50 €, sofort als PDF per E-Mail, auch noch an Heiligabend – Bild ohne Aktions-Gutschein, ohne Nummer und ohne Frist (Kalenderblatt 24, neutrale Karte „Weihnachten 2026 · Gutschein“)",
    files: { feed: "feed.jpg", story: "story.jpg" }, quellen: [LOGO],
    primaryTexts: [
      `Noch kein Geschenk? Der Tattoo-Gutschein kommt sofort per E-Mail.\nOnline kaufen bei Tattoo Fashion Landshut und als PDF ausdrucken oder weiterschicken. Geht auch noch an Heiligabend.\nWertgutschein mit Wunschbetrag ab 50 €. Bis 24.12., 16 Uhr gibt es dazu Aktions-Gutscheine unter Wert, solange verfügbar.\nAktions-Gutscheine: ${BED} 1 pro Person.`,
      `Geschenk vergessen? Kauf den Gutschein jetzt online, er ist sofort in deinem Postfach.\nTattoo-Gutschein von Tattoo Fashion Landshut, bezahlen mit Karte, Apple Pay oder Google Pay, dann als PDF ausdrucken oder weiterschicken.\nBetrag frei wählbar ab 50 €. Geht auch noch an Heiligabend.`,
      `Noch kein Geschenk für einen Tattoo-Fan?\nTattoo Fashion Landshut: Gutschein online kaufen, sofort als PDF. Wunschbetrag ab 50 €.`,
    ],
    headlines: ["Noch kein Geschenk? Gutschein ab 50 €", "Sofort als PDF · auch an Heiligabend", "Für alle Leistungen, auch Piercing"],
    descriptions: ["Tattoo-Gutschein online · Tattoo Fashion Landshut"],
    hinweis: "Fassung Wunschbetrag: Das Bild zeigt keinen Aktions-Gutschein, keine Nummer, keinen festen Betrag und keine Frist (der Wertgutschein ist im Shop ganzjährig kaufbar) – es bleibt wahr, egal wie viel verkauft ist. Stärkste Phase ab ca. 18.12. Nach Ausverkauf nur die Fassung Wunschbetrag schalten. Primärtext 1 nennt die Aktions-Gutscheine: ab Ausverkauf oder ab 24.12., 16 Uhr nur noch Primärtext 2 und 3.",
  },
  {
    ordner: "06-video", key: "gs-shop-video", angle: "Motion-Spot 33,3 s mit Sprecherin Pixie: ab 0,0 s fliegt die 300-€-Karte mit Siegel „Du zahlst 200 € · Nur 10 Stück“ herein, Schleife springt auf, dazu Wort für Wort „Noch kein Geschenk für Tattoo-Fans?“ → ab 2,7 s „300 € Tattoo* für 200 €“, dann „Nur 10 Stück“ → alle fünf Gutscheine (Wert und Preis lesbar) → „Und den großen gibt es nur ein einziges Mal“: 2.000 für 1.500 → Motiv frei (Arbeiten aus dem Studio im 3D-Karussell) → online, sofort als PDF → bis 24.12., 16 Uhr → Logo + Knopf. Ohne Untertitel-Leiste: die große Schrift zeigt den Sprechertext.",
    files: { reel: "reel.mp4", cover: "cover.jpg" }, quellen: [LOGO, FOTOS, { datei: "music/hiphop-tunnel-vision-audioway.mp3", was: "Musik „Tunnel Vision – Hip-Hop/Rap Beat Loop“, AudioWay, CC0 1.0, https://freesound.org/s/546149/ (für den Spot verdichtet; die kurzen Takt-Stopps werden mit demselben Beat auf dem Raster gefüllt, damit es in Sprechpausen und am Ende keine Tonlöcher gibt)" }],
    primaryTexts: [
      `Noch kein Geschenk für einen Tattoo-Fan?\nBei Tattoo Fashion Landshut zahlst du weniger, als auf dem Gutschein steht, zum Beispiel 300 € Tattoo für 200 €.\nNur 21 Stück. Online kaufen, sofort als PDF per E-Mail. Bis 24.12., 16 Uhr.\n${BED} 1 Aktions-Gutschein pro Person.`,
      `Mehr Tattoo verschenken, als du bezahlst.\nZum Beispiel 300 € Tattoo für 200 €. Das Motiv sucht sich der Beschenkte selbst aus.\nOnline kaufen bei Tattoo Fashion Landshut, sofort als PDF.\nNur bis 24.12., 16 Uhr, solange verfügbar. ${BED}`,
      `Weihnachtsaktion bei Tattoo Fashion Landshut: Tattoo-Gutscheine unter Wert, nur 21 Stück.\nOnline kaufen, sofort als PDF. Bis 24.12., 16 Uhr.\n${BED}`,
    ],
    headlines: ["300 € Tattoo für 200 €", "Mehr Tattoo verschenken, als du zahlst", "Nur 21 Stück · bis 24.12., 16 Uhr"],
    descriptions: ["Weihnachtsaktion · Tattoo Fashion Landshut"],
    ton: { stimme: "Pixie", stimme_id: "0178ef57-ada4-43d9-992b-8d9221045bb4", modell: "elevenlabs_v4 (Higgsfield, dialogue preset, sonst Standard)", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop (AudioWay, CC0)", quelle: "https://freesound.org/s/546149/", geraeusche: "keine" },
    platzierung: "Nur Reels und Stories (9:16). Nicht im Feed schalten: Meta schneidet 9:16 im Feed auf 4:5 zu (oben und unten je 285 px weg). Im Feed die feed.jpg-Motive 01–05 nehmen.",
    hinweis: "Bild und Ton nennen Nr. 5 (300 für 200, „nur 10 Stück“) und Nr. 1 (2.000 für 1.500, „nur ein einziges Mal“): Video pausieren, sobald Nr. 1 oder Nr. 5 verkauft ist. Die Szene mit allen fünf Gutscheinen zeigt auch Nr. 2–4: ist eine davon ausverkauft, Video ebenfalls pausieren. Primärtext 2 nennt nur noch 300 für 200 (keine Liste).",
  },
];

// Prüfungen: Überschriften max. 40 Zeichen, keine verbotenen Wörter
const VERBOTEN = /(nur im studio|streichpreis|statt\s+\d|gratis|kostenlos|last minute|sale|deal|rabatt)/i;
for (const m of MOTIVE) {
  for (const h of m.headlines) if ([...h].length > 40) throw new Error(`Überschrift zu lang (${[...h].length}): ${h}`);
  for (const t of [...m.primaryTexts, ...m.headlines, ...m.descriptions]) if (VERBOTEN.test(t)) throw new Error(`Verbotenes Wort in ${m.ordner}: ${t.match(VERBOTEN)[0]}`);
}

// creative.json je Motiv
for (const m of MOTIVE) {
  const obj = {
    id: `${DATUM}-gutschein-shop/${m.ordner.slice(0, 2)}`, date: DATUM, brand: "tf-landshut", studio: "Tattoo Fashion Landshut (Tattoofin st_ybbij1eOoS9l)",
    key: m.key, angle: m.angle, ctaType: "SHOP_NOW",
    primaryTexts: m.primaryTexts, headlines: m.headlines, descriptions: m.descriptions,
    files: m.files, link: LINK, pixel: "1324284036136356",
    quellen: m.quellen,
    ...(m.ton ? { ton: m.ton } : {}),
    ...(m.platzierung ? { platzierung: m.platzierung } : {}),
    hinweis: m.hinweis,
    freigabe: "OFFEN – nur mit Domenics Creative-OK hochladen/einschalten; Ziel-Link erst nach Live-Gang des Shops",
  };
  fs.mkdirSync(path.join(ZIEL, m.ordner), { recursive: true });
  fs.writeFileSync(path.join(ZIEL, m.ordner, "creative.json"), JSON.stringify(obj, null, 2) + "\n");
}

// texte.md
const zeilen = (t) => t.split("\n").map((z) => `> ${z}`).join("\n");
let md = `# Meta-Texte · Weihnachts-Gutscheine online · Tattoo Fashion Landshut

Stand 24.11.2026 (Korrektur Runde 2) · Entwurf, nichts hochgeladen, nichts live. Freigabe offen (Domenic). Erzeugt aus \`_bau/creatives.mjs\` (dieselbe Quelle wie die creative.json-Dateien).

**Ziel-Link (alle Anzeigen):**
\`${LINK}\`

**CTA-Typ (alle):** \`SHOP_NOW\` („Jetzt kaufen“) · **Pixel:** 1324284036136356

**Angebot (geprüft gegen die Shop-Vorgabe):** Nr. 1 2.000 € für 1.500 € (1 Stück) · Nr. 2 1.500 € für 1.250 € (2) · Nr. 3 1.000 € für 750 € (2) · Nr. 4 500 € für 375 € (6) · Nr. 5 300 € für 200 € (10) = 21 Stück. Wertgutschein mit Wunschbetrag 50–2.000 €. Voller Wert bis 31.03.2027, danach zählt der bezahlte Betrag bis 31.12.2029. Aktion bis 24.12.2026, 16 Uhr. 1 Aktions-Gutschein pro Person. Google 4,8 Sterne aus 167 Bewertungen (Stand 22.11.2026).

**Wichtig beim Schalten:** Die Stückzahl setzt der Shop durch. Ist eine Stufe ausverkauft, die Anzeige dazu pausieren (Hinweis je Motiv). Nach Ausverkauf nur noch Motiv 05 (Fassung Wunschbetrag, ohne Aktions-Bezug). Der Wertgutschein ist im Shop ganzjährig kaufbar, darum steht bei 05 keine Frist.
`;
for (const m of MOTIVE) {
  md += `\n---\n\n## ${m.ordner} · ${m.angle}\n\nDateien: ${Object.values(m.files).filter((v, i, a) => a.indexOf(v) === i).map((f) => `\`${m.ordner}/${f}\``).join(", ")}\n\n**Primärtexte**\n\n`;
  m.primaryTexts.forEach((t, i) => { md += `${i + 1}.\n${zeilen(t)}\n\n`; });
  md += `**Überschriften** (max. 40 Zeichen)\n${m.headlines.map((h, i) => `${i + 1}. ${h} (${[...h].length})`).join("\n")}\n\n**Beschreibung:** ${m.descriptions[0]}\n\n**Hinweis:** ${m.hinweis}\n`;
  if (m.platzierung) md += `\n**Platzierung:** ${m.platzierung}\n`;
  if (m.ton) md += `\n**Ton:** Stimme ${m.ton.stimme} (${m.ton.modell}), Musik ${m.ton.musik}, keine Effektgeräusche. Sprechertext: \`06-video/sprechertext.txt\`.\n`;
}
fs.writeFileSync(path.join(ZIEL, "texte.md"), md);
console.log("ok: texte.md +", MOTIVE.length, "creative.json");

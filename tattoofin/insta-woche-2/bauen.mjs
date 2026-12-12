// Tattoofin Instagram „Raten“ – 14 Tage, täglich 1 Beitrag, Bild und Video im Wechsel (Auftrag Domenic 08.12.2026:
// „tattoofin muss wieder täglich bilder oder videos posten!“, Popup: Videos mit Stimme, Freigabe „Sofort automatisch“).
// Legt je Tag content/tattoofin/insta-woche-2/tagN-…/ an (post.json + Medien). Einreihen danach mit
//   node scripts/tattoofin-woche-einreihen.mjs --woche insta-woche-2 --start 2026-12-08 --freigabe 2026-12-08 --uhr 11:00
// Gepostet wird vom Workflow „Tattoofin-Warteschlange“ (1 Feed-Beitrag + Story pro Tag, Qualitäts-Tor + Preis-Scanner).
//   node content/tattoofin/insta-woche-2/bauen.mjs [--nur tag3]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const TF = path.resolve(HIER, "..");
const nur = process.argv.includes("--nur") ? process.argv[process.argv.indexOf("--nur") + 1] : null;

// Pflichtzeilen bei jeder Raten-Aussage (brands/tattoofin/preise.json → pflichtsaetze)
const FUSS = "*Raten über Klarna, nach deren Bonitätsprüfung. Vertragspartner der Raten ist Klarna, nicht Tattoofin. Achtung! Kreditaufnahme kostet Geld.";
const ANGEBOT = "Tattoofin ist die Zahlungs-App für Tattoo-Studios. Eine Woche testen, danach 49,90 € im Monat, monatlich kündbar. Link im Profil 👉 tattoofin.de/studios-raten";
const TAGS = ["#tattoostudio", "#tattoobusiness", "#studioinhaber", "#tätowierer", "#tattoofin"];
const JULIAN = "Julian (Higgsfield elevenlabs_v4, Preset 95429266-c0ac-4137-a209-63b8812b0f23, jede Zeile einzeln)";
const GTA = "gta-kampagne-2026-11-24";

const alt = (t) => `${t} Fußnote: ${FUSS}`;
const text = (...absaetze) => [...absaetze, ANGEBOT, FUSS].join("\n\n");

// Quelle: [Datei relativ zu content/tattoofin, Zielname]; jpg: PNG wird für Instagram nach JPEG gewandelt
export const TAGE = [
  {
    ordner: "tag1-video-gta-mission", format: "reel",
    topic: "Spielszene „Neuer Auftrag: Rücken-Projekt“ – Kunde fragt nach Klarna-Zahlung, mit Tattoofin klappt es",
    feed: [`${GTA}/video/gta-mission-v2.mp4`, "reel.mp4"], cover: [`${GTA}/video/cover.jpg`, "cover.jpg"], story: "reel.mp4",
    ton: { stimme: "Julian", stimmen: "Julian (Marco, Schlusszeile), Harrison (Kunde), elevenlabs_v4 Preset", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop von AudioWay, CC0", quelle: "https://freesound.org/s/546149/" },
    skript: `${GTA}/video/skript.txt`,
    caption: text(
      "„Kann man auch in Raten zahlen?“ 🎮\n\nWenn du darauf Nein sagst, ist der Kunde mit dem großen Projekt oft weg.",
      "Mit Tattoofin sagst du Ja: Betrag eintippen, Link per WhatsApp schicken, dein Kunde zahlt in Raten* über Klarna. Du bekommst den Betrag in einer Summe.",
    ),
    alt_text: "Animiertes Video im Spiel-Look: Ein Kunde fragt im Tattoo-Studio „Kann man auch in Raten zahlen?“. Ohne Raten geht er, „Auftrag fehlgeschlagen“. Zweiter Versuch: Der Tätowierer schickt einen Tattoofin-Zahlungslink, der Kunde zahlt in Raten, das Rücken-Projekt wird gestochen. Schluss: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag2-bild-auftrag-fehlgeschlagen", format: "image",
    topic: "Bild „Auftrag fehlgeschlagen“ – Kunde wollte mit Klarna zahlen",
    feed: [`${GTA}/bilder/1-auftrag-fehlgeschlagen-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/1-auftrag-fehlgeschlagen-9x16.png`, "story.jpg"],
    caption: text(
      "„Ich meld mich, wenn ich’s zusammen hab.“\n\nDen Satz kennst du. Und du weißt, wie oft er sich danach wirklich meldet. 🚪",
      "Beim nächsten Mal sagst du Ja: Mit Tattoofin schickst du einen Link per WhatsApp, dein Kunde zahlt in Raten* über Klarna. Du bekommst den Betrag in einer Summe.",
    ),
    alt_text: "Anzeige im Spiel-Look: Ein Kunde verlässt das Tattoo-Studio, groß in Rot „Auftrag fehlgeschlagen. Er wollte in Raten zahlen.“ Unten: Tattoofin, die Zahlungs-App für Tattoo-Studios, „Nächstes Mal zahlt er in Raten. Du schickst nur einen Link.“",
  },
  {
    ordner: "tag3-video-ruecken", format: "reel",
    topic: "TV-Spot „Rücken-Projekt“ – Kunde will nicht alles auf einmal zahlen",
    feed: ["tv-spots-2026-11/b-ruecken/reel-9x16.mp4", "reel.mp4"], cover: ["tv-spots-2026-11/b-ruecken/reel-9x16.cover.jpg", "cover.jpg"], story: "reel.mp4",
    tonAus: "tv-spots-2026-11/b-ruecken/creative.json",
    skript: "tv-spots-2026-11/b-ruecken/creative.json#text",
    caption: text(
      "Dein Kunde will den ganzen Rücken. Aber nicht alles auf einmal zahlen? 🤔",
      "Schick ihm einen Link per WhatsApp. Er zahlt mit Karte, Apple Pay oder in Raten* über Klarna. Du bekommst den Betrag in einer Summe, ohne Provision.",
    ),
    alt_text: "Video-Spot mit Sprecher: „Tattoostudio-Besitzer! Aufgepasst!“ Ein Kunde will ein Rücken-Tattoo, aber nicht alles auf einmal zahlen. Der Tätowierer schickt einen Zahlungslink, der Kunde zahlt mit Karte, Apple Pay oder Klarna. Schluss: Tattoofin, keine Provision.",
  },
  {
    ordner: "tag4-bild-a-oder-b", format: "image",
    topic: "Bild „A oder B?“ – Was antwortest du dem Kunden?",
    feed: [`${GTA}/bilder/2-deine-antwort-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/2-deine-antwort-9x16.png`, "story.jpg"],
    caption: text(
      "Dein Kunde fragt: „Kann man auch in Raten zahlen?“\n\nA: „Nee. Nur bar oder Überweisung.“\nB: „Klar. Ich schick dir einen Link.“\n\nWas sagst du? Schreib A oder B in die Kommentare 👇",
      "Antwort B geht mit Tattoofin: Betrag eintippen, Link per WhatsApp schicken, dein Kunde zahlt in Raten* über Klarna oder mit Karte, Apple Pay, Google Pay.",
    ),
    alt_text: "Anzeige im Spiel-Look: Ein Kunde zeigt am Tresen eine Drachen-Skizze und fragt „Kann man auch in Raten zahlen?“. Zwei Antworten zur Wahl: A „Nee. Nur bar oder Überweisung.“ (Kunde weg) und B „Klar. Ich schick dir einen Link.“ (Auftrag). Unten: Antwort B: Raten mit Tattoofin.",
  },
  {
    ordner: "tag5-video-10-sekunden", format: "reel",
    topic: "TV-Spot „10 Sekunden“ – Betrag rein, Link raus, Kunde zahlt",
    feed: ["tv-spots-2026-11/c-10-sekunden/reel-9x16.mp4", "reel.mp4"], cover: ["tv-spots-2026-11/c-10-sekunden/reel-9x16.cover.jpg", "cover.jpg"], story: "reel.mp4",
    tonAus: "tv-spots-2026-11/c-10-sekunden/creative.json",
    skript: "tv-spots-2026-11/c-10-sekunden/creative.json#text",
    caption: text(
      "Stoppuhr läuft ⏱️ Betrag rein. Link raus. Bezahlt.",
      "So schnell geht ein Zahlungslink mit Tattoofin. Dein Kunde zahlt am Handy mit Karte, Apple Pay oder in Raten* über Klarna. Ohne Kartenterminal, ohne Provision.",
    ),
    alt_text: "Video-Spot mit Sprecher und Stoppuhr: Der Tätowierer tippt einen Betrag in die Tattoofin-App, schickt den Link, der Kunde zahlt mit Karte, Apple Pay oder Klarna. „Bezahlt. Ohne Kartenterminal. Ohne Provision.“",
  },
  {
    ordner: "tag6-bild-ohne-mit", format: "image",
    topic: "Bild „Ohne / Mit Tattoofin“ – gleicher Kunde, zwei Enden",
    feed: [`${GTA}/bilder/3-ohne-mit-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/3-ohne-mit-9x16.png`, "story.jpg"],
    caption: text(
      "Gleicher Kunde. Gleiche Frage. Zwei Enden.\n\nOhne Raten: Kunde weg, Stuhl leer.\nMit Tattoofin: Auftrag erledigt.",
      "Dein Kunde zahlt in Raten* über Klarna, du bekommst den Betrag in einer Summe. Den Ratenvertrag schließt er mit Klarna, nicht mit dir.",
    ),
    alt_text: "Anzeige im Spiel-Look, zweigeteilt: oben „Ohne Raten: Kunde weg.“ mit leerer Liege, unten „Mit Tattoofin: Auftrag erledigt.“ mit einem Rücken-Tattoo in Arbeit. Unten: „Gleicher Kunde, gleiche Frage. Mit Raten bleibt er.“",
  },
  {
    ordner: "tag7-video-a-oder-b", format: "reel",
    topic: "Spielszene „A oder B?“ – Kunde fragt nach Klarna-Zahlung, zwei Antworten, zweite Chance",
    feed: ["../_spots/tfin-gta-f2/reel.mp4", "reel.mp4"], cover: ["../_spots/tfin-gta-f2/cover.jpg", "cover.jpg"], story: "reel.mp4",
    ton: { stimme: "Julian", stimmen: "Julian (Marco, Sprecher), Harrison (Kunde), elevenlabs_v4 Preset", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop von AudioWay, CC0", quelle: "https://freesound.org/s/546149/" },
    skript: "../../spots/tfin-gta-f2/skript.txt",
    caption: text(
      "„Kann man auch in Raten zahlen?“ Du hast 3 Sekunden. A oder B? 🎮",
      "Mit Antwort B bleibt der Kunde: Du schickst einen Tattoofin-Link per WhatsApp, er zahlt in Raten* über Klarna. Du bekommst den Betrag in einer Summe.",
    ),
    alt_text: "Animiertes Video im Spiel-Look: Ein Kunde fragt „Kann man auch in Raten zahlen?“. Zwei Antworten zur Wahl. Antwort A „Nur bar oder Überweisung“: Kunde geht, „Auftrag fehlgeschlagen“. Zurückspulen, Antwort B: Der Tätowierer schickt einen Tattoofin-Link, der Kunde zahlt in Raten, „Auftrag erledigt“. Schluss: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag8-bild-auftrag-erledigt", format: "image",
    topic: "Bild „Auftrag erledigt“ – Studio bekommt den Betrag in einer Summe",
    feed: [`${GTA}/bilder/4-auftrag-erledigt-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/4-auftrag-erledigt-9x16.png`, "story.jpg"],
    caption: text(
      "Auftrag erledigt ✅ Rücken-Projekt kassiert.",
      "Dein Kunde zahlt in Raten* über Klarna. Du nicht: Du bekommst den Betrag in einer Summe aufs eigene Konto, wartest auf keine Rate und brauchst kein Kartengerät.",
    ),
    alt_text: "Anzeige im Spiel-Look: Tätowierer und Kunde mit fertigem Drachen-Rücken geben sich die Faust, oben „Rücken-Projekt kassiert“ und groß „Auftrag erledigt“. Unten: „Dein Kunde zahlt in Raten.“",
  },
  {
    ordner: "tag9-video-einwand", format: "reel",
    topic: "Spielszene „Nebenmission: Einwand“ – „Dann wart ich ewig auf mein Geld“",
    feed: ["../_spots/tfin-gta-f3/reel.mp4", "reel.mp4"], cover: ["../_spots/tfin-gta-f3/cover.jpg", "cover.jpg"], story: "reel.mp4",
    ton: { stimme: "Julian", stimmen: "Julian, elevenlabs_v4 Preset", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop von AudioWay, CC0", quelle: "https://freesound.org/s/546149/" },
    skript: "../../spots/tfin-gta-f3/skript.txt",
    caption: text(
      "„Raten? Dann wart ich ja ewig auf mein Geld.“ 🤨\n\nDen Einwand hören wir oft. Er stimmt nicht.",
      "Dein Kunde zahlt in Raten* über Klarna. Du bekommst den Betrag in einer Summe. Den Ratenvertrag schließt er mit Klarna, nicht mit dir.",
    ),
    alt_text: "Animiertes Video im Spiel-Look: Tätowierer Marco zweifelt „Raten? Dann wart ich ja ewig auf mein Geld.“ Ein Kunde zahlt einen Tattoofin-Zahlungslink am Handy, die echte App zeigt „2.400,00 € bezahlt“, Einblendung „Du bekommst den Betrag in einer Summe“. Schluss: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag10-bild-so-gehts", format: "image",
    topic: "Bild „Neuer Auftrag für dein Studio“ – Tattoofin in 3 Schritten",
    feed: [`${GTA}/bilder/5-neuer-auftrag-testwoche-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/5-neuer-auftrag-testwoche-9x16.png`, "story.jpg"],
    caption: text(
      "Noch nie von Tattoofin gehört? Kurz erklärt 👇\n\n1. Betrag eintippen\n2. Link per WhatsApp schicken\n3. Dein Kunde zahlt in Raten* über Klarna\n\nDu bekommst den Betrag in einer Summe. Unser Team richtet alles mit dir ein.",
    ),
    alt_text: "Anzeige im Spiel-Look: Ein Tätowierer zeigt einen Zahlungslink über 2.400 Euro am Handy. Daneben drei Schritte: Betrag eintippen, Link per WhatsApp, Kunde zahlt in Raten. Unten: Tattoofin, die Zahlungs-App für Tattoo-Studios, 49,90 € im Monat.",
  },
  {
    ordner: "tag11-video-speedrun", format: "reel",
    topic: "Spielszene „Speedrun“ – Zahlungslink mit der echten App, Stoppuhr in echter Zeit",
    feed: ["../_spots/tfin-gta-f4/reel.mp4", "reel.mp4"], cover: ["../_spots/tfin-gta-f4/cover.jpg", "cover.jpg"], story: "reel.mp4",
    ton: { stimme: "Julian", stimmen: "Julian, elevenlabs_v4 Preset", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop von AudioWay, CC0", quelle: "https://freesound.org/s/546149/" },
    skript: "../../spots/tfin-gta-f4/skript.txt",
    caption: text(
      "Speedrun: Zahlungslink ⏱️ Betrag eintippen, Link per WhatsApp, bezahlt.\n\nDie Stoppuhr zeigt die echte Zeit aus unserer Aufnahme der App.",
      "Dein Kunde zahlt am Handy mit Karte, Apple Pay oder in Raten* über Klarna. Ohne Kartenterminal.",
    ),
    alt_text: "Animiertes Video im Spiel-Look mit Stoppuhr: Der Tätowierer tippt in der echten Tattoofin-App 300 Euro ein und erstellt einen Zahlungslink, der Kunde zahlt am Handy, auch in Raten möglich. Die App zeigt „300,00 € bezahlt“, Einblendung „Neuer Rekord“. Schluss: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag12-bild-einwand", format: "image",
    topic: "Bild „Nebenmission: Einwand knacken“ – „Dann wart ich ewig auf mein Geld“",
    feed: [`${GTA}/bilder/6-einwand-geknackt-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/6-einwand-geknackt-9x16.png`, "story.jpg"],
    caption: text(
      "„Raten? Dann wart ich ewig auf mein Geld.“\n\nEinwand geknackt ✅",
      "Dein Kunde zahlt in Raten* über Klarna. Du bekommst den Betrag in einer Summe. Den Ratenvertrag schließt er mit Klarna, nicht mit dir.",
    ),
    alt_text: "Anzeige im Spiel-Look: Tätowierer Marco schaut skeptisch, oben „Nebenmission: Einwand knacken“ und sein Satz „Raten? Dann wart ich ewig auf mein Geld.“ Darunter drei Häkchen: Kunde zahlt in Raten über Klarna, du bekommst den Betrag in einer Summe, Ratenvertrag zwischen Kunde und Klarna. Unten: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag13-video-game-over", format: "reel",
    topic: "Spielszene „Game over?“ – Kunde geht, Neustart mit Tattoofin",
    feed: ["../_spots/tfin-gta-f5/reel.mp4", "reel.mp4"], cover: ["../_spots/tfin-gta-f5/cover.jpg", "cover.jpg"], story: "reel.mp4",
    ton: { stimme: "Julian", stimmen: "Julian (Sprecher), Harrison (Kunde), elevenlabs_v4 Preset", musik: "Tunnel Vision – Hip-Hop/Rap Beat Loop von AudioWay, CC0", quelle: "https://freesound.org/s/546149/" },
    skript: "../../spots/tfin-gta-f5/skript.txt",
    caption: text(
      "„Dann meld ich mich, wenn ich’s zusammen hab.“\n\nUnd? Hat er sich gemeldet? 📵",
      "Neustart mit Tattoofin: Du schickst einen Link, dein Kunde zahlt in Raten* über Klarna. Und der Stuhl bleibt nicht leer.",
    ),
    alt_text: "Animiertes Video im Spiel-Look: Ein Kunde geht mit „Dann meld ich mich, wenn ich’s zusammen hab.“, Einblendung „Game over?“ und „Keine neue Nachricht“. Zurückspulen, Neustart mit Tattoofin: Der Kunde bekommt einen Zahlungslink, zahlt mit Klarna in Raten, das Rücken-Tattoo wird gestochen. Schluss: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
  {
    ordner: "tag14-bild-kunde-sieht", format: "image",
    topic: "Bild „Dein Kunde sieht: 2.400 €? Klar.“ – Zahlungslink aus Kundensicht",
    feed: [`${GTA}/bilder/7-kunde-sieht-raten-4x5.png`, "bild.jpg"], story: [`${GTA}/bilder/7-kunde-sieht-raten-9x16.png`, "story.jpg"],
    caption: text(
      "So sieht dein Kunde den Tattoofin-Link 📱\n\n2.400 € fürs Rücken-Projekt? Er tippt auf „In Raten* zahlen“ oder zahlt mit Karte, Apple Pay.",
      "Du schickst nur den Link per WhatsApp. Du bekommst den Betrag in einer Summe.",
    ),
    alt_text: "Anzeige im Spiel-Look: Ein lächelnder Kunde im Tattoo-Studio, daneben die Zahlungsseite „Tattoofin Zahlungslink 2.400 € Rücken-Projekt, Beispiel“ mit dem Knopf „In Raten zahlen“, oder Karte, Apple Pay. Oben: „Dein Kunde sieht: 2.400 €? Klar, in Raten.“ Unten: Tattoofin, die Zahlungs-App für Tattoo-Studios.",
  },
];

const quelle = (rel) => path.join(TF, rel);
function kopiere([von, nach], ziel) {
  const dest = path.join(ziel, nach);
  if (/\.png$/i.test(von) && /\.jpe?g$/i.test(nach)) execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "92", quelle(von), "--out", dest], { stdio: "ignore" });
  else fs.copyFileSync(quelle(von), dest);
  return nach;
}
function skriptText(ref) {
  const [datei, feld] = ref.split("#");
  if (!feld) return fs.readFileSync(quelle(datei), "utf8").trim();
  const j = JSON.parse(fs.readFileSync(quelle(datei), "utf8"));
  const v = [feld, "skript", "script", "text", "sprechtext"].map((k) => j[k]).find(Boolean);
  return (Array.isArray(v) ? v.join("\n") : String(v)).trim();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const t of TAGE) {
    if (t.offen || (nur && !t.ordner.startsWith(nur))) { if (t.offen) console.log(`– ${t.ordner}: noch nicht gebaut`); continue; }
    const ziel = path.join(HIER, t.ordner);
    fs.mkdirSync(ziel, { recursive: true });
    const media = { feed: [kopiere(t.feed, ziel)] };
    if (t.cover) media.cover = kopiere(t.cover, ziel);
    if (t.story) media.story = [Array.isArray(t.story) ? kopiere(t.story, ziel) : t.story];
    const ton = t.ton || (t.tonAus ? JSON.parse(fs.readFileSync(quelle(t.tonAus), "utf8")).ton : undefined);
    if (t.skript) fs.writeFileSync(path.join(ziel, "skript.txt"), skriptText(t.skript) + "\n");
    const post = {
      brand: "tattoofin", source: "insta-woche-2", format: t.format, topic: t.topic,
      caption: t.caption, hashtags: TAGS, alt_text: /Raten/.test(t.alt_text || "") ? alt(t.alt_text) : t.alt_text, media,
      ...(ton ? { ton: { ...ton, ...(ton.stimme ? {} : { stimme: "Julian" }) } } : {}),
      herkunft: { quelle: t.feed[0], auftrag: "Domenic 08.12.2026: täglich Bild oder Video, mit Stimme (Julian), Freigabe „Sofort automatisch“" },
    };
    fs.writeFileSync(path.join(ziel, "post.json"), JSON.stringify(post, null, 2) + "\n");
    console.log(`✓ ${t.ordner}  ${t.format}  ${Object.values(media).flat().join(", ")}`);
  }
}

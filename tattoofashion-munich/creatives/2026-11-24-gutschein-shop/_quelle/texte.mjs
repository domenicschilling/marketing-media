// Eine Quelle für alle Anzeigentexte der Kampagne „Weihnachts-Gutscheine“ Tattoo Fashion München: schreibt texte.md und die
// Textfelder + Regeln in jede creative.json (01–06) und bricht ab, wenn eine harte Prüfung nicht stimmt.
// Stand „Unbegrenzt“ (24.11.2026, Domenic über Ultron, gilt vor allem anderen): Die Aktions-Gutscheine Nr. 1–5 sind ohne Mengengrenze
// kaufbar. Knappheit kommt nur noch aus der echten Frist „Nur bis 24.12., 16 Uhr“. Jede Mengenangabe und jede Mengen-Andeutung ist raus
// (Primärtexte, Überschriften, Vermerke, Bilder, Video); wo eine Menge stand, steht die Frist oder nichts. „Solange der Vorrat reicht“
// bleibt nur im Bedingungssatz am Ende der Primärtexte und im Kleingedruckten der Bilder (stand dort schon), nie als Hook.
// Harte Prüfungen: Mengenwörter sind jetzt VERBOTEN (vorher verlangt). Dazu Restbefunde vom 24.11.: Bedingung im Primärtext wortgleich
// („Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“), 06 Primärtext 2 im Muster „Du kaufst … und bekommst …“,
// 01 Primärtext 3 mit bezahltem Betrag vor dem Wert, 05 Formel-Überschrift als Überschrift 1, Ton-Feld des Videos = Musik.
// Verlauf bis Kaufen-bekommen Korrektur 3 (Runden 1–4, Endspurt, Kaufen-bekommen): ../_alt-endspurt/vor-unbegrenzt/_quelle/texte.mjs
// Unbegrenzt K2 (24.11., Prüfer, 6 geringe Befunde): files ohne Schlüssel „reels“ (nur files.story = reels.jpg), Reels-Zeile „Gutschein kaufen“
// statt „sichern“, Schneepunkte ≥ 40 px von Schrift, Video Szene 5 Bedingung ab 19,85 s, spot.html sperrt die Fassung mit Stimme,
// Vermerk welche Texte mit dem Plan live gehen (nur Primärtext 1, Überschrift 1, Beschreibung). Stand davor: ../_alt-endspurt/unbegrenzt-k2/
// Mehrfachkauf (27.11.2026, Domenic über Ultron, neuester Stand): Kunden dürfen mehrere Aktions-Gutscheine kaufen. Der Satz zur Begrenzung auf einen
// Aktions-Gutschein ist raus (BED, BED_OHNE_FRIST, texte.md, creative.json; Bilder über motive.mjs). „Solange der Vorrat reicht“ bleibt an seiner
// Stelle und bleibt Pflicht. Harte Prüfung umgedreht: Begrenzung je Person/Käufer jetzt VERBOTEN (Liste PRO_PERSON) in Texten, Vermerken,
// texte.md, creative.json, Bildschrift der Bilder und spot.html. Stand davor: ../_alt-endspurt/vor-mehrfachkauf/
// Aufruf (Repo-Hauptordner): node content/tattoofashion-munich/creatives/2026-11-24-gutschein-shop/_quelle/texte.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ORDNER = path.resolve(HIER, "..");
const ALT = "_alt-endspurt/vor-unbegrenzt";
const LINK = "https://tattoofin.de/gutschein-kaufen/tattoo-fashion-munich?utm_source=meta&utm_campaign=gutschein-2026&utm_content={{ad.name}}";
// Angebot oben auf der Seite je Anzeige (?g=, 24.11.2026): die Seite zeigt diesen Gutschein oben und wählt ihn im Kauf-Fenster vor.
const G = { "01-uebersicht": "nr5", "02-nr5-300-fuer-200": "nr5", "03-nr4-motiv-frei": "nr4", "04-nr1-2000-fuer-1500": "nr1", "05-bis-heiligabend": "nr5", "06-video": "nr5" };
const linkFuer = (ordner) => (G[ordner] ? LINK.replace("?", `?g=${G[ordner]}&`) : LINK);
// Korrektur-Runde 3 (PFLICHT): Die alte Live-Seite wertet ?g= nicht aus
const STARTSPERRE = "Anzeigen erst hochladen/einschalten, wenn die neue Shop-Fassung mit Domenics OK auf tattoofin.de live ist (die alte Live-Seite wertet ?g= nicht aus). Danach die Links nr5/nr4/nr1 einmal per GET prüfen: richtiges Angebot oben und im Kauf-Fenster vorgewählt.";
const BESCHREIBUNG = "Tattoo Fashion München · Aktion bis 24.12., 16 Uhr";

// Bedingung: wortgleich mit Bildern, Video, Seite und Landshut (Restbefund 24.11.). Im Primärtext ohne Sternchen, weil „bekommst 300 €.“
// dort keins trägt (wie Landshut). „solange der Vorrat reicht“ stand vorher genau hier und bleibt nur hier.
const BEDINGUNG = "Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.";
// Mehrfachkauf (27.11.2026): der Satz zur Begrenzung auf einen Aktions-Gutschein steht nicht mehr zwischen Vorrat und Bedingung
const BED = `Die Aktion läuft bis 24.12., 16 Uhr, solange der Vorrat reicht. ${BEDINGUNG}`;
const BED_OHNE_FRIST = `Solange der Vorrat reicht. ${BEDINGUNG}`;
// Mehrfachkauf (Domenic 27.11. über Ultron): Kunden dürfen mehrere Aktions-Gutscheine kaufen. Vermerk für creative.json (Feld mehrfachkauf, ersetzt
// das frühere Feld mit dem Shop-Beleg). Darf weder „Vorrat“ noch eine Begrenzung je Person/Käufer enthalten (Prüfungen unten laufen auch über creative.json).
const MEHRFACHKAUF = "Mehrfachkauf erlaubt (Domenic 27.11.2026 über Ultron): Kunden dürfen mehrere Aktions-Gutscheine kaufen. Der Satz, der den Kauf auf einen Aktions-Gutschein beschränkte, ist darum aus allen 18 Primärtexten, aus texte.md und aus dem Kleingedruckten der Bilder 01–05 raus (im Video stand er nie). Sonst nichts geändert: kein anderer Wortlaut, kein anderes Layout, keine anderen Farben oder Zeiten. Stand vorher: _alt-endspurt/vor-mehrfachkauf/ (Texte, creative.json, Bilder, Video, Cover, Quellen, Kontaktbögen); Vergleich: ../kontaktbogen-mehrfachkauf-vorher-nachher.jpg";
// Mehrfachkauf: jede Begrenzung je Person/Käufer ist VERBOTEN – in Primärtexten, Überschriften, Beschreibung, Vermerken, texte.md, creative.json,
// Bildschrift der Bilder 01–05 und in spot.html (Bildschrift des Videos und Kommentare). Vorher war der Satz hier Pflicht.
const PRO_PERSON = [
  [/\b(pro|je)\s+(Person|Kopf|Käufer(in)?|Kund(e|in)|E-Mail|Haushalt)/i, "Begrenzung der Kaufmenge auf eine Person/einen Käufer"],
  [/Gutschein(e|s)?\s+(pro|je)\b/i, "„… Gutschein pro/je …“"],
];
// Mehrfachkauf: Vermerke vorne in creative.json → pruefung; Messwerte vom Pixelvergleich alt↔neu werden nach dem Rendern eingetragen
// (gemessen 27.11. mit numpy über feed.jpg/reels.jpg alt ↔ neu; Kasten und Zeilen per Playwright aus _quelle/html alt und neu)
const MK_M = (fp, rp, kf, kr) => `Feed nur x 248–831, y 1248–1271 geändert (${fp} Pixel), Reels nur x 248–831, y 1184–1207 (${rp} Pixel); beides liegt in der früheren Zeile „Solange der Vorrat reicht · …“ (Feed x 251–829, y 1247–1272; Reels x 251–829, y 1183–1208) im Kasten des Kleingedruckten (Feed ${kf}, Reels ${kr}, vorher und nachher gleich); alle anderen Pixel bitgleich`;
const MK_MESSUNG = {
  "01-uebersicht": MK_M("12.734", "12.578", "x 217–863, y 1216–1304", "x 217–863, y 1152–1240"),
  "02-nr5-300-fuer-200": MK_M("12.735", "12.578", "x 217–863, y 1216–1304", "x 217–863, y 1152–1240"),
  "03-nr4-motiv-frei": MK_M("12.736", "12.578", "x 217–863, y 1216–1304", "x 217–863, y 1152–1240"),
  "04-nr1-2000-fuer-1500": MK_M("12.736", "12.578", "x 217–863, y 1216–1304", "x 217–863, y 1152–1240"),
  "05-bis-heiligabend": MK_M("12.799", "12.578", "x 217–863, y 1245–1304", "x 217–863, y 1181–1240"),
};
const MK_BILD = (o) => `Mehrfachkauf (27.11., Domenic über Ultron): im Kleingedruckten fällt hinter „Solange der Vorrat reicht“ der Mittelpunkt mit dem Zusatz zur Begrenzung auf einen Aktions-Gutschein weg (Zahl und Lage der Zeilen gleich, sonst nichts geändert); Primärtexte ohne diesen Satz. Feed und Reels neu gebaut (motive.mjs, Bau ohne Warnung), Pixelvergleich alt↔neu: ${MK_MESSUNG[o]}. Stand vorher: ../_alt-endspurt/vor-mehrfachkauf/${o}/`;
const MK_VIDEO = "Mehrfachkauf (27.11., Domenic über Ultron): nur die Primärtexte geändert (Bedingungssatz ohne den Satz zur Begrenzung auf einen Aktions-Gutschein). Film, Cover und Ton nicht neu gerendert: reel-ohne-stimme.mp4 MD5 93accbcb18886452c86d53a7a2b0db57 und cover-ohne-stimme.jpg MD5 9b3b95f3c012f7685d2e0aeb967f188b vorher und nachher gleich, Tonspur dekodiert MD5 88f0eeefbbe3c50c9403a495a639b090 (Pakete 25c73bc4ae9de4d5a382ab8069a1af42). In der Bildschrift des Films stand der Satz nie (nur in einem Kommentar in spot.html, angepasst). Stand vorher: ../_alt-endspurt/vor-mehrfachkauf/06-video/";
const proPersonFehler = (wo, t) => PRO_PERSON.flatMap(([r, was]) => { const a = r.exec(t); return a ? [`${wo}: ${was} (Mehrfachkauf erlaubt seit 27.11., verboten): …${t.slice(Math.max(0, a.index - 30), a.index + 40).replace(/\s+/g, " ")}…`] : []; });

// Domenic 24.11.: „Die Gutscheine gibt es online und vor Ort zu kaufen!“ Je Primärtext das Studio, nie „nur online“ oder „nur im Studio“.
const ONLINE_ODER_STUDIO = "Du kaufst online und bekommst den Gutschein sofort als PDF per E-Mail. Oder du kaufst ihn direkt bei uns im Studio.";

// Runde 4 (Befund 7): 9:16-Bilder nicht als Story-Bild in Reels ausspielen (dort sind unten 35 % verdeckt). Unbegrenzt K1 (Befund hoch): files.story = reels.jpg
const PLATZIERUNG = "Feeds: feed.jpg (4:5). Stories und Reels: reels.jpg (9:16; alle Schrift, Münze, Karte und Fotos zwischen 270 und 1240 px und seitlich 72–1008 px, weil Reels unten 35 % und seitlich 6 % verdecken; damit passt das Bild auch in Stories mit 270 px oben und 384 px unten frei). In creative.json zeigt files.story darum auf reels.jpg: scripts/ads-build-pro.mjs (Z. 344 und 353) lädt nur files.feed und files.story hoch und spielt das Bild mit Label „story“ in Stories UND in FB-/IG-Reels aus. Ein eigenes story.jpg gibt es nicht mehr (Reels nie mit einem Bild bespielen, dessen Schrift unter 1240 px liegt). Seit Unbegrenzt K2 steht in files KEIN Schlüssel „reels“ mehr (nur feed und story): Eine noch nicht committete Änderung an scripts/ads-build-pro.mjs (Z. 350–364) würde files.reels zusätzlich hochladen und dasselbe Bild mit Label „story“ und „reels“ doppelt ins asset_feed_spec legen; ohne den Schlüssel verhalten sich der committete und der geänderte Stand gleich (ein Upload, Label „story“ für Stories und Reels). Bilder und Video laufen in einer Anzeigengruppe, weil die Sperre in ads-build-pro (Z. 49–60) je Gruppe mindestens 3 Motive und Bilder + Videos verlangt.";
const ALLGEMEIN = [
  "Alle Anzeigen am 24.12. um 16 Uhr ausschalten (Ende der Aktion). Die Kampagne endet laut Plan zur selben Zeit.",
  "Die Aktions-Gutscheine sind ohne Mengengrenze kaufbar (Domenic 24.11.); es gibt darum keine Pausen-Regel nach Verkäufen. Knappheit nur aus der Frist.",
  "Google-Schnitt vor dem Start und dann jeden Montag prüfen: Bilder und Video zeigen „4,9 · über 340 Google-Bewertungen“ (geprüft 24.11.2026: 4,9 aus 348). Fällt der Schnitt unter 4,9, Bilder und Video neu ausgeben, bevor sie weiterlaufen.",
];

// Unbegrenzt K2 (Prüfer, Befund „Plan / Text-Varianten“): ads-build-pro nimmt je Anzeige nur Variante 1 (copyOf mit v = 0)
const PLAN_DATEI = "plans/tfm-gutschein-shop-2026-11-24.json";
const LIVE_TEXTE = `Mit dem Plan ${PLAN_DATEI} gehen je Anzeige nur Primärtext 1, Überschrift 1 und die Beschreibung live: scripts/ads-build-pro.mjs Z. 290 (copyOf(c, a.copy) mit v = 0) für type „bild“ (Z. 349) und „reel“ (Z. 395); der Plan setzt bei keiner Anzeige a.copy. Primärtexte 2–3 und Überschriften 2–3 sind Reserve und werden mit diesem Plan nicht getestet. Wer sie testen will, legt im Plan je Variante eine eigene Anzeige an (gleiches creative, eigenes label, a.copy = { text, headline } aus Variante 2 bzw. 3); die Sperre (≥ 3 Motive, Bild + Video je Gruppe) bleibt erfüllt. Entscheidung Domenic.`;

// ---------- Video 06: nur ohne Stimme ----------
const MIT_STIMME_ENTFAELLT = "mit Stimme entfällt (Domenic 24.11.)";
const MUSIK = "eigene Synthese (spots/tfm-gutschein-shop/musik.py), lizenzfrei: D-Dur, 120 BPM, weicher Kick, leiser Bass, Celesta (leise Achtel + Akzente bei 0,05 / 6,05 / 16,55 s), Glocken-Schluss ab 31,72 s, Ausblenden in den letzten 0,4 s; ohne Absenkung, keine Stimme, keine Effekttöne";
// Messwerte und Abnahme vom Rendern am 24.11. (Unbegrenzt); werden nach dem Rendern eingetragen
const UB_VIDEO = "Unbegrenzt K1 (24.11., geprüfte Befunde): nur die Bildspur neu gerendert, Zeiten, Musik und Cover gleich (Cover MD5 9b3b95f3c012f7685d2e0aeb967f188b unverändert), Tonspur bitgleich aus der Fassung davor (AAC-Pakete MD5 25c73bc4ae9de4d5a382ab8069a1af42, dekodiert 88f0eeefbbe3c50c9403a495a639b090, vorher und nachher gleich). Szene 4 (Tempo): ab 17,2 s langsames Heranzoomen der ganzen Szene (1,0 → 1,035 bis 19,8 s) und Lichtstreif über „Heiligabend,“ bei 17,7–18,7 s. Szene 5: Bedingung „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“ unter „Beispielansicht“ ab 20,45 s bis zum Szenenende (Handy 0,63 statt 0,66 und 30 px höher, damit sie über y 1240 bleibt), im Handy „bekommen*“ mit Sternchen. Szene 6: Überschrift 97 statt 100 px (lag bei x 63–1015). Film MD5 a85165195894b08c04720645bd1e0302; Stand davor: ../_alt-endspurt/unbegrenzt-k1/06-video/ (MD5 3bb70e40a0c0aa9f5a807f04fd1c4975). ‖ Unbegrenzt (24.11., Domenic über Ultron): Fassung ohne Stimme neu gerendert (reel-ohne-stimme.mp4), nur Bildschrift und Anordnung, Zeiten und Musik gleich, Tonspur aus der Fassung davor übernommen (MD5 der dekodierten Tonspur vorher und nachher 88f0eeefbbe3c50c9403a495a639b090). Raus: Mengen-Unterzeile in der Liste (Szene 3), die ganze Mengen-Szene 4 (jetzt nur Frist: „Nur bis / Heiligabend, / 16 Uhr.“ mit Einschlag und Kalender 24. Dezember mittig), die Mengenangabe auf der Endkarte (jetzt „Weihnachts-Aktion bis 24.12., 16 Uhr“) und der Schalter für Fassungen einzelner Nummern. Die Fassung „Nr. 1“ mit Stempel entfällt (Dateien unverändert in _alt-endspurt/entfallen-unbegrenzt/06-video/). Restbefunde: Bedingung in Szene 2 jetzt einzeilig direkt unter „Du bekommst mehr, als du zahlst.“ und zusammen mit ihr ab 4,8 s (vorher unter der Karte erst ab 6,1 s; Überschrift dafür 10 px höher), unter der Liste zusammen mit Überschrift und Spaltenkopf ab 8,9 s (vorher 9,4 s); damit steht die Bedingung bei jeder Aussage mit Sternchen im Bild. Einstiegsfrage 64 statt 68 px mit Zeilenhöhe 1,16 (Ü-Punkte von „FÜR“ berühren „KEIN“ nicht mehr), Listenzeilen 890 statt 940 px breit und Hervorhebung 1,02 statt 1,05. Cover neu bei 2,2 s.";
const UB_MESSUNG = "Am fertigen Film gemessen (Unbegrenzt K1): Szene 5 „Beispielansicht“ x 414–662, y 1173–1189, Bedingung x 184–895, y 1209–1229 (bei 21,0 und 23,5 s gleich; darunter bis zur Lichterkette nichts Helles); Szene 6 „Das Motiv sucht sich“ x 78–1001 (Zone 72–1008, vorher 63–1015); Szene 4 beim größten Zoom (19,5 s) „Nur bis“ ab y 329, „Heiligabend, / 16 Uhr.“ x 114–932, y 444–703, Kalender x 379–690. Davor gemessen (Unbegrenzt, helle bzw. goldene Pixel): Einstiegsfrage x 87–995 (Zone 72–1008), zwischen Zeile 1 (endet y 561) und den Ü-Punkten (y 570–577) 8 px Luft; „300 € bekommen*“ x 94–988; Bedingung Szene 2 x 155–926, y 728–751, darunter bis y 800 frei (Karte berührt sie nicht); Liste mit Hervorhebung beim größten Zoom (14,4 s) x 72–1007, Bedingung darunter bis y 1224; Szene 4 „Heiligabend, / 16 Uhr.“ x 127–921, y 460–713, Kalender x 383–690 ab y 843; Endkarte x 123–962, y 607–1222. Alle Schrift zwischen y 312 und 1234 (312 = Ü-Punkte von „Fünf“ beim größten Zoom, wie vorher).";
const UB_ABNAHME = `Unbegrenzt K1 (24.11., ca. 20:40): npm run abnahme auf 06-video/reel-ohne-stimme.mp4 BESTANDEN (0 Fehler, 2 selbst prüfen: kein Skript bei reiner Musik, Klang einmal selbst anhören; Qualitäts-Tor mit Format, Lautheit, Stille, Ton-Vermerk und Texten bestanden; Whisper hört bei reiner Musik nur den Füllsatz „Vielen Dank.“, keine Sprache). Tonspur bitgleich wie vorher, darum weiter −14,0 LUFS und Spitze −1,3 dBFS, Länge 34,2 s, 1026 Bilder. Einzelbilder bei 16,0 / 17,2 / 18,2 / 19,5 / 20,5 / 21,0 / 22,3 / 23,5 / 24,1 / 25,5 / 27,5 / 31,5 s und Kontaktbogen (jede Sekunde) angesehen. Qualitäts-Tor mit Plan (node scripts/qc/creative-check.mjs --plan plans/tfm-gutschein-shop-2026-11-24.json): alle 6 bestanden, 0 Fehler; geprüft werden für 01–05 feed.jpg (4:5) und reels.jpg (9:16, über files.story). ‖ Unbegrenzt (24.11., ca. 20:20): npm run abnahme auf 06-video/reel-ohne-stimme.mp4 BESTANDEN (0 Fehler; Qualitäts-Tor mit Format, Lautheit, Stille, Ton-Vermerk „Musik“ und Texten bestanden; Whisper hört bei reiner Musik nur Füllsätze, keine Sprache). Qualitäts-Tor mit Plan plans/tfm-gutschein-shop-2026-11-24.json: alle 6 bestanden, 0 Fehler. Whisper-Probe einzeln (mlx_whisper large-v3-turbo, Deutsch): nur „Musik“ bei 0–2 s und 30–32 s, keine Sprache. −14,0 LUFS, Spitze −1,3 dBFS, Länge 34,2 s. Tonspur dekodiert und als AAC-Pakete gleich wie vorher (MD5 88f0eeefbbe3c50c9403a495a639b090 bzw. 25c73bc4ae9de4d5a382ab8069a1af42). Film MD5 3bb70e40a0c0aa9f5a807f04fd1c4975, Cover MD5 9b3b95f3c012f7685d2e0aeb967f188b. Einzelbilder bei 2,2 / 4,85 / 5,15 / 6,2 / 7,5 / 8,6 / 10,3 / 14,7 / 15,9 / 17,5 / 19,5 / 31,5 s und Kontaktbogen (jede Sekunde) angesehen. Klang einmal selbst anhören bleibt empfohlen. Davor: ${ALT}/06-video/creative.json (pruefung_abnahme).`;
// Unbegrenzt K2 (24.11., Prüfer): Werte vom Rendern/Messen werden nach dem Lauf eingetragen (K2_MESSUNG, K2_ABNAHME)
const K2_VIDEO = "Unbegrenzt K2 (24.11., Prüfer): Szene 5 „Beispielansicht“ und Bedingung „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“ erscheinen jetzt ab 19,85 s (statt 20,45 s) und kommen mit der Aufdeckung der Szene von unten ins Bild; der Flug des Handys startet 19,97 statt 19,85 s (Ziel 20,45 s gleich), damit „Tattoo-Gutschein Nr. 5 · Für 200 € kaufen, 300 € bekommen*“ erst ins Bild kommt, wenn die Bedingung schon zu sehen ist (vorher ca. 0,35 s Angebot ohne Bedingung; nur Bedingung früher hätte unten im Bild noch 3 Bilder ohne Bedingung gelassen). spot.html bricht ohne ?clip=ohne-stimme ab (Fassung mit Stimme entfällt, ihr Inhalt unverändert), damit sie niemand aus Versehen rendert. Sonst alles gleich: nur die Bildspur neu gerendert, Tonspur bitgleich übernommen, Cover-Zeit 2,2 s.";
const K2_MESSUNG = "Am fertigen Film gemessen (Unbegrenzt K2, jedes Bild von 19,6 bis 20,6 s einzeln angesehen, Bild 588–618): bis Bild 599 (19,97 s) ist kein Handy im Bild; ab Bild 600 (20,0 s) stehen „Beispielansicht“ und Bedingung (y 1170–1230) im Bild, und das Handy kommt unten herein; „Für 200 € kaufen, 300 € bekommen*“ im Handy ist erst danach lesbar. Bild 603–607 (20,1–20,23 s) gleitet das Handy unter „Beispielansicht“ und Bedingung durch (die Schrift liegt oben und bleibt lesbar), ab Bild 608 steht das Handy darüber. Vergleich alt/neu je Bild (PSNR): geändert sind nur Bild 597–614 (19,9–20,47 s), die übrigen 1008 Bilder sind gleich (508 bitgleich, der Rest nur Kodier-Rauschen ≥ 49 dB). Film MD5 93accbcb18886452c86d53a7a2b0db57; Cover MD5 9b3b95f3c012f7685d2e0aeb967f188b unverändert; Tonspur gleich wie vorher (AAC-Pakete MD5 25c73bc4ae9de4d5a382ab8069a1af42, dekodiert 88f0eeefbbe3c50c9403a495a639b090); 34,2 s, 1026 Bilder, 1080×1920, 30 fps.";
const K2_ABNAHME = "Unbegrenzt K2 (24.11., ca. 21:20): npm run abnahme auf 06-video/reel-ohne-stimme.mp4 BESTANDEN (0 Fehler, 2 selbst prüfen: kein Skript bei reiner Musik, Klang einmal selbst anhören; Qualitäts-Tor mit Format, Lautheit, Stille, Ton-Vermerk und Texten bestanden; Whisper hört bei reiner Musik nur den Füllsatz „Bis zum nächsten Mal.“, keine Sprache; die Tonspur ist bitgleich wie vorher). −14,0 LUFS, 34,2 s. Qualitäts-Tor mit Plan (node scripts/qc/creative-check.mjs --plan plans/tfm-gutschein-shop-2026-11-24.json): alle 6 bestanden, 0 Fehler; für 01–05 geprüft feed.jpg (4:5) und reels.jpg (9:16, über files.story). Upload-Trockenlauf je Unterordner (rsync -an, nur *.jpg/*.mp4): 01–05 je feed.jpg + reels.jpg, 06 nur cover-ohne-stimme.jpg + reel-ohne-stimme.mp4. Kontaktbogen ../kontaktbogen-video-ohne-stimme.jpg neu (jede Sekunde) und angesehen. spot.html ohne Schalter: Titel „FEHLER“, kein window.SPOT (Fassung mit Stimme gesperrt), mit ?clip=ohne-stimme 34,2 s.";
const VIDEO = {
  files: { reel: "reel-ohne-stimme.mp4", cover: "cover-ohne-stimme.jpg" },
  fassungen: {
    wahl: `Nur ohne Stimme: Anzeige-Datei reel-ohne-stimme.mp4 mit Cover cover-ohne-stimme.jpg (files.reel/files.cover). Die Fassung ${MIT_STIMME_ENTFAELLT}: reel.mp4, cover.jpg, kontaktbogen.jpg und reel.kontaktbogen.png sowie (seit Unbegrenzt K1) sprechertext.txt und sprechertext-ziffern.txt liegen unverändert (MD5 gleich) in ../_mit-stimme-entfallen/06-video/, nicht im Anzeigen-Ordner.`,
    entfallen: "Fassung für einzelne Nummern (Stempel) entfällt seit Unbegrenzt (24.11.): Film, Cover und Prüfbild der Fassung „Nr. 1“ liegen unverändert (MD5 gleich) in ../_alt-endspurt/entfallen-unbegrenzt/06-video/, der Render-Zwischenstand dazu aus content/_spots/tfm-gutschein-shop/ in ../_alt-endspurt/entfallen-unbegrenzt/_spots-ohne-stimme-weg-1/.",
    mit_stimme: { entfaellt: `Fassung ${MIT_STIMME_ENTFAELLT}. Keine Anzeige-Datei, nicht hochladen, nicht mehr pflegen (Angaben zur Sprecherspur stehen unter tonMitStimmeEntfallen).` },
    ohne_stimme: {
      datei: "reel-ohne-stimme.mp4", cover: "cover-ohne-stimme.jpg", kontaktbogen: "../kontaktbogen-video-ohne-stimme.jpg (jede Sekunde ein Bild, 0–34 s, 7 × 5; liegt bewusst außerhalb von 06-video, damit er nicht hochgeladen wird)", laenge: "34,2 s",
      quelle: "spots/tfm-gutschein-shop/spot.html?clip=ohne-stimme (aus ~/Marketing-Maschine: node spots/tools/render-spot.mjs tfm-gutschein-shop --clip=ohne-stimme, dann Bildspur aus content/_spots/tfm-gutschein-shop/ohne-stimme/reel.mp4 mit der bisherigen Tonspur zusammenführen → 06-video/reel-ohne-stimme.mp4, cover.jpg → cover-ohne-stimme.jpg)",
      ablauf: "0,0 s Frage „Noch kein Weihnachtsgeschenk für einen Tattoo-Fan?“ + „Tattoo-Gutschein“ + „Für 200 € kaufen, / 300 € bekommen*“ + „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“ über echter Studio-Aufnahme → 4,5 s „Du bekommst mehr, als du zahlst.“ mit der Bedingung direkt darunter (ab 4,8 s), Karte 300 € + Münze „+100 € geschenkt*“ → 8,8 s „Fünf Angebote.“, Liste aller fünf Nummern „Du zahlst → Du bekommst*“ (1.500 € → 2.000 € usw., Wert gold) mit der Bedingung darunter (ab 8,9 s) → 14,8 s „Nur bis / Heiligabend, / 16 Uhr.“ + Kalender 24. Dezember, ab 17,2 s langsames Heranzoomen und Lichtstreif über „Heiligabend,“ → 19,8 s „Online kaufen. Sofort als PDF per E-Mail.“ (Handy: „Tattoo-Gutschein Nr. 5 · Für 200 € kaufen, 300 € bekommen*“, darunter „Beispielansicht“ und „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“) → 24,2 s Arbeiten aus dem Studio, „Das Motiv sucht sich dein Tattoo-Fan aus.“ → 28,8 s Endkarte „Hol dir jetzt deinen Gutschein.“, Knopf „Jetzt online kaufen“, „Für 200 € kaufen, 300 € bekommen*“, „Weihnachts-Aktion bis 24.12., 16 Uhr“, „Den Gutschein gibt es auch bei uns im Studio.“, „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“, 4,9 · über 340 Google-Bewertungen",
    },
  },
  format: "9:16, 1080x1920, 30 fps, H.264 High + AAC 44,1 kHz Stereo, 34,2 s, −14,0 LUFS, Spitze −1,3 dBFS (Tonspur unverändert). Reels verdecken oben bis 270 und erst ab 1248, Feed-4:5-Ausschnitt y 285–1635 zeigt Logo und Schrift ganz. " + UB_MESSUNG,
  cover: "cover-ohne-stimme.jpg = Bild bei 2,2 s aus dem Einstieg (SPOT.cover): Logo, „Noch kein Weihnachtsgeschenk für einen Tattoo-Fan?“, „Tattoo-Gutschein“, „Für 200 € kaufen, / 300 € bekommen*“, „*Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“ und „Weihnachts-Aktion · München“ über der echten Studio-Aufnahme; gleich dem Film bei 2,2 s. Unbegrenzt: neu gerendert (Frage 64 px, Zeilenhöhe 1,16). Unbegrenzt K1: unverändert (Einstieg nicht geändert, MD5 gleich).",
  kontaktbogen: "../kontaktbogen-video-ohne-stimme.jpg (jede Sekunde ein Bild, 0–34 s, 7 × 5 Bilder; Bau: ffmpeg -i 06-video/reel-ohne-stimme.mp4 -vf fps=1,scale=270:480,tile=7x5:padding=4 -frames:v 1), nur zum Ansehen, keine Anzeige; liegt im Kampagnen-Ordner, nicht in 06-video (Upload-Schutz).",
  pruefung: MK_VIDEO + " ‖ " + K2_VIDEO + " " + K2_MESSUNG + " ‖ " + UB_VIDEO +` Verlauf bis Kaufen-bekommen Korrektur 3: ${ALT}/06-video/creative.json (Felder pruefung, pruefung_abnahme).`,
  pruefung_abnahme: K2_ABNAHME + " ‖ " + UB_ABNAHME,
};
// Ton der Anzeige-Datei: nur Musik (Restbefund 24.11.). Das Qualitäts-Tor liest ton.stimme/stimme/voice/voiceover/produktion – dort keine Stimme mehr.
const TON = {
  musik: MUSIK,
  quelle: "spots/tfm-gutschein-shop/musik.py",
  stimme_in_anzeige: "keine (nur Musik)",
  geraeusche: "keine",
  mischung: "nur Musik (musik.py, ohne duck-Ereignisse), loudnorm −14 LUFS, Limiter −1,6 dBFS ohne Auto-Pegel (SPOT.spitze), AAC-Kodierer „fast“ (SPOT.aacCoder)",
};

// Karte in 01–04 und im Video = echtes Shop-PDF je Wert
const KARTE_QUELLE = (wert) => `echtes Shop-PDF ${wert} (gutscheinPdf in ~/mm-tfm-design, Branch claude/tfm-gutschein-shop-live, Stand Commit 86c3ef7), lokal erzeugt ohne Netzaufruf (Muster-Code GS-MUST-ER01, kein echter Code; „für Alex“; ohne bezahlten Betrag), mit macOS Quick Look auf 2400 px gerendert; gezeigt wird der obere Teil bis unter „Weihnachts-Gutschein für alle Leistungen bei Tattoo Fashion Munich“, darunter der echte untere Rand des PDFs (nur Pixel aus dem PDF). Bau: _quelle/werkzeug/muster-pdfs.mjs + karte.py`;
const AUSSCHALTEN = "Am 24.12. um 16 Uhr ausschalten (Ende der Aktion).";
const M = [
  {
    ordner: "01-uebersicht", titel: "01 – Übersicht (alle fünf Nummern)",
    angle: "Angebot: alle fünf Nummern als Übersicht mit Spalten „Du zahlst → Du bekommst*“ (je Zeile „1.500 € → 2.000 €“, Wert gold), Hook „Mehr Tattoo unterm Baum“, Satz „Du bekommst mehr, als du zahlst.“, Frist oben „Nur bis 24.12., 16 Uhr“",
    regel: `${AUSSCHALTEN} Einsatz: am besten für Retargeting (Shop-Besucher, Instagram-Interagierer), für kalte Zielgruppen sind 02, 04 und das Video stärker. Entscheidung Domenic.`,
    stufen: [1, 2, 3, 4, 5],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.
Weihnachtsgutscheine von Tattoo Fashion München: Du bekommst mehr, als du zahlst.
Du zahlst → Du bekommst
1.500 € → 2.000 €
1.250 € → 1.500 €
750 € → 1.000 €
375 € → 500 €
200 € → 300 €
${ONLINE_ODER_STUDIO}
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Oder du kaufst einen für 375 € und bekommst 500 €.
Noch kein Geschenk für jemanden, der sich ein Tattoo wünscht? Bei Tattoo Fashion München entscheidet er oder sie selbst, welches Motiv es wird.
Du kaufst online und bekommst den Gutschein sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.
Mehr Tattoo unterm Baum: Bei Tattoo Fashion München kaufst du Weihnachtsgutscheine für 200 € bis 1.500 € und bekommst 300 € bis 2.000 €. Sie gelten auch für Piercings.
Am schnellsten kaufst du online, dann kommt der Gutschein sofort als PDF. Im Studio geht es auch.
${BED}`,
    ],
    headlines: ["Gutschein für 200 € kaufen, 300 € bekommen", "Mehr Tattoo unterm Baum", "Nur bis 24.12., 16 Uhr"],
    quellen: [{ datei: "_quelle/img/logo.png", was: "Studio-Logo" }, { datei: "_quelle/img/gutschein-300.png", was: KARTE_QUELLE("300 €") }],
  },
  {
    ordner: "02-nr5-300-fuer-200", titel: "02 – Nr. 5: für 200 € kaufen, 300 € bekommen",
    angle: "Angebot Nr. 5 groß: „Tattoo-Gutschein“ über „Für 200 € kaufen, / 300 € bekommen*“ (Wert gold und größer), Gutschein-Karte 300 € mit Münze „+100 € geschenkt*“ und echter Arbeit aus dem Studio, Frist oben „Weihnachts-Aktion bis 24.12., 16 Uhr“",
    regel: AUSSCHALTEN,
    stufen: [5],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.
100 € legt Tattoo Fashion München zu Weihnachten obendrauf.
${ONLINE_ODER_STUDIO}
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Die 300 € liegen dann unterm Baum.
Für jemanden, der sich ein Tattoo wünscht. Das Motiv sucht er oder sie sich selbst aus. Der Gutschein von Tattoo Fashion München ist in Teilen einlösbar und gilt auch für Piercings.
Du kaufst online und bekommst ihn sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Du bekommst mehr, als du zahlst.
Bei Tattoo Fashion München endet die Aktion an Heiligabend um 16 Uhr.
Du kaufst online, und der Gutschein kommt sofort als PDF per E-Mail. Oder du holst ihn direkt bei uns im Studio.
${BED_OHNE_FRIST}`,
    ],
    headlines: ["Gutschein für 200 € kaufen, 300 € bekommen", "Sofort als PDF, nur bis 24.12.", "Du bekommst mehr, als du zahlst"],
    quellen: [{ datei: "_quelle/img/logo.png", was: "Studio-Logo" }, { datei: "_quelle/img/foto-blumen.jpg", was: "echte Arbeit Tattoo Fashion München (Instagram), keine Person erkennbar" }, { datei: "_quelle/img/gutschein-300.png", was: KARTE_QUELLE("300 €") }],
  },
  {
    ordner: "03-nr4-motiv-frei", titel: "03 – Nr. 4: „Keine Ahnung, welches Tattoo?“ · für 375 € kaufen, 500 € bekommen",
    angle: "Einwand „Ich kenne das Motiv nicht“ → dein Tattoo-Fan wählt selbst; Nr. 4: „Für 375 € kaufen, 500 € bekommen*“, Münze „+125 € geschenkt*“, Frist oben „Weihnachts-Aktion bis 24.12., 16 Uhr“",
    regel: AUSSCHALTEN,
    stufen: [4],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 375 € und bekommst 500 €.
Keine Ahnung, welches Tattoo es werden soll? Musst du auch nicht wissen. Das Motiv sucht sich dein Tattoo-Fan selbst aus.
Bei Tattoo Fashion München kaufst du am schnellsten online, dann kommt der Gutschein sofort als PDF. Im Studio geht es auch.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 375 € und bekommst 500 €.
Ein Tattoo verschenken, ohne das Motiv zu kennen: Motiv, Größe und Stelle bespricht dein Tattoo-Fan direkt mit Tattoo Fashion München. Der Gutschein lässt sich auch in Teilen einlösen.
Du kaufst online und bekommst ihn sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 375 € und bekommst 500 €.
Redet seit Monaten vom nächsten Tattoo? Dann leg es unter den Baum. Welches Motiv es wird, entscheidet er oder sie selbst. Der Gutschein gilt auch für Piercings.
Bei Tattoo Fashion München kaufst du online und bekommst ihn sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED}`,
    ],
    headlines: ["Gutschein für 375 € kaufen, 500 € bekommen", "Motiv frei wählbar", "Nur bis Heiligabend, 16 Uhr"],
    quellen: [{ datei: "_quelle/img/logo.png", was: "Studio-Logo" }, { datei: "_quelle/img/foto-krake.jpg", was: "echte Arbeit Tattoo Fashion München (Instagram), keine Person erkennbar; Runde 3: nur noch dieses eine Foto, ganz sichtbar" }, { datei: "_quelle/img/gutschein-500.png", was: KARTE_QUELLE("500 €") }],
  },
  {
    ordner: "04-nr1-2000-fuer-1500", titel: "04 – Nr. 1: für 1.500 € kaufen, 2.000 € bekommen",
    angle: "Nr. 1, das große Projekt: „Tattoo-Gutschein“ über „Für 1.500 € kaufen, / 2.000 € bekommen*“, „Für ein großes Projekt.“, Münze „+500 € geschenkt*“, Frist oben „Weihnachts-Aktion bis 24.12., 16 Uhr“",
    regel: AUSSCHALTEN,
    stufen: [1],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 1.500 € und bekommst 2.000 €.
Das ist der größte Weihnachtsgutschein von Tattoo Fashion München, gedacht für ein Großprojekt.
Du kaufst online, und der Gutschein kommt sofort als PDF per E-Mail. Oder du holst ihn direkt bei uns im Studio. Er ist in Teilen einlösbar.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 1.500 € und bekommst 2.000 €. Du bekommst mehr, als du zahlst.
Bei Tattoo Fashion München geht das nur bis Heiligabend, 16 Uhr.
Du kaufst online und bekommst ihn sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED_OHNE_FRIST}`,
      `Du kaufst einen Tattoo-Gutschein für 1.500 € und bekommst 2.000 €.
Für jemanden, der schon lange ein großes Tattoo plant. Der Gutschein von Tattoo Fashion München ist in Teilen einlösbar, also auch für mehrere Sitzungen.
Du kaufst online und bekommst ihn sofort als PDF. Oder du kaufst ihn direkt bei uns im Studio.
${BED}`,
    ],
    headlines: ["Gutschein für 1.500 € kaufen, 2.000 € bekommen", "Nur bis 24.12., 16 Uhr", "Für ein großes Projekt"],
    quellen: [{ datei: "_quelle/img/logo.png", was: "Studio-Logo" }, { datei: "_quelle/img/foto-fluegel.jpg", was: "echte Arbeit Tattoo Fashion München (Instagram), keine Person erkennbar" }, { datei: "_quelle/img/gutschein-2000.png", was: KARTE_QUELLE("2.000 €") }],
  },
  {
    ordner: "05-bis-heiligabend", titel: "05 – Letzte Chance: bis Heiligabend 16 Uhr",
    angle: "Geschenk in letzter Minute: das echte Shop-PDF (schwarz-goldene Geschenkkarte mit Band, „für Alex“, 300 €; Beispielansicht) steckt in einer schwarzen Gutschein-Hülle, Kalender 24.12. bis 16 Uhr, Münze „+100 € geschenkt*“, darunter „Für 200 € kaufen, 300 € bekommen*“ (nur Nr. 5 wie der Link); online sofort als PDF oder im Studio; bewusst anders gebaut als 01–04",
    regel: `Einsatz ab ca. 18.12. als Hauptmotiv. ${AUSSCHALTEN}`,
    stufen: [5],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.
Noch kein Geschenk? Bei Tattoo Fashion München geht das noch bis Heiligabend, 16 Uhr.
Kauf den Gutschein online, dann kommt er sofort als PDF per E-Mail. Du druckst ihn aus, und er liegt rechtzeitig unterm Baum. Oder du holst ihn während der Öffnungszeiten bei uns im Studio.
${BED_OHNE_FRIST}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Das Geschenk in letzter Minute.
Kaufst du online, kommt der Weihnachtsgutschein von Tattoo Fashion München sofort als PDF zum Ausdrucken. Im Studio gibt es ihn auch.
Das Motiv sucht sich dein Tattoo-Fan selbst aus.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.
Heiligabend, 16 Uhr: Dann endet die Gutschein-Aktion bei Tattoo Fashion München.
Du kaufst online, und der Gutschein kommt sofort als PDF per E-Mail. Oder du kommst während der Öffnungszeiten zu uns ins Studio.
${BED_OHNE_FRIST}`,
    ],
    // Restbefund 24.11.: Formel-Überschrift als Überschrift 1 (wie bei allen anderen Motiven)
    headlines: ["Gutschein für 200 € kaufen, 300 € bekommen", "Sofort als PDF zum Ausdrucken", "Geht noch: bis 24.12., 16 Uhr"],
    quellen: [{ datei: "_quelle/img/logo.png", was: "Studio-Logo" }, { datei: "_quelle/img/muster-gutschein-300.png", was: "echtes Shop-PDF 300 € (Nr. 5 wie der Link ?g=nr5) aus gutscheinPdf in ~/mm-tfm-design (Branch claude/tfm-gutschein-shop-live, Stand Commit a3b234d, PDF-Code seit 86c3ef7 unverändert), lokal ohne Netzaufruf erzeugt (_quelle/werkzeug/muster-pdfs.mjs), schwarz-goldene Geschenkkarte mit rotem Band, „für Alex“, ohne bezahlten Betrag, Muster-Code GS-MUST-ER01 (kein echter Code), mit macOS Quick Look auf 2400 px gerendert (weiße Randlinie oben/rechts entfernt), im Bild als „Beispielansicht“ gekennzeichnet" }],
  },
  {
    ordner: "06-video", titel: "06 – Video ohne Stimme (34,2 s)",
    angle: "TV-Spot ohne Stimme (34,2 s, nur Musik, alles als Bildschrift): echte Studio-Aufnahme mit „Tattoo-Gutschein: Für 200 € kaufen, 300 € bekommen*“ und Bedingung ab 0,0 s → „Du bekommst mehr, als du zahlst.“ mit Bedingung, Gutschein 300 € mit Münze „+100 € geschenkt*“ → „Fünf Angebote.“: alle fünf Nummern („Du zahlst → Du bekommst*“) mit Bedingung → „Nur bis Heiligabend, 16 Uhr.“ mit Kalender → online kaufen, sofort als PDF per E-Mail → Arbeiten aus dem Studio → Endkarte „Hol dir jetzt deinen Gutschein.“ mit Angebot, Frist, Bedingung und Hinweis aufs Studio. Fassung mit Stimme entfällt (Domenic 24.11.).",
    regel: AUSSCHALTEN,
    hinweis: "**Nur ohne Stimme (Domenic 24.11.):** Anzeige-Datei ist `reel-ohne-stimme.mp4` mit Cover `cover-ohne-stimme.jpg` (in `creative.json` unter `files.reel` und `files.cover`), Übersicht `../kontaktbogen-video-ohne-stimme.jpg`. Die Fassung mit Stimme (`reel.mp4`, `cover.jpg`, `kontaktbogen.jpg`, dazu die alten Sprechertexte `sprechertext.txt` und `sprechertext-ziffern.txt`) entfällt und liegt unverändert in `../_mit-stimme-entfallen/06-video/`; sie wird nicht hochgeladen und nicht mehr gepflegt.\n\n**Unbegrenzt (Domenic 24.11.):** Keine Fassungen für einzelne Nummern mehr, keine Pausen-Regel nach Verkäufen. Die frühere Fassung „Nr. 1“ liegt unverändert in `../_alt-endspurt/entfallen-unbegrenzt/06-video/`.",
    stufen: [1, 2, 3, 4, 5],
    texte: [
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Oder du kaufst einen für 375 € und bekommst 500 €.
Noch kein Weihnachtsgeschenk für einen Tattoo-Fan? Dann schenk einen Gutschein von Tattoo Fashion München. ${ONLINE_ODER_STUDIO}
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Du bekommst mehr, als du zahlst.
Größer geht es auch: Du kaufst einen für 375 € und bekommst 500 €. Der größte Weihnachtsgutschein von Tattoo Fashion München: für 1.500 € kaufen, 2.000 € bekommen.
Das Motiv sucht sich dein Tattoo-Fan selbst aus. Du kaufst online und bekommst den Gutschein sofort als PDF. Oder du holst ihn direkt bei uns im Studio.
${BED}`,
      `Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €. Nur bis Heiligabend, 16 Uhr.
Weihnachtsgutscheine von Tattoo Fashion München für Tattoos und Piercings. Am schnellsten kaufst du online, dann kommt der Gutschein sofort als PDF per E-Mail. Im Studio an der Landshuter Allee 42 geht es auch.
${BED_OHNE_FRIST}`,
    ],
    headlines: ["Gutschein für 200 € kaufen, 300 € bekommen", "Du bekommst mehr, als du zahlst", "Nur bis 24.12., 16 Uhr"],
    extra: VIDEO,
  },
];

// ---------- Vermerk je Bild-Motiv (creative.json → pruefung) ----------
const BILD_UB = "Bild neu gebaut (motive.mjs), Feed, Story und Reels einzeln angesehen: nichts abgeschnitten, nichts überlappt, Sicherheitszonen eingehalten, Bau ohne Warnung";
const TEXT_UB = "Primärtexte und Überschriften ohne Mengenangabe; Bedingung im Primärtext wortgleich „Voller Wert bis 31.03.2027, danach der Kaufpreis bis 31.12.2029.“; „Solange der Vorrat reicht“ nur im Bedingungssatz am Ende jedes Primärtexts und im Kleingedruckten des Bildes (stand dort schon)";
const UB = {
  "01-uebersicht": `Unbegrenzt (24.11., Domenic über Ultron): Liste ohne Mengen-Spalte, jetzt vier Spalten (Nummer, Du zahlst, Pfeil, Du bekommst*) über die ganze Breite. ${BILD_UB}. ${TEXT_UB}; Überschrift 3 jetzt die Frist „Nur bis 24.12., 16 Uhr“; Primärtext 3 nennt den bezahlten Betrag vor dem Wert („kaufst du … für 200 € bis 1.500 € und bekommst 300 € bis 2.000 €“, Restbefund).`,
  "02-nr5-300-fuer-200": `Unbegrenzt (24.11., Domenic über Ultron): Haken-Pille mit Menge entfällt (jetzt „Voller Wert bis 31.03.27“ und „Sofort als PDF“; die Frist steht oben in der Pille). ${BILD_UB}. ${TEXT_UB}; Überschrift 2 „Sofort als PDF, nur bis 24.12.“; Primärtext 1 ohne den Satz mit „Davon …“ (Restbefund), Primärtext 3 nennt nur noch die Frist.`,
  "03-nr4-motiv-frei": `Unbegrenzt (24.11., Domenic über Ultron): Haken-Pille mit Menge entfällt (jetzt „Voller Wert bis 31.03.27“ und „Sofort als PDF“; die Frist steht oben in der Pille). ${BILD_UB}. ${TEXT_UB}; Überschrift 3 „Nur bis Heiligabend, 16 Uhr“; der Studioname steht jetzt im Satz zum Kauf.`,
  "04-nr1-2000-fuer-1500": `Unbegrenzt (24.11., Domenic über Ultron): Unterzeile im Bild nur noch „Für ein großes Projekt.“ (Satz zur Einmaligkeit entfällt). ${BILD_UB}. ${TEXT_UB}; Überschrift 2 „Nur bis 24.12., 16 Uhr“; Primärtext 1 „Das ist der größte Weihnachtsgutschein …“, Primärtext 2 nennt die Frist.`,
  "05-bis-heiligabend": `Unbegrenzt (24.11., Domenic über Ultron): Bild ohne Mengenangabe, darum unverändert (beim Neubau bitgleich). ${TEXT_UB}; Restbefund: Formel-Überschrift „Gutschein für 200 € kaufen, 300 € bekommen“ jetzt Überschrift 1, „Geht noch: bis 24.12., 16 Uhr“ Überschrift 3.`,
};

// Unbegrenzt Korrektur 1 (24.11., geprüfte Befunde; Stand davor: ../_alt-endspurt/unbegrenzt-k1/)
const K1_BILD = "Unbegrenzt K1 (24.11., geprüfte Befunde): files.story zeigt jetzt auf reels.jpg. Grund: scripts/ads-build-pro.mjs (Z. 344 und 353) lädt nur files.feed und files.story hoch und spielt das Bild mit Label „story“ auch in FB- und IG-Reels aus; auf story.jpg lagen Hinweis, Bewertung, Studio-Zeile, Kleingedrucktes und Bedingung unter y 1248 (in Reels verdeckt). reels.jpg hat alle Schrift zwischen y 270 und 1240 und passt auch in Stories. story.jpg wird nicht mehr gebaut und nicht hochgeladen (unverändert verschoben nach ../_alt-endspurt/unbegrenzt-k1/story-entfaellt/)";
const K1 = {
  "01-uebersicht": `${K1_BILD}. Primärtext 1: Kopfzeile der Liste „Du zahlst → Du bekommst“ (wie im Bild). Bild sonst unverändert.`,
  "02-nr5-300-fuer-200": `${K1_BILD}. Bild sonst unverändert.`,
  "03-nr4-motiv-frei": `${K1_BILD}. „Tattoo-Gutschein“ klein über der Angebotszeile „Für 375 € kaufen, 500 € bekommen*“ (wie 02/04); Feed und Reels neu gebaut und angesehen.`,
  "04-nr1-2000-fuer-1500": `${K1_BILD}. Bild sonst unverändert.`,
  "05-bis-heiligabend": `${K1_BILD}. „Tattoo-Gutschein“ klein über der Angebotszeile „Für 200 € kaufen, 300 € bekommen*“ (wie 02/04); Feed und Reels neu gebaut und angesehen.`,
};

// Unbegrenzt K2 (24.11., Prüfer; Stand davor: ../_alt-endspurt/unbegrenzt-k2/)
const K2_BILD = "Unbegrenzt K2 (24.11., Prüfer): files nur noch { feed: feed.jpg, story: reels.jpg } (Schlüssel „reels“ entfernt, damit eine geänderte ads-build-pro-Fassung reels.jpg nicht doppelt hochlädt); Reels-Zeile „Unten tippen und Gutschein kaufen ↓“ statt „… sichern“ (klang nach knapper Menge, passt zu Metas „Jetzt einkaufen“); Schneepunkte jetzt mindestens 40 px von jeder Schrift (vorher 10 px); Feed und Reels neu gebaut und angesehen";
const K2 = {
  "01-uebersicht": `${K2_BILD}.`,
  "02-nr5-300-fuer-200": `${K2_BILD}.`,
  "03-nr4-motiv-frei": `${K2_BILD}.`,
  "04-nr1-2000-fuer-1500": `${K2_BILD}.`,
  "05-bis-heiligabend": `${K2_BILD}; der Punkt direkt vor „UNTEN TIPPEN“ (Reels, x ≈ 183, y ≈ 1112) und vor „FÜR 200 €“ (Feed, x ≈ 55, y ≈ 1045) ist weg.`,
};

// ---------- Prüfungen (bricht ab, wenn etwas nicht stimmt) ----------
// Kaufen-bekommen: Formel „bezahlter Betrag zuerst, Wert danach“. Erlaubte Paare (Preis → Wert) aus dem Shop:
const PAARE = { "1.500": "2.000", "1.250": "1.500", "750": "1.000", "375": "500", "200": "300" };
const ANGEBOT = { nr1: ["2.000", "1.500"], nr4: ["500", "375"], nr5: ["300", "200"] }; // [Wert, Preis]
const EINSTIEG = (w, p) => `Du kaufst einen Tattoo-Gutschein für ${p} € und bekommst ${w} €.`;
const UEBERSCHRIFT = (w, p) => `Gutschein für ${p} € kaufen, ${w} € bekommen`;
const FORMELN = [/für (\d[\d.]*) € und bekommst (\d[\d.]*) €/g, /[Ff]ür (\d[\d.]*) € kaufen,? (?:und )?(\d[\d.]*) € bekommen/g, /(\d[\d.]*) € → (\d[\d.]*) €/g];
function angebote(t) { const k = []; for (const r of FORMELN) for (const a of t.matchAll(r)) k.push({ i: a.index, p: a[1], w: a[2] }); return k.sort((x, y) => x.i - y.i); }
// alte Formeln (Wert zuerst, „Du zahlst …“, „<Betrag> € Tattoo“, „weniger, als draufsteht“) dürfen nirgends stehen
const ALTE_FORMEL = [
  [/(\d[\d.]*)[\s-]€[^\n€.]{0,30}?\bfür (\d[\d.]*) €/, "Wert zuerst („X € … für Y €“)"],
  [/\d[\d.]*[\s-]€[\s-]+(mehr\s+)?Tattoo/, "„<Betrag> € Tattoo“"],
  [/zahlst (nur )?\d/, "„Du zahlst <Betrag>“"],
  [/zahlst weniger|weniger, als|als draufsteht|als auf dem Gutschein steht/, "„Du zahlst weniger …“"],
  [/ab \d[\d.]* € \(Wert/, "„ab Y € (Wert X €)“"],
];
// Unbegrenzt (24.11.): Mengenangaben und -Andeutungen sind VERBOTEN – überall (Texte, Vermerke, texte.md, creative.json, Bildschrift, Video)
const MENGE = [
  [/stück/i, "„Stück“"],
  [/ausverkauft/i, "„ausverkauft“"],
  [/vergeben/i, "„vergeben“"],
  [/nur (noch )?einmal|nur (noch )?ein ?mal|\b\d+-?mal\b/i, "„nur einmal / X-mal“"],
  [/(kommt|gibt es) (er|sie|es|ihn)? ?nicht wieder/i, "„kommt nicht wieder“"],
  [/\bnoch \d+ (von|übrig)\b/i, "Zähler „noch X von …“"],
  [/insgesamt nur|\bnur (noch )?\d/i, "„insgesamt nur / nur X“"],
  [/(?<![\d.,:\/-])21(?![\d.,:])(?!\s*px)/, "„21“"],
];
// nur für Werbetext (Primärtexte, Überschriften, Beschreibung, Bildschrift, Video): zusätzlich weiche Knappheits-Andeutungen
const MENGE_WERBUNG = [
  [/solange (noch )?welche da sind|wer zuerst kauft|zuerst kommt|limitiert|begrenzt|knapp|wenige (Gutscheine|übrig)|letzte (Gutscheine|Exemplare)|einzig(e|er|es)\b|nur wenige|schnell sein|bevor .* weg/i, "Mengen-Andeutung"],
  [/\bsichern\b|sichere? dir|schnapp dir/i, "Knappheitston („sichern“, Unbegrenzt K2)"],
];
const mengeFehler = (wo, t, werbung = false) => {
  const out = [];
  for (const [r, was] of [...MENGE, ...(werbung ? MENGE_WERBUNG : [])]) { const a = r.exec(t); if (a) out.push(`${wo}: Mengenangabe ${was}: …${t.slice(Math.max(0, a.index - 30), a.index + 40).replace(/\s+/g, " ")}…`); }
  return out;
};
// „Solange der Vorrat reicht“ nur im Bedingungssatz am Ende eines Primärtexts (stand vorher in allen 18) und im Kleingedruckten der Bilder
const vorrat = (t) => (t.match(/Vorrat/gi) || []).length;

const fehler = [];
let vorratTexte = 0;
for (const m of M) {
  const soll = ANGEBOT[G[m.ordner]];
  // 1) Einstieg jedes Primärtexts = Formelsatz der Stufe des Links; Angebot damit in den ersten 125 Zeichen
  if (soll) for (const t of m.texte) if (!t.startsWith(EINSTIEG(...soll))) fehler.push(`${m.ordner}: Primärtext beginnt nicht mit „${EINSTIEG(...soll)}“: ${t.slice(0, 70)}`);
  for (const t of m.texte) if (!angebote(t.slice(0, 125)).length) fehler.push(`${m.ordner}: Angebot nicht in den ersten 125 Zeichen: ${t.slice(0, 125)}`);
  // 2) erstes Angebot in Überschrift 1 und jedem Primärtext = Angebot des Links (?g=)
  if (soll) for (const t of [m.headlines[0], ...m.texte]) { const e = angebote(t)[0]; if (e && (e.w !== soll[0] || e.p !== soll[1])) fehler.push(`${m.ordner}: erstes Angebot „für ${e.p} € → ${e.w} €“, Link ?g=${G[m.ordner]} zeigt für ${soll[1]} € → ${soll[0]} €: ${t.slice(0, 60)}`); }
  // 3) Formel-Überschrift der Stufe des Links ist Überschrift 1 (Restbefund 24.11.: auch bei 05)
  if (soll && m.headlines[0] !== UEBERSCHRIFT(...soll)) fehler.push(`${m.ordner}: Überschrift 1 ist nicht „${UEBERSCHRIFT(...soll)}“`);
  // 4) jedes genannte Paar stimmt mit dem Shop (Preis → Wert)
  for (const t of [...m.headlines, ...m.texte, m.titel, m.angle, m.regel]) for (const a of angebote(t)) if (PAARE[a.p] !== a.w) fehler.push(`${m.ordner}: Paar „${a.p} € → ${a.w} €“ gibt es nicht: ${t.slice(0, 60)}`);
  // 5) alte Formeln nirgends
  for (const t of [...m.headlines, ...m.texte, m.titel, m.angle, m.regel, m.hinweis || ""]) for (const [r, was] of ALTE_FORMEL) if (r.test(t)) fehler.push(`${m.ordner}: alte Formel ${was}: ${t.slice(0, 70)}`);
  if (m.ordner === "05-bis-heiligabend") for (const t of [...m.headlines, ...m.texte]) if (/375|2\.000/.test(t)) fehler.push(`05: nennt eine andere Stufe als Nr. 5 (Bild und Link sind Nr. 5): ${t.slice(0, 60)}`);
  // 6) Unbegrenzt: keine Menge in Werbetext und Vermerken
  for (const t of [...m.headlines, ...m.texte, BESCHREIBUNG]) fehler.push(...mengeFehler(m.ordner, t, true));
  for (const t of [m.titel, m.angle, m.regel, m.hinweis || ""]) fehler.push(...mengeFehler(`${m.ordner} (Vermerk)`, t));
  // 6b) Mehrfachkauf (27.11.): keine Begrenzung je Person/Käufer in Werbetext und Vermerken (vorher Pflichtsatz in jedem Primärtext)
  for (const t of [...m.headlines, ...m.texte, BESCHREIBUNG, m.titel, m.angle, m.regel, m.hinweis || ""]) fehler.push(...proPersonFehler(m.ordner, t));
  // 7) „Vorrat“ nur im Bedingungssatz (letzte Zeile) jedes Primärtexts, nie in Überschriften oder als Hook
  for (const h of m.headlines) if (vorrat(h)) fehler.push(`${m.ordner}: „Vorrat“ in Überschrift: ${h}`);
  for (const t of m.texte) {
    const z = t.split("\n");
    if (vorrat(t) !== 1 || !/[Ss]olange der Vorrat reicht/.test(z[z.length - 1])) fehler.push(`${m.ordner}: „Solange der Vorrat reicht“ nicht genau einmal im Bedingungssatz am Ende: ${t.slice(0, 50)}`);
    else vorratTexte++;
  }
  // Überschriften: höchstens 40 Zeichen; die vorgegebene Formel-Überschrift darf bis 48
  for (const h of m.headlines) if (h.length > (h.startsWith("Gutschein für ") ? 48 : 40)) fehler.push(`${m.ordner}: Überschrift zu lang (${h.length}): ${h}`);
  for (const h of m.headlines) if (/Beschenkte|Motiv wählt|Weihnachtspreis/.test(h)) fehler.push(`${m.ordner}: Überschrift mit verbotenem Wort: ${h}`);
  // „unter Wert“, „Beträge“, „nur online/nur im Studio“ nie (Domenic: online UND vor Ort)
  for (const t of [...m.headlines, ...m.texte, m.titel, m.angle]) {
    if (/unter Wert/i.test(t)) fehler.push(`${m.ordner}: „unter Wert“: ${t.slice(0, 60)}`);
    if (/Beträge?\b/i.test(t)) fehler.push(`${m.ordner}: „Beträge“: ${t.slice(0, 60)}`);
    if (/nur (noch )?online|ausschließlich online|nur im Studio|nur vor Ort/i.test(t)) fehler.push(`${m.ordner}: „nur online/nur im Studio“: ${t.slice(0, 60)}`);
  }
  if (!m.texte.some((t) => /online/.test(t) && /(im|ins) Studio/i.test(t))) fehler.push(`${m.ordner}: kein Primärtext sagt „online oder im Studio“`);
  for (const t of m.texte) {
    for (const z of t.split("\n")) if (/ · .* · /.test(z)) fehler.push(`${m.ordner}: Mittelpunkt-Kette: ${z}`);
    // Mehrfachkauf (27.11.): statt des früheren Pflichtsatzes jetzt der Bedingungssatz genau so, wie er vorher ohne diesen Satz hieß (nichts umformuliert)
    if (![BED, BED_OHNE_FRIST].includes(t.split("\n").pop())) fehler.push(`${m.ordner}: letzte Zeile ist nicht genau der Bedingungssatz („${BED}“ oder „${BED_OHNE_FRIST}“): ${t.slice(-90)}`);
    if (!t.endsWith(BEDINGUNG)) fehler.push(`${m.ordner}: Bedingung nicht wortgleich am Ende („${BEDINGUNG}“): ${t.slice(-80)}`);
    if (!/Tattoo Fashion München/.test(t)) fehler.push(`${m.ordner}: Studioname fehlt`);
    if (!/Studio/.test(t.replace(/Tattoo Fashion München/g, ""))) fehler.push(`${m.ordner}: Primärtext ohne „Studio“: ${t.slice(0, 60)}`);
    for (const w of ["perfekte Geschenk", "nichts falsch machen", "verschenkt werden", "Ausdrucken, einpacken", "nicht nur", "sondern", "Beschenkte", "Motiv wählt", "Gilt bis 24.12."]) if (t.includes(w)) fehler.push(`${m.ordner}: Floskel/Muster „${w}“`);
    if (/(^|\n)Er kommt/.test(t)) fehler.push(`${m.ordner}: „Er kommt …“ am Absatzanfang (Bezugswort fehlt)`);
    if (/: [A-ZÄÖÜ][a-zäöüß]+ \d/.test(t.replace(/Heiligabend, 16 Uhr: Dann/, ""))) fehler.push(`${m.ordner}: Großschreibung nach Doppelpunkt vor Zahl (kein ganzer Satz?): ${t.match(/: [A-ZÄÖÜ][a-zäöüß]+ \d.{0,30}/)[0]}`);
  }
  // Video: nur ohne Stimme als Anzeige-Datei, keine Stempel-Fassung mehr
  if (m.extra && (m.extra.files.reel !== "reel-ohne-stimme.mp4" || m.extra.files.cover !== "cover-ohne-stimme.jpg")) fehler.push("06: files.reel/files.cover zeigen nicht auf die Fassung ohne Stimme");
  if (m.extra && !/entfällt/.test(m.hinweis)) fehler.push("06: Vermerk „mit Stimme entfällt“ fehlt im Hinweis");
}
if (vorratTexte !== 18) fehler.push(`„Solange der Vorrat reicht“ steht in ${vorratTexte} statt 18 Primärtexten (vorher in allen 18, nur dort bleibt es)`);

// Bildschrift der Bilder 01–05 (_quelle/html, von motive.mjs geschrieben): keine Menge, „Vorrat“ nur im Kleingedruckten
const sichtbar = (h) => h.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
for (const m of M.filter((x) => !x.extra)) for (const fmt of ["feed", "reels"]) {
  const f = path.join(HIER, "html", `${m.ordner}-${fmt}.html`);
  if (!fs.existsSync(f)) { fehler.push(`${m.ordner}: ${path.basename(f)} fehlt (erst motive.mjs laufen lassen)`); continue; }
  const h = fs.readFileSync(f, "utf8"), t = sichtbar(h);
  fehler.push(...mengeFehler(`${m.ordner} Bild ${fmt}`, t, true));
  const klein = (h.match(/<div class="klein">([\s\S]*?)<\/div>/) || [])[1] || "";
  if (vorrat(t) !== 1 || !/Solange der Vorrat reicht/.test(klein)) fehler.push(`${m.ordner} Bild ${fmt}: „Solange der Vorrat reicht“ nicht genau einmal im Kleingedruckten`);
  if (!t.includes(`*${BEDINGUNG}`)) fehler.push(`${m.ordner} Bild ${fmt}: Bedingung „*${BEDINGUNG}“ fehlt`);
  // Mehrfachkauf (27.11.): keine Begrenzung je Person/Käufer in der Bildschrift; Kleingedrucktes sauber geschlossen (keine Zeile beginnt/endet mit „·“ oder Komma)
  fehler.push(...proPersonFehler(`${m.ordner} Bild ${fmt}`, t));
  for (const z of klein.split(/<br\s*\/?>/)) { const s = sichtbar(z).trim(); if (/^[·,]|[·,]$/.test(s)) fehler.push(`${m.ordner} Bild ${fmt}: Kleingedrucktes mit verwaistem Trennzeichen: „${s}“`); }
  if (fs.statSync(path.join(ORDNER, m.ordner, `${fmt}.jpg`)).mtimeMs + 1000 < fs.statSync(f).mtimeMs) fehler.push(`${m.ordner}: ${fmt}.jpg älter als die HTML-Quelle`);
}

// Bildschrift des Videos ohne Stimme (spot.html: bauOhneStimme + Endkarte ohne Stimme), ohne Kommentare
{
  const SPOT = path.resolve(ORDNER, "../../../../spots/tfm-gutschein-shop/spot.html");
  const src = fs.readFileSync(SPOT, "utf8");
  const a = src.indexOf("function bauOhneStimme()"), e = src.indexOf("\n}\n", a);
  const k0 = src.indexOf("  if (kb) {"), k1 = src.indexOf("    return s7;\n  }", k0);
  if (a < 0 || e < 0 || k0 < 0 || k1 < 0) fehler.push("06: bauOhneStimme oder Endkarte (kb) in spot.html nicht gefunden");
  else {
    const ohneKomm = (x) => x.replace(/(^|\s)\/\/.*$/gm, "$1");
    const body = ohneKomm(src.slice(a, e)), ende = ohneKomm(src.slice(k0, k1));
    const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/\|/g, " ").replace(/\s+/g, " ").trim();
    const titel = [...body.matchAll(/titel\((\w+), '([^']*)'/g)].map(([, p, h]) => ({ p, t: text(h) }));
    if (!titel.length) fehler.push("06: keine Überschriften in bauOhneStimme gefunden");
    for (const { t } of titel) if (/Mehr Tattoo/i.test(t)) fehler.push(`06 (Video): Überschrift „${t}“ (alte Endspurt-Formel)`);
    const zahlst = titel.filter(({ t }) => /als du zahlst/i.test(t));
    if (zahlst.length !== 1 || zahlst[0].t !== "Du bekommst mehr, als du zahlst.") fehler.push(`06 (Video): „Du bekommst mehr, als du zahlst.“ nicht genau einmal wortgleich: ${zahlst.map((x) => x.t).join(" / ")}`);
    const liste = titel.filter(({ p }) => p === "tab").map((x) => x.t);
    if (liste.length !== 1 || liste[0] !== "Fünf Angebote.") fehler.push(`06 (Video): Listen-Überschrift „${liste.join(" / ")}“ statt „Fünf Angebote.“`);
    for (const [r, was] of ALTE_FORMEL) if (r.test(text(body + ende))) fehler.push(`06 (Video): alte Formel ${was} in der Bildschrift ohne Stimme`);
    fehler.push(...mengeFehler("06 (Video, Bildschrift ohne Stimme)", text(body + ende), true));
    if (vorrat(body + ende)) fehler.push("06 (Video): „Vorrat“ in der Bildschrift (stand dort vorher nicht)");
    // Mehrfachkauf (27.11.): keine Begrenzung je Person/Käufer in der Bildschrift des Films (stand dort nie; der Film wird dafür nicht neu gerendert)
    fehler.push(...proPersonFehler("06 (Video, Bildschrift ohne Stimme)", text(body + ende)));
    if (/weg-|WEG\b|stempel\(/.test(body)) fehler.push("06 (Video): Schalter/Stempel für einzelne Nummern noch in bauOhneStimme");
    if ((body.match(/\*Voller Wert bis 31\.03\.2027, danach der Kaufpreis bis 31\.12\.2029\./g) || []).length < 3) fehler.push("06 (Video): Bedingung nicht in Einstieg, Szene 2 und Liste");
    if (!/Weihnachts-Aktion <b>bis 24\.12\., 16 Uhr<\/b>/.test(ende)) fehler.push("06 (Video): Frist auf der Endkarte fehlt");
    // Unbegrenzt K2: Bedingung in Szene 5 spätestens mit dem Handy (Start der Handy-Bahn), nicht erst wenn es steht
    const hStart = (body.match(/bahn\(h, \[\{ t: 0, y: 1300[^\]]*?\{ t: ([\d.]+), y: 1300/) || [])[1], bedT = (body.match(/show\(bed5, ([\d.]+)\)/) || [])[1], bspT = (body.match(/show\(bsp, ([\d.]+)\)/) || [])[1];
    if (!hStart || !bedT || !bspT || +bedT > +hStart || +bspT > +hStart || +hStart < 19.97) fehler.push(`06 (Video): Szene 5 Bedingung (${bedT}) / Beispielansicht (${bspT}) nicht spätestens mit dem Handy (${hStart})`);
  }
  // Mehrfachkauf (27.11.): auch Kommentare und die gesperrte Fassung mit Stimme in spot.html ohne Begrenzung je Person/Käufer
  fehler.push(...proPersonFehler("06 (spot.html, ganze Datei)", src));
  // Unbegrenzt K2: ohne ?clip=ohne-stimme bricht spot.html vor window.SPOT ab (Fassung mit Stimme entfällt)
  const sperre = src.indexOf('if (!OHNE) { document.title = "FEHLER"; throw new Error('), spotDef = src.indexOf("window.SPOT = ");
  if (sperre < 0 || spotDef < 0 || sperre > spotDef) fehler.push("06 (Video): spot.html sperrt die Fassung mit Stimme nicht (if (!OHNE) … throw vor window.SPOT)");
}

// Unbegrenzt K2: Live-Vermerk stimmt nur, solange der Plan kein a.copy setzt und alle 6 Ordner nutzt
{
  const planPfad = path.resolve(ORDNER, "../../../..", PLAN_DATEI);
  if (!fs.existsSync(planPfad)) fehler.push(`Plan ${PLAN_DATEI} fehlt`);
  else {
    const plan = JSON.parse(fs.readFileSync(planPfad, "utf8"));
    if (plan.ads.some((a) => a.copy || a.variant != null)) fehler.push(`${PLAN_DATEI}: eine Anzeige setzt copy/variant – Vermerk LIVE_TEXTE anpassen`);
    for (const m of M) { const a = plan.ads.find((x) => x.creative === `2026-11-24-gutschein-shop/${m.ordner}`); if (!a) fehler.push(`${PLAN_DATEI}: keine Anzeige für ${m.ordner}`); else if (a.link !== linkFuer(m.ordner)) fehler.push(`${PLAN_DATEI}: Link von ${m.ordner} weicht von creative.json ab`); }
    if (plan._pausenRegel) fehler.push(`${PLAN_DATEI}: _pausenRegel (entfällt, unbegrenzt)`);
  }
}

// Upload-Schutz: in 01–06 nur die Bilder/Videos, die die Anzeige braucht (push-local-media.sh lädt rekursiv jedes *.jpg/*.mp4 hoch)
const ERLAUBT = { "06-video": ["reel-ohne-stimme.mp4", "cover-ohne-stimme.jpg"] };
for (const m of M) {
  const erlaubt = ERLAUBT[m.ordner] || ["feed.jpg", "reels.jpg"]; // Unbegrenzt K1: kein story.jpg mehr (files.story = reels.jpg)
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name)) : [path.relative(path.join(ORDNER, m.ordner), path.join(d, x.name))]));
  for (const f of walk(path.join(ORDNER, m.ordner)).filter((x) => /\.(jpe?g|mp4)$/i.test(x))) if (!erlaubt.includes(f)) fehler.push(`${m.ordner}: ${f} würde hochgeladen, gehört aber nicht zur Anzeige (verschieben)`);
  for (const f of erlaubt) if (!fs.existsSync(path.join(ORDNER, m.ordner, f))) fehler.push(`${m.ordner}: ${f} fehlt`);
}
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }

// ---------- texte.md ----------
let md = `# Meta-Texte – Weihnachts-Gutscheine · Tattoo Fashion München (Unbegrenzt 24.11., Mehrfachkauf 27.11.2026)

> **PFLICHT – Startsperre:** ${STARTSPERRE}

Ziel-Link (Grundform, CTA-Typ **SHOP_NOW** = „Jetzt einkaufen“). Jede Anzeige hängt ihr Angebot an (\`?g=\`): 01, 02, 05 und Video \`nr5\` (für 200 € kaufen, 300 € bekommen), 03 \`nr4\` (für 375 € kaufen, 500 € bekommen), 04 \`nr1\` (für 1.500 € kaufen, 2.000 € bekommen). Die Seite zeigt diesen Gutschein oben und wählt ihn im Kauf-Fenster vor:
\`${LINK}\`

Angebot (je Studio): Nr. 1 für 1.500 € kaufen, 2.000 € bekommen; Nr. 2 für 1.250 € kaufen, 1.500 € bekommen; Nr. 3 für 750 € kaufen, 1.000 € bekommen; Nr. 4 für 375 € kaufen, 500 € bekommen; Nr. 5 für 200 € kaufen, 300 € bekommen. Dazu der Wertgutschein mit frei wählbarem Wert 50–2.000 € (\`?g=frei\`, ohne Aufschlag). Aktion bis 24.12.2026, 16 Uhr. ${BEDINGUNG} Kaufen geht online (PDF sofort per E-Mail; Karte, Apple Pay oder Google Pay) und vor Ort im Studio (Domenic 24.11.: „Die Gutscheine gibt es online und vor Ort zu kaufen!“).

Beschreibung (für alle Motive gleich): **${BESCHREIBUNG}**

## Mehrfachkauf (Domenic 27.11., über Ultron – neuester Stand, gilt vor allem anderen)
- Kunden dürfen mehrere Aktions-Gutscheine kaufen. Der Satz, der den Kauf auf einen Aktions-Gutschein beschränkte, ist darum raus: aus allen 18 Primärtexten (letzte Zeile jetzt „${BED}“ bzw. „${BED_OHNE_FRIST}“) und aus dem Kleingedruckten der Bilder 01–05 (die Zeile heißt jetzt nur „Solange der Vorrat reicht“, ohne Mittelpunkt dahinter). Im Video stand er nie; dort ist nichts geändert und nichts neu gerendert.
- „Solange der Vorrat reicht“ bleibt an seiner Stelle (Bedingungssatz am Ende jedes Primärtexts, Kleingedrucktes der Bilder). Sonst ist nichts geändert: kein anderer Wortlaut, kein anderes Layout, keine anderen Farben oder Zeiten.
- Harte Prüfung (Liste \`PRO_PERSON\` in \`_quelle/texte.mjs\`): Jede Begrenzung der Kaufmenge auf eine Person oder einen Käufer bricht das Skript ab, in Primärtexten, Überschriften, Beschreibung, Vermerken, texte.md, creative.json, der Bildschrift der 10 Bilder und in spot.html. „Solange der Vorrat reicht“ bleibt Pflicht wie bisher.
- Stand vorher: \`_alt-endspurt/vor-mehrfachkauf/\` (Texte, creative.json, Bilder, Video, Cover, Quellen, Kontaktbögen). Vergleich vorher/nachher: \`kontaktbogen-mehrfachkauf-vorher-nachher.jpg\`.

## Unbegrenzt (Domenic 24.11., über Ultron)
- Die Aktions-Gutscheine Nr. 1–5 sind ohne Mengengrenze kaufbar. Knappheit kommt nur aus der echten Frist „Nur bis 24.12., 16 Uhr“. Keine Mengenangabe, keine Mengen-Andeutung, kein Zähler, keine Pausen-Regel nach Verkäufen. Wo vorher eine Menge stand, steht jetzt die Frist oder nichts.
- „Solange der Vorrat reicht“ steht nur dort, wo es vorher schon stand: im Bedingungssatz am Ende jedes Primärtexts und im Kleingedruckten der Bilder 01–05 (nie als Hook, nie in Überschriften, nicht im Video).
- Die frühere Begrenzung auf einen Aktions-Gutschein ist seit 27.11. entfallen (siehe „Mehrfachkauf“ oben).
- Das Video läuft nur ohne Stimme. Die frühere Fassung für eine einzelne verkaufte Nummer entfällt (unverändert in \`_alt-endspurt/entfallen-unbegrenzt/06-video/\`).
- Stand vorher (zum Vergleichen): \`${ALT}/\` (Texte, creative.json, Bilder, Video ohne Stimme, Cover, Quellen).

## Botschaft „Kaufen-bekommen“ (Domenic 24.11., wortgleich mit Shop-Seite und Landshut)
- Formel: bezahlter Betrag zuerst, Wert danach und betont. Bilder/Video: \`TATTOO-GUTSCHEIN\` + „FÜR 200 € KAUFEN, / 300 € BEKOMMEN*“ (Zeile 2 gold und größer), Münze „+100 € geschenkt*“ (Wert minus Preis: 100 / 125 / 250 / 250 / 500), Liste „Du zahlst → Du bekommst*“ (1.500 € → 2.000 € usw.).
- Meta-Überschrift 1 jeder Anzeige: „Gutschein für 200 € kaufen, 300 € bekommen“ (je Stufe des Links). Jeder Primärtext beginnt mit „Du kaufst einen Tattoo-Gutschein für 200 € und bekommst 300 €.“ (Stufe des Links).
- Bedingung auf jedem Bild, im Video bei jeder Aussage mit Sternchen und auf der Endkarte: „*${BEDINGUNG}“. In jedem Primärtext am Ende wortgleich (ohne Sternchen, weil der Primärtext keins trägt).
- Hinweis: Die Formel-Überschrift hat 42 Zeichen (Nr. 1: 46). Meta kürzt Überschriften in manchen Platzierungen ab ca. 40 Zeichen; der Wert steht dann am Ende und kann abgeschnitten werden. Wortlaut ist vorgegeben (Domenic/Ultron), darum so übernommen.
- Video: ${MIT_STIMME_ENTFAELLT.replace("mit Stimme", "Fassung mit Stimme")}. Anzeige-Datei ist nur \`reel-ohne-stimme.mp4\` (Cover \`cover-ohne-stimme.jpg\`).

## Platzierung der Bilder 01–05 (PFLICHT, Runde 4, geändert in Unbegrenzt K1 und K2)
${PLATZIERUNG}

## Welche Texte live gehen (Unbegrenzt K2)
${LIVE_TEXTE}

## Feste Regeln zum Ausschalten (PFLICHT)
${ALLGEMEIN.map((x) => `- ${x}`).join("\n")}
${M.map((m) => `- **${m.ordner}:** ${m.regel}`).join("\n")}

Pflicht in jedem Primärtext (steht unten drin): Frist bzw. „Solange der Vorrat reicht“, „${BEDINGUNG}“. Jeder Primärtext nennt das Studio (online UND vor Ort).
`;
for (const m of M) {
  md += `\n---\n\n## ${m.titel} · \`${m.ordner}/\`\n**Ausschalten:** ${m.regel}\n`;
  if (m.hinweis) md += `\n${m.hinweis}\n`;
  m.texte.forEach((t, i) => { md += `\n**Primärtext ${i + 1}** ${i === 0 ? "(geht mit dem Plan live)" : "(Reserve, geht mit dem Plan nicht live)"}\n${t}\n`; });
  md += `\n**Überschriften**\n${m.headlines.map((h, i) => `${i + 1}. ${h}${i === 0 ? " (live)" : " (Reserve)"}`).join("\n")}\n`;
}
md += `
---

### Prüfung der Texte (per Skript _quelle/texte.mjs, Stand Unbegrenzt 24.11., Mehrfachkauf 27.11.2026)
- Mehrfachkauf: Abbruch bei jeder Begrenzung der Kaufmenge auf eine Person oder einen Käufer (Liste PRO_PERSON) in Primärtexten, Überschriften, Beschreibung, Vermerken, texte.md, jeder creative.json, der Bildschrift der 10 Bilder (_quelle/html) und in spot.html (ganze Datei); Abbruch auch, wenn die letzte Zeile eines Primärtexts nicht genau der Bedingungssatz ist oder eine Zeile im Kleingedruckten der Bilder mit „·“ oder Komma beginnt oder endet. „Solange der Vorrat reicht“ bleibt Pflicht (genau einmal am Ende jedes Primärtexts und im Kleingedruckten jedes Bildes).
- Unbegrenzt: Das Skript bricht ab bei jeder Mengenangabe oder -Andeutung (Wortlisten MENGE und MENGE_WERBUNG in _quelle/texte.mjs: Mengen-Wörter, Wörter für leere Bestände und Stempel, Einmaligkeit, Zähler, die frühere Gesamtzahl, „limitiert“, „knapp“, „wer zuerst kauft“ u. a.) in Primärtexten, Überschriften, Beschreibung, Titel, Winkel, Regeln, Hinweis, in der Bildschrift der 15 Bilder (_quelle/html) und in der Bildschrift des Videos ohne Stimme (spot.html, bauOhneStimme und Endkarte), dazu nach dem Schreiben in texte.md und in jeder creative.json. Es bricht auch ab, wenn „Solange der Vorrat reicht“ nicht genau einmal im Bedingungssatz am Ende jedes der 18 Primärtexte bzw. genau einmal im Kleingedruckten jedes Bildes steht, in einer Überschrift oder im Video auftaucht, wenn die Bedingung nicht wortgleich am Ende jedes Primärtexts steht, wenn im Video noch ein Schalter für einzelne Nummern steckt, wenn das Ton-Feld des Videos eine Stimme nennt oder wenn in 01–06 ein Bild/Video liegt, das nicht zur Anzeige gehört (Upload-Schutz).
- Kaufen-bekommen: Abbruch, wenn ein Primärtext nicht mit „Du kaufst einen Tattoo-Gutschein für P € und bekommst W €.“ der Stufe seines Links beginnt, wenn Überschrift 1 nicht „Gutschein für P € kaufen, W € bekommen“ ist, wenn das erste Angebot nicht zum Link passt, wenn ein genanntes Paar (Preis → Wert) nicht im Shop steht oder eine alte Formel auftaucht (Wert zuerst, „<Betrag> € Tattoo“, „Du zahlst <Betrag>“, „Du zahlst weniger …“, „ab Y € (Wert X €)“). Überschriften höchstens 40 Zeichen, Formel-Überschrift höchstens 48.
- Weiter geprüft: jeder Primärtext mit Studioname und „Studio“ (online UND vor Ort), keine Mittelpunkt-Ketten, kein „nur online“/„nur im Studio“, kein „unter Wert“; 05 nennt nur Nr. 5; Video: „Du bekommst mehr, als du zahlst.“ genau einmal, Listen-Überschrift „Fünf Angebote.“, Bedingung in Einstieg, Szene 2 und Liste, Frist auf der Endkarte.
- Keine erfundenen Zähler, keine Streichpreise, keine Bewertungszitate. Bilder und Video zeigen „4,9 · über 340 Google-Bewertungen“ (geprüft 24.11.2026: 4,9 aus 348).
- Verlauf aller früheren Runden (Runde 1–4, Endspurt, Korrektur 1–3, Kaufen-bekommen K1–K3): \`${ALT}/texte.md\` und \`${ALT}/_quelle/texte.mjs\`.
`;

// ---------- creative.json ----------
const geschrieben = [];
for (const m of M) {
  const f = path.join(ORDNER, m.ordner, "creative.json");
  const j = JSON.parse(fs.readFileSync(f, "utf8"));
  j.angle = m.angle;
  j.primaryTexts = m.texte;
  j.headlines = m.headlines;
  j.descriptions = [BESCHREIBUNG];
  j.link = linkFuer(m.ordner);
  j.stufen = m.stufen;
  j.pausieren = [m.regel, ...ALLGEMEIN];
  j.startsperre = "PFLICHT (Korrektur-Runde 3, 24.11.): " + STARTSPERRE;
  // Mehrfachkauf (27.11.): Feld proPerson (Shop-Beleg für die frühere Begrenzung) wird an derselben Stelle zu mehrfachkauf
  if ("proPerson" in j) { const e = Object.entries(j); for (const k of Object.keys(j)) delete j[k]; for (const [k, v] of e) j[k === "proPerson" ? "mehrfachkauf" : k] = k === "proPerson" ? MEHRFACHKAUF : v; }
  else j.mehrfachkauf = MEHRFACHKAUF;
  if (m.quellen) j.quellen = m.quellen;
  j.liveTexte = LIVE_TEXTE;
  if (!m.extra) {
    delete j.hinweis; // 04 hatte noch einen alten Pausen-Hinweis (Unbegrenzt: entfällt)
    j.pruefung = MK_BILD(m.ordner) + " ‖ " + K2[m.ordner] + " ‖ " + K1[m.ordner] + " ‖ " + UB[m.ordner] + ` ‖ Verlauf bis Kaufen-bekommen Korrektur 3: ${ALT}/${m.ordner}/creative.json (Feld pruefung).`;
    j.format.story = "kein eigenes Bild mehr (Unbegrenzt K1): Stories bekommen reels.jpg (files.story = reels.jpg), weil ads-build-pro das Story-Bild auch in Reels ausspielt; reels.jpg hält oben 270 px und unten 384 px frei, kein gemalter Knopf (Pfeil auf Metas „Jetzt einkaufen“)";
    j.format.reels = "1080x1920 (9:16), nur für die Platzierung Reels: alle Schrift, Münze, Karte und Fotos zwischen 270 und 1240 px und 72–1008 px (Reels verdecken unten 35 % und seitlich 6 %), darunter nur Lichterkette";
    j.files = { feed: "feed.jpg", story: "reels.jpg" }; // Unbegrenzt K2: kein Schlüssel „reels“ (sonst doppelter Upload mit geänderter ads-build-pro)
    j.quelle = `_quelle/motive.mjs → _quelle/html/${m.ordner}-feed.html / -reels.html (Texte: _quelle/texte.mjs); story.html/story.jpg entfallen (Unbegrenzt K1)`;
    j.platzierung = PLATZIERUNG;
  } else {
    Object.assign(j, m.extra);
    // Ton nur Musik; Angaben zur entfallenen Sprecherspur in ein Feld, das das Qualitäts-Tor nicht liest
    j.ton = TON;
    j.tonMitStimmeEntfallen = { hinweis: `Nur die Fassung ${MIT_STIMME_ENTFAELLT} (reel.mp4 in ../_mit-stimme-entfallen/06-video/) hatte eine Sprecherspur; keine Anzeige-Datei.`, sprecherin: "Pixie", stimme_id: "0178ef57-ada4-43d9-992b-8d9221045bb4", modell: "Higgsfield elevenlabs_v4 (dialogue, preset), jede Zeile einzeln, Stille gekürzt", sprechertext: "../_mit-stimme-entfallen/06-video/sprechertext.txt und sprechertext-ziffern.txt (alte Botschaft mit alter Formel und Mengenangabe, entfällt; seit Unbegrenzt K1 nicht mehr in 06-video)" };
    delete j.ton_ohne_stimme;
  }
  if (!m.extra && (j.files.reels || j.files.story !== "reels.jpg" || j.files.feed !== "feed.jpg")) fehler.push(`${m.ordner}/creative.json: files muss genau { feed: feed.jpg, story: reels.jpg } sein`);
  for (const k of ["K2_MESSUNG_FEHLT", "K2_ABNAHME_FEHLT", "MK_MESSUNG_FEHLT"]) if (JSON.stringify(j).includes(k)) fehler.push(`${m.ordner}/creative.json: Platzhalter ${k} noch nicht ersetzt`);
  const out = JSON.stringify(j, null, 2) + "\n";
  // nach dem Zusammenbau noch einmal das Ganze: keine Menge, Ton ohne Stimme
  fehler.push(...mengeFehler(`${m.ordner}/creative.json`, JSON.stringify(j)));
  fehler.push(...proPersonFehler(`${m.ordner}/creative.json`, JSON.stringify(j))); // Mehrfachkauf (27.11.): auch Vermerke, Reserve-Texte und alle Felder
  const rest = JSON.stringify({ ...j, primaryTexts: undefined, pruefung: undefined });
  if (vorrat(rest)) fehler.push(`${m.ordner}/creative.json: „Vorrat“ außerhalb der Primärtexte (und des Vermerks): ${rest.slice(Math.max(0, rest.search(/Vorrat/) - 60), rest.search(/Vorrat/) + 20)}`);
  if (m.extra) {
    const t = j.ton || {};
    if (t.stimme || j.stimme || j.voice || j.voiceover || j.produktion?.sprecher || j.produktion?.stimme) fehler.push("06/creative.json: Stimme im Ton-Feld der Anzeige-Datei");
    if (!t.musik || !t.quelle || !fs.existsSync(path.resolve(ORDNER, "../../../..", t.quelle))) fehler.push("06/creative.json: ton.musik/ton.quelle fehlt oder Quelle nicht gefunden");
  }
  geschrieben.push([f, out]);
}
fehler.push(...mengeFehler("texte.md", md));
fehler.push(...proPersonFehler("texte.md", md));
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
fs.writeFileSync(path.join(ORDNER, "texte.md"), md);
for (const [f, out] of geschrieben) fs.writeFileSync(f, out);
console.log("ok: texte.md + 6 × creative.json (alle harten Prüfungen bestanden)");

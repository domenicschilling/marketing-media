# Tattoofin-App 1.1 – alle Befunde der Prüfung (Stand 25.11.2026)

Prüfung vom 23.11.: 4 Prüfer (Kasse, Gutscheine, Konto, Texte), jeder Befund von einem zweiten Prüfer gegengeprüft.
41 Befunde, davon 39 bestätigt. Branch `claude/tattoofin-app-1-1-store`, Build 1.1 (4).

Commits: Kasse `25d5694` + Prüfer `ec81d23` · Gutscheine `d4f2937` · Konto `a980ffb` + Prüfer `c5fb4f4` · Rest `dbeb994` (in der Tabelle „NEU“).

| Nr. | Wichtig | Befund | Stand |
|---|---|---|---|
| kasse-1 | P1 | Kasse bietet „Anzahlung“, obwohl das Studio keine nimmt (TF München/Landshut) | **behoben** 25d5694 |
| kasse-2 | P2 | Anzahlungs-Einstellungen trotzdem sichtbar | **behoben** 25d5694 |
| kasse-3 | P1 | Fehlende Zahlseiten-Adresse → falscher Grund „Vertrag nicht aktiv“ | **behoben** 25d5694/ec81d23 (eigene Adress-Maske in der App) |
| kasse-4 | P1 | Aktions-Gutscheine zeigen den bezahlten statt des echten Werts | **behoben** d4f2937 |
| kasse-5 | P2 | Ausweich-Anzahlung nach Klarna-Ablehnung: Original-Link bleibt „offen“ | **behoben (App)** 25d5694 · Server-Kennzahl im Web zählt noch falsch |
| kasse-6 | P2 | Kein Neuladen beim Zurückkehren in die App | **behoben** 25d5694 |
| kasse-7 | P3 | Zahlungslink-Blatt prüft nach 15 Min. nicht mehr, zeigt aber „Wartet …“ | **behoben** 25d5694 („Jetzt prüfen“) |
| kasse-8 | P3 | Zeitüberschreitung beim Erstellen → doppelte Links | **behoben (App)** NEU: App sieht nach und öffnet den schon angelegten Link |
| kasse-9 | P1 | Auszahlung: „7 Tage“ statt „7–14 Tage“ | **behoben (App)** 25d5694 · Server-Text app.mjs:212 + Mail: Website-Chat |
| kasse-10 | P3 | Portal wird beim Start doppelt geladen | **behoben** 25d5694 |
| kasse-11 | P3 | Zwischenspeicher alle 3 s neu geschrieben | **behoben** 25d5694 |
| kasse-12 | P3 | Lastschrift fehlgeschlagen im Zahlungslink-Blatt | **bewusst nicht** – Gegenprüfung: Fall kommt praktisch nicht vor (SEPA scheitert erst Tage später, Blatt zeigt dann schon „wird geprüft“) |
| gutscheine-1 | P1 | Wert statt bezahltem Betrag | **behoben** d4f2937 |
| gutscheine-2 | P2 | Teil-Einlösung | **behoben (App)** d4f2937 – greift, sobald der Server `teilbar` liefert (Shop-Chat) |
| gutscheine-3 | – | Server-Hinweis eingelöster Restwert | **kein Befund** (Gegenprüfung), in gutscheine-1 berücksichtigt |
| gutscheine-4 | P2 | Fehlermeldung nach Scan verschwindet sofort | **behoben** d4f2937 |
| gutscheine-5 | P2 | Abgebrochene Shop-Käufe als „noch nicht bezahlt“ | **behoben** d4f2937 |
| gutscheine-6 | P3 | Kamera verweigert: kein Weg in die Einstellungen | **behoben** d4f2937 |
| gutscheine-7 | P3 | Einlösen doppelt tippbar | **behoben** d4f2937 |
| gutscheine-8 | P3 | Leere Liste verweist auf fehlenden Knopf | **behoben** d4f2937 |
| konto-1 / texte-5 | P1 | Österreich/Schweiz: PLZ mit 4 Ziffern abgelehnt | **teilweise** NEU: App sagt ehrlich „nur Deutschland, schreib uns“. Echte Anmeldung braucht Server + Stripe-Land + Steuer → **Entscheidung Domenic** |
| konto-2 | P1 | Nach Ab-/Anmelden keine Mitteilungen mehr | **behoben** a980ffb |
| konto-3 | P2 | „Alle abmelden“: iPhone bekommt weiter Mitteilungen | **behoben** a980ffb |
| konto-4 | P2 | „Neuen Code schicken“ meldet Falsches | **behoben (App)** NEU: Text sagt nur noch die Wahrheit · Server-Rückmeldung „gedrosselt“: Website-Chat |
| konto-5 | P2 | Mitteilungs-Schalter bei Fehler falsch | **behoben** a980ffb |
| konto-6 | P1 | Anzahlungs-Bereiche bei Studios ohne Anzahlung | **behoben** 25d5694 |
| konto-7 | P3 | „Meinen Zugang entfernen“ ohne Rückfrage | **behoben** a980ffb |
| konto-8 | P3 | Kauf-Fehler roh/englisch | **behoben** a980ffb + c5fb4f4 (Abbruch zeigt keinen Fehler) |
| konto-9 | P3 | „Abo verwalten“ auch fürs Team | **behoben** a980ffb |
| konto-10 | P3 | Neue Team-Adresse erfährt nichts | **offen (Server)** – Mail beim Hinzufügen: Website-Chat |
| texte-1 | P1 | Werbung mit Klarna, obwohl Klarna aus | **behoben (App)** a980ffb · Web/Server: Website-Chat |
| texte-2 | P1 | = kasse-3 | **behoben** |
| texte-3 | P1 | = gutscheine-1 | **behoben** |
| texte-4 | P1 | = kasse-1 | **behoben** |
| texte-6 | P2 | Testmodus-Zeile im Dunkelmodus unsichtbar | **behoben** 25d5694 |
| texte-7 | P2 | Erstattungshinweis bei Provisions-Studios falsch | **behoben** 25d5694 |
| texte-8 | P3 | „Einrichtung“ bei sehr großer Schrift abgeschnitten | **behoben** a980ffb |
| texte-9 | P3 | Checkliste „Instagram-Beitrag“ ohne Klarna ins Leere | **behoben** a980ffb |
| texte-10 | P3 | Tippflächen unter 44 pt | **behoben** a980ffb |
| texte-11 | P3 | Rundgang prüft größte Schrift nicht | **behoben** a980ffb (AX5-Rundgang) |
| texte-12 | P3 | Kein Hinweis zur ersten Auszahlung | **behoben (App)** 25d5694 |
| (neu) | – | Kennzahl-Kachel bricht „€“ in neue Zeile | **behoben** 5621e29 |

## Bleibt offen (nicht in der App lösbar)
1. **Österreich/Schweiz** – Server nimmt nur 5-stellige PLZ, Stripe-Konto fest „DE“, Steuer fest deutsch. Domenic entscheidet: umbauen oder im App Store nur Deutschland.
2. **Server-Texte** (Website-Chat): „7–14 Tage“ in app.mjs:212 + Mail, „gedrosselt“ bei zu vielen Codes, Klarna-aus im Web, Mail an neue Team-Adresse, Web-Kennzahl „offen“ bei Ausweich-Anzahlung.
3. **Demo-Studio für Apples Prüfung** hat Klarna aus → die Prüfer sehen die Karte „Klarna ist bei dir noch aus“ statt Klarna-Werbung. Sicher, aber die Store-Texte werben mit Raten. Vorschlag: so lassen (Prüfer sieht keine Behauptung, die er nicht prüfen kann).

## Gestaltungsprüfung (25.11.2026)
Ablauf: Gestaltungs-Rundgang (`GestaltungRundgangUITests`) fotografiert alle Hauptbildschirme und Blätter hell, dunkel und mit größter Schrift (AX5): 87 Fotos auf dem 6,9-Zoll-iPhone, je 81 auf iPhone 17 und SE. Drei unabhängige Prüfer (Gesamteindruck, Pixel-Detail, Dunkel/große Schrift/Texte) + Zusammenfasser → 22 Änderungen. Umgesetzt von drei Agenten in getrennten Arbeitskopien, jeder mit eigenem Prüfer (Commits `dfd58ed`, `d7ab0a0`, `ec0d21e`), dann Nachbesserung nach eigener Sichtung der SE-Fotos (`5c5ab60` und folgende).

Umgesetzt (Auswahl): Kasse ruhiger (Betrag mittig, kein Leerstreifen, flache Detail-Karte, ausgeschalteter Hauptknopf grau statt blassgelb), große Schrift ohne Wortbrüche bei Beträgen/Chips/Auszahlungen/Gutscheinen, Knopf „Zahlungslink erstellen“ bei großer Schrift in der Liste statt über den Ziffern, Segmente werden bei großer Schrift zum Auswahl-Menü, Navigationstitel/Segmente in DM Sans, Konto-Zeilen mit einheitlicher Kante und Symbolen, Team-Seite klarer („Hinzufügen“ als Knopf), „Vertrag: Live“ → „Aktiv“, einheitliche Status-Chips („Bezahlt“, „Offen“, „Gültig“), Links ohne Kundennamen zeigen das Motiv, Theken-QR bleibt bei großer Schrift groß, iPhone SE: Ziffernblock ganz sichtbar (Monatszeile und Erklärzeile dort nur für VoiceOver bzw. unter Zahlungen).

Bewusst nicht: Klarna-Pflichtsatz nur einmal pro Seite (Nr. 12) – er bleibt direkt unter jedem Material mit „Raten*“. Tab-Symbole in Markenfarbe – iOS 26 zeichnet die Tab-Leiste selbst (Liquid Glass), Farben lassen sich dort nicht zuverlässig setzen.

Bekannte Grenze (ehrlich, nach unabhängiger Abnahme): Bei größter Bedienungshilfen-Schrift brachen auf iPhone 17 UND SE Wörter mitten im Wort um („Auszahlunge/n“, „Werbevide/o“, „Hauptadress/e“). Das ist ein Mangel, kein Randfall; in der Abnahme-Runde gezielt behoben (Schrift einzelner Zeilen auf AX2/AX3 gedeckelt), Stand siehe unten.

## Gestaltung Runde 2 und 3 (25.11.2026)
- **Runde 2** (3 frische Prüfer, iPhone 17 + SE): Noten 7 / 7,5 / 7 von 10. 14 Punkte, 13 umgesetzt (`3bf0257`): Auswahl wächst bei großer Schrift mit (Liste großer Knöpfe statt abgeschnittenem Menü), Kasse ohne Lücke bei großer Schrift und mit weichem Übergang auf dem SE, € bricht nie allein um, Saldo bündig, Umsatz ohne „,00“, „Erstellen“ oben im Blatt Gutschein verkaufen, feste Symbolspalte im Konto, Team einheitlich, kein doppelter Titel beim Code. Nicht gemacht: Suchfeld/Segment in Zahlungen an derselben Stelle halten (Umbau, kleiner Gewinn).
- **Runde 3** (erstmals echter Dunkelmodus, Nachprüfung Runde 2): Noten 8 / 8 / 7,5 von 10 – „Dunkelmodus wirklich dunkel und aus einem Guss“, „hell und dunkel bei normaler Schrift keine echten Fehler mehr“. 9 Punkte, 8 umgesetzt (`d6f029d`): kein Wortbruch in Auswahl und Konto-Navigationszeilen bei größter Schrift (KORREKTUR nach unabhängiger Abnahme: die Stripe-Statuszeilen brachen weiter mitten im Wort, das war nicht behoben – nachgebessert in der Abnahme-Runde), deckende Leiste im Code-Schritt, Segmente in Markenfarben (auch dunkel), Stripe-Häkchen einheitlich, Monatsumsatz ohne „,00“, kompakter Abstand in Zahlungen, „Wird geladen …“ ohne einsame Punkte. Nicht gemacht: eigenes Suchfeld in Zahlungen bei größter Schrift (System-Suchfeld, iOS zeichnet es).
- Fotos aller Bildschirme: hell, dunkel (seit Runde 3 per Startargument sicher dunkel) und größte Schrift, je ~85 auf iPhone 17 und SE.

## Unabhängige Abnahme (5 Prüfer, 26.11.2026) – Nachbesserung 27.11.2026
Urteil der Abnahme: „erst nachbessern“. Umgesetzt (Branch `claude/tattoofin-app-1-1-store`):
| Nr. | Befund | Stand |
|---|---|---|
| 1 | Absturz beim Antippen einer Mitteilung | **behoben** – Commit 4c4ff6b übernommen, dazu `willPresent` ebenfalls mit Abschluss-Rückruf auf dem Haupt-Thread (3ed9c95) |
| 2 | Review-Notiz beschreibt Werbevideo, Demo-Studio hat Klarna aus | **behoben (Text)** – README/Review-Notiz beschreibt die Karte „Klarna ist bei dir noch aus“; `klarnaAktiv` im Demo nur mit Domenics OK (Server) |
| 3 | QR-Codes in Store-Bildern auf localhost | **behoben** – QR-Ziel `https://tattoofin.de` (Debug-Startargument nur für Fotos), Prüfschritt im Render liest jeden QR (Apple Vision) und bricht bei localhost ab |
| 4 | €-Zeichen in Luckiest Guy | **behoben** – `GrosserBetrag`: € in DM Sans Bold, 70 %, Grundlinie (Kasse, Zahlung, Link-Blatt, Gutschein, Verkaufen, Saldo, Abo-Preis) |
| 5 | Stripe-Statuszeilen Wortbruch | **behoben** – AX2-Deckel (Unterseite StripeStatusView) |
| 6 | „Dein Werbevideo“ bricht auf dem SE | **behoben** – WerbeUeberschrift (AX1-Deckel, 2 Zeilen, verkleinern) |
| 7 | Team: rote Minus-Kreise | **behoben** – Entfernen per Wischen mit Rückfrage, „alle abmelden“ nur im Dialog |
| 8 | README/Review-Notiz alt | **behoben** – Build 4, Support /fragen/, Neu in 1.1, 1.0-Text gekennzeichnet |
| 9 | Aufkleber Bild 1 abgeschnitten | **behoben** – ganz im Bild, Statusleiste frei, „für neue Abonnenten“ |
| 10 | Bild 2 widersprüchlich | **behoben** – beide Handys aus einem Vorgang (150 € Anzahlung), Studio fertig eingerichtet; echtes Teilen-Blatt mit WhatsApp geht im Simulator nicht (kein WhatsApp), darum QR-Blatt desselben Links |
| 11 | Bild 1 = Bild 5 | **behoben** – Bild 5 mit echter iOS-Mitteilung (Text aus push.mjs, per `simctl push`) auf dem Startbildschirm; echte Sperre im kopflosen Simulator nicht auslösbar |
| 12 | „Sitzung 1 von 3“ neben Klarna | **behoben** – Beispielzahlung ohne Sitzungsangabe |
| 13 | Leeres Feld über dem Handy | **behoben** – Handys höher und größer |
| 14 | Zwei Umschalter in Zahlungen | **behoben** – Auszahlungen als Karte, Filter als Menü in der Leiste |
| 15 | Werbung-Tab | **behoben** – Karten mit „Speichern“ + 2 runden Knöpfen, Anleitung einmal oben, Sprungleiste ohne halben Chip |
| 16 | Konto zu lang | **behoben** – Stripe eine Zeile, Bereich „Hilfe“, Absatz gestrichen |
| 17 | Eingabefelder uneinheitlich | **behoben** – `tfTextfeld()` überall, Abschicken einheitlich |
| Sammelliste | Wortmarke Marine, Schlüsselwort Gutschein statt Termin, Impressum-Zeile, Einrichtung bei 8/8 weg, Betrag 52 pt, „+“ bei Gutscheinen weg, Anmeldung (Ausrichtung, Rechtliches bei Tastatur aus, SE-Figur kleiner), „Neuen Code schicken“ als Textlink, Verlauf über dem Kassen-Knopf, E-Mails mittig gekürzt, Rundgang „dunkel + größte Schrift“ | **behoben** |
| Sammelliste | Preis „49,90 €“ im Aufkleber | **bewusst nicht** – Apple-Regel 2.3.7 (keine Preise in Store-Bildern); stattdessen „für neue Abonnenten“ |

### Schlussprüfung 27.11.2026 (Barrierefreiheits-Audit nach den Team-Änderungen)
- Zahlungen, Karte „Auszahlungen“: Bei großer Schrift brach das Wort mitten durch („Auszahlun-gen“). Jetzt steht das Symbol bei Bedienungshilfe-Größen über dem Text, und das Wort bleibt einzeilig (notfalls kleiner).
- Zahlungen, Zeile ohne Kundennamen: „ohne Kundennam-en“ brach bei größter Schrift. Jetzt einzeilig und notfalls kleiner.
- Zahlungen, Kennzahlen: Das Audit meldete „Kontrast“ (Grau auf Weiß hat etwa 6:1). Ursache: Es maß, während der Bildschirm noch nachlud. Der Test wartet jetzt 4 s statt 2,5 s, die Farbe bleibt. Auf dem SE meldet das Audit die Kacheln trotzdem, auch mit Tinte statt Grau. Nachgerechnet sind es 6,8:1, und dieselbe Meldung kam schon vor den Team-Änderungen (damals lagen die Kacheln am unteren Rand und wurden deshalb übergangen). Die Kacheln sind jetzt eine benannte Ausnahme mit WARNUNG im Protokoll. Offen: Handprüfung mit dem Accessibility Inspector.
- Werbung, Überschriften („Dein Werbevideo“ …): Sie wachsen wieder mit der Schrift, bleiben aber einzeilig und werden notfalls kleiner. Kein Wortbruch, keine Schriftgrenze mehr.
- Test „So geht's“ im Konto: Er erwischte den gleichnamigen Knopf der Kasse. Jetzt ist die Suche eindeutig.
- Konto, Abschnitt „Dein Studio“: Der Kopf hat jetzt die eigene Farbe statt des System-Graus, weil der Kontrast knapp war.
- Ergebnis damals: DS-Rundgang (normal, dunkel, AX3, AX5) ohne Befund des Audits. **Korrektur 28.11.:** Das Audit erkennt Wortbrüche nicht; „Hauptadress/e“ u. a. standen weiter auf den AX5-Fotos. Seit Runde 3 prüft `scripts/wortbruch-pruefen.swift` die Fotos automatisch.

## Zweite unabhängige Abnahme (27.11.2026) – Nachbesserung

| Nr. | Befund | Stand |
|---|---|---|
| 1 (hoch) | Schmuckschrift in gemischter Schreibweise („AnmeLDen“) | behoben: `Ueberschrift`, `WerbeUeberschrift`, Studioname (Konto, Zahlungslink-Blatt), Wort hinter großen Beträgen und die gezeichneten Werbebilder (app-kit.js) stehen in Großbuchstaben. VoiceOver liest normal. |
| 2 | Werbetext ohne Bedingung/Folgepreis | behoben: „Neu-Abonnenten: 7 Tage gratis, danach 49,90 €/Monat …“ (161/170). Preis gegen die StoreKit-Datei geprüft (49,90 €, 1 Woche gratis). Ob der Preis dort stehen soll, entscheidet Domenic. |
| 3 | Beschreibung: Video/Beiträge ohne Bedingung | behoben: „… sobald Klarna in deinem Stripe-Konto an ist.“ |
| 4 | Review-Notiz ohne Klarna-Erklärung | **Korrektur Runde 4:** Klarna-Punkt behoben, aber der Prüfpunkt „Abo abgelaufen“ (von Apple am 16.11. verlangt) fehlte → Runde 4. Damals: eigener Punkt „Installments via Klarna“ im README |
| 5 | Bild 2: hinteres Handy abgeschnitten, „WhatsApp“ | behoben: neue Anordnung, Unterzeile „Betrag eintippen, Link teilen oder QR-Code zeigen. Fertig.“ Beide Handys zeigen „Anzahlung“. |
| 6 | Bild 1: Etikett verdeckt die Zeile „Art“ | behoben: Etikett in der freien Mitte der Zeile (render.mjs: Etikett-Position `tx`) |
| 7 | Bild 7 zeigt Adressenpflege | behoben: Hauptbild Kasse, angemeldet als Team-Adresse (neuer Test `testTeamKasse`), Team-Liste klein unten ohne Hinweis und Eingabefeld |
| 8 | Dunkel: gewähltes Segment unsichtbar | behoben: dunkel Gelb mit Blau, hell Blau mit Weiß |
| 9 | Kasse AX5: Ziffern erst nach zwei Scrollschritten | **nur teilweise** (Runde 3: Knopf und Ziffern lagen weiter unter der Tab-Leiste), neu in Runde 3 → siehe unten. Damals: Betrag, Ziffern, Knopf, danach Art/Schalter; ohne Monatszeile, ohne Lücke unter der Spanne |
| 10 | Rundgang überspringt Bildschirme ohne Meldung | behoben: `XCTFail("FEHLT: …")`, Scroll-Schleife; neu Stripe-Status und Geräte (der Test suchte „Geräte“, die Zeile heißt „Angemeldete Geräte“) |
| 11 | Gutscheine-Kopf überladen | behoben: Such-Knopf weg (vollständiger Code sucht sofort, sonst Tastatur „Suchen“), „Verkaufen“ als Text-Knopf in der Leiste, oben nur der Scan-Knopf |
| niedrig, war nicht behoben | Anmeldung Kopf mittig | behoben: Kopf linksbündig, mehr Abstand |
| niedrig, war nicht behoben | SE Kasse: Kartenkante über dem Knopf | **nicht behoben** (Runde 3: auf dem iPhone 17 weiter leere Kante sichtbar) → siehe unten |
| niedrig, war nicht behoben | SE Werbung: Chip angeschnitten | behoben: Chips brechen in zwei Reihen um |
| niedrig, war nicht behoben | Zwei Arten Eingabefelder | Regel benannt (TFListenStil.swift): freistehend `tfTextfeld()`, in gruppierten Listen Listenzeile nach iOS-Standard |
| niedrig | Navigationsleiste: Geistertext | **nicht behoben** (Runde 3: Text schien weiter durch; harte Kante allein reicht nicht) → siehe unten |
| niedrig | Stornieren | behoben: roter Textknopf statt Rahmen-Knopf |
| niedrig | Werbung „Beitrag:“, „Text ansehen“ | behoben: Präfix weg (Art steht als Chip), „Text ansehen“ mit Symbol |
| niedrig | Kennzahl-Kacheln mit Rand | behoben: ohne Rand. Beschriftung bleibt (Zeitraum gehört nur zu zwei der drei Kacheln) |
| niedrig | Filter-Symbol mit Kreis, Einstellungen-Unterzeile, „· Aktiv“ | Filter und Unterzeile behoben; „· Aktiv“ **nicht behoben** (AX5: „Monatlich · / Aktiv“) → siehe unten |
| niedrig | „So geht's“ als Leisten-Knopf, „Link kopieren“ rund, „Neuen Code schicken“ anheften, SE Blatt-Titel/Leistenknöpfe AX2, Leere-Zustände im Rundgang | offen (nächste Runde) |
| Kopfzeile Bild 1 | „Raten* für dein Studio“ | bleibt (Domenic) |

## Dritte Abnahme (28.11.2026) – Nachbesserung

Als behoben steht hier nur, was ein Foto zeigt. Die Fotos stammen aus dem Gestaltungs-Rundgang (`g-<gerät>/g-<lage>-<nr>-…png`, im Vorschau-Paket als Kontaktblätter).

| Nr. | Befund | Stand | Beweis |
|---|---|---|---|
| 1 (hoch) | Wortmarke auf gelben Store-Bildern verklumpt | **Korrektur Runde 4:** nicht verklumpt, aber zwei verschiedene Wortmarken (getippte Schrift auf Gelb, Logodatei auf Marine) → Runde 4. Damals: Schriftzug „TATTOOFIN“ in Luckiest, 76 px, Laufweite 0,03 em, Nachtblau | store-kontaktbogen.png, Bild 1, 3, 5, 7 |
| 2 | Text scheint unter der Titelleiste durch | behoben: deckende Leiste (`tfHarteKanteOben`: Hintergrund sichtbar + harte Kante) auf allen Listen-Bildschirmen | i17 g-hell-10-zahlungen-unten1, g-hell-27-konto-unten1; SE g-hell-13-zahlung-detail-unten1 |
| 3 | Kasse iPhone 17: leere Kartenkante über dem Knopf | **Korrektur Runde 4: nur iPhone 17 behoben, am SE (hell und dunkel) weiter Kante** → Runde 4. Damals: Knopf auf allen Größen fest unten, keine Mindesthöhe mehr | i17 g-hell-03-kasse |
| 4 | Kasse AX5: Knopf und Ziffern unter der Tab-Leiste | **Korrektur Runde 4: teilweise** (Knopf und Ziffern sichtbar, am SE der Betrag nach dem Tippen nicht) → Runde 4. Damals: über den Ziffern nur noch ein Fehlerhinweis, die Art als kompakte Zeile, der Knopf fest über der Tab-Leiste | i17 g-ax5-03-kasse; SE g-ax5-03-kasse, g-ax5-05-kasse-betrag |
| 5 | Wortbrüche bei AX5 + automatische Prüfung | behoben: neues `scripts/wortbruch-pruefen.swift` (Texterkennung über alle Rundgang-Fotos). Ergebnis i17 und SE: **0 Funde** (der alte Stand meldete u. a. Hauptadress/e, voraussichtlic/h, Abmel/…) | Protokoll Runde 3 |
| 6 | Geräte-Seite bei AX5 | behoben: Kopf untereinander, Chip „Dieses Gerät“ einzeilig, Knöpfe untereinander, Adresse bricht nur vor „@“ | SE g-ax5-34-geraete |
| 7 | Store-Text: Klarna-Bedingung unter den Pflichtsatz | behoben (store-texte-1-1.md) | – |
| 8 | Bild 6 Unterzeile | behoben: „Keine Provision pro Zahlung. Stripe zahlt direkt auf dein Bankkonto.“ | Bild 6 |
| 9 | Bilder 5, 6, 8 mit leeren Flächen | **Korrektur Runde 4: nicht behoben** (weiter leere Flächen) → Runde 4. Damals: größere Handys; Bild 5 mit vergrößerter Mitteilung, Bild 6 mit vergrößerter Betragskarte | Bild 5, 6, 8 |
| niedrig | Bild 2: Handy x≈580, Breite ≈640 | **Korrektur Runde 4: nicht behoben** (Rand rechts ~25 px) → Runde 4. Damals: 580/640 | Bild 2 |
| niedrig | Bild 1: Markierung „Mit Klarna“ | **neu gefunden und behoben**: Rahmen lag nach der neuen Kopfzeile „Zahlung“ zwischen zwei Zeilen und war leer; jetzt auf „Bezahlt mit · Klarna“ | Bild 1 |
| niedrig | Panorama-Band | entfernt | – |
| niedrig | Konto: Abmelde-Zeilen mit Symbolspalte | behoben | i17 g-hell-29-konto-unten3 |
| niedrig | Schmales Leerzeichen vor € | behoben (`GrosserBetrag`) | – |
| niedrig | Gutscheine SE: Symbol-Knopf | behoben: „+“ mit Beschriftung „Gutschein verkaufen“ für VoiceOver | SE g-hell-16-gutscheine |
| niedrig | Team: Fußsatz, „+ Adresse hinzufügen“ als Zeile, AX5 Adressen | behoben: Zeile am Ende der Liste, Eingabe im Dialog; Adressen brechen nur vor „@“ | SE g-ax5-33-team-unten1 |
| niedrig | Anmeldung: eine Hauptzeile, „Neuen Code schicken“ angeheftet | behoben: Kopf als eine Zeile (Figur + Wortmarke), Knopf über der Tastatur | SE g-hell-02-anmelden-code, g-ax5-02-anmelden-code |
| niedrig | Zahlungsdetail: einheitliche Abschnittsköpfe | behoben: „Zahlung“, „Kunde“, „Nachweise“ bzw. „Zahlungslink“ | SE g-hell-13-zahlung-detail-unten1 |
| niedrig | Zahlungen AX5: Suchfeld | behoben: Suchfeld immer sichtbar | i17 g-hell-10-zahlungen-unten1 |
| niedrig | E-Mail-Umbruch (U+200B) | **Korrektur Runde 4: nicht voll behoben** (Umbruch am Bindestrich „nordlicht- / tattoo.de“) → Runde 4. Damals: Umbruch nur vor „@“ und vor dem letzten Punkt | SE g-ax5-33-team-unten1 |
| niedrig | Konto AX5: „Monatlich · Aktiv“ | behoben: Paket und Stand untereinander in einer normalen Wertzeile | i17 g-ax5-26-konto |
| niedrig | Kasse AX5: Art als kompakte Zeile | behoben (Menü „Gesamtpreis“) | SE g-ax5-03-kasse |
| niedrig | „So geht's“ als Leisten-Knopf, „Link kopieren“ rund | behoben | i17 g-hell-03-kasse (Leisten-Knopf), g-hell-07-zahlungslink-blatt (rund) |
| niedrig | Bild 4 Scanner | **offen, Grund**: Der Simulator hat keine Kamera. Ein Scanner-Bild wäre nachgestellt. Darum bleibt das echte Gutschein-Detail. | – |
| niedrig | Geräte-Karte als Listenzeile mit Menü | **teilweise**: Knöpfe untereinander, Abmelden zusätzlich per Wischen; ein Menü gibt es nicht | SE g-ax5-34-geraete |
| niedrig | Leere Zustände im Rundgang | offen | – |

Nachtrag Apple-Audit Runde 3: Die neuen Deckelungen (Vertrags-Chip, Listenköpfe, E-Mail mit Zeilengrenze) meldete das Audit als „teilweise nicht änderbar“ bzw. „abgeschnitten“. Darum:
- Der Vertrags-Chip ist zu einer normalen Wertzeile geworden.
- Die E-Mail hat keine Zeilengrenze mehr.
- Listenköpfe werden nur noch gedeckelt, wenn ein Wort ab 11 Buchstaben vorkommt.

Danach ist der DS-Rundgang (normal, dunkel, AX3, AX5) auf beiden Geräten grün, und die Wortbruch-Prüfung findet weiter 0.

## Vierte Abnahme (28./29.11.2026) – Nachbesserung

Als behoben steht hier nur, was ein Foto zeigt oder eine Prüfung belegt. Fotos aus dem Gestaltungs-Rundgang (`g-<gerät>/g-<lage>-<nr>-…png`, im Vorschau-Paket als Kontaktblätter), Store-Bilder aus dem neuen Kontaktbogen.

| Nr. | Befund | Stand | Beweis |
|---|---|---|---|
| 1 | Review-Notiz ohne Konto „Abo abgelaufen“ | behoben: Punkt 3 in `AppStore/README.md` (Adresse, Code, gesperrte Kasse, setzt sich bei jeder Anmeldung zurück). Vor dem Einreichen in App Store Connect nachsehen, dass die Notiz für 1.1 so drinsteht | README.md |
| 2 | Kartenkante über dem Knopf am SE | behoben: „Kunde und Motiv“ ist nicht mehr im Scrollbereich. iPhone 17: feste Zeile über dem Knopf. SE: Symbol-Knopf links neben „Zahlungslink erstellen“ (sonst lag die unterste Ziffernreihe mit Einrichtungs-Zeile hinter der Zeile). Kein Verlauf mehr. Neue Pixelprüfung im Rundgang (Streifen über dem angehefteten Bereich muss einfarbig sein): 0 Funde, SE und iPhone 17, hell und dunkel | SE g-hell-03-kasse, g-dunkel-05-kasse-betrag; i17 g-hell-05-kasse-betrag; Log „KANTE“: leer |
| 3 | SE größte Schrift: Betrag nach dem Tippen weg | **Korrektur Runde 5: nur teilweise behoben** – Betrag stand oben, aber unter dem Mindestbetrag stand ein roter Fehler im angehefteten Kopf und schob die Ziffern hinter den Knopf → Runde 5 | SE g-ax5-05-kasse-betrag |
| 4 | Leere Flächen Bild 5, 6, 8 | behoben: Bild 5 Sperrbildschirm mit zwei Mitteilungen, Bild 6 Handy tiefer und Auszug breiter, Bild 8 Handy ab „NORDLICHT TATTOO“ | Kontaktbogen |
| 5 | Zwei Wortmarken | behoben: überall die Logodatei, auf Gelb in Marine eingefärbt | Kontaktbogen |
| 6 | Bild 7 belegt das Team nicht | behoben: Team-Adressen groß vorn, Kasse klein dahinter | 07-team |
| 7 | Bild 3 belegt die Zahlarten nicht | geändert: Kopfzeile „Jede Zahlung im Blick“ (eigene Wahl, Domenic entscheidet), Unterzeile „Du siehst sofort, was bezahlt ist.“, Zeile „Jonas Keller 1.200 € Bezahlt“ herausgezogen, Chips weg | 03-kunde-zahlt |
| 8 | Bild 4 wie gerahmter Screenshot | behoben: Kopf (150,00 € · Code · Gültig) und „Jetzt einlösen“ herausgezogen, neue Unterzeile | 04-gutscheine |
| 9 | Bild 5 Home-Bildschirm mit Apple-Apps | behoben: eigener Sperrbildschirm ohne App-Symbole, Mitteilungen in Semibold ohne Glanz (Texte wie die echten Mitteilungen) | 05-mitteilung |
| 10 | Mitteilungs-Schalter „an“ ohne iOS-Erlaubnis | behoben: Schalter aus und gesperrt, gespeicherter Wert bleibt; Geräteliste „In iOS nicht erlaubt“ | i17 g-hell-27-konto-unten1, g-hell-34-geraete |
| 11 | Bild 2 Rand rechts | behoben: Handys tiefer, vorderes auf x 560 | 02-zahlungslink |
| 12 | Umbrüche Unterzeilen | behoben: `text-wrap: balance`, „QR‑Code“ mit geschütztem Bindestrich, Bild 5 gekürzt | Kontaktbogen |
| 13 | Bild 6 Kante unter der Karte | **Korrektur Runde 5: nicht behoben** – Kachelkante schaute in beiden Größen rechts unter der Karte hervor → Runde 5 | 06-auszahlung |
| 14 | Store-Text Bild 2 | angeglichen; „WhatsApp“ im Bild entscheidet Domenic | store-texte-1-1.md |
| 15 | E-Mail bricht am Bindestrich | **Korrektur Runde 5: falsch behoben** – mit U+2011 brach die Adresse bei großer Schrift mitten im Wort („@nordlicht-t / attoo.de“); die Wortbruch-Prüfung kannte keine E-Mail-Zeilen → Runde 5 | SE g-ax5-31-team-unten1 |
| 16 | „kein doppelter Zahlungslink“ zu absolut | beides: drei Nachsehversuche (sofort, nach 1,5 s, nach 3 s) und Satz abgeschwächt („findet einen schon angelegten Zahlungslink wieder“) | KasseView `schonErstellt`, store-texte |
| 17 | `TFApiBase` auch im Release | behoben: nur in `#if DEBUG` | APIClient.swift |
| 18 | Auszahlungen | „erste Auszahlung …“ nur ohne angekommene Auszahlung: behoben. **Korrektur Runde 5:** Die Zeitangabe stand doppelt („in den nächsten Tagen“ in der Kachel, „am 01.12.“ in der Zeile); „nicht nachvollziehbar“ war falsch → Runde 5 | i17 `g-hell-14-auszahlungen.png` |
| 19 | Werbung: Überschriften-Stufen, „Übernehmen“ | **offen** (nach Aufwand zurückgestellt) | – |
| 20 | Kasse „Diesen Monat …“ | behoben auf allen Geräten (steht unter Zahlungen); Spanne und Gebühr auf einem festen Platz; freie Höhe jetzt über dem Betrag statt vor „Kunde und Motiv“ | i17 g-hell-03-kasse; UI-Test prüft „Diesen Monat“ fehlt |
| 21 | Anmeldung | behoben: nur noch „Neues Studio? Konto anlegen“, Überschrift in DM Sans | SE g-hell-01-anmelden |
| 22 | Rundgang: Doppelfotos, Leere Zustände | **offen** | – |
| 23 | Build-Nummer | offen für Domenic: Ist Build 4 schon hochgeladen, braucht der nächste Upload Build 5 | – |

Nebenbei gefunden und behoben: Der Satz „Gebühr des Zahlungsanbieters“ brach bei größter Schrift am iPhone 17 mitten im Wort („Zahlungsanbiete/rs“) → kurze Zeile heißt jetzt „Gebühr des Anbieters“.

Hinweise Runde 4 (ehrlich):
- **Kasse, freie Höhe:** gerechnet als Höhe der Kasse minus angeheftete Leiste unten minus Inhalt. Eine genauere Fassung nach Bildschirm-Positionen schob auf dem iPhone 17 den Ziffernblock hinter „Kunde und Motiv“ (Kanten-Test rot) und wurde verworfen. Rest: Auf dem iPhone 17 bleibt unter dem Ziffernblock ein schmaler Streifen frei, auf dem SE steht die freie Höhe unter statt über dem Betrag. Kanten-Test grün auf beiden.
- **E-Mail bei größter Schrift (iPhone 17):** Wegen des geschützten Bindestrichs (Punkt 15) bricht eine lange Adresse jetzt mitten im Wort statt am Bindestrich. Domenic entscheidet: so lassen oder bei Bedienungshilfe-Größen den Bindestrich-Umbruch wieder erlauben.
- **StoreKit-Test:** Auf frisch gelöschten Simulatoren hängt der Testkauf beim ersten Versuch (Umgebung, nicht App). Nach Neustart des Simulators grün (3/3 auf beiden Geräten).

## Fünfte Abnahme (29./30.11.2026) – Nachbesserung

| Nr. | Befund | Stand | Foto-Beleg |
|---|---|---|---|
| R5-1 | Bild 5: Sperrbildschirm ~320 px zu tief (margin-top fiel durch `.sperre`) | behoben: `.sperre` mit `display:flow-root` und `padding-top`; Statusleiste (Signal, WLAN, Akku; die Uhr ist die große Uhr); Mitteilungen im Bildschirm; Überschrift „Dein Handy sagt Bescheid.“ | `05-mitteilung.png` (6,9 und 6,5) |
| R5-2 | README Schritt 8/9 | behoben: `POST /api/admin/app-demo-abgelaufen` und `APP_REVIEW_ABGELAUFEN_EMAIL` mit Live-Prüfung | `AppStore/README.md` |
| R5-3 (alt 3) | SE AX5: roter Fehler im Kopf, Ziffern hinter dem Knopf | behoben: Kopf zeigt bei AX nur den Betrag; rot nur über 20.000 €, darunter grau und Knopf aus; am SE mit AX stehen Einrichtung und Art unter den Ziffern. Test `testGroessteSchriftZwischenstaende` prüft nach 2/25/250 alle 12 Tasten (SE und iPhone 17 grün). Rest: die graue Grenzen-Zeile beginnt unter dem Knopf und ist per Scrollen lesbar | `k-ax5-2`, `k-ax5-25`, `k-ax5-250` (SE) |
| R5-4 (alt 13) | Bild 6 Kachelkante | behoben: Kachel übermalt (inkl. Überschrift darunter), Handy höher, rechter Rand ~55 px | `06-auszahlung.png` (6,9 und 6,5) |
| R5-5 | Bild 4 Textreste um den Knopf | behoben: Bereich abgedeckt, gleichmäßiger Rand, Unterzeile „Code scannen, einlösen, fertig.“ | `04-gutscheine.png` |
| R5-6 (alt 15) | E-Mail bricht bei AX mitten im Wort | behoben: bei AX normaler Bindestrich (Umbruch nach „-“), Umbruchstelle vor „@“ und letztem „.“; Wortbruch-Prüfung kennt jetzt E-Mail-Zeilen (alte Fotos: 22 Funde, neue: 0) | Wortbruch i17 0, SE 0 |
| R5-7 (alt 18) | Auszahlungen: Zeitangabe doppelt | behoben: Kachel „Bald verfügbar“ ohne Zeitangabe, Datum nur in der Zeile. Ein Datum in der Kachel geht nicht ehrlich: Stripe liefert für das ausstehende Guthaben kein Datum | i17 `g-hell-14-auszahlungen.png` |
| R5-8 | Befunde 3, 13, 15, 18 | ehrlich korrigiert (oben im Abschnitt „Vierte Abnahme“) | – |

Hinweise Runde 5: Klarna-Demozahlung (`app-demo.mjs`) nicht angefasst (braucht OK). Build-Nummer unverändert (wartet auf Domenics Antwort zu Build 4). Kontaktblätter zum Zeigen ohne die 2 Fotos mit Debug-Abschnitt (Konto unten 3, hell/dunkel).

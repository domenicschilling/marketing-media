# App Store: Texte für Version 1.1 (de-DE), Stand 25.11.2026

Entwurf vom Team (Texter + strenger Prüfer, Werberecht + Apple-Regeln), nachgeschärft. **Erst nach Domenics OK in App Store Connect eintragen.**

| Feld | Text | Zeichen |
|---|---|---|
| Name | Tattoofin für Tattoo-Studios | 28/30 |
| Untertitel | Anzahlung, Klarna, Gutscheine | 29/30 |
| Werbetext | Neu-Abonnenten: 7 Tage gratis, danach 49,90 €/Monat. Zahlungslink per WhatsApp: Dein Kunde zahlt mit Karte, Apple Pay oder Klarna. Keine Provision von Tattoofin. | 161/170 |
| Schlüsselwörter | Tattoostudio,Tätowierer,Kasse,Zahlungslink,Ratenzahlung,Vorkasse,Kartenzahlung,No-Show,Gutschein,QR | 99/100 |

Warum „Raten*“ nicht im Namen/Untertitel steht: Zu „Raten*“ gehört direkt der Pflichtsatz mit Sternchen-Text und „Achtung! Kreditaufnahme kostet Geld.“ (Klarna-Regel, KlarnaTexte.swift). Name und Untertitel haben dafür keinen Platz. Darum steht „Raten*“ ganz oben in der Beschreibung und groß auf dem ersten Bild, jeweils mit Pflichtsatz.

Länder: Der Server nimmt heute nur deutsche Studios an (PLZ mit 5 Ziffern, Stripe-Konto fest „DE“, deutsche USt.). Darum sagt der Text „Deutschland“. Österreich/Schweiz erst nach einem Server-Umbau (Domenic entscheidet).

## Beschreibung (2782/4000)

```
Raten* für deine Kunden. Den Betrag bekommst du auf einmal. Achtung! Kreditaufnahme kostet Geld.
*Raten über Klarna, nach deren Bonitätsprüfung. Vertragspartner der Raten ist Klarna, nicht Tattoofin.
Klarna schaltest du einmal selbst in deinem Stripe-Konto ein; Stripe und Klarna prüfen dein Studio.

Tattoofin ist die Kasse für dein Tattoo-Studio am iPhone. Du tippst den Betrag ein und schickst den Link per WhatsApp. Dein Kunde zahlt am Handy mit Karte, Apple Pay, Google Pay oder Klarna. Den Vertrag mit Klarna schließt er selbst, nicht mit dir. Du finanzierst nichts vor.

WAS DU DAMIT MACHST
• Anzahlung per Link: Dein Kunde zahlt vor dem Termin an und bestätigt deine Bedingungen. Erst dann blockst du den Termin.
• Rest oder Gesamtpreis per Link. Oder dein Kunde scannt deinen Theken-QR und tippt den Betrag selbst ein.
• Gutscheine verkaufen: Dein Kunde bekommt Code und PDF per E-Mail. In der App scannst du den Code und löst den Gutschein ein. Gutscheine zahlt man mit Karte, Apple Pay oder Google Pay.
• Mitteilung aufs iPhone, sobald bezahlt ist.
• Zahlungen und Auszahlungen deines Stripe-Kontos auf einen Blick.
• Fertige Werbung mit deinem Studionamen: QR-Code für die Theke, dazu Video und Instagram-Beiträge, sobald Klarna in deinem Stripe-Konto an ist.
• Zugang für dein Team.

DEIN GELD
Das Geld deiner Kunden geht direkt auf dein eigenes Stripe-Konto. Stripe zahlt es auf dein Bankkonto aus. Die erste Auszahlung dauert laut Stripe meist 7 bis 14 Tage, danach kommt das Geld im Rhythmus deines Stripe-Kontos. Tattoofin nimmt keine Provision. Für jede Kundenzahlung fällt nur die Gebühr von Stripe an.
Sagt Klarna bei einem Kunden nein, zahlt er mit Karte, Apple Pay oder Google Pay.

FÜR WEN
Für Tattoo-Studios in Deutschland. Nur für Unternehmer.

SO FÄNGST DU AN
1. In der App „Konto anlegen“ tippen und dein Studio eintragen.
2. Abo starten. Berechtigte Apple-Accounts testen die ersten 7 Tage kostenlos.
3. Dein Stripe-Konto verbinden (Ausweis und IBAN bereithalten). Dann schickst du deinen ersten Link.

ABO „TATTOOFIN MONATLICH“
49,90 € im Monat inkl. MwSt. Neue Abonnenten mit berechtigtem Apple-Account zahlen die ersten 7 Tage nichts. Danach bucht Apple 49,90 € im Monat über deinen Apple-Account ab. Das Abo verlängert sich automatisch jeden Monat, wenn du es nicht mindestens 24 Stunden vor Ende des laufenden Zeitraums kündigst. Das gilt auch für die kostenlosen 7 Tage. Kündigen kannst du jederzeit in den Einstellungen deines Apple-Accounts unter „Abos“. Es gibt keine Mindestlaufzeit.

Nutzungsbedingungen (Apple-Standard-EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Vertrag: https://tattoofin.de/vertrag.html?app=1
Datenschutz: https://tattoofin.de/datenschutz.html#app
Impressum: https://tattoofin.de/impressum.html
```

## Neuerungen in 1.1

```
Neu in 1.1:
• Ruhigeres, klareres Design auf allen Bildschirmen, auch im Dunkelmodus und mit großer Schrift.
• Gutscheine zeigen ihren echten Wert, auch Aktions-Gutscheine mit Bonus.
• Nimmt dein Studio keine Anzahlung, bietet die Kasse sie auch nicht an.
• Fehlt die Adresse deiner Zahlseite, trägst du sie direkt in der App ein.
• Bricht das Netz beim Erstellen ab, findet die Kasse einen schon angelegten Zahlungslink wieder, statt einen zweiten anzulegen.
• Mitteilungen kommen auch nach dem Ab- und Anmelden zuverlässig.
• Gutschein verkaufen: „Erstellen“ jetzt oben rechts.
Dazu viele kleine Verbesserungen.
```

## Weitere Angaben
- Support-URL: https://tattoofin.de/fragen/ (Fragen-Seite mit WhatsApp-Knopf und info@tattoofin.de; ersetzt das Impressum)
- Marketing-URL: leer lassen (Apple 3.1.3, in der App kein Web-Preis)
- Bedienungshilfen (App Store Connect → App-Informationen → Barrierefreiheit): nur angeben, was geprüft ist – VoiceOver, Größerer Text (Dynamic Type), Dunkelmodus, Ausreichender Kontrast, Reduzierte Bewegung (siehe Prüfbericht)
- App-Datenschutz: „Fotos oder Videos“ entfernen (seit 1.1 kein Logo-Upload mehr)

## Bilder (6,9 Zoll 1320 × 2868 und 6,5 Zoll 1284 × 2778, Reihenfolge)
Gestaltet als Werbung: echtes iPhone mit echter App (lokaler Server, Beispielstudio „Nordlicht Tattoo“), App-Symbol + Schriftzug, Tattoofin-Gelb/Marineblau. Vorlage `werbebilder/render.mjs` + `bilder.json`, Rohaufnahmen `StoreWerbebilderUITests`.
1. **Raten\* für dein Studio** – Dein Kunde zahlt in Raten. Du bekommst den Betrag auf einmal. Stempel „7 Tage kostenlos testen“, Markierung „Mit Klarna“, Pflichtsatz als Fußzeile.
2. **Zahlungslink in Sekunden** – Betrag eintippen, Link teilen oder QR‑Code zeigen. Fertig. (Kasse + Link-Blatt mit QR; ob „WhatsApp“ zurück ins Bild kommt, entscheidet Domenic)
3. **Jede Zahlung im Blick** – Du siehst sofort, was bezahlt ist. Zeile „Jonas Keller · 1.200,00 € · Bezahlt“ vergrößert herausgezogen. (Bis Domenic über Klarna in der Demo entschieden hat: keine Zahlart-Chips, weil das Bild keine Zahlart zeigt; vorher „Karte, Apple Pay oder Raten*“)
4. **Gutscheine verkaufen & einlösen** – Gutschein verkauft: Code und PDF gehen per Mail raus. Einlösen mit einem Tipp. Gutschein-Kopf (150,00 € · Code · Gültig) und „Jetzt einlösen“ herausgezogen.
5. **Bezahlt? Dein iPhone sagt Bescheid.** – Mitteilung, sobald dein Kunde zahlt. Ruhiger Sperrbildschirm ohne fremde App-Symbole, zwei Mitteilungen mit den echten Server-Texten („Zahlung eingegangen · 1.200,00 € · Rückenstück“, „Auszahlung unterwegs · 1.130,00 € kommen voraussichtlich am 29.11. auf dein Konto.“).
6. **Aufs eigene Konto** – Keine Provision pro Zahlung. Stripe zahlt direkt auf dein Bankkonto. Kachel „Verfügbar / Kommt in den nächsten Tagen“ vergrößert herausgezogen.
7. **Dein Team kassiert mit** – Eigene Zugänge für deine Artists: Sie kassieren mit der App. Team-Adressen (2 von 5) groß vorne, die Kasse einer Team-Adresse klein dahinter.
8. **QR‑Code an die Theke** – Kunde scannt und zahlt selbst. Auch Anzahlungen. (Theken-QR im Vollbild, ab „Nordlicht Tattoo“)

Geprüft gegen den Code: Mitteilungstexte = `nachrichtZahlung` und `nachrichtAuszahlung` (push.mjs), Gutschein-Mail mit PDF-Anhang (`_lib/gutschein.mjs`), Zahlseite nimmt Anzahlungen an (pay.mjs, außer Studios ohne Anzahlung), Team-Adressen können kassieren (TeamView-Text), keine Provision gilt für Apple-Abo-Studios (alle App-Neukunden). Keine Bewertungen, keine Zahlen außer Beispielbeträgen.

# Protokoll Wochenpreis (28.12.2026)

**Getestet wurde mit dem eingebauten Stripe-Nachbau (`netlify/functions/_lib/stripe-sim.mjs`), nicht gegen das echte Stripe. Kein echter Schlüssel, keine echte Zahlung, keine echte Mail.**

Erst mit echtem Stripe (Testmodus) prüfbar:
- echte Wochen-Periode und Rechnungsdatum (der Nachbau lässt keine Zeit vergehen, er schiebt das Periodenende je bezahlter Rechnung um 7 Tage)
- Steuerberechnung 966 + 184 = 1150 mit dem echten Steuersatz-Objekt (exklusiv, 19 %)
- Stripe-Rechnungs- und Belegmails (bleiben wie heute eingestellt)
- Smart Retries / Mahnlauf bei Fehlschlag (Wiederholungen innerhalb einer Woche)
- Webhook-Reihenfolge (invoice.paid, customer.subscription.updated/deleted, checkout.session.completed)
- Kündigung zum Periodenende im Stripe-Kundenportal (Einstellung im Dashboard: „am Ende des Abrechnungszeitraums“)
- Klarna-/Karte-Verhalten bei Wochenabbuchung; ob das Kundenportal SEPA als Zahlungsmittel anbietet (Kundenportal-Einstellung im Dashboard, im Code nicht steuerbar)

## Entscheidung

Neue Verträge: 11,50 € pro Woche inkl. MwSt. (9,66 € netto + 1,84 € USt.), wöchentlich abgebucht, zum Ende jeder Woche kündbar. Rund 50 € im Monat (11,50 × 52 ÷ 12 = 49,83 €).
Bestand (Datensatz ohne Feld `intervall`) bleibt beim Monat mit seinem `monatNetto` (4193 / 49,90 €), auch beim Nachtragen der Karte und beim Neustart nach der Sperre.
iPhone-App (Apple) bleibt 49,90 € im Monat. Rückweg: `ABO_INTERVALL=monat`.
Wochen-Abos nur mit Karte (Apple Pay / Google Pay laufen als Karte), kein SEPA: Kasse mit `payment_method_types: ["card"]` (Anmeldung, Gratismonat-Weiter, Neustart; Karte nachtragen war schon „card“). Bestand: wie bisher alles außer Klarna.
Rechnungen im Studio-Bereich: über das Stripe-Kundenportal (`netlify/functions/portal.mjs` → `/billing_portal/sessions`, gab es schon, Studio-Bereich „Konto“).

## Test `npm run test:wochenpreis` (dev/wochenpreis-test.mjs)

Ergebnis: siehe unten „Läufe“.

| Schritt | Geprüft |
|---|---|
| 1 Neue Anmeldung ohne Karte | /api/config Woche 966, Vertrag 2026-12i; Kasse nur Karte, 966 netto/Woche, 7 Tage Test, heute 0 €; Studio `intervall: woche`, `wocheNetto: 966`; Abo trialing 1150 brutto; Mail und Studio-Bereich „11,50 € pro Woche … rund 50 € im Monat“; Admin „Wöchentlich, 11,50 €/Woche“ |
| 2 Karte hinterlegen | Setup-Kasse nur Karte, Text 11,50 € pro Woche; Karte am Abo; Mail + Admin-Mail „Paket Wöchentlich“ |
| 3 Testende | erste Rechnung 1150, nächste Abbuchung 7 Tage später; Mail „Dein Paket Wöchentlich läuft“ mit „erste Wochenzahlung über 11,50 €“ |
| 4 Zweite Woche | Rechnung 1150, Periode +7 Tage |
| 5 Karte abgelehnt | past_due → Sperre (403), Mail nennt 11,50 €; bezahlt → frei |
| 6 Kündigung | cancel_at_period_end, Ende = Periodenende des Wochen-Abos; Ende erreicht → beendet, keine neuen Zahlungslinks |
| 7 Bestand | alter Datensatz (wie vor dem 28.12. angelegt): Karte nachtragen → 49,90 €/Monat, Neustart nach Sperre → 4193/Monat, Kasse wie bisher; Wochen-Studio-Neustart → 966/Woche, nur Karte |
| 8 Rückweg | `ABO_INTERVALL=monat` → Konfiguration Monat, Kasse 4193/Monat, Mail 49,90 € |

## Läufe

Stand 28.12.2026, Worktree `~/mm-tf-woche`, Branch `claude/tattoofin-woche` (Basis LIVE 49cc2acc):

| Suite | Ergebnis |
|---|---|
| `npm run test:wochenpreis` | 36 bestanden, 0 fehlgeschlagen |
| `npm test` (e2e) | 412 bestanden, 0 fehlgeschlagen |
| `npm run test:gratismonat` | 60 ok, 0 Fehler (Weitermachen nach dem Gratismonat jetzt Woche, nur Karte) |
| `node dev/studio-wechsel.mjs` | 48 bestanden, 0 fehlgeschlagen |
| `node dev/app-api.mjs` | 461 bestanden, 1 fehlgeschlagen: Abbruch ganz am Ende, weil `tattoofin/ios/…/APIClient.swift` in diesem Teil-Checkout fehlt (Umgebung, nicht der Wochenpreis; die letzten Swift-Text-Prüfungen liefen darum nicht) |
| `npm run test:betrieb` | 468 ok, 4 Fehler = die 4 bekannten datumsabhängigen (Druckvorlagen, Hero tv-d 390/1440, Admin „Abgebrochen“), keine neuen |

Hinweis `test:betrieb`: Der Lauf setzt jetzt `ABO_INTERVALL=monat`, prüft seine Abläufe (Sperre, Testwoche, Neustart, Kündigung) also mit der Monats-Abrechnung wie bei allen Bestandsstudios und zugleich den Rückweg. Seiten und Vertrag prüft er mit 11,50 € pro Woche (Fassung 2026-12i). Der Wochen-Ablauf steht in `test:wochenpreis`.
Handy-Bilder 390×844: `~/Marketing-Maschine/content/tattoofin/zeigen-2026-12-28-woche/` (Werkzeug `dev/wochenpreis-bilder.mjs`).

## Neue Vertragsstellen (wörtlich)

Preise sind eingesetzt, wie die Seite sie zeigt (Platzhalter data-cfg). Die App-Fassung (§ 13, Apple) ist unverändert. Archiv der alten Fassung: /vertrag-2026-12h.html.

**Alt (2026-12h):** Online-Fassung, Version [vertragVersion]. Der Vertrag kommt durch die Online-Bestellung zustande: Kundendaten werden dort angegeben, die Zahlung läuft über Stripe. Eine Bestätigung mit allen Angaben kommt per E-Mail.

**Neu (2026-12i):** Online-Fassung, Version [vertragVersion] vom 28.12.2026, gilt ab Freischaltung. Der Vertrag kommt durch die Online-Bestellung zustande: Kundendaten werden dort angegeben, die Zahlung läuft über Stripe. Eine Bestätigung mit allen Angaben kommt per E-Mail.

---

**Alt (2026-12h):** Der Kunde zahlt eine monatliche Vergütung in Höhe von 41,93 € netto zzgl. Umsatzsteuer (bei 19 % Umsatzsteuer 49,90 €) je Abrechnungsmonat, soweit in der Bestellung kein abweichender Preis ausgewiesen ist. Der erste Abrechnungsmonat beginnt mit Vertragsschluss; jeder weitere beginnt am entsprechenden Tag des Folgemonats. Die Vergütung ist jeweils zu Beginn des Abrechnungsmonats im Voraus fällig und wird über Stripe von dem hinterlegten Zahlungsmittel eingezogen; der Kunde erhält jeweils eine Rechnung mit ausgewiesener Umsatzsteuer per E-Mail. Damit sind Einrichtung, Studio Kit, Studio-Portal, Setup-Support und Betreuung abgegolten. Eine Einrichtungsgebühr oder Provision fällt nicht an; der Kunde trägt lediglich die Gebühren der Zahlungsanbieter nach § 3 Abs. 2. Gezahlte Monatsbeträge werden bei Kündigung nicht anteilig erstattet. Mit der Einrichtung beginnt der Anbieter nach Eingang des ersten Monatsbetrags.

**Neu (2026-12i):** Der Kunde zahlt eine wöchentliche Vergütung in Höhe von 9,66 € netto zzgl. Umsatzsteuer (bei 19 % Umsatzsteuer 11,50 €) je Abrechnungswoche, soweit in der Bestellung kein abweichender Preis ausgewiesen ist. Die erste Abrechnungswoche beginnt mit Vertragsschluss; jede weitere beginnt sieben Tage später. Die Vergütung ist jeweils zu Beginn der Abrechnungswoche im Voraus fällig und wird wöchentlich über Stripe von dem hinterlegten Zahlungsmittel eingezogen; der Kunde erhält jeweils eine Rechnung mit ausgewiesener Umsatzsteuer (Bereitstellung nach Abs. 7). Damit sind Einrichtung, Studio Kit, Studio-Portal, Setup-Support und Betreuung abgegolten. Eine Einrichtungsgebühr oder Provision fällt nicht an; der Kunde trägt lediglich die Gebühren der Zahlungsanbieter nach § 3 Abs. 2. Gezahlte Wochenbeträge werden bei Kündigung nicht anteilig erstattet. Mit der Einrichtung beginnt der Anbieter nach Eingang des ersten Wochenbetrags.

---

**Alt (2026-12h):** Soweit eine Rechnung nicht über Stripe (z. B. per Karte) eingezogen wird, ist sie innerhalb von 7 Tagen nach Rechnungsdatum ohne Abzug zahlbar. Kosten einer vom Kunden verschuldeten Rücklastschrift oder Rückbelastung des Monatsbetrags trägt der Kunde.

**Neu (2026-12i):** Soweit eine Rechnung nicht über Stripe (z. B. per Karte) eingezogen wird, ist sie innerhalb von 7 Tagen nach Rechnungsdatum ohne Abzug zahlbar. Kosten einer vom Kunden verschuldeten Rücklastschrift oder Rückbelastung des Wochenbetrags trägt der Kunde.

---

**Alt (2026-12h):** Bleibt eine fällige Zahlung der monatlichen Vergütung aus (zum Beispiel, weil die Abbuchung fehlschlägt), darf der Anbieter die Nutzung der Tattoofin-Software (Studio-Portal und Tattoofin-App) und die Annahme neuer Zahlungen über die Software (Zahlungslinks, Zahlseite, Theken-QR-Code und Gutschein-Verkauf) sofort vorübergehend sperren. Der Anbieter informiert den Kunden darüber in Textform. Die Sperre endet von selbst, sobald die offene Zahlung eingegangen ist und das Abonnement weiterläuft. Wurde das Abonnement wegen Nichtzahlung beendet, schaltet der Anbieter den Zugang nach Klärung wieder frei. Die Zahlungspflichten bleiben bestehen. Auch während der Sperre bleiben möglich: Auszahlungen für bereits abgewickelte Zahlungen, Erstattungen an Endkunden, das Bezahlen offener Rechnungen und die Kündigung.

**Neu (2026-12i):** Bleibt eine fällige Zahlung der Vergütung aus (zum Beispiel, weil die Abbuchung fehlschlägt), darf der Anbieter die Nutzung der Tattoofin-Software (Studio-Portal und Tattoofin-App) und die Annahme neuer Zahlungen über die Software (Zahlungslinks, Zahlseite, Theken-QR-Code und Gutschein-Verkauf) sofort vorübergehend sperren. Der Anbieter informiert den Kunden darüber in Textform. Die Sperre endet von selbst, sobald die offene Zahlung eingegangen ist und das Abonnement weiterläuft. Wurde das Abonnement wegen Nichtzahlung beendet, schaltet der Anbieter den Zugang nach Klärung wieder frei. Die Zahlungspflichten bleiben bestehen. Auch während der Sperre bleiben möglich: Auszahlungen für bereits abgewickelte Zahlungen, Erstattungen an Endkunden, das Bezahlen offener Rechnungen und die Kündigung.

---

**Alt (2026-12h):** Der Anbieter kann die monatliche Vergütung mit einer Ankündigungsfrist von sechs Wochen in Textform anpassen. Der Kunde kann in diesem Fall den Vertrag bis zum Inkrafttreten der Änderung mit Wirkung zu diesem Zeitpunkt kündigen; auf dieses Kündigungsrecht weist der Anbieter in der Ankündigung hin. Kündigt der Kunde, gelten bis zum Vertragsende die bisherigen Preise. Die Anpassung gilt nicht für Abrechnungsmonate vor ihrem Inkrafttreten.

**Neu (2026-12i):** Der Anbieter kann die Vergütung mit einer Ankündigungsfrist von sechs Wochen in Textform anpassen. Der Kunde kann in diesem Fall den Vertrag bis zum Inkrafttreten der Änderung mit Wirkung zu diesem Zeitpunkt kündigen; auf dieses Kündigungsrecht weist der Anbieter in der Ankündigung hin. Kündigt der Kunde, gelten bis zum Vertragsende die bisherigen Preise. Die Anpassung gilt nicht für Abrechnungszeiträume vor ihrem Inkrafttreten.

---

**Alt (2026-12h):** Testzeitraum: Wird in der Online-Bestellung ein Testzeitraum angezeigt (zum Beispiel „1 Woche testen“ für 7 Tage), ist die Nutzung in diesem Zeitraum unentgeltlich. Ein Zahlungsmittel ist für den Testzeitraum nicht nötig. Möchte der Kunde nach dem Testzeitraum weitermachen, hinterlegt er vor dessen Ablauf ein Zahlungsmittel über Stripe; ohne Zahlungsmittel endet der Vertrag mit Ablauf des Testzeitraums ohne Kosten. Abweichend von Abs. 1 beginnt der erste Abrechnungsmonat mit Ablauf des Testzeitraums; zu diesem Zeitpunkt wird der erste Monatsbetrag von dem dann hinterlegten Zahlungsmittel eingezogen, und mit der Einrichtung beginnt der Anbieter bereits im Testzeitraum. Kündigt der Kunde vor Ablauf des Testzeitraums in Textform oder über das Studio-Portal, endet der Vertrag mit Ablauf des Testzeitraums, ohne dass eine Vergütung anfällt. Der Anbieter erinnert den Kunden etwa zwei Tage vor Ablauf des Testzeitraums per E-Mail. Ein Testzeitraum wird je Kunde nur einmal gewährt.

**Neu (2026-12i):** Testzeitraum: Wird in der Online-Bestellung ein Testzeitraum angezeigt (zum Beispiel „1 Woche testen“ für 7 Tage), ist die Nutzung in diesem Zeitraum unentgeltlich. Ein Zahlungsmittel ist für den Testzeitraum nicht nötig. Möchte der Kunde nach dem Testzeitraum weitermachen, hinterlegt er vor dessen Ablauf ein Zahlungsmittel über Stripe; ohne Zahlungsmittel endet der Vertrag mit Ablauf des Testzeitraums ohne Kosten. Abweichend von Abs. 1 beginnt die erste Abrechnungswoche mit Ablauf des Testzeitraums; zu diesem Zeitpunkt wird der erste Wochenbetrag von dem dann hinterlegten Zahlungsmittel eingezogen, und mit der Einrichtung beginnt der Anbieter bereits im Testzeitraum. Kündigt der Kunde vor Ablauf des Testzeitraums in Textform oder über das Studio-Portal, endet der Vertrag mit Ablauf des Testzeitraums, ohne dass eine Vergütung anfällt. Der Anbieter erinnert den Kunden etwa zwei Tage vor Ablauf des Testzeitraums per E-Mail. Ein Testzeitraum wird je Kunde nur einmal gewährt.

---

**Alt (2026-12h):** (neu, gab es vorher nicht)

**Neu (2026-12i):** Bestandsverträge: Für Verträge, die vor dieser Fassung mit einer monatlichen Vergütung geschlossen wurden, gelten deren Vergütung, Abrechnungsmonat und Kündigungsfrist unverändert weiter. Das gilt auch, wenn der Kunde dort nach dem Testzeitraum ein Zahlungsmittel hinterlegt oder mit Zahlungsmittel weitermacht.

---

**Alt (2026-12h):** (neu, gab es vorher nicht)

**Neu (2026-12i):** Rechnungen: Die Rechnungen werden elektronisch (PDF) im Kundenkonto bereitgestellt; der Kunde ist damit einverstanden.

---

**Alt (2026-12h):** Es gibt keine Mindestlaufzeit. Der Kunde kann den Vertrag jederzeit zum Ende des laufenden Abrechnungsmonats in Textform oder über das Studio-Portal kündigen. Für Kündigungen im Testzeitraum gilt § 5 Abs. 5. Der Anbieter kann mit einer Frist von drei Monaten zum Ende eines Abrechnungsmonats kündigen.

**Neu (2026-12i):** Es gibt keine Mindestlaufzeit. Der Kunde kann den Vertrag jederzeit zum Ende der laufenden Abrechnungswoche in Textform oder über das Studio-Portal kündigen. Für Kündigungen im Testzeitraum gilt § 5 Abs. 5. Der Anbieter kann mit einer Frist von drei Monaten zum Ende einer Abrechnungswoche kündigen.

---

**Alt (2026-12h):** Keine Inbetriebnahme: Lehnt Stripe die Eröffnung oder Verbindung des Kontos des Kunden endgültig ab, sodass eine Inbetriebnahme nicht möglich ist, kann jede Partei den Vertrag mit sofortiger Wirkung kündigen. Der Anbieter erstattet in diesem Fall die gezahlten Monatsbeträge vollständig, es sei denn, die Ablehnung beruht auf unzutreffenden Angaben oder einer Pflichtverletzung des Kunden.

**Neu (2026-12i):** Keine Inbetriebnahme: Lehnt Stripe die Eröffnung oder Verbindung des Kontos des Kunden endgültig ab, sodass eine Inbetriebnahme nicht möglich ist, kann jede Partei den Vertrag mit sofortiger Wirkung kündigen. Der Anbieter erstattet in diesem Fall die gezahlten Wochenbeträge vollständig, es sei denn, die Ablehnung beruht auf unzutreffenden Angaben oder einer Pflichtverletzung des Kunden.

---

**Alt (2026-12h):** 41,93 € netto zzgl. USt. (49,90 € inkl. USt.) je Abrechnungsmonat, soweit in der Bestellung kein abweichender Preis ausgewiesen ist, im Voraus per Stripe eingezogen; keine Einrichtungsgebühr, keine Provision; Gebühren der Zahlungsanbieter trägt der Kunde; keine Mindestlaufzeit, kündbar zum Ende des laufenden Abrechnungsmonats; bei angezeigtem Testzeitraum (z. B. 7 Tage) erste Abbuchung erst nach dessen Ablauf, Kündigung im Testzeitraum ohne Kosten

**Neu (2026-12i):** 9,66 € netto zzgl. USt. (11,50 € inkl. USt.) je Abrechnungswoche, soweit in der Bestellung kein abweichender Preis ausgewiesen ist, wöchentlich im Voraus per Stripe eingezogen; keine Einrichtungsgebühr, keine Provision; Gebühren der Zahlungsanbieter trägt der Kunde; keine Mindestlaufzeit, kündbar zum Ende der laufenden Abrechnungswoche; Bestandsverträge mit Monatspreis unverändert (§ 5 Abs. 6); bei angezeigtem Testzeitraum (z. B. 7 Tage) erste Abbuchung erst nach dessen Ablauf, Kündigung im Testzeitraum ohne Kosten

---

**Alt (2026-12h):** [marke] · [firma] · Vertrag „[produkt]“ · Fassung 2026-12h

**Neu (2026-12i):** [marke] · [firma] · Vertrag „[produkt]“ · Fassung 2026-12i

---

**Zustimmungssatz am Knopf (/start, unverändert, kein Häkchen):** „Mit Klick auf den Knopf meldest du dein Studio als Unternehmer an (weniger als 250 Mitarbeitende) und akzeptierst den Vertrag und den AVV.“ Die Zustimmung zur elektronischen Rechnung (§ 5 Abs. 7, § 14 UStG) ist Teil des Vertrags und wird mit diesem Knopf erklärt.

**Zustimmungssatz bei Einladung (unverändert):** „Mit Klick auf den Knopf meldest du dein Studio als Unternehmer an (weniger als 250 Mitarbeitende) und akzeptierst den Vertrag, den AVV und die Sondervereinbarung oben.“


---

**Sondervereinbarung bei Einladung mit Gratismonat (Beispiel-Datum 28.01.2027)**

**Alt (gratismonat-v2: Sondervereinbarung zu deiner Einladung (gilt vor § 5 des Vertrags): Tattoofin ist für dein Studio kostenlos bis einschließlich 28.01.2027. Du hinterlegst dafür kein Zahlungsmittel. Die Gebühren von Stripe für die Zahlungen deiner Kunden zahlst du auch im Gratismonat selbst, direkt an Stripe. Die kostenlose Nutzung endet automatisch, ohne dass du kündigen musst, und Tattoofin berechnet dir dafür nichts. Danach kannst du keine neuen Zahlungen mehr annehmen (Zahlungslinks, Zahlseite, QR-Code und Gutschein-Verkauf). Einloggen, Auszahlungen, Erstattungen und das Einlösen schon verkaufter Gutscheine bleiben möglich. Weiter geht es nur, wenn du selbst bestellst: Paket Monatlich zu 49,90 € im Monat inkl. MwSt., monatlich kündbar. Bestellst du schon im Gratismonat, zahlst du den ersten Monat erst nach dem Gratismonat.)**

**Neu (gratismonat-v3: Sondervereinbarung zu deiner Einladung (gilt vor § 5 des Vertrags): Tattoofin ist für dein Studio kostenlos bis einschließlich 28.01.2027. Du hinterlegst dafür kein Zahlungsmittel. Die Gebühren von Stripe für die Zahlungen deiner Kunden zahlst du auch im Gratismonat selbst, direkt an Stripe. Die kostenlose Nutzung endet automatisch, ohne dass du kündigen musst, und Tattoofin berechnet dir dafür nichts. Danach kannst du keine neuen Zahlungen mehr annehmen (Zahlungslinks, Zahlseite, QR-Code und Gutschein-Verkauf). Einloggen, Auszahlungen, Erstattungen und das Einlösen schon verkaufter Gutscheine bleiben möglich. Weiter geht es nur, wenn du selbst bestellst: Paket Wöchentlich zu 11,50 € pro Woche inkl. MwSt., rund 50 € im Monat, wöchentlich abgebucht und zum Ende jeder Woche kündbar. Bestellst du schon im Gratismonat, zahlst du die erste Woche erst nach dem Gratismonat.)**

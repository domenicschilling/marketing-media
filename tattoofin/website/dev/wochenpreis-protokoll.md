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
iPhone-App (Apple) bleibt 49,90 € im Monat.
Gratismonat-Einladungen: Wer die Einladung mit Sondervereinbarung **v2** angenommen hat (Text „49,90 € im Monat, monatlich kündbar“), macht beim Weitermachen im **Monat** weiter (4193 netto, Zahlarten wie bisher). Nur Einladungen mit **v3** (ab dem Wochenpreis) gehen in die Woche. Gilt für Weiter-Kasse, Abschluss, Erinnerungs-Mail, Paket-Text und Gratis-Karte im Studio-Bereich.
Vertragsfassung je tatsächlichem Abo-Intervall (`vertragFuer`): Woche → 2026-12i und /vertrag.html, Monat → 2026-12h und /vertrag-2026-12h.html (Anmeldung, Gratismonat „weiter“ inkl. Kassen-Text, Bestandsangebot). Neustart und Karte nachtragen ändern die Fassung nicht. App-Anmeldung (Apple) speichert die aktuelle Fassung, deren App-Ansicht Monat/Apple zeigt. Mail-Link: Fassung 2026-12h → Archiv, alle anderen wie vor dem Umbau /vertrag.html.
Rückweg nur für neue Bestellungen: `ABO_INTERVALL=monat` → Kasse Monat, gespeicherte Fassung **2026-12h**, Zustimmung und Vertrags-Links auf `/vertrag-2026-12h.html`. Die Seiten (Startseite, /preis, /studios-raten, Vertrag) zeigen dann aber weiter 11,50 € pro Woche, und die Archivseite trägt den roten Archiv-Hinweis. **Vollständiger Rückweg = alter Deploy 6b2edb43** (siehe unten „Rücksprung“).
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
| 8 Rückweg | `ABO_INTERVALL=monat` → Konfiguration Monat, Kasse 4193/Monat, Mail 49,90 € ; Vertragsfassung 2026-12h gespeichert, Link `/vertrag-2026-12h.html` |
| 9 Kündigung ohne Stripe | Ersatz-Ende = Ende der laufenden Abo-Woche (Beginn = Testende/Vertragsschluss + volle Wochen, sonst heute + 7 Tage), Monat weiter Monatsende; Simulator-Schalter `/mock/kuendigen-fehler`: Stripe lehnt Kündigen ab → Ende = Periodenende der Woche (≤ 7 Tage), Admin-Warnung |
| 10 Altdatensatz ohne Preis | Studio-Bereich zeigt wie Admin/Mails 58,31 € im Monat (49,00 € netto), nicht 49,90 € |
| Gratismonat v2 (`test:gratismonat`) | Erinnerungs-Mail, Gratis-Karte und Weiter-Kasse 49,90 €/Monat (4193, alles außer Klarna), Datensatz danach Monat; v3 → Woche |

## Läufe

Stand 28.12.2026 (nach der Prüfung, 2. Runde), Worktree `~/mm-tf-woche`, Branch `claude/tattoofin-woche` (Basis LIVE 49cc2acc):

| Suite | Ergebnis |
|---|---|
| `npm run test:wochenpreis` | 46 bestanden, 0 fehlgeschlagen (neu: Rückweg-Fassung 2026-12h, Kündigung ohne Stripe inkl. Neustart, Altdatensatz ohne Preis) |
| `npm test` (e2e) | 413 bestanden, 0 fehlgeschlagen |
| `npm run test:gratismonat` | 69 ok, 0 Fehler (neu: Einladung v2 bleibt Monat mit Fassung 2026-12h, v3 im Rückweg bleibt Woche mit 2026-12i, Mail-Link je Fassung) |
| `node dev/studio-wechsel.mjs` | 48 bestanden, 0 fehlgeschlagen |
| `node dev/app-api.mjs` | 462 bestanden, 0 fehlgeschlagen |
| `npm run test:betrieb` | 468 ok, 4 Fehler = die 4 bekannten datumsabhängigen (Druckvorlagen, Hero tv-d 390/1440, Admin „Abgebrochen“), keine neuen |

Hinweis `test:betrieb`: Der Lauf setzt jetzt `ABO_INTERVALL=monat`, prüft seine Abläufe (Sperre, Testwoche, Neustart, Kündigung) also mit der Monats-Abrechnung wie bei allen Bestandsstudios und zugleich den Rückweg (neue Verträge dort Fassung 2026-12h). Seiten und Vertrag prüft er mit 11,50 € pro Woche (Fassung 2026-12i). Der Wochen-Ablauf steht in `test:wochenpreis`.
Handy-Bilder 390×844: `~/Marketing-Maschine/content/tattoofin/zeigen-2026-12-28-woche/` (Werkzeug `dev/wochenpreis-bilder.mjs`).

## Neue Vertragsstellen (wörtlich)

Preise sind eingesetzt, wie die Seite sie zeigt (Platzhalter data-cfg). Die App-Fassung (§ 13, Apple) ist unverändert. Unten steht die Web-Fassung. In der App-Ansicht (`/vertrag.html?app=1`) bleibt es beim Monat über Apple: dort steht in § 5 Abs. 4 „Rückbelastung des Monatsbetrags“, in § 7 Abs. 2 „zum Ende des laufenden Abrechnungsmonats … (beim Abschluss über die Tattoofin-App gilt § 13) … zum Ende eines Abrechnungsmonats“ und in § 7 Abs. 4 „die gezahlten Monatsbeträge“ (je `data-nur-app`, Web-Wortlaut je `data-nur-web`). Archiv der alten Fassung: /vertrag-2026-12h.html.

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

## Rücksprung auf den alten Deploy 6b2edb43

Geprüft im alten Code (`git show 49cc2acc:tattoofin/website/…`). Ein Wochen-Studio hat `intervall: "woche"`, `wocheNetto: 966`, `monatNetto: null` und ein Stripe-Abo mit Preis 966 netto pro Woche. Der alte Code kennt `intervall` und `wocheNetto` nicht.

| Bereich | Was passiert nach dem Rücksprung |
|---|---|
| Stripe | bucht weiter **11,50 € pro Woche** ab. Preis und Intervall stehen im Stripe-Abo, nicht im Code |
| Studio-Bereich / App „Dein Paket“ | `TF.monatPreis(s.monatNetto \|\| 4900)` → **„58,31 € im Monat inkl. MwSt. (49,00 € netto)“**, falsch |
| Testwoche-Karte (Studio-Bereich) | `monatNetto \|\| CFG.monatNetto` → „49,90 € im Monat“, falsch |
| Admin-Übersicht | „Monatlich, 58,31 €/Monat, 49 € netto“, Kennzeichen „altpreis“; Monatssumme rechnet je Wochen-Studio 4900 statt rund 4186 netto |
| Mails | Testwoche/Karte-Erinnerung/Testende: „49,90 € im Monat, monatlich kündbar“; „Paket Monatlich läuft“: Betrag aus der Rechnung (11,50 €) stimmt, Text darunter „Ab jetzt zahlst du 58,31 € im Monat“, falsch |
| Karte hinterlegen | Kasse sagt „Danach 49,90 € im Monat … monatlich kündbar“, die Karte hängt aber am Wochen-Abo → **es werden 11,50 € pro Woche abgebucht**, anders als dort angezeigt |
| Sperre | Zahlungs-Sperre geht wie bisher (hängt an fehlgeschlagenen Rechnungen, nicht am Intervall), Text ohne Preis. Testende-Sperre (ohne Karte) nennt „49,90 € im Monat“, das stimmt dann für den Neustart (nächste Zeile) |
| Neustart nach Sperre / Testende ohne Karte | neues Abo **4193 netto pro Monat (49,90 €)**, alles außer Klarna. Das Studio wechselt damit still in den Monat, obwohl es 2026-12i (Woche) unterschrieben hat; der Datensatz behält `intervall: "woche"` (Altcode ignoriert es) |
| Kündigung | Stripe kündigt zum Periodenende → Ende der laufenden Woche, richtig. Bestätigungs-Dialog sagt „Ende des laufenden Monats“; fällt Stripe aus, Ersatz-Datum Monatsende |
| Gratismonat v3 | Weiter-Kasse im Altcode = 49,90 € im Monat, obwohl v3 die Woche zusagt |
| Vertrag | alter Deploy hat nur `/vertrag.html` = 2026-12h (Monat); die Seite der Fassung **2026-12i fehlt** (kein `/vertrag-2026-12i.html`) |

**Anleitung für den Rücksprung**
1. Vorher im Admin die Wochen-Studios abzählen: Admin-Übersicht, Hinweis „Wochen-Abos“ bzw. Paket „Wöchentlich“ (Datensätze mit `intervall: "woche"`). Liste mit Studio, E-Mail, Abo-ID sichern.
2. Gibt es **keine** Wochen-Studios: Rücksprung auf 6b2edb43 ist unkritisch.
3. Gibt es welche, zwei Wege:
   - a) **Von Hand betreuen** (empfohlen, kostet nichts): Abos in Stripe so lassen (11,50 €/Woche), den Studios kurz schreiben, dass ihr Preis gleich bleibt und Anzeigen im Studio-Bereich falsch sein können; Neustart und Karte-Nachtragen für diese Studios nur über uns. Vorher `vertrag-2026-12i.html` als Archiv in den alten Stand legen, damit ihre Fassung abrufbar bleibt.
   - b) **In Stripe auf Monat umstellen** (Preiswechsel am Abo): ändert, was das Studio zahlt, und braucht dessen Zustimmung. **Nur mit Domenics OK**, und erst nach einer Nachricht an das Studio (Nachrichten an Dritte = Domenic).
4. Ohne Rücksprung, nur `ABO_INTERVALL=monat`: neue Bestellungen wieder Monat (Fassung 2026-12h), bestehende Wochen-Studios laufen im neuen Code richtig weiter (Anzeigen, Mails, Neustart, Kündigung je Studio). Seiten müssen dann aber von Hand zurück auf 49,90 €, darum ist das nur ein Notbehelf.


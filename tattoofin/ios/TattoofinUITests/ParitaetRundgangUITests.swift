import XCTest

/// Rundgang „Alles, was online geht, auch in der App“ (14.11.2026) gegen den lokalen Server (dev/app-lokal.mjs, Code 123456).
/// Je Bildschirm ein Bildschirmfoto als Anhang (p01-…), Export mit `xcrun xcresulttool export attachments`.
/// Server-Port: TEST_RUNNER_TF_UI_API=http://localhost:<port>.
///  - testInhaber: Heute mit Einrichtungs-Checkliste, Kasse, Werbung (Reel, Sichern, Text, Beiträge, Name, Großansicht, Druck),
///    Link mit „heute“; Teil 2: Nachweis-PDF, Einstellungen, Recht, Fragebogen, kein Aufsteller, Stripe; Teil 3: So geht's,
///    WhatsApp, zuletzt die Fotos-App.
/// 1.2 (Gestaltung B): eigene Reiterleiste, Konto über den runden Knopf oben rechts, „Dein Studio“ und „Hilfe und Kontakt“ als
/// eigene Seiten im Konto, gelbe Seiten ohne Navigationsleiste. Entfallen: Theken-QR/Zahlseiten-Karte, QR-Story, Aufsteller,
/// Video im Feed-Format, Checkliste und So-geht's-Karte in der Kasse (Checkliste jetzt auf „Heute“, So geht's unter Hilfe).
///  - testTeam: team@beispiel.test, Inhaber-Funktionen gesperrt.  - testOhneKlarna: ohne@beispiel.test, kein Raten-Material.
///  - testDunkelGross: Werbung + Einstellungen, dunkel (stellt der Test selbst ein) mit großer Schrift.
@MainActor
final class ParitaetRundgangUITests: XCTestCase {
    private var praefix = "p"
    private var nr = 0
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    private func starten(email: String, zusatz: [String] = []) -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", email, "-TFZuruecksetzen", "YES",
                               "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"] + zusatz
        app.launch()
        return app
    }

    private func foto(_ name: String) {
        nr += 1
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = String(format: "%@%02d-%@", praefix, nr, name)
        a.lifetime = .keepAlways
        add(a)
    }

    private func anmelden(_ app: XCUIApplication) {
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let code = app.textFields["Code mit 6 Ziffern"]
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("123456")
        let nichtJetzt = app.buttons["Nicht jetzt"]
        if nichtJetzt.waitForExistence(timeout: 15) { nichtJetzt.tap() }
        let spaeter = app.buttons["Später"]
        if spaeter.waitForExistence(timeout: 5) { spaeter.tap() }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung keine Reiter")
    }

    private func etwas(_ app: XCUIApplication, _ text: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    private func knopf(_ app: XCUIApplication, _ text: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
    }

    /// Frei sichtbar: nicht unter der Reiterleiste, nicht unter der Statusleiste bzw. einer Navigationsleiste (in Blättern)
    private func frei(_ app: XCUIApplication, _ e: XCUIElement) -> Bool {
        let leiste = app.reiterleisteRahmen
        let oben = app.navigationBars.firstMatch
        return e.exists && e.isHittable && (leiste.isEmpty || e.frame.maxY < leiste.minY - 4)
            && e.frame.minY > 50 && (!oben.exists || e.frame.minY > oben.frame.maxY)
    }

    /// In kleinen Schritten scrollen, bis das Element frei sichtbar ist
    private func bisSichtbar(_ app: XCUIApplication, _ e: XCUIElement, hoch: Bool = true, versuche: Int = 30) {
        let f = app.windows.firstMatch
        // Erst in die gewünschte Richtung, dann (falls die Liste schon daran vorbei gescrollt war, z. B. Konto-Tab auf dem SE) zurück
        for richtung in [hoch, !hoch] {
            for _ in 0..<versuche where !frei(app, e) {
                let a = f.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: richtung ? 0.7 : 0.35))
                let b = f.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: richtung ? 0.35 : 0.7))
                a.press(forDuration: 0.05, thenDragTo: b)
            }
        }
    }

    /// Element an den oberen Rand holen (für Bildschirmfotos eines Abschnitts)
    private func nachOben(_ app: XCUIApplication, _ e: XCUIElement) {
        bisSichtbar(app, e)
        let f = app.windows.firstMatch
        let ziel = (app.navigationBars.firstMatch.exists ? app.navigationBars.firstMatch.frame.maxY : 60) + 90  // Abstand zur Leiste: sonst trifft der Tipp die Leiste statt der Zeile
        let dy = e.frame.minY - ziel
        if dy > 40 {
            let start = f.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
            start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -min(dy, f.frame.height * 0.6))))
        }
        Thread.sleep(forTimeInterval: 0.8)
    }

    /// Nach „Speichern“: Fotos-Rückfrage von iOS (nur Hinzufügen) erlauben, falls sie kommt, und auf „In Fotos gespeichert“ warten
    /// (die Rückmeldung steht nur 2 Sekunden, deshalb beides in einer Schleife)
    private func gespeichert(_ app: XCUIApplication, _ name: String) {
        let ende = Date().addingTimeInterval(30)
        let meldung = etwas(app, "In Fotos gespeichert")
        while Date() < ende {
            if meldung.exists { foto(name); return }
            for t in ["Erlauben", "Zulassen", "Allow"] {
                let b = springboard.buttons[t].firstMatch
                if b.exists { foto("fotos-rueckfrage"); b.tap() }
            }
            if etwas(app, "nicht geklappt").exists || etwas(app, "darf nichts in Fotos").exists { break }
            Thread.sleep(forTimeInterval: 0.2)
        }
        foto(name + "-FEHLER")
        XCTFail("Keine Rückmeldung „In Fotos gespeichert“ (\(name))")
    }

    private func safariZu(_ app: XCUIApplication) {
        let fertig = app.buttons["Fertig"].firstMatch
        XCTAssertTrue(fertig.waitForExistence(timeout: 15), "Safari-Fenster ohne „Fertig“")
        fertig.tap()
        Thread.sleep(forTimeInterval: 1)
    }

    private func zurueck(_ app: XCUIApplication) {
        app.zurueckB()
    }

    /// Konto (runder Knopf) → Zeile öffnen (z. B. „konto.studio“ = Dein Studio, „konto.hilfe“ = Hilfe und Kontakt)
    private func kontoSeite(_ app: XCUIApplication, _ kennung: String) {
        XCTAssertTrue(app.kontoOeffnen(), "Konto öffnet nicht")
        let z = app.buttons[kennung]
        bisSichtbar(app, z)
        XCTAssertTrue(z.waitForExistence(timeout: 10), "Konto-Zeile \(kennung) fehlt")
        z.tap()
        Thread.sleep(forTimeInterval: 0.8)
    }

    private func teilenZu(_ app: XCUIApplication) {
        let zu = app.buttons["Schließen"].firstMatch
        if UIDevice.current.userInterfaceIdiom == .pad {
            // iPad (1.3): Teilen als Popover am Knopf, schließt beim Tippen daneben
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)).tap()
        } else if zu.exists && zu.isHittable { zu.tap() } else { app.otherElements["ActivityListView"].swipeDown(velocity: .fast) }
        expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: app.otherElements["ActivityListView"])
        waitForExpectations(timeout: 10)
        Thread.sleep(forTimeInterval: 1)
    }

    // MARK: Inhaber (Ink Studio Bamberg, Klarna dauerhaft)

    func testInhaber() throws {
        let app = starten(email: "studio@beispiel.test")
        anmelden(app)

        // Heute: Einrichtungs-Checkliste (1.1 stand sie in der Kasse)
        // Die Zeile steht nur, solange etwas offen ist. Seit 1.2 zählt der Theken-QR nicht mehr; das Beispielstudio ist damit
        // fertig eingerichtet und die Zeile fehlt zu Recht. Steht sie da, muss sie sich öffnen lassen.
        let einrichtung = app.buttons["heute.einrichtung"]
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "eingegangen")).firstMatch.waitForExistence(timeout: 15), "Heute lädt nicht")
        if einrichtung.waitForExistence(timeout: 5) {
            foto("heute-einrichtung")
            einrichtung.tap()
            XCTAssertTrue(etwas(app, "Fragebogen").waitForExistence(timeout: 5), "Checkliste ohne Fragebogen")
            foto("heute-checkliste-offen")
            // Knopf „Lesen“ öffnet die rechtliche Lage direkt (in der Checkliste)
            let lesen = app.buttons["Lesen"].firstMatch
            if lesen.waitForExistence(timeout: 3) {
                bisSichtbar(app, lesen)
                lesen.tap()
                XCTAssertTrue(app.buttons["recht-lesen"].waitForExistence(timeout: 10), "„Lesen“ öffnet die rechtliche Lage nicht")
                foto("heute-checkliste-recht")
                zurueck(app)
            }
            app.buttons["Fertig"].firstMatch.tap()
            Thread.sleep(forTimeInterval: 1)
        }

        // Kasse
        XCTAssertTrue(app.reiterWaehlen("Kasse"), "Reiter Kasse öffnet nicht")
        XCTAssertTrue(knopf(app, "Zahlungslink erstellen").waitForExistence(timeout: 15), "Kasse ohne „Zahlungslink erstellen“")
        // Die Monatszeile steht nur unter Zahlungen, nicht in der Kasse (Abnahme 1.1, Runde 2 und 4)
        XCTAssertFalse(etwas(app, "Diesen Monat").exists, "„Diesen Monat“ steht noch in der Kasse")
        Thread.sleep(forTimeInterval: 1)
        XCTAssertTrue(frei(app, knopf(app, "Zahlungslink erstellen")), "„Zahlungslink erstellen“ ist ohne Scrollen nicht sichtbar")
        foto("kasse")

        // Werbung: Reel
        XCTAssertTrue(app.reiterWaehlen("Werbung"), "Reiter Werbung öffnet nicht")
        XCTAssertTrue(app.staticTexts["Dein Reel"].waitForExistence(timeout: 15), "Werbevideo fehlt")
        Thread.sleep(forTimeInterval: 1)
        foto("werbung-tab")
        XCTAssertTrue(frei(app, app.buttons["werbung-video-speichern"]), "„Sichern“ beim Video nicht im ersten Bildschirm")
        let poster = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Video abspielen")).firstMatch
        bisSichtbar(app, poster)
        poster.tap()
        Thread.sleep(forTimeInterval: 4)
        foto("werbevideo-player-reel")
        let speichernVideo = app.buttons["werbung-video-speichern"]
        bisSichtbar(app, speichernVideo)
        speichernVideo.tap()
        gespeichert(app, "werbevideo-gespeichert")
        // Text zum Posten: kopiert sofort, Raten-Fußnote steht auf der Seite
        let kopieren = app.buttons["werbung.text.kopieren"]
        bisSichtbar(app, kopieren)
        kopieren.tap()
        XCTAssertTrue(etwas(app, "Kopiert").waitForExistence(timeout: 5), "Keine Rückmeldung „Kopiert“")
        XCTAssertTrue(etwas(app, "Kreditaufnahme kostet Geld").exists, "Raten-Fußnote fehlt")
        foto("werbevideo-text-kopiert")

        // Beiträge: Vorschau → Großansicht
        let beitraege = app.staticTexts["Beiträge für Feed und Story"]
        nachOben(app, beitraege)
        let vorschau = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Groß ansehen")).firstMatch
        XCTAssertTrue(vorschau.waitForExistence(timeout: 40), "Beitrags-Bilder werden nicht gezeichnet")
        Thread.sleep(forTimeInterval: 2)
        foto("beitraege-kopf")
        vorschau.tap()
        let diesesBild = app.buttons["Dieses Bild speichern"]
        XCTAssertTrue(diesesBild.waitForExistence(timeout: 10), "Großansicht öffnet nicht")
        foto("beitrag-grossansicht-1")
        let fl = app.windows.firstMatch
        fl.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.4)).press(forDuration: 0.05, thenDragTo: fl.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.4)))
        Thread.sleep(forTimeInterval: 1)
        foto("beitrag-grossansicht-2")
        diesesBild.tap()
        gespeichert(app, "beitrag-grossansicht-gespeichert")
        app.buttons["Fertig"].firstMatch.tap()
        Thread.sleep(forTimeInterval: 1)

        // Alle Beiträge: Name auf den Bildern ändern, alle 4 speichern
        let alle = app.buttons["werbung.beitraege.alle"]
        bisSichtbar(app, alle)
        alle.tap()
        let name = app.textFields["Name auf den Bildern"]
        XCTAssertTrue(name.waitForExistence(timeout: 10), "Seite „Beiträge“ ohne Namensfeld")
        name.coordinate(withNormalizedOffset: CGVector(dx: 0.97, dy: 0.5)).tap()
        Thread.sleep(forTimeInterval: 0.5)
        name.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 40))
        // Abschicken über die Tastatur-Taste
        name.typeText("Tinte & Liebe\n")
        Thread.sleep(forTimeInterval: 1)
        let neu = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Bild 1 von 4")).firstMatch
        XCTAssertTrue(neu.waitForExistence(timeout: 40), "Karussell-Bilder werden nicht gezeichnet")
        Thread.sleep(forTimeInterval: 4)
        nachOben(app, neu)
        foto("beitraege-kacheln-name-geaendert")
        let alle4 = knopf(app, "Alle 4 Bilder speichern")
        bisSichtbar(app, alle4)
        alle4.tap()
        gespeichert(app, "beitraege-alle-4-gespeichert")
        // Frag-Story mit Sticker-Text (falls vorhanden; die QR-Story gibt es in 1.2 nicht mehr)
        let sticker = knopf(app, "Sticker-Text kopieren")
        if sticker.exists {
            nachOben(app, sticker)
            foto("beitrag-frag-story")
        }
        zurueck(app)

        // Kein QR-Aufsteller, keine Zahlseiten-Karte mehr (Theken-QR entfällt in 1.2)
        XCTAssertFalse(app.buttons["werbung-aufsteller"].exists, "Zeile QR-Aufsteller in der Werbung ist noch da")

        // Druckmaterial
        let druck = app.buttons["werbung.druck"]
        bisSichtbar(app, druck)
        druck.tap()
        let fenster = knopf(app, "Fensteraufkleber")
        XCTAssertTrue(fenster.waitForExistence(timeout: 10), "Druckvorlagen fehlen")
        foto("druckmaterial-liste")
        fenster.tap()
        Thread.sleep(forTimeInterval: 6)
        XCTAssertFalse(etwas(app, "404").exists, "Druckvorlage nicht gefunden (404)")
        foto("druckmaterial-fensteraufkleber-safari")
        safariZu(app)
        let schliessen = app.buttons["knopf.schliessen"].firstMatch
        if schliessen.waitForExistence(timeout: 3) { schliessen.tap() } else { app.swipeDown(velocity: .fast) }
        Thread.sleep(forTimeInterval: 1)

        // Kasse: Link mit „heute tätowiert“ und Gebührenhinweis
        XCTAssertTrue(app.reiterWaehlen("Kasse"), "Reiter Kasse öffnet nicht")
        app.buttons["Gesamtpreis"].firstMatch.tap()
        for t in ["2", "5", "0"] { app.buttons[t].firstMatch.tap() }
        app.buttons["kasse.fuer"].tap()
        let heute = app.switches["heute-im-studio"]
        XCTAssertTrue(heute.waitForExistence(timeout: 10), "Schalter „heute tätowiert“ fehlt")
        if (heute.value as? String) == "0" { heute.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        XCTAssertEqual(heute.value as? String, "1", "Schalter „heute“ lässt sich nicht einschalten")
        app.buttons["details.fertig"].tap()
        Thread.sleep(forTimeInterval: 1)
        XCTAssertTrue(app.descendants(matching: .any)["gebuehr-hinweis"].firstMatch.exists, "Gebührenhinweis fehlt")
        XCTAssertTrue(frei(app, knopf(app, "Zahlungslink erstellen")), "Mit Betrag: „Zahlungslink erstellen“ ohne Scrollen nicht sichtbar")
        foto("kasse-link-heute-gebuehr")
        let erstellen = knopf(app, "Zahlungslink erstellen")
        erstellen.tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Link fertig")).firstMatch.waitForExistence(timeout: 15),
                      "Nach „Zahlungslink erstellen“ kommt die Seite „Link fertig“ nicht")
        Thread.sleep(forTimeInterval: 2)
        foto("kasse-link-erstellt")
        zurueck(app)
    }

    /// Teil 2 (nach testInhaber): Nachweis, Konto „Dein Studio“, Einstellungen, Recht, Fragebogen, Stripe
    func testInhaberStudio() throws {
        praefix = "q"
        let app = starten(email: "studio@beispiel.test")
        anmelden(app)

        // Nachweis-PDF im Teilen-Menü
        XCTAssertTrue(app.reiterWaehlen("Zahlungen"), "Reiter Zahlungen öffnet nicht")
        XCTAssertTrue(etwas(app, "Lena Beispiel").waitForExistence(timeout: 10))
        foto("zahlungen-liste")
        let jonas = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@ AND label CONTAINS %@", "zahlung.", "Jonas Beispiel")).firstMatch
        bisSichtbar(app, jonas)
        XCTAssertTrue(jonas.exists, "Zahlung von Jonas fehlt in der Liste")
        jonas.tap()
        let nachweis = app.buttons["nachweis-pdf"]
        XCTAssertTrue(nachweis.waitForExistence(timeout: 10), "„Beleg teilen“ fehlt")
        bisSichtbar(app, nachweis)
        nachweis.tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 15), "Teilen-Menü kommt nicht")
        Thread.sleep(forTimeInterval: 2)
        foto("nachweis-pdf-teilen")
        teilenZu(app)
        zurueck(app)

        // Konto → Dein Studio
        kontoSeite(app, "konto.studio")
        let einst = knopf(app, "Einstellungen")
        XCTAssertTrue(einst.waitForExistence(timeout: 10), "Seite „Dein Studio“ fehlt")
        foto("konto-dein-studio")

        // Einstellungen
        einst.tap()
        XCTAssertTrue(app.staticTexts["Anzahlungsbedingungen"].waitForExistence(timeout: 10) || etwas(app, "ANZAHLUNGSBEDINGUNGEN").exists)
        foto("einstellungen")
        let ausweich = app.switches["Anzahlung als Ausweg anbieten"]
        bisSichtbar(app, ausweich)
        if (ausweich.value as? String) == "0" { ausweich.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        let sp = app.buttons["speichern-ausweich"]
        bisSichtbar(app, sp)
        sp.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "speichern-ausweich", "Gespeichert")).firstMatch.waitForExistence(timeout: 10))
        foto("einstellungen-ausweich-gespeichert")
        let mail = app.textFields.matching(NSPredicate(format: "label CONTAINS %@", "E-Mail")).firstMatch
        bisSichtbar(app, mail)
        foto("einstellungen-unten")
        zurueck(app)

        // Recht lesen und bestätigen
        let recht = knopf(app, "Deine rechtliche Lage")
        bisSichtbar(app, recht)
        recht.tap()
        let rl = app.buttons["recht-lesen"]
        XCTAssertTrue(rl.waitForExistence(timeout: 10))
        rl.tap()
        XCTAssertTrue(app.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] %@", "Risiko")).firstMatch.waitForExistence(timeout: 20))
        XCTAssertFalse(app.webViews.buttons.containing(NSPredicate(format: "label CONTAINS[c] %@", "Drucken")).firstMatch.exists, "Drucken-Knopf in der App")
        foto("recht-lesen")
        app.buttons["Fertig"].tap()
        let best = app.buttons["recht-bestaetigen"]
        // Der Knopf kann unter der sichtbaren Fläche liegen: erst suchen, dann bestätigen
        if !best.waitForExistence(timeout: 3) && !etwas(app, "Gelesen und bestätigt").exists { bisSichtbar(app, best, versuche: 8) }
        if best.exists {
            app.descendants(matching: .any)["recht-haken"].firstMatch.tap()
            bisSichtbar(app, best)
            best.tap()
        }
        XCTAssertTrue(etwas(app, "Gelesen und bestätigt").waitForExistence(timeout: 10), "Recht nicht bestätigt")
        foto("recht-bestaetigt")
        zurueck(app)

        // Fragebogen
        let frage = knopf(app, "Fragebogen")
        bisSichtbar(app, frage)
        frage.tap()
        XCTAssertTrue(app.staticTexts["1. Studio"].waitForExistence(timeout: 10) || app.staticTexts["1. STUDIO"].exists)
        foto("fragebogen")
        let senden = app.buttons["Speichern und absenden"]
        bisSichtbar(app, senden, versuche: 60)
        senden.tap()
        XCTAssertTrue(etwas(app, "Danke, gespeichert").waitForExistence(timeout: 10))
        foto("fragebogen-gesendet")
        zurueck(app)

        // Den QR-Aufsteller aus Holz gibt es nicht mehr (seit 1.1)
        XCTAssertFalse(app.buttons["aufsteller"].exists, "Zeile QR-Aufsteller im Konto ist noch da")

        // Bei Stripe ansehen
        let stripe = knopf(app, "Bei Stripe ansehen")
        bisSichtbar(app, stripe)
        XCTAssertTrue(stripe.exists, "„Bei Stripe ansehen“ fehlt")
        stripe.tap()
        XCTAssertTrue(app.buttons["Fertig"].firstMatch.waitForExistence(timeout: 15))
        Thread.sleep(forTimeInterval: 3)
        foto("stripe-ansehen")
        app.buttons["Fertig"].firstMatch.tap()
        Thread.sleep(forTimeInterval: 1)
    }

    /// Teil 3: So geht's (Konto → Hilfe), WhatsApp-Hilfe, Checkliste danach, Fotos-App
    func testInhaberZuletzt() throws {
        praefix = "r"
        let app = starten(email: "studio@beispiel.test")
        anmelden(app)
        kontoSeite(app, "konto.hilfe")
        let sg = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "So geht's")).firstMatch
        XCTAssertTrue(sg.waitForExistence(timeout: 10), "Hilfe ohne „So geht's“")
        foto("hilfe-so-gehts-zeile")
        sg.tap()
        let kap = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Übersicht und Einrichtung")).firstMatch
        XCTAssertTrue(kap.waitForExistence(timeout: 10), "So geht's ohne Kapitel")
        XCTAssertFalse(etwas(app, "Startbildschirm").exists, "Web-App-Kapitel darf nicht erscheinen")
        foto("so-gehts")
        let kapitel3 = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", ", ab ")).element(boundBy: 2)
        bisSichtbar(app, kapitel3)
        kapitel3.tap()
        Thread.sleep(forTimeInterval: 4)
        app.swipeDown()
        Thread.sleep(forTimeInterval: 1)
        foto("so-gehts-kapitel-3-laeuft")
        zurueck(app)

        // WhatsApp schreiben: öffnet wa.me (Safari im Simulator, dort ohne WhatsApp)
        let whatsapp = etwas(app, "WhatsApp schreiben")
        XCTAssertTrue(whatsapp.waitForExistence(timeout: 5), "WhatsApp-Hilfe fehlt")
        whatsapp.tap()
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        _ = safari.wait(for: .runningForeground, timeout: 10)
        Thread.sleep(forTimeInterval: 10)
        foto("whatsapp-hilfe-geoeffnet")
        app.activate()

        // Heute: Checkliste nach Recht + Fragebogen + Werbung
        XCTAssertTrue(app.reiterWaehlen("Heute", zumAnfang: true), "Reiter Heute öffnet nicht")
        Thread.sleep(forTimeInterval: 3)
        foto("heute-danach")

        // Fotos-App: Ist alles angekommen?
        let fotos = XCUIApplication(bundleIdentifier: "com.apple.mobileslideshow")
        fotos.launch()
        Thread.sleep(forTimeInterval: 5)
        for t in ["Fortfahren", "Weiter", "Continue", "Nicht jetzt"] where fotos.buttons[t].firstMatch.exists { fotos.buttons[t].firstMatch.tap(); Thread.sleep(forTimeInterval: 2) }
        Thread.sleep(forTimeInterval: 2)
        let nein = fotos.alerts.buttons["Nicht erlauben"].firstMatch
        if nein.exists { nein.tap(); Thread.sleep(forTimeInterval: 1) }
        let nein2 = springboard.alerts.buttons["Nicht erlauben"].firstMatch
        if nein2.exists { nein2.tap(); Thread.sleep(forTimeInterval: 1) }
        foto("fotos-app-galerie")
        let erstes = fotos.cells.firstMatch
        if erstes.exists { erstes.tap(); Thread.sleep(forTimeInterval: 2); foto("fotos-app-video") }
    }

    // MARK: Team (team@beispiel.test von Ink Studio Bamberg)

    func testTeam() throws {
        praefix = "t"
        let app = starten(email: "team@beispiel.test")
        anmelden(app)
        let einrichtung = app.buttons["heute.einrichtung"]
        if einrichtung.waitForExistence(timeout: 10) {
            einrichtung.tap()
            Thread.sleep(forTimeInterval: 1)
            foto("team-heute-checkliste")
            app.buttons["Fertig"].firstMatch.tap()
            Thread.sleep(forTimeInterval: 1)
        }
        XCTAssertTrue(app.reiterWaehlen("Werbung"), "Reiter Werbung öffnet nicht")
        XCTAssertTrue(app.staticTexts["Dein Reel"].waitForExistence(timeout: 15), "Team sieht die Werbung nicht")
        foto("team-werbung")
        kontoSeite(app, "konto.studio")
        let einst = knopf(app, "Einstellungen")
        XCTAssertTrue(einst.waitForExistence(timeout: 10), "Seite „Dein Studio“ fehlt")
        foto("team-konto-dein-studio")
        XCTAssertFalse(app.buttons["aufsteller"].exists, "Team sieht den Aufsteller")
        XCTAssertFalse(knopf(app, "Fragebogen").exists, "Team sieht den Fragebogen")
        XCTAssertFalse(knopf(app, "Bei Stripe ansehen").exists, "Team sieht „Bei Stripe ansehen“")
        einst.tap()
        XCTAssertTrue(etwas(app, "nur der Inhaber").waitForExistence(timeout: 10), "Team: Hinweis „nur der Inhaber“ fehlt")
        XCTAssertFalse(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "speichern-")).firstMatch.exists, "Team kann Einstellungen speichern")
        foto("team-einstellungen-nur-lesen")
        zurueck(app)
        let recht = knopf(app, "Deine rechtliche Lage")
        bisSichtbar(app, recht)
        recht.tap()
        XCTAssertTrue(app.buttons["recht-lesen"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["recht-bestaetigen"].exists, "Team kann die rechtliche Lage bestätigen")
        foto("team-recht-nur-lesen")
    }

    // MARK: Studio ohne Klarna (ohne@beispiel.test, Risikofrei über das Plattformkonto)

    func testOhneKlarna() throws {
        praefix = "k"
        let app = starten(email: "ohne@beispiel.test")
        anmelden(app)
        XCTAssertTrue(app.reiterWaehlen("Werbung"), "Reiter Werbung öffnet nicht")
        XCTAssertTrue(etwas(app, "dauerhaft dabei").waitForExistence(timeout: 15), "Hinweis ohne Klarna fehlt")
        // Seit 1.2 Build 10 (Domenic 10.12.2026): Creatives immer, mit Pflichtsatz
        XCTAssertTrue(app.staticTexts["Dein Reel"].exists, "Werbevideo fehlt ohne Klarna")
        XCTAssertTrue(app.staticTexts["Beiträge für Feed und Story"].exists, "Beiträge fehlen ohne Klarna")
        XCTAssertTrue(etwas(app, "Kreditaufnahme").exists, "Pflichtsatz an den Creatives fehlt")
        XCTAssertFalse(etwas(app, "fest freigeschaltet").exists, "Kein Versprechen „fest freigeschaltet“ mehr (1.1, texte-9)")
        XCTAssertTrue(etwas(app, "Hilfe per WhatsApp").exists, "Hilfe-Knopf ohne Klarna fehlt")
        foto("ohne-klarna-werbung")
        app.swipeUp()
        foto("ohne-klarna-werbung-unten")
        // So geht's (Konto → Hilfe): statt Raten-Fußnote „nicht dauerhaft“
        kontoSeite(app, "konto.hilfe")
        let sg = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "So geht's")).firstMatch
        XCTAssertTrue(sg.waitForExistence(timeout: 10), "Hilfe ohne „So geht's“")
        sg.tap()
        let fussO = etwas(app, "nicht dauerhaft")
        bisSichtbar(app, fussO)
        XCTAssertTrue(fussO.exists, "So geht's ohne Klarna: Satz „nicht dauerhaft“ fehlt")
        XCTAssertFalse(etwas(app, "Kreditaufnahme").exists, "So geht's ohne Klarna: keine Raten-Fußnote")
        foto("ohne-klarna-so-gehts")
        zurueck(app)
        zurueck(app)
        // Konto → Dein Studio → Einstellungen
        let studio = app.buttons["konto.studio"]
        bisSichtbar(app, studio)
        studio.tap()
        let einst = knopf(app, "Einstellungen")
        XCTAssertTrue(einst.waitForExistence(timeout: 10), "Seite „Dein Studio“ fehlt")
        foto("ohne-klarna-konto")
        einst.tap()
        XCTAssertTrue(app.staticTexts["Anzahlungsbedingungen"].waitForExistence(timeout: 10) || etwas(app, "ANZAHLUNGSBEDINGUNGEN").exists)
        app.swipeUp(); app.swipeUp()
        // Klarna gibt es bei Risikofrei-Studios bis zum Stichtag noch: Ausweg-Einstellung und Fußnote bleiben hier richtig
        foto("ohne-klarna-einstellungen")
        zurueck(app)
        let abr = knopf(app, "Abrechnungen")
        if abr.waitForExistence(timeout: 3) {
            abr.tap()
            Thread.sleep(forTimeInterval: 2)
            foto("abrechnungen")
            zurueck(app)
        }
        // Den QR-Aufsteller aus Holz gibt es nicht mehr (seit 1.1)
        XCTAssertFalse(app.buttons["aufsteller"].exists, "Zeile QR-Aufsteller ist noch da")
    }

    // MARK: Dunkel + große Schrift

    func testDunkelGross() throws {
        praefix = "d"
        // Dunkel direkt im Test (ein vorher gesetztes `simctl ui … appearance dark` griff nach `simctl erase` nicht zuverlässig)
        XCUIDevice.shared.appearance = .dark
        defer { XCUIDevice.shared.appearance = .light }
        let app = starten(email: "studio@beispiel.test", zusatz: ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"])
        anmelden(app)
        foto("dunkel-gross-heute")
        XCTAssertTrue(app.reiterWaehlen("Kasse"), "Reiter Kasse öffnet nicht")
        Thread.sleep(forTimeInterval: 3)
        foto("dunkel-gross-kasse")
        XCTAssertTrue(app.reiterWaehlen("Werbung"), "Reiter Werbung öffnet nicht")
        XCTAssertTrue(app.staticTexts["Dein Reel"].waitForExistence(timeout: 15))
        foto("dunkel-gross-werbung")
        let speichern = app.buttons["werbung-video-speichern"]
        bisSichtbar(app, speichern)
        foto("dunkel-gross-werbevideo-knoepfe")
        let b = app.staticTexts["Beiträge für Feed und Story"]
        nachOben(app, b)
        foto("dunkel-gross-beitraege")
        let kachel = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Groß ansehen")).firstMatch
        XCTAssertTrue(kachel.waitForExistence(timeout: 40))
        nachOben(app, kachel)
        foto("dunkel-gross-karussell")
        let druck = app.buttons["werbung.druck"]
        nachOben(app, druck)
        foto("dunkel-gross-druck-text")
        kontoSeite(app, "konto.studio")
        let einst = knopf(app, "Einstellungen")
        XCTAssertTrue(einst.waitForExistence(timeout: 10), "Seite „Dein Studio“ fehlt")
        einst.tap()
        XCTAssertTrue(app.staticTexts["Anzahlungsbedingungen"].waitForExistence(timeout: 10) || etwas(app, "ANZAHLUNGSBEDINGUNGEN").exists)
        foto("dunkel-gross-einstellungen")
        let ausweich = app.switches["Anzahlung als Ausweg anbieten"]
        bisSichtbar(app, ausweich)
        foto("dunkel-gross-einstellungen-ausweg")
        app.swipeUp(); app.swipeUp()
        foto("dunkel-gross-einstellungen-unten")
    }
}

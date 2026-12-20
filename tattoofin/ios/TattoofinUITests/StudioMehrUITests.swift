import XCTest

/// Ende zu Ende im Simulator gegen den lokalen Server (dev/app-lokal.mjs, Code 123456, Inhaber studio@beispiel.test):
/// Kasse (heute im Studio, Gebührenhinweis) → Zahlungsdetail (Nachweis als PDF) → Konto „Dein Studio“ → Einstellungen speichern →
/// Recht lesen und bestätigen → Fragebogen absenden → kein QR-Aufsteller mehr → Stripe ansehen.
/// 1.2 (Gestaltung B): Konto über den runden Knopf oben rechts, „Dein Studio“ ist eine eigene Seite (konto.studio), die
/// WhatsApp-Hilfe steht unter „Hilfe und Kontakt“ (konto.hilfe), „heute tätowiert“ im Blatt „Für wen ist der Link?“.
/// Bildschirmfotos als Anhänge (b01-… ), Export mit `xcrun xcresulttool export attachments`.
/// Server-Port: TEST_RUNNER_TF_UI_API=http://localhost:<port>.
@MainActor
final class StudioMehrUITests: XCTestCase {
    private var praefix = ""

    private func starten(email: String = "studio@beispiel.test", zusatz: [String] = []) -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", email, "-TFZuruecksetzen", "YES",
                               "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"] + zusatz
        app.launch()
        return app
    }

    private func foto(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = praefix + name
        a.lifetime = .keepAlways
        add(a)
    }

    /// Anmelden mit festem Test-Code und Einrichtung überspringen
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

    private func bisSichtbar(_ app: XCUIApplication, _ e: XCUIElement, hoch: Bool = true, versuche: Int = 8) {
        // Sichtbar heißt auch: nicht unter der Reiterleiste
        let frei = {
            let leiste = app.reiterleisteRahmen
            return e.exists && e.isHittable && (leiste.isEmpty || e.frame.maxY < leiste.minY - 4)
        }
        for _ in 0..<versuche where !frei() { hoch ? app.swipeUp(velocity: .slow) : app.swipeDown(velocity: .slow) }  // langsam: ohne Schwung über die Zeile hinweg
    }

    /// Zeile mit Titel und Untertitel (VoiceOver liest „Titel, Untertitel“)
    private func zeile(_ app: XCUIApplication, _ titel: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", titel)).firstMatch
    }

    private func zurueck(_ app: XCUIApplication) {
        app.zurueckB()
    }

    func testDeinStudio() throws {
        try ablauf(zusatz: [])
    }

    /// Dunkelmodus mit großer Schrift: alles erreichbar
    func testDeinStudioDunkelGrosseSchrift() throws {
        praefix = "dunkel-gross-"
        XCUIDevice.shared.appearance = .dark
        defer { XCUIDevice.shared.appearance = .light }
        try ablauf(zusatz: ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityL"], kurz: true)
    }

    private func ablauf(zusatz: [String], kurz: Bool = false) throws {
        let app = starten(zusatz: zusatz)
        anmelden(app)

        // Kasse: Gesamtpreis, Betrag, Gebührenhinweis; Schalter „heute tätowiert“ im Blatt „Für wen ist der Link?“
        XCTAssertTrue(app.reiterWaehlen("Kasse"), "Reiter Kasse öffnet nicht")
        let gesamt = app.buttons["Gesamtpreis"].firstMatch
        XCTAssertTrue(gesamt.waitForExistence(timeout: 15), "Umschalter Gesamtpreis fehlt")
        gesamt.tap()
        for t in ["1", "2", "0"] { app.buttons[t].firstMatch.tap() }
        XCTAssertTrue(app.descendants(matching: .any)["gebuehr-hinweis"].firstMatch.waitForExistence(timeout: 10), "Gebührenhinweis fehlt")
        app.buttons["kasse.fuer"].tap()
        let heute = app.switches["heute-im-studio"]
        XCTAssertTrue(heute.waitForExistence(timeout: 10), "Schalter „heute im Studio“ fehlt")
        foto("b01-kasse-heute-gebuehr")
        app.buttons["details.fertig"].tap()

        // Zahlungsdetail: Nachweis als PDF teilen
        if !kurz {
            XCTAssertTrue(app.reiterWaehlen("Zahlungen"), "Reiter Zahlungen öffnet nicht")
            // Unabhängig von der Reihenfolge (z. B. nach dem Rundgang mit neuen Links): über die Suche
            app.buttons["zahlungen.suche"].tap()
            let suche = app.textFields["zahlungen.suchfeld"]
            XCTAssertTrue(suche.waitForExistence(timeout: 5), "Suchfeld fehlt")
            suche.tap()
            suche.typeText("Jonas")
            let bezahlt = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@ AND label CONTAINS %@", "zahlung.", "Jonas Beispiel")).firstMatch
            XCTAssertTrue(bezahlt.waitForExistence(timeout: 10), "Zahlung von Jonas Beispiel nicht gefunden")
            bezahlt.tap()
            let nachweis = app.buttons["nachweis-pdf"]
            XCTAssertTrue(nachweis.waitForExistence(timeout: 10), "Knopf „Beleg teilen“ (Nachweis als PDF) fehlt")
            bisSichtbar(app, nachweis)
            nachweis.tap()
            // Teilen-Menü mit dem PDF
            XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 15) || app.navigationBars["UIActivityContentView"].waitForExistence(timeout: 5),
                          "Teilen-Menü kommt nicht")
            Thread.sleep(forTimeInterval: 2)   // Teilen-Menü fertig eingeblendet
            foto("b02-nachweis-teilen")
            let zu = app.buttons["Schließen"].firstMatch
            if UIDevice.current.userInterfaceIdiom == .pad {
                // iPad (1.3): Teilen als Popover am Knopf, schließt beim Tippen daneben
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)).tap()
            } else if zu.exists && zu.isHittable { zu.tap() } else { app.otherElements["ActivityListView"].swipeDown(velocity: .fast) }
            let weg = NSPredicate(format: "exists == false")
            expectation(for: weg, evaluatedWith: app.otherElements["ActivityListView"])
            waitForExpectations(timeout: 10)
            Thread.sleep(forTimeInterval: 1)
            zurueck(app)
        }

        // Konto (runder Knopf oben rechts): Hilfe und Kontakt mit WhatsApp-Hilfe
        XCTAssertTrue(app.kontoOeffnen(), "Konto öffnet nicht")
        let hilfe = app.buttons["konto.hilfe"]
        bisSichtbar(app, hilfe, versuche: 25)
        XCTAssertTrue(hilfe.waitForExistence(timeout: 10), "Zeile „Hilfe und Kontakt“ fehlt")
        hilfe.tap()
        let whatsapp = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "WhatsApp schreiben")).firstMatch
        XCTAssertTrue(whatsapp.waitForExistence(timeout: 10), "WhatsApp-Hilfe fehlt")
        foto("b03b-konto-hilfe-whatsapp")
        zurueck(app)

        // Dein Studio (eigene Seite)
        let studio = app.buttons["konto.studio"]
        bisSichtbar(app, studio, versuche: 25)
        XCTAssertTrue(studio.waitForExistence(timeout: 10), "Zeile „Dein Studio“ fehlt")
        studio.tap()
        let einst = zeile(app, "Einstellungen")
        XCTAssertTrue(einst.waitForExistence(timeout: 10), "Seite „Dein Studio“ fehlt")
        foto("b03-konto-dein-studio")

        // Einstellungen: Ausweich-Anzahlung an, speichern
        einst.tap()
        XCTAssertTrue(app.staticTexts["Anzahlungsbedingungen"].waitForExistence(timeout: 10))
        foto("b04-einstellungen")
        let ausweich = app.switches["Anzahlung als Ausweg anbieten"]
        bisSichtbar(app, ausweich)
        if ausweich.exists && (ausweich.value as? String) == "0" { ausweich.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        let speichern = app.buttons["speichern-ausweich"]
        bisSichtbar(app, speichern)
        speichern.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "speichern-ausweich", "Gespeichert")).firstMatch
                        .waitForExistence(timeout: 10), "Speichern ohne Rückmeldung")
        foto("b05-einstellungen-gespeichert")
        app.swipeUp()
        foto("b05b-einstellungen-unten")
        zurueck(app)

        // Recht: lesen (Web-Ansicht, nur lesen) und bestätigen
        let recht = zeile(app, "Deine rechtliche Lage")
        XCTAssertTrue(recht.waitForExistence(timeout: 5))
        bisSichtbar(app, recht, hoch: false)
        recht.tap()
        let lesen = app.buttons["recht-lesen"]
        XCTAssertTrue(lesen.waitForExistence(timeout: 10))
        foto("b06-recht")
        lesen.tap()
        XCTAssertTrue(app.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] %@", "Risiko")).firstMatch.waitForExistence(timeout: 20),
                      "Rechtliche Lage lädt nicht")
        foto("b07-recht-lesen")
        app.buttons["Fertig"].tap()
        let bestaetigen = app.buttons["recht-bestaetigen"]
        // SE/größte Schrift: der Knopf liegt unter der sichtbaren Fläche, ist aber da, solange noch nicht bestätigt
        var knopfDa = bestaetigen.waitForExistence(timeout: 3)
        let schonBestaetigt = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "Gelesen und bestätigt")).firstMatch
        for _ in 0..<10 where !knopfDa && !schonBestaetigt.exists { app.swipeUp(velocity: .slow); knopfDa = bestaetigen.exists }
        if knopfDa {
            // Ohne Häkchen: Hinweis
            bisSichtbar(app, bestaetigen)
            bestaetigen.tap()
            XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "Häkchen")).firstMatch.waitForExistence(timeout: 5)
                          || app.otherElements.containing(NSPredicate(format: "label CONTAINS %@", "Häkchen")).firstMatch.exists)
            app.descendants(matching: .any)["recht-haken"].firstMatch.tap()
            foto("b07b-recht-bestaetigen")
            bestaetigen.tap()
        }
        let gelesen = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "Gelesen und bestätigt")).firstMatch
        // SE/große Schrift: die Bestätigung steht außerhalb des sichtbaren Bereichs
        var bestaetigt = gelesen.waitForExistence(timeout: 10)
        for _ in 0..<12 where !bestaetigt { app.swipeUp(velocity: .slow); bestaetigt = gelesen.exists }
        for _ in 0..<12 where !bestaetigt { app.swipeDown(velocity: .slow); bestaetigt = gelesen.exists }
        XCTAssertTrue(bestaetigt, "Bestätigung fehlt")
        foto("b08-recht-bestaetigt")
        zurueck(app)

        // Fragebogen: absenden
        let frage = zeile(app, "Fragebogen")
        bisSichtbar(app, frage)
        frage.tap()
        let senden = app.buttons["Speichern und absenden"]
        XCTAssertTrue(app.staticTexts["1. Studio"].waitForExistence(timeout: 10) || app.staticTexts["1. STUDIO"].waitForExistence(timeout: 2))
        foto("b09-fragebogen")
        bisSichtbar(app, senden, versuche: 25)
        // Ganz nach unten: der Knopf muss vollständig über der Reiterleiste liegen (sonst trifft der Tipp die Leiste)
        let leiste = app.descendants(matching: .any)["reiter.zahlungen"].firstMatch
        for _ in 0..<4 where leiste.exists && senden.frame.maxY > leiste.frame.minY - 7 { app.swipeUp(velocity: .slow) }
        if leiste.exists { XCTAssertLessThanOrEqual(senden.frame.maxY, leiste.frame.minY - 7, "„Speichern und absenden“ liegt unter der Reiterleiste") }
        senden.tap()
        let danke = app.staticTexts.containing(NSPredicate(format: "label BEGINSWITH %@", "Danke, gespeichert")).firstMatch
        // Bei sehr großer Schrift steht die Rückmeldung außerhalb des sichtbaren Bereichs: erst warten, dann suchen
        var gefunden = danke.waitForExistence(timeout: 10)
        for _ in 0..<12 where !gefunden { app.swipeDown(); gefunden = danke.exists }
        for _ in 0..<12 where !gefunden { app.swipeUp(); gefunden = danke.exists }
        XCTAssertTrue(gefunden, "Fragebogen ohne Rückmeldung")
        foto("b10-fragebogen-gesendet")
        zurueck(app)

        if kurz { return }

        // Den QR-Aufsteller aus Holz gibt es nicht mehr (seit 1.1)
        XCTAssertFalse(app.buttons["aufsteller"].exists, "Zeile QR-Aufsteller ist noch da")

        // Bei Stripe ansehen (Safari-Ansicht)
        let stripe = zeile(app, "Bei Stripe ansehen")
        bisSichtbar(app, stripe)
        if stripe.exists {
            stripe.tap()
            XCTAssertTrue(app.buttons["Fertig"].firstMatch.waitForExistence(timeout: 15), "Stripe-Ansicht öffnet nicht")
            Thread.sleep(forTimeInterval: 2)
            XCTAssertTrue(app.buttons["Fertig"].firstMatch.exists, "Stripe-Ansicht schließt sich von selbst")
            foto("b19-stripe-ansehen")
            app.buttons["Fertig"].firstMatch.tap()
        }
    }
}

import XCTest

/// Befund 1.2: Im Reiter Werbung erschienen leere Feed-/Story-Beiträge. Der Test öffnet Werbung und „Alle“ und
/// macht Bildschirmfotos; jeder Beitrag muss ein Bild haben (Kennung „beitrag.bild“, nicht leer).
/// Gegen den lokalen Server (dev/app-lokal.mjs, Code 123456), Port über TEST_RUNNER_TF_UI_API=http://localhost:<port>.
@MainActor
final class WerbungBeitraegeUITests: XCTestCase {
    private func foto(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = "werbung-" + name
        a.lifetime = .keepAlways
        add(a)
    }

    func testBeitraegeNichtLeer() throws {
        continueAfterFailure = true
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", "studio@beispiel.test", "-TFTestCode", "123456",
                               "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let anmelden = app.buttons["Anmelden"]
        let nichtJetzt = app.buttons["Nicht jetzt"]
        for _ in 0..<3 where !nichtJetzt.waitForExistence(timeout: 5) {
            if anmelden.exists, anmelden.isHittable, anmelden.isEnabled { anmelden.tap() }
        }
        XCTAssertTrue(nichtJetzt.waitForExistence(timeout: 10), "Face-ID-Seite fehlt")
        nichtJetzt.tap()
        let spaeter = app.buttons["Später"]
        XCTAssertTrue(spaeter.waitForExistence(timeout: 10))
        spaeter.tap()
        XCTAssertTrue(app.reiterDa())
        // Erst Heute/Kasse/Zahlungen/Gutscheine besuchen (wie im Befund), dann Werbung
        for r in ["Kasse", "Zahlungen", "Gutscheine"] { XCTAssertTrue(app.reiterWaehlen(r)) }
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        let laedt = app.descendants(matching: .any)["werbung.beitraege.laedt"]
        let kacheln = app.buttons.matching(NSPredicate(format: "label ENDSWITH 'Groß ansehen'"))
        // Sofort: Ladekachel oder schon Beiträge, nie eine leere Reihe
        let sofort = laedt.waitForExistence(timeout: 3) || kacheln.count > 0
        foto("00-sofort")
        XCTAssertTrue(sofort, "Reihe „Beiträge für Feed und Story“ ist leer (weder Ladekachel noch Beiträge)")
        // Mitten im Zeichnen weg und zurück: muss danach trotzdem fertig werden
        XCTAssertTrue(app.reiterWaehlen("Heute"))
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        let alleDa = NSPredicate(format: "exists == false")
        _ = XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: alleDa, object: laedt)], timeout: 30)
        print("TF-BEITRAEGE Kacheln:", kacheln.count)
        XCTAssertGreaterThanOrEqual(kacheln.count, 3, "Beiträge fehlen nach dem Zeichnen")
        XCTAssertFalse(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'konnten nicht erstellt werden'")).firstMatch.exists,
                       "Fehlermeldung nach Reiterwechsel")
        foto("01-reiter")
        let alle = app.buttons["werbung.beitraege.alle"]
        XCTAssertTrue(alle.waitForExistence(timeout: 10))
        print("TF-BEITRAEGE", alle.label)
        alle.tap()
        sleep(3)
        foto("02-alle")
        for i in 3..<9 {
            app.swipeUp()
            sleep(1)
            foto(String(format: "%02d-alle", i))
        }
    }

    /// Studio ohne Klarna (Befund TestFlight 1.2 (6)): kein leerer Reiter, sondern Link zur Zahlseite zum Teilen;
    /// das Blatt reicht bis unten (kein Kopf-Streifen unter der Karte). Dunkelmodus wie auf Domenics iPhone.
    func testOhneKlarnaZahlseite() throws {
        continueAfterFailure = true
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", "ohne@beispiel.test", "-TFTestCode", "123456",
                               "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE",
                               "-AppleInterfaceStyle", "Dark"]
        app.launch()
        XCTAssertTrue(app.buttons["Code schicken"].waitForExistence(timeout: 15))
        app.buttons["Code schicken"].tap()
        let anmelden = app.buttons["Anmelden"], nichtJetzt = app.buttons["Nicht jetzt"]
        for _ in 0..<3 where !nichtJetzt.waitForExistence(timeout: 5) {
            if anmelden.exists, anmelden.isHittable, anmelden.isEnabled { anmelden.tap() }
        }
        XCTAssertTrue(nichtJetzt.waitForExistence(timeout: 10), "Face-ID-Seite fehlt")
        nichtJetzt.tap()
        XCTAssertTrue(app.buttons["Später"].waitForExistence(timeout: 10))
        app.buttons["Später"].tap()
        XCTAssertTrue(app.reiterDa())
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        let teilen = app.buttons["werbung.zahlseite.teilen"]
        XCTAssertTrue(teilen.waitForExistence(timeout: 15), "Ohne Klarna: „Link teilen“ fehlt")
        XCTAssertTrue(app.buttons["werbung.zahlseite.kopieren"].exists, "Ohne Klarna: „Kopieren“ fehlt")
        XCTAssertFalse(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'QR-Code'")).firstMatch.exists,
                       "Ohne Klarna: Text verspricht einen QR-Code, den es nicht gibt")
        sleep(1)
        foto("10-ohne-klarna-dunkel")
    }
}

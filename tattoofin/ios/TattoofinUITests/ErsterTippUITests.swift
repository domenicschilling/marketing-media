import XCTest

/// Befund Domenic 08.12.2026: „Später“ (Mitteilungen nach der Anmeldung) und der Konto-Eintrag „Admin“ reagierten erst beim 2. Tippen.
/// Der Test tippt jeweils GENAU EINMAL, so wie ein Mensch: sofort, sobald der Knopf zu sehen ist, und auf eine Stelle der Zeile,
/// an der kein Text steht (leere Fläche zwischen Text und Pfeil). Danach muss das Ziel da sein, ohne zweiten Tipp.
/// Gegen den lokalen Server (dev/app-lokal.mjs, Code 123456), Port über TEST_RUNNER_TF_UI_API=http://localhost:<port>.
/// Für den Admin-Teil muss der lokale Server mit ADMIN_EMAILS=studio@beispiel.test laufen (sonst wird der Teil übersprungen).
@MainActor
final class ErsterTippUITests: XCTestCase {
    private func starten() -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", "studio@beispiel.test", "-TFTestCode", "123456",
                               "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()
        return app
    }

    private func foto(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = "tipp-" + name
        a.lifetime = .keepAlways
        add(a)
    }

    /// Bis zur Mitteilungen-Seite; „Später“ wird NICHT getippt
    private func bisMitteilungen(_ app: XCUIApplication) -> XCUIElement {
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        // Der vorausgefüllte Test-Code meldet oft von selbst an; „Anmelden“ nur tippen, wenn es noch da ist
        let anmelden = app.buttons["Anmelden"]
        let nichtJetzt = app.buttons["Nicht jetzt"]
        // Bis zu 3× „Anmelden“ tippen, falls die automatische Anmeldung mit dem Test-Code nicht greift
        for _ in 0..<3 where !nichtJetzt.waitForExistence(timeout: 5) {
            if anmelden.exists, anmelden.isHittable, anmelden.isEnabled { anmelden.tap() }
        }
        if !nichtJetzt.waitForExistence(timeout: 10) {
            foto("ohne-faceid")
            print("TF-BAUM", app.debugDescription.prefix(4000))
            XCTFail("Face-ID-Seite fehlt")
        }
        nichtJetzt.tap()
        let spaeter = app.buttons["Später"]
        XCTAssertTrue(spaeter.waitForExistence(timeout: 10), "Mitteilungen-Seite fehlt")
        return spaeter
    }

    private func heuteDa(_ app: XCUIApplication, _ sek: TimeInterval) -> Bool {
        app.descendants(matching: .any)["heute.summe"].waitForExistence(timeout: sek)
    }

    /// Einmal tippen, sobald „Später“ erscheint (wie ein Mensch, nicht erst nach Ende jeder Animation)
    func testSpaeterEinTipp() throws {
        let app = starten()
        let spaeter = bisMitteilungen(app)
        let t0 = Date()
        spaeter.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        // Reaktion auf den Tipp: „Später“ ist weg (Seitenwechsel beginnt)
        let weg = NSPredicate(format: "exists == false")
        _ = XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: weg, object: spaeter)], timeout: 6)
        let reaktion = Date().timeIntervalSince(t0)
        let ok = heuteDa(app, 6)
        let dauer = Date().timeIntervalSince(t0)
        print("TF-MESSUNG Später→weg: \(String(format: "%.2f", reaktion)) s, Später→Heute-Summe: \(String(format: "%.2f", dauer)) s")
        // In der App gemessen (Zeitstempel 09.12.2026): Tipp → Startseite 0,13 s, → Zahlen-Kachel 0,27 s.
        // XCUITest selbst braucht für Tipp + Abfragen ~2,3 s, deshalb hier nur eine Grenze gegen echtes Hängen.
        XCTAssertLessThan(dauer, 4.0, "„Später“ braucht \(dauer) s bis zur Startseite")
        foto("spaeter")
        XCTAssertTrue(ok, "„Später“ hat beim ersten Tippen nicht reagiert")
    }

    /// Konto → ganz nach unten → einmal auf die leere Fläche der Zeile „Admin“ (zwischen Text und Pfeil)
    func testAdminEinTipp() throws {
        let app = starten()
        let spaeter = bisMitteilungen(app)
        spaeter.tap()
        XCTAssertTrue(heuteDa(app, 15))
        let konto = app.buttons["knopf.konto"].firstMatch
        XCTAssertTrue(konto.waitForExistence(timeout: 5), "Konto-Knopf fehlt")
        konto.tap()
        let admin = app.buttons["konto.admin"]
        for _ in 0..<6 where !(admin.exists && admin.isHittable) { app.swipeUp() }
        guard admin.exists else { throw XCTSkip("Kein Admin-Konto (lokaler Server ohne ADMIN_EMAILS=studio@beispiel.test)") }
        // Nach dem Wischen warten, bis die Liste ruht: ein Tipp während des Ausrollens stoppt nur das Scrollen (iOS-Verhalten)
        sleep(1)
        admin.coordinate(withNormalizedOffset: CGVector(dx: 0.72, dy: 0.5)).tap()
        let ok = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Zahlen im'")).firstMatch.waitForExistence(timeout: 6)
        foto("admin")
        XCTAssertTrue(ok, "„Admin“ hat beim ersten Tippen nicht reagiert")
        // Kacheln: je zwei nebeneinander gleich hoch und oben bündig
        let kacheln = app.descendants(matching: .any).matching(identifier: "admin.kachel")
        XCTAssertTrue(kacheln.firstMatch.waitForExistence(timeout: 10), "Admin-Kacheln fehlen")
        let rahmen = kacheln.allElementsBoundByIndex.map(\.frame).sorted { ($0.minY, $0.minX) < ($1.minY, $1.minX) }
        print("TF-KACHELN", rahmen.map { "\(Int($0.minX)),\(Int($0.minY)) \(Int($0.width))×\(Int($0.height))" }.joined(separator: " | "))
        XCTAssertGreaterThanOrEqual(rahmen.count, 2)
        for i in stride(from: 0, to: rahmen.count - 1, by: 2) {
            let a = rahmen[i], b = rahmen[i + 1]
            XCTAssertEqual(a.minY, b.minY, accuracy: 0.5, "Kacheln \(i)/\(i + 1) nicht oben bündig")
            XCTAssertEqual(a.height, b.height, accuracy: 0.5, "Kacheln \(i)/\(i + 1) nicht gleich hoch")
        }
    }
}

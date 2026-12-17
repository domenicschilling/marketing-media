import XCTest

/// Studio-Wechsel am Konto-Knopf (1.2 Build 10) und Werbung ohne Klarna (Creatives immer).
/// Braucht den lokalen Server (dev/app-lokal.mjs): zwei@beispiel.test = Inhaber Ink Studio Hof + Team Ink Studio Bamberg,
/// ohne@beispiel.test = Ink Studio Coburg ohne Klarna. Bilder (TF_BILDER_ORDNER) für die Abnahme.
///   TEST_RUNNER_TF_UI_API=http://localhost:<port> xcodebuild test … -only-testing:TattoofinUITests/StudioWechselUITests
final class StudioWechselUITests: XCTestCase {
    override func setUp() { continueAfterFailure = false }

    private func starten(_ email: String) -> XCUIApplication {
        let env = ProcessInfo.processInfo.environment
        XCUIDevice.shared.appearance = .light
        let app = XCUIApplication()
        app.launchArguments = ["-TFApiBase", env["TF_UI_API"] ?? "http://localhost:8888", "-TFTestEmail", email, "-TFTestCode", "123456",
                               "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()
        return app
    }

    private func anmelden(_ app: XCUIApplication, studio: String? = nil) {
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let anmelden = app.buttons["Anmelden"]
        if anmelden.waitForExistence(timeout: 8), anmelden.isEnabled { anmelden.tap() }
        if let studio {
            let wahl = app.buttons.containing(NSPredicate(format: "label CONTAINS %@", studio)).firstMatch
            XCTAssertTrue(wahl.waitForExistence(timeout: 15), "Studio-Auswahl fehlt")
            wahl.tap()
        }
        let nichtJetzt = app.buttons["Nicht jetzt"]
        if nichtJetzt.waitForExistence(timeout: 8) { nichtJetzt.tap() }
        let spaeter = app.buttons["Später"]
        if spaeter.waitForExistence(timeout: 5) { spaeter.tap() }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung fehlt die Reiterleiste")
    }

    private func bild(_ name: String) {
        let s = XCUIScreen.main.screenshot()
        let a = XCTAttachment(screenshot: s); a.name = name; a.lifetime = .keepAlways; add(a)
        if let o = ProcessInfo.processInfo.environment["TF_BILDER_ORDNER"] {
            try? s.pngRepresentation.write(to: URL(fileURLWithPath: o).appendingPathComponent(name + ".png"))
        }
    }

    func testWechselAmKontoKnopf() {
        let app = starten("zwei@beispiel.test")
        anmelden(app, studio: "Ink Studio Hof")
        let knopf = app.buttons["knopf.konto"].firstMatch
        XCTAssertTrue(knopf.waitForExistence(timeout: 10))
        // Liste wird nach der Anmeldung geladen → Menü erscheint
        let bamberg = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Ink Studio Bamberg")).firstMatch
        var offen = false
        for _ in 0..<5 {
            knopf.tap()
            if bamberg.waitForExistence(timeout: 2) { offen = true; break }
            if app.buttons["konto.abo"].exists { app.zurueckB() }
            Thread.sleep(forTimeInterval: 1)
        }
        XCTAssertTrue(offen, "Menü mit Studio-Wechsel fehlt")
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label == %@", "Konto")).firstMatch.exists, "Menüpunkt Konto fehlt")
        bild("wechsel-1-menue-hof")
        bamberg.tap()
        // Nach dem Wechsel: Bamberg aktiv (Heute zeigt den Studionamen bzw. das Menü hat den Haken bei Bamberg)
        Thread.sleep(forTimeInterval: 3)
        bild("wechsel-2-heute-bamberg")
        let hof = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Ink Studio Hof")).firstMatch
        var wieder = false
        for _ in 0..<5 {
            app.buttons["knopf.konto"].firstMatch.tap()
            if hof.waitForExistence(timeout: 2) { wieder = true; break }
            Thread.sleep(forTimeInterval: 1)
        }
        XCTAssertTrue(wieder, "Menü nach dem Wechsel fehlt")
        bild("wechsel-3-menue-bamberg")
        // Zurück zu Hof (gemerktes Token, kein neues Gerät)
        hof.tap()
        Thread.sleep(forTimeInterval: 3)
        XCTAssertTrue(app.reiterDa())
        // Konto über das Menü
        XCTAssertTrue(app.kontoOeffnen(), "Konto lässt sich über das Menü nicht öffnen")
    }

    func testEinStudioOhneMenue() {
        let app = starten("studio@beispiel.test")
        anmelden(app)
        Thread.sleep(forTimeInterval: 3)
        XCTAssertFalse(app.buttons["knopf.konto"].firstMatch.label.contains("Studio wechseln"), "Bei einem Studio darf kein Wechsel-Menü kommen")
        app.buttons["knopf.konto"].firstMatch.tap()
        XCTAssertTrue(app.buttons["konto.abo"].waitForExistence(timeout: 5) || app.staticTexts["Konto"].exists, "Konto öffnet nicht direkt")
    }

    func testWerbungOhneKlarnaZeigtCreatives() {
        let app = starten("ohne@beispiel.test")
        anmelden(app)
        app.reiter("Werbung").tap()
        XCTAssertTrue(app.staticTexts["Beiträge für Feed und Story"].waitForExistence(timeout: 15), "Beiträge fehlen ohne Klarna")
        Thread.sleep(forTimeInterval: 4)
        bild("werbung-ohne-klarna-1")
        app.swipeUp(); app.swipeUp()
        Thread.sleep(forTimeInterval: 1)
        bild("werbung-ohne-klarna-2")
    }
}

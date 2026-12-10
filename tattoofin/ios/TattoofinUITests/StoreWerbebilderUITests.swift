import XCTest

/// Rohaufnahmen für die gestalteten App-Store-Bilder (AppStore/werbebilder). Läuft gegen den lokalen Server
/// Gestaltung B (App 1.2). (dev/app-lokal.mjs, Studio „Nordlicht Tattoo“, sam@nordlicht-tattoo.de, Code 123456) auf einem 6,9-Zoll-iPhone (1320 × 2868):
///   xcrun simctl status_bar <sim> override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
///   TEST_RUNNER_TF_UI_API=http://localhost:<port> TEST_RUNNER_TF_STORE_BILDER=1 xcodebuild test-without-building … \
///     -only-testing:TattoofinUITests/StoreWerbebilderUITests
/// Anhänge a01-… mit `xcrun xcresulttool export attachments` holen, dann `node AppStore/werbebilder/render.mjs <ordner>`.
/// Ohne TF_STORE_BILDER wird der Test übersprungen (gehört nicht zum normalen Testlauf).
@MainActor
final class StoreWerbebilderUITests: XCTestCase {
    private func foto(_ app: XCUIApplication, _ name: String) {
        Thread.sleep(forTimeInterval: 2)
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    /// Anmelden in Gestaltung B (Test-Code vorausgefüllt), Face ID „Nicht jetzt“, Mitteilungen erlauben (für Bild 5) oder „Später“
    private func anmelden(_ app: XCUIApplication, mitteilungen: Bool) {
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let anmelden = app.buttons["Anmelden"], nichtJetzt = app.buttons["Nicht jetzt"]
        for _ in 0..<3 where !nichtJetzt.waitForExistence(timeout: 5) {
            if anmelden.exists, anmelden.isHittable, anmelden.isEnabled { anmelden.tap() }
        }
        if nichtJetzt.waitForExistence(timeout: 8) { nichtJetzt.tap() }
        let erlauben = app.buttons["Mitteilungen erlauben"], spaeter = app.buttons["Später"]
        if mitteilungen, erlauben.waitForExistence(timeout: 8) {
            erlauben.tap()
            let ok = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Erlauben"]
            if ok.waitForExistence(timeout: 8) { ok.tap() }
        } else if spaeter.waitForExistence(timeout: 8) {
            spaeter.tap()
        }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung fehlt die Reiterleiste")
    }

    private func starten(_ email: String) -> XCUIApplication {
        let env = ProcessInfo.processInfo.environment
        XCUIDevice.shared.appearance = .light
        let app = XCUIApplication()
        app.launchArguments = ["-TFApiBase", env["TF_UI_API"] ?? "http://localhost:8888", "-TFTestEmail", email, "-TFTestCode", "123456",
                               "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE",
                               "-TFQRZiel", env["TF_QR_ZIEL"] ?? "https://tattoofin.de"]
        app.launch()
        return app
    }

    private func zurueck(_ app: XCUIApplication) {
        let z = app.buttons["knopf.zurueck"].firstMatch
        if z.waitForExistence(timeout: 3) { z.tap() }
        Thread.sleep(forTimeInterval: 1)
    }

    /// Rohaufnahmen für Gestaltung B (App 1.2): Heute, Zahlungen, Klarna-Zahlung, Kasse, Link fertig, Gutscheine, Werbung,
    /// Auszahlungen, Team. Kein Theken-QR mehr (seit 1.2 nicht in der App).
    func testRohaufnahmen() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["TF_STORE_BILDER"] == "1" else { throw XCTSkip("Nur für Store-Bilder (TF_STORE_BILDER=1)") }
        continueAfterFailure = false
        let app = starten("sam@nordlicht-tattoo.de")
        anmelden(app, mitteilungen: true)

        // a00: Startseite Heute
        Thread.sleep(forTimeInterval: 3)
        foto(app, "a00-heute")

        // a04: Zahlungen, a01: Zahlung über Klarna
        XCTAssertTrue(app.reiterWaehlen("Zahlungen"))
        let jonas = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@ AND label CONTAINS %@", "zahlung.", "Jonas Keller")).firstMatch
        XCTAssertTrue(jonas.waitForExistence(timeout: 10), "Klarna-Zahlung fehlt")
        foto(app, "a04-zahlungen")
        jonas.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Klarna'")).firstMatch.waitForExistence(timeout: 10))
        foto(app, "a01-zahlung-klarna")
        zurueck(app)

        // a02 → a03: EIN Vorgang: 150 € Anzahlung eintippen, Link erstellen, „Link fertig“
        XCTAssertTrue(app.reiterWaehlen("Kasse"))
        let anz = app.buttons["Anzahlung"].firstMatch
        if anz.waitForExistence(timeout: 5) { anz.tap() }
        for t in ["1", "5", "0"] { app.buttons.matching(NSPredicate(format: "label == %@", t)).firstMatch.tap() }
        Thread.sleep(forTimeInterval: 1)
        foto(app, "a02-kasse-betrag")
        app.buttons["kasse.erstellen"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Link fertig")).firstMatch.waitForExistence(timeout: 20),
                      "Zahlungslink nicht erstellt")
        foto(app, "a03-link-fertig")
        zurueck(app)

        // a05: Gutscheine, a05b: Gutschein-Detail
        XCTAssertTrue(app.reiterWaehlen("Gutscheine"))
        Thread.sleep(forTimeInterval: 2)
        foto(app, "a05-gutscheine")
        let greta = app.buttons.containing(NSPredicate(format: "label CONTAINS 'Greta Hansen'")).firstMatch
        if greta.waitForExistence(timeout: 5) {
            for _ in 0..<4 where !greta.isHittable { app.swipeUp(velocity: .slow) }
            greta.tap()
            foto(app, "a05b-gutschein-detail")
            zurueck(app)
        }

        // a07: Werbung (Beiträge fertig gezeichnet)
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        let laedt = app.descendants(matching: .any)["werbung.beitraege.laedt"]
        _ = XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: laedt)], timeout: 30)
        foto(app, "a07-werbung")

        // a06: Auszahlungen, a09: Team (Konto)
        XCTAssertTrue(app.reiterWaehlen("Heute"))
        XCTAssertTrue(app.kontoOeffnen())
        for (kennung, name) in [("konto.auszahlungen", "a06-auszahlungen"), ("konto.team", "a09-team")] {
            let z = app.buttons[kennung].firstMatch
            for _ in 0..<6 where !(z.exists && z.isHittable) { app.swipeUp(velocity: .slow) }
            if z.exists {
                z.tap()
                Thread.sleep(forTimeInterval: 2)
                foto(app, name)
                zurueck(app)
            }
        }

        // a10: echter Sperrbildschirm mit der Mitteilung des Servers (Bild 5). Das Lauf-Skript schickt sie per `xcrun simctl push`,
        // sobald die Marker-Datei TF_PUSH_MARKER existiert, und legt danach <marker>.gesendet an.
        if let marker = env["TF_PUSH_MARKER"] {
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 2)
            FileManager.default.createFile(atPath: marker, contents: Data("bereit".utf8))
            let gesendet = marker + ".gesendet"
            for _ in 0..<60 where !FileManager.default.fileExists(atPath: gesendet) { Thread.sleep(forTimeInterval: 1) }
            Thread.sleep(forTimeInterval: 6)
            let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
            let oben = sb.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.003))
            oben.press(forDuration: 0.1, thenDragTo: sb.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.75)))
            Thread.sleep(forTimeInterval: 3)
            foto(app, "a10-sperrbildschirm")
        }
    }

    /// Bild „Dein Team kassiert mit“: Kasse, angemeldet als Team-Adresse (kai@nordlicht-tattoo.de), Betrag eingetippt.
    func testTeamKasse() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["TF_STORE_BILDER"] == "1" else { throw XCTSkip("Nur für Store-Bilder (TF_STORE_BILDER=1)") }
        continueAfterFailure = false
        let app = starten("kai@nordlicht-tattoo.de")
        anmelden(app, mitteilungen: false)
        XCTAssertTrue(app.reiterWaehlen("Kasse"))
        for t in ["3", "8", "0"] { app.buttons.matching(NSPredicate(format: "label == %@", t)).firstMatch.tap() }
        foto(app, "a11-team-kasse")
    }

    /// Nur der Sperrbildschirm (Bild 5), wenn die App schon Mitteilungen darf: TF_STORE_SPERRE=1 und TF_PUSH_MARKER
    func testSperrbildschirm() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["TF_STORE_SPERRE"] == "1", let marker = env["TF_PUSH_MARKER"] else { throw XCTSkip("Nur für Store-Bild 5") }
        XCUIDevice.shared.press(.home)
        Thread.sleep(forTimeInterval: 2)
        // Mitteilungszentrale (zeigt Uhrzeit, Datum und Mitteilungen wie der Sperrbildschirm) von oben Mitte herunterziehen
        let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let oben = sb.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.0))
        oben.press(forDuration: 0.3, thenDragTo: sb.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.85)), withVelocity: .slow, thenHoldForDuration: 0.3)
        Thread.sleep(forTimeInterval: 2)
        FileManager.default.createFile(atPath: marker, contents: Data("bereit".utf8))
        let gesendet = marker + ".gesendet"
        for _ in 0..<60 where !FileManager.default.fileExists(atPath: gesendet) { Thread.sleep(forTimeInterval: 1) }
        Thread.sleep(forTimeInterval: 4)
        foto(XCUIApplication(), "a10-sperrbildschirm")
    }
}

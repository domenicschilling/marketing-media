import XCTest

/// App-Store-Bilder für das 13-Zoll-iPad (2064 × 2752, Hochformat) aus der echten App mit den Beispieldaten des lokalen Servers
/// (Studio „Nordlicht Tattoo“, sam@nordlicht-tattoo.de, Code 123456), wie die iPhone-Rohaufnahmen in StoreWerbebilderUITests.
///   xcrun simctl status_bar <sim> override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3
///   TEST_RUNNER_TF_UI_API=http://localhost:<port> TEST_RUNNER_TF_IPAD_STORE=1 xcodebuild test-without-building … \
///     -destination "id=<iPad Pro 13-inch (M5)>" -only-testing:TattoofinUITests/IPadStoreBilderUITests
/// Anhänge `ipad13-NN-…` mit `xcrun xcresulttool export attachments` holen. Ohne TF_IPAD_STORE wird der Test übersprungen.
@MainActor
final class IPadStoreBilderUITests: XCTestCase {
    private func foto(_ name: String) {
        Thread.sleep(forTimeInterval: 2)
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    func testIPadStoreBilder() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["TF_IPAD_STORE"] == "1" else { throw XCTSkip("Nur für iPad-Store-Bilder (TF_IPAD_STORE=1)") }
        guard UIDevice.current.userInterfaceIdiom == .pad else { throw XCTSkip("Nur auf dem iPad") }
        continueAfterFailure = false
        XCUIDevice.shared.appearance = .light
        XCUIDevice.shared.orientation = .portrait

        let app = XCUIApplication()
        app.launchArguments = ["-TFApiBase", env["TF_UI_API"] ?? "http://localhost:8888", "-TFTestEmail", "sam@nordlicht-tattoo.de",
                               "-TFTestCode", "123456", "-TFZuruecksetzen", "YES", "-AppleLanguages", "(de)", "-AppleLocale", "de_DE",
                               "-TFQRZiel", env["TF_QR_ZIEL"] ?? "https://tattoofin.de"]
        app.launch()

        // Anmelden (Test-Code vorausgefüllt), Face ID „Nicht jetzt“, Mitteilungen „Später“
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let anmelden = app.buttons["Anmelden"], nichtJetzt = app.buttons["Nicht jetzt"]
        for _ in 0..<3 where !nichtJetzt.waitForExistence(timeout: 5) {
            if anmelden.exists, anmelden.isHittable, anmelden.isEnabled { anmelden.tap() }
        }
        if nichtJetzt.waitForExistence(timeout: 8) { nichtJetzt.tap() }
        let spaeter = app.buttons["Später"]
        if spaeter.waitForExistence(timeout: 8) { spaeter.tap() }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung fehlt die Reiterleiste")

        // 01: Heute
        Thread.sleep(forTimeInterval: 3)
        foto("ipad13-01-heute")

        // 02: Zahlungen mit Klarna-Zahlung rechts daneben
        XCTAssertTrue(app.reiterWaehlen("Zahlungen"))
        let jonas = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@ AND label CONTAINS %@", "zahlung.", "Jonas Keller")).firstMatch
        XCTAssertTrue(jonas.waitForExistence(timeout: 10), "Klarna-Zahlung fehlt")
        jonas.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Klarna'")).firstMatch.waitForExistence(timeout: 10))
        foto("ipad13-02-zahlungen-klarna")

        // 03: Kasse mit Betrag, 04: Link fertig
        XCTAssertTrue(app.reiterWaehlen("Kasse"))
        let anz = app.buttons["Anzahlung"].firstMatch
        if anz.waitForExistence(timeout: 5) { anz.tap() }
        for t in ["1", "5", "0"] { app.buttons.matching(NSPredicate(format: "label == %@", t)).firstMatch.tap() }
        Thread.sleep(forTimeInterval: 1)
        foto("ipad13-03-kasse-betrag")
        app.buttons["kasse.erstellen"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Link fertig")).firstMatch.waitForExistence(timeout: 20),
                      "Zahlungslink nicht erstellt")
        foto("ipad13-04-link-fertig")
        let z = app.buttons["knopf.zurueck"].firstMatch
        if z.waitForExistence(timeout: 3) { z.tap() }

        // 05: Gutscheine mit Gutschein rechts daneben
        XCTAssertTrue(app.reiterWaehlen("Gutscheine"))
        let greta = app.buttons.containing(NSPredicate(format: "label CONTAINS 'Greta Hansen'")).firstMatch
        if greta.waitForExistence(timeout: 8) {
            for _ in 0..<4 where !greta.isHittable { app.swipeUp(velocity: .slow) }
            greta.tap()
        }
        foto("ipad13-05-gutscheine")

        // 06: Werbung (Beiträge fertig gezeichnet)
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        let laedt = app.descendants(matching: .any)["werbung.beitraege.laedt"]
        _ = XCTWaiter().wait(for: [XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: laedt)], timeout: 30)
        foto("ipad13-06-werbung")

        // 07: Auszahlungen, 08: Team (Konto)
        XCTAssertTrue(app.reiterWaehlen("Heute"))
        XCTAssertTrue(app.kontoOeffnen())
        for (kennung, name) in [("konto.auszahlungen", "ipad13-07-auszahlungen"), ("konto.team", "ipad13-08-team")] {
            let k = app.buttons[kennung].firstMatch
            for _ in 0..<6 where !(k.exists && k.isHittable) { app.swipeUp(velocity: .slow) }
            if k.exists {
                k.tap()
                foto(name)
                app.zurueckB()
            }
        }
    }
}

import XCTest

/// Gutscheine (Prüfung 16.11.2026): sichtbarer Knopf „Gutschein verkaufen“, Code eintippen → Detail mit Titel und Zurück-Knopf,
/// alter Fehler verschwindet beim Weitertippen.
/// 1.2 (Gestaltung B): Reiter „reiter.gutscheine“, Code-Feld hinter „Code eingeben“, Detail und Verkaufen als gelbe Seiten mit „knopf.zurueck“. Gegen den lokalen Server (dev/app-lokal.mjs, Code 123456).
/// Server-Port: TEST_RUNNER_TF_UI_API=http://localhost:<port>.
@MainActor
final class GutscheinSucheUITests: XCTestCase {
    private func foto(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = "g-" + name
        a.lifetime = .keepAlways
        add(a)
    }

    func testCodeSucheUndVerkaufenKnopf() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", "studio@beispiel.test", "-TFZuruecksetzen", "YES",
                               "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()

        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15))
        schicken.tap()
        let codeFeld = app.textFields["Code mit 6 Ziffern"]
        XCTAssertTrue(codeFeld.waitForExistence(timeout: 10))
        codeFeld.tap()
        codeFeld.typeText("123456")
        if app.buttons["Nicht jetzt"].waitForExistence(timeout: 15) { app.buttons["Nicht jetzt"].tap() }
        if app.buttons["Später"].waitForExistence(timeout: 5) { app.buttons["Später"].tap() }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung keine Reiter")

        XCTAssertTrue(app.reiterWaehlen("Gutscheine"), "Reiter Gutscheine öffnet nicht")
        let verkaufen = app.buttons["gutschein-verkaufen"]
        XCTAssertTrue(verkaufen.waitForExistence(timeout: 10), "Knopf „Verkaufen“ (Gutschein verkaufen) fehlt")
        XCTAssertTrue(verkaufen.label.contains("Gutschein verkaufen"), "Knopf ohne Text: \(verkaufen.label)")
        foto("01-liste-mit-verkaufen-knopf")

        // Einen echten Code aus der Liste nehmen (der lokale Server würfelt ihn bei jedem Start neu).
        // 1.2: Die Zeile ist ein Knopf („Name, GS-XXXX-XXXX · verkauft …“), der Code steht in ihrer Beschriftung.
        let zeile = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@ AND label MATCHES %@", "gutschein.", ".*GS-[A-Z0-9]{4}-[A-Z0-9]{4}.*")).firstMatch
        XCTAssertTrue(zeile.waitForExistence(timeout: 10), "Kein Gutschein mit Code in der Liste")
        let treffer = zeile.label.range(of: "GS-[A-Z0-9]{4}-[A-Z0-9]{4}", options: .regularExpression)
        let code = treffer.map { String(zeile.label[$0]) } ?? ""
        XCTAssertFalse(code.isEmpty, "Code nicht lesbar: \(zeile.label)")

        // 1.2: Das Feld erscheint erst nach „Code eingeben“
        app.buttons["gutschein-code-eingeben"].tap()
        let feld = app.descendants(matching: .any)["gutschein-code-feld"].firstMatch
        XCTAssertTrue(feld.waitForExistence(timeout: 5))
        // Erst ein falscher Code: Fehler erscheint …
        feld.tap()
        feld.typeText("GS-ABCD-EFGH")
        // Kein Such-Knopf mehr: vollständiger Code sucht sofort (Abnahme 1.1, Runde 2)
        let fehler = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "Fehler:")).firstMatch
        XCTAssertTrue(fehler.waitForExistence(timeout: 10), "Kein Fehler bei falschem Code")
        foto("02-falscher-code")
        // … und verschwindet beim Weitertippen (Einfügen hinter den alten Code prüft FormatTests)
        feld.tap()
        feld.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 1))
        XCTAssertFalse(fehler.waitForExistence(timeout: 1), "Alter Fehler steht nach dem Weitertippen noch da")
        feld.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 14))
        feld.typeText(code)
        // Vollständiger Code öffnet das Detail sofort; das Feld ist danach leer bzw. nicht mehr sichtbar
        // Kein Such-Knopf mehr: vollständiger Code sucht sofort (Abnahme 1.1, Runde 2)

        // Detail mit Titel und Zurück-Knopf (1.2: gelbe Seite ohne Navigationsleiste)
        let titel = app.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Gutschein")).firstMatch
        XCTAssertTrue(titel.waitForExistence(timeout: 10), "Detail ohne Titel „Gutschein“")
        // iPad (1.3): Liste links, Detail rechts in der ersten Ebene, darum dort kein Zurück-Knopf
        let zweispaltig = UIDevice.current.userInterfaceIdiom == .pad
        let zurueck = app.buttons["knopf.zurueck"].firstMatch
        XCTAssertEqual(zurueck.exists, !zweispaltig, zweispaltig ? "Detail neben der Liste mit Zurück-Knopf" : "Detail ohne Zurück-Knopf")
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label == %@", "Code " + code.map(String.init).joined(separator: " "))).firstMatch.exists,
                      "Detail zeigt nicht den gesuchten Gutschein \(code)")
        foto("03-detail-nach-code-suche")
        if !zweispaltig { zurueck.tap() }
        XCTAssertTrue(verkaufen.waitForExistence(timeout: 5), "Zurück zur Liste klappt nicht")

        // Seite „Gutschein verkaufen“: kurzer Titel, Zurück (1.2: eigene Seite statt Blatt mit „Abbrechen“)
        verkaufen.tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Gutschein")).firstMatch.waitForExistence(timeout: 5),
                      "Seite mit kurzem Titel fehlt")
        foto("04-verkaufen-seite")
        app.zurueckB()
        XCTAssertTrue(verkaufen.waitForExistence(timeout: 5), "Zurück aus „Gutschein verkaufen“ klappt nicht")
    }
}

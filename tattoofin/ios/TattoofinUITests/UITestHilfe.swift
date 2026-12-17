import XCTest

/// Gemeinsame Hilfen für die UI-Tests (Gestaltung B, App 1.2): eigene Reiterleiste statt UITabBar, Konto über den runden
/// Knopf oben rechts, gelbe Seiten ohne Navigationsleiste (Zurück-Knopf „knopf.zurueck“).
extension XCUIApplication {
    /// Kennung eines Reiters aus seiner Beschriftung („Kasse“ → „reiter.kasse“)
    static func reiterKennung(_ name: String) -> String {
        "reiter." + name.lowercased()
    }

    /// Knopf eines Reiters der eigenen Reiterleiste (Heute, Kasse, Zahlungen, Gutscheine, Werbung)
    func reiter(_ name: String) -> XCUIElement {
        buttons[Self.reiterKennung(name)].firstMatch
    }

    /// Die Reiterleiste als Ganzes (für Abstände nach unten): Rahmen vom obersten bis untersten Reiter-Knopf, bis zum Bildschirmrand
    var reiterleisteRahmen: CGRect {
        let k = reiter("Kasse")
        guard k.exists else { return .zero }
        let f = k.frame
        let fenster = windows.firstMatch.frame
        return CGRect(x: 0, y: f.minY - 7, width: fenster.width, height: max(0, fenster.maxY - (f.minY - 7)))
    }

    /// Reiter wählen und warten, bis er ausgewählt ist (der erste Tipp direkt nach einem Neuladen geht manchmal verloren).
    /// `zumAnfang`: Ist der Reiter schon offen, noch einmal tippen (springt an den Anfang des Reiters, z. B. aus dem Konto zurück).
    @discardableResult
    func reiterWaehlen(_ name: String, zumAnfang: Bool = false, timeout: TimeInterval = 10) -> Bool {
        let knopf = reiter(name)
        guard knopf.waitForExistence(timeout: timeout) else { return false }
        if zumAnfang, knopf.isSelected {
            knopf.tap()
            Thread.sleep(forTimeInterval: 0.8)
            return true
        }
        let gewaehlt = NSPredicate(format: "isSelected == true")
        for _ in 0..<3 {
            if knopf.isSelected { return true }
            knopf.tap()
            let e = XCTNSPredicateExpectation(predicate: gewaehlt, object: knopf)
            if XCTWaiter().wait(for: [e], timeout: 3) == .completed { return true }
        }
        return knopf.isSelected
    }

    /// Nach der Anmeldung: Reiterleiste da
    func reiterDa(timeout: TimeInterval = 15) -> Bool {
        reiter("Heute").waitForExistence(timeout: timeout)
    }

    /// Konto über den runden Knopf oben rechts öffnen (im aktuellen Reiter)
    @discardableResult
    func kontoOeffnen(timeout: TimeInterval = 10) -> Bool {
        // Schon im Konto (dort gibt es keinen Konto-Knopf)
        if buttons["konto.abo"].exists { return true }
        let k = buttons["knopf.konto"].firstMatch
        guard k.waitForExistence(timeout: timeout) else { return false }
        let mitWechsel = k.label.contains("Studio wechseln")
        k.tap()
        // Mehrere Studios: der Knopf öffnet erst das Menü mit dem Studio-Wechsel, dort „Konto“
        if mitWechsel {
            let imMenue = buttons.matching(NSPredicate(format: "label == %@", "Konto")).firstMatch
            if imMenue.waitForExistence(timeout: 3) { imMenue.tap() }
        }
        return staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Konto")).firstMatch.waitForExistence(timeout: timeout)
            || buttons["konto.abo"].waitForExistence(timeout: 2)
    }

    /// Eine Ebene zurück (runder Zurück-Knopf der gelben Seite)
    func zurueckB() {
        let z = buttons["knopf.zurueck"].firstMatch
        if z.waitForExistence(timeout: 5) { z.tap() }
        Thread.sleep(forTimeInterval: 0.6)
    }
}

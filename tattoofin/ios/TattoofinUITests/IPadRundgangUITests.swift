import XCTest

/// iPad-Fassung (App 1.3, 20.12.2026): Rundgang über Anmelden, alle Reiter, Detail-Seiten und Blätter mit Bildschirmfoto je Schritt
/// (`<art>-NN-name`) und Apples Barrierefreiheits-Prüfung (`performAccessibilityAudit`) auf Anmelden, allen Reitern, Zahlung,
/// Gutschein und Konto.
///
/// - `testRundgangHell` und `testRundgangDunkel` laufen auf jedem Gerät. Auf dem iPhone dienen die Fotos dem Vorher-nachher-Vergleich
///   (iPhone muss aussehen wie 1.2).
/// - `testRundgangQuer`, `testRundgangSchmalHoch`, `testRundgangSchmalQuer` nur auf dem iPad. „Schmal“ stellt ein schmales Fenster
///   (Split View/Slide Over) nach: Startargument `-TFFensterBreite 390` (nur Debug) gibt der App 390 pt Breite und kompakte Größenklasse.
///
/// Gegen den lokalen Server (tattoofin/website: `node dev/app-lokal.mjs`, Code 123456), Port über TEST_RUNNER_TF_UI_API.
/// Befunde des Audits, die bewusst akzeptiert sind, stehen einzeln mit Grund in `akzeptiert` (wie im DS-Rundgang).
@MainActor
final class IPadRundgangUITests: XCTestCase {

    private var art = "hell"
    private var nr = 0

    override func setUp() {
        continueAfterFailure = true
        XCUIDevice.shared.appearance = .light
        XCUIDevice.shared.orientation = .portrait
    }

    override func tearDown() {
        XCUIDevice.shared.appearance = .light
        XCUIDevice.shared.orientation = .portrait
    }

    private var istIPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    func testRundgangHell() throws { try rundgang(art: "hell") }

    func testRundgangDunkel() throws {
        XCUIDevice.shared.appearance = .dark
        try rundgang(art: "dunkel")
    }

    func testRundgangQuer() throws {
        guard istIPad else { throw XCTSkip("Querformat nur auf dem iPad (iPhone bleibt im Hochformat)") }
        XCUIDevice.shared.orientation = .landscapeLeft
        try rundgang(art: "quer")
    }

    func testRundgangSchmalHoch() throws {
        guard istIPad else { throw XCTSkip("Schmales Fenster nur auf dem iPad") }
        try rundgang(art: "schmal-hoch", fenster: 390)
    }

    func testRundgangSchmalQuer() throws {
        guard istIPad else { throw XCTSkip("Schmales Fenster nur auf dem iPad") }
        XCUIDevice.shared.orientation = .landscapeLeft
        try rundgang(art: "schmal-quer", fenster: 390)
    }

    // MARK: Ablauf

    private func rundgang(art: String, fenster: Int? = nil) throws {
        self.art = art
        nr = 0
        let app = XCUIApplication()
        let api = ProcessInfo.processInfo.environment["TF_UI_API"] ?? "http://localhost:8888"
        app.launchArguments = ["-TFApiBase", api, "-TFTestEmail", "studio@beispiel.test", "-TFZuruecksetzen", "YES",
                               "-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
            + (fenster.map { ["-TFFensterBreite", "\($0)"] } ?? [])
        app.launch()

        // Anmelden
        let schicken = app.buttons["Code schicken"]
        XCTAssertTrue(schicken.waitForExistence(timeout: 15), "Anmeldung erscheint nicht")
        foto(app, "anmelden")
        try pruefen(app, "anmelden")
        // Nach dem Audit geht der erste Tipp manchmal verloren: bis zu dreimal tippen
        let code = app.textFields["Code mit 6 Ziffern"]
        for _ in 0..<3 where !code.exists {
            if schicken.exists, schicken.isHittable { schicken.tap() }
            _ = code.waitForExistence(timeout: 6)
        }
        XCTAssertTrue(code.waitForExistence(timeout: 10), "Code-Feld erscheint nicht")
        foto(app, "anmelden-code")
        code.tap()
        code.typeText("123456")
        let nichtJetzt = app.buttons["Nicht jetzt"]
        if nichtJetzt.waitForExistence(timeout: 15) {
            foto(app, "face-id-frage")
            nichtJetzt.tap()
        }
        let spaeter = app.buttons["Später"]
        if spaeter.waitForExistence(timeout: 5) { spaeter.tap() }
        XCTAssertTrue(app.reiterDa(), "Nach der Anmeldung keine Reiter")

        // Heute
        XCTAssertTrue(app.reiterWaehlen("Heute"))
        warten(app, "bildschirm.heute")
        foto(app, "heute")
        try pruefen(app, "heute")
        let einrichtung = app.buttons["heute.einrichtung"].firstMatch
        if einrichtung.waitForExistence(timeout: 3), einrichtung.isHittable {
            einrichtung.tap()
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "blatt-einrichtung")
            blattSchliessen(app)
        }
        let erinnern = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "erinnern.")).firstMatch
        if erinnern.waitForExistence(timeout: 3), erinnern.isHittable {
            erinnern.tap()
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "blatt-erinnern")
            blattSchliessen(app)
        }

        // Kasse
        XCTAssertTrue(app.reiterWaehlen("Kasse"))
        warten(app, "bildschirm.kasse")
        foto(app, "kasse")
        try pruefen(app, "kasse")
        for ziffer in ["2", "5", "0"] {
            let t = app.buttons[ziffer].firstMatch
            if t.waitForExistence(timeout: 3) { t.tap() }
        }
        foto(app, "kasse-betrag")
        let fuer = app.buttons["kasse.fuer"].firstMatch
        if fuer.waitForExistence(timeout: 3), fuer.isHittable {
            fuer.tap()
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "blatt-kunde")
            let fertig = app.buttons["details.fertig"].firstMatch
            if fertig.waitForExistence(timeout: 3) { fertig.tap() } else { blattSchliessen(app) }
            Thread.sleep(forTimeInterval: 1)
        }
        // Zahlungslink erstellen: Link fertig, System-Teilen (ShareLink) und Menü „Mehr“ (iPad: Popover am Knopf)
        // TF_VERGLEICH=1 (Vorher-nachher-Vergleich am iPhone): keinen Link anlegen, damit beide Läufe dieselben Daten sehen
        let vergleich = ProcessInfo.processInfo.environment["TF_VERGLEICH"] == "1"
        let erstellen = app.buttons["kasse.erstellen"].firstMatch
        if !vergleich, erstellen.waitForExistence(timeout: 3), erstellen.isEnabled {
            if !erstellen.isHittable { app.swipeUp() }
            erstellen.tap()
            let mehr = app.buttons["link.mehr"].firstMatch
            XCTAssertTrue(mehr.waitForExistence(timeout: 10), "Link fertig erscheint nicht")
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "link-fertig")
            let teilen = app.buttons["Teilen"].firstMatch
            if teilen.exists {
                if !teilen.isHittable { app.swipeUp() }
                teilen.tap()
                Thread.sleep(forTimeInterval: 3)
                foto(app, "blatt-teilen-link")
                XCTAssertEqual(app.state, .runningForeground, "App nach „Teilen“ nicht mehr da")
                systemBlattSchliessen(app)
            }
            if mehr.isHittable {
                mehr.tap()
                Thread.sleep(forTimeInterval: 1.5)
                foto(app, "menue-mehr")
                // Menü schließen: Tippen daneben
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.03, dy: 0.12)).tap()
                Thread.sleep(forTimeInterval: 1)
            }
            zurueckFallsDa(app)
        }

        // Zahlungen: Liste, Detail (iPad: rechts daneben), Monatsbericht
        XCTAssertTrue(app.reiterWaehlen("Zahlungen"))
        warten(app, "bildschirm.zahlungen")
        foto(app, "zahlungen")
        try pruefen(app, "zahlungen")
        let zahlung = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "zahlung.")).firstMatch
        if zahlung.waitForExistence(timeout: 10) {
            zahlung.tap()
            XCTAssertTrue(app.descendants(matching: .any)["detail.betrag"].firstMatch.waitForExistence(timeout: 10), "Zahlung öffnet nicht")
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "zahlung")
            try pruefen(app, "zahlung")
            zurueckFallsDa(app)
        } else {
            XCTFail("Keine Zahlung in der Liste")
        }
        let bericht = app.buttons["zahlungen.bericht"].firstMatch
        if bericht.waitForExistence(timeout: 5) {
            bericht.tap()
            Thread.sleep(forTimeInterval: 2.5)
            foto(app, "monatsbericht")
            // Teilen-Blatt des Systems (iPad: darf ohne Anker nicht abstürzen)
            let pdf = app.buttons["PDF teilen"].firstMatch
            if pdf.waitForExistence(timeout: 3), pdf.isHittable {
                pdf.tap()
                Thread.sleep(forTimeInterval: 3)
                foto(app, "blatt-teilen")
                XCTAssertEqual(app.state, .runningForeground, "App nach „PDF teilen“ nicht mehr da")
                // Blatt schließen: Tippen außerhalb (iPad) bzw. nach unten ziehen (iPhone)
                systemBlattSchliessen(app)
            }
            zurueckFallsDa(app)
        }

        // Gutscheine: Liste, Detail, Verkaufen
        XCTAssertTrue(app.reiterWaehlen("Gutscheine"))
        warten(app, "bildschirm.gutscheine")
        foto(app, "gutscheine")
        try pruefen(app, "gutscheine")
        let gutschein = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "gutschein.")).firstMatch
        if gutschein.waitForExistence(timeout: 8), gutschein.isHittable {
            gutschein.tap()
            Thread.sleep(forTimeInterval: 2)
            foto(app, "gutschein")
            try pruefen(app, "gutschein")
            zurueckFallsDa(app)
        }
        let verkaufen = app.buttons["gutschein-verkaufen"].firstMatch
        if verkaufen.waitForExistence(timeout: 5) {
            verkaufen.tap()
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "gutschein-verkaufen")
            zurueckFallsDa(app)
        }

        // Werbung, Druckvorlagen-Blatt
        XCTAssertTrue(app.reiterWaehlen("Werbung"))
        warten(app, "bildschirm.werbung")
        foto(app, "werbung")
        try pruefen(app, "werbung")
        let druck = app.buttons["werbung.druck"].firstMatch
        if druck.waitForExistence(timeout: 5) {
            if !druck.isHittable { app.swipeUp() }
            if druck.isHittable {
                druck.tap()
                Thread.sleep(forTimeInterval: 2)
                foto(app, "blatt-druck")
                blattSchliessen(app)
            }
        }

        // Konto mit Team, Geräten und Datenschutz-Auswahl (iPad: Popover an der Zeile)
        XCTAssertTrue(app.kontoOeffnen(), "Konto öffnet nicht")
        warten(app, "konto.studioKarte")
        foto(app, "konto")
        try pruefen(app, "konto")
        for (kennung, name) in [("konto.team", "konto-team"), ("konto.geraete", "konto-geraete")] {
            let z = app.buttons[kennung].firstMatch
            if z.waitForExistence(timeout: 5) {
                if !z.isHittable { app.swipeUp() }
                z.tap()
                Thread.sleep(forTimeInterval: 2)
                foto(app, name)
                app.zurueckB()
            }
        }
        let recht = app.buttons["konto.recht"].firstMatch
        if recht.waitForExistence(timeout: 5) {
            for _ in 0..<3 where !recht.isHittable { app.swipeUp() }
            recht.tap()
            Thread.sleep(forTimeInterval: 1.5)
            foto(app, "auswahl-recht")
            let abbrechen = app.buttons["Abbrechen"].firstMatch
            if abbrechen.exists, abbrechen.isHittable { abbrechen.tap() } else {
                // iPad-Popover: Tippen daneben schließt es
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.05, dy: 0.5)).tap()
            }
        }
    }

    // MARK: Hilfen

    private func warten(_ app: XCUIApplication, _ kennung: String) {
        XCTAssertTrue(app.descendants(matching: .any)[kennung].firstMatch.waitForExistence(timeout: 10), "\(kennung) erscheint nicht")
        // Daten ankommen lassen (wie im DS-Rundgang)
        Thread.sleep(forTimeInterval: 3)
    }

    private func foto(_ app: XCUIApplication, _ name: String) {
        nr += 1
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = String(format: "%@-%02d-%@", art, nr, name)
        a.lifetime = .keepAlways
        add(a)
    }

    /// Zurück, falls es einen Zurück-Knopf gibt (iPad: Detail steht neben der Liste, die erste Ebene hat keinen)
    private func zurueckFallsDa(_ app: XCUIApplication) {
        let z = app.buttons["knopf.zurueck"].firstMatch
        if z.waitForExistence(timeout: 2), z.isHittable { z.tap() }
        Thread.sleep(forTimeInterval: 0.8)
    }

    /// Teilen-Blatt des Systems schließen: iPad-Popover durch Tippen daneben, iPhone-Blatt mit „Schließen“ oder nach unten ziehen
    private func systemBlattSchliessen(_ app: XCUIApplication) {
        if istIPad {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)).tap()
        } else {
            let schliessen = app.buttons["Schließen"].firstMatch
            if schliessen.waitForExistence(timeout: 2), schliessen.isHittable { schliessen.tap() } else { app.swipeDown(velocity: .fast) }
        }
        Thread.sleep(forTimeInterval: 1.5)
    }

    private func blattSchliessen(_ app: XCUIApplication) {
        let x = app.buttons["knopf.schliessen"].firstMatch
        if x.waitForExistence(timeout: 2), x.isHittable {
            x.tap()
        } else {
            let fertig = app.buttons["Fertig"].firstMatch
            if fertig.exists, fertig.isHittable { fertig.tap() } else { app.swipeDown(velocity: .fast) }
        }
        Thread.sleep(forTimeInterval: 1)
    }

    private func pruefen(_ app: XCUIApplication, _ wo: String) throws {
        let leiste = app.reiterleisteRahmen
        let durchgang = art
        try app.performAccessibilityAudit { befund in
            let ok = Self.akzeptiert(befund, tabLeiste: leiste, wo: wo)
            let lage = befund.element.map { "\($0.elementType.rawValue) „\($0.label)“ \(Int($0.frame.minX)),\(Int($0.frame.minY))–\(Int($0.frame.maxY))" } ?? "–"
            print("IPAD-AUDIT \(ok ? "akzeptiert" : "BEFUND") \(durchgang)/\(wo): \(befund.compactDescription) · \(lage) · \(befund.detailedDescription)")
            return ok
        }
    }

    /// Einzeln begründete Ausnahmen (gleiche Regeln wie DSRundgangUITests, dort ausführlich begründet). Alles andere wird gemeldet.
    private static func akzeptiert(_ b: XCUIAccessibilityAuditIssue, tabLeiste: CGRect, wo: String) -> Bool {
        // „Schriftgröße teilweise nicht änderbar“ in normaler Schrift: absichtliche Layoutwechsel (nebeneinander ↔ untereinander).
        // Streng geprüft wird das im DS-Rundgang mit AX3/AX5.
        if b.auditType == .dynamicType { return true }
        guard let e = b.element else {
            // Kontrast ohne zuordenbares Element: nicht nachprüfbar, nur Warnung (wie DS-Rundgang)
            if b.auditType == .contrast { print("IPAD-AUDIT WARNUNG Kontrast ohne Element: \(b.detailedDescription)"); return true }
            // Bekannt aus 1.2 (iPhone 17 genauso, Vergleichslauf 20.12.2026): Zahlungs-Detail meldet „Potentially inaccessible
            // text“ ohne Element und ohne Lage, darum nicht zuordenbar. Werbung: die fertigen Werbebilder tragen Schrift im Bild
            // (meldet das Audit manchmal, je nachdem, wann die Bilder geladen sind). Nur Warnung, offen für eine Handprüfung mit VoiceOver.
            if b.compactDescription != "Potentially inaccessible text" || !["zahlung", "werbung"].contains(wo) { return false }
            print("IPAD-AUDIT WARNUNG bekannt aus 1.2, ohne Element: \(b.detailedDescription)")
            return true
            return false
        }
        // Kontrast an Zeilen direkt über oder unter der Reiterleiste: gemessen gegen die Leiste statt gegen den Hintergrund
        if b.auditType == .contrast, !tabLeiste.isEmpty, e.frame.maxY > tabLeiste.minY - 60 { return true }
        // System-Suchfeld
        if e.elementType == .searchField { return true }
        // Bekannt aus 1.2 (iPhone genauso): Das E-Mail-Feld der Anmeldung meldet „Text clipped“. Es ist ein einzeiliges
        // Systemfeld (TextField), das mit der Schrift mitwächst; das Audit misst es mit seiner festen Mindesthöhe.
        if b.auditType == .textClipped, e.elementType == .textField, e.label == "E-Mail-Adresse" { return true }
        // Bekannt aus 1.2 (iPhone 17 genauso, 7 Zeilen): Angaben im Gutschein-Detail (WertZeileUmbruchB) melden „Text clipped“.
        // Die Zeile wechselt per ViewThatFits auf untereinander, sobald der Text nicht mehr in eine Zeile passt; das Audit sieht
        // nur die einzeilige Fassung. Nur Warnung.
        // Werbung, Vorschau „Text zum Posten“: absichtlich höchstens 2 Zeilen (der ganze Text kommt per „Kopieren“). Bei 390 pt
        // Breite (schmales iPad-Fenster, genauso iPhone 17e/16e) wird sie gekürzt; bei 402 pt (iPhone 17) passt sie. Nur Warnung.
        if b.auditType == .textClipped, wo == "werbung", e.label.hasPrefix("„") {
            print("IPAD-AUDIT WARNUNG bekannt aus 1.2 (390 pt), Werbetext-Vorschau: \(e.label)")
            return true
        }
        if b.auditType == .textClipped, wo == "gutschein" {
            print("IPAD-AUDIT WARNUNG bekannt aus 1.2, Gutschein-Angabe: \(e.label)")
            return true
        }
        return false
    }
}

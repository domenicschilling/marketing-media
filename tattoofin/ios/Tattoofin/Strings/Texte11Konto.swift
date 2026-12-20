import Foundation

// Texte aus der Prüfrunde 1.1 (Konto, Abo, Werbung ohne Klarna), 23.11.2026.
// Gleiche Regeln wie Texte.swift: Deutsch, du-Form, kurz, keine Fachwörter. Kein Web-Preis, kein Bezahlen im Web.
// Klarna nur als Name, keine Raten-Aussage (sonst Pflichtsatz aus KlarnaTexte).

extension Texte {
    enum Konto11 {
        // Abo (Konto)
        /// Team-Mitglieder sehen im Apple-Fenster ihre eigene Apple-ID, nicht das Studio-Abo
        static let aboNurHauptadresse = "Das Abo verwaltet die Hauptadresse deines Studios."

        // Fehler direkt im Abschnitt
        static func nichtGespeichert(_ fehler: String) -> String { "Nicht gespeichert. \(fehler)" }
        static func nichtGeprueft(_ fehler: String) -> String { "Prüfen hat nicht geklappt. \(fehler)" }

        // Kauf im Abo-Bildschirm (statt des rohen StoreKit-Textes)
        static let kaufKeinNetz = "Keine Verbindung zum App Store. Prüf dein Internet und versuch es nochmal."
        static var kaufGesperrt: String { "Käufe sind auf diesem \(DiesesGeraet.name) gesperrt. Du erlaubst sie in den Einstellungen unter Bildschirmzeit." }
        static let kaufNichtVerfuegbar = "Das Abo gibt es in deinem App Store gerade nicht. Bitte versuch es später nochmal."
        static let kaufAllgemein = "Der Kauf hat nicht geklappt. Bitte versuch es nochmal."

        // Werbung ohne Klarna-Material
        static let klarnaAusTitel = "Klarna ist bei dir noch aus"
        static let klarnaAusInhaber = "Video und Beiträge oben werben mit Klarna. Schalte Klarna in deinem Stripe-Konto ein, bevor du das postest. Den Link zu deiner Zahlseite kannst du sofort teilen."
        static let klarnaAusTeam = "Video und Beiträge oben werben mit Klarna. Klarna schaltet der Inhaber im Stripe-Konto ein. Den Link zu deiner Zahlseite kannst du sofort teilen."
        static let ohneKlarnaText = "Video und Beiträge oben werben mit Klarna. Frag unser Team, ob Klarna bei dir dauerhaft dabei ist. Den Link zu deiner Zahlseite kannst du sofort teilen."
    }
}

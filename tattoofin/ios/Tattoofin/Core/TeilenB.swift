import UIKit

/// Nachricht selbst senden: WhatsApp, SMS, Kopieren. Tattoofin schreibt Kunden nie selbst.
@MainActor
enum TeilenB {
    /// WhatsApp mit fertigem Text öffnen. false, wenn WhatsApp nicht da ist (dann Teilen-Blatt zeigen).
    @discardableResult
    static func whatsapp(_ text: String) async -> Bool {
        var c = URLComponents()
        c.scheme = "whatsapp"
        c.host = "send"
        c.queryItems = [URLQueryItem(name: "text", value: text)]
        guard let url = c.url else { return false }
        return await UIApplication.shared.open(url)
    }

    /// SMS-App mit Text öffnen
    @discardableResult
    static func sms(_ text: String) async -> Bool {
        let body = text.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        guard let url = URL(string: "sms:&body=\(body)") else { return false }
        return await UIApplication.shared.open(url)
    }

    static func kopieren(_ text: String) {
        UIPasteboard.general.string = text
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }
}

/// Texte zum Erinnern (Entwurf 08, Studio kann ändern)
enum ErinnernText {
    /// Klarna nur mit dem Namen (KlarnaTexte: keine Raten-/Später-Aussage in der App)
    static func text(vorname: String?, studio: String, betragCent: Int, link: String, klarna: Bool) -> String {
        let anrede = vorname.map { "Hi \($0)," } ?? "Hi,"
        let wege = klarna ? "mit Karte, Apple Pay oder Klarna" : "mit Karte oder Apple Pay"
        return """
        \(anrede) dein Zahlungslink von \(studio) ist noch offen: \(Euro.text(betragCent)).

        Hier kannst du \(wege) zahlen:
        \(link)

        Danke dir!
        """
    }

    static func vorname(_ name: String?) -> String? {
        name?.split(separator: " ").first.map(String.init)
    }
}

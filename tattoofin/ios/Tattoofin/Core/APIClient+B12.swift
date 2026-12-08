import Foundation

// Endpunkte 1.2 (Server-Branch claude/tattoofin-app-1-2). Alle mit App-Token. Beträge in Cent.

struct HeuteAntwort: Codable, Sendable, Hashable {
    struct Letzte: Codable, Sendable, Hashable { var kunde: String?; var betragCent: Int; var bezahltAm: String? }
    struct Auszahlung: Codable, Sendable, Hashable { var betragCent: Int; var ankunftAm: String? }
    struct Offen: Codable, Sendable, Hashable, Identifiable {
        let id: String
        var kunde: String?
        var art: String?
        var betragCent: Int
        var gesamtpreisCent: Int?
        var createdAt: String?
        var erinnertAm: String?
    }
    var heuteCent: Int = 0
    var heuteAnzahl: Int = 0
    var letzte: Letzte?
    var woche: [Int] = []
    var wocheCent: Int = 0
    var naechsteAuszahlung: Auszahlung?
    var offen: [Offen] = []
    var offenCent: Int = 0
    var offenAnzahl: Int = 0
}

struct BerichtAntwort: Codable, Sendable, Hashable {
    struct Zahlart: Codable, Sendable, Hashable { var zahlart: String; var text: String?; var anzahl: Int; var summeCent: Int }
    struct Posten: Codable, Sendable, Hashable, Identifiable {
        let id: String
        var bezahltAm: String?
        var kunde: String?
        var art: String?
        var beschreibung: String?
        var zahlart: String?
        var zahlartText: String?
        var betragCent: Int
        var trinkgeldCent: Int?
        var erstattetCent: Int?
    }
    var monat: String
    var summeCent: Int = 0
    var anzahl: Int = 0
    var nachZahlart: [Zahlart] = []
    var trinkgeldCent: Int = 0
    var zurueckCent: Int = 0
    var zurueckAnzahl: Int = 0
    var zahlungen: [Posten] = []
}

struct TerminalToken: Codable, Sendable { var secret: String; var locationId: String? }
struct TerminalZahlung: Codable, Sendable { var id: String; var clientSecret: String; var paymentIntentId: String?; var betragCent: Int? }

/// Gründe für „Geld zurückgeben“
enum RueckgabeGrund: String, CaseIterable, Sendable, Codable {
    case abgesagt, falscher_betrag, doppelt, anderer
    var text: String {
        switch self {
        case .abgesagt: "Kunde hat abgesagt"
        case .falscher_betrag: "Falscher Betrag"
        case .doppelt: "Doppelt bezahlt"
        case .anderer: "Anderer Grund"
        }
    }
}

extension APIClient {
    func heute() async throws -> HeuteAntwort { try await senden("GET", "api/app/heute") }

    /// Studio hat selbst erinnert (der Server schickt nichts)
    func erinnertMerken(_ id: String) async throws {
        struct B: Encodable, Sendable {}
        let _: OK = try await senden("POST", "api/app/zahlung/\(id)/erinnert", body: B())
    }

    /// Geld zurückgeben (nur Inhaber). Antwort: neuer Stand der Zahlung
    func zurueckgeben(_ id: String, cent: Int, grund: RueckgabeGrund) async throws -> Zahlung {
        struct B: Encodable, Sendable { let betragCent: Int; let grund: String }
        let daten = try await senden("POST", "api/portal/erstattung/\(id)", body: B(betragCent: cent, grund: grund.rawValue), als: ZahlungOderHuelle.self)
        guard let z = daten.zahlung else { throw APIFehler.unbekannt }
        return z
    }

    func bericht(monat: String) async throws -> BerichtAntwort {
        try await senden("GET", "api/app/bericht", query: [URLQueryItem(name: "monat", value: monat)])
    }

    func berichtCSV(monat: String) async throws -> Data {
        try await daten("api/app/bericht", query: [URLQueryItem(name: "monat", value: monat), URLQueryItem(name: "format", value: "csv")])
    }

    /// Gutschein bar im Studio bezahlt: sofort gültig, ohne Online-Zahlung
    func gutscheinBar(cent: Int, fuer: String?) async throws -> Zahlung {
        struct B: Encodable, Sendable { let betragCent: Int; let fuer: String? }
        let d = try await senden("POST", "api/app/gutschein-bar", body: B(betragCent: cent, fuer: fuer), als: ZahlungOderHuelle.self)
        guard let z = d.zahlung else { throw APIFehler.unbekannt }
        return z
    }

    func terminalToken() async throws -> TerminalToken {
        struct B: Encodable, Sendable {}
        return try await senden("POST", "api/app/terminal/token", body: B())
    }

    func terminalZahlung(cent: Int, art: String, kunde: String?, gesamtpreisCent: Int?) async throws -> TerminalZahlung {
        struct B: Encodable, Sendable { let betragCent: Int; let art: String; let kunde: String?; let gesamtpreisCent: Int? }
        return try await senden("POST", "api/app/terminal/zahlung", body: B(betragCent: cent, art: art, kunde: kunde, gesamtpreisCent: gesamtpreisCent))
    }
}

/// Server antwortet je nach Endpunkt mit der Zahlung direkt oder als { zahlung: … } / { gutschein: … }
struct ZahlungOderHuelle: Decodable, Sendable {
    var zahlung: Zahlung?
    init(from decoder: Decoder) throws {
        struct H: Decodable { var zahlung: Zahlung?; var gutschein: Zahlung? }
        if let h = try? H(from: decoder), let z = h.zahlung ?? h.gutschein { zahlung = z; return }
        zahlung = try? Zahlung(from: decoder)
    }
}

import Foundation

// Admin in der App 1.2 (nur Inhaber mit Admin-Adresse, Server prüft: auth.mjs isAdmin → appAdminEmail).
// Endpunkte und Felder aus netlify/functions/admin.mjs und _lib/admin-uebersicht.mjs. Alles optional: fehlt ein Feld,
// zeigt die App nichts an statt zu raten.

/// GET /api/admin/uebersicht?monat=YYYY-MM (Auszug: Kennzahlen)
struct AdminUebersicht: Decodable, Sendable, Hashable {
    struct Zahlend: Decodable, Sendable, Hashable {
        var gesamt: Int?
        var web: Int?
        var apple: Int?
        var live: Int?
        var kostenlos: Int?
        var probe: Int?
    }
    struct Umsatz: Decodable, Sendable, Hashable { var cent: Int?; var zahlungen: Int? }
    struct StripeEinnahmen: Decodable, Sendable, Hashable {
        var bruttoCent: Int?
        var nettoCent: Int?
        var rechnungen: Int?
        var erstattetCent: Int?
        var unvollstaendig: Bool?
        var fehler: String?
    }
    struct AppleEinnahmen: Decodable, Sendable, Hashable { var abos: Int? }
    struct Einnahmen: Decodable, Sendable, Hashable {
        var stripe: StripeEinnahmen?
        var aboVertragNettoCent: Int?
        var webAbos: Int?
        var apple: AppleEinnahmen?
    }
    struct Kennzahlen: Decodable, Sendable, Hashable {
        var zahlend: Zahlend?
        var einrichtung: Int?
        var rechnungOffen: Int?
        var abgebrochen14: Int?
        var zahlungFehlgeschlagen14: Int?
        var umsatzStudios: Umsatz?
        var einnahmen: Einnahmen?
        var tests: Int?
        var aboGesperrt: Int?
    }
    struct Mail: Decodable, Sendable, Hashable { var ok: Bool?; var anzahl: Int?; var letzterFehler: String? }

    var stand: String?
    var monat: String?
    var kennzahlen: Kennzahlen?
    var mail: Mail?
}

/// Abo-Sperre und Hand-Freischaltung (wie der Server sie speichert)
struct AdminAboSperre: Decodable, Sendable, Hashable { var seit: String?; var grund: String?; var quelle: String?; var ab: String? }
struct AdminAboAusnahme: Decodable, Sendable, Hashable { var am: String?; var durch: String?; var grund: String? }
struct AdminGratismonat: Decodable, Sendable, Hashable {
    var bisTag: String?
    var ende: String?
    var abgelaufen: Bool?
}

/// Eintrag aus GET /api/admin/studios
struct AdminStudio: Decodable, Sendable, Hashable, Identifiable {
    let id: String
    var firma: String?
    var ort: String?
    var email: String?
    var status: String?
    var statusText: String?
    var createdAt: String?
    var goLiveAt: String?
    var zahlungen: Int?
    var offen: Int?
    var umsatzCent: Int?
    var stripe: String?
    var paket: String?
    var testBis: String?
    var aboGesperrt: Bool?
    var aboSperre: AdminAboSperre?
    var aboAusnahme: AdminAboAusnahme?
    var gratismonat: AdminGratismonat?

    var name: String { firma?.leerAlsNil ?? "(ohne Namen)" }

    /// Status-Abzeichen: gesperrt / Gratismonat / Abo offen / aktiv / sonst Server-Text
    var abzeichen: AdminStatus { AdminStatus.von(status: status, statusText: statusText, gesperrt: aboGesperrt == true, gratismonat: gratismonat) }

    private enum CodingKeys: String, CodingKey {
        case id, firma, ort, email, status, statusText, createdAt, goLiveAt, zahlungen, offen, umsatzCent, stripe, paket, testBis
        case aboGesperrt, aboSperre, aboAusnahme, gratismonat
    }

    init(id: String, firma: String? = nil, status: String? = nil, aboGesperrt: Bool? = nil, gratismonat: AdminGratismonat? = nil) {
        self.id = id
        self.firma = firma
        self.status = status
        self.aboGesperrt = aboGesperrt
        self.gratismonat = gratismonat
    }

    init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        firma = try? c.decodeIfPresent(String.self, forKey: .firma)
        ort = try? c.decodeIfPresent(String.self, forKey: .ort)
        email = try? c.decodeIfPresent(String.self, forKey: .email)
        status = try? c.decodeIfPresent(String.self, forKey: .status)
        statusText = try? c.decodeIfPresent(String.self, forKey: .statusText)
        createdAt = try? c.decodeIfPresent(String.self, forKey: .createdAt)
        goLiveAt = try? c.decodeIfPresent(String.self, forKey: .goLiveAt)
        zahlungen = try? c.decodeIfPresent(Int.self, forKey: .zahlungen)
        offen = try? c.decodeIfPresent(Int.self, forKey: .offen)
        umsatzCent = try? c.decodeIfPresent(Int.self, forKey: .umsatzCent)
        stripe = try? c.decodeIfPresent(String.self, forKey: .stripe)
        // In /studios ein Text, in /uebersicht ein Objekt {name, preis}: beides annehmen
        if let p = try? c.decodeIfPresent(String.self, forKey: .paket) {
            paket = p
        } else if let p = try? c.decodeIfPresent(PaketObjekt.self, forKey: .paket) {
            paket = p.name
        }
        testBis = try? c.decodeIfPresent(String.self, forKey: .testBis)
        aboGesperrt = try? c.decodeIfPresent(Bool.self, forKey: .aboGesperrt)
        aboSperre = try? c.decodeIfPresent(AdminAboSperre.self, forKey: .aboSperre)
        aboAusnahme = try? c.decodeIfPresent(AdminAboAusnahme.self, forKey: .aboAusnahme)
        gratismonat = try? c.decodeIfPresent(AdminGratismonat.self, forKey: .gratismonat)
    }

    private struct PaketObjekt: Decodable { var name: String? }
}

enum AdminStatus: Equatable, Sendable {
    case gesperrt, gratismonat, aboOffen, aktiv, anderer(String)

    var text: String {
        switch self {
        case .gesperrt: "gesperrt"
        case .gratismonat: "Gratismonat"
        case .aboOffen: "Abo offen"
        case .aktiv: "aktiv"
        case .anderer(let t): t
        }
    }

    var art: AbzeichenArt {
        switch self {
        case .gesperrt: .rot
        case .gratismonat, .aboOffen: .offen
        case .aktiv: .bezahlt
        case .anderer: .neutral
        }
    }

    static func von(status: String?, statusText: String?, gesperrt: Bool, gratismonat: AdminGratismonat?) -> AdminStatus {
        if gesperrt { return .gesperrt }
        if let g = gratismonat {
            return g.abgelaufen == true ? .aboOffen : .gratismonat
        }
        if status == "zahlung_offen" { return .aboOffen }
        if status == "live" { return .aktiv }
        return .anderer(statusText?.leerAlsNil ?? status?.leerAlsNil ?? "unbekannt")
    }
}

/// GET /api/admin/studio/:id → { studio, zahlungen, abrechnungen } (Studio roh aus dem Speicher; nur, was die App zeigt)
struct AdminStudioDetail: Decodable, Sendable {
    struct Roh: Decodable, Sendable, Hashable {
        var id: String?
        var firma: String?
        var inhaber: String?
        var email: String?
        var telefon: String?
        var ort: String?
        var status: String?
        var createdAt: String?
        var goLiveAt: String?
        var paket: String?
        var zahlart: String?
        var aboSperre: AdminAboSperre?
        var aboAusnahme: AdminAboAusnahme?
        var gratismonat: AdminGratismonat?
        var demo: Bool?
        var sandbox: Bool?
    }
    struct ZahlungKurz: Decodable, Sendable, Hashable {
        var status: String?
        var betragCent: Int?
        var bezahltAm: String?
    }

    var studio: Roh
    var zahlungen: [ZahlungKurz]

    private enum CodingKeys: String, CodingKey { case studio, zahlungen }

    init(studio: Roh, zahlungen: [ZahlungKurz] = []) {
        self.studio = studio
        self.zahlungen = zahlungen
    }

    init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        studio = (try? c.decode(Roh.self, forKey: .studio)) ?? Roh()
        zahlungen = (try? c.decode([Tolerant<ZahlungKurz>].self, forKey: .zahlungen))?.compactMap(\.wert) ?? []
    }

    var bezahlt: [ZahlungKurz] { zahlungen.filter { $0.status == "bezahlt" } }
    var umsatzCent: Int { bezahlt.reduce(0) { $0 + ($1.betragCent ?? 0) } }
}

/// Ein Listeneintrag, der beim Dekodieren nicht scheitern darf
struct Tolerant<T: Decodable & Sendable>: Decodable, Sendable {
    var wert: T?
    init(from decoder: any Decoder) throws { wert = try? T(from: decoder) }
}

/// POST /api/admin/studio/:id/abo-pruefen
struct AdminAboPruefung: Decodable, Sendable, Hashable {
    var urteil: String?
    var grund: String?
    var aboStatus: String?
    var ausgefuehrt: String?
    var aboGesperrt: Bool?

    var text: String {
        let u: String = switch urteil {
        case "frei": "Abo läuft"
        case "sperren": "Abo nicht bezahlt"
        case "zweifel": "Unklar, bitte im Web-Admin ansehen"
        case "nicht_betroffen": "Nicht betroffen"
        default: urteil ?? "–"
        }
        return [u, grund?.leerAlsNil, aboStatus.map { "Stripe: \($0)" }, ausgefuehrt?.leerAlsNil].compactMap { $0 }.joined(separator: " · ")
    }
}

/// POST /api/admin/studio/:id/login-link
struct AdminLink: Decodable, Sendable, Hashable { var url: String?; var gueltig: String? }

/// POST /api/admin/einladen { art: "gratismonat" }
struct AdminEinladung: Decodable, Sendable, Hashable {
    var ok: Bool?
    var link: String?
    var gesendet: Bool?
}

extension APIClient {
    func adminUebersicht(monat: String) async throws -> AdminUebersicht {
        try await senden("GET", "api/admin/uebersicht", query: [URLQueryItem(name: "monat", value: monat)])
    }

    func adminStudios() async throws -> [AdminStudio] {
        let liste: [Tolerant<AdminStudio>] = try await senden("GET", "api/admin/studios")
        return liste.compactMap(\.wert)
    }

    func adminStudio(_ id: String) async throws -> AdminStudioDetail {
        try await senden("GET", "api/admin/studio/\(Self.pfadTeil(id))")
    }

    /// Abo bei Stripe prüfen. ausfuehren: true wendet das Ergebnis an (die App nutzt das nur zum Aufheben einer Sperre).
    func adminAboPruefen(_ id: String, ausfuehren: Bool = false) async throws -> AdminAboPruefung {
        struct B: Encodable, Sendable { let ausfuehren: Bool }
        return try await senden("POST", "api/admin/studio/\(Self.pfadTeil(id))/abo-pruefen", body: B(ausfuehren: ausfuehren))
    }

    func adminAboFreischalten(_ id: String, grund: String) async throws {
        struct B: Encodable, Sendable { let grund: String }
        struct Egal: Decodable, Sendable {}
        let _: Egal = try await senden("POST", "api/admin/studio/\(Self.pfadTeil(id))/abo-freischalten", body: B(grund: grund))
    }

    func adminLoginLink(_ id: String) async throws -> AdminLink {
        struct B: Encodable, Sendable {}
        return try await senden("POST", "api/admin/studio/\(Self.pfadTeil(id))/login-link", body: B())
    }

    func adminEinladen(firma: String, email: String) async throws -> AdminEinladung {
        struct B: Encodable, Sendable { let art = "gratismonat"; let email: String; let firma: String; let senden = true }
        return try await senden("POST", "api/admin/einladen", body: B(email: email, firma: firma))
    }

    /// Studio-IDs nur mit erlaubten Zeichen in den Pfad
    nonisolated static func pfadTeil(_ id: String) -> String {
        id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/"))) ?? id
    }
}

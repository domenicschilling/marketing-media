import Foundation
import Observation

/// Eintrag aus GET /api/app/studios (Studio-Wechsel)
struct StudioWahl: Codable, Sendable, Hashable, Identifiable {
    let id: String
    var firma: String?
    var ort: String?
    var rolle: String?
    var aktuell: Bool?
}

extension APIClient {
    /// Studios, zwischen denen diese Adresse wechseln darf (das aktuelle ist dabei)
    func studios() async throws -> [StudioWahl] {
        struct A: Decodable, Sendable { var studios: [StudioWahl]? }
        let a: A = try await senden("GET", "api/app/studios")
        return a.studios ?? []
    }

    /// Neues Gerätetoken fürs andere Studio derselben Adresse (ohne neuen Code)
    func wechseln(studioId: String, geraet: GeraetAngaben) async throws -> AnmeldenAntwort {
        struct B: Encodable, Sendable { let studioId: String; let geraet: GeraetAngaben }
        return try await senden("POST", "api/app/wechseln", body: B(studioId: studioId, geraet: geraet))
    }
}

/// Tokens je Studio im Schlüsselbund („app-token.<studioId>“), damit ein Wechsel zurück kein weiteres Gerät anlegt
/// (sonst kämen Mitteilungen doppelt). Das aktive Token liegt zusätzlich wie bisher unter „app-token“.
/// Mitteilungen: Jedes Studio behält sein eigenes Gerät mit Push-Token, also kommen Zahlungen aller Studios an
/// (der Server schreibt dann den Studionamen dazu).
enum StudioTokens {
    private static let schluessel = "tf.studioTokens"
    private static func konto(_ id: String) -> String { KeychainStore.tokenKonto + "." + id }

    static var ids: [String] { UserDefaults.standard.stringArray(forKey: schluessel) ?? [] }

    private static let infoSchluessel = "tf.studioSitzungen"

    static func merken(_ token: String, info: SitzungInfo) {
        KeychainStore.speichern(Data(token.utf8), konto: konto(info.studioId))
        var l = ids.filter { $0 != info.studioId }; l.append(info.studioId)
        UserDefaults.standard.set(l, forKey: schluessel)
        var m = infos; m[info.studioId] = info
        UserDefaults.standard.set(try? JSONEncoder().encode(m), forKey: infoSchluessel)  // ds-ok: lokaler Speicher, nicht geheim
    }

    private static var infos: [String: SitzungInfo] {
        UserDefaults.standard.data(forKey: infoSchluessel).flatMap { try? JSONDecoder().decode([String: SitzungInfo].self, from: $0) } ?? [:]  // ds-ok: fehlt = leer
    }

    static func info(_ studioId: String) -> SitzungInfo? { infos[studioId] }

    static func token(_ studioId: String) -> String? {
        KeychainStore.lesen(konto: konto(studioId)).flatMap { String(data: $0, encoding: .utf8) }
    }

    static func vergessen(_ studioId: String) {
        KeychainStore.loeschen(konto: konto(studioId))
        UserDefaults.standard.set(ids.filter { $0 != studioId }, forKey: schluessel)
        var m = infos; m[studioId] = nil
        UserDefaults.standard.set(try? JSONEncoder().encode(m), forKey: infoSchluessel)  // ds-ok: lokaler Speicher
    }

    static func alleVergessen() {
        for id in ids { KeychainStore.loeschen(konto: konto(id)) }
        UserDefaults.standard.removeObject(forKey: schluessel)
        UserDefaults.standard.removeObject(forKey: infoSchluessel)
    }
}

/// Liste für den Wechsel am Konto-Knopf. Nur sichtbar, wenn die Adresse zu mehr als einem Studio gehört.
@MainActor
@Observable
final class StudioWechselStore {
    static let shared = StudioWechselStore()
    private(set) var studios: [StudioWahl] = []
    var wechseltZu: String?
    var fehler: String?
    private init() {}

    var mehrere: Bool { studios.count > 1 }

    func laden() async {
        do { studios = try await APIClient.shared.studios() } catch { /* ds-ok: ohne Liste bleibt der Konto-Knopf wie bisher */ }
    }

    func leeren() { studios = []; wechseltZu = nil; fehler = nil }
}

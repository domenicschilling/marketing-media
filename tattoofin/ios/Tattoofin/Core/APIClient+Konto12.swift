import Foundation

// Konto 1.2: Trinkgeld-Einstellung des Studios (PATCH /api/portal/kontakt { trinkgeld }, nur Inhaber; portal.mjs)

extension APIClient {
    /// Trinkgeld auf der Zahlseite anbieten (Standard an). Antwort wird nicht gebraucht: danach lädt die App das Portal neu.
    func trinkgeldSpeichern(_ an: Bool) async throws {
        struct B: Encodable, Sendable { let trinkgeld: Bool }
        struct Egal: Decodable, Sendable {}
        let _: Egal = try await senden("PATCH", "api/portal/kontakt", body: B(trinkgeld: an))
    }
}

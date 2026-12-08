import Foundation
import Observation

/// Daten der Startseite „Heute“. Quelle: GET /api/app/heute. Fällt der Endpunkt aus (älterer Server, kein Netz),
/// rechnet die App Tag, Woche und Offenes aus der Zahlungsliste selbst (ohne nächste Auszahlung).
@MainActor
@Observable
final class HeuteStore {
    static let shared = HeuteStore()

    var daten: HeuteAntwort?
    var laedt = false
    var fehler: String?

    func laden(portal: PortalStore) async {
        laedt = true
        defer { laedt = false }
        do {
            daten = try await APIClient.shared.heute()
            fehler = nil
        } catch {
            daten = HeuteRechner.aus(zahlungen: portal.zahlungen)
            fehler = portal.zahlungen.isEmpty ? fehlerText(error) : nil
        }
    }

    /// Nach „Erinnern“ sofort zeigen, ohne neu zu laden
    func erinnert(_ id: String, am: Date = .now) {
        guard var d = daten, let i = d.offen.firstIndex(where: { $0.id == id }) else { return }
        d.offen[i].erinnertAm = am.formatted(.iso8601)
        daten = d
    }

    func leeren() { daten = nil; fehler = nil }
}

/// Rechnet „Heute“ aus einer Zahlungsliste. Regeln wie der Server: Zurückgegebenes zählt nicht mit,
/// offen = noch nicht bezahlte Links, älteste zuerst. Wird auch in Tests geprüft.
enum HeuteRechner {
    static func nettoCent(_ z: Zahlung) -> Int {
        max(0, z.betragCent + (z.trinkgeldCent ?? 0) - (z.erstattetCent ?? 0))
    }

    static func zaehlt(_ z: Zahlung) -> Bool {
        z.istBezahlt || z.status == "erstattet"
    }

    static func aus(zahlungen: [Zahlung], jetzt: Date = .now) -> HeuteAntwort {
        let k = DatumB.kalender
        var a = HeuteAntwort()
        let bezahlt = zahlungen.filter(zaehlt).compactMap { z -> (Zahlung, Date)? in
            guard let d = Datum.parse(z.bezahltAm ?? z.createdAt) else { return nil }
            return (z, d)
        }
        let heute = bezahlt.filter { k.isDate($0.1, inSameDayAs: jetzt) }
        a.heuteCent = heute.reduce(0) { $0 + nettoCent($1.0) }
        a.heuteAnzahl = heute.filter { nettoCent($0.0) > 0 }.count
        if let l = heute.max(by: { $0.1 < $1.1 }) {
            a.letzte = .init(kunde: l.0.kunde, betragCent: nettoCent(l.0), bezahltAm: l.0.bezahltAm)
        }
        let wochenstart = k.dateInterval(of: .weekOfYear, for: jetzt)?.start ?? jetzt
        a.woche = (0..<7).map { i in
            let tag = k.date(byAdding: .day, value: i, to: wochenstart) ?? wochenstart
            return bezahlt.filter { k.isDate($0.1, inSameDayAs: tag) }.reduce(0) { $0 + nettoCent($1.0) }
        }
        a.wocheCent = a.woche.reduce(0, +)
        let offen = zahlungen.filter { $0.istOffen && $0.art != "zahlseite" }
            .sorted { (Datum.parse($0.createdAt) ?? .distantPast) < (Datum.parse($1.createdAt) ?? .distantPast) }
        a.offen = offen.map { .init(id: $0.id, kunde: $0.kunde, art: $0.art, betragCent: $0.betragCent,
                                    gesamtpreisCent: $0.gesamtpreisCent, createdAt: $0.createdAt, erinnertAm: $0.erinnertAm) }
        a.offenCent = offen.reduce(0) { $0 + $1.betragCent }
        a.offenAnzahl = offen.count
        return a
    }
}

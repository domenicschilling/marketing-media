import Foundation
import Testing
@testable import Tattoofin

/// App 1.2 (Richtung B), Teil 1: Heute-Rechnung, Erinnern-Text, Kürzel
@MainActor
struct B12Teil1Tests {
    private func zahlung(_ json: String) throws -> Zahlung {
        try JSONDecoder().decode(Zahlung.self, from: Data(json.utf8))
    }

    @Test func nettoMitTrinkgeldUndRueckgabe() throws {
        let z = try zahlung(#"{"id":"z1","status":"bezahlt","betragCent":30000,"trinkgeldCent":2000,"erstattetCent":5000}"#)
        #expect(HeuteRechner.nettoCent(z) == 27000)
        #expect(HeuteRechner.zaehlt(z))
        let offen = try zahlung(#"{"id":"z2","status":"offen","betragCent":10000}"#)
        #expect(!HeuteRechner.zaehlt(offen))
        let ganzZurueck = try zahlung(#"{"id":"z3","status":"erstattet","betragCent":10000,"erstattetCent":10000}"#)
        #expect(HeuteRechner.zaehlt(ganzZurueck) && HeuteRechner.nettoCent(ganzZurueck) == 0)
    }

    @Test func heuteSummeNurVonHeute() throws {
        let jetzt = ISO8601DateFormatter().date(from: "2026-12-08T12:00:00Z")!
        let a = try zahlung(#"{"id":"a","status":"bezahlt","betragCent":15000,"trinkgeldCent":1000,"kunde":"Mia Beispiel","bezahltAm":"2026-12-08T10:00:00.000Z"}"#)
        let b = try zahlung(#"{"id":"b","status":"bezahlt","betragCent":20000,"bezahltAm":"2026-12-07T10:00:00.000Z"}"#)
        let c = try zahlung(#"{"id":"c","status":"offen","betragCent":50000,"createdAt":"2026-12-08T09:00:00.000Z"}"#)
        let h = HeuteRechner.aus(zahlungen: [a, b, c], jetzt: jetzt)
        #expect(h.heuteCent == 16000)
        #expect(h.heuteAnzahl == 1)
        #expect(h.letzte?.kunde == "Mia Beispiel")
    }

    /// Klarna nur als Name, nie „Raten“ oder „später zahlen“ (KlarnaTexte-Regel)
    @Test func erinnernTextKlarnaNurName() {
        let t = ErinnernText.text(vorname: "Lena", studio: "Ink Studio", betragCent: 200000, link: "https://x", klarna: true)
        #expect(t.contains("Klarna"))
        #expect(t.hasPrefix("Hi Lena,"))
        for wort in ["Rate", "später", "Raten"] { #expect(!t.contains(wort), "„\(wort)“") }
        let ohne = ErinnernText.text(vorname: nil, studio: "Ink Studio", betragCent: 100, link: "https://x", klarna: false)
        #expect(!ohne.contains("Klarna") && ohne.hasPrefix("Hi,"))
        #expect(ErinnernText.vorname("Lena Beispiel") == "Lena")
        #expect(ErinnernText.vorname(nil) == nil)
    }

    @Test func studioKuerzel() {
        #expect(StudioAvatar.kuerzel("Ink Studio Bamberg") == "B")
        #expect(StudioAvatar.kuerzel("Mia Beispiel") == "MB")
        #expect(StudioAvatar.kuerzel("") == "TF")
    }
}

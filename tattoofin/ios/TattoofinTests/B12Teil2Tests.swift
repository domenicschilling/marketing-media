import Foundation
import Testing
@testable import Tattoofin

/// App 1.2 Gestaltung B, Teil 2: Monatsbericht-Export, Admin-Modelle, Gutschein-Regeln, Kürzel.
@MainActor
@Suite("1.2 B Teil 2")
struct B12Teil2Tests {

    private func json<T: Decodable>(_ s: String, _ t: T.Type) throws -> T {
        try JSONDecoder().decode(T.self, from: Data(s.utf8))
    }

    // MARK: Bericht

    private var bericht: BerichtAntwort {
        BerichtAntwort(monat: "2026-11", summeCent: 108_000, anzahl: 2,
                       nachZahlart: [.init(zahlart: "karte", text: "Karte", anzahl: 2, summeCent: 108_000)],
                       trinkgeldCent: 1_000, zurueckCent: 500, zurueckAnzahl: 1,
                       zahlungen: [
                           .init(id: "a", bezahltAm: "2026-11-03T10:00:00Z", kunde: "Mia; Test", art: "anzahlung",
                                 beschreibung: "Rose \"klein\"", zahlart: "karte", zahlartText: nil,
                                 betragCent: 100_050, trinkgeldCent: 1_000, erstattetCent: nil),
                           .init(id: "b", bezahltAm: nil, kunde: nil, art: nil, beschreibung: nil, zahlart: nil,
                                 zahlartText: "Apple Pay", betragCent: 7_950, trinkgeldCent: nil, erstattetCent: 500),
                       ])
    }

    @Test func csvFormat() throws {
        let d = BerichtExport.csv(bericht)
        #expect(Array(d.prefix(3)) == [0xEF, 0xBB, 0xBF])
        let text = try #require(String(data: d.dropFirst(3), encoding: .utf8))
        let zeilen = text.components(separatedBy: "\r\n")
        #expect(zeilen[0] == "Datum;Kunde;Art;Beschreibung;Zahlart;Betrag;Trinkgeld;Zurückgegeben")
        #expect(zeilen[1] == "03.11.2026;\"Mia; Test\";anzahlung;\"Rose \"\"klein\"\"\";Karte;1000,50;10,00;0,00")
        #expect(zeilen[2] == ";;;;Apple Pay;79,50;0,00;5,00")
        #expect(zeilen.contains("Summe;;;;;1080,00;10,00;5,00"))
    }

    @Test func zahlUndDateiname() {
        #expect(BerichtExport.zahl(5) == "0,05")
        #expect(BerichtExport.zahl(-12_345) == "-123,45")
        #expect(BerichtExport.dateiname(studio: "Ink & Soul", monat: "2026-11", art: .pdf) == "Bericht-Ink-Soul-2026-11.pdf")
        #expect(BerichtExport.dateiname(studio: "", monat: "2026-11", art: .csv) == "Bericht-Studio-2026-11.csv")
    }

    @Test func pdfEntsteht() {
        let d = BerichtExport.pdf(bericht, studio: "Teststudio")
        #expect(d.count > 500)
        #expect(String(decoding: d.prefix(5), as: UTF8.self) == "%PDF-")
    }

    @Test func monatWechsel() {
        #expect(MonatWahlB.verschoben("2026-01", um: -1) == "2025-12")
        #expect(MonatWahlB.verschoben("2026-12", um: 1) == "2027-01")
        #expect(MonatWahlB.name("2026-11") == "November 2026")
    }

    // MARK: Admin

    @Test func adminStudioTolerant() throws {
        let s = try json(#"{"id":"s1","paket":{"name":"Pro"},"aboGesperrt":true,"unbekannt":5}"#, AdminStudio.self)
        #expect(s.paket == "Pro")
        #expect(s.abzeichen == .gesperrt)
        #expect(s.name == "(ohne Namen)")
        let t = try json(#"{"id":"s2","firma":"Ink","paket":"Basis","status":"live"}"#, AdminStudio.self)
        #expect(t.paket == "Basis")
        #expect(t.abzeichen == .aktiv)
    }

    @Test func adminDetailUndPruefung() throws {
        let d = try json(#"{"studio":{"firma":"Ink","aboSperre":{"seit":"2026-11-01"}},"zahlungen":[{"status":"bezahlt","betragCent":5000},{"status":"offen","betragCent":900},{"kaputt":true}]}"#, AdminStudioDetail.self)
        #expect(d.studio.firma == "Ink")
        #expect(d.bezahlt.count == 1)
        #expect(d.umsatzCent == 5000)
        let p = try json(#"{"urteil":"frei","aboStatus":"active"}"#, AdminAboPruefung.self)
        #expect(p.text == "Abo läuft · Stripe: active")
        _ = try json("{}", AdminUebersicht.self)
    }

    @Test func adminStatus() {
        #expect(AdminStatus.von(status: "live", statusText: nil, gesperrt: true, gratismonat: nil) == .gesperrt)
        #expect(AdminStatus.von(status: "live", statusText: nil, gesperrt: false, gratismonat: AdminGratismonat(bisTag: "2026-12-31")) == .gratismonat)
        #expect(AdminStatus.von(status: nil, statusText: nil, gesperrt: false, gratismonat: AdminGratismonat(abgelaufen: true)) == .aboOffen)
        #expect(AdminStatus.von(status: "zahlung_offen", statusText: nil, gesperrt: false, gratismonat: nil) == .aboOffen)
        #expect(AdminStatus.von(status: "einrichtung", statusText: "Einrichtung", gesperrt: false, gratismonat: nil) == .anderer("Einrichtung"))
        #expect(AdminStatus.gesperrt.art == .rot)
    }

    // MARK: Gutscheine, Kürzel

    @Test func gutscheinRegeln() {
        #expect(GutscheinKopfZahlen([]) == GutscheinKopfZahlen([]))
        #expect(GutscheinKopfZahlen([]).offenCent == 0)
        let kauf = DatumB.kalender.date(from: DateComponents(year: 2026, month: 12, day: 8, hour: 12))!
        let bis = TexteB12Teil2.gueltigBis(kauf: kauf)
        let t = DatumB.kalender.dateComponents([.year, .month, .day], from: bis)
        #expect(t.year == 2029 && t.month == 12 && t.day == 31)
        #expect(TexteB12Teil2.datumLang(bis) == "31. Dezember 2029")
    }

    @Test func kuerzel() {
        #expect(StudioAvatar.kuerzel("Ink Soul") == "IS")
        #expect(StudioAvatar.kuerzel("") == "TF")
    }
}

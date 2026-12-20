import Foundation

/// Texte und kleine Regeln 1.2 (Teil 2): Gutscheine, Werbung, Konto, Bericht, Admin, Sperre. Einfache Sprache.
enum TexteB12Teil2 {
    // MARK: Gutscheine

    static func einloesbar(_ n: Int) -> String {
        switch n {
        case 0: "Kein Gutschein offen"
        case 1: "1 Gutschein noch einlösbar"
        default: "\(n) Gutscheine noch einlösbar"
        }
    }

    /// „GS-AB12-CD34 · verkauft 1. Dez.“, „… · eingelöst 21. Nov.“, ohne Code: „noch nicht bezahlt“
    static func gutscheinUnterzeile(_ z: Zahlung) -> String {
        let g = z.gutschein ?? GutscheinInfo()
        var teile: [String] = []
        if let c = g.code?.leerAlsNil { teile.append(c) }
        if g.status == "eingeloest", let d = Datum.parse(g.eingeloestAm) {
            teile.append("eingelöst \(DatumB.tagMonat(d))")
        } else if let d = Datum.parse(g.ausgestelltAm ?? z.bezahltAm) {
            teile.append("verkauft \(DatumB.tagMonat(d))")
        } else if g.code == nil {
            teile.append("noch nicht bezahlt")
        }
        return teile.joined(separator: " · ")
    }

    /// Abzeichen-Text und -Art für einen Gutschein
    static func gutscheinStatus(_ z: Zahlung) -> (String, AbzeichenArt) {
        switch z.gutscheinStatus {
        case "gueltig":
            let rest = z.gutscheinRestCent
            if rest > 0, rest < z.gutscheinWertCent { return ("Rest \(Euro.text(rest))", .offen) }
            return ("Gültig", .bezahlt)
        case "eingeloest": return ("Eingelöst", .neutral)
        case "abgelaufen": return ("Abgelaufen", .rot)
        case "storniert": return ("Storniert", .neutral)
        case "erstattet": return ("Zurückgegeben", .zurueck)
        default: return ("Nicht bezahlt", .offen)
        }
    }

    /// Gültig bis: 31. Dezember im dritten Jahr nach dem Kauf (gleiche Regel wie der Server, _lib/gutschein.mjs gueltigBis)
    static func gueltigBis(kauf: Date = .now) -> Date {
        let k = DatumB.kalender
        let jahr = k.component(.year, from: kauf) + 3
        return k.date(from: DateComponents(year: jahr, month: 12, day: 31, hour: 12)) ?? kauf
    }

    static func datumLang(_ d: Date) -> String {
        var f = Date.FormatStyle.dateTime.day().month(.wide).year().locale(DatumB.de)
        f.timeZone = DatumB.zone
        return d.formatted(f)
    }

    /// Betrag ohne Cent, wenn glatt („100 €“), sonst mit („75,50 €“)
    static func euroKurz(_ cent: Int) -> String {
        if cent % 100 == 0 {
            let f = NumberFormatter()
            f.locale = DatumB.de
            f.numberStyle = .decimal
            f.groupingSeparator = "."
            f.usesGroupingSeparator = true
            return (f.string(from: NSNumber(value: cent / 100)) ?? "\(cent / 100)") + "\u{00A0}€"
        }
        return Euro.text(cent)
    }

    // MARK: Konto

    static func personen(_ n: Int) -> String { n == 1 ? "1 Person" : "\(n) Personen" }
    static func iphones(_ n: Int) -> String {
        // iPad: allgemein „Geräte“ (es können iPhones und iPads sein)
        if DiesesGeraet.istIPad { return n == 1 ? "1 Gerät angemeldet" : "\(n) Geräte angemeldet" }
        return n == 1 ? "1 iPhone angemeldet" : "\(n) iPhones angemeldet"
    }

    // MARK: Bericht

    static func zahlungen(_ n: Int) -> String { n == 1 ? "1 Zahlung" : "\(n) Zahlungen" }

    // MARK: Sperre

    static let sperreTitel = "Dein Zugang ist gesperrt."
    static let sperreText = "Bitte melde dich bei Tattoofin:"
    static let tattoofinMail = "info@tattoofin.de"
}

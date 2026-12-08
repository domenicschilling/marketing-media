import Foundation

/// Kurze Zeitangaben für 1.2 („14:32“, „Gestern, 17:48“, „Mo., 30. Nov.“). Zeitzone Europe/Berlin.
enum DatumB {
    static let zone = TimeZone(identifier: "Europe/Berlin") ?? .current
    static let de = Locale(identifier: "de_DE")

    static var kalender: Calendar {
        var k = Calendar(identifier: .gregorian)
        k.timeZone = zone
        k.locale = de
        k.firstWeekday = 2
        return k
    }

    static func uhrzeit(_ d: Date) -> String {
        var f = Date.FormatStyle.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits).locale(de)
        f.timeZone = zone
        return d.formatted(f)
    }

    /// „Mo., 30. Nov.“
    static func tagKurz(_ d: Date) -> String {
        var f = Date.FormatStyle.dateTime.weekday(.abbreviated).day().month(.abbreviated).locale(de)
        f.timeZone = zone
        return d.formatted(f)
    }

    /// „1. Dez.“
    static func tagMonat(_ d: Date) -> String {
        var f = Date.FormatStyle.dateTime.day().month(.abbreviated).locale(de)
        f.timeZone = zone
        return d.formatted(f)
    }

    /// „Donnerstag, 3. Dezember“
    static func tagLang(_ d: Date) -> String {
        var f = Date.FormatStyle.dateTime.weekday(.wide).day().month(.wide).locale(de)
        f.timeZone = zone
        return d.formatted(f)
    }

    /// „Dezember 2026“ / „November“
    static func monatName(_ d: Date, mitJahr: Bool = false) -> String {
        var f = mitJahr ? Date.FormatStyle.dateTime.month(.wide).year().locale(de) : Date.FormatStyle.dateTime.month(.wide).locale(de)
        f.timeZone = zone
        return d.formatted(f)
    }

    /// „Heute, 14:32“, „Gestern, 17:48“ oder „Mo., 30. Nov.“
    static func kurz(_ s: String?, jetzt: Date = .now) -> String? {
        guard let d = Datum.parse(s) else { return nil }
        let k = kalender
        if k.isDate(d, inSameDayAs: jetzt) { return "Heute, \(uhrzeit(d))" }
        if let gestern = k.date(byAdding: .day, value: -1, to: jetzt), k.isDate(d, inSameDayAs: gestern) { return "Gestern, \(uhrzeit(d))" }
        return tagKurz(d)
    }

    /// „seit heute, 12:50“, „seit gestern“, „seit Mo., 30. Nov.“
    static func seit(_ s: String?, jetzt: Date = .now) -> String? {
        guard let d = Datum.parse(s) else { return nil }
        let k = kalender
        if k.isDate(d, inSameDayAs: jetzt) { return "seit heute, \(uhrzeit(d))" }
        if let gestern = k.date(byAdding: .day, value: -1, to: jetzt), k.isDate(d, inSameDayAs: gestern) { return "seit gestern" }
        return "seit \(tagKurz(d))"
    }

    /// Gruppenname für Listen: „Heute“, „Gestern“, sonst „Mo., 30. Nov.“
    static func gruppe(_ s: String?, jetzt: Date = .now) -> String {
        guard let d = Datum.parse(s) else { return "Früher" }
        let k = kalender
        if k.isDate(d, inSameDayAs: jetzt) { return "Heute" }
        if let gestern = k.date(byAdding: .day, value: -1, to: jetzt), k.isDate(d, inSameDayAs: gestern) { return "Gestern" }
        return tagKurz(d)
    }

    /// „2026-11“ für einen Monat
    static func monatSchluessel(_ d: Date) -> String {
        let c = kalender.dateComponents([.year, .month], from: d)
        return String(format: "%04d-%02d", c.year ?? 2026, c.month ?? 1)
    }
}

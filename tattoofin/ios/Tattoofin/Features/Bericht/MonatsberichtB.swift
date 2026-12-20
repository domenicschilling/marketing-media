import SwiftUI
import UIKit

/// 13 Monatsbericht (Gestaltung B): was im Monat eingegangen ist, nach Zahlart, Trinkgeld und Zurückgegebenes.
/// Für die Buchhaltung als PDF (in der App gebaut) oder Tabelle (CSV vom Server, sonst in der App gebaut).
/// Bewusst ohne „Gebühren“ und „Ausgezahlt“: der Bericht zeigt nur, was Kundinnen und Kunden bezahlt haben.
struct MonatsberichtB: View {
    let monat: String

    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @State private var gewaehlt: String = ""
    @State private var bericht: BerichtAntwort?
    @State private var laedt = false
    @State private var fehler: String?
    @State private var teilen: BerichtDatei?
    @State private var baut: BerichtExport.Art?
    @State private var exportFehler: String?

    private var aktiv: String { gewaehlt.isEmpty ? monat : gewaehlt }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Bericht")
        } rechts: {
            KontoKnopf()
        } kopf: {
            kopf
        } inhalt: {
            inhalt
        }
        .refreshable { await laden() }
        .task(id: aktiv) { await laden() }
        .onAppear { if gewaehlt.isEmpty { gewaehlt = monat } }
        .sheet(item: $teilen.nurIPhone) { d in
            TeilBlatt(url: d.url).presentationDetents([.medium, .large])
        }
    }

    // MARK: Kopf

    private var kopf: some View {
        VStack(alignment: .leading, spacing: 0) {
            MonatWahlB(monat: Binding(get: { aktiv }, set: { gewaehlt = $0 }), farbe: .bKopfText)
                .padding(.top, 4)
            Text("Eingegangen im \(MonatWahlB.name(aktiv))").bText(15, .semibold, farbe: .bKopfText)
                .padding(.top, 10)
            BetragB(cent: bericht?.summeCent ?? 0, farbe: .bKopfText)
                .redacted(reason: bericht == nil ? .placeholder : [])
                .padding(.top, 2)
                .accessibilityIdentifier("bericht.summe")
            Text("\(TexteB12Teil2.zahlungen(bericht?.anzahl ?? 0)) · für die Buchhaltung").bText(15, .medium, farbe: .bKopfText)
                .padding(.top, 2)
        }
        .accessibilityElement(children: .contain)
    }

    // MARK: Inhalt

    @ViewBuilder private var inhalt: some View {
        if let b = bericht, b.monat == aktiv {
            if b.anzahl == 0 && b.zurueckAnzahl == 0 {
                HinweisB(symbol: "calendar", text: "In diesem Monat ist noch nichts eingegangen.")
            } else {
                zahlarten(b)
                kasten(b).padding(.top, 18)
            }
            exportKnoepfe(b).padding(.top, 20)
        } else if let fehler {
            FehlerZeile(text: fehler)
            Button(Texte.Allgemein.nochmal) { Task { await laden() } }.buttonStyle(.zweitB).padding(.top, 10)
        } else {
            ProgressView().frame(maxWidth: .infinity, minHeight: 160)
        }
    }

    @ViewBuilder private func zahlarten(_ b: BerichtAntwort) -> some View {
        let arten = b.nachZahlart.filter { $0.summeCent > 0 || $0.anzahl > 0 }
        UeberB("Nach Zahlart")
        if !arten.isEmpty {
            BalkenB(teile: arten.enumerated().map { ($0.element.summeCent, Self.farbe($0.offset)) })
                .padding(.bottom, 8)
                .accessibilityHidden(true)
            VStack(spacing: 0) {
                ForEach(Array(arten.enumerated()), id: \.element.zahlart) { i, a in
                    HStack(spacing: 10) {
                        Circle().fill(Self.farbe(i)).frame(width: 12, height: 12)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(a.text?.leerAlsNil ?? BerichtExport.zahlartName(a.zahlart)).bText(16, .semibold)
                            Text(TexteB12Teil2.zahlungen(a.anzahl)).bText(13, farbe: .bLeise)
                        }
                        Spacer(minLength: 8)
                        Text(Euro.text(a.summeCent)).bText(16, .bold).monospacedDigit()
                    }
                    .padding(.vertical, 10)
                    .frame(minHeight: 44)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(a.text ?? a.zahlart): \(Euro.gesprochen(a.summeCent)), \(TexteB12Teil2.zahlungen(a.anzahl))")
                    if i < arten.count - 1 { LinieB() }
                }
            }
        }
    }

    private func kasten(_ b: BerichtAntwort) -> some View {
        VStack(spacing: 0) {
            WertZeileB(titel: "Trinkgeld (darin enthalten)", wert: Euro.text(b.trinkgeldCent))
            LinieB()
            WertZeileB(titel: "Zurückgegeben (nicht mitgezählt)",
                       wert: b.zurueckCent > 0 ? "\(Euro.text(b.zurueckCent)) · \(b.zurueckAnzahl)×" : Euro.text(0))
        }
        .kastenB()
    }

    @ViewBuilder private func exportKnoepfe(_ b: BerichtAntwort) -> some View {
        if let exportFehler { FehlerZeile(text: exportFehler).padding(.bottom, 8) }
        VStack(spacing: 10) {
            Button { exportieren(.pdf, b) } label: {
                HStack {
                    if baut == .pdf { ProgressView().tint(.bDunkelText) }
                    Label("PDF teilen", systemImage: "doc.richtext")
                }
            }
            .buttonStyle(.hauptB)
            .accessibilityIdentifier("bericht.pdf")
            Button { exportieren(.csv, b) } label: {
                HStack {
                    if baut == .csv { ProgressView() }
                    Label("Tabelle (CSV)", systemImage: "tablecells")
                }
            }
            .buttonStyle(.zweitB)
            .accessibilityIdentifier("bericht.csv")
        }
        .disabled(baut != nil)
        // iPad: Teilen-Popover an den Knöpfen (iPhone: Blatt an der Seite, siehe oben)
        .teilenAmIPad(item: $teilen) { [$0.url] }
        Text("Beträge brutto, wie bezahlt. Gebühren und Auszahlungen siehst du bei Stripe.")
            .bText(13, farbe: .bLeise)
            .padding(.top, 10)
    }

    static func farbe(_ i: Int) -> Color {
        let f: [Color] = [.tfBlau, .bGelb, .bGruen, .bDunkel, .bRot, .bLeise]
        return f[i % f.count]
    }

    // MARK: Laden, Export

    private func laden() async {
        let m = aktiv
        laedt = true
        defer { laedt = false }
        do {
            let b = try await APIClient.shared.bericht(monat: m)
            guard m == aktiv else { return }
            bericht = b
            fehler = nil
        } catch is CancellationError {
        } catch {
            guard m == aktiv else { return }
            bericht = nil
            fehler = fehlerText(error)
        }
    }

    private func exportieren(_ art: BerichtExport.Art, _ b: BerichtAntwort) {
        baut = art
        exportFehler = nil
        let studio = portal.studio?.firma ?? "Studio"
        Task {
            defer { baut = nil }
            do {
                let daten: Data
                switch art {
                case .pdf:
                    daten = BerichtExport.pdf(b, studio: studio)
                case .csv:
                    if let d = try? await APIClient.shared.berichtCSV(monat: b.monat), !d.isEmpty {
                        daten = d
                    } else {
                        daten = BerichtExport.csv(b)
                    }
                }
                let url = FileManager.default.temporaryDirectory
                    .appendingPathComponent(BerichtExport.dateiname(studio: studio, monat: b.monat, art: art))
                try daten.write(to: url, options: .atomic)
                teilen = BerichtDatei(url: url)
            } catch {
                exportFehler = fehlerText(error)
            }
        }
    }
}

/// Gestapelter Balken: Anteile nach Betrag
struct BalkenB: View {
    let teile: [(Int, Color)]

    var body: some View {
        let summe = max(teile.reduce(0) { $0 + max($1.0, 0) }, 1)
        GeometryReader { g in
            HStack(spacing: 2) {
                ForEach(Array(teile.enumerated()), id: \.offset) { _, t in
                    t.1.frame(width: max((g.size.width - CGFloat(teile.count - 1) * 2) * CGFloat(max(t.0, 0)) / CGFloat(summe), t.0 > 0 ? 4 : 0))
                }
            }
        }
        .frame(height: 14)
        .clipShape(Capsule())
    }
}

struct BerichtDatei: Identifiable { let url: URL; var id: URL { url } }

/// Teilen-Blatt des Systems für eine Datei (Mail, Dateien, AirDrop, Steuerbüro …)
struct TeilBlatt: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [url], applicationActivities: nil)
    }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}

// MARK: - Export (PDF und CSV), ohne UI testbar

enum BerichtExport {
    enum Art { case pdf, csv }

    static func zahlartName(_ z: String?) -> String {
        switch z?.lowercased() {
        case "karte", "card": "Karte"
        case "apple_pay", "applepay": "Apple Pay"
        case "google_pay", "googlepay": "Google Pay"
        case "klarna": "Klarna"
        case "bar": "Bar"
        case "paypal": "PayPal"
        case let x?: x.capitalized
        case nil: "Sonstige"
        }
    }

    static func dateiname(studio: String, monat: String, art: Art) -> String {
        let s = studio.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: "-")
        return "Bericht-\(s.isEmpty ? "Studio" : s)-\(monat).\(art == .pdf ? "pdf" : "csv")"
    }

    /// Zahl für Tabellen: „1080,00“ (Komma, ohne Tausenderpunkt, ohne €)
    static func zahl(_ cent: Int) -> String {
        let neg = cent < 0
        let a = abs(cent)
        return (neg ? "-" : "") + "\(a / 100)," + String(format: "%02d", a % 100)
    }

    static func feld(_ s: String?) -> String {
        let t = (s ?? "").replacingOccurrences(of: "\n", with: " ")
        if t.contains(";") || t.contains("\"") {
            return "\"" + t.replacingOccurrences(of: "\"", with: "\"\"") + "\""
        }
        return t
    }

    static func datum(_ s: String?) -> String {
        guard let d = Datum.parse(s) else { return "" }
        let f = DateFormatter()
        f.locale = DatumB.de
        f.timeZone = DatumB.zone
        f.dateFormat = "dd.MM.yyyy"
        return f.string(from: d)
    }

    /// Tabelle für Excel/Numbers: Semikolon, Dezimalkomma, UTF-8 mit BOM
    static func csv(_ b: BerichtAntwort) -> Data {
        var zeilen = ["Datum;Kunde;Art;Beschreibung;Zahlart;Betrag;Trinkgeld;Zurückgegeben"]
        for p in b.zahlungen {
            zeilen.append([
                datum(p.bezahltAm),
                feld(p.kunde),
                feld(p.art),
                feld(p.beschreibung),
                feld(p.zahlartText ?? zahlartName(p.zahlart)),
                zahl(p.betragCent),
                zahl(p.trinkgeldCent ?? 0),
                zahl(p.erstattetCent ?? 0),
            ].joined(separator: ";"))
        }
        zeilen.append("")
        zeilen.append("Summe;;;;;\(zahl(b.summeCent));\(zahl(b.trinkgeldCent));\(zahl(b.zurueckCent))")
        let text = zeilen.joined(separator: "\r\n") + "\r\n"
        return Data([0xEF, 0xBB, 0xBF]) + Data(text.utf8)
    }

    /// PDF (A4) mit Kopf, Summen, Zahlarten und Tabelle aller Zahlungen
    static func pdf(_ b: BerichtAntwort, studio: String) -> Data {
        let seite = CGRect(x: 0, y: 0, width: 595, height: 842)
        let rand: CGFloat = 40
        let breite = seite.width - 2 * rand
        let r = UIGraphicsPDFRenderer(bounds: seite, format: {
            let f = UIGraphicsPDFRendererFormat()
            f.documentInfo = [kCGPDFContextTitle as String: "Monatsbericht \(MonatWahlB.name(b.monat))",
                              kCGPDFContextCreator as String: "Tattoofin"]
            return f
        }())
        let schwarz = UIColor.black
        let grau = UIColor.darkGray
        func schrift(_ g: CGFloat, _ w: UIFont.Weight = .regular) -> UIFont { .systemFont(ofSize: g, weight: w) }
        func zeichne(_ t: String, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ f: UIFont, _ c: UIColor = schwarz, rechts: Bool = false) {
            let p = NSMutableParagraphStyle()
            p.alignment = rechts ? .right : .left
            p.lineBreakMode = .byTruncatingTail
            (t as NSString).draw(in: CGRect(x: x, y: y, width: w, height: f.lineHeight + 2),
                                 withAttributes: [.font: f, .foregroundColor: c, .paragraphStyle: p])
        }
        // Spalten: Datum, Kunde/Beschreibung, Zahlart, Betrag, Trinkgeld, Zurück
        let sp: [(CGFloat, String, Bool)] = [(62, "Datum", false), (165, "Kunde / Art", false), (88, "Zahlart", false),
                                             (70, "Betrag", true), (65, "Trinkgeld", true), (65, "Zurück", true)]
        return r.pdfData { ctx in
            var y: CGFloat = 0
            func kopfZeile() {
                var x = rand
                for s in sp { zeichne(s.1, x, y, s.0 - 4, schrift(9, .semibold), grau, rechts: s.2); x += s.0 }
                y += 16
                UIColor.lightGray.setFill(); UIRectFill(CGRect(x: rand, y: y - 3, width: breite, height: 0.5))
            }
            func neueSeite() { ctx.beginPage(); y = rand }

            neueSeite()
            zeichne(studio, rand, y, breite, schrift(20, .bold)); y += 28
            zeichne("Monatsbericht \(MonatWahlB.name(b.monat))", rand, y, breite, schrift(13), grau); y += 30
            zeichne("Eingegangen", rand, y, 200, schrift(11), grau)
            zeichne(Euro.text(b.summeCent), rand, y + 14, 250, schrift(24, .bold)); y += 46
            zeichne("\(TexteB12Teil2.zahlungen(b.anzahl))", rand, y, 250, schrift(11), grau); y += 22
            zeichne("Trinkgeld (darin enthalten): \(Euro.text(b.trinkgeldCent))", rand, y, breite, schrift(11)); y += 16
            zeichne("Zurückgegeben (nicht mitgezählt): \(Euro.text(b.zurueckCent)) · \(b.zurueckAnzahl)×", rand, y, breite, schrift(11)); y += 24
            if !b.nachZahlart.isEmpty {
                zeichne("Nach Zahlart", rand, y, breite, schrift(12, .semibold)); y += 18
                for a in b.nachZahlart {
                    zeichne(a.text ?? zahlartName(a.zahlart), rand, y, 200, schrift(11))
                    zeichne("\(a.anzahl)×", rand + 200, y, 60, schrift(11), grau, rechts: true)
                    zeichne(Euro.text(a.summeCent), rand + 270, y, 110, schrift(11), rechts: true)
                    y += 16
                }
                y += 14
            }
            zeichne("Alle Zahlungen", rand, y, breite, schrift(12, .semibold)); y += 20
            kopfZeile()
            for p in b.zahlungen {
                if y > seite.height - rand - 20 { neueSeite(); kopfZeile() }
                let werte: [String] = [
                    datum(p.bezahltAm),
                    [p.kunde, p.beschreibung ?? p.art].compactMap { $0?.leerAlsNil }.joined(separator: " · "),
                    p.zahlartText ?? zahlartName(p.zahlart),
                    Euro.text(p.betragCent),
                    (p.trinkgeldCent ?? 0) > 0 ? Euro.text(p.trinkgeldCent ?? 0) : "",
                    (p.erstattetCent ?? 0) > 0 ? Euro.text(p.erstattetCent ?? 0) : "",
                ]
                var x = rand
                for (i, s) in sp.enumerated() { zeichne(werte[i], x, y, s.0 - 4, schrift(9), rechts: s.2); x += s.0 }
                y += 14
            }
            if y > seite.height - rand - 30 { neueSeite() }
            y += 10
            zeichne("Erstellt mit Tattoofin am \(datum(ISO8601DateFormatter().string(from: .now))). Beträge brutto, wie bezahlt.",
                    rand, y, breite, schrift(8), grau)
        }
    }
}

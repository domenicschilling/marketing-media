import SwiftUI

/// 03 Zahlungen: Monatssumme, Monatsbericht-Export, Liste aller Zahlungen mit Status (Alle | Offen).
struct ZahlungenB: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @State private var nurOffen = false
    @State private var suche = ""
    @State private var sucheAn = false
    @FocusState private var sucheFokus: Bool

    /// Gutschein-Einlösungen und Theken-Zahlseiten-Abbrüche zeigt die Liste nicht als eigene Zahlung
    private var alle: [Zahlung] {
        portal.zahlungen
            .filter { !($0.art == "zahlseite" && !$0.istBezahlt && $0.status != "erstattet") }
            .sorted { (Datum.parse($0.bezahltAm ?? $0.createdAt) ?? .distantPast) > (Datum.parse($1.bezahltAm ?? $1.createdAt) ?? .distantPast) }
    }

    private var offene: [Zahlung] { alle.filter(\.istOffen) }

    private var gezeigt: [Zahlung] {
        let basis = nurOffen ? offene.sorted { (Datum.parse($0.createdAt) ?? .distantPast) < (Datum.parse($1.createdAt) ?? .distantPast) } : alle
        let s = suche.trimmingCharacters(in: .whitespaces)
        guard !s.isEmpty else { return basis }
        return basis.filter { z in
            [z.kunde, z.beschreibung, z.email, z.gutschein?.code, Euro.text(z.betragCent)].compactMap { $0 }
                .contains { $0.localizedCaseInsensitiveContains(s) }
        }
    }

    /// Diesen Monat eingegangen (Zurückgegebenes zählt nicht mit)
    private var monat: (cent: Int, bezahlt: Int, zurueck: Int) {
        let k = DatumB.kalender
        let jetzt = Date.now
        var cent = 0, bezahlt = 0, zurueck = 0
        for z in portal.zahlungen where HeuteRechner.zaehlt(z) {
            guard let d = Datum.parse(z.bezahltAm ?? z.createdAt), k.isDate(d, equalTo: jetzt, toGranularity: .month) else { continue }
            cent += HeuteRechner.nettoCent(z)
            if (z.erstattetCent ?? 0) > 0 { zurueck += 1 }
            if HeuteRechner.nettoCent(z) > 0 { bezahlt += 1 }
        }
        return (cent, bezahlt, zurueck)
    }

    private var vormonat: Date { DatumB.kalender.date(byAdding: .month, value: -1, to: .now) ?? .now }

    var body: some View {
        @Bindable var app = app
        let m = monat
        GelbSeite {
            SeitenTitel("Zahlungen")
        } rechts: {
            Button {
                withAnimation { sucheAn.toggle() }
                sucheFokus = sucheAn
                if !sucheAn { suche = "" }
            } label: { KopfRund(symbol: sucheAn ? "xmark" : "magnifyingglass", label: sucheAn ? "Suche schließen" : "Suchen") }
            .buttonStyle(.plain)
            .accessibilityIdentifier("zahlungen.suche")
            KontoKnopf()
        } kopf: {
            VStack(alignment: .leading, spacing: 5) {
                Text(nurOffen ? "Noch nicht bezahlt" : "Eingegangen im \(DatumB.monatName(.now))").bText(14, .semibold, farbe: .bKopfText)
                BetragB(cent: nurOffen ? offene.reduce(0) { $0 + $1.betragCent } : m.cent, groesse: 46, farbe: .bKopfText)
                    .accessibilityIdentifier("zahlungen.summe")
                Text(nurOffen ? offenUnter : monatUnter(m)).bText(14, .medium, farbe: .bKopfText)
            }
            .padding(.top, 10)
        } inhalt: {
            if sucheAn {
                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass").foregroundStyle(Color.bLeise).accessibilityHidden(true)
                    TextField("Name, Motiv, Betrag oder Code", text: $suche)
                        .focused($sucheFokus)
                        .submitLabel(.search)
                        .bText(16)
                        .accessibilityIdentifier("zahlungen.suchfeld")
                }
                .padding(.horizontal, 14)
                .frame(minHeight: 48)
                .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .padding(.bottom, 4)
            }
            if !nurOffen {
                berichtZeile.padding(.horizontal, -4)
            }
            SegmentB(auswahl: $nurOffen, optionen: [(false, "Alle", nil), (true, "Offen", offene.count)], kennung: "zahlungen.filter")
                .padding(.top, 10)
            if let f = portal.fehler { FehlerZeile(text: f).padding(.top, 10) }
            liste
            if nurOffen && !gezeigt.isEmpty {
                Text("Tattoofin schreibt deinen Kunden nie von selbst. Du entscheidest, wann.")
                    .bText(12.5, farbe: .bLeise).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 14)
            }
        }
        .refreshable { await portal.laden() }
        .onChange(of: app.sprungziel) { _, z in springen(z) }
        .onAppear { springen(app.sprungziel) }
    }

    private var offenUnter: String {
        let n = offene.count
        let aeltester = offene.min { (Datum.parse($0.createdAt) ?? .distantFuture) < (Datum.parse($1.createdAt) ?? .distantFuture) }
        var t = n == 1 ? "1 Zahlungslink" : "\(n) Zahlungslinks"
        if let d = Datum.parse(aeltester?.createdAt), n > 1 { t += " · der älteste von \(DatumB.tagKurz(d))" }
        return t
    }

    private func monatUnter(_ m: (cent: Int, bezahlt: Int, zurueck: Int)) -> String {
        var t = "\(m.bezahlt) bezahlt"
        if m.zurueck > 0 { t += " · \(m.zurueck) zurückgegeben" }
        return t
    }

    private var berichtZeile: some View {
        HStack(spacing: 12) {
            Image(systemName: "doc.text").font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.bText)
                .frame(width: 36, height: 36).background(Color.bBlatt, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 1) {
                Text("Monatsbericht \(DatumB.monatName(vormonat))").bText(15, .semibold).fixedSize(horizontal: false, vertical: true)
                Text("Für die Buchhaltung").bText(12.5, farbe: .bLeise)
            }
            Spacer(minLength: 6)
            Button { app.auswaehlen(.bericht(DatumB.monatSchluessel(vormonat)), in: .zahlungen) } label: {
                Label("Export", systemImage: "square.and.arrow.down")
            }
            .buttonStyle(.dunkelB)
            .accessibilityIdentifier("zahlungen.bericht")
        }
        .padding(.leading, 12).padding(.trailing, 8).padding(.vertical, 8)
        .frame(minHeight: 60)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    @ViewBuilder private var liste: some View {
        if gezeigt.isEmpty {
            if portal.laedt && portal.zahlungen.isEmpty {
                ProgressView().frame(maxWidth: .infinity, minHeight: 140)
            } else {
                VStack(spacing: 6) {
                    Text(suche.isEmpty ? (nurOffen ? "Keine offenen Zahlungen." : "Noch keine Zahlungen.") : "Nichts gefunden.").bText(16, .semibold)
                    if suche.isEmpty && !nurOffen {
                        Text("Erstelle in der Kasse deinen ersten Zahlungslink.").bText(14, farbe: .bLeise)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 140)
            }
        } else if nurOffen {
            GruppeB("Älteste zuerst").padding(.top, 12)
            ForEach(gezeigt) { z in
                ZahlungZeileB(zahlung: z, ausgewaehlt: app.auswahl[.zahlungen] == .zahlung(z.id)) { app.auswaehlen(.zahlung(z.id), in: .zahlungen) }
                LinieB()
            }
        } else {
            let gruppen = Dictionary(grouping: gezeigt) { DatumB.gruppe($0.bezahltAm ?? $0.createdAt) }
            let reihenfolge = gezeigt.map { DatumB.gruppe($0.bezahltAm ?? $0.createdAt) }.reduce(into: [String]()) { if !$0.contains($1) { $0.append($1) } }
            ForEach(reihenfolge, id: \.self) { g in
                GruppeB(g).padding(.top, 12)
                let zeilen = gruppen[g] ?? []
                ForEach(zeilen) { z in
                    ZahlungZeileB(zahlung: z, ausgewaehlt: app.auswahl[.zahlungen] == .zahlung(z.id)) { app.auswaehlen(.zahlung(z.id), in: .zahlungen) }
                    if z.id != zeilen.last?.id { LinieB() }
                }
            }
        }
    }

    private func springen(_ ziel: Sprungziel?) {
        guard let ziel else { return }
        switch ziel {
        case .auszahlungen: app.ersetzen(.auszahlungen, in: .zahlungen)
        case let .zahlung(id): app.ersetzen(.zahlung(id), in: .zahlungen)
        }
        app.sprungziel = nil
    }
}

/// Zeile einer Zahlung: Initialen, Name, „Anzahlung · Klarna · 14:32“, Betrag + Abzeichen
struct ZahlungZeileB: View {
    let zahlung: Zahlung
    /// iPad: gerade rechts geöffnet
    var ausgewaehlt = false
    let oeffnen: () -> Void

    private var unter: String {
        let z = zahlung
        let zeit: String? = {
            if z.istOffen { return Datum.parse(z.createdAt).map { "Link von \(DatumB.uhrzeit($0))" } }
            return Datum.parse(z.bezahltAm ?? z.createdAt).map { DatumB.uhrzeit($0) }
        }()
        let art = z.istGutschein ? (z.gutschein?.code ?? "Gutschein") : z.artText
        let zahlart = z.istOffen ? nil : (z.quelle == "tap_to_pay" ? "Tap to Pay" : z.zahlartAnzeige)
        return ([art, zahlart, zeit] as [String?]).verbunden()
    }

    private var zurueckGanz: Bool {
        z.status == "erstattet" || ((z.erstattetCent ?? 0) > 0 && (z.erstattetCent ?? 0) >= z.betragCent + (z.trinkgeldCent ?? 0))
    }
    private var z: Zahlung { zahlung }

    var body: some View {
        Button(action: oeffnen) {
            ListenZeileB(name: zahlung.istGutschein ? (zahlung.gutschein?.empfaenger?.leerAlsNil ?? zahlung.kunde?.leerAlsNil ?? "Gutschein")
                                                      : (zahlung.kunde?.leerAlsNil ?? "Ohne Namen"),
                         unter: unter, symbol: zahlung.istGutschein ? "ticket" : (zahlung.kunde?.leerAlsNil == nil ? "person" : nil)) {
                VStack(alignment: .trailing, spacing: 3) {
                    Text(Euro.text(zahlung.betragCent + (zahlung.trinkgeldCent ?? 0)))
                        .bText(16, zurueckGanz ? .medium : .semibold, farbe: zurueckGanz ? .bLeise : .bText)
                        .strikethrough(zurueckGanz)
                    Abzeichen(zahlung: zahlung)
                }
            }
        }
        .buttonStyle(.plain)
        .background { if ausgewaehlt { AuswahlGrundB() } }
        .accessibilityAddTraits(ausgewaehlt ? .isSelected : [])
        .accessibilityIdentifier("zahlung.\(zahlung.id)")
    }
}

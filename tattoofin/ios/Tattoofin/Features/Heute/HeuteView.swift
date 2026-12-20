import SwiftUI

/// 01 Heute: Tagessumme, Woche, nächste Auszahlung, Schnellknöpfe, offene Zahlungen mit „Erinnern“.
/// Kein Aufsteller/Theken-QR (Domenic 15.11.): an der Stelle steht „Werbung“.
struct HeuteView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.dynamicTypeSize) private var schrift
    @State private var store = HeuteStore.shared
    @State private var erinnern: HeuteAntwort.Offen?

    var body: some View {
        let d = store.daten
        GelbSeite(blattAbstandOben: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Image(.wortmarke)
                    .resizable()
                    .scaledToFit()
                    .frame(height: 31)
                    .padding(.leading, -3)
                    .accessibilityLabel("Tattoofin")
                    .accessibilityAddTraits(.isHeader)
            }
            .padding(.top, 6)
        } rechts: {
            KontoKnopf()
        } kopf: {
            HStack(alignment: .bottom) {
                Text(DatumB.tagLang(.now)).bText(15, .semibold, farbe: .bKopfText)
                Spacer()
                Image(.figur)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 96)
                    .clipShape(Circle().offset(y: -2))
                    .frame(width: 96, height: 70, alignment: .top)
                    .clipped()
                    .padding(.trailing, 46)
                    .offset(y: 22)
                    .accessibilityHidden(true)
            }
            .padding(.top, -14)
        } inhalt: {
            inhalt(d)
        }
        .refreshable { await neuLaden() }
        .task { if store.daten == nil { await neuLaden() } }
        .onChange(of: portal.geladenAm) { _, _ in Task { await store.laden(portal: portal) } }
        .sheet(item: $erinnern) { o in
            ErinnernBlatt(offen: o) { store.erinnert(o.id) }
        }
    }

    private func neuLaden() async {
        await portal.laden()
        await store.laden(portal: portal)
    }

    @ViewBuilder private func inhalt(_ d: HeuteAntwort?) -> some View {
        // Heute eingegangen
        HStack {
            Text("Heute eingegangen").bText(14, .semibold, farbe: .bLeise)
            Spacer()
            if let n = d?.heuteAnzahl, n > 0 {
                Abzeichen(text: n == 1 ? "1 Zahlung" : "\(n) Zahlungen", art: .bezahlt)
            }
        }
        .frame(minHeight: 22)
        .padding(.top, 20)

        BetragB(cent: d?.heuteCent ?? 0)
            .padding(.top, 8)
            .redacted(reason: d == nil ? .placeholder : [])
            .accessibilityIdentifier("heute.summe")

        Group {
            if let l = d?.letzte {
                (Text("Zuletzt ") + Text(Euro.text(l.betragCent)).bold().foregroundStyle(Color.bText)
                 + Text(" von \(l.kunde ?? "Kunde")" + (Datum.parse(l.bezahltAm).map { " · \(DatumB.uhrzeit($0))" } ?? "")))
            } else if d != nil {
                Text("Heute noch nichts eingegangen.")
            }
        }
        .bText(14, farbe: .bLeise)
        .padding(.top, 8)

        // Woche (Bedienungshilfen-Größen: Balken unter die Summe, damit die Tageskürzel mitwachsen können)
        let wocheLayout = schrift.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 10)) : AnyLayout(HStackLayout(alignment: .bottom))
        wocheLayout {
            VStack(alignment: .leading, spacing: 2) {
                Text("Diese Woche").bText(13, .semibold, farbe: .bLeise)
                Text(Euro.text(d?.wocheCent ?? 0)).bText(22, .bold).accessibilityLabel(Euro.gesprochen(d?.wocheCent ?? 0))
            }
            if !schrift.isAccessibilitySize { Spacer() }
            WochenBalken(werte: d?.woche ?? Array(repeating: 0, count: 7))
        }
        .padding(.top, 12)
        .overlay(alignment: .top) { LinieB() }
        .padding(.top, 14)

        // Nächste Auszahlung
        if let a = d?.naechsteAuszahlung {
            Button { app.oeffnen(.auszahlungen) } label: {
                HStack(spacing: 11) {
                    Image(systemName: "building.columns").font(.system(size: 18, weight: .semibold)).foregroundStyle(Color.bText)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 1) {
                        Text("Nächste Auszahlung").bText(14.5, .bold)
                        if let t = Datum.parse(a.ankunftAm) {
                            Text(DatumB.tagKurz(t)).bText(12.5, farbe: .bLeise)
                        }
                    }
                    Spacer()
                    Text(Euro.text(a.betragCent)).bText(17, .bold)
                }
                .padding(.vertical, 10)
                .frame(minHeight: 58)
                .kastenB()
            }
            .buttonStyle(.plain)
            .padding(.top, 14)
            .accessibilityIdentifier("heute.auszahlung")
        }

        EinrichtungZeileB()

        // Schnellknöpfe
        HStack(alignment: .top, spacing: 0) {
            SchnellKnopf(symbol: "plus", text: "Neue Zahlung", erst: true, kennung: "schnell.zahlung") { app.tab = .kasse }
            SchnellKnopf(symbol: "ticket", text: "Gutschein", kennung: "schnell.gutschein") { app.auswaehlen(.gutscheinVerkaufen, in: .gutscheine) }
            SchnellKnopf(symbol: "megaphone", text: "Werbung", kennung: "schnell.werbung") { app.tab = .werbung }
        }
        .padding(.top, 16)
        .padding(.horizontal, -4)

        // Noch offen
        if let d, !d.offen.isEmpty {
            UeberB(titel: "Noch offen") {
                Button { app.oeffnen(.offen) } label: {
                    HStack(spacing: 3) {
                        Text("Alle \(d.offenAnzahl) · \(Euro.text(d.offenCent))").bText(14, .semibold)
                        Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).foregroundStyle(Color.bText)
                    }
                    .padding(.vertical, 13)  // Tippfläche mind. 44 pt (DS-Audit maß mit minHeight nur die Textzeile)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("heute.alleOffen")
            }
            .padding(.top, 10)
            VStack(spacing: 0) {
                ForEach(d.offen.prefix(3)) { o in
                    LinieB()
                    OffenZeile(offen: o, kompakt: true) { erinnern = o } oeffnen: { app.oeffnen(.zahlung(o.id)) }
                }
            }
        } else if d != nil {
            Text("Keine offenen Zahlungen.").bText(14, farbe: .bLeise).padding(.top, 18)
        }
    }
}

/// Wochenbalken Mo–So, heute gelb mit blauem Rand, Zukunft als flacher Strich
struct WochenBalken: View {
    let werte: [Int]
    var jetzt: Date = .now
    private let tage = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        let k = DatumB.kalender
        let heuteIndex = (k.component(.weekday, from: jetzt) + 5) % 7
        let maxWert = max(werte.max() ?? 0, 1)
        HStack(alignment: .bottom, spacing: 7) {
            ForEach(0..<7, id: \.self) { i in
                let wert = i < werte.count ? werte[i] : 0
                let zukunft = i > heuteIndex
                let heute = i == heuteIndex
                VStack(spacing: 5) {
                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                        .fill(zukunft || wert == 0 ? Color.bLinie : (heute ? Color.bGelb : Color.bGelbMitte))
                        .overlay {
                            if heute && wert > 0 {
                                RoundedRectangle(cornerRadius: 6, style: .continuous).stroke(Color.tfBlau, lineWidth: 2)
                            }
                        }
                        .frame(width: 17, height: zukunft || wert == 0 ? 5 : max(8, CGFloat(wert) / CGFloat(maxWert) * 36))
                    // wächst mit der Schrift; bei Bedienungshilfen-Größen nur der erste Buchstabe (vorgelesen wird die ganze Woche)
                    Text(schrift.isAccessibilitySize ? String(tage[i].prefix(1)) : tage[i])
                        .bText(11, heute ? .bold : .semibold, farbe: heute ? Color.bText : Color.bLeise)
                }
                .frame(minWidth: 19)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Woche: " + (0..<min(7, werte.count)).map { "\(tage[$0]) \(Euro.gesprochen(werte[$0]))" }.joined(separator: ", "))
    }
}

/// Runder Schnellknopf mit Text darunter
struct SchnellKnopf: View {
    let symbol: String
    let text: String
    var erst = false
    let kennung: String
    let aktion: () -> Void

    var body: some View {
        Button(action: aktion) {
            VStack(spacing: 7) {
                Image(systemName: symbol)
                    .font(.system(size: 21, weight: .semibold))
                    .foregroundStyle(Color.tfBlau)
                    .frame(width: 58, height: 58)
                    .background(erst ? Color.bGelb : Color.white, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color.tfBlau, lineWidth: erst ? 2 : 1.5))
                    .background(erst ? RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color.tfBlau).offset(y: 2) : nil)
                Text(text).bText(12.5, .semibold).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(kennung)
    }
}

/// Zeile einer offenen Zahlung mit „Erinnern“
struct OffenZeile: View {
    let offen: HeuteAntwort.Offen
    var kompakt = false
    let erinnern: () -> Void
    let oeffnen: () -> Void

    private var unter: String {
        var teile: [String] = []
        if kompakt {
            teile.append(Euro.text(offen.betragCent))
            if let s = DatumB.seit(offen.createdAt) { teile.append(s) }
            return teile.joined(separator: " · ")
        }
        teile.append(offen.art == "anzahlung" ? "Anzahlung · Zahlungslink" : "Gesamtpreis · Zahlungslink")
        return teile.joined()
    }

    var body: some View {
        HStack(spacing: 12) {
            Button(action: oeffnen) {
                HStack(spacing: 12) {
                    Initialen(name: offen.kunde, groesse: kompakt ? 38 : 42)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(offen.kunde?.leerAlsNil ?? "Ohne Namen").bText(kompakt ? 15.5 : 16, .semibold).fixedSize(horizontal: false, vertical: true)
                        Text(unter).bText(12.5, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                        if !kompakt {
                            if let s = DatumB.seit(offen.createdAt) {
                                Text("Offen \(s)").bText(12.5, .semibold).fixedSize(horizontal: false, vertical: true)
                            }
                            Text(offen.erinnertAm.flatMap { Datum.parse($0) }.map { "Erinnert am \(DatumB.tagKurz($0))" } ?? "Noch nicht erinnert")
                                .bText(12.5, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            VStack(alignment: .trailing, spacing: 6) {
                if !kompakt { Text(Euro.text(offen.betragCent)).bText(16, .semibold) }
                Button(action: erinnern) {
                    Label("Erinnern", systemImage: "paperplane").labelStyle(.titleAndIcon)
                }
                .buttonStyle(PillenKnopfB(gefuellt: !kompakt && offen.erinnertAm == nil && istAeltester))
                .accessibilityIdentifier("erinnern.\(offen.id)")
            }
        }
        .padding(.vertical, kompakt ? 6 : 10)
        .frame(minHeight: kompakt ? 52 : 80)
    }

    /// Nur für die Gestaltung: der älteste noch nie erinnerte bekommt den gelben Knopf (Entwurf 07)
    var istAeltester = false
}

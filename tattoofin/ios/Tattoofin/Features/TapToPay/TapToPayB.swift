import SwiftUI

struct TapToPayAuftrag: Hashable, Sendable {
    var betragCent: Int
    var art: String
    var kunde: String?
    var gesamtpreisCent: Int?
}

/// Tap to Pay am iPhone. Echte Kartenzahlung braucht Apples Freigabe (Entitlement „Tap to Pay on iPhone“, beantragt vom
/// Inhaber des Entwicklerkontos) und das Stripe-Terminal-Paket. Bis dahin: Testleser für Demo-Studio und Testkauf,
/// sonst ein ehrlicher Hinweis mit Ausweg „Zahlungslink“.
enum TapToPayDienst {
    /// Echte Zahlungen möglich? Wird true, sobald Entitlement + Stripe Terminal eingebaut sind.
    static let echtVerfuegbar = false

    @MainActor
    static func moeglich(studio: Studio?) -> Bool {
        echtVerfuegbar || studio?.hatTestkasse == true
    }
}

/// 09 Tap to Pay: Betrag prüfen, „Karte jetzt lesen“. Den Karten-Bildschirm zeigt danach Apple.
struct TapToPayB: View {
    let auftrag: TapToPayAuftrag
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal

    enum Zustand: Equatable { case bereit, liest, bezahlt(Zahlung), fehler(String) }
    @State private var zustand: Zustand = .bereit
    @State private var welle = false

    private var vorname: String { ErinnernText.vorname(auftrag.kunde) ?? "Dein Kunde" }
    private var moeglich: Bool { TapToPayDienst.moeglich(studio: portal.studio) }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Tap to Pay")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            VStack(spacing: 0) {
                Text(([auftrag.art == "anzahlung" ? "Anzahlung" : "Gesamtpreis", auftrag.kunde] as [String?]).verbunden())
                    .bText(14, .semibold, farbe: .bLeise)
                    .padding(.top, 20)
                BetragB(cent: auftrag.betragCent, groesse: 54).padding(.top, 8)
                if let g = auftrag.gesamtpreisCent, g > auftrag.betragCent {
                    Text("Rest \(Euro.text(g - auftrag.betragCent)) im Studio").bText(14, farbe: .bLeise).padding(.top, 6)
                }

                switch zustand {
                case .bezahlt(let z): bezahlt(z)
                default: lesen
                }
            }
            .frame(maxWidth: .infinity)
        }
        .sensoryFeedback(.success, trigger: istBezahlt)
    }

    private var istBezahlt: Bool { if case .bezahlt = zustand { return true } else { return false } }

    @ViewBuilder private var lesen: some View {
        ZStack {
            Circle().fill(Color.bGelbHell).frame(width: 196, height: 196)
            Circle().stroke(Color.bRand, lineWidth: 2).frame(width: 196, height: 196)
            Image(systemName: "wave.3.right")
                .font(.system(size: 64, weight: .semibold))
                .foregroundStyle(Color.bText)
                .symbolEffect(.variableColor.iterative, isActive: zustand == .liest)
            Image(systemName: "creditcard")
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(Color.tfBlau)
                .frame(width: 54, height: 40)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 9))
                .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.tfBlau, lineWidth: 2))
                .rotationEffect(.degrees(-14))
                .offset(x: 82, y: -64)
        }
        .padding(.top, 28)
        .accessibilityHidden(true)

        if moeglich {
            HinweisB(symbol: "checkmark.circle",
                     text: "Gleich zeigt dein iPhone den Bezahl-Bildschirm von Apple. \(vorname) hält Karte, Handy oder Uhr oben ans iPhone.")
                .padding(.top, 28)
            if portal.studio?.hatTestkasse == true && !TapToPayDienst.echtVerfuegbar {
                Text("Testmodus: Es wird kein echtes Geld bewegt.").bText(12.5, .semibold, farbe: .bBernstein).padding(.top, 8)
            }
        } else {
            HinweisB(symbol: "hourglass",
                     text: "Tap to Pay schalten wir frei, sobald Apple es für Tattoofin freigegeben hat. Bis dahin: Zahlungslink senden.")
                .padding(.top, 28)
        }
        if case .fehler(let f) = zustand { FehlerZeile(text: f).padding(.top, 10) }

        if moeglich {
            Button(action: kartenLesen) {
                if zustand == .liest { ProgressView().tint(Color.tfBlau) } else { Label("Karte jetzt lesen", systemImage: "wave.3.right") }
            }
            .buttonStyle(.hauptB)
            .disabled(zustand == .liest)
            .padding(.top, 24)
            .accessibilityIdentifier("taptopay.lesen")
        } else {
            Button { app.zurueck() } label: { Label("Lieber Zahlungslink senden", systemImage: "link") }
                .buttonStyle(.hauptB).padding(.top, 24)
                .accessibilityIdentifier("taptopay.zurLink")
        }
        if moeglich {
            Button("Abbrechen") { app.zurueck() }
                .buttonStyle(.zweitB)
                .padding(.top, 10)
                .accessibilityIdentifier("taptopay.abbrechen")
            Text("Danach kannst du den Beleg senden.").bText(12.5, farbe: .bLeise).padding(.top, 10)
        }
    }

    private func bezahlt(_ z: Zahlung) -> some View {
        VStack(spacing: 12) {
            Image(systemName: "checkmark.circle.fill").font(.system(size: 84)).foregroundStyle(Color.bGruen).accessibilityHidden(true)
            Text("Bezahlt").bText(22, .bold, farbe: .bGruen)
            if let za = z.zahlartAnzeige { Text("mit \(za)").bText(14, farbe: .bLeise) }
            HStack(spacing: 10) {
                NachweisKnopf(zahlungId: z.id, titel: "Beleg teilen").buttonStyle(ZweitKnopfB(hoehe: 52))
                Button("Fertig") {
                    app.pfade[.kasse] = NavigationPath()
                }
                .buttonStyle(.hauptB)
                .accessibilityIdentifier("taptopay.fertig")
            }
            .padding(.top, 14)
        }
        .padding(.top, 30)
        .accessibilityIdentifier("taptopay.bezahlt")
    }

    private func kartenLesen() {
        zustand = .liest
        Task {
            do {
                // Testleser (Demo-Studio / Testkauf, kein echtes Geld): Der Server lässt Tap to Pay im Testmodus nicht zu.
                // Darum legt der Testleser eine normale Testzahlung an und bezahlt sie über den Demo-Weg.
                // Echtes Tap to Pay (Stripe Terminal + Apples Freigabe) kommt hier dazu, sobald echtVerfuegbar true ist.
                let neu = APIClient.NeueZahlung(betrag: Euro.fuerServer(auftrag.betragCent), art: auftrag.art,
                                                kunde: auftrag.kunde?.leerAlsNil, beschreibung: "Tap to Pay (Test)",
                                                trinkgeld: false, gesamtpreisCent: auftrag.gesamtpreisCent)
                let erstellt = try await APIClient.shared.zahlungErstellen(neu)
                try await Task.sleep(for: .seconds(1.2))
                let z = try await APIClient.shared.demoZahlung(erstellt.zahlung.id)
                portal.aktualisieren(z)
                zustand = .bezahlt(z)
                Task { await HeuteStore.shared.laden(portal: portal) }
            } catch {
                zustand = .fehler(fehlerText(error))
            }
        }
    }
}

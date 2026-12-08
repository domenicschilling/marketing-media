import SwiftUI
import UserNotifications

/// Bildschirm 4: Einrichtung nach dem ersten Login (2 Seiten).
/// Seite 1: Face ID an/aus. Seite 2: Mitteilungen erklären, erst dann die Systemabfrage.
struct EinrichtungView: View {
    @Environment(AppState.self) private var app
    @Environment(SperreManager.self) private var sperre
    @State private var seite = 0
    @State private var arbeitet = false
    /// Hat das iPhone schon einmal nach Mitteilungen gefragt? (vorab gelesen, damit „Weiter“ nicht warten muss)
    @State private var pushSchonEntschieden: Bool?

    var body: some View {
        GelbSeite {
            SeitenTitel("Einrichten")
        } rechts: {
            EmptyView()
        } kopf: {
            HStack(spacing: 6) {
                ForEach(0..<2, id: \.self) { i in
                    Capsule().fill(i <= seite ? Color.bKopfText : Color.bKopfText.opacity(0.25)).frame(height: 5)
                }
            }
            .padding(.top, 12)
            .accessibilityElement()
            .accessibilityLabel(Texte.Einrichtung.schritt(seite + 1, von: 2))
        } inhalt: {
            VStack(alignment: .leading, spacing: 16) {
                if seite == 0 { seiteFaceID } else { seiteMitteilungen }
            }
        }
        .animation(.easeInOut, value: seite)
        .task { pushSchonEntschieden = await PushManager.shared.status() != .notDetermined }
    }

    /// Großes Symbol im grauen Kreis über der Überschrift
    private func symbol(_ name: String) -> some View {
        Image(systemName: name)
            .font(.system(size: 34, weight: .semibold))  // ds-ok: Zier-Symbol, Text darunter wächst mit
            .foregroundStyle(Color.bText)
            .frame(width: 80, height: 80)
            .background(Color.bGelbHell, in: Circle())
            .padding(.top, 8)
            .accessibilityHidden(true)
    }

    private var seiteFaceID: some View {
        Group {
            symbol(sperre.artName == "Touch ID" ? "touchid" : "faceid")
            BlattTitelB(Texte.Einrichtung.faceIDTitel(sperre.artName))
            AbsatzB(Texte.Einrichtung.faceIDText(sperre.artName), groesse: 16, farbe: .bText)
            if !sperre.verfuegbar {
                HinweisB(symbol: "lock.slash", text: Texte.Sperre.nichtVerfuegbar)
            }
            Button {
                arbeitet = true
                Task {
                    _ = await sperre.einschalten()
                    arbeitet = false
                    zuMitteilungen()
                }
            } label: {
                Text(Texte.Einrichtung.faceIDJa(sperre.artName))
            }
            .buttonStyle(.hauptB)
            .disabled(!sperre.verfuegbar || arbeitet)
            .padding(.top, 8)

            Button(Texte.Einrichtung.faceIDNein) {
                sperre.ausschalten()
                zuMitteilungen()
            }
            .buttonStyle(.zweitB)
        }
    }

    /// „Mitteilungen erlauben?“ nur, wenn das iPhone noch nie gefragt hat (z. B. nach Abmelden und neu Anmelden nicht nochmal)
    /// Status noch unbekannt: lieber fragen (wie bisher)
    private func zuMitteilungen() {
        if pushSchonEntschieden == true {
            app.einrichtungFertig()
        } else {
            seite = 1
        }
    }

    private var seiteMitteilungen: some View {
        Group {
            symbol("bell.badge.fill")
            BlattTitelB(Texte.Einrichtung.pushTitel)
            AbsatzB(Texte.Einrichtung.pushText, groesse: 16, farbe: .bText)
            VStack(alignment: .leading, spacing: 12) {
                PunktB(text: Texte.Einrichtung.pushPunktZahlung, symbol: "checkmark.circle.fill", symbolFarbe: .bGruen)
                PunktB(text: Texte.Einrichtung.pushPunktAuszahlung, symbol: "building.columns.fill")
            }
            .padding(14)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            AbsatzB(Texte.Einrichtung.pushSpaeter, groesse: 13)

            Button {
                arbeitet = true
                Task {
                    await PushManager.shared.erlaubnisAnfragen()
                    arbeitet = false
                    app.einrichtungFertig()
                }
            } label: {
                Text(Texte.Einrichtung.pushJa)
            }
            .buttonStyle(.hauptB)
            .disabled(arbeitet)
            .padding(.top, 8)

            Button(Texte.Einrichtung.pushNein) { app.einrichtungFertig() }
                .buttonStyle(.zweitB)
        }
    }
}

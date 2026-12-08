import SwiftUI

/// Bildschirm 1: Sperre. Figur und Logo, Face ID startet von selbst; Gerätecode als Rückfall.
struct SperreView: View {
    @Environment(SperreManager.self) private var sperre
    @Environment(\.scenePhase) private var phase
    /// Nur nach echtem Hintergrund automatisch fragen. Die Face-ID-Abfrage selbst macht die App kurz „inaktiv“;
    /// ohne diese Unterscheidung käme nach „Abbrechen“ sofort die nächste Abfrage (Endlosschleife).
    /// Startwert true: beim App-Start (inaktiv → aktiv) einmal von selbst fragen
    @State private var warImHintergrund = true

    var body: some View {
        ZStack {
            Color.tfBlau.ignoresSafeArea()
            VStack(spacing: 24) {
                Spacer()
                MarkenKopf()
                Text(Texte.Sperre.titel)
                    .font(.dm(.title3, weight: .semibold))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                Spacer()
                if let f = sperre.fehler {
                    Text(f)
                        .font(.dm(.subheadline, weight: .medium))
                        .foregroundStyle(Color.tfGelb)
                        .multilineTextAlignment(.center)
                }
                Button {
                    Task { await sperre.pruefen() }
                } label: {
                    Label(Texte.Sperre.entsperren(sperre.artName), systemImage: sperre.artName == "Touch ID" ? "touchid" : "faceid")
                }
                .buttonStyle(.haupt)
                .disabled(sperre.prueftGerade)
            }
            .padding(24)
        }
        .task {
            // Face ID startet von selbst, sobald die App sichtbar ist
            if phase == .active {
                warImHintergrund = false
                await sperre.pruefen()
            }
        }
        .onChange(of: phase) { _, neu in
            if neu == .background { warImHintergrund = true }
            if neu == .active && warImHintergrund && sperre.gesperrt {
                warImHintergrund = false
                Task { await sperre.pruefen() }
            }
        }
        // Blauer Hintergrund: helle Statusleiste
        .preferredColorScheme(.dark)
    }
}

/// 15 Zugang gesperrt (Gestaltung B). Nicht die Face-ID-Sperre oben: dieser Bildschirm kommt, wenn Tattoofin den
/// Zugang des Studios gesperrt hat (Server-Code `zugang_gesperrt`). Nur Wortmarke im Kopf, Figur mit Schloss,
/// Kontakt per E-Mail, erneut prüfen, abmelden.
struct ZugangGesperrtB: View {
    var angemeldetAls: String?
    var erneutPruefen: () async -> Void
    var abmelden: () -> Void

    @Environment(\.openURL) private var openURL
    @State private var prueft = false

    static let mailURL = URL(string: "mailto:\(TexteB12Teil2.tattoofinMail)?subject=Zugang%20gesperrt")

    var body: some View {
        GelbSeite(blattAbstandOben: 0) {
            Image(.wortmarke)
                .resizable()
                .scaledToFit()
                .frame(height: 31)
                .padding(.leading, -3)
                .accessibilityLabel("Tattoofin")
        } rechts: {
            EmptyView()
        } inhalt: {
            VStack(spacing: 0) {
                ZStack(alignment: .bottomTrailing) {
                    Image(.figur)
                        .resizable()
                        .scaledToFit()
                        .frame(width: 110, height: 110)
                        .padding(18)
                        .background(Color.bGelb, in: Circle())
                    Image(systemName: "lock.fill")
                        .font(.system(size: 22, weight: .bold))
                        .foregroundStyle(Color.bDunkelText)
                        .frame(width: 48, height: 48)
                        .background(Color.bDunkel, in: Circle())
                        .overlay(Circle().stroke(Color.bBlatt, lineWidth: 3))
                }
                .padding(.top, 36)
                .accessibilityHidden(true)

                Text(TexteB12Teil2.sperreTitel)
                    .bText(26, .bold)
                    .multilineTextAlignment(.center)
                    .padding(.top, 24)
                    .accessibilityAddTraits(.isHeader)
                Text("\(TexteB12Teil2.sperreText) \(TexteB12Teil2.tattoofinMail)")
                    .bText(17, farbe: .bLeise)
                    .multilineTextAlignment(.center)
                    .padding(.top, 8)

                VStack(spacing: 10) {
                    Button {
                        if let u = Self.mailURL { openURL(u) }
                    } label: {
                        Label("E-Mail an Tattoofin", systemImage: "envelope")
                    }
                    .buttonStyle(.hauptB)
                    .accessibilityIdentifier("gesperrt.mail")

                    Button {
                        prueft = true
                        Task {
                            await erneutPruefen()
                            prueft = false
                        }
                    } label: {
                        HStack {
                            if prueft { ProgressView() }
                            Label("Erneut prüfen", systemImage: "arrow.clockwise")
                        }
                    }
                    .buttonStyle(.zweitB)
                    .disabled(prueft)
                    .accessibilityIdentifier("gesperrt.pruefen")
                }
                .padding(.top, 28)

                VStack(spacing: 4) {
                    if let a = angemeldetAls?.leerAlsNil {
                        Text("Angemeldet als \(a)").bText(14, farbe: .bLeise).multilineTextAlignment(.center)
                    }
                    Button("Abmelden", action: abmelden)
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(Color.tfBlau)
                        .frame(minHeight: 44)
                        .accessibilityIdentifier("gesperrt.abmelden")
                }
                .padding(.top, 20)
            }
            .frame(maxWidth: .infinity)
        }
    }
}

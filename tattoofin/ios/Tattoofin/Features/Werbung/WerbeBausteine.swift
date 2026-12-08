import SafariServices
import SwiftUI

/// Schmuck-Überschrift einer Werbe-Karte (Luckiest Guy). Auf dem SE und bei großer Schrift darf ein langes Wort wie
/// „Werbevideo“ nie mitten im Wort brechen: Schrift höchstens bis accessibility1, notfalls etwas kleiner, höchstens 2 Zeilen.
struct WerbeUeberschrift: View {
    let text: String

    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .font(.luckiest(24, relativeTo: .title2))
            .textCase(.uppercase)  // Luckiest Guy nur in Großbuchstaben (Abnahme 1.1, Runde 2)
            .foregroundStyle(Color.tfTinte)
            // Wächst mit der Schrift (DS-Audit), bleibt aber einzeilig und wird notfalls kleiner: so bricht „Werbevideo“ nie mitten im Wort
            .lineLimit(1)
            .minimumScaleFactor(0.4)
            .accessibilityAddTraits(.isHeader)
    }
}

/// Aktionen einer Werbe-Karte: ein Hauptknopf „Speichern“ und daneben runde Symbol-Knöpfe (Text kopieren, Teilen).
/// Passt die Reihe nicht (große Schrift), steht der Hauptknopf in voller Breite und die runden Knöpfe darunter.
struct WerbeAktionen<Haupt: View, Rund: View>: View {
    @ViewBuilder var haupt: Haupt
    @ViewBuilder var rund: Rund

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) {
                haupt
                rund
            }
            VStack(alignment: .leading, spacing: 10) {
                haupt
                HStack(spacing: 12) { rund }
            }
        }
    }
}

/// Runder Symbol-Knopf (gleiche Höhe wie der Hauptknopf). Die Beschriftung kommt als Vorlesetext (accessibilityLabel).
struct RundKnopfStil: ButtonStyle {
    @Environment(\.isEnabled) private var aktiv
    @ScaledMetric(relativeTo: .body) private var kante: CGFloat = 54

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .labelStyle(.iconOnly)
            .font(.dm(.body, weight: .semibold))
            .foregroundStyle(aktiv ? Color.tfTinte : Color.tfLeise)
            .frame(width: min(kante, 72), height: min(kante, 72))
            .background(Color.tfKarte, in: Circle())
            .overlay(Circle().stroke(aktiv ? Color.tfTinte.opacity(0.5) : Color.tfLinie, lineWidth: 1.5))
            .contentShape(Circle())
            .opacity(aktiv && configuration.isPressed ? 0.7 : 1)
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)  // ds-ok: Symbol im festen Kreis, Beschriftung steht im Vorlesetext
    }
}

extension ButtonStyle where Self == RundKnopfStil {
    static var rund: RundKnopfStil { RundKnopfStil() }
}

/// Runder Symbol-Knopf mit Vorlesetext und Sprachsteuerungs-Namen
struct RundKnopf: View {
    let label: String
    let symbol: String
    var aktion: () -> Void

    var body: some View {
        Button(action: aktion) { Label(label, systemImage: symbol) }
            .buttonStyle(.rund)
            .accessibilityLabel(label)
            .accessibilityInputLabels([label])
    }
}

/// Hauptknopf „Speichern“ einer Werbe-Karte. Sichtbar steht nur „Speichern“, der Vorlesetext sagt, was gespeichert wird.
struct WerbeSpeichernKnopf: View {
    let label: String
    let arbeitet: Bool
    var aktion: () -> Void

    var body: some View {
        Button(action: aktion) {
            if arbeitet {
                ProgressView().tint(Color.tfBlau)
            } else {
                Label(Texte.AbnahmeG6.speichern, systemImage: "square.and.arrow.down")
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
        .buttonStyle(.hauptB)
        .dynamicTypeSize(...DynamicTypeSize.accessibility3)  // ds-ok: „Speichern“ passt so auf dem SE ohne Wortbruch in die Karte
        .accessibilityLabel(label)
        .accessibilityInputLabels([Texte.AbnahmeG6.speichern, label])
    }
}

/// Anleitung in drei Schritten, einmal oben im Werbung-Tab (nicht mehr in jeder Karte).
/// Passt sie nicht in eine Zeile (große Schrift), stehen die Schritte untereinander.
struct WerbeAnleitung: View {
    @ScaledMetric(relativeTo: .footnote) private var kreis: CGFloat = 22

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 14) { schritte }
            VStack(alignment: .leading, spacing: 8) { schritte }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Texte.AbnahmeG6.anleitungLabel)
    }

    private var schritte: some View {
        ForEach(Array(Texte.AbnahmeG6.anleitung.enumerated()), id: \.offset) { i, t in
            HStack(spacing: 6) {
                Text("\(i + 1)")
                    .font(.dm(.caption, weight: .bold))
                    .foregroundStyle(Color.tfBlau)
                    .frame(width: min(kreis, 34), height: min(kreis, 34))
                    .background(Color.tfGelb, in: Circle())
                    .dynamicTypeSize(...DynamicTypeSize.accessibility2)  // ds-ok: Ziffer im festen Kreis
                Text(t)
                    .font(.dm(.footnote, weight: .semibold))
                    .foregroundStyle(Color.tfTinte)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// Fensteraufkleber und Flyer (Druckvorlagen mit Studionamen): öffnen im Safari-Fenster der App,
/// dort Teilen → Drucken oder als PDF sichern. Druckvorlagen sagen „Ratenzahlung möglich*“ → Pflichtsatz darunter.
struct DruckBlattB: View {
    let material: [DruckMaterial]

    @Environment(\.dismiss) private var dismiss
    @Environment(WerbungStore.self) private var werbung
    @State private var offen: URL?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                BlattKopfB(titel: "Fensteraufkleber und Flyer", unter: "Zum Drucken, mit deinem Studionamen") { dismiss() }
                    .padding(.top, 18)
                Text(WerbungTexte.druckText).bText(15, farbe: .bLeise)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 12)
                VStack(spacing: 0) {
                    ForEach(material) { m in
                        LinieB()
                        Button { offen = URL(string: m.url) } label: {
                            ListenZeileB(name: m.titel, unter: WerbungTexte.druckZeile, symbol: "printer") {
                                Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.bText)
                                    .accessibilityHidden(true)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 12)
                KlarnaFussnote(text: werbung.fussnote).padding(.top, 14)
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 20)
        }
        .background(Color.bBlatt)
        .presentationDetents([.medium, .large])
        .presentationCornerRadius(28)
        .sheet(item: Binding(get: { offen.map(WebZiel.init) }, set: { offen = $0?.url })) { z in
            SafariFenster(url: z.url).ignoresSafeArea()
        }
    }
}

struct WebZiel: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}

/// SFSafariViewController (eigene Cookies, Teilen/Drucken über das Teilen-Symbol)
struct SafariFenster: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let k = SFSafariViewController.Configuration()
        k.entersReaderIfAvailable = false
        let vc = SFSafariViewController(url: url, configuration: k)
        vc.preferredControlTintColor = UIColor.hellDunkel(0x1F3D5C, 0xFBB316)
        vc.dismissButtonStyle = .done
        return vc
    }

    func updateUIViewController(_ vc: SFSafariViewController, context: Context) {}
}

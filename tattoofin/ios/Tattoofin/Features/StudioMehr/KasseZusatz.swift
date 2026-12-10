import SwiftUI

/// Kasse: Schalter „Kunde wird heute im Studio tätowiert“ (nur Gesamtpreis, wie #l-heute im Web).
/// Nur dann steht auf der Bezahlseite „heute im Studio“.
struct HeuteSchalter: View {
    @Binding var an: Bool
    /// Kleine iPhones: Erklärung in einer Zeile
    var kompakt = false
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        // Flach (ohne Karte), damit Ziffernblock und „Zahlungslink erstellen“ in den ersten Bildschirm passen.
        // Der Hinweis steht unter dem Schalter statt in seinem Label: Im Label wurde er bei großer Schrift abgeschnitten
        // (DS-Audit 18.11.2026). Kleine iPhones: weiter eine Zeile, aber umbrechen statt verkleinern ab AX-Größen.
        VStack(alignment: .leading, spacing: 1) {
            Toggle(isOn: $an) {
                Text(Texte.Kasse2.heute).font(.dm(.subheadline, weight: .semibold)).foregroundStyle(Color.tfTinte)
            }
            .tint(Color.tfGruen)
            .accessibilityHint(Texte.Kasse2.heuteHinweis)
            .accessibilityIdentifier("heute-im-studio")
            // Kleine iPhones (SE) bei normaler Schrift: Erklärung nur für VoiceOver (accessibilityHint oben), sonst passt der
            // Ziffernblock nicht ganz über „Zahlungslink erstellen“ (UI-Test KasseLayout, 25.11.2026)
            if !(kompakt && !schrift.isAccessibilitySize) {
                Text(Texte.Kasse2.heuteHinweis).font(.dm(.caption)).foregroundStyle(Color.tfLeise)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 4)
    }
}

/// Gebührenhinweis unter dem Betrag (wie feeHinweis() im Web): bei Provision „Du bekommst … · Tattoofin x %“,
/// sonst Hinweis auf die Gebühr des Zahlungsanbieters.
struct GebuehrHinweis: View {
    let cent: Int?
    /// false: Platz bleibt reserviert, Text unsichtbar (ungültiger Betrag), damit darunter nichts verrutscht
    var sichtbar: Bool = true
    /// Bedienungshilfen-Größen: nur kurze Zeile „Gebühr des Anbieters (i)“, der ganze Satz hinter dem (i) (Abnahme 1.1, Runde 4)
    var alsInfo: Bool = false
    @State private var infoOffen = false
    @State private var mehr = StudioMehrStore.shared
    @Environment(PortalStore.self) private var portal

    /// Längster möglicher Betrag (5 Stellen vor dem Komma) für den reservierten Platz
    private static let platzhalterCent = 9_999_999

    static func text(cent: Int?, studio: StudioMehr?) -> String? {
        guard let cent, cent > 0, let studio else { return nil }
        if studio.istProvision, let p = studio.provisionProzent, p > 0 {
            let gebuehr = Int((Double(cent) * p / 100).rounded())
            let prozent = p.rounded() == p ? String(Int(p)) : String(format: "%.1f", p).replacingOccurrences(of: ".", with: ",")
            return Texte.Kasse2.provision(anDich: cent - gebuehr, prozent: prozent, gebuehr: gebuehr)
        }
        return Texte.Kasse2.gebuehrStripe
    }

    var body: some View {
        if alsInfo, sichtbar, let t = Self.text(cent: cent, studio: mehr.studio) {
            Button { infoOffen = true } label: {
                HStack(spacing: 6) {
                    Text(Texte.Kasse2.gebuehrKurz)
                    Image(systemName: "info.circle").accessibilityHidden(true)
                }
                .font(.dm(.footnote, weight: .semibold))
                .foregroundStyle(Color.tfLeise)
                .frame(minHeight: 44)
            }
            .buttonStyle(.plain)
            .accessibilityHint(Texte.Kasse2.gebuehrInfoHinweis)
            .accessibilityIdentifier("gebuehr-hinweis")
            .alert(Texte.Kasse2.gebuehrKurz, isPresented: $infoOffen) {
                Button("OK", role: .cancel) {}
            } message: { Text(t) }
            .task(id: portal.geladenAm) {
                if portal.geladenAm != nil { await mehr.laden(wennAelterAls: 300) }
            }
        } else if alsInfo {
            // Große Schrift ohne gültigen Betrag: genau so viel Platz wie die Info-Zeile (44 pt), damit nichts verrutscht
            Color.clear.frame(maxWidth: .infinity).frame(height: 44)
                .accessibilityHidden(true)
                .task(id: portal.geladenAm) {
                    if portal.geladenAm != nil { await mehr.laden(wennAelterAls: 300) }
                }
        } else {
            voll
        }
    }

    private var voll: some View {
        // ZStack mit unsichtbarem längsten Text: Die Höhe bleibt gleich, egal ob und welcher Betrag gerade dasteht
        ZStack {
            Color.clear.frame(height: 0)
            if let platz = Self.text(cent: Self.platzhalterCent, studio: mehr.studio) {
                zeile(platz).hidden().accessibilityHidden(true)
            }
            if sichtbar, let t = Self.text(cent: cent, studio: mehr.studio) {
                zeile(t).accessibilityIdentifier("gebuehr-hinweis")
            }
        }
        // Erst nach der Portal-Abfrage der Kasse: Die liefert den Konto-Teil mit, dann ist hier nichts mehr zu laden
        .task(id: portal.geladenAm) {
            if portal.geladenAm != nil { await mehr.laden(wennAelterAls: 300) }
        }
    }

    private func zeile(_ t: String) -> some View {
        Text(t)
            .font(.dm(.footnote))
            .foregroundStyle(Color.tfLeise)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
    }
}

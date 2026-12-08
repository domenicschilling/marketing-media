import SwiftUI

/// Stripe im Konto (Abnahme 1.1, Nr. 16): eine Zeile „Stripe · Alles bereit ✓ ›“, die Einzelheiten auf dieser Unterseite.
enum StripeZustand {
    case test, bereit, fehlt

    init(studio: Studio?) {
        let st = studio?.stripe
        if studio?.istTestmodus == true && st?.verbunden != true {
            self = .test
        } else if st?.verbunden == true && st?.freigegeben == true && st?.auszahlungen == true {
            self = .bereit
        } else {
            self = .fehlt
        }
    }

    var text: String {
        switch self {
        case .test: Texte.AbnahmeG5.stripeTest
        case .bereit: Texte.AbnahmeG5.stripeBereit
        case .fehlt: Texte.AbnahmeG5.stripeFehlt
        }
    }
}

/// Zeile im Konto: „Stripe“ links, Zustand und Zeichen rechts. Bei großer Schrift untereinander.
struct StripeKontoZeile: View {
    let zustand: StripeZustand

    private var zeichen: some View {
        Group {
            switch zustand {
            case .bereit: Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.tfGruen)
            case .fehlt: Image(systemName: "exclamationmark.circle.fill").foregroundStyle(Color.tfRot)
            case .test: Image(systemName: "testtube.2").foregroundStyle(Color.tfAkzent)
            }
        }
        .accessibilityHidden(true)
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) {
                Text(Texte.AbnahmeG5.stripe).foregroundStyle(Color.tfLeise)
                Spacer(minLength: 12)
                Text(zustand.text).foregroundStyle(Color.tfTinte)
                zeichen
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(Texte.AbnahmeG5.stripe).foregroundStyle(Color.tfLeise)
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    zeichen
                    Text(zustand.text).foregroundStyle(Color.tfTinte)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .font(.dm(.body))
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)  // ds-ok: Zeilentitel, Wortbruch vermeiden
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Texte.AbnahmeG5.stripeZeileLabel(zustand.text))
        .accessibilityIdentifier(zustand == .test ? "stripe-testmodus" : "stripe-zeile")
    }
}

/// Unterseite (Gestaltung B) mit den drei Punkten, „Neu prüfen“ und (falls nötig) dem Weg zur Stripe-Einrichtung
struct StripeStatusView: View {
    @Environment(PortalStore.self) private var portal
    @Environment(\.openURL) private var openURL
    @Environment(\.dismiss) private var dismiss
    @State private var prueft = false
    @State private var fehler: String?

    private var studio: Studio? { portal.studio }

    var body: some View {
        let st = studio?.stripe
        let zustand = StripeZustand(studio: studio)
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.AbnahmeG5.stripe)
        } rechts: {
            KontoKnopf()
        } inhalt: {
            Abzeichen(text: zustand.text, art: zustand == .bereit ? .bezahlt : (zustand == .test ? .neutral : .offen))
                .padding(.bottom, 10)
                .accessibilityIdentifier(zustand == .test ? "stripe-testmodus" : "stripe-zeile")
            VStack(spacing: 0) {
                LinieB()
                if zustand == .test {
                    HStack(spacing: 10) {
                        Image(systemName: "testtube.2").foregroundStyle(Color.bText).accessibilityHidden(true)
                        Text(Texte.Konto.stripeTestmodus).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                    LinieB()
                } else {
                    StatusZeileB(titel: Texte.Konto.stripeVerbunden, ok: st?.verbunden == true)
                    LinieB()
                    StatusZeileB(titel: Texte.Konto.stripeFreigegeben, ok: st?.freigegeben == true)
                    LinieB()
                    StatusZeileB(titel: Texte.Konto.stripeAuszahlungen, ok: st?.auszahlungen == true)
                    LinieB()
                }
            }
            AbsatzB(zustand == .test ? Texte.AbnahmeG5.stripeTestHinweis : Texte.AbnahmeG5.stripeSeiteHinweis, groesse: 14)
                .padding(.top, 10)

            if let u = studio?.connectUrl.flatMap(URL.init(string:)), st?.freigegeben != true, studio?.istTestmodus != true {
                Button { openURL(u) } label: { Label(Texte.Kasse.stripeOeffnen, systemImage: "safari") }
                    .buttonStyle(.hauptB)
                    .padding(.top, 20)
            }
            Button {
                pruefen()
            } label: {
                HStack(spacing: 8) {
                    if prueft { ProgressView() }
                    Label(Texte.Konto.neuPruefen, systemImage: "arrow.clockwise")
                }
            }
            .buttonStyle(.zweitB)
            .disabled(prueft)
            .padding(.top, 12)
            if let fehler { FehlerZeile(text: Texte.Konto11.nichtGeprueft(fehler)).padding(.top, 8) }
        }
    }

    private func pruefen() {
        prueft = true
        fehler = nil
        Task {
            defer { prueft = false }
            do {
                _ = try await APIClient.shared.kontoStatus()
                await portal.laden()
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

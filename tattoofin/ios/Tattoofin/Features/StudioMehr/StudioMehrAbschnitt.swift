import SwiftUI

/// WhatsApp-Hilfe (Konto → Hilfe, Werbung)
enum StudioMehrAbschnitt {
    static let whatsappNummer = "491624502375"

    static var whatsappURL: URL {
        var c = URLComponents(string: "https://wa.me/\(whatsappNummer)")!
        c.queryItems = [URLQueryItem(name: "text", value: Texte.Mehr.hilfeWhatsappNachricht)]
        return c.url!
    }
}

/// „Dein Studio“ im Konto (Gestaltung B): Einstellungen, rechtliche Lage, Fragebogen, Abrechnungen (nur Provision über Stripe),
/// Bei Stripe ansehen (nur Inhaber, Stripe verbunden).
struct StudioMehrSeiteB: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    @State private var mehr = StudioMehrStore.shared
    @State private var stripeLaedt = false
    @State private var fehler: String?

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }
    private var s: StudioMehr? { mehr.studio }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.Mehr.abschnitt)
        } rechts: {
            KontoKnopf()
        } inhalt: {
            VStack(spacing: 0) {
                LinieB()
                NavigationLink { EinstellungenView().seitenBreite(Lesebreite.formular) } label: {
                    KontoZeileB(symbol: "gearshape", titel: Texte.Mehr.einstellungen,
                                unter: s?.keineAnzahlung == true ? Texte.Mehr.einstellungenTextOhneAnzahlung : Texte.Mehr.einstellungenText) { Pfeil() }
                }
                .buttonStyle(.plain)
                LinieB()
                NavigationLink { RechtView() } label: {
                    KontoZeileB(symbol: "scale.3d", titel: Texte.Mehr.recht, unter: rechtUnter) { Pfeil() }
                }
                .buttonStyle(.plain)
                if istInhaber {
                    LinieB()
                    NavigationLink { FragebogenView().seitenBreite(Lesebreite.formular) } label: {
                        KontoZeileB(symbol: "list.clipboard", titel: Texte.Mehr.fragebogen,
                                    unter: s?.fragebogenAm.flatMap(Datum.tag).map(Texte.Mehr.fragebogenAm) ?? Texte.Mehr.fragebogenOffen) { Pfeil() }
                    }
                    .buttonStyle(.plain)
                }
                if s?.istProvision == true && s?.istStripeAbrechnung == true {
                    LinieB()
                    NavigationLink { AbrechnungenView() } label: {
                        KontoZeileB(symbol: "doc.text", titel: Texte.Mehr.abrechnungen, unter: nil) { Pfeil() }
                    }
                    .buttonStyle(.plain)
                }
                if istInhaber && s?.stripe?.verbunden == true {
                    LinieB()
                    Button { stripeOeffnen() } label: {
                        KontoZeileB(symbol: "building.columns", titel: Texte.Mehr.stripeAnsehen, unter: Texte.Mehr.stripeAnsehenText) {
                            if stripeLaedt { ProgressView() } else { Pfeil() }
                        }
                    }
                    .buttonStyle(.plain)
                    .disabled(stripeLaedt)
                }
                LinieB()
            }
            if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }
        }
        .task { await mehr.laden(wennAelterAls: 30) }
    }

    private var rechtUnter: String {
        if let r = s?.recht, r.aktuell == true, let d = Datum.tag(r.am) { return Texte.Mehr.rechtGelesen(d) }
        return Texte.Mehr.rechtOffen
    }

    /// Login-Link ins Stripe-Dashboard (einmal gültig, kurz) frisch holen und in Safari-Ansicht öffnen
    private func stripeOeffnen() {
        stripeLaedt = true
        fehler = nil
        Task {
            defer { stripeLaedt = false }
            do {
                SafariOeffner.oeffnen(try await APIClient.shared.stripeDashboardLink())
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

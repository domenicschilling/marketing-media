import StoreKit
import SwiftUI

/// R5: Abo-Bildschirm nach Apple 3.1.2. Preis nur aus dem App Store (product.displayPrice), Zeitraum, automatische
/// Verlängerung, Kündigung, Links zu Vertrag, Datenschutz und Apple-EULA, „Käufe wiederherstellen“.
/// Kein Web-Preis, kein Hinweis auf einen anderen Kaufweg (Apple 3.1.3).
/// Gratis-Zeitraum (Einführungsangebot) nur, wenn der Apple-Account berechtigt ist; der Monatspreis bleibt die größte Preisangabe.
struct AboView: View {
    enum Modus: Hashable {
        /// Neues Studio mit offenem Entwurf
        case neu(RegistrierungEntwurf)
        /// Angemeldeter Inhaber, Apple-Abo beendet
        case erneuern
    }

    struct Aktionen {
        var neuAnfangen: (String) -> Void = { _ in }
        var zurAnmeldung: (String) -> Void = { _ in }
        var wiederhergestellt: (WiederherstellenErgebnis) -> Void = { _ in }
        var fertig: () -> Void = {}
    }

    let modus: Modus
    var aktionen = Aktionen()

    @Environment(PortalStore.self) private var portal
    @Environment(\.purchase) private var purchase
    @Environment(\.openURL) private var openURL
    @Environment(\.dismiss) private var dismiss
    @State private var kauft = false
    @State private var stelltHer = false
    @State private var wartet = false
    @State private var fehler: String?
    @State private var hinweis: String?
    @State private var offenerKauf: OffenerKauf?
    @State private var seite: Rechtsseite?
    /// Gratis-Zeitraum, falls Einführungsangebot „kostenlos“ und der Apple-Account berechtigt ist (sonst nil)
    @State private var gratis: String?

    /// Kauf ist bei Apple durch, der Server hat ihn noch nicht bestätigt (gleicher JWS wird erneut gesendet)
    private struct OffenerKauf {
        let tx: StoreKit.Transaction
        let jws: String
    }

    private var abo: AboManager { AboManager.shared }

    private var kaufUUID: UUID? {
        switch modus {
        case .neu(let e): e.uuid
        case .erneuern: portal.studio?.apple?.uuid
        }
    }

    private var erneuern: Bool { modus == .erneuern }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Abo")
        } rechts: {
            EmptyView()
        } inhalt: {
            if let p = abo.produkt {
                inhalt(p)
            } else if abo.produktFehler && !abo.produktLaedt {
                LadeFehlerB(text: Texte.Abo.ladeFehler) { Task { await abo.produktLaden() } }
            } else {
                LadenB()
            }
        }
        .task {
            if abo.produkt == nil { await abo.produktLaden() }
            if let p = abo.produkt { gratis = await Self.gratisDauer(p) }
        }
        .sheet(item: $seite) { RechtsAnsicht(seite: $0) }
        .onChange(of: portal.studio?.apple?.istBeendet) { _, beendet in
            // Kauf kam über Transaction.updates (z. B. nach „wartet auf Bestätigung“)
            if erneuern && beendet == false { aktionen.fertig() }
        }
    }

    private func inhalt(_ p: Product) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            if erneuern { Text(Texte.Abo.erneuernTitel).bText(15, .semibold, farbe: .bLeise) }
            kopf(p)
            preis(p)
            leistungen

            if wartet { HinweisB(symbol: "clock", text: Texte.Abo.wartet) }
            if let hinweis { HinweisB(symbol: "info.circle", text: hinweis) }
            if let fehler { FehlerZeile(text: fehler) }

            Button {
                if let o = offenerKauf { Task { await bestaetigen(tx: o.tx, jws: o.jws) } } else { kaufen(p) }
            } label: {
                if kauft { ProgressView().tint(Color.tfBlau) } else {
                    Text(offenerKauf != nil ? Texte.Allgemein.nochmal : gratis.map(Texte.Abo.kaufenGratis) ?? Texte.Abo.kaufen)
                }
            }
            .buttonStyle(.hauptB)
            .disabled(kauft || stelltHer || kaufUUID == nil)
            .accessibilityIdentifier("abo-kaufen")

            Text(gratis.map { Texte.Abo.kleingedrucktGratis($0, preis: p.displayPrice) } ?? Texte.Abo.kleingedruckt)
                .accessibilityIdentifier("abo-kleingedruckt")
                .bText(13, farbe: .bLeise)
                .fixedSize(horizontal: false, vertical: true)

            VStack(alignment: .leading, spacing: 0) {
                linkKnopf(Texte.Abo.vertragLink, symbol: "signature") { seite = .vertrag }
                linkKnopf(Texte.Abo.datenschutzLink, symbol: "hand.raised") { seite = .datenschutz }
                linkKnopf(Texte.Abo.eulaLink, symbol: "safari") { openURL(AboKonstanten.eulaURL) }
            }

            Button {
                wiederherstellen()
            } label: {
                if stelltHer { ProgressView() } else { Text(Texte.Abo.wiederherstellen) }
            }
            .buttonStyle(.zweitB)
            .disabled(kauft || stelltHer)
            .accessibilityIdentifier("abo-wiederherstellen")
        }
    }

    private func kopf(_ p: Product) -> some View {
        HStack(spacing: 14) {
            Image(.figur)
                .resizable()
                .scaledToFit()
                .frame(width: 52, height: 52)
                .padding(8)
                .background(Color.bGelb, in: Circle())
                .overlay(Circle().stroke(Color.tfBlau, lineWidth: 2))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                BlattTitelB(p.displayName.isEmpty ? Texte.Abo.titel : p.displayName)
                Text(zeitraum(p)).bText(15, .semibold, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func preis(_ p: Product) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            if let g = gratis {
                Text(Texte.Abo.gratisAbzeichen(g))
                    .bText(14, .bold, farbe: .tfBlau)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Color.bGelb, in: Capsule())
                    .padding(.bottom, 4)
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(p.displayPrice).bText(40, .heavy)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(Texte.Abo.proMonat).bText(18, .semibold)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(p.displayPrice).bText(40, .heavy)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(Texte.Abo.proMonat).bText(18, .semibold)
                }
            }
            Text(gratis.map { "\(Texte.Abo.inklMwSt) · \(Texte.Abo.danach($0))" } ?? Texte.Abo.inklMwSt)
                .bText(14, farbe: .bLeise)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.bGelbHell, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(gratis.map { "\(Texte.Abo.gratisAbzeichen($0)). Danach \(p.displayPrice) \(Texte.Abo.proMonat), \(Texte.Abo.inklMwSt)" }
            ?? "\(p.displayPrice) \(Texte.Abo.proMonat), \(Texte.Abo.inklMwSt)")
        .accessibilityIdentifier("abo-preis")
    }

    private var leistungen: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(Texte.Abo.leistungenLabel).bText(17, .bold).accessibilityAddTraits(.isHeader)
            ForEach(Texte.Abo.leistungen, id: \.self) { l in
                PunktB(text: l, symbol: "checkmark.circle.fill", symbolFarbe: .bGruen)
            }
        }
    }

    private func linkKnopf(_ titel: String, symbol: String, aktion: @escaping () -> Void) -> some View {
        Button(action: aktion) {
            Label(titel, systemImage: symbol)
        }
        .buttonStyle(.textB)
    }

    private func zeitraum(_ p: Product) -> String {
        guard let z = p.subscription?.subscriptionPeriod else { return Texte.Abo.zeitraum(1) }
        let monate = switch z.unit {
        case .year: z.value * 12
        case .month: z.value
        default: 1
        }
        return Texte.Abo.zeitraum(monate)
    }

    /// Gratis-Zeitraum des Einführungsangebots, nur wenn kostenlos und der Apple-Account berechtigt ist
    static func gratisDauer(_ p: Product) async -> String? {
        guard let sub = p.subscription, let offer = sub.introductoryOffer, offer.paymentMode == .freeTrial,
              await sub.isEligibleForIntroOffer else { return nil }
        let z = offer.period
        let n = z.value * max(offer.periodCount, 1)
        return switch z.unit {
        case .day: Texte.Abo.gratisDauer(tage: n, monate: nil)
        case .week: Texte.Abo.gratisDauer(tage: n * 7, monate: nil)
        case .month: Texte.Abo.gratisDauer(tage: nil, monate: n)
        case .year: Texte.Abo.gratisDauer(tage: nil, monate: n * 12)
        @unknown default: nil
        }
    }

    // MARK: Kauf

    private func kaufen(_ p: Product) {
        guard let uuid = kaufUUID else { fehler = Texte.Fehler.unbekannt; return }
        kauft = true
        fehler = nil
        hinweis = nil
        Task {
            defer { kauft = false }
            do {
                let r = try await purchase(p, options: [.appAccountToken(uuid)])
                switch r {
                case .success(let v):
                    switch v {
                    case .verified(let tx):
                        wartet = false
                        await bestaetigen(tx: tx, jws: v.jwsRepresentation)
                    case .unverified:
                        fehler = Texte.Abo.unverifiziert
                    }
                case .pending:
                    wartet = true
                case .userCancelled:
                    break
                @unknown default:
                    break
                }
            } catch {
                log.error("Abo: Kauf fehlgeschlagen: \(error.localizedDescription, privacy: .public)")
                fehler = KaufFehler.text(error)  // Originaltext steht nur im Protokoll
            }
        }
    }

    private func bestaetigen(tx: StoreKit.Transaction, jws: String) async {
        kauft = true
        defer { kauft = false }
        fehler = nil
        let r: KaufReaktion = switch modus {
        case .neu(let e): await abo.entwurfBestaetigen(tx: tx, jws: jws, entwurf: e)
        case .erneuern: await abo.erneuern(tx: tx, jws: jws)
        }
        offenerKauf = nil
        switch r {
        case .erfolg:
            // Neu: AppState wechselt zur Einrichtung. Erneuern: Kasse ist wieder offen.
            if erneuern { aktionen.fertig() }
        case .nochmal(let t):
            offenerKauf = OffenerKauf(tx: tx, jws: jws)
            fehler = t
        case .abschliessen(let t), .text(let t):
            fehler = t
        case .neuAnfangen(let t):
            aktionen.neuAnfangen(t)
        case .zurAnmeldung(let t):
            aktionen.zurAnmeldung(t)
        }
    }

    private func wiederherstellen() {
        stelltHer = true
        fehler = nil
        hinweis = nil
        let entwurf: RegistrierungEntwurf? = if case .neu(let e) = modus { e } else { nil }
        Task {
            defer { stelltHer = false }
            let r = await abo.wiederherstellen(entwurf: entwurf, angemeldet: erneuern)
            switch r {
            case .keinAbo: hinweis = Texte.Registrieren.keinAboGefunden
            case .fehler(let t): fehler = t
            case .abgebrochen: break
            case .aktualisiert:
                if portal.studio?.apple?.istBeendet == false { aktionen.fertig() } else { hinweis = Texte.Abo.wiederhergestellt }
            case .angemeldet, .anmelden:
                aktionen.wiederhergestellt(r)
            }
        }
    }
}

/// „Abo wieder abschließen“ (Kasse und Konto) als Sheet für den angemeldeten Inhaber
struct AboErneuernSheet: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            AboView(modus: .erneuern, aktionen: AboView.Aktionen(fertig: { dismiss() })).seitenBreite(Lesebreite.formular)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(Texte.Allgemein.abbrechen) { dismiss() }.font(.dm(.body)).dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                    }
                }
        }
    }
}

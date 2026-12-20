import SwiftUI

extension String {
    var leerAlsNil: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

extension Array where Element == String? {
    /// Nicht-leere Teile mit Trenner verbinden: ["Rose", "", nil, "Karte"] → "Rose · Karte"
    func verbunden(_ trenner: String = " · ") -> String {
        compactMap { $0?.leerAlsNil }.joined(separator: trenner)
    }
}

/// Einfaches Textfeld mit Beschriftung
struct Eingabefeld: View {
    let titel: String
    @Binding var text: String
    /// Beispiel im leeren Feld (sonst der Titel)
    var platzhalter: String?
    var inhalt: UITextContentType?
    var tastatur: UIKeyboardType = .default
    var grossschreibung: TextInputAutocapitalization = .sentences

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(titel).font(.dm(.subheadline, weight: .semibold)).foregroundStyle(Color.tfTinte)
                .accessibilityHidden(true)
            TextField(titel, text: $text, prompt: tfPlatzhalter(self.platzhalter ?? titel))
                .accessibilityLabel(titel)
                .textContentType(inhalt)
                .keyboardType(tastatur)
                .textInputAutocapitalization(tastatur == .emailAddress ? .never : grossschreibung)
                .autocorrectionDisabled(tastatur == .emailAddress)
                .font(.dm(.body))
                .padding(12)
                .background(Color.tfHintergrund, in: RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.tfFeldRahmen, lineWidth: 1.5))
        }
    }
}

/// Ziffernblock 1–9, Komma, 0, Löschen
struct Ziffernblock: View {
    @Binding var eingabe: BetragEingabe
    /// 52 pt, auf kleinen Bildschirmen 44 pt (Mindestgröße für Tippflächen)
    var tastenHoehe: CGFloat = 52
    var abstand: CGFloat = 7
    @State private var tipp = 0

    private let reihen = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], [",", "0", "⌫"]]

    var body: some View {
        Grid(horizontalSpacing: 8, verticalSpacing: abstand) {
            ForEach(reihen, id: \.self) { reihe in
                GridRow {
                    ForEach(reihe, id: \.self) { t in
                        Button {
                            eingabe.taste(t)
                            tipp += 1
                        } label: {
                            Group {
                                if t == "⌫" { Image(systemName: "delete.left") } else { Text(t) }
                            }
                            .font(.system(size: 25, weight: .semibold).monospacedDigit())
                            .foregroundStyle(Color.bText)
                            .frame(maxWidth: .infinity, minHeight: tastenHoehe)
                            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(Texte.Kasse.tasteLabel(t))
                        .onLongPressGesture(minimumDuration: 0.5) {
                            if t == "⌫" { eingabe.leeren(); tipp += 1 }
                        }
                    }
                }
            }
        }
        .sensoryFeedback(.selection, trigger: tipp)
        // Einzige Schrift-Grenze der App: 12 Tasten in 3 Spalten passen bei AX-Größen nicht mehr nebeneinander, und
        // Ziffern auf einer Taste brauchen keine größere Schrift, um lesbar zu sein (Brief ds-brief-kern.md).
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)  // ds-ok: Ziffernblock, 3 Spalten, Ziffern bleiben lesbar
    }
}

/// Hinweis, wenn nicht kassiert werden kann: Apple-Abo beendet, Testkauf (Sandbox), Stripe noch nicht verbunden
/// oder noch nicht freigegeben, Vertrag nicht aktiv.
struct GesperrtKarte: View {
    let studio: Studio
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var szene
    @State private var prueft = false
    @State private var meldung: String?
    @State private var aboOffen = false
    @State private var adresseOffen = false

    enum Fall: Equatable {
        case aboBeendet, sandbox, stripeVerbinden, adresseFehlt, wartet
    }

    /// Welcher Hinweis gilt (Reihenfolge: beendetes Abo vor Testkauf, damit auch ein abgelaufener Testkauf neu abgeschlossen werden kann)
    nonisolated static func fall(_ s: Studio) -> Fall {
        if s.istApple, s.apple?.istBeendet == true { return .aboBeendet }
        if s.stripe?.verbunden != true {
            if s.istApple, s.apple?.istSandbox == true { return .sandbox }
            return .stripeVerbinden
        }
        // Stripe frei, aber die Adresse der Zahlseite fehlt (Server: darfKassieren → studioAdresseDa)
        if s.stripe?.freigegeben == true, s.adresseFehlt { return .adresseFehlt }
        return .wartet
    }

    /// Meldung nach „Status neu prüfen“ passend zum Grund (nicht immer „Stripe hat noch nicht freigegeben“)
    nonisolated static func pruefMeldung(_ s: Studio) -> String? {
        if s.darfKassieren { return nil }
        switch fall(s) {
        case .aboBeendet: return nil
        case .adresseFehlt: return Texte.Kasse11.adresseNochNoetig
        case .wartet where s.stripe?.freigegeben == true: return Texte.Kasse.vertragNichtAktiv
        case .sandbox, .stripeVerbinden, .wartet: return Texte.Kasse.nochNichtFrei
        }
    }

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }
    private var connect: URL? { studio.connectUrl.flatMap(URL.init(string:)) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                switch Self.fall(studio) {
                case .aboBeendet: aboBeendet
                case .sandbox: sandbox
                case .stripeVerbinden: stripeVerbinden
                case .adresseFehlt: adresseFehlt
                case .wartet: wartet
                }
            }
            .karte()
            .padding(16)
        }
        .refreshable { await portal.laden() }
        .sheet(isPresented: $aboOffen) { AboErneuernSheet() }
        .sheet(isPresented: $adresseOffen) {
            NavigationStack { AdresseView(alsBlatt: true) }.seitenBreite(Lesebreite.formular)
                .environment(portal)
        }
        .onChange(of: szene) { _, neu in
            // Zurück aus Safari (Stripe-Einrichtung) oder den Einstellungen: Stand neu holen
            if neu == .active { Task { await portal.laden() } }
        }
    }

    private func symbol(_ name: String) -> some View {
        Image(systemName: name)
            .font(.system(size: 44))  // ds-ok: Zier-Symbol im Sperr-Hinweis (44 pt), Text wächst mit
            .foregroundStyle(Color.tfAkzent)
            .accessibilityHidden(true)
    }

    private func text(_ t: String) -> some View {
        Text(t)
            .font(.dm(.body))
            .foregroundStyle(Color.tfTinte)
            .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder private var aboBeendet: some View {
        symbol("calendar.badge.exclamationmark")
        Ueberschrift(Texte.Kasse.aboAbgelaufenTitel, groesse: 26)
        text(Texte.Kasse.aboAbgelaufenText)
        if istInhaber {
            Button(Texte.Kasse.aboWiederAbschliessen) { aboOffen = true }
                .buttonStyle(.haupt)
                .accessibilityIdentifier("abo-wieder-abschliessen")
        } else {
            HinweisKarte(text: Texte.Kasse.aboTeamHinweis, symbol: "person.fill")
        }
    }

    @ViewBuilder private var sandbox: some View {
        symbol("testtube.2")
        Ueberschrift(Texte.Kasse.sandboxTitel, groesse: 26)
        text(Texte.Kasse.sandboxText)
        pruefenKnopf(haupt: false)
    }

    @ViewBuilder private var stripeVerbinden: some View {
        symbol("link.circle.fill")
        Ueberschrift(Texte.Kasse.stripeTitel, groesse: 26)
        text(Texte.Kasse.stripeText)
        if let meldung { HinweisKarte(text: meldung, symbol: "info.circle.fill") }
        if let u = connect {
            Button {
                openURL(u)
            } label: {
                Label(Texte.Kasse.stripeEinrichten, systemImage: "safari")
            }
            .buttonStyle(.haupt)
            .accessibilityIdentifier("stripe-einrichten")
        }
        pruefenKnopf(haupt: connect == nil)
    }

    @ViewBuilder private var adresseFehlt: some View {
        symbol("mappin.and.ellipse")
        Ueberschrift(Texte.Kasse11.adresseTitel, groesse: 26)
        text(studio.adresseIstVorschlag ? Texte.Kasse11.adresseVorschlagText : Texte.Kasse11.adresseText)
        if let meldung { HinweisKarte(text: meldung, symbol: "info.circle.fill") }
        if istInhaber {
            Button {
                adresseOffen = true
            } label: {
                Label(studio.adresseIstVorschlag ? Texte.Kasse11.adressePruefen : Texte.Kasse11.adresseEintragen, systemImage: "mappin.and.ellipse")
            }
            .buttonStyle(.haupt)
            .accessibilityIdentifier("adresse-eintragen")
        } else {
            HinweisKarte(text: Texte.Kasse11.adresseTeam, symbol: "person.fill")
        }
        pruefenKnopf(haupt: !istInhaber)
    }

    @ViewBuilder private var wartet: some View {
        symbol("hourglass")
        Ueberschrift(Texte.Kasse.gesperrtTitel, groesse: 26)
        text(studio.stripe?.freigegeben == true ? Texte.Kasse.vertragNichtAktiv : Texte.Kasse.gesperrtText)
        if let meldung { HinweisKarte(text: meldung, symbol: "info.circle.fill") }
        pruefenKnopf(haupt: true)
        // Stripe prüft noch, die Adresse fehlt auch: schon jetzt eintragen (wie die Checkliste im Web)
        if istInhaber, studio.adresseFehlt {
            Button(Texte.Kasse11.adresseSchonJetzt) { adresseOffen = true }
                .buttonStyle(.zweit)
                .accessibilityIdentifier("adresse-eintragen")
        }
        if let u = connect, studio.stripe?.freigegeben != true {
            Button {
                openURL(u)
            } label: {
                Label(Texte.Kasse.stripeOeffnen, systemImage: "safari")
            }
            .buttonStyle(.zweit)
        }
    }

    @ViewBuilder private func pruefenKnopf(haupt: Bool) -> some View {
        let knopf = Button {
            neuPruefen()
        } label: {
            if prueft { ProgressView().tint(Color.tfBlau) } else { Text(Texte.Kasse.statusPruefen) }
        }
        .disabled(prueft)
        .accessibilityIdentifier("status-pruefen")
        if haupt { knopf.buttonStyle(.haupt) } else { knopf.buttonStyle(.zweit) }
    }

    private func neuPruefen() {
        prueft = true
        meldung = nil
        Task {
            defer { prueft = false }
            do {
                let s = try await APIClient.shared.kontoStatus()
                await portal.laden()
                meldung = Self.pruefMeldung(portal.studio ?? s)
            } catch {
                meldung = fehlerText(error)
            }
        }
    }
}

import SwiftUI

/// Zustand der Anmeldung eines neuen Studios (R1–R5). Die Angaben liegen nur im Speicher, bis sie abgeschickt sind
/// (nicht in UserDefaults). Nach „Weiter zum Abo“ liegt der Entwurf im Schlüsselbund (RegistrierungSpeicher).
@MainActor
@Observable
final class RegistrierungModell {
    var email = ""
    var registrierToken: String?
    var daten = StudioDaten()
    var bestaetigt = Bestaetigungen()
    /// Vom Server gemeldete Fehlerfelder (code "eingabe")
    var serverFelder: Set<StudioFeld> = []
    /// Offene Anmeldung aus dem Schlüsselbund (< 30 Tage)
    var entwurf: RegistrierungEntwurf?
    /// Hinweis und Vorbelegung für den Anmelde-Bildschirm (R0), z. B. nach „Käufe wiederherstellen“
    var anmeldeHinweis: String?
    var anmeldeEmail: String?
    /// Hinweis auf R1 (z. B. „Deine Anmeldung ist abgelaufen“)
    var registrierHinweis: String?

    init() {
        entwurf = RegistrierungSpeicher.lesen()
    }

    func entwurfNeuLesen() { entwurf = RegistrierungSpeicher.lesen() }

    /// Antwort von registrieren/pruefen (art "registrieren") übernehmen
    func uebernehmen(_ a: RegistrierenPruefenAntwort, email: String) {
        registrierToken = a.registrierToken
        self.email = a.email ?? email
        serverFelder = []
        if let e = a.entwurf {
            daten = StudioDaten(entwurf: e)
        }
    }

    /// Alles vergessen (neu anfangen)
    func zuruecksetzen() {
        RegistrierungSpeicher.loeschen()
        entwurf = nil
        registrierToken = nil
        daten = StudioDaten()
        bestaetigt = Bestaetigungen()
        serverFelder = []
    }
}

// MARK: - R1 E-Mail bestätigen

struct RegistrierenEmailView: View {
    let weiter: (_ email: String, _ verzoegert: Bool) -> Void
    let wiederhergestellt: (WiederherstellenErgebnis) -> Void

    @Environment(RegistrierungModell.self) private var reg
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var sendet = false
    @State private var stelltHer = false
    @State private var fehler: String?
    @State private var hinweis: String?
    @FocusState private var fokus: Bool

    private var bereinigt: String { email.trimmingCharacters(in: .whitespaces).lowercased() }
    private var gueltig: Bool { StudioDaten.emailGueltig(bereinigt) }

    var body: some View {
        ScrollViewReader { leser in
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.Registrieren.navTitel)
        } rechts: {
            FigurRundB()
        } inhalt: {
            VStack(alignment: .leading, spacing: 16) {
                BlattTitelB(Texte.Registrieren.titel)
                AbsatzB(Texte.Registrieren.einleitung, groesse: 16)

                if let h = reg.registrierHinweis { HinweisB(symbol: "info.circle", text: h) }

                VStack(alignment: .leading, spacing: 5) {
                    FeldTitelB(Texte.Anmelden.emailLabel)
                    TextField(Texte.Anmelden.emailLabel, text: $email, prompt: bPlatzhalter(Texte.Anmelden.emailPlatzhalter))
                        .accessibilityLabel(Texte.Anmelden.emailLabel)
                        .textContentType(.emailAddress)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .submitLabel(.send)
                        .focused($fokus)
                        .onSubmit { if gueltig { senden() } }
                        .feldB()
                        .accessibilityIdentifier("reg-email")
                }

                if let fehler { FehlerZeile(text: fehler) }

                Button {
                    senden()
                } label: {
                    if sendet { ProgressView().tint(Color.tfBlau) } else { Text(Texte.Anmelden.codeSchicken) }
                }
                .buttonStyle(.hauptB)
                .disabled(!gueltig || sendet)
                .accessibilityIdentifier("reg-code-schicken")
                .id("reg-code-schicken")

                AbsatzB(Texte.Anmelden.keinPasswort, groesse: 13)

                if let hinweis { HinweisB(symbol: "info.circle", text: hinweis) }

                Button {
                    wiederherstellen()
                } label: {
                    HStack(spacing: 8) {
                        if stelltHer { ProgressView() }
                        Text(Texte.Registrieren.wiederherstellenLink)
                    }
                }
                .buttonStyle(TextKnopfB(mitte: true))
                .disabled(stelltHer)

                if !fokus { RechtsFuss() }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: fokus) { _, neu in
            // Bei offener Tastatur „Code schicken“ ins Bild holen
            guard neu else { return }
            Task { @MainActor in
                try? await Task.sleep(for: .milliseconds(350))
                withAnimation(.easeOut(duration: 0.25)) { leser.scrollTo("reg-code-schicken", anchor: .bottom) }
            }
        }
        }
        .onAppear {
            if email.isEmpty {
                email = reg.email.isEmpty ? EmailView.vorbelegung : reg.email
            }
        }
    }

    private func senden() {
        let e = bereinigt
        guard StudioDaten.emailGueltig(e) else { fehler = Texte.Registrieren.emailUngueltig; return }
        sendet = true
        fehler = nil
        hinweis = nil
        Task {
            defer { sendet = false }
            do {
                let a = try await APIClient.shared.registrierenCode(email: e)
                reg.email = e
                reg.registrierHinweis = nil
                weiter(e, a.verzoegert ?? false)
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    private func wiederherstellen() {
        stelltHer = true
        fehler = nil
        hinweis = nil
        Task {
            defer { stelltHer = false }
            let r = await AboManager.shared.wiederherstellen(entwurf: reg.entwurf, angemeldet: false)
            switch r {
            case .keinAbo: hinweis = Texte.Registrieren.keinAboGefunden
            case .fehler(let t): fehler = t
            case .abgebrochen, .aktualisiert: break
            case .angemeldet, .anmelden: wiederhergestellt(r)
            }
        }
    }
}

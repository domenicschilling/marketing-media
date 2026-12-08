import SwiftUI

/// Einstellungen wie im Web-Dashboard (#einstellungen): Anzahlungsbedingungen, Anzahlung als Ausweg bei Klarna-Ablehnung (10–50 %),
/// Hinweis auf der Zahlseite, E-Mail für Benachrichtigungen. Ändern darf nur der Inhaber (Server: PATCH /api/portal/kontakt, nur_inhaber).
/// Die Klarna-Abschnitte erscheinen nur, wenn das Studio Klarna gerade anbietet (wie data-klarna im Web).
struct EinstellungenView: View {
    @Environment(AppState.self) private var app
    @State private var mehr = StudioMehrStore.shared

    @State private var bedingungen = ""
    @State private var ausweichAn = false
    @State private var ausweichProzent = 30
    @State private var hinweisAn = false
    @State private var email = ""
    @State private var geladen = false

    @State private var arbeitet: Bereich?
    @State private var erledigt: Bereich?
    @State private var fehler: [Bereich: String] = [:]

    enum Bereich: Hashable { case bedingungen, ausweich, hinweis, email }

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }
    private var studio: StudioMehr? { mehr.studio }

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.Einst.titel)
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if studio != nil {
                formular
            } else if let f = mehr.fehler {
                LadeFehlerB(text: f) { Task { await mehr.laden() } }
            } else {
                LadenB()
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .refreshable {
            await mehr.laden()
            uebernehmen()
        }
        .task {
            await mehr.laden()
            uebernehmen()
        }
    }

    @ViewBuilder private var formular: some View {
        if !istInhaber {
            HinweisB(symbol: "person.fill", text: Texte.Einst.nurInhaber).padding(.bottom, 16)
        }

        // Studio ohne Anzahlung (anzahlungAus): Anzahlungsbedingungen und Ausweg ausblenden wie im Web
        if studio?.keineAnzahlung == true {
            HinweisB(symbol: "info.circle", text: Texte.Kasse11.keineAnzahlung)
                .accessibilityIdentifier("keine-anzahlung")
                .padding(.bottom, 8)
        } else {
            bereich(Texte.Einst.anzahlungTitel, text: Texte.Einst.anzahlungText) {
                TextField(Texte.Einst.anzahlungFeld, text: $bedingungen, prompt: bPlatzhalter(Texte.Einst.anzahlungFeld), axis: .vertical)
                    .lineLimit(4...12)
                    .textInputAutocapitalization(.sentences)
                    .feldB()
                    .onChange(of: bedingungen) { _, neu in if neu.count > 1000 { bedingungen = String(neu.prefix(1000)) } }
                    .accessibilityLabel(Texte.Einst.anzahlungFeld)
                    .disabled(!istInhaber)
                Text(Texte.Einst.zeichen(bedingungen.count) + (bedingungen.leerAlsNil != nil && bedingungen.count < 30 ? " · " + Texte.Einst.anzahlungKurz : ""))
                    .bText(12, farbe: .bLeise)
                    .fixedSize(horizontal: false, vertical: true)
                speichernZeile(.bedingungen) {
                    .init(anzahlungsbedingungen: bedingungen.trimmingCharacters(in: .whitespacesAndNewlines))
                }
            }
        }

        if studio?.hatKlarna == true {
            if studio?.keineAnzahlung != true {
                LinieB().padding(.vertical, 18)
                bereich(Texte.Einst.ausweichTitel, text: Texte.Einst.ausweichText) {
                    SchalterB(titel: Texte.Einst.ausweichAn, an: $ausweichAn).disabled(!istInhaber)
                    Stepper(value: $ausweichProzent, in: 10...50, step: 5) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(Texte.Einst.ausweichHoehe).bText(16, .semibold)
                            Text(Texte.Einst.prozent(ausweichProzent)).bText(14, farbe: .bLeise)
                        }
                    }
                    .frame(minHeight: 52)
                    .disabled(!ausweichAn || !istInhaber)
                    .accessibilityValue(Texte.Einst.prozent(ausweichProzent))
                    speichernZeile(.ausweich) {
                        .init(ausweichAnzahlung: .init(an: ausweichAn, prozent: ausweichProzent))
                    }
                }
            }

            LinieB().padding(.vertical, 18)
            bereich(Texte.Einst.hinweisTitel, text: Texte.Einst.hinweisText) {
                SchalterB(titel: Texte.Einst.hinweisAn, an: $hinweisAn).disabled(!istInhaber)
                speichernZeile(.hinweis) { .init(zahlartenHinweis: hinweisAn) }
                // Pflichtsatz wie im Web (klein, aber lesbar)
                Text(KlarnaTexte.pflichtsatz).bText(12, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
            }
        }

        LinieB().padding(.vertical, 18)
        bereich(Texte.Einst.emailTitel, text: nil) {
            VStack(alignment: .leading, spacing: 5) {
                FeldTitelB(Texte.Einst.emailFeld)
                TextField(Texte.Einst.emailFeld, text: $email, prompt: bPlatzhalter(Texte.Einst.emailFeld))
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .feldB(fehler: fehler[.email] != nil)
                    .accessibilityLabel(Texte.Einst.emailFeld)
                    .disabled(!istInhaber)
            }
            speichernZeile(.email, pruefen: { emailOK ? nil : Texte.Einst.emailFalsch }) {
                .init(email: email.trimmingCharacters(in: .whitespaces).lowercased())
            }
        }
    }

    /// Ein Bereich: Überschrift, kurzer Text, dann Felder
    private func bereich<Inhalt: View>(_ titel: String, text: String?, @ViewBuilder inhalt: () -> Inhalt) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(titel).bText(19, .bold).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            if let text { AbsatzB(text, groesse: 14) }
            inhalt()
        }
    }

    private var emailOK: Bool {
        email.trimmingCharacters(in: .whitespaces).range(of: #"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"#, options: .regularExpression) != nil
    }

    @ViewBuilder
    private func speichernZeile(_ b: Bereich, pruefen: (() -> String?)? = nil, aenderung: @escaping () -> APIClient.KontaktAenderung) -> some View {
        if let f = fehler[b] { FehlerZeile(text: f) }
        // Team: nur lesen, kein Speichern-Knopf
        if istInhaber { speichernKnopf(b, pruefen: pruefen, aenderung: aenderung) }
    }

    private func speichernKnopf(_ b: Bereich, pruefen: (() -> String?)?, aenderung: @escaping () -> APIClient.KontaktAenderung) -> some View {
        Button {
            if let meldung = pruefen?() { fehler[b] = meldung; return }
            speichern(b, aenderung())
        } label: {
            HStack(spacing: 8) {
                if arbeitet == b { ProgressView() }
                if erledigt == b {
                    Label(Texte.Einst.gespeichert, systemImage: "checkmark.circle.fill")
                } else {
                    Text(Texte.Einst.speichern)
                }
            }
        }
        .buttonStyle(ZweitKnopfB(farbe: erledigt == b ? .bGruen : .bText))
        .disabled(arbeitet != nil)
        .accessibilityIdentifier("speichern-\(b)")
        .sensoryFeedback(.success, trigger: erledigt == b)
    }

    private func speichern(_ b: Bereich, _ a: APIClient.KontaktAenderung) {
        arbeitet = b
        fehler[b] = nil
        erledigt = nil
        Task {
            defer { arbeitet = nil }
            do {
                let s = try await APIClient.shared.kontaktAendern(a)
                mehr.uebernehmen(s)
                uebernehmen()
                erledigt = b
            } catch {
                fehler[b] = fehlerText(error)
            }
        }
    }

    /// Werte vom Server in die Felder
    private func uebernehmen() {
        guard let s = studio else { return }
        // Der Server liefert den Standardtext, wenn das Studio keine eigenen Bedingungen hat. Den zeigen wir wie im Web im Feld.
        bedingungen = s.anzahlungsbedingungen ?? ""
        ausweichAn = s.ausweichAnzahlung?.an ?? false
        let p = s.ausweichAnzahlung?.prozent ?? 30
        ausweichProzent = min(50, max(10, p))
        hinweisAn = s.zahlartenHinweis ?? false
        email = s.benachrichtigung?.email ?? ""
        geladen = true
    }
}

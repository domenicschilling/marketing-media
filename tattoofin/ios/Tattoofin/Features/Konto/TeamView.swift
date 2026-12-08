import SwiftUI

/// Bildschirm 15 (Gestaltung B): Team-Adressen. Inhaber: hinzufügen/entfernen. Team-Mitglied: nur lesen + eigenen Zugang entfernen.
struct TeamView: View {
    @Environment(AppState.self) private var app
    @State private var team: TeamAntwort?
    @State private var neueAdresse = ""
    @State private var fehler: String?
    @State private var speichert = false
    @State private var entfernenFrage: String?
    @State private var eigenenFrage = false
    @State private var hinzuOffen = false
    @Environment(\.dynamicTypeSize) private var schrift
    @Environment(\.dismiss) private var dismiss

    private var darfAendern: Bool { team?.darfAendern ?? (app.sitzung?.istInhaber ?? false) }
    private var max: Int { team?.max ?? 5 }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.Konto.team)
        } rechts: {
            KontoKnopf()
        } inhalt: {
            inhalt
        }
        .task { await laden() }
        .refreshable { await laden() }
        .alert(Texte.Team.entfernenFrage(entfernenFrage ?? ""), isPresented: Binding(
            get: { entfernenFrage != nil }, set: { if !$0 { entfernenFrage = nil } })) {
            // „Alle abmelden“ nur noch hier, beim Entfernen (vorher ein Schalter, der auch beim Hinzufügen galt)
            Button(Texte.Team.entfernen, role: .destructive) {
                if let e = entfernenFrage { speichern((team?.team ?? []).filter { $0 != e }, alleAbmelden: false) }
            }
            Button(Texte.AbnahmeG5.entfernenUndAlleAbmelden, role: .destructive) {
                if let e = entfernenFrage { speichern((team?.team ?? []).filter { $0 != e }, alleAbmelden: true) }
            }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.AbnahmeG5.entfernenText)
        }
        .alert(Texte.Team.hinzufuegen, isPresented: $hinzuOffen) {
            TextField(Texte.Team.adressePlatzhalter, text: $neueAdresse)
                .textContentType(.emailAddress)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
            Button(Texte.Team.hinzufuegenKnopf) { hinzufuegen() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.Team.hinzufuegenHinweis)
        }
        .alert(Texte.Team.zugangEntfernenFrage, isPresented: $eigenenFrage) {
            Button(Texte.Team.zugangEntfernen, role: .destructive) { eigenenZugangEntfernen() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.Team.zugangEntfernenText)
        }
    }

    @ViewBuilder private var inhalt: some View {
        if let t = team {
            AbsatzB(darfAendern ? Texte.AbnahmeG5.teamHinweisInhaber : Texte.Team.hinweisTeam)
                .padding(.bottom, 10)

            GruppeB(Texte.Team.haupt).padding(.top, 6)
            VStack(spacing: 0) {
                LinieB()
                adresse(t.hauptadresse ?? "–", haupt: true)
                LinieB()
            }

            GruppeB(Texte.Team.teamTitel(t.team.count, max)).padding(.top, 20)
            VStack(spacing: 0) {
                LinieB()
                if t.team.isEmpty {
                    Text(Texte.Team.leer).bText(15, farbe: .bLeise)
                        .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                    LinieB()
                }
                // Entfernen als sichtbarer Knopf je Zeile (vorher Wischen), mit Rückfrage
                ForEach(t.team, id: \.self) { e in
                    adresse(e, haupt: false)
                        .accessibilityIdentifier("team-adresse")
                    LinieB()
                }
            }
            if darfAendern && t.team.count < max {
                Button { neueAdresse = ""; hinzuOffen = true } label: {
                    Label(Texte.Team.hinzufuegen, systemImage: "plus")
                }
                .buttonStyle(.zweitB)
                .disabled(speichert)
                .padding(.top, 14)
                .accessibilityIdentifier("team-hinzufuegen")
            }

            if !darfAendern {
                Button(Texte.Team.zugangEntfernen, role: .destructive) { eigenenFrage = true }
                    .buttonStyle(.gefahrB)
                    .padding(.top, 24)
            }
            if let fehler { FehlerZeile(text: fehler).padding(.top, 12) }
        } else if let fehler {
            LadeFehlerB(text: fehler) { Task { await laden() } }
        } else {
            LadenB()
        }
    }

    /// Adresszeile: Kreis mit Symbol, Adresse (große Schrift: umbrechen nur an „@“ und am letzten Punkt), rechts „Entfernen“
    private func adresse(_ text: String, haupt: Bool) -> some View {
        let layout = schrift.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 6)) : AnyLayout(HStackLayout(spacing: 12))
        return layout {
            HStack(spacing: 12) {
                if !schrift.isAccessibilitySize {
                    Initialen(name: nil, groesse: 42, symbol: haupt ? "person.crop.circle.fill" : "person")
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(schrift.isAccessibilitySize ? Umbruch.email(text, gross: true) : text)
                        .bText(16, .semibold)
                        .lineLimit(schrift.isAccessibilitySize ? nil : 1)
                        .minimumScaleFactor(schrift.isAccessibilitySize ? 1 : 0.6)
                        .truncationMode(.middle)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            if !haupt && darfAendern {
                Button(Texte.Team.entfernen) { entfernenFrage = text }
                    .buttonStyle(PillenKnopfB())
                    .disabled(speichert)
                    .accessibilityLabel("\(text) \(Texte.Team.entfernen.lowercased())")
            }
        }
        .padding(.vertical, 8)
        .frame(minHeight: 60)
    }

    private func laden() async {
        do {
            team = try await APIClient.shared.team()
            fehler = nil
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func hinzufuegen() {
        guard let e = neueAdresse.leerAlsNil?.lowercased() else { return }
        speichern((team?.team ?? []) + [e], alleAbmelden: false)
    }

    private func speichern(_ emails: [String], alleAbmelden: Bool) {
        speichert = true
        fehler = nil
        Task {
            defer { speichert = false }
            do {
                team = try await APIClient.shared.teamSpeichern(emails, alleAbmelden: alleAbmelden)
                neueAdresse = ""
                if alleAbmelden {
                    // „Zusätzlich alle abmelden“ trifft auch dieses Gerät. Der Server lässt es gültig, darum hier
                    // richtig abmelden (sonst bekäme es weiter Zahlungs-Mitteilungen).
                    await app.abmelden(hinweis: Texte.Konto.ueberallErledigt)
                }
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    private func eigenenZugangEntfernen() {
        Task {
            do {
                try await app.eigenenZugangEntfernen()
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

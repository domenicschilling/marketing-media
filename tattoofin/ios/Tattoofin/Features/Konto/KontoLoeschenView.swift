import SwiftUI

/// Bildschirm 17: Konto kündigen und löschen (Apple 5.1.1(v)). Inhaber: Kündigung + Löschung. Team: eigenen Zugang entfernen.
/// Zurücknehmen gibt es in der App nicht (das würde das Abo fortsetzen, Apple 3.1.1), nur den Hinweis auf info@tattoofin.de.
/// Apple-Abo: Vertrag endet mit dem bezahlten Zeitraum; Hinweis + Knopf, das Abo zusätzlich bei Apple zu kündigen (sonst bucht Apple weiter ab).
struct KontoLoeschenView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.dismiss) private var dismiss
    @State private var eingabe = ""
    @State private var grund = ""
    @State private var arbeitet = false
    @State private var fehler: String?
    @State private var ergebnis: KontoLoeschenAntwort?
    @State private var aboVerwalten = false
    @State private var zugangFrage = false

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }
    private var istApple: Bool { portal.studio?.istApple ?? false }
    private var normiert: String { eingabe.trimmingCharacters(in: .whitespaces).uppercased() }
    private var bestaetigt: Bool { normiert == "LÖSCHEN" }
    /// Falsch erst, wenn das Eingetippte nicht mehr zu „LÖSCHEN“ passen kann
    private var eingabeFalsch: Bool { !normiert.isEmpty && !"LÖSCHEN".hasPrefix(normiert) }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(istInhaber ? "Konto löschen" : "Zugang")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            VStack(alignment: .leading, spacing: 16) {
                if istInhaber {
                    if let ergebnis { erledigt(ergebnis) } else { formular }
                } else {
                    teamAnsicht
                }
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .manageSubscriptionsSheet(isPresented: $aboVerwalten)
        // Wie in TeamView: erst nachfragen, rückgängig machen kann es nur der Inhaber
        .alert(Texte.Team.zugangEntfernenFrage, isPresented: $zugangFrage) {
            Button(Texte.Team.zugangEntfernen, role: .destructive) { zugangEntfernen() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.Team.zugangEntfernenText)
        }
    }

    /// Hinweis: Apple-Abo zusätzlich in den Einstellungen des Apple-Accounts kündigen
    private var appleKarte: some View {
        VStack(alignment: .leading, spacing: 10) {
            HinweisB(symbol: "exclamationmark.triangle", text: Texte.Loeschen.appleHinweis)
            Button {
                aboVerwalten = true
            } label: {
                Label(Texte.Loeschen.appleKuendigen, systemImage: "creditcard")
            }
            .buttonStyle(.zweitB)
            .accessibilityIdentifier("abo-bei-apple-kuendigen")
        }
    }

    private var formular: some View {
        Group {
            BlattTitelB(Texte.Loeschen.ueberschrift)
            VStack(alignment: .leading, spacing: 10) {
                ForEach(istApple ? Texte.Loeschen.punkteApple : Texte.Loeschen.punkte, id: \.self) { p in
                    PunktB(text: p)
                }
            }
            VStack(alignment: .leading, spacing: 5) {
                FeldTitelB(Texte.Loeschen.grund)
                TextField(Texte.Loeschen.grund, text: $grund, prompt: bPlatzhalter(Texte.Loeschen.grundPlatzhalter), axis: .vertical)
                    .accessibilityLabel(Texte.Loeschen.grund)
                    .lineLimit(2...5)
                    .feldB()
            }
            VStack(alignment: .leading, spacing: 5) {
                FeldTitelB(Texte.Loeschen.bestaetigen)
                // Platzhalter in normaler Stärke, damit er nicht wie schon eingetippt aussieht; Rahmen erst bei falscher Eingabe rot
                TextField(Texte.Loeschen.bestaetigen, text: $eingabe, prompt: bPlatzhalter(Texte.Loeschen.bestaetigenPlatzhalter))
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .feldB(fehler: eingabeFalsch, gewicht: eingabe.isEmpty ? .regular : .semibold)
                    .accessibilityLabel(Texte.Loeschen.bestaetigen)
                    .accessibilityIdentifier("loeschen-bestaetigen")
                if !bestaetigt {
                    Text(eingabeFalsch ? Texte.Loeschen.eingabeFalsch : Texte.Loeschen.knopfNochGrau)
                        .bText(13, eingabeFalsch ? .semibold : .regular, farbe: eingabeFalsch ? .bRot : .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            if istApple { appleKarte }
            if let fehler { FehlerZeile(text: fehler) }
            Button {
                loeschen()
            } label: {
                if arbeitet { ProgressView() } else { Text(Texte.Loeschen.knopf) }
            }
            .buttonStyle(.gefahrB)
            .disabled(!bestaetigt || arbeitet)
        }
    }

    private func erledigt(_ e: KontoLoeschenAntwort) -> some View {
        Group {
            Image(systemName: "checkmark")
                .font(.system(size: 30, weight: .bold))  // ds-ok: Zier-Symbol Erfolg, Text darunter wächst mit
                .foregroundStyle(Color.bGruen)
                .frame(width: 64, height: 64)
                .background(Color.bGruenHell, in: Circle())
                .accessibilityHidden(true)
            BlattTitelB(Texte.Loeschen.erledigtTitel)
            VStack(spacing: 0) {
                if let d = Datum.tag(e.kuendigungZum) { WertZeileB(titel: Texte.Loeschen.vertragEndet, wert: d); LinieB() }
                if let d = Datum.tag(e.loeschungAb) { WertZeileB(titel: Texte.Loeschen.loeschungAb, wert: d); LinieB() }
            }
            AbsatzB(Texte.Loeschen.erledigtText, groesse: 16, farbe: .bText)
            if e.appleAbo == true || istApple { appleKarte }
            Button(Texte.Loeschen.zumKonto) { dismiss() }
                .buttonStyle(.zweitB)
        }
    }

    private var teamAnsicht: some View {
        Group {
            BlattTitelB(Texte.Team.zugangEntfernen)
            AbsatzB(Texte.Team.zugangEntfernenErklaerung, groesse: 16, farbe: .bText)
            if let fehler { FehlerZeile(text: fehler) }
            Button(Texte.Team.zugangEntfernen) { zugangFrage = true }
                .buttonStyle(.gefahrB)
                .disabled(arbeitet)
                .accessibilityIdentifier("zugang-entfernen")
        }
    }

    private func zugangEntfernen() {
        arbeitet = true
        fehler = nil
        Task {
            defer { arbeitet = false }
            do {
                try await app.eigenenZugangEntfernen()
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    private func loeschen() {
        arbeitet = true
        fehler = nil
        Task {
            defer { arbeitet = false }
            do {
                ergebnis = try await APIClient.shared.kontoLoeschen(grund: grund.leerAlsNil)
                await portal.laden()
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

}

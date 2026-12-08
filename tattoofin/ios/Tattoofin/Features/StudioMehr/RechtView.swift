import SwiftUI

/// „Deine rechtliche Lage“: Blatt lesen (recht.html?app=1 in der Rechtsansicht, nur lesen) und nativ mit Häkchen und Name bestätigen
/// (POST /api/portal/recht { gelesen, version, name }). Die Version kommt vom Server (config.rechtVersion).
struct RechtView: View {
    @Environment(AppState.self) private var app
    @State private var mehr = StudioMehrStore.shared
    @State private var lesen = false
    @State private var haken = false
    @State private var name = ""
    @State private var arbeitet = false
    @State private var fehler: String?
    @State private var danke = false

    private var stand: StudioMehr.RechtStand? { mehr.studio?.recht }
    private var bestaetigt: Bool { stand?.aktuell == true }
    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Rechtliches")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if mehr.studio != nil {
                inhalt
            } else if let f = mehr.fehler {
                LadeFehlerB(text: f) { Task { await mehr.laden() } }
            } else {
                LadenB()
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .refreshable { await mehr.laden() }
        .sheet(isPresented: $lesen) { RechtsAnsicht(seite: .recht) }
        .task {
            await mehr.laden()
            if name.isEmpty { name = mehr.studio?.inhaber ?? "" }
        }
    }

    @ViewBuilder private var inhalt: some View {
        BlattTitelB(Texte.Recht.titel).padding(.bottom, 10)
        VStack(spacing: 0) {
            LinieB()
            Button {
                lesen = true
            } label: {
                KontoZeileB(symbol: "doc.text.magnifyingglass", titel: Texte.Recht.lesen, unter: Texte.Recht.lesenText) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("recht-lesen")
            LinieB()
        }

        if bestaetigt, let s = stand {
            HStack(alignment: .top, spacing: 10) {
                Image(systemName: "checkmark.seal.fill").foregroundStyle(Color.bGruen).accessibilityHidden(true)
                Text(Texte.Recht.bestaetigt(Datum.tag(s.am) ?? "–", s.version ?? "–")).bText(16, .semibold, farbe: .bGruen)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.bGruenHell, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .accessibilityElement(children: .combine)
            .padding(.top, 18)
            if danke { AbsatzB(Texte.Recht.danke, groesse: 14).padding(.top, 8) }
        } else if !istInhaber {
            HinweisB(symbol: "person.fill", text: Texte.Mehr.rechtNurInhaber).padding(.top, 18)
        } else {
            VStack(alignment: .leading, spacing: 14) {
                UeberB(Texte.Recht.bestaetigenTitel)
                if stand != nil {
                    HinweisB(symbol: "arrow.triangle.2.circlepath", text: Texte.Recht.neueVersion)
                }
                Toggle(isOn: $haken) {
                    Text(Texte.Recht.haken).bText(16).fixedSize(horizontal: false, vertical: true)
                }
                .toggleStyle(HakenStilB())
                .accessibilityIdentifier("recht-haken")
                .onChange(of: haken) { _, an in if an { fehler = nil } }
                VStack(alignment: .leading, spacing: 5) {
                    FeldTitelB(Texte.Recht.name)
                    TextField(Texte.Recht.name, text: $name, prompt: bPlatzhalter(Texte.Recht.name))
                        .accessibilityLabel(Texte.Recht.name)
                        .textContentType(.name)
                        .textInputAutocapitalization(.words)
                        .autocorrectionDisabled()
                        .feldB()
                }
                if let fehler { FehlerZeile(text: fehler) }
                Button {
                    bestaetigen()
                } label: {
                    if arbeitet { ProgressView().tint(Color.tfBlau) } else { Text(Texte.Recht.bestaetigen) }
                }
                .buttonStyle(.hauptB)
                .disabled(arbeitet)
                .accessibilityIdentifier("recht-bestaetigen")
            }
            .padding(.top, 18)
        }
    }

    private func bestaetigen() {
        guard haken else { fehler = Texte.Recht.hakenFehlt; return }
        let n = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard n.count >= 2 else { fehler = Texte.Recht.nameFehlt; return }
        arbeitet = true
        fehler = nil
        Task {
            defer { arbeitet = false }
            do {
                // Version immer frisch vom Server (falls das Blatt inzwischen aktualisiert wurde)
                if mehr.config.rechtVersion == nil { await mehr.laden() }
                guard let v = mehr.config.rechtVersion else { throw APIFehler.unbekannt }
                let s = try await APIClient.shared.rechtBestaetigen(version: v, name: String(n.prefix(100)))
                mehr.uebernehmen(s)
                danke = true
            } catch let e as APIFehler where e.status == 409 {
                // Blatt wurde aktualisiert: neu laden, nochmal lesen lassen
                await mehr.laden()
                fehler = Texte.Recht.neueVersion
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

import SwiftUI

/// Bildschirm 16 (Gestaltung B): Angemeldete Geräte. Inhaber können jedes Gerät abmelden, Team-Mitglieder nur ihre eigenen.
/// Den Namen dieses Geräts kann man ändern (iOS liefert Apps nur „iPhone“, nicht den eigenen Gerätenamen).
struct GeraeteView: View {
    @Environment(AppState.self) private var app
    @State private var geraete: [Geraet]?
    @State private var fehler: String?
    @State private var abmeldenFrage: Geraet?
    @State private var umbenennen = false
    @State private var neuerName = ""
    /// Erlaubt iOS auf diesem iPhone Mitteilungen? (für „In iOS nicht erlaubt“ wie im Konto, Abnahme 1.1, Runde 4)
    @State private var iosErlaubt = true

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    @Environment(\.dynamicTypeSize) private var schrift
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(Texte.Konto.geraete)
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if let geraete {
                AbsatzB(Texte.Geraete.hinweis).padding(.bottom, 10)
                VStack(spacing: 0) {
                    LinieB()
                    if geraete.isEmpty {
                        Text(Texte.Geraete.leer).bText(15, farbe: .bLeise)
                            .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                        LinieB()
                    }
                    ForEach(geraete) { g in
                        zeile(g)
                        LinieB()
                    }
                }
                if let fehler { FehlerZeile(text: fehler).padding(.top, 12) }
            } else if let fehler {
                LadeFehlerB(text: fehler) { Task { await laden() } }
            } else {
                LadenB()
            }
        }
        .task {
            switch await PushManager.shared.status() {
            case .authorized, .provisional, .ephemeral: iosErlaubt = true
            default: iosErlaubt = false
            }
            await laden()
        }
        .refreshable { await laden() }
        .alert(Texte.Geraete.frage(abmeldenFrage?.name ?? ""), isPresented: Binding(
            get: { abmeldenFrage != nil }, set: { if !$0 { abmeldenFrage = nil } })) {
            Button(Texte.Geraete.abmelden, role: .destructive) { if let g = abmeldenFrage { abmelden(g) } }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        }
        .alert(Texte.Geraete.umbenennenTitel, isPresented: $umbenennen) {
            TextField(Texte.Geraete.umbenennenTitel, text: $neuerName, prompt: Text(Texte.Geraete.namePlatzhalter))
                .accessibilityLabel(Texte.Geraete.umbenennenTitel)
            Button(Texte.Geraete.speichern) { nameSpeichern() }
                .disabled(neuerName.leerAlsNil == nil)
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.Geraete.umbenennenHinweis)
        }
    }

    @ViewBuilder private func knoepfe(_ g: Geraet) -> some View {
        if g.diesesGeraet == true {
            Button {
                neuerName = g.name ?? ""
                umbenennen = true
            } label: {
                Text(Texte.Geraete.umbenennen)
            }
            .buttonStyle(PillenKnopfB())
        }
        if darfAbmelden(g) {
            Button(role: .destructive) { abmeldenFrage = g } label: {
                Text(Texte.Geraete.abmelden).foregroundStyle(Color.bRot)
            }
            .buttonStyle(PillenKnopfB())
        }
    }

    private func darfAbmelden(_ g: Geraet) -> Bool {
        istInhaber || g.email == nil || g.diesesGeraet == true || g.email?.lowercased() == app.sitzung?.email.lowercased()
    }

    private func zeile(_ g: Geraet) -> some View {
        HStack(alignment: .top, spacing: 12) {
            if !schrift.isAccessibilitySize {
                Initialen(name: nil, groesse: 42, symbol: "iphone")
            }
            VStack(alignment: .leading, spacing: 4) {
                // Bei großer Schrift steht das Abzeichen unter dem Namen statt daneben
                let kopf = schrift.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4)) : AnyLayout(HStackLayout(spacing: 8))
                kopf {
                    Text(g.name ?? Texte.Geraete.ohneName).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                    if g.diesesGeraet == true {
                        Abzeichen(text: Texte.Geraete.diesesGeraet, art: .offen)
                    }
                }
                // Technische Kennungen wie „iPhone18,3“ sagen dem Studio nichts → weglassen
                let geraetText = [Optional(g.plattformText), g.modell.flatMap { $0.range(of: #"^[A-Za-z]+\d+,\d+$"#, options: .regularExpression) == nil ? $0 : nil }]
                    .compactMap { $0 }.joined(separator: " · ")
                if !geraetText.isEmpty { Text(geraetText).bText(14, farbe: .bLeise) }
                if let e = g.email {
                    Text(Texte.Geraete.angemeldetMit(Umbruch.email(e, gross: schrift.isAccessibilitySize))).bText(14, farbe: .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                }
                // Der Server schreibt „zuletzt aktiv“ höchstens stündlich; dieses Gerät ist gerade in Benutzung
                if g.diesesGeraet == true {
                    Text(Texte.Geraete.geradeAktiv).bText(13, farbe: .bLeise)
                } else if let z = Datum.relativ(g.zuletztAm) {
                    Text(Texte.Geraete.zuletzt(z)).bText(13, farbe: .bLeise)
                }
                let nichtErlaubt = g.diesesGeraet == true && !iosErlaubt
                let an = !nichtErlaubt && g.push == true && (g.mitteilungen?.zahlungen == true || g.mitteilungen?.auszahlungen == true)
                Label {
                    Text(nichtErlaubt ? Texte.Geraete.pushNichtErlaubt : (an ? Texte.Geraete.pushAn : Texte.Geraete.pushAus)).bText(13, farbe: .bLeise)
                } icon: {
                    Image(systemName: an ? "bell.fill" : "bell.slash").foregroundStyle(Color.bLeise)
                }
                // Knöpfe: nebeneinander, wenn sie passen, sonst untereinander; jede Tippfläche mindestens 44 pt
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 10) { knoepfe(g) }
                    VStack(alignment: .leading, spacing: 8) { knoepfe(g) }
                }
                .padding(.top, 4)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 12)
    }

    private func laden() async {
        do {
            geraete = try await APIClient.shared.geraete()
            fehler = nil
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func nameSpeichern() {
        guard let name = neuerName.leerAlsNil else { return }
        Task {
            do {
                let neu = try await APIClient.shared.geraetAendern(.init(name: String(name.prefix(60))))
                if let i = geraete?.firstIndex(where: { $0.id == neu.id }) { geraete?[i] = neu }
                fehler = nil
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    private func abmelden(_ g: Geraet) {
        Task {
            do {
                try await APIClient.shared.geraetAbmelden(g.id)
                if g.diesesGeraet == true {
                    await app.lokalAbmelden()
                } else {
                    geraete?.removeAll { $0.id == g.id }
                }
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

import SwiftUI

/// Sprungziele innerhalb eines Reiters (NavigationStack je Reiter)
enum ZielB: Hashable {
    case konto
    case zahlung(String)
    case offen
    case bericht(String)          // Monat „2026-11“
    case auszahlungen
    case linkFertig(ZahlungErstellt)  // nach dem Erstellen
    case tapToPay(TapToPayAuftrag)
    case gutscheinVerkaufen
    case gutschein(Zahlung)
    case admin
    case adminStudio(String)
}

/// Ein Reiter mit eigenem Navigationspfad
struct ReiterStapel: View {
    let tab: HauptTab
    @Environment(AppState.self) private var app

    var body: some View {
        @Bindable var app = app
        NavigationStack(path: Binding(get: { app.pfade[tab] ?? NavigationPath() }, set: { app.pfade[tab] = $0 })) {
            wurzel
                .navigationDestination(for: ZielB.self) { ziel in
                    ZielAnsicht(ziel: ziel)
                }
        }
    }

    @ViewBuilder private var wurzel: some View {
        switch tab {
        case .heute: HeuteView()
        case .kasse: KasseB()
        case .zahlungen: ZahlungenB()
        case .gutscheine: GutscheineView()
        case .werbung: WerbungView()
        }
    }
}

struct ZielAnsicht: View {
    let ziel: ZielB
    var body: some View {
        switch ziel {
        case .konto: KontoView()
        case .zahlung(let id): ZahlungDetailB(zahlungId: id)
        case .offen: OffeneZahlungenB()
        case .bericht(let monat): MonatsberichtB(monat: monat)
        case .auszahlungen: AuszahlungenView()
        case .linkFertig(let e): LinkFertigB(erstellt: e)
        case .tapToPay(let auftrag): TapToPayB(auftrag: auftrag)
        case .gutscheinVerkaufen: GutscheinVerkaufenView()
        case .gutschein(let z): GutscheinDetailView(zahlung: z)
        case .admin: AdminB()
        case .adminStudio(let id): AdminStudioB(studioId: id)
        }
    }
}

extension AppState {
    /// In einen Reiter springen und dort eine Ansicht öffnen
    func oeffnen(_ ziel: ZielB, in tab: HauptTab? = nil) {
        let t = tab ?? self.tab
        self.tab = t
        var p = pfade[t] ?? NavigationPath()
        p.append(ziel)
        pfade[t] = p
    }

    /// Eine Ebene zurück im aktuellen Reiter
    func zurueck() {
        guard var p = pfade[tab], !p.isEmpty else { return }
        p.removeLast()
        pfade[tab] = p
    }
}

/// Kürzel oben rechts → Konto
struct KontoKnopf: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal

    private var wechsel: StudioWechselStore { StudioWechselStore.shared }

    private var avatar: some View {
        StudioAvatar(name: portal.studio?.name ?? app.sitzung?.firma ?? "Tattoofin")
            .overlay {
                if wechsel.wechseltZu != nil {
                    Circle().fill(.black.opacity(0.45))
                    ProgressView().tint(.white)
                }
            }
    }

    var body: some View {
        // Wechsel oben rechts am Konto-Knopf (Domenic 10.12.2026): nur bei mehreren Studios derselben Adresse
        if wechsel.mehrere {
            Menu {
                Section("Deine Studios") {
                    ForEach(wechsel.studios) { s in
                        Button {
                            Task { await app.studioWechseln(zu: s) }
                        } label: {
                            if s.id == app.sitzung?.studioId {
                                Label(titel(s), systemImage: "checkmark")
                            } else {
                                Text(titel(s))
                            }
                        }
                        .accessibilityIdentifier("wechsel.\(s.id)")
                    }
                }
                Section {
                    Button { app.oeffnen(.konto) } label: { Label("Konto", systemImage: "person.crop.circle") }
                        .accessibilityIdentifier("wechsel.konto")
                }
            } label: {
                avatar
            }
            .disabled(wechsel.wechseltZu != nil)
            .accessibilityLabel("Konto und Studio wechseln")
            .accessibilityIdentifier("knopf.konto")
            .alert("Wechsel hat nicht geklappt", isPresented: Binding(get: { wechsel.fehler != nil }, set: { if !$0 { wechsel.fehler = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(wechsel.fehler ?? "")
            }
        } else {
            Button { app.oeffnen(.konto) } label: { avatar }
                .buttonStyle(.plain)
                .accessibilityLabel("Konto")
                .accessibilityIdentifier("knopf.konto")
        }
    }

    private func titel(_ s: StudioWahl) -> String {
        let f = s.firma ?? "Studio"
        if let o = s.ort, !o.isEmpty, !f.localizedCaseInsensitiveContains(o) { return "\(f) · \(o)" }
        return f
    }
}

/// Reiterleiste B: aktiver Reiter mit gelber Pille
struct ReiterleisteB: View {
    /// Sichtbare Höhe über dem unteren Rand (7 oben + 49 Knopfzeile)
    static let hoehe: CGFloat = 56

    @Binding var auswahl: HauptTab
    /// Tippen auf den aktiven Reiter: zurück an den Anfang dieses Reiters
    var nochmal: (HauptTab) -> Void = { _ in }

    private func daten(_ t: HauptTab) -> (String, String) {
        switch t {
        case .heute: ("Heute", "house")
        case .kasse: ("Kasse", "creditcard")
        case .zahlungen: ("Zahlungen", "arrow.up.arrow.down")
        case .gutscheine: ("Gutscheine", "ticket")
        case .werbung: ("Werbung", "megaphone")
        }
    }

    var body: some View {
        HStack(spacing: 0) {
            ForEach(HauptTab.allCases, id: \.self) { t in
                let (text, symbol) = daten(t)
                let an = t == auswahl
                Button {
                    if auswahl == t { nochmal(t) } else { auswahl = t }
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: symbol)
                            .font(.system(size: 17, weight: an ? .semibold : .regular))
                            .foregroundStyle(an ? Color.tfBlau : Color.bLeise)
                            .frame(width: 56, height: 30)
                            .background(an ? Color.bGelb : .clear, in: Capsule())
                        Text(text)
                            .font(.system(size: 11, weight: an ? .bold : .medium))
                            .foregroundStyle(an ? Color.bText : Color.bLeise)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                    .frame(maxWidth: .infinity, minHeight: 49)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(text)
                .accessibilityAddTraits(an ? [.isSelected, .isButton] : .isButton)
                .accessibilityIdentifier("reiter.\(t.kennung)")
            }
        }
        .padding(.horizontal, 6)
        .padding(.top, 7)
        .background(Color.bBlatt.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) { LinieB() }
    }
}

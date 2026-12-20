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

/// Ein Reiter mit eigenem Navigationspfad. iPad (reguläre Breite): Zahlungen und Gutscheine als Liste links, Detail rechts.
struct ReiterStapel: View {
    let tab: HauptTab
    @Environment(AppState.self) private var app
    @Environment(\.horizontalSizeClass) private var klasse

    var body: some View {
        if tab.listeUndDetail && klasse == .regular {
            ReiterGeteilt(tab: tab)
        } else {
            NavigationStack(path: app.pfadBindung(tab)) {
                ReiterWurzel(tab: tab)
                    .navigationDestination(for: ZielB.self) { ziel in
                        ZielAnsicht(ziel: ziel)
                    }
            }
        }
    }
}

/// Erste Seite eines Reiters
struct ReiterWurzel: View {
    let tab: HauptTab

    var body: some View {
        switch tab {
        case .heute: HeuteView()
        case .kasse: KasseB().seitenBreite(Lesebreite.formular)
        case .zahlungen: ZahlungenB()
        case .gutscheine: GutscheineView()
        case .werbung: WerbungView()
        }
    }
}

/// iPad: Liste links (wie am iPhone, 390 pt), Detail rechts. Die erste Ebene rechts kommt aus `AppState.auswahl`, alles
/// Weitere aus dem Pfad des Reiters. Eigene zwei Spalten statt `NavigationSplitView`: Dort blieb die Seitenleiste trotz
/// `navigationSplitViewColumnWidth` bei 320 pt (Probe 20.12.2026, iPad Pro 13"), zu schmal für die Liste („Monatsberic-ht“).
struct ReiterGeteilt: View {
    let tab: HauptTab
    @Environment(AppState.self) private var app

    /// Breite der Liste (etwa iPhone-Breite, damit sie genau wie dort aussieht)
    static let listenBreite: CGFloat = 390

    var body: some View {
        HStack(spacing: 0) {
            NavigationStack {
                ReiterWurzel(tab: tab)
            }
            .frame(width: Self.listenBreite)
            // Die Liste ist eine iPhone-Spalte: kompakte Breite wie dort
            .environment(\.horizontalSizeClass, .compact)

            Rectangle().fill(Color.bLinie).frame(width: 1).ignoresSafeArea().accessibilityHidden(true)

            NavigationStack(path: app.pfadBindung(tab)) {
                Group {
                    if let a = app.auswahl[tab] {
                        ZielAnsicht(ziel: a)
                            .environment(\.ohneZurueck, true)
                            .id(a)
                    } else {
                        DetailPlatzhalter(tab: tab)
                    }
                }
                .navigationDestination(for: ZielB.self) { ziel in
                    ZielAnsicht(ziel: ziel).environment(\.ohneZurueck, false)
                }
            }
            .frame(maxWidth: .infinity)
        }
    }
}

/// Rechte Spalte, solange links nichts gewählt ist
struct DetailPlatzhalter: View {
    let tab: HauptTab

    private var daten: (symbol: String, titel: String, text: String) {
        switch tab {
        case .gutscheine: ("ticket", TexteIPad.platzhalterGutscheinTitel, TexteIPad.platzhalterGutscheinText)
        default: ("arrow.up.arrow.down", TexteIPad.platzhalterZahlungTitel, TexteIPad.platzhalterZahlungText)
        }
    }

    @Environment(\.reiterleisteHoehe) private var reiterleiste

    var body: some View {
        let d = daten
        VStack(spacing: 14) {
            Image(systemName: d.symbol)
                .font(.system(size: 28, weight: .semibold))
                .foregroundStyle(Color.bText)
                .frame(width: 76, height: 76)
                .background(Color.bFlaeche, in: Circle())
                .accessibilityHidden(true)
            Text(d.titel).bText(19, .bold).multilineTextAlignment(.center).accessibilityAddTraits(.isHeader)
            Text(d.text).bText(15, farbe: .bLeise).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: 360)
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(.bottom, reiterleiste)
        .background(Color.bBlatt.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("detail.platzhalter")
    }
}

extension HauptTab {
    /// Reiter mit Liste und Detail (iPad: nebeneinander)
    var listeUndDetail: Bool { self == .zahlungen || self == .gutscheine }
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
        case .gutscheinVerkaufen: GutscheinVerkaufenView().seitenBreite(Lesebreite.formular)
        case .gutschein(let z): GutscheinDetailView(zahlung: z)
        case .admin: AdminB()
        case .adminStudio(let id): AdminStudioB(studioId: id)
        }
    }
}

extension AppState {
    /// Pfad eines Reiters als Bindung für den NavigationStack
    func pfadBindung(_ tab: HauptTab) -> Binding<NavigationPath> {
        Binding(get: { self.pfade[tab] ?? NavigationPath() }, set: { self.pfade[tab] = $0 })
    }

    /// iPad: Reiter zeigt gerade Liste und Detail nebeneinander
    func geteilt(_ tab: HauptTab) -> Bool { breit && tab.listeUndDetail }

    /// In einen Reiter springen und dort eine Ansicht öffnen. iPad mit leerer Detail-Spalte: die Ansicht wird die erste Ebene rechts.
    func oeffnen(_ ziel: ZielB, in tab: HauptTab? = nil) {
        let t = tab ?? self.tab
        self.tab = t
        if geteilt(t), auswahl[t] == nil, pfade[t]?.isEmpty ?? true {
            auswahl[t] = ziel
            return
        }
        var p = pfade[t] ?? NavigationPath()
        p.append(ziel)
        pfade[t] = p
    }

    /// Eintrag aus der Liste öffnen. iPhone: wie `oeffnen` (Liste ist die Wurzel). iPad: ersetzt das Detail rechts.
    func auswaehlen(_ ziel: ZielB, in tab: HauptTab? = nil) {
        let t = tab ?? self.tab
        if geteilt(t) {
            self.tab = t
            auswahl[t] = ziel
            pfade[t] = NavigationPath()
        } else {
            oeffnen(ziel, in: t)
        }
    }

    /// Reiter auf genau diese Ansicht setzen (Sprung aus einer Mitteilung)
    func ersetzen(_ ziel: ZielB, in tab: HauptTab) {
        if geteilt(tab) {
            auswahl[tab] = ziel
            pfade[tab] = NavigationPath()
        } else {
            pfade[tab] = NavigationPath([ziel])
        }
    }

    /// Reiter an den Anfang (zweiter Tipp auf den Reiter)
    func zumAnfang(_ tab: HauptTab) {
        pfade[tab] = NavigationPath()
        auswahl[tab] = nil
    }

    /// Eine Ebene zurück im aktuellen Reiter (iPad: von der ersten Ebene rechts zurück zum Platzhalter)
    func zurueck() {
        if var p = pfade[tab], !p.isEmpty {
            p.removeLast()
            pfade[tab] = p
        } else if auswahl[tab] != nil {
            auswahl[tab] = nil
        }
    }

    /// Breite hat gewechselt (iPad: Fenster schmal gezogen oder wieder breit)
    func breiteGewechselt(regulaer: Bool) {
        guard breit != regulaer else { return }
        breit = regulaer
        guard !regulaer else { return }
        // Schmal: die gewählte Detail-Ansicht wird wieder die erste Ebene im Stapel
        for (t, ziel) in auswahl {
            pfade[t] = NavigationPath([ziel])
        }
        auswahl = [:]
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
        .lesebreite(Lesebreite.reiterleiste)
        .padding(.top, 7)
        .background(Color.bBlatt.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) { LinieB() }
    }
}

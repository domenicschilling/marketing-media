import SwiftUI

@main
struct TattoofinApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    init() {
        // Navigationstitel, Segmente und Tab-Leiste in DM Sans und Markenfarben (sonst SF Pro Schwarz)
        TFLeistenStil.einrichten()
        // iPad-Fassung: Texte sagen „iPad“ statt „iPhone“
        DiesesGeraet.merken()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(AppState.shared)
                .environment(AppState.shared.portal)
                .environment(AppState.shared.sperre)
                .tint(Color.tfAkzent)
                #if DEBUG
                // Nur Test-Build: Startargument „-TFDarstellung dunkel|hell“ legt die Darstellung fest (Gestaltungs-Fotos, verlässlicher als die Simulator-Einstellung)
                .preferredColorScheme(UserDefaults.standard.string(forKey: "TFDarstellung").map { $0 == "dunkel" ? ColorScheme.dark : ColorScheme.light })
                // Nur Test-Build: „-TFFensterBreite 390“ stellt am iPad ein schmales Fenster (Split View/Slide Over) nach
                .modifier(TestFenster())
                #endif
                // Kein globaler Schrift-Deckel mehr (DS APPKonzept, 18.11.2026): Alle Größen bis AX5 sind erlaubt,
                // nur der Ziffernblock der Kasse ist einzeln begrenzt (Ziffernblock in KasseView.swift).
        }
    }
}

struct RootView: View {
    @Environment(AppState.self) private var app
    @Environment(SperreManager.self) private var sperre
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ZStack {
            switch app.phase {
            case .start:
                StartBild()
            case .anmeldung:
                AnmeldungFlow().seitenBreite(Lesebreite.formular)
            case .einrichtung:
                EinrichtungView().seitenBreite(Lesebreite.formular)
            case .bereit:
                HauptView()
            }

            if app.zugangGesperrt && app.phase != .anmeldung {
                ZugangGesperrtB(angemeldetAls: app.sitzung?.email) {
                    await app.portal.laden()
                } abmelden: {
                    Task { await app.abmelden() }
                }
                .seitenBreite(Lesebreite.formular)
                .transition(.opacity)
                .zIndex(3)
            }
            if sperre.gesperrt && app.phase != .anmeldung {
                SperreView().seitenBreite(Lesebreite.formular)
                    .transition(.opacity)
                    .zIndex(2)
            } else if phase != .active && app.phase == .bereit {
                // Im App-Umschalter keine Zahlungen zeigen
                StartBild().zIndex(1)
            }
        }
        .animation(.easeInOut(duration: 0.2), value: sperre.gesperrt)
        .task { await app.starten() }
        .onChange(of: phase) { _, neu in
            switch neu {
            case .background: sperre.inDenHintergrund()
            case .active:
                sperre.wiederAktiv()
                PushManager.shared.imVordergrund()
                // Zurück nach längerer Zeit: Zahlungen, Kennzahlen und Kassen-Stand (Abo, Stripe, Adresse) auffrischen
                if app.phase == .bereit, !app.portal.laedt, PortalStore.neuLadenNoetig(geladenAm: app.portal.geladenAm) {
                    Task { await app.portal.laden() }
                }
            default: break
            }
        }
    }
}

/// Markenblauer Hintergrund mit Figur (Start, App-Umschalter)
struct StartBild: View {
    var body: some View {
        ZStack {
            Color.tfBlau.ignoresSafeArea()
            Image(.figur)
                .resizable()
                .scaledToFit()
                .frame(width: 150)
                .accessibilityHidden(true)
        }
    }
}

/// Die fünf Reiter nach der Anmeldung (1.2: Heute, Kasse, Zahlungen, Gutscheine, Werbung; Konto über das Kürzel oben rechts)
struct HauptView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.horizontalSizeClass) private var klasse

    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.tab) {
            ForEach(HauptTab.allCases, id: \.self) { tab in
                Tab(value: tab) {
                    ReiterStapel(tab: tab)
                        .toolbar(.hidden, for: .tabBar)
                        // Platz für die eigene Reiterleiste: GelbSeite hält unten so viel frei (safeAreaInset kam in den Reitern nicht an)
                        .environment(\.reiterleisteHoehe, ReiterleisteB.hoehe)
                        .accessibilityElement(children: .contain)
                        .accessibilityIdentifier("bildschirm.\(tab.kennung)")
                }
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { ReiterleisteB(auswahl: $app.tab) { t in withAnimation { app.zumAnfang(t) } } }
        .environment(WerbungStore.shared)
        // iPad: Liste und Detail nebeneinander nur bei regulärer Breite (schmales Fenster wie am iPhone)
        .onChange(of: klasse, initial: true) { _, neu in app.breiteGewechselt(regulaer: neu == .regular) }
        .task {
            await portal.laden()
            // Apple-Studios: Stand des Abos höchstens alle 6 Stunden an den Server
            await AboManager.shared.abgleichWennNoetig(studio: portal.studio)
        }
    }
}

#if DEBUG
/// Nur Test-Build: schmales iPad-Fenster nachstellen (Breite in pt, kompakte Größenklasse), für den iPad-Rundgang
struct TestFenster: ViewModifier {
    private let breite = UserDefaults.standard.double(forKey: "TFFensterBreite")

    func body(content: Content) -> some View {
        if breite > 0 {
            content
                .environment(\.horizontalSizeClass, .compact)
                .frame(width: breite)
                .clipped()
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.black.ignoresSafeArea())
        } else {
            content
        }
    }
}
#endif

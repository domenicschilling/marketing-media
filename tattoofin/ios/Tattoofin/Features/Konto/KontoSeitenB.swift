import StoreKit
import SwiftUI

// Unterseiten des Kontos in Gestaltung B (gelber Kopf, weißes Blatt, Zurück-Pfeil).

// MARK: - Abo

/// Abo: Paket und Stand. Apple-Abo: Status, läuft bis, „Abo verwalten“ (Apple-Fenster), bei beendetem Abo „wieder abschließen“.
/// Studios, die über die Website zahlen: keine Preise, kein Kauf, keine Abo-Verwaltung (Apple 3.1.3).
struct AboStatusSeiteB: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @State private var aboVerwalten = false
    @State private var aboErneuern = false
    @State private var vertrag: Rechtsseite?

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Abo")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if let s = portal.studio {
                let (t, a) = KontoAbzeichen.abo(s)
                Abzeichen(text: t, art: a).padding(.bottom, 8)
                VStack(spacing: 0) {
                    if let p = s.paketName?.leerAlsNil { WertZeileB(titel: "Paket", wert: p); LinieB() }
                    if s.istTestmodus {
                        WertZeileB(titel: Texte.Abo.status, wert: Texte.Konto.vertragTestmodus); LinieB()
                    } else if let st = s.statusText?.leerAlsNil, !s.istApple {
                        WertZeileB(titel: Texte.Abo.status, wert: st); LinieB()
                    }
                    if s.istApple {
                        WertZeileB(titel: Texte.Abo.bezahltUeber, wert: Texte.Abo.apple); LinieB()
                        if let p = AboManager.shared.produkt { WertZeileB(titel: "Preis", wert: "\(p.displayPrice) im Monat"); LinieB() }
                        if let abo = s.apple {
                            WertZeileB(titel: Texte.Abo.status, wert: Texte.Abo.statusText(abo)); LinieB()
                            if let d = Datum.tag(abo.laeuftBis) { WertZeileB(titel: Texte.Abo.laeuftBis, wert: d); LinieB() }
                        }
                    }
                    if let k = s.kuendigung, let zum = Datum.tag(k.zum) {
                        WertZeileB(titel: Texte.Konto.vertragEndet, wert: zum); LinieB()
                    }
                }
                if s.apple?.istSandbox == true {
                    Text(Texte.Abo.sandbox).bText(13, farbe: .bLeise).padding(.top, 8)
                }
                if s.kuendigung?.zum != nil, istInhaber {
                    HinweisB(symbol: "envelope", text: Texte.Konto.bleiben).padding(.top, 14)
                }
                if s.istApple {
                    if istInhaber {
                        if s.apple?.istBeendet == true {
                            Button { aboErneuern = true } label: {
                                Label(Texte.Kasse.aboWiederAbschliessen, systemImage: "arrow.clockwise.circle")
                            }
                            .buttonStyle(.hauptB)
                            .padding(.top, 20)
                        }
                        Button { aboVerwalten = true } label: { Label(Texte.Abo.verwalten, systemImage: "creditcard") }
                            .buttonStyle(.zweitB)
                            .padding(.top, 12)
                            .accessibilityIdentifier("abo.verwalten")
                    } else {
                        HinweisB(symbol: "person.fill", text: Texte.Konto11.aboNurHauptadresse).padding(.top, 14)
                    }
                }
                Button { vertrag = .vertrag } label: { Label(Texte.Konto.vertragText, systemImage: "doc.text") }
                    .buttonStyle(.zweitB)
                    .padding(.top, 12)
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 120)
            }
        }
        .task { if AboManager.shared.produkt == nil, portal.studio?.istApple == true { await AboManager.shared.produktLaden() } }
        .sheet(isPresented: $aboErneuern) { AboErneuernSheet() }
        .sheet(item: $vertrag) { RechtsAnsicht(seite: $0) }
        .manageSubscriptionsSheet(isPresented: $aboVerwalten)
        .onChange(of: aboVerwalten) { _, offen in if !offen { Task { await portal.laden() } } }
    }
}

// MARK: - Trinkgeld und Tap to Pay

/// Trinkgeld auf der Zahlseite an/aus (lokal + Server, nur Inhaber ändert den Server) und Stand von Tap to Pay
struct TrinkgeldTapToPayB: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @State private var trinkgeld = Einstellungen.trinkgeldStandard
    @State private var geladen = false
    @State private var speichert = false
    @State private var fehler: String?

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Einstellungen")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            UeberB("Trinkgeld")
            Toggle(isOn: $trinkgeld) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Trinkgeld anbieten").bText(17, .semibold)
                    Text("Deine Kunden können beim Bezahlen per Link Trinkgeld dazugeben. Bei Gutscheinen gibt es kein Trinkgeld.")
                        .bText(14, farbe: .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .tint(Color.bGruen)
            .frame(minHeight: 60)
            .disabled(speichert || !istInhaber)
            .accessibilityIdentifier("einstellung.trinkgeld")
            .onChange(of: trinkgeld) { alt, neu in
                guard geladen, alt != neu else { return }
                speichern(neu)
            }
            if !istInhaber {
                Text("Das stellt die Hauptadresse deines Studios ein.").bText(13, farbe: .bLeise).padding(.top, 4)
            }
            if let fehler { FehlerZeile(text: fehler).padding(.top, 6) }

            LinieB().padding(.vertical, 16)
            UeberB("Tap to Pay")
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: "wave.3.right")
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(Color.bText)
                    .frame(width: 44, height: 44)
                    .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 6) {
                    Text("Karte ans iPhone halten").bText(17, .semibold)
                    Text(tapToPayText).bText(14, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                    Abzeichen(text: tapToPayAbzeichen.0, art: tapToPayAbzeichen.1)
                }
            }
            .accessibilityElement(children: .combine)
        }
        .task {
            // Server-Stand gilt; lokal merken (Vorgabe an der Kasse)
            if let s = portal.studio?.trinkgeld {
                trinkgeld = s
                Einstellungen.trinkgeldStandard = s
            }
            geladen = true
        }
    }

    private var tapToPayText: String {
        if TapToPayDienst.echtVerfuegbar { return "Kunden zahlen kontaktlos mit Karte oder Handy direkt an deinem iPhone." }
        if portal.studio?.hatTestkasse == true { return "Im Testmodus kannst du Tap to Pay ohne echtes Geld ausprobieren." }
        return "Kommt, sobald Apple freigibt. Bis dahin nimmst du Zahlungen per Zahlungslink an."
    }

    private var tapToPayAbzeichen: (String, AbzeichenArt) {
        if TapToPayDienst.echtVerfuegbar { return ("Eingeschaltet", .bezahlt) }
        if portal.studio?.hatTestkasse == true { return ("Testmodus", .neutral) }
        return ("Kommt bald", .offen)
    }

    private func speichern(_ an: Bool) {
        Einstellungen.trinkgeldStandard = an
        speichert = true
        fehler = nil
        Task {
            defer { speichert = false }
            do {
                try await APIClient.shared.trinkgeldSpeichern(an)
                await portal.laden()
            } catch {
                // Zurück auf den gespeicherten Stand, sonst zeigt der Schalter etwas, das nicht gilt
                let alt = portal.studio?.trinkgeld ?? !an
                geladen = false
                trinkgeld = alt
                Einstellungen.trinkgeldStandard = alt
                geladen = true
                fehler = Texte.Konto11.nichtGespeichert(fehlerText(error))
            }
        }
    }
}

// MARK: - Mitteilungen und Face ID

/// Mitteilungen dieses iPhones, Kundenname in Mitteilungen, App-Sperre mit Face ID, „Überall abmelden“ (Inhaber)
struct MitteilungenSicherheitB: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    @Environment(SperreManager.self) private var sperre
    @Environment(\.openURL) private var openURL

    @State private var geraet: Geraet?
    @State private var geraetFehler: String?
    @State private var mitteilungenZahlungen = true
    @State private var mitteilungenAuszahlungen = true
    @State private var kundenname = false
    @State private var faceID = Einstellungen.faceIDAn
    @State private var faceIDFehler: String?
    @State private var pushErlaubt: Bool?
    @State private var mitteilungenFehler: String?
    @State private var ueberallFrage = false
    @State private var arbeitet = false
    @State private var fehler: String?
    @State private var testErgebnis: String?

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Sicherheit")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            UeberB(Texte.Konto.mitteilungen)
            if pushErlaubt == false {
                HinweisB(symbol: "bell.slash.fill", text: Texte.Konto.pushAus)
                Button {
                    if let u = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(u) }
                } label: { Label(Texte.Konto.einstellungenOeffnen, systemImage: "gearshape") }
                    .buttonStyle(.zweitB)
                    .padding(.top, 10)
            } else if pushErlaubt == nil {
                Button {
                    Task {
                        await PushManager.shared.erlaubnisAnfragen()
                        await pushStatusLaden()
                    }
                } label: { Label(Texte.Einrichtung.pushJa, systemImage: "bell.circle") }
                    .buttonStyle(.zweitB)
            }
            if let geraetFehler {
                TeilFehlerZeile(text: "\(Texte.Konto.mitteilungenNichtGeladen) \(geraetFehler)") { Task { await geraetLaden() } }
            }
            // Erlaubt iOS keine Mitteilungen, stehen die Schalter ausgegraut auf „aus“; der gespeicherte Wert bleibt
            VStack(spacing: 0) {
                schalter(Texte.Konto.pushZahlung, wennErlaubt($mitteilungenZahlungen))
                    .onChange(of: mitteilungenZahlungen) { alt, neu in if alt != neu { mitteilungenSpeichern() } }
                LinieB()
                schalter(Texte.Konto.pushAuszahlung, wennErlaubt($mitteilungenAuszahlungen))
                    .onChange(of: mitteilungenAuszahlungen) { alt, neu in if alt != neu { mitteilungenSpeichern() } }
                LinieB()
                schalter(Texte.Konto.pushVorname, wennErlaubt($kundenname))
                    .onChange(of: kundenname) { alt, neu in if alt != neu { kundennameSpeichern() } }
            }
            .disabled(geraetFehler != nil || pushErlaubt != true)
            .padding(.top, 6)
            if let mitteilungenFehler { FehlerZeile(text: Texte.Konto11.nichtGespeichert(mitteilungenFehler)) }
            Text(Texte.Konto.mitteilungenHinweis).bText(13, farbe: .bLeise)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 6)

            LinieB().padding(.vertical, 16)
            UeberB(Texte.Konto.sicherheit)
            schalter(Texte.Konto.faceID(sperre.artName), $faceID)
                .disabled(!sperre.verfuegbar)
                .onChange(of: faceID) { _, neu in faceIDGeaendert(neu) }
            if !sperre.verfuegbar {
                Text(Texte.Sperre.nichtVerfuegbar).bText(13, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
            } else if let f = faceIDFehler {
                FehlerZeile(text: f)
            }

            if istInhaber {
                LinieB().padding(.vertical, 16)
                if let fehler { FehlerZeile(text: fehler).padding(.bottom, 8) }
                Button(role: .destructive) { ueberallFrage = true } label: {
                    Label(Texte.Konto.ueberall, systemImage: "iphone.slash")
                }
                .buttonStyle(ZweitKnopfB(farbe: .bRot))
                .disabled(arbeitet)
                .accessibilityIdentifier("konto.ueberall")
            }

            #if DEBUG
            LinieB().padding(.vertical, 16)
            VStack(alignment: .leading, spacing: 4) {
                Text("Debug").bText(13, .bold, farbe: .bLeise)
                WertZeileB(titel: "Server", wert: APIClient.basisURL().absoluteString)
                WertZeileB(titel: "APNs beim Server", wert: PushManager.shared.apnsAktiv.map { $0 ? "aktiv" : "nicht eingerichtet" } ?? "unbekannt")
                WertZeileB(titel: "Push-Token", wert: Einstellungen.pushToken.map { String($0.prefix(12)) + "…" } ?? "keins")
                Button("Test-Mitteilung anfordern") {
                    Task {
                        do {
                            let a = try await APIClient.shared.pushTest()
                            testErgebnis = a.gesendet == true ? "gesendet" : "nicht gesendet: \(a.grund ?? "?")"
                        } catch { testErgebnis = fehlerText(error) }
                    }
                }
                .buttonStyle(.pilleB)
                if let testErgebnis { Text(testErgebnis).bText(13) }
            }
            #endif
        }
        .task { await allesLaden() }
        .alert(Texte.Konto.ueberallFrage, isPresented: $ueberallFrage) {
            Button(Texte.Konto.ueberallJa, role: .destructive) { ueberallAbmelden() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.Konto.ueberallText)
        }
    }

    private func schalter(_ titel: String, _ wert: Binding<Bool>) -> some View {
        Toggle(isOn: wert) { Text(titel).bText(16, .semibold).fixedSize(horizontal: false, vertical: true) }
            .tint(Color.bGruen)
            .frame(minHeight: 52)
    }

    private func wennErlaubt(_ wert: Binding<Bool>) -> Binding<Bool> {
        Binding(get: { pushErlaubt == true && wert.wrappedValue }, set: { wert.wrappedValue = $0 })
    }

    private func faceIDGeaendert(_ neu: Bool) {
        guard neu != Einstellungen.faceIDAn else { return }
        if neu {
            Task {
                faceIDFehler = nil
                let ok = await sperre.einschalten()
                faceID = ok
                // Abbrechen ist kein Fehler; sonst sagen, warum der Schalter zurückspringt
                if !ok, sperre.fehler != nil { faceIDFehler = Texte.Sperre.einschaltenFehler(sperre.artName) }
            }
        } else {
            sperre.ausschalten()
        }
    }

    private func allesLaden() async {
        async let g: Void = geraetLaden()
        async let s: Void = pushStatusLaden()
        _ = await (g, s)
        faceID = Einstellungen.faceIDAn && sperre.verfuegbar
    }

    private func geraetLaden() async {
        let liste: [Geraet]
        do {
            liste = try await APIClient.shared.geraete()
            geraetFehler = nil
        } catch {
            geraetFehler = fehlerText(error)
            return
        }
        guard let ich = liste.first(where: { $0.diesesGeraet == true }) else { return }
        geraet = ich
        if let m = ich.mitteilungen {
            mitteilungenZahlungen = m.zahlungen
            mitteilungenAuszahlungen = m.auszahlungen
        }
        kundenname = ich.kundennameInMitteilung ?? false
    }

    private func pushStatusLaden() async {
        switch await PushManager.shared.status() {
        case .authorized, .provisional, .ephemeral: pushErlaubt = true
        case .denied: pushErlaubt = false
        default: pushErlaubt = nil
        }
    }

    private func mitteilungenSpeichern() {
        let m = Mitteilungen(zahlungen: mitteilungenZahlungen, auszahlungen: mitteilungenAuszahlungen)
        guard m != geraet?.mitteilungen else { return }
        Task {
            do {
                geraet = try await APIClient.shared.geraetAendern(.init(mitteilungen: m))
                mitteilungenFehler = nil
            } catch {
                mitteilungenZahlungen = geraet?.mitteilungen?.zahlungen ?? true
                mitteilungenAuszahlungen = geraet?.mitteilungen?.auszahlungen ?? true
                mitteilungenFehler = fehlerText(error)
            }
        }
    }

    private func kundennameSpeichern() {
        guard kundenname != (geraet?.kundennameInMitteilung ?? false) else { return }
        Task {
            do {
                geraet = try await APIClient.shared.geraetAendern(.init(kundennameInMitteilung: kundenname))
                mitteilungenFehler = nil
            } catch {
                kundenname = geraet?.kundennameInMitteilung ?? false
                mitteilungenFehler = fehlerText(error)
            }
        }
    }

    private func ueberallAbmelden() {
        arbeitet = true
        Task {
            defer { arbeitet = false }
            do {
                try await APIClient.shared.ueberallAbmelden()
                await app.lokalAbmelden(hinweis: Texte.Konto.ueberallErledigt)
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

// MARK: - Hilfe und Kontakt

struct HilfeSeiteB: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel("Hilfe")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            Text("Schreib uns, wir helfen dir gern.").bText(16, farbe: .bLeise).padding(.bottom, 10)
            VStack(spacing: 0) {
                LinieB()
                NavigationLink { SoGehtsView() } label: {
                    KontoZeileB(symbol: "play.rectangle", titel: WerbungTexte.soGehtsTitel, unter: "Video-Anleitung zur App") { Pfeil() }
                }
                .buttonStyle(.plain)
                LinieB()
                Link(destination: StudioMehrAbschnitt.whatsappURL) {
                    KontoZeileB(symbol: "message", titel: Texte.AbnahmeG5.whatsapp, unter: nil) { Pfeil() }
                }
                .accessibilityHint(Texte.AbnahmeG5.whatsappHinweis)
                LinieB()
                Link(destination: URL(string: "mailto:\(TexteB12Teil2.tattoofinMail)")!) {
                    KontoZeileB(symbol: "envelope", titel: Texte.AbnahmeG5.email, unter: TexteB12Teil2.tattoofinMail) { Pfeil() }
                }
                .accessibilityHint(Texte.AbnahmeG5.emailHinweis)
                .accessibilityIdentifier("hilfe.email")
                LinieB()
            }
        }
    }
}

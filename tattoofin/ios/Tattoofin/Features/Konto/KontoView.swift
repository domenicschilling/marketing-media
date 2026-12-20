import StoreKit
import SwiftUI

/// 14 Konto (Gestaltung B), erreichbar über das Kürzel oben rechts. Studio-Karte, dann Zeilen: Abo, Auszahlungen,
/// Studioname für die Werbung, Trinkgeld, Team, Geräte, Mitteilungen und Face ID, Dein Studio, Monatsbericht,
/// Hilfe und Kontakt, Datenschutz und Impressum, (nur Admins) Admin. Unten Abmelden und Konto löschen (Apple 5.1.1(v)).
/// Preise nur bei Apple-Abos (aus dem App Store); Studios, die über die Website zahlen, sehen keinen Preis (Apple 3.1.3).
struct KontoView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(WerbungStore.self) private var werbung

    @State private var geraete: [Geraet]?
    @State private var team: TeamAntwort?
    @State private var rechtsWahl = false
    @State private var rechtsseite: Rechtsseite?
    @State private var abmeldenFrage = false

    private var studio: Studio? { portal.studio }
    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Konto")
        } rechts: {
            EmptyView()
        } inhalt: {
            inhalt
        }
        .refreshable { await laden() }
        .task { await laden() }
        .sheet(item: $rechtsseite) { RechtsAnsicht(seite: $0) }
        // iPhone: Auswahl wie bisher an der Seite; iPad: als Popover an der Zeile (siehe unten)
        .confirmationDialog("Datenschutz und Impressum", isPresented: $rechtsWahl.nurIPhone, titleVisibility: .visible) {
            ForEach([Rechtsseite.datenschutz, .impressum, .vertrag], id: \.self) { s in
                Button(s.titel) { rechtsseite = s }
            }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        }
        .alert(Texte.Konto.abmeldenFrage, isPresented: $abmeldenFrage) {
            Button(Texte.Konto.abmelden, role: .destructive) { Task { await app.abmelden() } }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        }
    }

    @ViewBuilder private var inhalt: some View {
        studioKarte
        if studio == nil, let f = portal.fehler {
            TeilFehlerZeile(text: f) { Task { await laden() } }.padding(.top, 10)
        }
        AktualisierenFehlerZeile()

        VStack(spacing: 0) {
            LinieB()
            NavigationLink { AboStatusSeiteB() } label: {
                KontoZeileB(symbol: "creditcard", titel: "Abo", unter: aboUnter) { aboAbzeichen }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.abo")
            LinieB()
            Button { app.oeffnen(.auszahlungen) } label: {
                KontoZeileB(symbol: "building.columns", titel: "Auszahlungen", unter: "Stripe") { stripeAbzeichen }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.auszahlungen")
            if werbung.klarnaMaterial, let z = zahlseite {
                LinieB()
                NavigationLink {
                    BeitraegeSeiteB(firma: studio?.firma ?? studio?.name ?? "", ort: studio?.ort, zahlseite: z)
                } label: {
                    KontoZeileB(symbol: "megaphone", titel: "Studioname für deine Werbung",
                                unter: werbung.bildName.leerAlsNil ?? studio?.name ?? "") { Pfeil() }
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("konto.studioname")
            }
            LinieB()
            NavigationLink { TrinkgeldTapToPayB() } label: {
                KontoZeileB(symbol: "eurosign.circle", titel: "Trinkgeld", unter: trinkgeldUnter) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.trinkgeld")
            LinieB()
            NavigationLink { TeamView() } label: {
                KontoZeileB(symbol: "person.2", titel: Texte.Konto.team,
                            unter: team.map { TexteB12Teil2.personen(1 + $0.team.count) }) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.team")
            LinieB()
            NavigationLink { GeraeteView() } label: {
                KontoZeileB(symbol: "iphone", titel: Texte.Konto.geraete,
                            unter: geraete.map { TexteB12Teil2.iphones($0.count) }) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.geraete")
            LinieB()
            NavigationLink { MitteilungenSicherheitB() } label: {
                KontoZeileB(symbol: "bell", titel: "Mitteilungen und Face ID", unter: "Was dein \(DiesesGeraet.name) meldet, App-Sperre") { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.mitteilungen")
            LinieB()
            NavigationLink { StudioMehrSeiteB() } label: {
                KontoZeileB(symbol: "gearshape", titel: Texte.Mehr.abschnitt, unter: "Einstellungen, Rechtliches, Fragebogen") { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.studio")
            LinieB()
            Button { app.oeffnen(.bericht(DatumB.monatSchluessel(.now))) } label: {
                KontoZeileB(symbol: "doc.text", titel: "Monatsbericht",
                            unter: "\(DatumB.monatName(.now, mitJahr: true)) · PDF und Tabelle") { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.bericht")
            LinieB()
            NavigationLink { HilfeSeiteB() } label: {
                KontoZeileB(symbol: "questionmark.circle", titel: "Hilfe und Kontakt", unter: TexteB12Teil2.tattoofinMail) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.hilfe")
            LinieB()
            Button { rechtsWahl = true } label: {
                KontoZeileB(symbol: "checkmark.shield", titel: "Datenschutz und Impressum", unter: nil) { Pfeil() }
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("konto.recht")
            // iPad: Auswahl als Popover direkt an der Zeile (nicht an der ganzen Seite)
            .confirmationDialog("Datenschutz und Impressum", isPresented: $rechtsWahl.nurIPad, titleVisibility: .visible) {
                ForEach([Rechtsseite.datenschutz, .impressum, .vertrag], id: \.self) { s in
                    Button(s.titel) { rechtsseite = s }
                }
                Button(Texte.Allgemein.abbrechen, role: .cancel) {}
            }
            if studio?.admin == true {
                LinieB()
                Button { app.oeffnen(.admin) } label: {
                    KontoZeileB(symbol: "lock.shield", titel: "Admin", unter: "Alle Studios, Zahlen, Einladungen") { Pfeil() }
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("konto.admin")
            }
        }
        .padding(.top, 14)

        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) { abmeldenKnopf; loeschenKnopf }
            VStack(spacing: 10) { abmeldenKnopf; loeschenKnopf }
        }
        .padding(.top, 28)

        Text(Texte.Konto.version(APIClient.appVersionText)).bText(12, farbe: .bLeise)
            .frame(maxWidth: .infinity)
            .padding(.top, 16)
    }

    private var studioKarte: some View {
        let name = studio?.name ?? app.sitzung?.firma ?? "Dein Studio"
        return HStack(spacing: 16) {
            StudioAvatar(name: name, groesse: 72)
                .overlay(Circle().stroke(Color.bBlatt, lineWidth: 2))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(name).bText(24, .bold).fixedSize(horizontal: false, vertical: true)
                if let mail = (app.sitzung?.email ?? studio?.email)?.leerAlsNil {
                    Text(mail).bText(16, farbe: .bLeise).lineLimit(2).minimumScaleFactor(0.8)
                }
                if let s = app.sitzung {
                    Text(s.istInhaber ? Texte.Konto.rolleInhaber : Texte.Konto.rolleTeam).bText(13, farbe: .bLeise)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("konto.studioKarte")
    }

    private var abmeldenKnopf: some View {
        Button { abmeldenFrage = true } label: {
            Label(Texte.Konto.abmelden, systemImage: "rectangle.portrait.and.arrow.right")
        }
        .buttonStyle(ZweitKnopfB(hoehe: 54))
        .accessibilityIdentifier("konto.abmelden")
    }

    private var loeschenKnopf: some View {
        NavigationLink { KontoLoeschenView().seitenBreite(Lesebreite.formular) } label: {
            Text(istInhaber ? "Konto löschen" : Texte.Team.zugangEntfernen)
                .bText(17, .semibold, farbe: .bRot)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 54)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("konto.loeschen")
    }

    // MARK: Werte

    private var zahlseite: String? {
        (werbung.werbung?.zahlseite ?? studio?.zahlseite)?.leerAlsNil
    }

    /// Unterzeile Abo: Apple → Preis aus dem App Store; Website → Paket ohne Preis (Apple 3.1.3)
    private var aboUnter: String? {
        guard let s = studio else { return nil }
        if s.istTestmodus { return Texte.Konto.vertragTestmodus }
        if s.istApple {
            if let p = AboManager.shared.produkt { return "\(p.displayPrice) im Monat · über Apple" }
            return "Über Apple"
        }
        if s.istDemo { return "Demo-Studio" }
        return [s.paketName?.leerAlsNil, s.kuendigung.flatMap { Datum.tag($0.zum) }.map { "endet am \($0)" }]
            .compactMap { $0 }.joined(separator: " · ").leerAlsNil
    }

    @ViewBuilder private var aboAbzeichen: some View {
        if let s = studio {
            let (t, a) = KontoAbzeichen.abo(s)
            Abzeichen(text: t, art: a)
        }
    }

    @ViewBuilder private var stripeAbzeichen: some View {
        switch StripeZustand(studio: studio) {
        case .bereit: Abzeichen(text: "Verbunden", art: .bezahlt)
        case .test: Abzeichen(text: "Testmodus", art: .neutral)
        case .fehlt: Abzeichen(text: studio?.stripe?.verbunden == true ? "In Prüfung" : "Fehlt noch", art: .offen)
        }
    }

    private var trinkgeldUnter: String {
        // Tap to Pay ist raus (Domenic 08.12.2026)
        (studio?.trinkgeld ?? Einstellungen.trinkgeldStandard) ? "Eingeschaltet" : "Ausgeschaltet"
    }

    private func laden() async {
        async let p: Void = portal.laden()
        async let g = try? APIClient.shared.geraete()  // ds-ok: Zahl in der Unterzeile, fehlt sie, bleibt die Zeile ohne Zahl
        async let t = try? APIClient.shared.team()  // ds-ok: wie oben
        if AboManager.shared.produkt == nil, studio?.istApple == true { await AboManager.shared.produktLaden() }
        let (_, gl, tl) = await (p, g, t)
        if let gl { geraete = gl }
        if let tl { team = tl }
    }
}

/// Abzeichen für das Abo (Aktiv, Gekündigt, Beendet …), aus echten Daten des Studios
enum KontoAbzeichen {
    static func abo(_ s: Studio) -> (String, AbzeichenArt) {
        if s.istApple, let a = s.apple {
            switch a.status {
            case "aktiv": return (a.probe == true ? "Probezeit" : "Aktiv", .bezahlt)
            case "gekuendigt": return ("Gekündigt", .offen)
            case "zahlungsproblem": return ("Zahlung offen", .rot)
            default: return a.istBeendet ? ("Beendet", .rot) : ("Aktiv", .bezahlt)
            }
        }
        if s.kuendigung?.zum != nil { return ("Gekündigt", .offen) }
        switch s.status {
        case "live": return ("Aktiv", .bezahlt)
        case "einrichtung": return ("Einrichtung", .offen)
        case "zahlung_offen": return ("Abo offen", .offen)
        case "gekuendigt": return ("Gekündigt", .offen)
        case "beendet": return ("Beendet", .neutral)
        default: return (s.statusText?.leerAlsNil ?? "Aktiv", .neutral)
        }
    }
}

/// Zeile im Konto: Symbol im grauen Quadrat, Titel, Unterzeile, rechts Abzeichen oder Pfeil (mind. 60 pt hoch)
struct KontoZeileB<Rechts: View>: View {
    let symbol: String
    let titel: String
    let unter: String?
    @ViewBuilder var rechts: () -> Rechts
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        HStack(spacing: 14) {
            if !schrift.isAccessibilitySize {
                Image(systemName: symbol)
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(Color.bText)
                    .frame(width: 50, height: 50)
                    .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(titel).bText(18, .bold).fixedSize(horizontal: false, vertical: true)
                if let unter, !unter.isEmpty {
                    Text(unter).bText(14.5, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            rechts()
        }
        .padding(.vertical, 8)
        .frame(minHeight: 66)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }
}

/// Pfeil rechts in Listenzeilen
struct Pfeil: View {
    var body: some View {
        Image(systemName: "chevron.right")
            .font(.system(size: 15, weight: .bold))
            .foregroundStyle(Color.bText)
            .accessibilityHidden(true)
    }
}

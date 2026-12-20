import SwiftUI

/// Bildschirm 13 (Gestaltung B): Gutschein-Detail. Wert (bei Aktions-Gutscheinen mit Bonus), einlösen (ganz oder – wenn der Server es kann – in Teilen),
/// zurücknehmen, PDF teilen, erneut mailen.
struct GutscheinDetailView: View {
    @Environment(PortalStore.self) private var portal
    @State private var zahlung: Zahlung
    @State private var einloesenFrage = false
    @State private var zuruecknehmenFrage = false
    @State private var notiz = ""
    @State private var arbeitet = false
    @State private var fehler: String?
    @State private var meldung: String?
    @State private var pdf: URL?
    @State private var pdfTeilen = false
    @State private var linkSheet: ZahlungErstellt?
    @State private var eingeloestZaehler = 0
    @State private var link: String?
    /// Neuladen fehlgeschlagen: der gezeigte Stand ist evtl. alt (DS „ohne Netz“: Stand mit Uhrzeit statt still)
    @State private var aktualisierenFehler: String?
    @State private var stand: Date?
    @State private var teilBlatt = false
    /// Einlösen/Zurücknehmen läuft: Knöpfe gesperrt, kein Doppel-Tipp (sonst 409 oder ein zweiter Teil)
    @State private var bucht = false
    @Environment(\.dynamicTypeSize) private var schrift
    @Environment(AppState.self) private var app

    init(zahlung: Zahlung) {
        _zahlung = State(initialValue: zahlung)
    }

    private var g: GutscheinInfo { zahlung.gutschein ?? GutscheinInfo() }
    private var status: String { g.status ?? "offen" }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel(Texte.Gutscheine.detailTitel)
        } rechts: {
            KontoKnopf()
        } kopf: {
            VStack(alignment: .leading, spacing: 2) {
                Text(Texte.GutscheinWert.wertTitel).bText(15, .semibold, farbe: .bKopfText).padding(.top, 8)
                BetragB(cent: zahlung.gutscheinWertCent, farbe: .bKopfText)
                    .accessibilityLabel(Texte.GutscheinWert.wertTitel + " " + Euro.gesprochen(zahlung.gutscheinWertCent))
                if let c = g.code {
                    Text(c)
                        .font(.system(.title3, design: .monospaced).weight(.bold))
                        .foregroundStyle(Color.bKopfText)
                        // Code nie am Bindestrich umbrechen („GS-5ZJV-|KBHK“)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .textSelection(.enabled)
                        .accessibilityLabel(Texte.Gutscheine.codeLabel(c))
                }
            }
        } inhalt: {
            inhalt
        }
        .sensoryFeedback(.success, trigger: eingeloestZaehler)
        .sheet(item: $linkSheet) { ZahlungslinkSheet(erstellt: $0) }
        .sheet(isPresented: $pdfTeilen.nurIPhone) {
            if let pdf { TeilenSheet(dinge: [pdf]).presentationDetents([.medium, .large]).ignoresSafeArea() }
        }
        .alert(Texte.Gutscheine.einloesenFrage, isPresented: $einloesenFrage) {
            TextField(Texte.Gutscheine.notizOptional, text: $notiz)
                .accessibilityLabel(Texte.Gutscheine.notizOptional)
            Button(Texte.Gutscheine.einloesenJa) { Task { await einloesen(.alles) } }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text(Texte.GutscheinWert.einloesenGanz(zahlung.gutscheinRestCent))
        }
        .alert(Texte.Gutscheine.zuruecknehmenFrage, isPresented: $zuruecknehmenFrage) {
            Button(Texte.Gutscheine.zuruecknehmen, role: .destructive) { Task { await zuruecknehmen() } }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            if status != "eingeloest", let letzter = zahlung.gutscheinTeile.last {
                Text(Texte.GutscheinWert.letzteZuruecknehmenFrage(letzter.cent))
            }
        }
        .sheet(isPresented: $teilBlatt) {
            TeilEinloesenBlatt(rest: zahlung.gutscheinRestCent, abgelaufen: status == "abgelaufen") { auswahl, notiz in
                teilBlatt = false
                Task { await einloesen(auswahl, notiz: notiz) }
            }
        }
        .refreshable { await neuLaden() }
        .task { await neuLaden() }
    }

    @ViewBuilder private var inhalt: some View {
        VStack(alignment: .leading, spacing: 6) {
            GutscheinAbzeichen(zahlung: zahlung)
            if zahlung.gutscheinBezahltAbweichend {
                AbsatzB(Texte.GutscheinWert.bezahlt(zahlung.gutscheinBezahltCent), groesse: 14)
            }
            if zahlung.gutscheinMitBonus, let bis = Datum.tag(g.bonusBis) {
                AbsatzB(Texte.GutscheinWert.bonusZeile(wert: zahlung.gutscheinWertCent, bis: bis, danach: zahlung.gutscheinBezahltCent), groesse: 14)
            }
            if zahlung.gutscheinZeigtHeuteEinloesbar {
                Text(Texte.GutscheinWert.heuteEinloesbarZeile(zahlung.gutscheinRestCent)
                     + (zahlung.gutscheinBonusVorbei() ? " (\(Texte.GutscheinWert.bonusVorbei))" : ""))
                    .bText(17, .bold)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if status == "eingeloest", let d = Datum.tagUhrzeit(g.eingeloestAm) {
                Text(Texte.Gutscheine.eingeloestAm(d)).bText(15, .semibold, farbe: .bLeise)
            }
            if let aktualisierenFehler {
                TeilFehlerZeile(text: aktualisierenFehler) { Task { await neuLaden() } }
            }
        }

        // Handeln: einlösen, zurücknehmen, Zahlseite zeigen
        VStack(alignment: .leading, spacing: 10) {
            switch status {
            case "gueltig", "abgelaufen":
                if status == "abgelaufen" { HinweisB(symbol: "calendar.badge.exclamationmark", text: Texte.Gutscheine.abgelaufenHinweis) }
                Button {
                    notiz = ""
                    if zahlung.gutscheinTeilbar { teilBlatt = true } else { einloesenFrage = true }
                } label: {
                    HStack(spacing: 8) {
                        if bucht { ProgressView().tint(Color.tfBlau) }
                        Label(Texte.Gutscheine.einloesen, systemImage: "checkmark.seal.fill")
                    }
                }
                .buttonStyle(.hauptB)
                .disabled(bucht)
                if zahlung.gutscheinKannZuruecknehmen { zuruecknehmenKnopf }
            case "eingeloest":
                zuruecknehmenKnopf
            case "offen":
                AbsatzB(Texte.Gutscheine.nochNichtBezahlt)
                if let link {
                    Button {
                        linkSheet = ZahlungErstellt(zahlung: zahlung, link: link, whatsappText: nil, hinweis: nil)
                    } label: {
                        Label(Texte.Detail.qrZeigen, systemImage: "qrcode")
                    }
                    .buttonStyle(.hauptB)
                }
            default:
                EmptyView()
            }
            if let meldung { ErfolgB(text: meldung) }
            if let fehler { FehlerZeile(text: fehler) }
        }
        .padding(.top, 16)

        // Angaben
        VStack(spacing: 0) {
            if let d = Datum.tag(g.gueltigBis) { WertZeileUmbruchB(titel: Texte.Gutscheine.gueltigBis, wert: d); LinieB() }
            if let k = zahlung.kunde?.leerAlsNil { WertZeileUmbruchB(titel: Texte.Gutscheine.kaeufer, wert: k); LinieB() }
            if let e = zahlung.email?.leerAlsNil { WertZeileUmbruchB(titel: Texte.Gutscheine.kaeuferEmail, wert: Umbruch.email(e, gross: schrift.isAccessibilitySize)); LinieB() }
            if let e = g.empfaenger?.leerAlsNil { WertZeileUmbruchB(titel: Texte.Gutscheine.empfaengerKurz, wert: e); LinieB() }
            if let n = g.nachricht?.leerAlsNil { WertZeileUmbruchB(titel: Texte.Gutscheine.nachrichtKurz, wert: n); LinieB() }
            if let n = g.einloeseNotiz?.leerAlsNil { WertZeileUmbruchB(titel: Texte.Gutscheine.notiz, wert: n); LinieB() }
            if let d = Datum.tagUhrzeit(zahlung.bezahltAm) { WertZeileUmbruchB(titel: Texte.Detail.bezahlt, wert: d); LinieB() }
            if let d = Datum.tagUhrzeit(g.gesendetAm) { WertZeileUmbruchB(titel: Texte.Gutscheine.gesendet, wert: d); LinieB() }
        }
        .padding(.top, 20)

        if !zahlung.gutscheinTeile.isEmpty {
            UeberB(Texte.GutscheinWert.teileTitel, groesse: 18).padding(.top, 16)
            VStack(spacing: 0) {
                ForEach(Array(zahlung.gutscheinTeile.enumerated()), id: \.offset) { _, t in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(Texte.GutscheinWert.teilZeile(t.cent, am: Datum.tagUhrzeit(t.am))).bText(15, .semibold)
                            .fixedSize(horizontal: false, vertical: true)
                        if let n = t.notiz?.leerAlsNil {
                            Text(n).bText(14, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .frame(maxWidth: .infinity, minHeight: 46, alignment: .leading)
                    .padding(.vertical, 6)
                    .accessibilityElement(children: .combine)
                    LinieB()
                }
            }
        }

        // PDF und Mail
        if g.code != nil {
            VStack(alignment: .leading, spacing: 10) {
                if let pdf {
                    ShareLink(item: pdf) { Label(Texte.Gutscheine.pdfTeilen, systemImage: "doc.richtext") }
                        .buttonStyle(.zweitB)
                } else {
                    Button {
                        Task { await pdfLaden() }
                    } label: {
                        HStack(spacing: 8) {
                            if arbeitet { ProgressView() }
                            Label(Texte.Gutscheine.pdfLaden, systemImage: "doc.richtext")
                        }
                    }
                    .buttonStyle(.zweitB)
                    .disabled(arbeitet)
                }
                // Nur mit hinterlegter Käufer-Adresse (sonst gäbe es nur eine Fehlermeldung)
                if zahlung.email?.leerAlsNil != nil {
                    Button {
                        Task { await erneutSenden() }
                    } label: {
                        Label(Texte.Gutscheine.erneutMailen, systemImage: "envelope")
                    }
                    .buttonStyle(.zweitB)
                    .disabled(arbeitet)
                } else {
                    AbsatzB(Texte.Gutscheine.keineKaeuferEmail, groesse: 13)
                }
            }
            // iPad: Teilen-Popover an den PDF-Knöpfen (iPhone: Blatt wie bisher)
            .teilenAmIPad(aktiv: $pdfTeilen) { pdf.map { [$0] } ?? [] }
            .padding(.top, 20)
        }
    }

    private func neuLaden() async {
        do {
            let a = try await APIClient.shared.zahlung(zahlung.id)
            uebernehmen(a.zahlung)
            link = a.link
            stand = .now
            aktualisierenFehler = nil
        } catch {
            aktualisierenFehler = Texte.Fehler.aktualisierenFehlgeschlagen(stand?.formatted(date: .omitted, time: .shortened))
        }
    }

    private func uebernehmen(_ z: Zahlung) {
        zahlung = z
        portal.aktualisieren(z)
    }

    /// Knopf „Einlösung zurücknehmen“ bzw. bei Teil-Einlösungen „Letzte Einlösung zurücknehmen“
    private var zuruecknehmenKnopf: some View {
        Button(role: .destructive) { zuruecknehmenFrage = true } label: {
            HStack(spacing: 8) {
                if bucht { ProgressView() }
                Label(zahlung.gutscheinTeile.isEmpty ? Texte.Gutscheine.zuruecknehmen : Texte.GutscheinWert.letzteZuruecknehmen,
                      systemImage: "arrow.uturn.backward")
            }
        }
        .buttonStyle(ZweitKnopfB(farbe: .bRot))
        .disabled(bucht)
    }

    private func einloesen(_ auswahl: TeilEinloesung = .alles, notiz eigeneNotiz: String? = nil) async {
        guard !bucht else { return }
        bucht = true
        fehler = nil
        meldung = nil
        defer { bucht = false }
        let vorher = zahlung.gutscheinRestCent
        var betrag: String?
        if case let .betrag(c) = auswahl { betrag = TeilEinloesung.fuerServer(c) }
        do {
            let z = try await APIClient.shared.gutscheinEinloesen(zahlung.id, notiz: (eigeneNotiz ?? notiz).leerAlsNil, betrag: betrag)
            uebernehmen(z)
            eingeloestZaehler += 1
            if z.gutscheinStatus == "eingeloest" {
                if case let .betrag(c) = auswahl { meldung = Texte.GutscheinWert.eingeloest(c) } else { meldung = Texte.GutscheinWert.eingeloest(vorher) }
            } else {
                meldung = Texte.GutscheinWert.eingeloestRest(z.gutscheinRestCent)
            }
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func zuruecknehmen() async {
        guard !bucht else { return }
        bucht = true
        fehler = nil
        meldung = nil
        defer { bucht = false }
        do {
            uebernehmen(try await APIClient.shared.gutscheinEinloesungZuruecknehmen(zahlung.id))
            meldung = Texte.GutscheinWert.zurueckgenommen
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func pdfLaden() async {
        arbeitet = true
        fehler = nil
        defer { arbeitet = false }
        do {
            let daten = try await APIClient.shared.gutscheinPDF(zahlung.id)
            let ziel = FileManager.default.temporaryDirectory.appending(path: "Gutschein-\(g.code ?? zahlung.id).pdf")
            try daten.write(to: ziel, options: .atomic)
            pdf = ziel
            pdfTeilen = true
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func erneutSenden() async {
        arbeitet = true
        fehler = nil
        meldung = nil
        defer { arbeitet = false }
        do {
            let a = try await APIClient.shared.gutscheinSenden(zahlung.id)
            if a.gesendet == false { fehler = Texte.Gutscheine.mailFehler } else { meldung = Texte.Gutscheine.mailGesendet(zahlung.email ?? "") }
        } catch {
            fehler = fehlerText(error)
        }
    }
}

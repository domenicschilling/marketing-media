import SwiftUI

/// 11 Gutscheine (Gestaltung B): offenes Guthaben im Kopf, Code scannen / eingeben, „Gutschein verkaufen“,
/// Liste der verkauften Gutscheine. Ein Tipp öffnet das Detail (einlösen ganz/teilweise, zurücknehmen, PDF, erneut senden).
struct GutscheineView: View {
    @Environment(PortalStore.self) private var portal
    @Environment(AppState.self) private var app
    @State private var code = ""
    @State private var sucht = false
    @State private var fehler: String?
    @State private var scannerOffen = false
    @State private var eingabeOffen = false
    @State private var trefferZaehler = 0
    /// Code wurde von der Suche selbst ins Feld gesetzt (nach Scan-Fehler): onChange soll die Meldung dann nicht löschen
    @State private var codeAusSuche = false
    /// Zuletzt automatisch gesuchter Code: jeder vollständige Code wird genau einmal gesucht
    @State private var zuletztGesucht = ""
    @FocusState private var codeFokus: Bool

    private var gutscheine: [Zahlung] { portal.gutscheine }

    var body: some View {
        let kopf = GutscheinKopfZahlen(gutscheine)
        GelbSeite {
            SeitenTitel("Gutscheine")
        } rechts: {
            KontoKnopf()
        } kopf: {
            VStack(alignment: .leading, spacing: 0) {
                Text("Offenes Guthaben").bText(15, .semibold, farbe: .bKopfText)
                    .padding(.top, 8)
                BetragB(cent: kopf.offenCent, farbe: .bKopfText)
                    .padding(.top, 2)
                    .accessibilityIdentifier("gutscheine.guthaben")
                Text(TexteB12Teil2.einloesbar(kopf.einloesbar)).bText(15, .medium, farbe: .bKopfText)
                    .padding(.top, 2)
            }
            .accessibilityElement(children: .combine)
        } inhalt: {
            inhalt
        }
        .refreshable { await portal.laden() }
        .scrollDismissesKeyboard(.immediately)
        .fullScreenCover(isPresented: $scannerOffen) {
            ScannerView { treffer in
                scannerOffen = false
                Task { await nachScan(treffer) }
            }
        }
        .sensoryFeedback(.success, trigger: trefferZaehler)
    }

    @ViewBuilder private var inhalt: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) { codeKnoepfe }
            VStack(spacing: 10) { codeKnoepfe }
        }

        if eingabeOffen { codeFeld.padding(.top, 12) }

        if portal.studio?.darfKassieren == true {
            Button {
                codeFokus = false
                app.auswaehlen(.gutscheinVerkaufen, in: .gutscheine)
            } label: {
                Label("Gutschein verkaufen", systemImage: "plus")
            }
            .buttonStyle(.hauptB)
            .padding(.top, 14)
            .accessibilityIdentifier("gutschein-verkaufen")
        } else if portal.studio != nil {
            // Ohne fertige Kasse gibt es kein Verkaufen: sagen, warum, und zur Kasse führen
            HinweisB(symbol: "creditcard", text: Texte.GutscheinWert.leerOhneKasse).padding(.top, 14)
            Button { app.tab = .kasse } label: { Label(Texte.GutscheinWert.zurKasse, systemImage: "creditcard") }
                .buttonStyle(.zweitB)
                .padding(.top, 10)
        }

        UeberB(titel: "Verkaufte Gutscheine") {
            if !gutscheine.isEmpty {
                Text("\(gutscheine.count) gesamt").bText(15, farbe: .bLeise)
            }
        }
        .padding(.top, 22)

        if let f = portal.fehler, gutscheine.isEmpty {
            FehlerZeile(text: f).padding(.top, 8)
        } else if gutscheine.isEmpty {
            Text(portal.studio == nil && portal.laedt ? Texte.Allgemein.laedt : "Noch keine Gutscheine verkauft.")
                .bText(15, farbe: .bLeise)
                .padding(.top, 10)
        } else {
            VStack(spacing: 0) {
                ForEach(gutscheine) { z in
                    LinieB()
                    let gewaehlt = app.auswahl[.gutscheine].map { if case .gutschein(let g) = $0 { g.id == z.id } else { false } } ?? false
                    Button { app.auswaehlen(.gutschein(z), in: .gutscheine) } label: { GutscheinZeileB(zahlung: z) }
                        .buttonStyle(.plain)
                        .background { if gewaehlt { AuswahlGrundB() } }
                        .accessibilityAddTraits(gewaehlt ? .isSelected : [])
                        .accessibilityIdentifier("gutschein.\(z.id)")
                }
            }
            .padding(.top, 4)
        }
    }

    @ViewBuilder private var codeKnoepfe: some View {
        Button {
            codeFokus = false
            scannerOffen = true
        } label: {
            Label("Code scannen", systemImage: "qrcode.viewfinder")
        }
        .buttonStyle(ZweitKnopfB(hoehe: 54))
        .accessibilityIdentifier("gutschein-scannen")
        Button {
            withAnimation(.easeOut(duration: 0.15)) { eingabeOffen.toggle() }
            codeFokus = eingabeOffen
        } label: {
            Label("Code eingeben", systemImage: "keyboard")
        }
        .buttonStyle(ZweitKnopfB(hoehe: 54, betont: eingabeOffen))
        .accessibilityAddTraits(eingabeOffen ? .isSelected : [])
        .accessibilityIdentifier("gutschein-code-eingeben")
    }

    private var codeFeld: some View {
        VStack(alignment: .leading, spacing: 8) {
            // Mehrzeilig erlaubt, damit der Code bei großer Schrift umbricht statt abgeschnitten zu werden
            TextField(Texte.Gutscheine.codeEingeben, text: $code, prompt: Text(Texte.Gutscheine.codePlatzhalter).foregroundStyle(Color.bLeise), axis: .vertical)
                .lineLimit(1...3)
                .font(.system(.title3, design: .monospaced).weight(.semibold))
                .foregroundStyle(Color.bText)
                .textInputAutocapitalization(.characters)
                .autocorrectionDisabled()
                .keyboardType(.asciiCapable)
                .submitLabel(.search)
                .focused($codeFokus)
                .onSubmit { suchen() }
                .onChange(of: code) { _, neu in codeGeaendert(neu) }
                .padding(.horizontal, 14)
                .frame(minHeight: 54)
                .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .accessibilityLabel(Texte.Gutscheine.codeEingeben)
                .accessibilityIdentifier("gutschein-code-feld")
            Text("Ist der Code vollständig, sucht die App sofort.").bText(13, farbe: .bLeise)
            if sucht { ProgressView().frame(maxWidth: .infinity).accessibilityLabel(Texte.Gutscheine.suchen) }
            if let fehler { FehlerZeile(text: fehler) }
        }
    }

    private func codeGeaendert(_ neu: String) {
        // Mehrzeiliges Feld: Return fügt einen Zeilenumbruch ein → als „Suchen“ werten
        let mitReturn = neu.contains("\n")
        let f = GutscheinCode.formatieren(neu.replacingOccurrences(of: "\n", with: ""))
        if f != neu { code = f }
        if mitReturn, GutscheinCode.vollstaendig(f) { suchen() }
        // Vollständig eingetippt (nicht von der Suche selbst gesetzt): gleich suchen
        else if !sucht, GutscheinCode.vollstaendig(f), f != zuletztGesucht { zuletztGesucht = f; suchen(f) }
        if !GutscheinCode.vollstaendig(f) { zuletztGesucht = "" }
        // Alte Meldung („nicht gefunden“) passt nicht mehr zum neuen Code – außer die Suche hat den Code selbst gesetzt
        if codeAusSuche {
            if f == neu { codeAusSuche = false }
        } else if !sucht {
            fehler = nil
        }
    }

    private func suchen(_ c: String? = nil) {
        let c = c ?? code
        guard GutscheinCode.vollstaendig(c) else { return }
        Task { await nachScan(.code(c)) }
    }

    private func nachScan(_ t: ScanTreffer) async {
        sucht = true
        fehler = nil
        defer { sucht = false }
        do {
            let z: Zahlung
            switch t {
            case let .code(c): z = try await APIClient.shared.gutscheinSuchen(code: c)
            case let .token(tok): z = try await APIClient.shared.gutscheinSuchen(token: tok)
            }
            trefferZaehler += 1
            code = ""
            codeFokus = false
            portal.aktualisieren(z)
            // Erst Tastatur loslassen, dann im nächsten Durchlauf öffnen
            try? await Task.sleep(for: .milliseconds(250))
            app.auswaehlen(.gutschein(z), in: .gutscheine)
        } catch {
            // Gesuchten Code stehen lassen, damit man ihn korrigieren kann (Meldung bleibt dabei stehen)
            eingabeOffen = true
            if case let .code(c) = t, c != code {
                codeAusSuche = true
                code = c
            }
            fehler = Self.suchFehlerText(error)
        }
    }

    /// 404 bei der Suche: klarer sagen, was los ist (fremdes Studio, falscher Code)
    static func suchFehlerText(_ e: Error) -> String {
        if let a = e as? APIFehler, a.status == 404 { return Texte.GutscheinWert.nichtGefunden }
        return fehlerText(e)
    }
}

/// Zahlen für den Kopf: offenes Guthaben und Zahl der einlösbaren Gutscheine (nur, was noch eingelöst werden kann)
struct GutscheinKopfZahlen: Equatable {
    var offenCent = 0
    var einloesbar = 0

    init(_ liste: [Zahlung]) {
        for z in liste where z.gutscheinEinloesbar && z.gutscheinRestCent > 0 {
            offenCent += z.gutscheinRestCent
            einloesbar += 1
        }
    }
}

/// Eine Zeile „Verkaufte Gutscheine“: Name (oder „Ohne Namen“), Code · verkauft/eingelöst am, Wert und Status
struct GutscheinZeileB: View {
    let zahlung: Zahlung

    private var g: GutscheinInfo { zahlung.gutschein ?? GutscheinInfo() }
    private var name: String { zahlung.kunde?.leerAlsNil ?? g.empfaenger?.leerAlsNil ?? "Ohne Namen" }

    var body: some View {
        ListenZeileB(name: name, unter: TexteB12Teil2.gutscheinUnterzeile(zahlung),
                     symbol: zahlung.kunde?.leerAlsNil == nil && g.empfaenger?.leerAlsNil == nil ? "ticket" : nil) {
            VStack(alignment: .trailing, spacing: 4) {
                Text(Euro.text(zahlung.gutscheinWertCent)).bText(17, .bold)
                GutscheinAbzeichen(zahlung: zahlung)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Status eines Gutscheins: Gültig, Rest x €, Eingelöst, Abgelaufen, Nicht bezahlt …
struct GutscheinAbzeichen: View {
    let zahlung: Zahlung

    var body: some View {
        let (t, a) = TexteB12Teil2.gutscheinStatus(zahlung)
        Abzeichen(text: t, art: a)
    }
}

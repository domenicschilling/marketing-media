import SwiftUI

/// 12 Gutschein verkaufen (Gestaltung B): Vorschau-Karte mit Studionamen, Betrag-Stufen, „Für (freiwillig)“, „Gültig bis“.
/// Zahlungslink: Käufer und E-Mail sind Pflicht (dorthin schickt der Server den Gutschein). Bezahlt wird per Karte,
/// Apple Pay oder Google Pay, nie Klarna. „Bar im Studio bezahlt“: sofort gültig, Code erscheint gleich.
struct GutscheinVerkaufenView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal

    enum Stufe: Hashable { case cent(Int), eigener }
    static let stufen = [5_000, 10_000, 15_000, 20_000]
    static let maxNachricht = 240

    @State private var stufe: Stufe = .cent(10_000)
    @State private var eigenerText = ""
    @State private var fuer = ""
    @State private var kaeufer = ""
    @State private var email = ""
    @State private var nachricht = ""
    @State private var sendet = false
    @State private var fehler: String?
    @State private var barFrage = false
    @State private var barFertig: Zahlung?
    @FocusState private var fokus: Feld?

    enum Feld: Hashable { case eigener, fuer, kaeufer, email, nachricht }

    private var cent: Int? {
        switch stufe {
        case .cent(let c): c
        case .eigener: TeilEinloesung.cent(aus: eigenerText)
        }
    }

    private var betragOk: Bool {
        guard let c = cent else { return false }
        return c >= portal.config.min && c <= portal.config.max
    }

    private var emailOk: Bool {
        let e = email.trimmingCharacters(in: .whitespaces)
        return e.contains("@") && e.contains(".") && !e.contains(" ")
    }

    /// Was für den Zahlungslink noch fehlt (Texte wie der Server)
    private var linkHinweis: String? {
        guard betragOk else { return nil }
        if kaeufer.leerAlsNil == nil { return Texte.Gutscheine.pflichtKaeufer }
        if email.leerAlsNil == nil { return Texte.Gutscheine.pflichtEmail }
        if !emailOk { return Texte.Gutscheine.emailUngueltig }
        return nil
    }

    private var betragHinweis: String? {
        guard stufe == .eigener, !eigenerText.isEmpty, !betragOk else { return nil }
        return Texte.Kasse.grenzen(min: portal.config.min, max: portal.config.max)
    }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Gutschein")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            inhalt
        }
        .scrollDismissesKeyboard(.interactively)
        .confirmationDialog(barFrageText, isPresented: $barFrage.nurIPhone, titleVisibility: .visible) {
            Button("Ja, bar bekommen") { barVerkaufen() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text("Der Gutschein ist sofort gültig. Es gibt keinen Zahlungslink.")
        }
        .sheet(item: $barFertig) { z in
            BarGutscheinFertig(zahlung: z) {
                barFertig = nil
                app.zurueck()
                app.oeffnen(.gutschein(z))
            } fertig: {
                barFertig = nil
                app.zurueck()
            }
        }
    }

    private var barFrageText: String {
        "Hast du \(cent.map(Euro.text) ?? "den Betrag") bar bekommen?"
    }

    @ViewBuilder private var inhalt: some View {
        GutscheinVorschau(studio: portal.studio?.name ?? app.sitzung?.firma ?? "Dein Studio",
                          cent: betragOk ? cent : nil, fuer: fuer.leerAlsNil)
            .padding(.top, 4)
        Text("Vorschau deines Gutscheins").bText(14, farbe: .bLeise)
            .frame(maxWidth: .infinity)
            .padding(.top, 10)

        Text("Betrag").bText(15, .bold, farbe: .bLeise)
            .accessibilityAddTraits(.isHeader)
            .padding(.top, 22)
        BetragStufen(auswahl: $stufe, stufen: Self.stufen)
            .padding(.top, 10)
        if stufe == .eigener {
            HStack(spacing: 8) {
                TextField("Betrag in Euro", text: $eigenerText, prompt: Text("z. B. 75").foregroundStyle(Color.bLeise))
                    .keyboardType(.decimalPad)
                    .focused($fokus, equals: .eigener)
                    .bText(20, .bold)
                    .accessibilityLabel("Eigener Betrag in Euro")
                    .accessibilityIdentifier("gutschein.eigenerBetrag")
                Text("€").bText(20, .bold, farbe: .bLeise).accessibilityHidden(true)
            }
            .padding(.horizontal, 14)
            .frame(minHeight: 54)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding(.top, 10)
        }
        if let betragHinweis { FehlerZeile(text: betragHinweis).padding(.top, 6) }

        LinieB().padding(.top, 18)
        feldZeile(titel: "Für", zusatz: "(freiwillig)", unter: "Der Name steht auf dem Gutschein.") {
            TextField("Für", text: $fuer, prompt: Text("Name").foregroundStyle(Color.bLeise))
                .multilineTextAlignment(.trailing)
                .textInputAutocapitalization(.words)
                .focused($fokus, equals: .fuer)
                .bText(17, .semibold)
                .accessibilityLabel("Für wen, freiwillig")
        }
        LinieB()
        WertZeileB(titel: "Gültig bis", wert: TexteB12Teil2.datumLang(TexteB12Teil2.gueltigBis()), betont: true)
            .padding(.vertical, 4)
        LinieB()

        // Käufer: Pflicht für den Zahlungslink (Server schickt den Gutschein an diese Adresse)
        Text("Für den Zahlungslink").bText(15, .bold, farbe: .bLeise)
            .accessibilityAddTraits(.isHeader)
            .padding(.top, 20)
        VStack(spacing: 10) {
            // Daten des Käufers, nicht des Studios: kein Autofill mit den eigenen Kontaktdaten
            eingabe(Texte.Gutscheine.kaeufer, text: $kaeufer, feld: .kaeufer)
                .textInputAutocapitalization(.words)
            eingabe(Texte.Gutscheine.kaeuferEmail, text: $email, feld: .email)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
            TextField(Texte.Gutscheine.nachricht, text: $nachricht, prompt: Text(Texte.Gutscheine.nachricht).foregroundStyle(Color.bLeise), axis: .vertical)
                .lineLimit(2...5)
                .focused($fokus, equals: .nachricht)
                .bText(16)
                .padding(14)
                .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .accessibilityLabel(Texte.Gutscheine.nachricht)
                .onChange(of: nachricht) { _, neu in
                    if neu.count > Self.maxNachricht { nachricht = String(neu.prefix(Self.maxNachricht)) }
                }
        }
        .padding(.top, 10)
        Text(Texte.Gutscheine.kaeuferHinweis).bText(13, farbe: .bLeise)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.top, 8)

        if let fehler {
            FehlerZeile(text: fehler).padding(.top, 14)
        } else if let linkHinweis {
            Text(linkHinweis).bText(13.5, .semibold, farbe: .bLeise).padding(.top, 14)
        }

        Button { linkErstellen() } label: {
            if sendet { ProgressView().tint(Color.tfBlau) } else { Label("Zahlungslink erstellen", systemImage: "link") }
        }
        .buttonStyle(.hauptB)
        .disabled(!betragOk || linkHinweis != nil || sendet)
        .padding(.top, 20)
        .accessibilityIdentifier("gutschein.linkErstellen")

        Button { barFrage = true } label: {
            Label("Bar im Studio bezahlt", systemImage: "banknote")
        }
        .buttonStyle(.zweitB)
        .disabled(!betragOk || sendet)
        .accessibilityIdentifier("gutschein.bar")
        // iPad: Rückfrage als Popover direkt am Knopf (iPhone: wie bisher an der Seite, siehe oben)
        .confirmationDialog(barFrageText, isPresented: $barFrage.nurIPad, titleVisibility: .visible) {
            Button("Ja, bar bekommen") { barVerkaufen() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text("Der Gutschein ist sofort gültig. Es gibt keinen Zahlungslink.")
        }
        .padding(.top, 12)

        Text("Der Gutschein-Code entsteht, sobald bezahlt ist.").bText(14, farbe: .bLeise)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.top, 12)
        Text(Texte.Gutscheine.zahlarten).bText(13, farbe: .bLeise)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.top, 4)
    }

    private func eingabe(_ titel: String, text: Binding<String>, feld: Feld) -> some View {
        TextField(titel, text: text, prompt: Text(titel).foregroundStyle(Color.bLeise))
            .focused($fokus, equals: feld)
            .bText(16)
            .padding(.horizontal, 14)
            .frame(minHeight: 50)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .accessibilityLabel(titel)
    }

    private func feldZeile<Feld: View>(titel: String, zusatz: String, unter: String, @ViewBuilder feld: () -> Feld) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) {
                feldText(titel, zusatz, unter)
                feld().frame(maxWidth: 170)
            }
            VStack(alignment: .leading, spacing: 8) {
                feldText(titel, zusatz, unter)
                feld().multilineTextAlignment(.leading)
            }
        }
        .padding(.vertical, 10)
        .frame(minHeight: 60)
    }

    private func feldText(_ titel: String, _ zusatz: String, _ unter: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            (Text(titel).bold() + Text(" \(zusatz)").foregroundStyle(Color.bLeise)).bText(17, .regular)
            Text(unter).bText(14, farbe: .bLeise)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func linkErstellen() {
        guard let c = cent, betragOk else { return }
        sendet = true
        fehler = nil
        fokus = nil
        Task {
            defer { sendet = false }
            do {
                let r = try await APIClient.shared.zahlungErstellen(.init(
                    betrag: Euro.fuerServer(c), art: "gutschein", kunde: kaeufer.leerAlsNil,
                    email: email.trimmingCharacters(in: .whitespaces).lowercased(), beschreibung: nil, sitzungen: nil,
                    empfaenger: fuer.leerAlsNil, nachricht: nachricht.leerAlsNil))
                portal.aktualisieren(r.zahlung)
                // Verkaufen durch „Link fertig“ ersetzen: Zurück führt dann zu den Gutscheinen
                app.zurueck()
                app.oeffnen(.linkFertig(r))
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    private func barVerkaufen() {
        guard let c = cent, betragOk else { return }
        sendet = true
        fehler = nil
        fokus = nil
        Task {
            defer { sendet = false }
            do {
                let z = try await APIClient.shared.gutscheinBar(cent: c, fuer: fuer.leerAlsNil)
                portal.aktualisieren(z)
                barFertig = z
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

/// Stufen 50 / 100 / 150 / 200 / Eigener (ausgewählt dunkel). Bei großer Schrift in zwei Reihen.
struct BetragStufen: View {
    @Binding var auswahl: GutscheinVerkaufenView.Stufe
    let stufen: [Int]

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) { knoepfe }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), spacing: 10)], spacing: 10) { knoepfe }
        }
    }

    @ViewBuilder private var knoepfe: some View {
        ForEach(stufen, id: \.self) { c in
            knopf(TexteB12Teil2.euroKurz(c), .cent(c), kennung: "gutschein.stufe.\(c / 100)")
        }
        knopf("Eigener", .eigener, kennung: "gutschein.stufe.eigener")
    }

    private func knopf(_ text: String, _ wert: GutscheinVerkaufenView.Stufe, kennung: String) -> some View {
        let an = auswahl == wert
        return Button {
            withAnimation(.easeOut(duration: 0.15)) { auswahl = wert }
        } label: {
            Text(text)
                .bText(17, .semibold, farbe: an ? .bDunkelText : .bText)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 8)
                .frame(maxWidth: .infinity, minHeight: 54)
                .background(an ? Color.bDunkel : Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(wert == .eigener ? "Eigener Betrag" : text)
        .accessibilityAddTraits(an ? .isSelected : [])
        .accessibilityIdentifier(kennung)
    }
}

/// Vorschau-Karte: links gelb mit Studionamen groß und „über Tattoofin“ klein, rechts Wert und Name.
/// Feste Farben (Gelb, Weiß, Markenblau), weil sie das Papier zeigt – auch im Dunkelmodus gut lesbar.
struct GutscheinVorschau: View {
    let studio: String
    let cent: Int?
    let fuer: String?

    var body: some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text(studio)
                    .font(.system(size: 19, weight: .bold))
                    .foregroundStyle(Color.tfBlau)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 10)
                Text("Gutschein")
                    .font(.luckiest(30, relativeTo: .title))
                    .textCase(.uppercase)
                    .foregroundStyle(Color.tfBlau)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                Spacer(minLength: 10)
                HStack(spacing: 6) {
                    Text("über").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color.tfBlau)
                    Image(.wortmarke).resizable().scaledToFit().frame(height: 15).accessibilityHidden(true)
                }
            }
            .padding(18)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .background(Color.bGelb)

            Rectangle()
                .fill(.clear)
                .frame(width: 2)
                .overlay(Line().stroke(Color.tfBlau, style: StrokeStyle(lineWidth: 2, dash: [5, 4])))
                .accessibilityHidden(true)

            VStack(spacing: 4) {
                Text("Wert").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color(UIColor(hex: 0x55677A)))
                Text(cent.map(TexteB12Teil2.euroKurz) ?? "– €")
                    .font(.system(size: 34, weight: .heavy).monospacedDigit())
                    .foregroundStyle(Color.tfBlau)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                if let fuer {
                    Text("Für \(fuer)").font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.tfBlau)
                        .lineLimit(2).minimumScaleFactor(0.7).multilineTextAlignment(.center)
                }
            }
            .padding(12)
            .frame(width: 130)
            .frame(maxHeight: .infinity)
            .background(Color.white)
        }
        .frame(height: 170)
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color.tfBlau, lineWidth: 3))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Vorschau: Gutschein von \(studio)" + (cent.map { ", Wert \(Euro.gesprochen($0))" } ?? "") + (fuer.map { ", für \($0)" } ?? ""))
    }

    private struct Line: Shape {
        func path(in r: CGRect) -> Path {
            var p = Path()
            p.move(to: CGPoint(x: r.midX, y: r.minY))
            p.addLine(to: CGPoint(x: r.midX, y: r.maxY))
            return p
        }
    }
}

/// Nach „Bar im Studio bezahlt“: Gutschein ist gültig, Code groß, weiter zum Gutschein oder fertig
struct BarGutscheinFertig: View {
    let zahlung: Zahlung
    var ansehen: () -> Void
    var fertig: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                BlattKopfB(titel: "Gutschein verkauft", unter: "Bar im Studio bezahlt") { fertig() }
                    .padding(.top, 18)
                Abzeichen(text: "Gültig", art: .bezahlt).padding(.top, 18)
                BetragB(cent: zahlung.gutscheinWertCent, groesse: 46).padding(.top, 8)
                if let c = zahlung.gutschein?.code {
                    Text(c)
                        .font(.system(.title, design: .monospaced).weight(.bold))
                        .foregroundStyle(Color.bText)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .textSelection(.enabled)
                        .padding(.top, 12)
                        .accessibilityLabel(Texte.Gutscheine.codeLabel(c))
                        .accessibilityIdentifier("gutschein.bar.code")
                    Button {
                        TeilenB.kopieren(c)
                    } label: { Label("Code kopieren", systemImage: "doc.on.doc") }
                        .buttonStyle(.pilleB)
                        .padding(.top, 8)
                } else {
                    Text("Der Code ist gleich im Gutschein zu sehen.").bText(15, farbe: .bLeise).padding(.top, 12)
                }
                if let e = zahlung.gutschein?.empfaenger?.leerAlsNil {
                    Text("Für \(e)").bText(16, .semibold).padding(.top, 10)
                }
                Text("Im Gutschein kannst du das PDF teilen und ihn später einlösen.").bText(14, farbe: .bLeise)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 14)
                Button(action: ansehen) { Label("Gutschein ansehen", systemImage: "ticket") }
                    .buttonStyle(.hauptB)
                    .padding(.top, 22)
                    .accessibilityIdentifier("gutschein.bar.ansehen")
                Button("Fertig", action: fertig)
                    .buttonStyle(.zweitB)
                    .padding(.top, 10)
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 20)
        }
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
    }
}

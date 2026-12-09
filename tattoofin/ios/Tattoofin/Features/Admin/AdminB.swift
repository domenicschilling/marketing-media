import SwiftUI

/// Admin (nur Inhaber mit Admin-Adresse, Zeile im Konto): Zahlen des Monats, alle Studios mit Status und Suche,
/// „Studio einladen (Gratismonat)“. Ein Tipp auf ein Studio öffnet das Detail mit den Aktionen.
struct AdminB: View {
    @Environment(AppState.self) private var app
    @State private var monat = DatumB.monatSchluessel(.now)
    @State private var uebersicht: AdminUebersicht?
    @State private var studios: [AdminStudio]?
    @State private var zahlenFehler: String?
    @State private var listeFehler: String?
    @State private var suche = ""
    @State private var einladenOffen = false

    private var gefiltert: [AdminStudio] {
        let s = suche.trimmingCharacters(in: .whitespaces).lowercased()
        let liste = studios ?? []
        guard !s.isEmpty else { return liste }
        return liste.filter { st in
            [st.firma, st.ort, st.email, st.abzeichen.text].compactMap { $0?.lowercased() }.contains { $0.contains(s) }
        }
    }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Admin")
        } rechts: {
            KontoKnopf()
        } kopf: {
            MonatWahlB(monat: $monat, farbe: .bKopfText).padding(.top, 8)
        } inhalt: {
            zahlen
            Button { einladenOffen = true } label: { Label("Studio einladen (Gratismonat)", systemImage: "envelope.badge") }
                .buttonStyle(.hauptB)
                .padding(.top, 20)
                .accessibilityIdentifier("admin.einladen")
            studiosListe.padding(.top, 22)
        }
        .refreshable { await allesLaden() }
        .task { await listeLaden() }
        .task(id: monat) { await zahlenLaden() }
        .sheet(isPresented: $einladenOffen) { AdminEinladenBlatt() }
    }

    // MARK: Zahlen

    @ViewBuilder private var zahlen: some View {
        UeberB("Zahlen im \(MonatWahlB.name(monat))", groesse: 18)
        if let f = zahlenFehler {
            TeilFehlerZeile(text: f) { Task { await zahlenLaden() } }
        } else if let k = uebersicht?.kennzahlen {
            KachelRaster(kacheln: Self.kacheln(k, mail: uebersicht?.mail))
        } else {
            ProgressView().frame(maxWidth: .infinity, minHeight: 100)
        }
    }

    // MARK: Studios

    @ViewBuilder private var studiosListe: some View {
        UeberB(titel: "Studios") {
            if let s = studios { Text("\(s.count) gesamt").bText(15, farbe: .bLeise) }
        }
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(Color.bLeise).accessibilityHidden(true)
            TextField("Suchen", text: $suche, prompt: Text("Name, Ort, E-Mail, Status").foregroundStyle(Color.bLeise))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .bText(16)
                .accessibilityLabel("Studios suchen")
                .accessibilityIdentifier("admin.suche")
        }
        .padding(.horizontal, 14)
        .frame(minHeight: 48)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .padding(.bottom, 6)

        if let f = listeFehler {
            TeilFehlerZeile(text: f) { Task { await listeLaden() } }
        } else if studios == nil {
            ProgressView().frame(maxWidth: .infinity, minHeight: 100)
        } else if gefiltert.isEmpty {
            Text(suche.isEmpty ? "Noch keine Studios." : "Kein Studio gefunden.").bText(15, farbe: .bLeise).padding(.top, 8)
        } else {
            VStack(spacing: 0) {
                ForEach(gefiltert) { s in
                    LinieB()
                    Button { app.oeffnen(.adminStudio(s.id)) } label: {
                        ListenZeileB(name: s.name, unter: [s.ort?.leerAlsNil, s.paket?.leerAlsNil].compactMap { $0 }.joined(separator: " · ")) {
                            Abzeichen(text: s.abzeichen.text, art: s.abzeichen.art)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("admin.studio.\(s.id)")
                }
            }
        }
    }

    // MARK: Laden

    private func allesLaden() async {
        async let a: Void = zahlenLaden()
        async let b: Void = listeLaden()
        _ = await (a, b)
    }

    private func zahlenLaden() async {
        do {
            uebersicht = try await APIClient.shared.adminUebersicht(monat: monat)
            zahlenFehler = nil
        } catch is CancellationError {
        } catch {
            zahlenFehler = fehlerText(error)
        }
    }

    private func listeLaden() async {
        do {
            studios = try await APIClient.shared.adminStudios()
            listeFehler = nil
        } catch is CancellationError {
        } catch {
            listeFehler = fehlerText(error)
        }
    }
}

extension AdminB {
    /// Kacheln der Übersicht in fester Reihenfolge (nur, was der Server liefert)
    static func kacheln(_ k: AdminUebersicht.Kennzahlen, mail: AdminUebersicht.Mail?) -> [KachelDaten] {
        var a: [KachelDaten] = []
        if let n = k.zahlend?.gesamt {
            a.append(.init(titel: "Zahlende Studios", wert: "\(n)",
                           unter: [k.zahlend?.web.map { "\($0) Web" }, k.zahlend?.apple.map { "\($0) Apple" }].compactMap { $0 }.joined(separator: " · ")))
        }
        if let n = k.zahlend?.probe { a.append(.init(titel: "In Probezeit", wert: "\(n)", unter: "Gratismonat, Testwoche")) }
        if let u = k.umsatzStudios, let c = u.cent {
            a.append(.init(titel: "Umsatz der Studios", wert: Euro.text(c), unter: u.zahlungen.map(TexteB12Teil2.zahlungen)))
        }
        if let s = k.einnahmen?.stripe {
            if let c = s.bruttoCent {
                a.append(.init(titel: "Unsere Einnahmen", wert: (s.unvollstaendig == true ? "mind. " : "") + Euro.text(c),
                               unter: "brutto, Stripe" + (s.rechnungen.map { " · \($0) Rechnungen" } ?? "")))
            } else if let f = s.fehler {
                a.append(.init(titel: "Unsere Einnahmen", wert: "–", unter: f))
            }
        }
        if let n = k.einrichtung { a.append(.init(titel: "In Einrichtung", wert: "\(n)", unter: k.rechnungOffen.map { "\($0) Rechnung offen" })) }
        if let n = k.abgebrochen14 {
            a.append(.init(titel: "Abgebrochen (14 Tage)", wert: "\(n)", unter: k.zahlungFehlgeschlagen14.map { "\($0) Zahlung fehlgeschlagen" }))
        }
        if let n = k.aboGesperrt { a.append(.init(titel: "Gesperrt", wert: "\(n)", unter: "Abo nicht bezahlt")) }
        if let m = mail, let ok = m.ok {
            a.append(.init(titel: "Mails", wert: ok ? "ok" : "\(m.anzahl ?? 0) hängen", unter: ok ? nil : m.letzterFehler))
        }
        return a
    }
}

struct KachelDaten: Hashable {
    var titel: String
    var wert: String
    var unter: String?
}

/// Zwei Kacheln je Reihe, beide gleich hoch und oben bündig (die höhere bestimmt die Reihe)
private struct KachelRaster: View {
    let kacheln: [KachelDaten]

    var body: some View {
        VStack(spacing: 10) {
            ForEach(Array(stride(from: 0, to: kacheln.count, by: 2)), id: \.self) { i in
                HStack(alignment: .top, spacing: 10) {
                    Kachel(daten: kacheln[i])
                    if i + 1 < kacheln.count { Kachel(daten: kacheln[i + 1]) } else { Color.clear.frame(maxWidth: .infinity) }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.top, 4)
    }
}

/// Kennzahl in grauer Kachel
private struct Kachel: View {
    let daten: KachelDaten
    private var titel: String { daten.titel }
    private var wert: String { daten.wert }
    private var unter: String? { daten.unter }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(titel).bText(13, .semibold, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
            Text(wert).bText(22, .bold).lineLimit(1).minimumScaleFactor(0.6)
            if let unter, !unter.isEmpty {
                Text(unter).bText(12, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .frame(minHeight: 96)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("admin.kachel")
    }
}

/// Studio einladen mit Gratismonat: Firma und E-Mail. Der Server schickt die Einladung (Kopie an Tattoofin).
struct AdminEinladenBlatt: View {
    @Environment(\.dismiss) private var dismiss
    @State private var firma = ""
    @State private var email = ""
    @State private var frage = false
    @State private var sendet = false
    @State private var fehler: String?
    @State private var ergebnis: AdminEinladung?

    private var emailOk: Bool {
        let e = email.trimmingCharacters(in: .whitespaces)
        return e.contains("@") && e.contains(".") && !e.contains(" ")
    }
    private var bereit: Bool { firma.leerAlsNil != nil && emailOk && !sendet }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                BlattKopfB(titel: "Studio einladen", unter: "Ein Monat kostenlos") { dismiss() }
                    .padding(.top, 18)
                if let e = ergebnis {
                    Abzeichen(text: e.gesendet == true ? "Einladung gesendet" : "Einladung erstellt", art: .bezahlt).padding(.top, 18)
                    Text("\(firma) bekommt die Einladung an \(email).").bText(16).padding(.top, 10)
                        .fixedSize(horizontal: false, vertical: true)
                    if let l = e.link {
                        Text(l).bText(13, farbe: .bLeise).textSelection(.enabled).padding(.top, 8)
                        Button { TeilenB.kopieren(l) } label: { Label("Link kopieren", systemImage: "doc.on.doc") }
                            .buttonStyle(.pilleB)
                            .padding(.top, 8)
                    }
                    Button("Fertig") { dismiss() }.buttonStyle(.hauptB).padding(.top, 22)
                } else {
                    Text("Der Server schickt die Einladung per E-Mail. Der Link gilt nur für diese Adresse und einmal.")
                        .bText(14, farbe: .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 12)
                    feld("Studioname", text: $firma)
                        .textContentType(.organizationName)
                        .textInputAutocapitalization(.words)
                        .padding(.top, 16)
                    feld("E-Mail des Studios", text: $email)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .padding(.top, 10)
                    if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }
                    Button { frage = true } label: {
                        if sendet { ProgressView().tint(Color.tfBlau) } else { Label("Einladung senden", systemImage: "paperplane") }
                    }
                    .buttonStyle(.hauptB)
                    .disabled(!bereit)
                    .padding(.top, 20)
                    .accessibilityIdentifier("admin.einladen.senden")
                }
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 20)
        }
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .alert("Einladung an \(email.trimmingCharacters(in: .whitespaces)) senden?", isPresented: $frage) {
            Button("Senden") { senden() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: {
            Text("\(firma) bekommt eine E-Mail mit einem Monat Tattoofin kostenlos.")
        }
    }

    private func feld(_ titel: String, text: Binding<String>) -> some View {
        TextField(titel, text: text, prompt: Text(titel).foregroundStyle(Color.bLeise))
            .bText(16)
            .padding(.horizontal, 14)
            .frame(minHeight: 50)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .accessibilityLabel(titel)
    }

    private func senden() {
        sendet = true
        fehler = nil
        Task {
            defer { sendet = false }
            do {
                ergebnis = try await APIClient.shared.adminEinladen(firma: firma.trimmingCharacters(in: .whitespaces),
                                                                    email: email.trimmingCharacters(in: .whitespaces).lowercased())
            } catch {
                fehler = fehlerText(error)
            }
        }
    }
}

/// Monat wechseln: Pfeile links/rechts und Name in der Mitte (nicht in die Zukunft)
struct MonatWahlB: View {
    @Binding var monat: String
    var farbe: Color = .bText

    nonisolated static func datum(_ m: String) -> Date? {
        let t = m.split(separator: "-").compactMap { Int($0) }
        guard t.count == 2 else { return nil }
        return DatumB.kalender.date(from: DateComponents(year: t[0], month: t[1], day: 15, hour: 12))
    }

    nonisolated static func name(_ m: String) -> String { datum(m).map { DatumB.monatName($0, mitJahr: true) } ?? m }

    nonisolated static func verschoben(_ m: String, um n: Int) -> String {
        guard let d = datum(m), let neu = DatumB.kalender.date(byAdding: .month, value: n, to: d) else { return m }
        return DatumB.monatSchluessel(neu)
    }

    private var istAktuell: Bool { monat >= DatumB.monatSchluessel(.now) }

    var body: some View {
        HStack(spacing: 4) {
            Button { monat = Self.verschoben(monat, um: -1) } label: {
                Image(systemName: "chevron.left").font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.tfBlau)
                    .frame(width: 44, height: 44)
                    .background(Color.white, in: Circle())
            }
            .accessibilityLabel("Monat davor")
            .accessibilityIdentifier("monat.davor")
            Text(Self.name(monat)).bText(16, .bold, farbe: farbe)
                .frame(minWidth: 130)
                .accessibilityAddTraits(.updatesFrequently)
            Button { monat = Self.verschoben(monat, um: 1) } label: {
                Image(systemName: "chevron.right").font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.tfBlau)
                    .frame(width: 44, height: 44)
                    .background(Color.white, in: Circle())
                    .opacity(istAktuell ? 0.4 : 1)
            }
            .disabled(istAktuell)
            .accessibilityLabel("Nächster Monat")
            .accessibilityIdentifier("monat.danach")
        }
    }
}

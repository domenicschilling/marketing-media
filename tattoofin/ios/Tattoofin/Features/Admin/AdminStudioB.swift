import SwiftUI

/// Admin: ein Studio. Angaben, Status, Abo-Sperre und Aktionen des Servers: Abo bei Stripe prüfen (Sperre nur aufheben,
/// nie sperren), von Hand freischalten, Login-Link für den Support. Vor jeder Aktion eine Rückfrage.
struct AdminStudioB: View {
    let studioId: String

    @Environment(AppState.self) private var app
    @State private var detail: AdminStudioDetail?
    @State private var fehler: String?
    @State private var arbeitet = false
    @State private var aktionFehler: String?
    @State private var meldung: String?
    @State private var pruefung: AdminAboPruefung?
    @State private var link: AdminLink?
    @State private var frage: Frage?
    @State private var grund = ""

    enum Frage: Identifiable {
        case pruefen, aufheben, freischalten, loginLink
        var id: Self { self }
    }

    private var s: AdminStudioDetail.Roh? { detail?.studio }
    private var gesperrt: Bool {
        guard let s else { return false }
        return s.aboSperre != nil && s.aboAusnahme == nil
    }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Studio")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if let d = detail {
                inhalt(d)
            } else if let fehler {
                FehlerZeile(text: fehler)
                Button(Texte.Allgemein.nochmal) { Task { await laden() } }.buttonStyle(.zweitB).padding(.top, 10)
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 160)
            }
        }
        .refreshable { await laden() }
        .task { await laden() }
        .alert(frageTitel, isPresented: Binding(get: { frage != nil }, set: { if !$0 { frage = nil } }), presenting: frage) { f in
            if f == .freischalten {
                TextField("Grund", text: $grund)
            }
            Button(frageKnopf(f)) { ausfuehren(f) }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: { f in
            Text(frageText(f))
        }
    }

    @ViewBuilder private func inhalt(_ d: AdminStudioDetail) -> some View {
        let st = d.studio
        let status = AdminStatus.von(status: st.status, statusText: nil, gesperrt: gesperrt, gratismonat: st.gratismonat)
        VStack(alignment: .leading, spacing: 4) {
            Text(st.firma?.leerAlsNil ?? "(ohne Namen)").bText(24, .bold).fixedSize(horizontal: false, vertical: true)
            if let o = st.ort?.leerAlsNil { Text(o).bText(15, farbe: .bLeise) }
            Abzeichen(text: status.text, art: status.art).padding(.top, 6)
        }
        .accessibilityElement(children: .combine)

        VStack(spacing: 0) {
            LinieB().padding(.top, 14)
            if let i = st.inhaber?.leerAlsNil { WertZeileB(titel: "Inhaber", wert: i); LinieB() }
            if let e = st.email?.leerAlsNil { WertZeileB(titel: "E-Mail", wert: e); LinieB() }
            if let t = st.telefon?.leerAlsNil { WertZeileB(titel: "Telefon", wert: t); LinieB() }
            if let p = st.paket?.leerAlsNil { WertZeileB(titel: "Paket", wert: p); LinieB() }
            if let d = Datum.tag(st.createdAt) { WertZeileB(titel: "Angelegt", wert: d); LinieB() }
            if let d = Datum.tag(st.goLiveAt) { WertZeileB(titel: "Live seit", wert: d); LinieB() }
            if let g = st.gratismonat, let bis = g.bisTag {
                WertZeileB(titel: "Gratismonat", wert: g.abgelaufen == true ? "abgelaufen (\(Self.tag(bis)))" : "bis \(Self.tag(bis))"); LinieB()
            }
            WertZeileB(titel: "Bezahlte Zahlungen", wert: "\(d.bezahlt.count) · \(Euro.text(d.umsatzCent))"); LinieB()
        }

        if let sp = st.aboSperre {
            HinweisB(symbol: "lock", text: sperrText(sp, ausnahme: st.aboAusnahme)).padding(.top, 14)
        }

        UeberB("Aktionen", groesse: 18).padding(.top, 18)
        if let meldung { Text(meldung).bText(14, .semibold, farbe: .bGruen).padding(.bottom, 8) }
        if let aktionFehler { FehlerZeile(text: aktionFehler).padding(.bottom, 8) }
        if let p = pruefung {
            HinweisB(symbol: "checkmark.seal", text: p.text).padding(.bottom, 10)
            if p.urteil == "frei", st.aboSperre != nil {
                Button { frage = .aufheben } label: { Label("Sperre aufheben", systemImage: "lock.open") }
                    .buttonStyle(.zweitB)
                    .disabled(arbeitet)
                    .padding(.bottom, 10)
                    .accessibilityIdentifier("admin.sperreAufheben")
            }
        }
        VStack(spacing: 10) {
            Button { frage = .pruefen } label: { Label("Abo bei Stripe prüfen", systemImage: "magnifyingglass") }
                .buttonStyle(.zweitB)
                .accessibilityIdentifier("admin.aboPruefen")
            if gesperrt {
                Button { grund = ""; frage = .freischalten } label: { Label("Von Hand freischalten", systemImage: "hand.raised") }
                    .buttonStyle(.zweitB)
                    .accessibilityIdentifier("admin.freischalten")
            }
            Button { frage = .loginLink } label: { Label("Login-Link für den Support", systemImage: "link") }
                .buttonStyle(.zweitB)
                .accessibilityIdentifier("admin.loginLink")
        }
        .disabled(arbeitet)
        if arbeitet { ProgressView().frame(maxWidth: .infinity).padding(.top, 10) }

        if let l = link, let url = l.url {
            VStack(alignment: .leading, spacing: 8) {
                Text("Login-Link").bText(15, .bold)
                Text(url).bText(13, farbe: .bLeise).textSelection(.enabled).lineLimit(3)
                if let g = l.gueltig { Text("Gültig: \(g)").bText(13, farbe: .bLeise) }
                HStack(spacing: 10) {
                    Button { TeilenB.kopieren(url) } label: { Label("Kopieren", systemImage: "doc.on.doc") }.buttonStyle(.pilleB)
                    if let u = URL(string: url) {
                        ShareLink(item: u) { Label("Teilen", systemImage: "square.and.arrow.up") }.buttonStyle(.pilleB)
                    }
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding(.top, 14)
        }
    }

    // MARK: Rückfragen

    private var frageTitel: String {
        switch frage {
        case .pruefen: "Abo bei Stripe prüfen?"
        case .aufheben: "Sperre aufheben?"
        case .freischalten: "Von Hand freischalten?"
        case .loginLink: "Login-Link erstellen?"
        case nil: ""
        }
    }

    private func frageText(_ f: Frage) -> String {
        let name = s?.firma ?? "dieses Studio"
        return switch f {
        case .pruefen: "Die App fragt bei Stripe nach dem Abo von \(name). Es wird nichts geändert."
        case .aufheben: "Stripe meldet: Abo läuft. Die Sperre von \(name) wird aufgehoben."
        case .freischalten: "\(name) kann die App wieder nutzen, bis du die Freischaltung im Web-Admin aufhebst. Gib einen Grund an."
        case .loginLink: "Mit dem Link meldet man sich als \(name) an. Gültig 24 Stunden, einmal. Nur an das Studio selbst geben."
        }
    }

    private func frageKnopf(_ f: Frage) -> String {
        switch f {
        case .pruefen: "Prüfen"
        case .aufheben: "Aufheben"
        case .freischalten: "Freischalten"
        case .loginLink: "Erstellen"
        }
    }

    private func sperrText(_ sp: AdminAboSperre, ausnahme: AdminAboAusnahme?) -> String {
        var t = "Abo-Sperre" + (Datum.tag(sp.seit).map { " seit \($0)" } ?? "") + (sp.grund?.leerAlsNil.map { ": \($0)" } ?? "")
        if let a = Datum.tag(sp.ab) { t += " · gilt ab \(a)" }
        if let au = ausnahme {
            t += ". Von Hand freigeschaltet" + (Datum.tag(au.am).map { " am \($0)" } ?? "") + (au.grund?.leerAlsNil.map { " (\($0))" } ?? "")
        }
        return t
    }

    /// „2026-12-31“ → „31.12.2026“
    static func tag(_ s: String) -> String { s.split(separator: "-").reversed().joined(separator: ".") }

    // MARK: Aktionen

    private func ausfuehren(_ f: Frage) {
        arbeitet = true
        aktionFehler = nil
        meldung = nil
        Task {
            defer { arbeitet = false }
            do {
                switch f {
                case .pruefen:
                    pruefung = try await APIClient.shared.adminAboPruefen(studioId)
                case .aufheben:
                    // Nur wenn Stripe „frei“ sagt (sonst wäre ausfuehren ein Sperren): vorher frisch prüfen
                    let p = try await APIClient.shared.adminAboPruefen(studioId)
                    guard p.urteil == "frei" else { pruefung = p; aktionFehler = "Stripe meldet nicht mehr „Abo läuft“. Nichts geändert."; return }
                    pruefung = try await APIClient.shared.adminAboPruefen(studioId, ausfuehren: true)
                    meldung = pruefung?.ausgefuehrt?.leerAlsNil ?? "Erledigt."
                    await laden()
                case .freischalten:
                    try await APIClient.shared.adminAboFreischalten(studioId, grund: grund.leerAlsNil ?? "in der App freigeschaltet")
                    meldung = "Freigeschaltet."
                    await laden()
                case .loginLink:
                    link = try await APIClient.shared.adminLoginLink(studioId)
                }
            } catch {
                aktionFehler = fehlerText(error)
            }
        }
    }

    private func laden() async {
        do {
            detail = try await APIClient.shared.adminStudio(studioId)
            fehler = nil
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }
}

import SwiftUI

extension ZahlungErstellt: Identifiable {
    public var id: String { zahlung.id }
}

/// 06 Link fertig: Betrag, Kurzlink kopieren, per WhatsApp senden, Vorschau der Nachricht. Kein QR-Code.
struct LinkFertigB: View {
    let erstellt: ZahlungErstellt
    @Environment(AppState.self) private var app

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel(erstellt.zahlung.istGutschein ? "Gutschein" : "Link fertig")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            LinkFertigInhalt(erstellt: erstellt, fertig: { app.zurueck() })
        }
    }
}

/// Dasselbe als Blatt (z. B. aus Gutscheinen und Zahlungsdetails)
struct ZahlungslinkSheet: View {
    let erstellt: ZahlungErstellt
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                BlattKopfB(titel: erstellt.zahlung.istGutschein ? "Gutschein-Link" : "Zahlungslink") { dismiss() }
                    .padding(.top, 18)
                LinkFertigInhalt(erstellt: erstellt, fertig: { dismiss() })
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 20)
        }
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
    }
}

struct LinkFertigInhalt: View {
    let erstellt: ZahlungErstellt
    let fertig: () -> Void

    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.scenePhase) private var szene
    @State private var zahlung: Zahlung
    @State private var kopiert = 0
    @State private var stornoFrage = false
    @State private var fehler: String?
    @State private var bezahltZaehler = 0
    @State private var prueftLive = true
    @State private var abfrageLauf = 0

    init(erstellt: ZahlungErstellt, fertig: @escaping () -> Void) {
        self.erstellt = erstellt
        self.fertig = fertig
        _zahlung = State(initialValue: erstellt.zahlung)
    }

    private var nachricht: String { erstellt.whatsappText ?? erstellt.link }
    private var kurzlink: String {
        erstellt.link.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "http://", with: "")
    }
    private var storniert: Bool { zahlung.status == "storniert" }
    private var vorname: String? { ErinnernText.vorname(zahlung.kunde) }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if zahlung.istBezahlt {
                bezahlt
            } else {
                ticket.padding(.top, 4)
                if storniert {
                    HinweisB(symbol: "xmark.circle", text: Texte.Zahlung.istStorniert).padding(.top, 14)
                } else if zahlung.istAusweichAngezahlt {
                    HinweisB(symbol: "checkmark.circle", text: Texte.Kasse11.angezahltKurz).padding(.top, 14)
                } else {
                    aktionen
                }
            }
            if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }
        }
        .sensoryFeedback(.success, trigger: bezahltZaehler)
        .sensoryFeedback(.success, trigger: kopiert)
        .alert(Texte.Zahlung.stornoFrage, isPresented: $stornoFrage) {
            Button(Texte.Zahlung.stornoJa, role: .destructive) { stornieren() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: { Text(Texte.Zahlung.stornoText) }
        .task(id: abfrageLauf) {
            prueftLive = true
            if abfrageLauf > 0 { await neuLaden() }
            let ende = Date.now.addingTimeInterval(15 * 60)
            while !Task.isCancelled && Date.now < ende && zahlung.istOffen {
                try? await Task.sleep(for: .seconds(3))
                if Task.isCancelled { return }
                await neuLaden()
            }
            if !Task.isCancelled { prueftLive = false }
        }
        .onChange(of: szene) { _, neu in if neu == .active && zahlung.istOffen { abfrageLauf += 1 } }
        .onChange(of: app.pushZahlung?.zaehler) { _, _ in
            if app.pushZahlung?.id == zahlung.id { Task { await neuLaden() } }
        }
    }

    // Ticket: Art · Name, Abzeichen, Betrag, Rest, Trennlinie, Kurzlink + Kopieren
    private var ticket: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(([zahlung.istGutschein ? "Gutschein" : zahlung.artText, zahlung.kunde] as [String?]).verbunden())
                        .bText(13.5, .semibold).lineLimit(1)
                    Spacer()
                    Abzeichen(zahlung: zahlung)
                }
                BetragB(cent: zahlung.betragCent, groesse: 46)
                if let unter = unterzeile { Text(unter).bText(13, farbe: .bLeise) }
            }
            .padding(16)
            // Abriss
            HStack(spacing: 0) {
                Circle().fill(Color.bBlatt).frame(width: 16, height: 16).offset(x: -9)
                Line().stroke(style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])).foregroundStyle(Color.bRand.opacity(0.5)).frame(height: 1)
                Circle().fill(Color.bBlatt).frame(width: 16, height: 16).offset(x: 9)
            }
            .accessibilityHidden(true)
            HStack(spacing: 8) {
                Image(systemName: "link").font(.system(size: 14, weight: .semibold)).accessibilityHidden(true)
                Text(kurzlink).bText(14, .semibold).lineLimit(1).truncationMode(.middle)
                    .accessibilityLabel("Link \(kurzlink)")
                Spacer(minLength: 6)
                Button {
                    TeilenB.kopieren(erstellt.link)
                    kopiert += 1
                } label: { Label(kopiert > 0 ? "Kopiert" : "Kopieren", systemImage: kopiert > 0 ? "checkmark" : "doc.on.doc") }
                .buttonStyle(.pilleB)
                .accessibilityIdentifier("link.kopieren")
            }
            .foregroundStyle(Color.bText)
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
        }
        .background(Color.bGelbHell, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color.bRand, lineWidth: 2))
    }

    private var unterzeile: String? {
        var t: [String] = []
        if let r = zahlung.restImStudioCent ?? zahlung.gesamtpreisCent.map({ $0 - zahlung.betragCent }), r > 0 {
            t.append("Rest \(Euro.text(r)) im Studio")
        }
        if zahlung.trinkgeldCent != nil || portal.studio?.trinkgeld != false, !zahlung.istGutschein {
            t.append("mit Trinkgeld-Auswahl")
        }
        return t.isEmpty ? nil : t.joined(separator: " · ")
    }

    @ViewBuilder private var aktionen: some View {
        Button {
            Task { if !(await TeilenB.whatsapp(nachricht)) { fehler = "WhatsApp ist auf diesem iPhone nicht da. Nimm „Teilen“." } }
        } label: { Label("Per WhatsApp senden", systemImage: "paperplane.fill") }
        .buttonStyle(.hauptB)
        .padding(.top, 14)
        .accessibilityIdentifier("link.whatsapp")

        HStack(spacing: 8) {
            Button { Task { await TeilenB.sms(nachricht) } } label: { Label("SMS", systemImage: "message") }
                .buttonStyle(ZweitKnopfB(hoehe: 44))
            ShareLink(item: nachricht) { Label("Teilen", systemImage: "square.and.arrow.up") }
                .buttonStyle(ZweitKnopfB(hoehe: 44))
            Menu {
                if portal.studio?.hatTestkasse == true {
                    Button("Testzahlung (Demo)", systemImage: "checkmark.seal") { demoZahlen() }
                }
                Button("Jetzt prüfen", systemImage: "arrow.clockwise") { abfrageLauf += 1 }
                Button(Texte.Zahlung.stornieren, systemImage: "xmark.circle", role: .destructive) { stornoFrage = true }
            } label: {
                Label("Mehr", systemImage: "ellipsis").frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(ZweitKnopfB(hoehe: 44))
            .accessibilityIdentifier("link.mehr")
        }
        .padding(.top, 10)

        Text("Das steht in der Nachricht").bText(13, .bold, farbe: .bLeise).padding(.top, 18)
        Text(nachricht)
            .bText(13.5)
            .textSelection(.enabled)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.bGelbHell, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding(.top, 8)

        HStack(spacing: 8) {
            if prueftLive { ProgressView().controlSize(.small) }
            Text(prueftLive ? Texte.Zahlung.wartet : Texte.Kasse11.nichtMehrAutomatisch).bText(12.5, farbe: .bLeise)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 12)

        if !zahlung.istGutschein {
            Text("\(vorname ?? "Dein Kunde") steht vor dir? Dann nimm **Tap to Pay** in der Kasse.")
                .bText(12.5, farbe: .bLeise)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.top, 6)
        }
    }

    private var bezahlt: some View {
        VStack(spacing: 14) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 96))
                .foregroundStyle(Color.bGruen)
                .symbolEffect(.bounce, value: bezahltZaehler)
                .accessibilityHidden(true)
            BetragB(cent: zahlung.betragCent + (zahlung.trinkgeldCent ?? 0), groesse: 46)
            Text("Bezahlt" + (zahlung.trinkgeldCent.map { $0 > 0 ? " · darin \(Euro.text($0)) Trinkgeld" : "" } ?? ""))
                .bText(16, .semibold, farbe: .bGruen)
            Button("Fertig", action: fertig).buttonStyle(.hauptB).padding(.top, 10)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 30)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("link.bezahlt")
    }

    private func neuLaden() async {
        guard let a = try? await APIClient.shared.zahlung(zahlung.id, abgleich: true) else { return }  // ds-ok: Live-Abfrage, nächster Versuch in 3 s
        let warOffen = !zahlung.istBezahlt
        zahlung = a.zahlung
        portal.aktualisieren(a.zahlung)
        if warOffen && a.zahlung.istBezahlt { bezahltZaehler += 1 }
    }

    private func demoZahlen() {
        Task {
            do {
                let z = try await APIClient.shared.demoZahlung(zahlung.id)
                zahlung = z
                portal.aktualisieren(z)
                if z.istBezahlt { bezahltZaehler += 1 }
            } catch { fehler = fehlerText(error) }
        }
    }

    private func stornieren() {
        Task {
            do {
                let z = try await APIClient.shared.stornieren(zahlung.id)
                zahlung = z
                portal.aktualisieren(z)
            } catch { fehler = fehlerText(error) }
        }
    }
}

/// Waagerechte Linie (für gestrichelten Abriss)
struct Line: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: 0, y: rect.midY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        return p
    }
}

import SwiftUI

/// 04 Werbung (Gestaltung B): „Fertig für dein Studio. Nur noch posten.“ Reel-Karte mit „Reel teilen“ / „Sichern“,
/// Beiträge für Feed und Story (Reihe, „Alle“ öffnet die Liste), Fensteraufkleber und Flyer, Text zum Posten.
/// Der Server liefert ein festes Video (nur Studios mit Klarna dauerhaft): darum „Dein Reel“, nicht „Neu diese Woche“.
/// Kein Aufsteller, kein Theken-QR, kein Plakat-QR (Domenic).
struct WerbungView: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(WerbungStore.self) private var werbung
    @State private var stripeLaedt = false
    @State private var stripeFehler: String?
    @State private var beitraegeOffen = false
    @State private var druckOffen = false
    @State private var gross: GezeichneterBeitrag?
    @State private var textMeldung: String?

    var body: some View {
        GelbSeite {
            SeitenTitel("Werbung")
        } rechts: {
            KontoKnopf()
        } kopf: {
            Text("Fertig für dein Studio. Nur noch posten.")
                .bText(17, .semibold, farbe: .bKopfText)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 8)
        } inhalt: {
            inhalt
        }
        .refreshable {
            async let p: Void = portal.laden()
            async let w: Void = werbung.laden(immer: true)
            _ = await (p, w)
        }
        .task { await werbung.laden() }
        // Läuft bei jedem Erscheinen des Reiters erneut; schon gezeichnete Beiträge werden nicht neu gezeichnet
        .task(id: zeichenSchluessel) { await beitraegeZeichnen() }
        .navigationDestination(isPresented: $beitraegeOffen) {
            BeitraegeSeiteB(firma: firma, ort: ort, zahlseite: zahlseite ?? "")
        }
        .sheet(isPresented: $druckOffen) { DruckBlattB(material: druckAuswahl) }
        .fullScreenCover(item: $gross) { b in
            BeitragGrossansicht(beitrag: b, bilder: b.bilder.compactMap { UIImage(data: $0) }, start: 0)
        }
    }

    // MARK: Daten

    private var firma: String { werbung.werbung?.firma ?? portal.studio?.firma ?? portal.studio?.name ?? "" }
    private var ort: String? { werbung.werbung?.ort ?? portal.studio?.ort }
    private var zahlseite: String? {
        (werbung.werbung?.zahlseite ?? portal.studio?.zahlseite ?? werbung.start?.studio.zahlseite)?.leerAlsNil
    }
    private var zeichenSchluessel: String { werbung.creativesZeigen ? "\(firma)|\(ort ?? "")|\(zahlseite ?? "")" : "" }

    /// Fensteraufkleber und Flyer zuerst (wie in der Vorlage); fehlen sie, alle Druckvorlagen
    private var druckAuswahl: [DruckMaterial] {
        let alle = werbung.druckMaterial
        let wahl = alle.filter { m in
            let n = (m.name ?? m.titel).lowercased()
            return n.contains("fensteraufkleber") || n.contains("flyer")
        }
        return wahl.isEmpty ? alle : wahl
    }

    private func beitraegeZeichnen() async {
        guard werbung.creativesZeigen, let z = zahlseite, !firma.isEmpty else { return }
        await werbung.beitraegeZeichnen(firma: firma, ort: ort, zahlseite: z)
    }

    // MARK: Inhalt

    @ViewBuilder private var inhalt: some View {
        if let s = portal.studio {
            if !s.darfKassieren {
                gesperrt(s)
            } else if werbung.start == nil && werbung.startServer == nil && werbung.werbung == nil && werbung.laedt {
                ProgressView().frame(maxWidth: .infinity, minHeight: 160)
            } else {
                if let f = werbung.fehler, werbung.werbung == nil, werbung.start == nil, werbung.startServer == nil {
                    FehlerZeile(text: f)
                    Button(WerbungTexte.neuLaden) { Task { await werbung.laden(immer: true) } }
                        .buttonStyle(.zweitB).padding(.top, 10)
                }
                if s.istTestmodus {
                    HinweisB(symbol: "testtube.2", text: Texte.Kasse.werbungTestmodus)
                        .padding(.bottom, 14)
                        .accessibilityIdentifier("werbung-testmodus")
                }
                if werbung.creativesZeigen {
                    // Creatives immer (Domenic 10.12.2026), Klarna-Pflichtsatz bleibt dran
                    ReelKarteB()
                    if zahlseite != nil { beitraegeReihe.padding(.top, 26) }
                    if !druckAuswahl.isEmpty { druckZeile.padding(.top, 18) }
                    textZeile
                    KlarnaFussnote(text: werbung.fussnote).padding(.top, 12)
                    // Ohne Klarna dauerhaft: Hinweis (Klarna aus / Zahlseite / Hilfe) unter den Creatives
                    if !werbung.klarnaMaterial { ohneKlarna.padding(.top, 26) }
                }
            }
        } else if let f = portal.fehler {
            FehlerZeile(text: f)
            Button(Texte.Allgemein.nochmal) { Task { await portal.laden() } }.buttonStyle(.zweitB).padding(.top, 10)
        } else {
            ProgressView().frame(maxWidth: .infinity, minHeight: 160)
        }
    }

    private var beitraegeReihe: some View {
        VStack(alignment: .leading, spacing: 10) {
            UeberB(titel: "Beiträge für Feed und Story") {
                Button { beitraegeOffen = true } label: {
                    HStack(spacing: 3) {
                        Text(werbung.beitraege.isEmpty ? "Alle" : "Alle \(werbung.beitraege.count)").bText(16, .semibold)
                        Image(systemName: "chevron.right").font(.system(size: 13, weight: .bold)).foregroundStyle(Color.bText)
                    }
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Alle Beiträge ansehen")
                .accessibilityIdentifier("werbung.beitraege.alle")
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 12) {
                    ForEach(werbung.beitraege) { b in
                        Button { gross = b } label: { BeitragVorschauB(beitrag: b) }
                            .buttonStyle(.plain)
                            .accessibilityLabel("\(b.anzeigeTitel), \(b.anzeigeFormat). Groß ansehen")
                    }
                    // Ladekachel statt Lücke: auch bevor das Zeichnen startet (Befund 1.2: leere Reihe beim ersten Öffnen)
                    if werbung.zeichenFehler == nil && werbung.beitraege.count < werbung.vorlagenAnzahl
                        && (werbung.zeichnet || werbung.beitraege.isEmpty) {
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .fill(Color.bFlaeche)
                            .frame(width: 120, height: 150)
                            .overlay { ProgressView() }
                            .accessibilityLabel(WerbungTexte.zeichnet)
                            .accessibilityIdentifier("werbung.beitraege.laedt")
                    }
                }
            }
            if let f = werbung.zeichenFehler {
                FehlerZeile(text: f)
                Button(WerbungTexte.neuLaden) { Task { await beitraegeZeichnen() } }.buttonStyle(.zweitB)
            }
        }
    }

    private var druckZeile: some View {
        Button { druckOffen = true } label: {
            HStack(spacing: 14) {
                Image(systemName: "doc.text")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(Color.tfBlau)
                    .frame(width: 50, height: 50)
                    .background(Color.bGelb, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(Color.tfBlau, lineWidth: 2))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Fensteraufkleber und Flyer").bText(18, .bold)
                    Text("Zum Drucken, mit deinem Studionamen").bText(14, farbe: .bLeise)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.bText)
                    .accessibilityHidden(true)
            }
            .padding(.vertical, 8)
            .frame(minHeight: 60)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("werbung.druck")
    }

    private var textZeile: some View {
        VStack(alignment: .leading, spacing: 0) {
            LinieB().padding(.vertical, 10)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { textInhalt; kopierenKnopf }
                VStack(alignment: .leading, spacing: 10) { textInhalt; kopierenKnopf }
            }
            RueckmeldungsText(text: textMeldung)
        }
    }

    private var textInhalt: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: "doc.plaintext")
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(Color.bText)
                .frame(width: 50)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text("Text zum Posten").bText(18, .bold)
                Text("„\(Self.ersteZeile(werbung.videoText))“").bText(14, farbe: .bLeise).lineLimit(2)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private var kopierenKnopf: some View {
        Button("Kopieren") {
            TeilenB.kopieren(werbung.videoText)
            kurzZeigen(WerbungTexte.kopiert, in: $textMeldung)
        }
        .buttonStyle(.pilleB)
        .accessibilityLabel("Text zum Posten kopieren")
        .accessibilityIdentifier("werbung.text.kopieren")
    }

    /// Erste Zeile des Posting-Texts für die Vorschau (ohne Emojis am Ende)
    static func ersteZeile(_ text: String) -> String {
        let z = text.split(separator: "\n").first.map(String.init) ?? text
        return z.trimmingCharacters(in: .whitespaces)
    }

    /// Kasse zu: beendetes Apple-Abo (gleiche Regel wie in der Kasse) oder Zahlungskonto noch nicht freigegeben
    @ViewBuilder
    private func gesperrt(_ s: Studio) -> some View {
        if GesperrtKarte.fall(s) == .aboBeendet {
            VStack(alignment: .leading, spacing: 12) {
                Text(Texte.Kasse.aboAbgelaufenTitel).bText(19, .bold).accessibilityAddTraits(.isHeader)
                Text(Texte.Kasse.aboAbgelaufenText).bText(15, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                if app.sitzung?.istInhaber == true {
                    Button(Texte.Kasse.aboZurKasse) { app.tab = .kasse }
                        .buttonStyle(.hauptB)
                        .accessibilityIdentifier("werbung-abo-kasse")
                } else {
                    HinweisB(symbol: "person.fill", text: Texte.Kasse.aboTeamHinweis)
                }
            }
            .accessibilityIdentifier("werbung-abo-beendet")
        } else if GesperrtKarte.fall(s) == .sandbox {
            HinweisB(symbol: "testtube.2", text: Texte.Kasse.werbungTestmodus)
        } else {
            HinweisB(symbol: "clock", text: WerbungTexte.vorFreigabe)
        }
    }

    /// Studio ohne Klarna-Material: kurz sagen, warum, und was man tun kann.
    /// Klarna dauerhaft, aber im Stripe-Konto aus: ehrlicher Hinweis + (Inhaber) „Bei Stripe ansehen“.
    private var ohneKlarna: some View {
        let aus = werbung.klarnaFall == .klarnaAus
        let inhaber = app.sitzung?.istInhaber == true
        return VStack(alignment: .leading, spacing: 12) {
            Text(aus ? Texte.Konto11.klarnaAusTitel : WerbungTexte.ohneKlarnaTitel).bText(19, .bold)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            Text(aus ? (inhaber ? Texte.Konto11.klarnaAusInhaber : Texte.Konto11.klarnaAusTeam) : Texte.Konto11.ohneKlarnaText)
                .bText(15, farbe: .bLeise)
                .fixedSize(horizontal: false, vertical: true)
            if aus && inhaber && portal.studio?.stripe?.verbunden == true {
                Button { stripeOeffnen() } label: {
                    HStack {
                        Label(Texte.Mehr.stripeAnsehen, systemImage: "building.columns")
                        if stripeLaedt { ProgressView() }
                    }
                }
                .buttonStyle(.zweitB)
                .disabled(stripeLaedt)
                .accessibilityIdentifier("werbung-klarna-stripe")
                if let stripeFehler { FehlerZeile(text: stripeFehler) }
            }
            if let z = zahlseite, let url = URL(string: z) {
                zahlseiteKarte(z, url: url).padding(.top, 4)
            }
            Link(destination: StudioMehrAbschnitt.whatsappURL) {
                Label(WerbungTexte.hilfeWhatsApp, systemImage: "message")
            }
            .buttonStyle(.zweitB)
            .accessibilityHint("Öffnet WhatsApp")
        }
    }

    /// Ohne Klarna: Link zur Zahlseite zum Teilen (Instagram-Profil, WhatsApp-Status, Website)
    private func zahlseiteKarte(_ z: String, url: URL) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Deine Zahlseite").bText(17, .bold).accessibilityAddTraits(.isHeader)
            Text(z.replacingOccurrences(of: "https://", with: "")).bText(15, farbe: .bLeise)
                .lineLimit(2).truncationMode(.middle)
                .textSelection(.enabled)
            HStack(spacing: 10) {
                ShareLink(item: url) { Label("Link teilen", systemImage: "square.and.arrow.up") }
                    .buttonStyle(.hauptB)
                    .accessibilityIdentifier("werbung.zahlseite.teilen")
                Button { TeilenB.kopieren(z) } label: { Label("Kopieren", systemImage: "doc.on.doc") }
                    .buttonStyle(.zweitB)
                    .accessibilityIdentifier("werbung.zahlseite.kopieren")
            }
        }
        .padding(16)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    /// Stripe-Dashboard (nur Inhaber, Server prüft) im In-App-Safari
    private func stripeOeffnen() {
        stripeLaedt = true
        stripeFehler = nil
        Task {
            defer { stripeLaedt = false }
            do {
                SafariOeffner.oeffnen(try await APIClient.shared.stripeDashboardLink())
            } catch {
                stripeFehler = fehlerText(error)
            }
        }
    }
}

/// Reel-Karte: Video (9:16) links, rechts „Dein Reel“, Angaben, „Reel teilen“ (Hauptknopf) und „Sichern“.
/// Bei großer Schrift steht alles untereinander.
struct ReelKarteB: View {
    @Environment(WerbungStore.self) private var werbung
    @Environment(\.dynamicTypeSize) private var schrift
    @State private var arbeitet = false
    @State private var fehler: String?
    @State private var meldung: String?
    @State private var teilen: TeilenInhalt?

    private var datei: WerbeVideoDatei { werbung.video(feed: false) }
    private var videoURL: URL? { WerbungRegeln.adresse(datei.url, basis: APIClient.basisURL()) }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            let layout = schrift.isAccessibilitySize
                ? AnyLayout(VStackLayout(alignment: .leading, spacing: 16))
                : AnyLayout(HStackLayout(alignment: .top, spacing: 16))
            layout {
                if let videoURL {
                    PosterVideo(video: videoURL, poster: WerbungRegeln.adresse(datei.cover, basis: APIClient.basisURL()),
                                seitenverhaeltnis: 9.0 / 16.0, label: WerbungTexte.videoLabel)
                        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.tfBlau, lineWidth: 3))
                        .frame(maxWidth: schrift.isAccessibilitySize ? 220 : 160)
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text("Reel").bText(15, .bold, farbe: .bLeise)
                    Text("Dein Reel").bText(26, .bold).accessibilityAddTraits(.isHeader)
                    Text("Hochformat 9:16\nFür Instagram, TikTok und WhatsApp-Status")
                        .bText(15, farbe: .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 8)
                    Button { teilenVorbereiten() } label: {
                        if arbeitet { ProgressView().tint(Color.tfBlau) } else { Label("Reel teilen", systemImage: "square.and.arrow.up") }
                    }
                    .buttonStyle(.hauptB)
                    .disabled(arbeitet || videoURL == nil)
                    .accessibilityIdentifier("werbung-video-teilen")
                    Button { speichern() } label: { Label("Sichern", systemImage: "arrow.down.to.line") }
                        .buttonStyle(.zweitB)
                        .disabled(arbeitet || videoURL == nil)
                        .accessibilityLabel(Texte.AbnahmeG6.videoSpeichernLabel)
                        .accessibilityIdentifier("werbung-video-speichern")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            if let fehler { FehlerZeile(text: fehler) }
            RueckmeldungsText(text: meldung)
        }
        .sheet(item: $teilen) { TeilenSheet(dinge: $0.dinge).presentationDetents([.medium, .large]) }
    }

    private let dateiName = "werbevideo-reel.mp4"

    private func speichern() {
        guard let videoURL else { return }
        arbeitet = true
        fehler = nil
        Task {
            defer { arbeitet = false }
            do {
                let lokal = try await TeilenDateien.laden(videoURL, name: dateiName)
                try await FotoSpeicher.video(lokal)
                kurzZeigen(WerbungTexte.gespeichert, in: $meldung)
                await werbung.abhaken("werbung")
            } catch let e as FotoSpeicher.Fehler {
                fehler = FotoSpeicher.text(e)
            } catch {
                fehler = WerbungTexte.ladeFehler
            }
        }
    }

    private func teilenVorbereiten() {
        guard let videoURL else { return }
        arbeitet = true
        fehler = nil
        Task {
            defer { arbeitet = false }
            do {
                let lokal = try await TeilenDateien.laden(videoURL, name: dateiName)
                teilen = TeilenInhalt(dinge: [lokal])
            } catch {
                fehler = WerbungTexte.ladeFehler
            }
        }
    }
}

/// Kleine Vorschau eines gezeichneten Beitrags (erstes Bild) in der Reihe
struct BeitragVorschauB: View {
    let beitrag: GezeichneterBeitrag
    @State private var bild: UIImage?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Group {
                if let bild {
                    Image(uiImage: bild).resizable().scaledToFill()
                } else {
                    Color.bFlaeche
                }
            }
            .frame(width: 120, height: 150)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.tfBlau, lineWidth: 2.5))
            Text(beitrag.anzeigeFormat).bText(12, .semibold, farbe: .bLeise)
                .fixedSize(horizontal: false, vertical: true)  // große Schrift: umbrechen statt abschneiden (DS-Audit)
        }
        .frame(width: 120)
        .task(id: beitrag.stand) { bild = beitrag.bilder.first.flatMap { UIImage(data: $0) } }
    }
}

/// Kleine, aber lesbare Pflicht-Fußnote (Domenic 14.11.: klein und unauffällig, aber vorhanden)
struct KlarnaFussnote: View {
    var text: String = WerbungTexte.fussnote

    var body: some View {
        Text(text)
            .bText(12, farbe: .bLeise)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Knopf mit kurzer Rückmeldung („Kopiert“, „In Fotos gespeichert“)
struct RueckmeldungsText: View {
    let text: String?

    var body: some View {
        if let text {
            Label(text, systemImage: "checkmark.circle.fill")
                .bText(14, .semibold, farbe: .bGruen)
                .transition(.opacity)
                .accessibilityAddTraits(.updatesFrequently)
        }
    }
}

/// Text kurz zeigen und wieder ausblenden
@MainActor
func kurzZeigen(_ text: String, in ziel: Binding<String?>) {
    withAnimation { ziel.wrappedValue = text }
    UIAccessibility.post(notification: .announcement, argument: text)
    Task {
        try? await Task.sleep(for: .seconds(2))
        withAnimation { if ziel.wrappedValue == text { ziel.wrappedValue = nil } }
    }
}

/// Zwei Knöpfe nebeneinander, gleich breit. Passt eine Beschriftung nicht in eine Zeile (große Schrift, langer Text),
/// stehen beide untereinander in voller Breite. So bricht nie ein Knopf mitten im Text um.
struct KnopfReihe<Inhalt: View>: View {
    @ViewBuilder var inhalt: Inhalt

    var body: some View {
        GleichBreitOderUntereinander(abstand: 10) { inhalt }
    }
}

/// Layout: nebeneinander mit gleicher Breite, wenn jede Beschriftung in ihre Hälfte passt, sonst untereinander
struct GleichBreitOderUntereinander: Layout {
    var abstand: CGFloat = 10

    private func nebeneinander(_ breite: CGFloat?, _ teile: Subviews) -> Bool {
        guard let breite, !teile.isEmpty else { return false }
        let n = CGFloat(teile.count)
        let je = (breite - abstand * (n - 1)) / n
        return teile.allSatisfy { $0.sizeThatFits(.unspecified).width <= je + 0.5 }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let breite = proposal.width
        if nebeneinander(breite, subviews) {
            let n = CGFloat(subviews.count)
            let je = (breite! - abstand * (n - 1)) / n
            let hoehe = subviews.map { $0.sizeThatFits(ProposedViewSize(width: je, height: nil)).height }.max() ?? 0
            return CGSize(width: breite!, height: hoehe)
        }
        let w = breite ?? subviews.map { $0.sizeThatFits(.unspecified).width }.max() ?? 0
        let hoehen = subviews.map { $0.sizeThatFits(ProposedViewSize(width: w, height: nil)).height }
        return CGSize(width: w, height: hoehen.reduce(0, +) + abstand * CGFloat(max(subviews.count - 1, 0)))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        if nebeneinander(bounds.width, subviews) {
            let n = CGFloat(subviews.count)
            let je = (bounds.width - abstand * (n - 1)) / n
            var x = bounds.minX
            for t in subviews {
                t.place(at: CGPoint(x: x, y: bounds.minY), proposal: ProposedViewSize(width: je, height: bounds.height))
                x += je + abstand
            }
        } else {
            var y = bounds.minY
            for t in subviews {
                let h = t.sizeThatFits(ProposedViewSize(width: bounds.width, height: nil)).height
                t.place(at: CGPoint(x: bounds.minX, y: y), proposal: ProposedViewSize(width: bounds.width, height: h))
                y += h + abstand
            }
        }
    }
}

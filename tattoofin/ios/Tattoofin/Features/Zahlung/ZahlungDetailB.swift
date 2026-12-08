import SwiftUI

extension LinkAntwort: Identifiable {
    var id: String { link }
}

/// 05 Zahlung im Detail: Betrag mit Trinkgeld, Beleg teilen, Geld zurückgeben. Bei offenen Links: senden, erinnern, stornieren.
struct ZahlungDetailB: View {
    let zahlungId: String
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal

    @State private var zahlung: Zahlung?
    @State private var link: String?
    @State private var teilText: String?
    @State private var fehler: String?
    @State private var linkBlatt: ZahlungErstellt?
    @State private var erinnern: HeuteAntwort.Offen?
    @State private var zurueckOffen = false
    @State private var stornoFrage = false
    @State private var bestaetigung: LinkAntwort?
    @State private var laedtBestaetigung = false

    private var istInhaber: Bool { app.sitzung?.istInhaber ?? false }

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel(zahlung?.istGutschein == true ? "Gutschein" : "Zahlung")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            if let z = zahlung ?? portal.zahlungen.first(where: { $0.id == zahlungId }) {
                inhalt(z)
            } else if let fehler {
                FehlerZeile(text: fehler)
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 200)
            }
        }
        .refreshable { await laden() }
        .task { await laden() }
        .sheet(item: $linkBlatt) { ZahlungslinkSheet(erstellt: $0) }
        .sheet(item: $erinnern) { o in ErinnernBlatt(offen: o) { HeuteStore.shared.erinnert(o.id) } }
        .sheet(isPresented: $zurueckOffen) {
            if let z = zahlung {
                GeldZurueckBlatt(zahlung: z) { neu in
                    zahlung = neu
                    portal.aktualisieren(neu)
                    Task { await HeuteStore.shared.laden(portal: portal) }
                }
            }
        }
        .sheet(item: $bestaetigung) { b in BestaetigungSheet(antwort: b, betragCent: zahlung?.betragCent ?? 0) }
        .alert(Texte.Zahlung.stornoFrage, isPresented: $stornoFrage) {
            Button(Texte.Zahlung.stornoJa, role: .destructive) { stornieren() }
            Button(Texte.Allgemein.abbrechen, role: .cancel) {}
        } message: { Text(Texte.Zahlung.stornoText) }
    }

    @ViewBuilder private func inhalt(_ z: Zahlung) -> some View {
        let trinkgeld = z.trinkgeldCent ?? 0
        let name = z.kunde?.leerAlsNil ?? (z.istGutschein ? (z.gutschein?.empfaenger?.leerAlsNil ?? "Gutschein") : "Ohne Namen")
        ListenZeileB(name: name, unter: ([DatumB.kurz(z.bezahltAm ?? z.createdAt), z.istGutschein ? "Gutschein" : z.artText] as [String?]).verbunden()) {
            Abzeichen(zahlung: z)
        }
        .padding(.top, 12)

        BetragB(cent: z.betragCent + trinkgeld)
            .padding(.top, 14)
            .accessibilityIdentifier("detail.betrag")

        VStack(spacing: 0) {
            WertZeileB(titel: z.istGutschein ? "Gutschein" : (z.beschreibung?.leerAlsNil ?? "Tattoo"), wert: Euro.text(z.betragCent))
            LinieB()
            if trinkgeld > 0 {
                WertZeileB(titel: "Trinkgeld vom Kunden", wert: Euro.text(trinkgeld))
                LinieB()
            }
            if let r = z.restImStudioCent ?? z.gesamtpreisCent.map({ $0 - z.betragCent }), r > 0 {
                WertZeileB(titel: "Rest im Studio", wert: Euro.text(r))
                LinieB()
            }
            if let e = z.erstattetCent, e > 0 {
                WertZeileB(titel: "Zurückgegeben", wert: "− \(Euro.text(e))")
                LinieB()
            }
            WertZeileB(titel: z.istBezahlt || z.status == "erstattet" ? "Bezahlt" : "Betrag", wert: Euro.text(max(0, z.betragCent + trinkgeld - (z.erstattetCent ?? 0))), betont: true)
        }
        .padding(.top, 16)
        .overlay(alignment: .top) { LinieB().padding(.top, 16) }

        VStack(spacing: 0) {
            if let za = z.quelle == "tap_to_pay" ? "Tap to Pay" : z.zahlartAnzeige, z.istBezahlt || z.status == "erstattet" {
                WertZeileB(titel: "Bezahlt mit", wert: za)
            }
            if let d = DatumB.kurz(z.createdAt) { WertZeileB(titel: z.quelle == "tap_to_pay" ? "Kassiert" : "Zahlungslink erstellt", wert: d) }
            if let d = Datum.tag(z.verfuegbarAb), z.istBezahlt { WertZeileB(titel: Texte.Detail.verfuegbarAb, wert: d) }
            if let s = z.sitzungen?.leerAlsNil { WertZeileB(titel: Texte.Detail.sitzungen, wert: s) }
            if let e = z.email?.leerAlsNil { WertZeileB(titel: "E-Mail", wert: e) }
            if let g = z.erstattungGrund, let grund = RueckgabeGrund(rawValue: g) { WertZeileB(titel: "Grund der Rückgabe", wert: grund.text) }
            if let d = DatumB.kurz(z.erinnertAm), z.istOffen { WertZeileB(titel: "Erinnert", wert: d) }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 2)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .padding(.top, 14)

        if z.istOffen { offenAktionen(z) }
        if z.istBezahlt || (z.status == "erstattet" && (z.erstattetCent ?? 0) < z.betragCent + trinkgeld) { bezahltAktionen(z) }
        if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }
    }

    @ViewBuilder private func offenAktionen(_ z: Zahlung) -> some View {
        if let link {
            Button {
                linkBlatt = ZahlungErstellt(zahlung: z, link: link, whatsappText: teilText,
                                            hinweis: z.nurKarte == true ? KlarnaTexte.gutscheinHinweis : nil)
            } label: { Label("Link senden", systemImage: "paperplane.fill") }
            .buttonStyle(.hauptB)
            .padding(.top, 18)
            .accessibilityIdentifier("detail.linkSenden")
            HStack(spacing: 10) {
                Button {
                    erinnern = .init(id: z.id, kunde: z.kunde, art: z.art, betragCent: z.betragCent, gesamtpreisCent: z.gesamtpreisCent,
                                     createdAt: z.createdAt, erinnertAm: z.erinnertAm)
                } label: { Label("Erinnern", systemImage: "paperplane") }
                .buttonStyle(.zweitB)
                Button(role: .destructive) { stornoFrage = true } label: { Label(Texte.Zahlung.stornieren, systemImage: "xmark.circle") }
                    .buttonStyle(ZweitKnopfB(farbe: .bRot))
            }
            .padding(.top, 10)
        }
    }

    @ViewBuilder private func bezahltAktionen(_ z: Zahlung) -> some View {
        let rest = z.betragCent + (z.trinkgeldCent ?? 0) - (z.erstattetCent ?? 0)
        HStack(spacing: 10) {
            if !z.istGutschein { NachweisKnopf(zahlungId: z.id, titel: "Beleg teilen").buttonStyle(ZweitKnopfB(hoehe: 52)) }
            if istInhaber && rest > 0 && !z.istGutschein {
                Button { zurueckOffen = true } label: { Label("Geld zurückgeben", systemImage: "arrow.uturn.backward") }
                    .buttonStyle(ZweitKnopfB(hoehe: 52, betont: true))
                    .accessibilityIdentifier("detail.zurueck")
            }
        }
        .padding(.top, 18)
        if istInhaber && rest > 0 && !z.istGutschein {
            Text("Ganz oder nur ein Teil. Das Geld geht zurück \(z.zahlart == "klarna" ? "über Klarna" : "auf die Karte") von \(ErinnernText.vorname(z.kunde) ?? "deinem Kunden").")
                .bText(12.5, farbe: .bLeise).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 8)
        } else if !istInhaber && rest > 0 && !z.istGutschein {
            Text("Geld zurückgeben kann nur der Inhaber des Studios.").bText(12.5, farbe: .bLeise)
                .multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 8)
        }
        if !z.istGutschein && z.istBezahlt {
            Button {
                leistungsbestaetigung()
            } label: {
                HStack {
                    Label(Texte.Detail.leistung, systemImage: "checkmark.seal")
                    if laedtBestaetigung { ProgressView() }
                }
            }
            .buttonStyle(.plain)
            .bText(15, .semibold)
            .frame(maxWidth: .infinity, minHeight: 44)
            .padding(.top, 6)
            .disabled(laedtBestaetigung)
        }
    }

    private func laden() async {
        do {
            let a = try await APIClient.shared.zahlung(zahlungId)
            zahlung = a.zahlung
            link = a.link
            teilText = a.whatsappText
            fehler = nil
            portal.aktualisieren(a.zahlung)
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func stornieren() {
        Task {
            do {
                let z = try await APIClient.shared.stornieren(zahlungId)
                zahlung = z
                portal.aktualisieren(z)
            } catch { fehler = fehlerText(error) }
        }
    }

    private func leistungsbestaetigung() {
        laedtBestaetigung = true
        fehler = nil
        Task {
            defer { laedtBestaetigung = false }
            do { bestaetigung = try await APIClient.shared.leistungsbestaetigung(zahlungId) } catch { fehler = fehlerText(error) }
        }
    }
}

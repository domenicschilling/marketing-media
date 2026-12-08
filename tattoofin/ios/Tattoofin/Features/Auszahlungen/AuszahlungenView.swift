import SwiftUI

/// Auszahlungen (Gestaltung B): Saldo von Stripe (verfügbar / bald verfügbar) und Auszahlungen aufs Bankkonto.
/// Darunter der Weg zum Stripe-Stand (drei Punkte, Einrichtung). Erreichbar aus Heute („Nächste Auszahlung“) und Konto.
struct AuszahlungenView: View {
    @Environment(AppState.self) private var app
    @State private var antwort: AuszahlungenAntwort?
    @State private var liste: [Auszahlung] = []
    @State private var fehler: String?
    @State private var laedtMehr = false

    var body: some View {
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Auszahlungen")
        } rechts: {
            KontoKnopf()
        } inhalt: {
            inhalt
        }
        .refreshable { await laden() }
        .task { await laden() }
    }

    @ViewBuilder private var inhalt: some View {
        if let a = antwort {
            if a.konto?.verbunden == false {
                Text(Texte.Auszahlungen.keinKontoTitel).bText(19, .bold).accessibilityAddTraits(.isHeader)
                Text(a.hinweis ?? Texte.Auszahlungen.keinKonto).bText(15, farbe: .bLeise).padding(.top, 4)
            } else {
                if let s = a.saldo { SaldoKarte(saldo: s) }
                if a.konto?.auszahlungenAktiv == false {
                    HinweisB(symbol: "exclamationmark.triangle", text: Texte.Auszahlungen.nichtAktiv).padding(.top, 12)
                }
                UeberB(Texte.Auszahlungen.listeTitel, groesse: 18).padding(.top, 18)
                if liste.isEmpty {
                    Text(a.hinweis ?? Texte.Auszahlungen.leer).bText(15, farbe: .bLeise)
                }
                VStack(spacing: 0) {
                    ForEach(liste) { z in
                        LinieB()
                        AuszahlungZeile(auszahlung: z).padding(.vertical, 10)
                    }
                }
                if a.weitere == true {
                    Button {
                        Task { await mehrLaden() }
                    } label: {
                        HStack {
                            Text(Texte.Auszahlungen.mehr)
                            if laedtMehr { ProgressView() }
                        }
                    }
                    .buttonStyle(.zweitB)
                    .disabled(laedtMehr)
                    .padding(.top, 10)
                }
                // Wann kommt mein Geld? Nur, solange noch keine Auszahlung angekommen ist
                if !liste.contains(where: { $0.status == "paid" }) {
                    Text(Texte.Kasse11.ersteAuszahlung).bText(13, farbe: .bLeise)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                }
            }
            if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }
        } else if let fehler {
            FehlerZeile(text: fehler)
            Button(Texte.Allgemein.nochmal) { Task { await laden() } }.buttonStyle(.zweitB).padding(.top, 10)
        } else {
            ProgressView().frame(maxWidth: .infinity, minHeight: 160)
        }

        LinieB().padding(.top, 20)
        NavigationLink { StripeStatusView() } label: {
            KontoZeileB(symbol: "checkmark.seal", titel: "Stripe-Konto", unter: "Stand und Einrichtung") { Pfeil() }
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("auszahlungen.stripe")
        LinieB()
    }

    private func laden() async {
        do {
            let a = try await APIClient.shared.auszahlungen()
            antwort = a
            liste = a.auszahlungen
            fehler = nil
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func mehrLaden() async {
        guard let nach = antwort?.nach ?? liste.last?.id else { return }
        laedtMehr = true
        defer { laedtMehr = false }
        do {
            let a = try await APIClient.shared.auszahlungen(nach: nach)
            liste += a.auszahlungen.filter { neu in !liste.contains { $0.id == neu.id } }
            antwort?.weitere = a.weitere
            antwort?.nach = a.nach
        } catch {
            fehler = fehlerText(error)
        }
    }
}

struct SaldoKarte: View {
    let saldo: Saldo
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        // Bedienungshilfe-Größen: Werte untereinander mit waagerechter Linie (sonst brechen „Verfügbar“ und die Beträge mitten im Wort)
        let gross = schrift.isAccessibilitySize
        // Oben bündig: beide Beträge auf einer Linie, auch wenn eine Beschriftung zweizeilig ist
        let layout = gross ? AnyLayout(VStackLayout(spacing: 12)) : AnyLayout(HStackLayout(alignment: .top, spacing: 0))
        layout {
            spalte(Texte.Auszahlungen.verfuegbar, saldo.verfuegbarCent)
            if gross {
                Rectangle().fill(Color.tfBlau.opacity(0.25)).frame(height: 1).padding(.horizontal, 16)
            } else {
                Rectangle().fill(Color.tfBlau.opacity(0.25)).frame(width: 1).padding(.vertical, 6)
            }
            spalte(Texte.Auszahlungen.unterwegs, saldo.unterwegsCent)
        }
        .padding(.vertical, 16)
        .background(Color.tfGelb, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.tfBlau, lineWidth: 2))
    }

    private func spalte(_ titel: String, _ cent: Int) -> some View {
        VStack(spacing: 4) {
            BetragB(cent: cent, groesse: 28, farbe: .tfBlau)
            Text(titel)
                .font(.system(.subheadline, weight: .semibold))
                .foregroundStyle(Color.tfBlau)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 8)
        .accessibilityElement(children: .combine)
    }
}

struct AuszahlungZeile: View {
    let auszahlung: Auszahlung
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        // Bedienungshilfe-Größen: Status unter die Angaben statt daneben (wie GutscheinZeile)
        let gross = schrift.isAccessibilitySize
        let layout = gross ? AnyLayout(VStackLayout(alignment: .leading, spacing: 6)) : AnyLayout(HStackLayout(alignment: .top))
        layout {
            VStack(alignment: .leading, spacing: 3) {
                Text(Euro.text(auszahlung.betragCent))
                    .bText(17, .bold)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                // Fehlgeschlagene/abgebrochene Auszahlungen kommen nicht an → kein Ankunftsdatum
                if !["failed", "canceled"].contains(auszahlung.status), let d = Datum.tag(auszahlung.ankunftAm) {
                    Text(auszahlung.status == "paid" ? Texte.Auszahlungen.angekommenAm(d) : (schrift.isAccessibilitySize ? Texte.Auszahlungen.ankunftKurz(d) : Texte.Auszahlungen.ankunftAm(d)))
                        .bText(14, farbe: .bLeise)
                }
                if let b = auszahlung.bank, b.name != nil || b.endet != nil {
                    Text([b.name, b.endet.map { "••\($0)" }].compactMap { $0 }.joined(separator: " "))
                        .bText(12.5, farbe: .bLeise)
                        .accessibilityLabel(Texte.Auszahlungen.bankLabel(b.name, b.endet))
                }
                if let f = auszahlung.fehler?.leerAlsNil {
                    Text(f).bText(14, .medium, farbe: .bRot)
                }
            }
            if !gross { Spacer() }
            StatusChip(auszahlung: auszahlung)
        }
        .accessibilityElement(children: .combine)
    }
}

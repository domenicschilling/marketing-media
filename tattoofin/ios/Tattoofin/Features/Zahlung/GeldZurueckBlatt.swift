import LocalAuthentication
import SwiftUI

/// 10 Geld zurückgeben: alles oder ein Teil, Grund wählen, mit Face ID bestätigen. Nur Inhaber (Server prüft das auch).
struct GeldZurueckBlatt: View {
    let zahlung: Zahlung
    let fertig: (Zahlung) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var alles = true
    @State private var teil = BetragEingabe()
    @State private var grund: RueckgabeGrund?
    @State private var sendet = false
    @State private var fehler: String?
    @State private var erledigt: Zahlung?

    /// Was noch zurückgegeben werden kann (inkl. Trinkgeld)
    private var maxCent: Int { max(0, zahlung.betragCent + (zahlung.trinkgeldCent ?? 0) - (zahlung.erstattetCent ?? 0)) }
    private var cent: Int { alles ? maxCent : (teil.cent ?? 0) }
    private var gueltig: Bool { cent > 0 && cent <= maxCent && grund != nil && !sendet }
    private var vorname: String { ErinnernText.vorname(zahlung.kunde) ?? "deinem Kunden" }
    private var klarna: Bool { zahlung.zahlart == "klarna" }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                BlattKopfB(titel: "Geld zurückgeben",
                           unter: (["An \(zahlung.kunde?.leerAlsNil ?? "Kunde")", zahlung.zahlartAnzeige.map { "bezahlt mit \($0)" }] as [String?]).verbunden()) {
                    dismiss()
                }
                .padding(.top, 18)

                if let erledigt { erfolg(erledigt) } else { formular }
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 16)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .interactiveDismissDisabled(sendet)
    }

    @ViewBuilder private var formular: some View {
        SegmentB(auswahl: $alles, optionen: [(true, "Alles", nil), (false, "Nur einen Teil", nil)], kennung: "zurueck.art")
            .padding(.top, 16)
        BetragB(cent: cent, groesse: 50)
            .frame(maxWidth: .infinity)
            .padding(.top, 16)
            .accessibilityIdentifier("zurueck.betrag")
        Text(aufteilung).bText(13, farbe: cent > maxCent ? .bRot : .bLeise).frame(maxWidth: .infinity).padding(.top, 6)
        if !alles {
            Ziffernblock(eingabe: $teil, tastenHoehe: 46).padding(.top, 10)
        }

        Text("Warum?").bText(15, .bold).padding(.top, 16).accessibilityAddTraits(.isHeader)
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible(), spacing: 8)], spacing: 8) {
            ForEach(RueckgabeGrund.allCases, id: \.self) { g in
                let an = grund == g
                Button { grund = g } label: {
                    HStack(spacing: 5) {
                        if an { Image(systemName: "checkmark.circle.fill").accessibilityHidden(true) }
                        Text(g.text).lineLimit(2).minimumScaleFactor(0.85)
                    }
                    .bText(14, .semibold, farbe: an ? .bDunkelText : .bText)
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .padding(.horizontal, 6)
                    .background(an ? Color.bDunkel : Color.bBlatt, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Color.bRand, lineWidth: 1.5))
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(an ? .isSelected : [])
                .accessibilityIdentifier("zurueck.grund.\(g.rawValue)")
            }
        }
        .padding(.top, 8)

        HinweisB(symbol: "clock",
                 text: klarna ? "Das Geld geht über Klarna an \(vorname) zurück. Klarna rechnet es mit \(vorname) ab."
                              : "Das Geld geht zurück auf die Karte von \(vorname). Das dauert meist 5 bis 10 Werktage.")
            .padding(.top, 14)

        if let fehler { FehlerZeile(text: fehler).padding(.top, 10) }

        Button(action: bestaetigen) {
            if sendet { ProgressView().tint(Color.tfBlau) } else { Label("\(Euro.text(cent)) zurückgeben", systemImage: "faceid") }
        }
        .buttonStyle(.hauptB)
        .disabled(!gueltig)
        .padding(.top, 16)
        .accessibilityIdentifier("zurueck.bestaetigen")
        Text("Du bestätigst mit Face ID.").bText(12.5, farbe: .bLeise).frame(maxWidth: .infinity).padding(.top, 8)
    }

    private var aufteilung: String {
        if !alles {
            return cent > maxCent ? "Höchstens \(Euro.text(maxCent))" : "Von \(Euro.text(maxCent))"
        }
        let tg = zahlung.trinkgeldCent ?? 0
        if tg > 0 && (zahlung.erstattetCent ?? 0) == 0 {
            return "\(zahlung.istGutschein ? "Gutschein" : "Tattoo") \(Euro.text(zahlung.betragCent)) + Trinkgeld \(Euro.text(tg))"
        }
        return (zahlung.erstattetCent ?? 0) > 0 ? "Rest nach der letzten Rückgabe" : "Der ganze Betrag"
    }

    private func erfolg(_ z: Zahlung) -> some View {
        VStack(spacing: 12) {
            Image(systemName: "checkmark.circle.fill").font(.system(size: 72)).foregroundStyle(Color.bGruen).accessibilityHidden(true)
            Text("\(Euro.text(cent)) gehen zurück an \(vorname).").bText(18, .bold).multilineTextAlignment(.center)
            Text(klarna ? "Klarna kümmert sich um den Rest." : "Auf der Karte ist das Geld meist nach 5 bis 10 Werktagen.")
                .bText(14, farbe: .bLeise).multilineTextAlignment(.center)
            Button("Fertig") { dismiss() }.buttonStyle(.hauptB).padding(.top, 8)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 30)
        .accessibilityIdentifier("zurueck.erledigt")
    }

    private func bestaetigen() {
        guard let grund else { return }
        sendet = true
        fehler = nil
        Task {
            defer { sendet = false }
            guard await Self.faceID(grund: "\(Euro.text(cent)) an \(vorname) zurückgeben") else { return }
            do {
                let z = try await APIClient.shared.zurueckgeben(zahlung.id, cent: cent, grund: grund)
                erledigt = z
                fertig(z)
            } catch {
                fehler = fehlerText(error)
            }
        }
    }

    /// Face ID, Touch ID oder Code des iPhones. Im Simulator ohne Einrichtung: durchlassen (nur DEBUG).
    static func faceID(grund: String) async -> Bool {
        let ctx = LAContext()
        var e: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else {
            #if DEBUG
            return true
            #else
            return false
            #endif
        }
        return (try? await ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: grund)) ?? false  // ds-ok: abgebrochen = nicht bestätigt
    }
}

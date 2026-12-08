import SwiftUI

/// Einlösen eines teilbaren Gutscheins: Betrag (leer = alles, nicht mehr als der Rest) und Notiz.
/// Nur, wenn der Server Teil-Einlösung kann (gutschein.teilbar == true). Sonst bleibt die Frage „Gutschein einlösen?“ (ganz).
struct TeilEinloesenBlatt: View {
    let rest: Int
    let abgelaufen: Bool
    let einloesen: (TeilEinloesung, String?) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var betrag = ""
    @State private var notiz = ""
    @State private var gezeigt = false
    @FocusState private var betragFokus: Bool

    private var pruefung: Result<TeilEinloesung, TeilEinloesung.Fehler> { TeilEinloesung.pruefen(betrag, rest: rest) }

    private var fehlerText: String? {
        guard case let .failure(f) = pruefung else { return nil }
        switch f {
        case .ungueltig: return Texte.GutscheinWert.fehlerUngueltig
        case .null: return Texte.GutscheinWert.fehlerNull
        case let .zuViel(r): return Texte.GutscheinWert.fehlerZuViel(r)
        }
    }

    private var knopfText: String {
        if case let .success(.betrag(c)) = pruefung { return Texte.GutscheinWert.betragEinloesen(c) }
        return Texte.GutscheinWert.allesEinloesen(rest)
    }

    var body: some View {
        BlattB(titel: Texte.GutscheinWert.blattTitel, schliessen: { dismiss() }) {
            Text(Texte.GutscheinWert.noch(rest)).bText(20, .bold).fixedSize(horizontal: false, vertical: true)
            if abgelaufen {
                HinweisB(symbol: "calendar.badge.exclamationmark", text: Texte.Gutscheine.abgelaufenHinweis).padding(.top, 10)
            }
            VStack(alignment: .leading, spacing: 5) {
                FeldTitelB(Texte.GutscheinWert.betrag)
                TextField(Texte.GutscheinWert.betrag, text: $betrag, prompt: bPlatzhalter(Texte.GutscheinWert.betrag))
                    .keyboardType(.decimalPad)
                    .focused($betragFokus)
                    .feldB(fehler: fehlerText != nil && (gezeigt || !betrag.isEmpty), groesse: 18, gewicht: .semibold)
                    .accessibilityLabel(Texte.GutscheinWert.betrag)
                    .accessibilityIdentifier("gutschein-teilbetrag")
                AbsatzB(Texte.GutscheinWert.betragHinweis, groesse: 13)
            }
            .padding(.top, 16)
            VStack(alignment: .leading, spacing: 5) {
                FeldTitelB(Texte.Gutscheine.notizOptional)
                TextField(Texte.Gutscheine.notizOptional, text: $notiz, prompt: bPlatzhalter(Texte.Gutscheine.notizOptional))
                    .feldB()
                    .accessibilityLabel(Texte.Gutscheine.notizOptional)
            }
            .padding(.top, 14)
            if let fehlerText, gezeigt || !betrag.isEmpty {
                FehlerZeile(text: fehlerText).padding(.top, 10)
            }
        } unten: {
            Button {
                gezeigt = true
                guard case let .success(auswahl) = pruefung else { return }
                betragFokus = false
                einloesen(auswahl, notiz.leerAlsNil)
            } label: {
                Text(knopfText)
            }
            .buttonStyle(.hauptB)
            .disabled(fehlerText != nil)
            .accessibilityIdentifier("gutschein-teil-einloesen")
        }
        .presentationDetents([.large])
    }
}

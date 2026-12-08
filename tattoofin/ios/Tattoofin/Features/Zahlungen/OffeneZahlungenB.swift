import SwiftUI

/// 07 Offene Zahlungen: älteste zuerst, je Zeile ein „Erinnern“-Knopf. Keine automatischen Erinnerungen.
struct OffeneZahlungenB: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @State private var store = HeuteStore.shared
    @State private var erinnern: HeuteAntwort.Offen?

    var body: some View {
        let d = store.daten
        let offen = d?.offen ?? []
        GelbSeite(zurueck: { app.zurueck() }) {
            SeitenTitel("Offen")
        } rechts: {
            KontoKnopf()
        } kopf: {
            VStack(alignment: .leading, spacing: 5) {
                Text("Noch nicht bezahlt").bText(14, .semibold, farbe: .bKopfText)
                BetragB(cent: d?.offenCent ?? 0, groesse: 46, farbe: .bKopfText)
                if let erst = offen.first, let t = Datum.parse(erst.createdAt) {
                    Text("\(offen.count == 1 ? "1 Zahlungslink" : "\(offen.count) Zahlungslinks") · der älteste von \(DatumB.tagKurz(t))")
                        .bText(14, .medium, farbe: .bKopfText)
                }
            }
            .padding(.top, 10)
        } inhalt: {
            if offen.isEmpty {
                Text(d == nil ? "Lädt …" : "Alles bezahlt. Keine offenen Zahlungen.").bText(16, .semibold)
                    .frame(maxWidth: .infinity, minHeight: 140)
            } else {
                GruppeB("Älteste zuerst").padding(.bottom, 4)
                ForEach(Array(offen.enumerated()), id: \.element.id) { i, o in
                    OffenZeile(offen: o, erinnern: { erinnern = o }, oeffnen: { app.oeffnen(.zahlung(o.id)) },
                               istAeltester: i == 0)
                    LinieB()
                }
                Text("Tattoofin schreibt deinen Kunden nie von selbst. Du entscheidest, wann.")
                    .bText(12.5, farbe: .bLeise).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 14)
            }
        }
        .refreshable { await store.laden(portal: portal) }
        .task { await store.laden(portal: portal) }
        .sheet(item: $erinnern) { o in ErinnernBlatt(offen: o) { store.erinnert(o.id) } }
    }
}

import SwiftUI

/// Auf „Heute“: „Einrichtung 4/7 ›“, solange die Checkliste nicht fertig ist, und „So geht's“. Öffnet die Checkliste als Blatt.
struct EinrichtungZeileB: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(WerbungStore.self) private var werbung
    @State private var blatt: StartBlatt?

    var body: some View {
        let punkte = portal.studio.flatMap { s in
            werbung.punkte(studio: s, hatZahlungen: !portal.zahlungen.isEmpty, istInhaber: app.sitzung?.istInhaber == true)
        }
        let fertig = punkte?.filter(\.ok).count ?? 0
        Group {
            if let punkte, fertig < punkte.count {
                Button { blatt = .checkliste } label: {
                    HStack(spacing: 11) {
                        ZStack {
                            Circle().stroke(Color.bLinie, lineWidth: 3)
                            Circle().trim(from: 0, to: CGFloat(fertig) / CGFloat(max(punkte.count, 1)))
                                .stroke(Color.bGruen, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                                .rotationEffect(.degrees(-90))
                        }
                        .frame(width: 24, height: 24)
                        .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Einrichtung \(fertig) von \(punkte.count)").bText(14.5, .bold)
                            Text("Noch ein paar Schritte, dann läuft alles.").bText(12.5, farbe: .bLeise)
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).foregroundStyle(Color.bLeise)
                    }
                    .padding(.vertical, 10)
                    .frame(minHeight: 58)
                    .kastenB()
                    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.bGelb, lineWidth: 2))
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("heute.einrichtung")
                .padding(.top, 14)
            }
        }
        .task(id: portal.geladenAm) { await werbung.laden() }
        .sheet(item: $blatt, onDismiss: { Task { await werbung.laden(immer: true) } }) { b in
            Group {
                switch b {
                case .soGehts:
                    NavigationStack { SoGehtsView() }
                case .checkliste:
                    ChecklistenBlatt { _ in
                        blatt = nil
                        app.tab = .werbung
                    }
                }
            }
            .environment(werbung)
            .environment(app)
            .environment(portal)
        }
    }
}

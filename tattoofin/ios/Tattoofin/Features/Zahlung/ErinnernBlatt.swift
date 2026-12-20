import SwiftUI

/// 08 Erinnern: Text ansehen, ändern, selbst per WhatsApp oder SMS senden. Tattoofin schreibt Kunden nie selbst
/// und erinnert nie automatisch (Domenic 03.12.).
struct ErinnernBlatt: View {
    let offen: HeuteAntwort.Offen
    var gesendet: () -> Void = {}

    @Environment(\.dismiss) private var dismiss
    @Environment(PortalStore.self) private var portal
    @State private var text = ""
    @State private var link: String?
    @State private var bearbeiten = false
    @State private var fehler: String?
    @FocusState private var fokus: Bool

    private var vorname: String { ErinnernText.vorname(offen.kunde) ?? "Kunde" }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BlattKopfB(titel: "\(vorname) erinnern",
                       unter: [Euro.text(offen.betragCent), DatumB.seit(offen.createdAt).map { "offen \($0)" }].compactMap { $0 }.joined(separator: " · ")) {
                dismiss()
            }
            .padding(.top, 18)

            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Group {
                        if link == nil && fehler == nil {
                            ProgressView().frame(maxWidth: .infinity, minHeight: 140)
                        } else if bearbeiten {
                            TextEditor(text: $text)
                                .focused($fokus)
                                .scrollContentBackground(.hidden)
                                .frame(minHeight: 170)
                                .bText(14.5)
                        } else {
                            Text(text).bText(14.5).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .padding(14)
                    .background(Color.bGelbHell, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    // Unter dem Text, damit der Knopf den Link nie verdeckt
                    if link != nil {
                        Button {
                            bearbeiten.toggle()
                            fokus = bearbeiten
                        } label: {
                            Label(bearbeiten ? "Fertig" : "Text ändern", systemImage: bearbeiten ? "checkmark" : "pencil")
                        }
                        .buttonStyle(.pilleB)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .accessibilityIdentifier("erinnern.textAendern")
                    }
                    if let fehler { Text(fehler).bText(13, farbe: .bRot) }
                }
                .padding(.top, 16)
            }

            VStack(spacing: 10) {
                Button {
                    Task { if await TeilenB.whatsapp(text) { fertig() } else { fehler = "WhatsApp ist auf diesem \(DiesesGeraet.name) nicht da. Nimm SMS oder Kopieren." } }
                } label: { Label("Per WhatsApp senden", systemImage: "paperplane.fill") }
                .buttonStyle(.hauptB)
                .disabled(link == nil)
                .accessibilityIdentifier("erinnern.whatsapp")
                HStack(spacing: 10) {
                    Button { Task { if await TeilenB.sms(text) { fertig() } } } label: { Label("SMS", systemImage: "message") }
                        .buttonStyle(.zweitB).disabled(link == nil)
                    Button { TeilenB.kopieren(text); fertig(schliessen: false) } label: { Label("Kopieren", systemImage: "doc.on.doc") }
                        .buttonStyle(.zweitB).disabled(link == nil)
                        .accessibilityIdentifier("erinnern.kopieren")
                }
                Text("Du sendest selbst. Der Link bleibt derselbe.").bText(12.5, farbe: .bLeise).frame(maxWidth: .infinity)
            }
            .padding(.bottom, 8)
        }
        .padding(.horizontal, 20)
        .background(Color.bBlatt)
        .presentationDetents([.large, .fraction(0.72)])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(28)
        .task { await laden() }
    }

    private func laden() async {
        do {
            let z = try await APIClient.shared.zahlung(offen.id)
            guard let l = z.link else { fehler = "Für diese Zahlung gibt es keinen offenen Link mehr."; return }
            link = l
            text = ErinnernText.text(vorname: ErinnernText.vorname(offen.kunde), studio: portal.studio?.name ?? "deinem Studio",
                                     betragCent: offen.betragCent, link: l, klarna: portal.studio?.stripe?.klarnaAktiv ?? false)
        } catch {
            fehler = fehlerText(error)
        }
    }

    private func fertig(schliessen: Bool = true) {
        gesendet()
        Task { try? await APIClient.shared.erinnertMerken(offen.id) }  // ds-ok: nur Vermerk „erinnert am“, Senden hat schon geklappt
        if schliessen { dismiss() }
    }
}

import SwiftUI


/// QR für die Leistungsbestätigung (Kunde bestätigt nach dem Termin)
struct BestaetigungSheet: View {
    let antwort: LinkAntwort
    let betragCent: Int
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    Text(Texte.Detail.leistungText)
                        .font(.dm(.body))
                        .foregroundStyle(Color.tfTinte)
                        .multilineTextAlignment(.center)
                    QRCodeView(inhalt: antwort.link, beschreibung: Texte.Detail.leistungQRLabel)
                        .frame(maxWidth: 360)
                    ShareLink(item: antwort.whatsappText ?? antwort.link) {
                        Label(Texte.Zahlung.teilen, systemImage: "square.and.arrow.up")
                    }
                    .buttonStyle(.haupt)
                }
                .padding(20)
            }
            .tfHintergrund()
            .navigationTitle(Texte.Detail.leistung)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button(Texte.Allgemein.fertig) { dismiss() }.dynamicTypeSize(...DynamicTypeSize.xxxLarge) }
            }
        }
        .qrAnzeige()
    }
}

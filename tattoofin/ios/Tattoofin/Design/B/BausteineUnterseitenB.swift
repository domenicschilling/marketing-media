import SwiftUI

// Bausteine für die Unterseiten in Gestaltung B (Konto, Dein Studio, Gutschein, Anmeldung, Registrierung).
// Ergänzt BausteineB.swift; alle Größen wachsen mit der Schrift (bText nutzt UIFontMetrics).

// MARK: - Eingabefelder

/// Beschriftung über einem Eingabefeld
struct FeldTitelB: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).bText(14, .semibold).fixedSize(horizontal: false, vertical: true).accessibilityHidden(true)
    }
}

/// Graue Fläche um ein Eingabefeld (wie EingabeB an der Kasse). Bei Fehler roter Rand.
struct FeldFlaecheB: ViewModifier {
    var fehler = false
    var groesse: CGFloat = 16
    var gewicht: Font.Weight = .regular

    func body(content: Content) -> some View {
        content
            .bText(groesse, gewicht)
            .tint(Color.tfBlau)
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .frame(minHeight: 48)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(fehler ? Color.bRot : .clear, lineWidth: 1.5))
    }
}

extension View {
    func feldB(fehler: Bool = false, groesse: CGFloat = 16, gewicht: Font.Weight = .regular) -> some View {
        modifier(FeldFlaecheB(fehler: fehler, groesse: groesse, gewicht: gewicht))
    }
}

/// Platzhalter in bLeise (Kontrast über 4,5:1)
func bPlatzhalter(_ text: String) -> Text {
    Text(text).foregroundStyle(Color.bLeise)
}

// MARK: - Texte und Zeilen

/// Große Überschrift im Blatt (unter dem gelben Kopf)
struct BlattTitelB: View {
    let text: String
    var groesse: CGFloat = 24
    init(_ text: String, groesse: CGFloat = 24) { self.text = text; self.groesse = groesse }
    var body: some View {
        Text(text).bText(groesse, .bold)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityAddTraits(.isHeader)
    }
}

/// Fließtext in B (Nebentext-Farbe, bricht um)
struct AbsatzB: View {
    let text: String
    var groesse: CGFloat = 15
    var farbe: Color = .bLeise
    init(_ text: String, groesse: CGFloat = 15, farbe: Color = .bLeise) {
        self.text = text; self.groesse = groesse; self.farbe = farbe
    }
    var body: some View {
        Text(text).bText(groesse, farbe: farbe).fixedSize(horizontal: false, vertical: true)
    }
}

/// Aufzählungspunkt
struct PunktB: View {
    let text: String
    var symbol: String?
    var symbolFarbe: Color = .bText
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            if let symbol {
                Image(systemName: symbol).font(.system(size: 15, weight: .semibold)).foregroundStyle(symbolFarbe)
                    .accessibilityHidden(true)
            } else {
                Circle().fill(Color.bText).frame(width: 6, height: 6).alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 }
                    .accessibilityHidden(true)
            }
            Text(text).bText(16).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// Zeile mit Haken oder Kreuz rechts („Mit Stripe verbunden ✓“). Bei großer Schrift steht das Zeichen vorn.
struct StatusZeileB: View {
    let titel: String
    let ok: Bool
    @Environment(\.dynamicTypeSize) private var schrift

    var body: some View {
        let zeichen = Image(systemName: ok ? "checkmark.circle.fill" : "xmark.circle")
            .font(.system(size: 20, weight: .semibold))
            .foregroundStyle(ok ? Color.bGruen : Color.bLeise)
            .accessibilityHidden(true)
        Group {
            if schrift.isAccessibilitySize {
                HStack(alignment: .firstTextBaseline, spacing: 10) {
                    zeichen
                    Text(titel).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                HStack {
                    Text(titel).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 12)
                    zeichen
                }
            }
        }
        .frame(minHeight: 52)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(titel): \(ok ? Texte.Allgemein.ja : Texte.Allgemein.nein)")
    }
}

/// Wert mit Bezeichnung; passt es nicht nebeneinander (große Schrift, lange Werte), steht der Wert darunter
struct WertZeileUmbruchB: View {
    let titel: String
    let wert: String
    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline) {
                Text(titel).bText(15, farbe: .bLeise).lineLimit(1)
                Spacer(minLength: 12)
                Text(wert).bText(15, .semibold).multilineTextAlignment(.trailing).lineLimit(1)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(titel).bText(14, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                Text(wert).bText(15, .semibold).fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 8)
        .frame(minHeight: 46)
        .accessibilityElement(children: .combine)
    }
}

/// Schalter mit Titel und optional Unterzeile (grün wie im Konto)
struct SchalterB: View {
    let titel: String
    var unter: String?
    @Binding var an: Bool

    var body: some View {
        Toggle(isOn: $an) {
            VStack(alignment: .leading, spacing: 2) {
                Text(titel).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                if let unter { Text(unter).bText(14, farbe: .bLeise).fixedSize(horizontal: false, vertical: true) }
            }
        }
        .tint(Color.bGruen)
        .frame(minHeight: 52)
    }
}

/// Grüne Erfolgszeile („Gespeichert“, „Danke“)
struct ErfolgB: View {
    let text: String
    var body: some View {
        Label { Text(text).bText(15, .semibold, farbe: .bGruen).fixedSize(horizontal: false, vertical: true) } icon: {
            Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.bGruen)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Textknopf (z. B. „Vertrag lesen“, „Neuen Code schicken“): mind. 44 pt hoch, unterstrichen nicht nötig
struct TextKnopfB: ButtonStyle {
    var farbe: Color = .tfBlau
    var mitte = false
    @Environment(\.isEnabled) private var aktiv

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .labelStyle(KnopfLabelStil())
            .bText(15, .semibold, farbe: aktiv ? farbe : .bLeise)
            .multilineTextAlignment(mitte ? .center : .leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: mitte ? .infinity : nil, minHeight: 44, alignment: mitte ? .center : .leading)
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

extension ButtonStyle where Self == TextKnopfB {
    static var textB: TextKnopfB { TextKnopfB() }
}

/// Gefahr-Knopf (Löschen, Abmelden): roter Rand, rote Schrift, 54 pt
extension ButtonStyle where Self == ZweitKnopfB {
    static var gefahrB: ZweitKnopfB { ZweitKnopfB(hoehe: 54, farbe: .bRot, betont: true) }
}

// MARK: - Zustände einer Seite

/// Lädt …
struct LadenB: View {
    var body: some View {
        ProgressView().frame(maxWidth: .infinity, minHeight: 160)
            .accessibilityLabel(Texte.Allgemein.laedt)
    }
}

/// Fehler beim Laden der ganzen Seite, mit „Nochmal versuchen“
struct LadeFehlerB: View {
    let text: String
    var nochmal: (() -> Void)?
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            FehlerZeile(text: text)
            if let nochmal {
                Button(Texte.Allgemein.nochmal, action: nochmal).buttonStyle(.zweitB)
            }
        }
        .padding(.top, 8)
    }
}

/// Leer-Zustand im Blatt
struct LeerB: View {
    let titel: String
    let text: String
    var symbol = "tray"
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: symbol).font(.system(size: 30, weight: .semibold)).foregroundStyle(Color.bLeise)
                .frame(width: 64, height: 64).background(Color.bFlaeche, in: Circle())
                .accessibilityHidden(true)
            Text(titel).bText(18, .bold)
            Text(text).bText(15, farbe: .bLeise)
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 24)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Häkchen (Bestätigungen)

/// Häkchen statt Schalter in B (Bestätigungen, Fragebogen)
struct HakenStilB: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button {
            configuration.isOn.toggle()
        } label: {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: configuration.isOn ? "checkmark.square.fill" : "square")
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(configuration.isOn ? Color.bGruen : Color.bRand)
                    .accessibilityHidden(true)
                configuration.label
                Spacer(minLength: 0)
            }
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isToggle)
        .accessibilityValue(configuration.isOn ? Texte.Allgemein.ja : Texte.Allgemein.nein)
    }
}

// MARK: - Blatt von unten

/// Rahmen eines Blatts in B: Kopf mit Titel und Schließen, Inhalt scrollt, unten optional ein fester Knopf
struct BlattB<Inhalt: View, Unten: View>: View {
    let titel: String
    var unter: String?
    let schliessen: () -> Void
    @ViewBuilder var inhalt: () -> Inhalt
    @ViewBuilder var unten: () -> Unten

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BlattKopfB(titel: titel, unter: unter, schliessen: schliessen)
                .padding(.top, 18)
                .padding(.horizontal, 20)
            ScrollView {
                VStack(alignment: .leading, spacing: 0) { inhalt() }
                    .padding(.horizontal, 20)
                    .padding(.top, 14)
                    .padding(.bottom, 16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollDismissesKeyboard(.interactively)
            unten()
                .padding(.horizontal, 20)
                .padding(.bottom, 8)
        }
        .background(Color.bBlatt)
        .presentationCornerRadius(28)
    }
}

extension BlattB where Unten == EmptyView {
    init(titel: String, unter: String? = nil, schliessen: @escaping () -> Void, @ViewBuilder inhalt: @escaping () -> Inhalt) {
        self.init(titel: titel, unter: unter, schliessen: schliessen, inhalt: inhalt, unten: { EmptyView() })
    }
}

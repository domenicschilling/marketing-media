import SwiftUI
import UIKit

// Tattoofin 1.2 · Richtung B „Gelb mit Charakter“ (Domenic 04.12.2026: „ja B ist top“).
// Vorlage: content/tattoofin/app-1-2-entwuerfe/richtungen/b (kit.css). Werte hier 1:1 aus der Vorlage.
// Dunkelmodus: Der Kopf wird Markenblau mit gelber Schrift (Gelb mit weißer Statusleiste wäre unlesbar),
// das Blatt dunkel. Kontraste mindestens 4,5:1 für Text.

extension Color {
    /// Kopf-Fläche: hell Gelb #FBB316, dunkel Markenblau
    static let bKopf = Color(UIColor.hellDunkel(0xFBB316, 0x1F3D5C))
    /// Punktraster im Kopf
    static let bKopfPunkte = Color(UIColor.hellDunkel(0xF2A300, 0x2C5378))
    /// Schrift auf dem Kopf: hell Blau, dunkel Gelb
    static let bKopfText = Color(UIColor.hellDunkel(0x1F3D5C, 0xFBB316))
    /// Weißes Blatt
    static let bBlatt = Color(UIColor.hellDunkel(0xFFFFFF, 0x0F1E2E))
    /// Haupttext #1F3D5C
    static let bText = Color(UIColor.hellDunkel(0x1F3D5C, 0xEEF3F8))
    /// Nebentext #55677A (5,9:1 auf Weiß)
    static let bLeise = Color(UIColor.hellDunkel(0x55677A, 0xA9BBCE))
    /// Trennlinien
    static let bLinie = Color(UIColor.hellDunkel(0xE4E9EE, 0x253B52))
    /// Graue Flächen (Kästen, Ziffern, Segment)
    static let bFlaeche = Color(UIColor.hellDunkel(0xF3F5F8, 0x182C41))
    /// Rand von Knöpfen und Umrissen: hell Blau, dunkel helles Blaugrau
    static let bRand = Color(UIColor.hellDunkel(0x1F3D5C, 0xA9BBCE))
    static let bGelb = Color(UIColor(hex: 0xFBB316))
    static let bGelbHell = Color(UIColor.hellDunkel(0xFFF4D9, 0x3A3115))
    static let bGelbMitte = Color(UIColor.hellDunkel(0xFFDD8F, 0x7A5A12))
    static let bGruen = Color(UIColor.hellDunkel(0x17693C, 0x6FD9A3))
    static let bGruenHell = Color(UIColor.hellDunkel(0xE3F3EA, 0x123826))
    static let bBernstein = Color(UIColor.hellDunkel(0x7A5000, 0xFFCF66))
    static let bRot = Color(UIColor.hellDunkel(0xB3261E, 0xFF8F86))
    /// Ausgewähltes Segment / dunkle Knöpfe
    static let bDunkel = Color(UIColor.hellDunkel(0x1F3D5C, 0xFBB316))
    static let bDunkelText = Color(UIColor.hellDunkel(0xFFFFFF, 0x1F3D5C))
}

extension Font {
    /// Seitentitel: Luckiest Guy 34, nur Großbuchstaben
    static func bTitel(_ groesse: CGFloat = 34) -> Font { .luckiest(groesse, relativeTo: .largeTitle) }
}

/// Skalierte Systemschrift: `Font.system(size:)` wächst nicht mit Dynamic Type, darum über UIFontMetrics.
struct BSchrift: ViewModifier {
    let groesse: CGFloat
    let gewicht: Font.Weight
    let design: Font.Design
    @ScaledMetric private var skaliert: CGFloat

    init(_ groesse: CGFloat, _ gewicht: Font.Weight, design: Font.Design = .default, relativeTo stil: Font.TextStyle) {
        self.groesse = groesse
        self.gewicht = gewicht
        self.design = design
        _skaliert = ScaledMetric(wrappedValue: groesse, relativeTo: stil)
    }

    func body(content: Content) -> some View {
        content.font(.system(size: skaliert, weight: gewicht, design: design).monospacedDigit())
    }
}

extension View {
    /// Text in Systemschrift nach Vorlage (Größe in pt), wächst mit Dynamic Type
    func bText(_ groesse: CGFloat, _ gewicht: Font.Weight = .regular, farbe: Color = .bText) -> some View {
        modifier(BSchrift(groesse, gewicht, relativeTo: BSchrift.stil(groesse))).foregroundStyle(farbe)
    }
}

extension BSchrift {
    static func stil(_ groesse: CGFloat) -> Font.TextStyle {
        switch groesse {
        case ..<12: .caption2
        case ..<13: .caption
        case ..<14: .footnote
        case ..<15.5: .subheadline
        case ..<16.5: .callout
        case ..<18: .body
        case ..<21: .title3
        case ..<26: .title2
        default: .largeTitle
        }
    }
}

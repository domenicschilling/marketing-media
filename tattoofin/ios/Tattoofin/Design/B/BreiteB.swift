import SwiftUI
import UIKit

// iPad-Fassung (1.3): Bei regulärer Breite (iPad, breite Fenster) steht der Inhalt mittig in Lesebreite.
// Bei kompakter Breite (iPhone, schmale iPad-Fenster in Split View/Slide Over) ändert sich nichts: alle Hilfen
// hier geben die Ansicht dann unverändert zurück.

/// Größte Breiten bei regulärer Breite (pt)
enum Lesebreite {
    /// Normale Seiten (Listen, Detail, Werbung, Konto)
    static let inhalt: CGFloat = 700
    /// Formulare, Anmelden, Kasse
    static let formular: CGFloat = 520
    /// Knöpfe (Haupt- und Zweitknopf)
    static let knopf: CGFloat = 520
    /// Eigene Reiterleiste unten
    static let reiterleiste: CGFloat = 640
}

extension EnvironmentValues {
    /// Lesebreite der gelben Seite bei regulärer Breite (Standard: `Lesebreite.inhalt`)
    @Entry var seitenBreite: CGFloat = Lesebreite.inhalt
    /// Seite ist die erste Ebene der Detail-Spalte (iPad, Liste links): ohne Zurück-Knopf
    @Entry var ohneZurueck: Bool = false
}

extension View {
    /// Bei regulärer Breite höchstens `breite` breit und mittig; bei kompakter Breite unverändert
    /// `ausrichtung`: Lage des Inhalts innerhalb der Lesebreite (Seiten: links, Knöpfe: mittig)
    func lesebreite(_ breite: CGFloat, ausrichtung: Alignment = .center) -> some View {
        modifier(LesebreiteModifier(breite: breite, ausrichtung: ausrichtung))
    }

    /// Lesebreite für alle gelben Seiten darunter (z. B. Formulare 520 statt 700)
    func seitenBreite(_ breite: CGFloat) -> some View {
        environment(\.seitenBreite, breite)
    }
}

struct LesebreiteModifier: ViewModifier {
    let breite: CGFloat
    var ausrichtung: Alignment = .center
    @Environment(\.horizontalSizeClass) private var klasse

    func body(content: Content) -> some View {
        if klasse == .regular {
            content.frame(maxWidth: breite, alignment: ausrichtung).frame(maxWidth: .infinity)
        } else {
            content
        }
    }
}

/// Gerätename für Texte („auf diesem iPad“ statt „auf diesem iPhone“)
enum DiesesGeraet {
    /// Beim App-Start auf dem Hauptthread gemerkt (`TattoofinApp.init`), danach von überall lesbar
    nonisolated(unsafe) private static var gemerkt: Bool?

    /// Einmal auf dem Hauptthread aufrufen (App-Start)
    @MainActor static func merken() {
        gemerkt = UIDevice.current.userInterfaceIdiom == .pad
    }

    static var istIPad: Bool {
        if let g = gemerkt { return g }
        if Thread.isMainThread {
            let pad = MainActor.assumeIsolated { UIDevice.current.userInterfaceIdiom == .pad }
            gemerkt = pad
            return pad
        }
        return false
    }

    /// „iPad“ oder „iPhone“
    static var name: String { istIPad ? "iPad" : "iPhone" }
    /// „iPads“ oder „iPhones“
    static var mehrzahl: String { name + "s" }
}

/// iPad: Hintergrund der Listenzeile, die rechts geöffnet ist
struct AuswahlGrundB: View {
    var body: some View {
        RoundedRectangle(cornerRadius: 14, style: .continuous)
            .fill(Color.bFlaeche)
            .padding(.horizontal, -10)
            .accessibilityHidden(true)
    }
}

// MARK: - Teilen am iPad

/// Hält die UIKit-Ansicht, an der das Teilen-Popover ansetzt
@MainActor
final class TeilenAnkerHalter {
    weak var ansicht: UIView?
}

/// Unsichtbare UIKit-Ansicht hinter dem Anker (Knopf, Karte), damit UIKit weiß, wo das Popover hinzeigt
struct TeilenAnkerView: UIViewRepresentable {
    let halter: TeilenAnkerHalter
    func makeUIView(context: Context) -> UIView {
        let v = UIView()
        v.isUserInteractionEnabled = false
        v.backgroundColor = .clear
        halter.ansicht = v
        return v
    }
    func updateUIView(_ v: UIView, context: Context) { halter.ansicht = v }
}

/// iPad: Teilen-Blatt des Systems (UIActivityViewController) als Popover an dieser Ansicht. Ohne Anker stürzt UIKit auf dem
/// iPad ab, und als SwiftUI-Blatt bleibt es dort leer (Probe 20.12.2026). Auf dem iPhone ohne Wirkung.
struct IPadTeilenModifier: ViewModifier {
    @Binding var aktiv: Bool
    let dinge: () -> [Any]
    var fertig: (() -> Void)?
    @State private var halter = TeilenAnkerHalter()

    func body(content: Content) -> some View {
        if DiesesGeraet.istIPad {
            content
                .background(TeilenAnkerView(halter: halter).accessibilityHidden(true))
                .onChange(of: aktiv) { _, an in if an { zeigen() } }
        } else {
            content
        }
    }

    private func zeigen() {
        let d = dinge()
        aktiv = false
        guard !d.isEmpty, let anker = halter.ansicht, let fenster = anker.window, var oben = fenster.rootViewController else {
            fertig?()
            return
        }
        while let p = oben.presentedViewController { oben = p }
        let vc = UIActivityViewController(activityItems: d, applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = anker
        vc.popoverPresentationController?.sourceRect = anker.bounds
        let fertig = fertig
        vc.completionWithItemsHandler = { _, _, _, _ in fertig?() }
        oben.present(vc, animated: true)
    }
}

extension View {
    /// iPhone: Teilen-Blatt wie bisher (Blatt mit halber/ganzer Höhe). iPad: Popover an dieser Ansicht.
    func teilenBlatt<I: Identifiable>(item: Binding<I?>, onDismiss: (() -> Void)? = nil,
                                      dinge: @escaping (I) -> [Any]) -> some View {
        sheet(item: item.nurIPhone, onDismiss: onDismiss) { i in
            TeilenSheet(dinge: dinge(i)).presentationDetents([.medium, .large])
        }
        .teilenAmIPad(item: item, onDismiss: onDismiss, dinge: dinge)
    }

    /// Nur iPad: Teilen-Popover an dieser Ansicht, sobald `item` gesetzt ist
    func teilenAmIPad<I: Identifiable>(item: Binding<I?>, onDismiss: (() -> Void)? = nil,
                                       dinge: @escaping (I) -> [Any]) -> some View {
        let aktiv = Binding(get: { item.wrappedValue != nil }, set: { if !$0 { /* Inhalt bleibt bis „fertig“ */ } })
        return modifier(IPadTeilenModifier(aktiv: aktiv, dinge: { item.wrappedValue.map(dinge) ?? [] },
                                           fertig: { item.wrappedValue = nil; onDismiss?() }))
    }

    /// Nur iPad: Teilen-Popover an dieser Ansicht, sobald `aktiv` wahr wird
    func teilenAmIPad(aktiv: Binding<Bool>, dinge: @escaping () -> [Any]) -> some View {
        modifier(IPadTeilenModifier(aktiv: aktiv, dinge: dinge))
    }
}

extension Binding where Value: ExpressibleByNilLiteral {
    /// iPad: Bindung, die nie ein Blatt öffnet (dort übernimmt `teilenAmIPad`); iPhone: unverändert
    var nurIPhone: Binding<Value> {
        DiesesGeraet.istIPad ? Binding(get: { nil }, set: { _ in }) : self
    }
}

extension Binding where Value == Bool {
    /// iPad: Bindung, die nie ein Blatt öffnet (dort übernimmt `teilenAmIPad`); iPhone: unverändert
    var nurIPhone: Binding<Bool> {
        DiesesGeraet.istIPad ? .constant(false) : self
    }

    /// Gegenstück: nur auf dem iPad wirksam (z. B. Rückfrage als Popover am Knopf, am iPhone bleibt sie wie bisher an der Seite)
    var nurIPad: Binding<Bool> {
        DiesesGeraet.istIPad ? self : .constant(false)
    }
}

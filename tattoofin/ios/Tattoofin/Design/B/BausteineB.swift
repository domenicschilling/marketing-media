import SwiftUI

// Bausteine der Gestaltung B. Maße aus content/tattoofin/app-1-2-entwuerfe/richtungen/b/html/kit.css.

// MARK: - Punktraster im Kopf (rechts oben, läuft weich aus)

struct Punktraster: View {
    var body: some View {
        Canvas { ctx, size in
            let abstand: CGFloat = 13
            let r: CGFloat = 2.4
            let zentrum = CGPoint(x: size.width, y: 0)
            let reichweite = max(size.width, size.height) * 0.62
            var y: CGFloat = abstand / 2
            while y < size.height {
                var x: CGFloat = abstand / 2
                while x < size.width {
                    let d = hypot(x - zentrum.x, y - zentrum.y)
                    let deckung = max(0, 1 - d / reichweite)
                    if deckung > 0.02 {
                        ctx.opacity = deckung
                        ctx.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)), with: .color(.bKopfPunkte))
                    }
                    x += abstand
                }
                y += abstand
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

// MARK: - Seite: gelber Kopf + weißes Blatt mit runder Oberkante

/// Rahmen jeder Seite in B. Kopf: Titel (Luckiest Guy) links, Knöpfe rechts, darunter optional eigener Kopf-Inhalt
/// (z. B. Monatssumme). Das weiße Blatt liegt mit 28 pt Rundung über dem Gelb.
struct GelbSeite<Titel: View, Rechts: View, Kopf: View, Inhalt: View>: View {
    var zurueck: (() -> Void)?
    var scrollt: Bool = true
    var blattAbstandOben: CGFloat = 20
    @ViewBuilder var titel: () -> Titel
    @ViewBuilder var rechts: () -> Rechts
    @ViewBuilder var kopf: () -> Kopf
    @ViewBuilder var inhalt: () -> Inhalt

    @Environment(\.reiterleisteHoehe) private var reiterleiste
    /// iPad: Lesebreite (bei kompakter Breite ohne Wirkung)
    @Environment(\.seitenBreite) private var breite
    /// iPad, Detail-Spalte: erste Ebene ohne Zurück-Knopf (die Liste steht links daneben)
    @Environment(\.ohneZurueck) private var ohneZurueck

    var body: some View {
        Group {
            if scrollt {
                ScrollView { seite }
                    .scrollBounceBehavior(.basedOnSize)
                    // Platz für die eigene Reiterleiste (liegt als Overlay über den Reitern): sonst endet der letzte Knopf
                    // langer Seiten unter der Leiste (Fragebogen „Speichern und absenden“)
                    .contentMargins(.bottom, reiterleiste, for: .scrollContent)
            } else {
                seite.frame(maxHeight: .infinity, alignment: .top)
                    .padding(.bottom, reiterleiste)
            }
        }
        .background {
            // Kopf-Farbe nur oben (hinter dem Kopf und beim Herunterziehen); sonst schaut sie bei kurzem Inhalt
            // unter dem Blatt hervor (Befund TestFlight 1.2 (6), Werbung ohne Klarna)
            VStack(spacing: 0) {
                Color.bKopf.frame(height: 240)
                Color.bBlatt
            }
            .ignoresSafeArea()
        }
        .toolbar(.hidden, for: .navigationBar)
    }

    private var seite: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .center, spacing: 10) {
                    if let zurueck, !ohneZurueck {
                        Button(action: zurueck) {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 17, weight: .bold))
                                .foregroundStyle(Color.tfBlau)
                                .frame(width: 44, height: 44)
                                .background(Color.white, in: Circle())
                        }
                        .accessibilityLabel("Zurück")
                        .accessibilityIdentifier("knopf.zurueck")
                    }
                    titel()
                    Spacer(minLength: 8)
                    rechts()
                }
                .frame(minHeight: 44)
                kopf()
            }
            .lesebreite(breite, ausrichtung: .leading)
            .padding(.top, 4)
            .padding(.leading, 20)
            .padding(.trailing, 16)
            .padding(.bottom, 20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(alignment: .topTrailing) {
                Punktraster().frame(width: 260, height: 200).offset(y: -60)
            }
            .background(Color.bKopf)

            VStack(alignment: .leading, spacing: 0) {
                inhalt()
            }
            .lesebreite(breite, ausrichtung: .leading)
            .padding(.horizontal, 20)
            .padding(.top, blattAbstandOben)
            .padding(.bottom, 24)
            .frame(maxWidth: .infinity, maxHeight: scrollt ? nil : .infinity, alignment: .topLeading)
            .background {
                ZStack(alignment: .top) {
                    Color.bKopf.frame(height: 28)
                    UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28, style: .continuous)
                        .fill(Color.bBlatt)
                }
            }
        }
    }
}

extension GelbSeite where Kopf == EmptyView {
    init(zurueck: (() -> Void)? = nil, scrollt: Bool = true, blattAbstandOben: CGFloat = 20,
         @ViewBuilder titel: @escaping () -> Titel, @ViewBuilder rechts: @escaping () -> Rechts,
         @ViewBuilder inhalt: @escaping () -> Inhalt) {
        self.init(zurueck: zurueck, scrollt: scrollt, blattAbstandOben: blattAbstandOben,
                  titel: titel, rechts: rechts, kopf: { EmptyView() }, inhalt: inhalt)
    }
}

/// Seitentitel in Luckiest Guy (Großbuchstaben, VoiceOver liest normal)
struct SeitenTitel: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .font(.bTitel())
            .textCase(.uppercase)
            .foregroundStyle(Color.bKopfText)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .padding(.top, 6)
            .accessibilityAddTraits(.isHeader)
    }
}

/// Runder weißer Knopf im Kopf (Suche, Avatar, Letzte …)
struct KopfRund: View {
    let symbol: String
    let label: String
    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(Color.tfBlau)
            .frame(width: 44, height: 44)
            .background(Color.white, in: Circle())
            .accessibilityLabel(label)
    }
}

/// Studio-Kürzel (z. B. „IS“) im blauen Kreis mit weißem Rand. Führt zum Konto.
struct StudioAvatar: View {
    let name: String
    var groesse: CGFloat = 44

    static func kuerzel(_ name: String) -> String {
        let woerter = name.split(whereSeparator: { $0 == " " || $0 == "-" }).filter { w in
            !["tattoo", "studio", "ink", "the", "und", "&"].contains(w.lowercased()) || name.split(separator: " ").count <= 2
        }
        let quelle = woerter.isEmpty ? name.split(separator: " ") : woerter
        let k = quelle.prefix(2).compactMap { $0.first }.map { String($0).uppercased() }.joined()
        return k.isEmpty ? "TF" : k
    }

    var body: some View {
        Text(Self.kuerzel(name))
            .font(.system(size: groesse * 0.34, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: groesse, height: groesse)
            .background(Color.tfBlau, in: Circle())
            .overlay(Circle().stroke(Color.white, lineWidth: 2))
            .accessibilityLabel("Konto")
    }
}

// MARK: - Knöpfe

/// Hauptknopf B: Gelb, blaue Schrift, 2 pt blauer Rand, blaue Kante unten, 54 pt. Nur einer je Bildschirm.
struct HauptKnopfB: ButtonStyle {
    var hoehe: CGFloat = 54
    @Environment(\.isEnabled) private var aktiv
    @Environment(\.dynamicTypeSize) private var schrift

    func makeBody(configuration: Configuration) -> some View {
        let gedrueckt = configuration.isPressed
        configuration.label
            .labelStyle(KnopfLabelStil())
            .bText(17, .bold, farbe: aktiv ? .tfBlau : .bLeise)
            .multilineTextAlignment(.center)
            // Normale Schrift: eine Zeile, notfalls etwas kleiner. Große Schrift: darf umbrechen.
            .lineLimit(schrift.isAccessibilitySize ? nil : 1)
            .minimumScaleFactor(schrift.isAccessibilitySize ? 1 : 0.75)
            .padding(.horizontal, 12)
            .frame(maxWidth: .infinity, minHeight: hoehe)
            .background(aktiv ? Color.bGelb : Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(aktiv ? Color.tfBlau : Color.bLinie, lineWidth: 2))
            .background(
                RoundedRectangle(cornerRadius: 18, style: .continuous).fill(aktiv ? Color.tfBlau : .clear).offset(y: gedrueckt ? 0 : 2)
            )
            .offset(y: gedrueckt ? 2 : 0)
            .animation(.easeOut(duration: 0.1), value: gedrueckt)
            .lesebreite(Lesebreite.knopf)
    }
}

/// Zweitknopf B: Blatt-Fläche, 1,5 pt Rand, 48 pt
struct ZweitKnopfB: ButtonStyle {
    var hoehe: CGFloat = 48
    var farbe: Color = .bText
    var betont = false
    @Environment(\.isEnabled) private var aktiv
    @Environment(\.dynamicTypeSize) private var schrift

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .labelStyle(KnopfLabelStil())
            .bText(15.5, .semibold, farbe: aktiv ? farbe : .bLeise)
            .multilineTextAlignment(.center)
            .lineLimit(schrift.isAccessibilitySize ? nil : 1)
            .minimumScaleFactor(schrift.isAccessibilitySize ? 1 : 0.75)
            .padding(.horizontal, 10)
            .frame(maxWidth: .infinity, minHeight: hoehe)
            .background(Color.bBlatt, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(aktiv ? (farbe == .bText ? Color.bRand : farbe) : Color.bLinie, lineWidth: betont ? 2 : 1.5))
            .opacity(configuration.isPressed ? 0.65 : 1)
            .lesebreite(Lesebreite.knopf)
    }
}

/// Pillenknopf, z. B. „Erinnern“, „Kopieren“ (44 pt hoch)
struct PillenKnopfB: ButtonStyle {
    var gefuellt = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .bText(14, .semibold, farbe: .bText)
            .padding(.horizontal, 13)
            .frame(minHeight: 44)
            .background(gefuellt ? Color.bGelb : Color.bBlatt, in: Capsule())
            .overlay(Capsule().stroke(Color.bRand, lineWidth: 1.5))
            .opacity(configuration.isPressed ? 0.65 : 1)
            .fixedSize()
    }
}

/// Dunkler kleiner Knopf (z. B. „Export“)
struct DunkelKnopfB: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .bText(14, .semibold, farbe: .bDunkelText)
            .padding(.horizontal, 15)
            .frame(minHeight: 44)
            .background(Color.bDunkel, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .opacity(configuration.isPressed ? 0.75 : 1)
            .fixedSize()
    }
}

extension ButtonStyle where Self == HauptKnopfB { static var hauptB: HauptKnopfB { HauptKnopfB() } }
extension ButtonStyle where Self == ZweitKnopfB { static var zweitB: ZweitKnopfB { ZweitKnopfB() } }
extension ButtonStyle where Self == PillenKnopfB { static var pilleB: PillenKnopfB { PillenKnopfB() } }
extension ButtonStyle where Self == DunkelKnopfB { static var dunkelB: DunkelKnopfB { DunkelKnopfB() } }

// MARK: - Abzeichen, Initialen, Zeilen

enum AbzeichenArt { case bezahlt, offen, zurueck, neutral, rot }

/// Abzeichen: grün „Bezahlt“, gelb „Offen“, grau „Zurückgegeben“
struct Abzeichen: View {
    let text: String
    let art: AbzeichenArt

    var body: some View {
        let (grund, schrift): (Color, Color) = switch art {
        case .bezahlt: (.bGruenHell, .bGruen)
        case .offen: (.bGelbHell, .bBernstein)
        case .zurueck, .neutral: (.bFlaeche, .bLeise)
        case .rot: (.bFlaeche, .bRot)
        }
        HStack(spacing: 5) {
            Circle().fill(schrift).frame(width: 6, height: 6).accessibilityHidden(true)
            Text(text).bText(12, .semibold, farbe: schrift).lineLimit(1)
        }
        .padding(.horizontal, 9)
        .frame(minHeight: 22)
        .background(grund, in: Capsule())
        .fixedSize()
    }
}

extension Abzeichen {
    /// Abzeichen für den Zahlungsstatus
    init(zahlung z: Zahlung) {
        if (z.erstattetCent ?? 0) > 0, (z.erstattetCent ?? 0) >= z.betragCent + (z.trinkgeldCent ?? 0) || z.status == "erstattet" {
            self.init(text: "Zurückgegeben", art: .zurueck)
        } else if (z.erstattetCent ?? 0) > 0 {
            self.init(text: "Teils zurück", art: .zurueck)
        } else if z.istBezahlt {
            self.init(text: z.status == "in_pruefung" ? "In Prüfung" : "Bezahlt", art: .bezahlt)
        } else if z.istOffen {
            self.init(text: "Offen", art: .offen)
        } else {
            let t = switch z.status {
            case "storniert": "Storniert"
            case "abgebrochen": "Abgebrochen"
            case "fehlgeschlagen": "Fehlgeschlagen"
            case "rueckgebucht": "Rückgebucht"
            default: z.status.capitalized
            }
            self.init(text: t, art: z.status == "fehlgeschlagen" || z.status == "rueckgebucht" ? .rot : .neutral)
        }
    }
}

/// Grauer Kreis mit Initialen
struct Initialen: View {
    let name: String?
    var groesse: CGFloat = 42
    var symbol: String?

    static func von(_ name: String?) -> String {
        let teile = (name ?? "").split(separator: " ").filter { !$0.isEmpty }
        let k = teile.prefix(2).compactMap { $0.first.map { String($0).uppercased() } }.joined()
        return k
    }

    var body: some View {
        Group {
            let k = Self.von(name)
            if let symbol {
                Image(systemName: symbol).font(.system(size: groesse * 0.38, weight: .semibold))
            } else if k.isEmpty {
                Image(systemName: "person").font(.system(size: groesse * 0.38, weight: .semibold))
            } else {
                Text(k).font(.system(size: groesse * 0.33, weight: .bold))
            }
        }
        .foregroundStyle(Color.bText)
        .frame(width: groesse, height: groesse)
        .background(Color.bFlaeche, in: Circle())
        .accessibilityHidden(true)
    }
}

/// Listenzeile: Kreis, Name, Unterzeile, rechts Betrag + Abzeichen
struct ListenZeileB<Rechts: View>: View {
    let name: String
    let unter: String?
    var initialenGroesse: CGFloat = 42
    var symbol: String?
    @ViewBuilder var rechts: () -> Rechts

    var body: some View {
        HStack(spacing: 12) {
            Initialen(name: name, groesse: initialenGroesse, symbol: symbol)
            VStack(alignment: .leading, spacing: 2) {
                Text(name).bText(16, .semibold).fixedSize(horizontal: false, vertical: true)
                if let unter, !unter.isEmpty {
                    Text(unter).bText(13, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            rechts()
        }
        .padding(.vertical, 8)
        .frame(minHeight: 57)
        .contentShape(Rectangle())
    }
}

/// Trennlinie
struct LinieB: View {
    var body: some View { Rectangle().fill(Color.bLinie).frame(height: 1).accessibilityHidden(true) }
}

/// Gruppen-Überschrift klein („Heute“, „Gestern“, „Älteste zuerst“)
struct GruppeB: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).bText(13, .bold, farbe: .bLeise).accessibilityAddTraits(.isHeader)
    }
}

/// Abschnitts-Überschrift mit rechtem Verweis („Noch offen … Alle 3 · 840,00 € ›“)
struct UeberB<Rechts: View>: View {
    let titel: String
    var groesse: CGFloat = 19
    @ViewBuilder var rechts: () -> Rechts
    var body: some View {
        HStack {
            Text(titel).bText(groesse, .bold).accessibilityAddTraits(.isHeader)
            Spacer()
            rechts()
        }
        .frame(minHeight: 44)
    }
}

extension UeberB where Rechts == EmptyView {
    init(_ titel: String, groesse: CGFloat = 19) { self.init(titel: titel, groesse: groesse, rechts: { EmptyView() }) }
}

// MARK: - Segment (Anzahlung | Gesamtpreis, Alle | Offen)

struct SegmentB<Wert: Hashable>: View {
    @Environment(\.dynamicTypeSize) private var schrift
    @Binding var auswahl: Wert
    let optionen: [(wert: Wert, text: String, zahl: Int?)]
    var kennung: String = "segment"

    var body: some View {
        HStack(spacing: 0) {
            ForEach(optionen.indices, id: \.self) { i in
                let o = optionen[i]
                let an = o.wert == auswahl
                Button {
                    withAnimation(.easeOut(duration: 0.15)) { auswahl = o.wert }
                } label: {
                    HStack(spacing: 7) {
                        Text(o.text).bText(15, .semibold, farbe: an ? .bDunkelText : .bLeise).multilineTextAlignment(.center)
                            // Bedienungshilfen-Größen: eine Zeile, verkleinert (kein Bruch mitten im Wort wie „Anzahlu-ng“)
                            .lineLimit(schrift.isAccessibilitySize ? 1 : nil)
                            .minimumScaleFactor(schrift.isAccessibilitySize ? 0.4 : 1)
                        if let z = o.zahl, z > 0 {
                            Text("\(z)").bText(12, .bold, farbe: .tfBlau)
                                .padding(.horizontal, 6).frame(minWidth: 20, minHeight: 20)
                                .background(Color.bGelb, in: Capsule())
                        }
                    }
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .background(an ? Color.bDunkel : .clear, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(an ? .isSelected : [])
                .accessibilityIdentifier("\(kennung).\(i)")
            }
        }
        .padding(3)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
    }
}

// MARK: - Große Beträge („470,00 €“ mit kleinen Cent)

struct BetragB: View {
    let cent: Int
    var groesse: CGFloat = 58
    var farbe: Color = .bText
    var durchgestrichen = false

    var body: some View {
        let (euro, rest) = BetragB.teile(cent)
        (Text(euro).font(.system(size: groesse, weight: .heavy).monospacedDigit())
         + Text(rest).font(.system(size: groesse * 0.52, weight: .bold).monospacedDigit()))
            .tracking(-groesse * 0.025)
            .strikethrough(durchgestrichen)
            .foregroundStyle(farbe)
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .accessibilityLabel(Euro.gesprochen(cent))  // „1080 Euro“ statt „1.080,00 €“ (DS-Audit: Label lesbar)
    }

    /// „1.080“ und „,00 €“
    static func teile(_ cent: Int) -> (String, String) {
        let s = Euro.text(cent).replacingOccurrences(of: "\u{00A0}", with: " ")
        guard let komma = s.lastIndex(of: ",") else { return (s, "") }
        let euro = String(s[..<komma])
        let rest = String(s[komma...]).replacingOccurrences(of: " €", with: "\u{2009}€")
        return (euro, rest)
    }
}

// MARK: - Kasten (graue Fläche, 18 pt Rundung)

extension View {
    func kastenB(_ innen: CGFloat = 14) -> some View {
        padding(.horizontal, innen)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

/// Wertzeile „Tattoo … 300,00 €“
struct WertZeileB: View {
    let titel: String
    let wert: String
    var betont = false
    var body: some View {
        HStack {
            Text(titel).bText(betont ? 16 : 15, betont ? .bold : .regular, farbe: betont ? .bText : .bLeise)
            Spacer(minLength: 12)
            Text(wert).bText(betont ? 16 : 15, betont ? .bold : .semibold).multilineTextAlignment(.trailing)
        }
        .frame(minHeight: 46)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Blatt von unten: Kopfzeile mit Schließen

struct BlattKopfB: View {
    let titel: String
    var unter: String?
    let schliessen: () -> Void
    var body: some View {
        HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 3) {
                Text(titel).bText(20, .bold).accessibilityAddTraits(.isHeader)
                if let unter { Text(unter).bText(13, farbe: .bLeise) }
            }
            Spacer()
            Button(action: schliessen) {
                Image(systemName: "xmark").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.bText)
                    .frame(width: 44, height: 44).background(Color.bFlaeche, in: Circle())
            }
            .accessibilityLabel("Schließen")
            .accessibilityIdentifier("knopf.schliessen")
        }
    }
}

/// Hinweis mit Symbol in grauer Fläche
struct HinweisB: View {
    let symbol: String
    let text: String
    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.bText).accessibilityHidden(true)
            Text(text).bText(13.5, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

extension EnvironmentValues {
    /// Höhe der eigenen Reiterleiste über dem unteren Rand; 0 außerhalb der Reiter (Anmeldung, Blätter)
    @Entry var reiterleisteHoehe: CGFloat = 0
}

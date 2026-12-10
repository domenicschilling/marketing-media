import SwiftUI

/// 02 Kasse: Betrag eintippen, Anzahlung oder Gesamtpreis, Trinkgeld anbieten, Zahlungslink erstellen oder Tap to Pay.
/// Kein Theken-QR (Domenic 15.11.).
struct KasseB: View {
    @Environment(AppState.self) private var app
    @Environment(PortalStore.self) private var portal
    @Environment(\.dynamicTypeSize) private var schrift

    @State private var eingabe = BetragEingabe()
    @State private var entwurf = Einstellungen.kasseEntwurf ?? KasseEntwurf()
    @State private var gesamtpreisCent: Int?
    @State private var trinkgeld = UserDefaults.standard.object(forKey: "tf.trinkgeldStandard") as? Bool ?? true
    @State private var heute = false
    @State private var detailsOffen = false
    @State private var gesamtpreisOffen = false
    @State private var sendet = false
    @State private var fehler: String?

    private var keineAnzahlung: Bool { portal.studio?.keineAnzahlung ?? false }
    private var anzahlung: Bool { entwurf.anzahlung && !keineAnzahlung }
    private var klarna: Bool { portal.studio?.stripe?.klarnaAktiv == true && !gutscheinWort }
    private var gutscheinWort: Bool { KlarnaTexte.istGutscheinWort(entwurf.beschreibung, entwurf.kunde) }

    private var betragFehler: String? {
        guard let c = eingabe.cent, c > portal.config.max else { return nil }
        return Texte.Kasse.grenzen(min: portal.config.min, max: portal.config.max)
    }

    private var bereit: Bool {
        guard let c = eingabe.cent else { return false }
        if anzahlung, let g = gesamtpreisCent, g < c { return false }
        return c >= portal.config.min && c <= portal.config.max && !sendet
    }

    var body: some View {
        GelbSeite {
            SeitenTitel("Kasse")
        } rechts: {
            Button { app.tab = .zahlungen } label: {
                Text("Letzte").bText(15, .semibold, farbe: .tfBlau).padding(.horizontal, 16).frame(minHeight: 44)
                    .background(Color.white, in: Capsule())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("kasse.letzte")
            KontoKnopf()
        } inhalt: {
            if let s = portal.studio {
                if s.darfKassieren { formular } else { GesperrtKarte(studio: s).padding(.top, 8) }
            } else if let f = portal.fehler {
                FehlerZeile(text: f)
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 200)
            }
        }
        .onChange(of: entwurf) { _, neu in Einstellungen.kasseEntwurf = neu.istLeer ? nil : neu }
        .onChange(of: trinkgeld) { _, neu in UserDefaults.standard.set(neu, forKey: "tf.trinkgeldStandard") }
        .sheet(isPresented: $detailsOffen) { KasseDetailsBlatt(entwurf: $entwurf, heute: $heute, anzahlung: anzahlung, gutscheinWort: gutscheinWort) }
        .sheet(isPresented: $gesamtpreisOffen) { GesamtpreisBlatt(cent: $gesamtpreisCent, mindestens: eingabe.cent ?? 0) }
    }

    @ViewBuilder private var formular: some View {
        if !keineAnzahlung {
            SegmentB(auswahl: $entwurf.anzahlung, optionen: [(true, "Anzahlung", nil), (false, "Gesamtpreis", nil)], kennung: "kasse.art")
                .padding(.top, 10)
        }

        BetragB(cent: eingabe.cent ?? 0, groesse: 56)
            .contentTransition(.numericText())
            .frame(maxWidth: .infinity)
            .padding(.top, 8)
            .accessibilityLabel(Texte.Kasse.betragLabel)
            .accessibilityValue(eingabe.cent.map(Euro.gesprochen) ?? "0 Euro")
            .accessibilityIdentifier("kasse.betrag")
        // Der Gebührenhinweis hält seinen Platz immer frei (auch unsichtbar); Fehler und „Mindestens …“ liegen darüber.
        // So verrutscht der Ziffernblock nicht, wenn nach der ersten Ziffer „Mindestens …“ statt des Hinweises erscheint.
        ZStack(alignment: .top) {
            let unterMin = (eingabe.cent ?? 0) > 0 && (eingabe.cent ?? 0) < portal.config.min
            GebuehrHinweis(cent: eingabe.cent, sichtbar: betragFehler == nil && (eingabe.cent ?? 0) >= portal.config.min,
                           alsInfo: schrift.isAccessibilitySize)
            if let b = betragFehler {
                Text(b).foregroundStyle(Color.bRot)
            } else if unterMin {
                Text("Mindestens \(Euro.text(portal.config.min))")
            }
        }
        .bText(12.5, farbe: .bLeise)
        .frame(maxWidth: .infinity, minHeight: 18)
        .multilineTextAlignment(.center)
        .padding(.bottom, 6)

        // Für
        feldZeile(titel: "Für", wert: entwurf.kunde.leerAlsNil ?? "Name eintragen", wertLeise: entwurf.kunde.leerAlsNil == nil,
                  kennung: "kasse.fuer") { detailsOffen = true }
        if anzahlung {
            let rest = gesamtpreisCent.map { max(0, $0 - (eingabe.cent ?? 0)) }
            feldZeile(titel: "Gesamtpreis", zusatz: "(optional)",
                      unter: rest.map { "Rest \(Euro.text($0)) im Studio" },
                      wert: gesamtpreisCent.map(Euro.text) ?? "Eintragen", wertLeise: gesamtpreisCent == nil,
                      kennung: "kasse.gesamtpreis") { gesamtpreisOffen = true }
        } else if !keineAnzahlung, schrift <= .xxLarge {
            // Normale Schrift: Platz der Zeile freihalten (bei großer Schrift wird ohnehin gescrollt): beim Wechsel Anzahlung ↔ Gesamtpreis springt der Ziffernblock nicht
            feldZeile(titel: "Gesamtpreis", zusatz: "(optional)", unter: nil, wert: "Eintragen", wertLeise: true,
                      kennung: "kasse.gesamtpreis-platz") {}
                .hidden()
                .disabled(true)
                .accessibilityHidden(true)
        }
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text("Trinkgeld anbieten").bText(15, .semibold)
                // Große Schrift: Erklärung weglassen, sonst rutscht der Ziffernblock unter die Reiterleiste
                if schrift <= .xLarge {
                    Text("Dein Kunde wählt es auf der Zahlseite selbst.").bText(13, farbe: .bLeise)
                }
            }
            Spacer()
            Toggle("Trinkgeld anbieten", isOn: $trinkgeld).labelsHidden().tint(Color.bDunkel)
                .accessibilityIdentifier("kasse.trinkgeld")
        }
        .frame(minHeight: 52)
        .overlay(alignment: .top) { LinieB() }
        .accessibilityElement(children: .combine)
        if klarna {
            HStack(spacing: 8) {
                Image(systemName: "checkmark.circle").font(.system(size: 15, weight: .semibold)).accessibilityHidden(true)
                Text("Kunde kann mit Klarna zahlen").bText(14, .semibold).frame(maxWidth: .infinity, alignment: .leading)
                Text("Klarna").bText(12.5, .bold).padding(.horizontal, 9).frame(minHeight: 26)
                    .background(Color.bBlatt, in: RoundedRectangle(cornerRadius: 8))
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.bRand, lineWidth: 1.5))
            }
            .foregroundStyle(Color.bText)
            .padding(.leading, 11).padding(.trailing, 8)
            .frame(minHeight: 40)
            .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .padding(.top, 4)
        }

        Ziffernblock(eingabe: $eingabe, tastenHoehe: schrift.isAccessibilitySize ? 48 : 52)
            .padding(.top, 11)

        if let fehler { FehlerZeile(text: fehler).padding(.top, 8) }

        HStack(spacing: 8) {
            Button(action: erstellen) {
                if sendet { ProgressView().tint(Color.tfBlau) } else { Label("Zahlungslink erstellen", systemImage: "link") }
            }
            .buttonStyle(HauptKnopfB())
            .disabled(!bereit)
            .accessibilityIdentifier("kasse.erstellen")
        }
        .padding(.top, 12)
    }

    private func feldZeile(titel: String, zusatz: String? = nil, unter: String? = nil, wert: String, wertLeise: Bool,
                           kennung: String, aktion: @escaping () -> Void) -> some View {
        Button(action: aktion) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 1) {
                    (Text(titel).bold() + Text(zusatz.map { " \($0)" } ?? "").font(.system(size: 13)).foregroundStyle(Color.bLeise))
                        .bText(15, .semibold)
                    if let unter { Text(unter).bText(13, farbe: .bLeise) }
                }
                Spacer(minLength: 8)
                Text(wert).bText(15, .semibold, farbe: wertLeise ? .bLeise : .bText).multilineTextAlignment(.trailing)
                    // Bis XXXL umbrechen statt abschneiden; bei Bedienungshilfen-Größen eine Zeile (sonst rutscht der Ziffernblock unter die Leiste)
                    .lineLimit(schrift.isAccessibilitySize ? 1 : nil)
                    .minimumScaleFactor(schrift.isAccessibilitySize ? 0.6 : 1)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).foregroundStyle(Color.bLeise)
            }
            .frame(minHeight: unter == nil ? 44 : 52)
            .overlay(alignment: .top) { LinieB() }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(kennung)
    }

    private func erstellen() {
        guard let cent = eingabe.cent else { return }
        sendet = true
        fehler = nil
        let e = entwurf.passend(keineAnzahlung: keineAnzahlung)
        let vorherIds = Set(portal.zahlungen.filter(\.istOffen).map(\.id))
        Task {
            defer { sendet = false }
            do {
                let neu = APIClient.NeueZahlung(
                    betrag: Euro.fuerServer(cent), art: anzahlung ? "anzahlung" : "gesamt",
                    kunde: e.kunde.leerAlsNil, email: e.email.trimmingCharacters(in: .whitespaces).lowercased().leerAlsNil,
                    beschreibung: e.beschreibung.leerAlsNil, sitzungen: anzahlung ? nil : e.sitzungen.leerAlsNil,
                    heute: !anzahlung && heute ? true : nil, trinkgeld: trinkgeld,
                    gesamtpreisCent: anzahlung ? gesamtpreisCent : nil)
                let r = try await APIClient.shared.zahlungErstellen(neu)
                fertig(r)
            } catch {
                // Netzfehler: Der Server hat den Link vielleicht schon angelegt → erst nachsehen (wie 1.1)
                if (error as? APIFehler)?.code == "netz", let r = await schonErstellt(cent: cent, vorher: vorherIds) {
                    fertig(r)
                    return
                }
                fehler = fehlerText(error)
                if (error as? APIFehler)?.status == 409 { await portal.laden() }
            }
        }
    }

    private func fertig(_ r: ZahlungErstellt) {
        portal.aktualisieren(r.zahlung)
        entwurf = KasseEntwurf()
        eingabe.leeren()
        gesamtpreisCent = nil
        heute = false
        app.oeffnen(.linkFertig(r))
        Task { await HeuteStore.shared.laden(portal: portal) }
    }

    private func schonErstellt(cent: Int, vorher: Set<String>) async -> ZahlungErstellt? {
        for warten in [0.0, 1.5, 3.0] {
            if warten > 0 { try? await Task.sleep(for: .seconds(warten)) }
            await portal.laden()
            if let z = KasseWiederfinden.neuerLink(in: portal.zahlungen, cent: cent, vorher: vorher),
               let einzeln = try? await APIClient.shared.zahlung(z.id), let link = einzeln.link {
                return ZahlungErstellt(zahlung: einzeln.zahlung, link: link, whatsappText: einzeln.whatsappText, hinweis: nil)
            }
        }
        return nil
    }
}

/// Eingabefeld in B: Beschriftung über grauer Fläche
struct EingabeB: View {
    let titel: String
    @Binding var text: String
    var platzhalter: String?
    var tastatur: UIKeyboardType = .default
    var grossschreibung: TextInputAutocapitalization = .sentences
    var kennung: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(titel).bText(14, .semibold).accessibilityHidden(true)
            TextField(titel, text: $text, prompt: Text(platzhalter ?? titel).foregroundStyle(Color.bLeise))
                .accessibilityLabel(titel)
                .keyboardType(tastatur)
                .textInputAutocapitalization(tastatur == .emailAddress ? .never : grossschreibung)
                .autocorrectionDisabled(tastatur == .emailAddress)
                .bText(16)
                .padding(.horizontal, 14)
                .frame(minHeight: 48)
                .background(Color.bFlaeche, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .accessibilityIdentifier(kennung ?? "feld.\(titel)")
        }
    }
}

/// Kunde, E-Mail, Motiv, Sitzungen (alles freiwillig). Keine Kunden-Kartei: nur für diesen Link.
struct KasseDetailsBlatt: View {
    @Binding var entwurf: KasseEntwurf
    @Binding var heute: Bool
    let anzahlung: Bool
    let gutscheinWort: Bool
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BlattKopfB(titel: "Für wen ist der Link?", unter: "Alles freiwillig. Steht auf der Zahlseite.") { dismiss() }
                .padding(.top, 18)
            ScrollView {
                VStack(spacing: 12) {
                    EingabeB(titel: Texte.Kasse.kunde, text: $entwurf.kunde, platzhalter: Texte.Kasse.kundeBeispiel, grossschreibung: .words,
                             kennung: "details.kunde")
                    EingabeB(titel: Texte.Kasse.email, text: $entwurf.email, platzhalter: Texte.Kasse.emailBeispiel, tastatur: .emailAddress,
                             kennung: "details.email")
                    EingabeB(titel: Texte.Kasse.motiv, text: $entwurf.beschreibung, platzhalter: Texte.Kasse.motivBeispiel, kennung: "details.motiv")
                    if !anzahlung {
                        EingabeB(titel: Texte.Kasse.sitzungen, text: $entwurf.sitzungen, platzhalter: Texte.Kasse.sitzungenBeispiel)
                        Toggle(isOn: $heute) { Text("Kunde wird heute tätowiert").bText(15, .semibold) }
                            .tint(Color.bDunkel).frame(minHeight: 44)
                            .accessibilityIdentifier("heute-im-studio")
                    }
                    if gutscheinWort { HinweisB(symbol: "info.circle", text: KlarnaTexte.gutscheinHinweis) }
                }
                .padding(.top, 16)
            }
            Button("Fertig") { dismiss() }.buttonStyle(.hauptB).padding(.bottom, 8)
                .accessibilityIdentifier("details.fertig")
        }
        .padding(.horizontal, 20)
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
    }
}

/// Gesamtpreis bei Anzahlung eintippen
struct GesamtpreisBlatt: View {
    @Binding var cent: Int?
    let mindestens: Int
    @Environment(\.dismiss) private var dismiss
    @State private var eingabe = BetragEingabe()

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            BlattKopfB(titel: "Gesamtpreis", unter: "Den Rest zahlt dein Kunde im Studio.") { dismiss() }
                .padding(.top, 18)
            BetragB(cent: eingabe.cent ?? 0, groesse: 48).frame(maxWidth: .infinity).padding(.top, 18)
            if let c = eingabe.cent, c < mindestens {
                Text("Mindestens so viel wie die Anzahlung (\(Euro.text(mindestens))).").bText(13, farbe: .bRot).frame(maxWidth: .infinity)
            } else if let c = eingabe.cent {
                Text("Rest \(Euro.text(c - mindestens)) im Studio").bText(13, farbe: .bLeise).frame(maxWidth: .infinity)
            }
            Ziffernblock(eingabe: $eingabe).padding(.top, 14)
            HStack(spacing: 10) {
                Button("Ohne Gesamtpreis") { cent = nil; dismiss() }.buttonStyle(ZweitKnopfB(hoehe: 54))
                Button("Übernehmen") { cent = eingabe.cent; dismiss() }.buttonStyle(.hauptB)
                    .disabled((eingabe.cent ?? 0) < max(1, mindestens))
                    .accessibilityIdentifier("gesamtpreis.uebernehmen")
            }
            .padding(.top, 14)
            Spacer(minLength: 8)
        }
        .padding(.horizontal, 20)
        .background(Color.bBlatt)
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .onAppear { if let c = cent { eingabe = BetragEingabe(text: Self.text(c)) } }
    }

    static func text(_ c: Int) -> String { c % 100 == 0 ? "\(c / 100)" : String(format: "%d,%02d", c / 100, c % 100) }
}

import SwiftUI
import Observation

enum HauptTab: Hashable, CaseIterable {
    case heute, kasse, zahlungen, gutscheine, werbung

    var kennung: String {
        switch self {
        case .heute: "heute"
        case .kasse: "kasse"
        case .zahlungen: "zahlungen"
        case .gutscheine: "gutscheine"
        case .werbung: "werbung"
        }
    }
}

/// Sprungziel aus einer Push-Mitteilung
enum Sprungziel: Equatable {
    case zahlung(String)
    case auszahlungen
}

/// Zentraler Zustand der App: Anmeldung, Tabs, Sprungziele, Portal-Daten.
@MainActor
@Observable
final class AppState {
    static let shared = AppState()

    enum Phase: Equatable {
        case start, anmeldung, einrichtung, bereit
    }

    var phase: Phase = .start
    var tab: HauptTab = .heute
    /// Navigationspfad je Reiter (Sprünge aus Heute, Mitteilungen, Kürzel → Konto)
    var pfade: [HauptTab: NavigationPath] = [:]
    /// iPad (reguläre Breite): erste Ebene der Detail-Spalte je Reiter mit Liste links (Zahlungen, Gutscheine).
    /// Auf dem iPhone immer leer, dort läuft alles über `pfade`.
    var auswahl: [HauptTab: ZielB] = [:]
    /// Reguläre Breite (iPad, breites Fenster): Zahlungen und Gutscheine mit Liste links und Detail rechts
    var breit = false
    /// Aus „Heute“: Kasse öffnen und gleich Tap to Pay vorwählen
    var kasseTapToPay = false
    var sprungziel: Sprungziel?
    /// Sprung in einen Abschnitt des Tabs „Werbung“ (z. B. aus der Checkliste: „QR-Code an die Theke“ → Zahlseite)
    var werbungSprung: WerbungAbschnitt?
    /// Wird bei jeder Zahlungs-Mitteilung hochgezählt (offenes Zahlungslink-Sheet lädt dann sofort neu)
    var pushZahlung: (id: String, zaehler: Int)?
    var sitzung: SitzungInfo?
    /// Abo gesperrt (Server: 403 zugang_gesperrt). Die App zeigt dann nur „Zugang gesperrt“.
    var zugangGesperrt = false
    /// Kurze Meldung nach dem automatischen Abmelden
    var abmeldeHinweis: String?

    let portal = PortalStore()
    let sperre = SperreManager()

    private init() {}

    /// Beim Start: Schlüsselbund aufräumen (Neuinstallation), Token laden, Sperre prüfen.
    func starten() async {
        Einstellungen.ersterStartAufraeumen()
        #if DEBUG
        // Nur Debug (UI-Tests): Startargument -TFZuruecksetzen YES beginnt ohne Anmeldung und ohne offene Registrierung
        if UserDefaults.standard.bool(forKey: "TFZuruecksetzen") {
            KeychainStore.loeschen()
            RegistrierungSpeicher.loeschen()
            Einstellungen.abmelden()
            StudioTokens.alleVergessen()
        }
        #endif
        guard let token = KeychainStore.lesen(), let info = Einstellungen.sitzung else {
            KeychainStore.loeschen()
            phase = .anmeldung
            return
        }
        await APIClient.shared.setzeToken(token)
        sitzung = info
        portal.cacheLaden()
        sperre.beimStart()
        phase = Einstellungen.einrichtungFertig ? .bereit : .einrichtung
        if Einstellungen.einrichtungFertig { PushManager.shared.beiStartRegistrieren() }
        StudioTokens.merken(token, info: info)
        Task { await StudioWechselStore.shared.laden() }
    }

    /// Nach erfolgreicher Anmeldung
    func angemeldet(token: String, geraet: Geraet, studio: StudioKurz, email: String) async {
        // Neue Anmeldung: gemerkte Tokens anderer Studios gehören zur vorigen Anmeldung → verwerfen (nie fremde Sitzung übernehmen)
        StudioTokens.alleVergessen()
        KeychainStore.speichern(token)
        await APIClient.shared.setzeToken(token)
        let info = SitzungInfo(geraetId: geraet.id, rolle: geraet.rolle ?? "inhaber", studioId: studio.id,
                               firma: studio.firma ?? "", email: email)
        Einstellungen.sitzung = info
        sitzung = info
        abmeldeHinweis = nil
        sperre.entsperrt()
        tab = .heute
        phase = Einstellungen.einrichtungFertig ? .bereit : .einrichtung
        // Der Server legt bei jeder Anmeldung ein neues Gerät ohne Push-Token an: gemerkten Token gleich schicken
        PushManager.shared.nachAnmeldung()
        StudioTokens.merken(token, info: info)
        Task { await StudioWechselStore.shared.laden() }
    }

    /// Studio-Wechsel am Konto-Knopf (eine Adresse, mehrere Studios). Gemerktes Token des Zielstudios wird wiederverwendet,
    /// sonst holt POST /api/app/wechseln ein neues (ohne Code). Das bisherige Studio bleibt auf diesem Gerät angemeldet,
    /// darum kommen Mitteilungen aller Studios weiter an.
    func studioWechseln(zu ziel: StudioWahl) async {
        let w = StudioWechselStore.shared
        guard let info = sitzung, ziel.id != info.studioId, w.wechseltZu == nil, let aktuell = KeychainStore.lesen() else { return }
        w.wechseltZu = ziel.id
        w.fehler = nil
        defer { w.wechseltZu = nil }
        StudioTokens.merken(aktuell, info: info)
        var neu: (token: String, info: SitzungInfo, frisch: Bool)?
        if let t = StudioTokens.token(ziel.id), let i = StudioTokens.info(ziel.id), i.email.lowercased() == info.email.lowercased(),
           await APIClient.shared.tokenGueltig(t) == true {
            neu = (t, i, false)
        } else {
            do {
                let a = try await APIClient.shared.wechseln(studioId: ziel.id, geraet: GeraetInfo.angaben())
                guard let t = a.token, let g = a.geraet, let s = a.studio else { throw APIFehler.unbekannt }
                neu = (t, SitzungInfo(geraetId: g.id, rolle: g.rolle ?? ziel.rolle ?? "inhaber", studioId: s.id,
                                      firma: s.firma ?? ziel.firma ?? "", email: info.email), true)
            } catch {
                StudioTokens.vergessen(ziel.id)
                w.fehler = (error as? APIFehler)?.meldung ?? Texte.Fehler.unbekannt
                return
            }
        }
        guard let neu else { return }
        StudioTokens.merken(neu.token, info: neu.info)
        KeychainStore.speichern(neu.token)
        await APIClient.shared.setzeToken(neu.token)
        Einstellungen.sitzung = neu.info
        // Daten des bisherigen Studios verwerfen
        ZahlungenCache.loeschen()
        Einstellungen.zahlseite = nil
        Einstellungen.studioName = nil
        Einstellungen.kasseEntwurf = nil
        portal.leeren()
        WerbungStore.shared.leeren()
        StudioMehrStore.shared.leeren()
        HeuteStore.shared.leeren()
        sprungziel = nil
        pfade = [:]
        auswahl = [:]
        tab = .heute
        sitzung = neu.info
        if neu.frisch { PushManager.shared.nachAnmeldung() }
        await portal.laden()
        await w.laden()
    }

    func einrichtungFertig() {
        Einstellungen.einrichtungFertig = true
        phase = .bereit
        // Auch wenn die Einrichtung nicht nach Mitteilungen fragt (schon entschieden): neu bei APNs registrieren
        PushManager.shared.beiStartRegistrieren()
    }

    /// Dieses Gerät abmelden (Server) und lokal alles löschen
    func abmelden() async {
        // Andere Studios dieses Geräts (Studio-Wechsel) ebenfalls abmelden, sonst kämen deren Mitteilungen weiter
        let aktiv = sitzung?.studioId
        for id in StudioTokens.ids where id != aktiv {
            if let t = StudioTokens.token(id) { await APIClient.shared.abmelden(token: t) }
        }
        try? await APIClient.shared.abmelden()  // ds-ok: Abmelden klappt lokal immer, Server-Abmeldung ist nur Aufräumen
        await lokalAbmelden()
    }

    /// Token, Zwischenspeicher und Einstellungen löschen
    func lokalAbmelden(hinweis: String? = nil) async {
        KeychainStore.loeschen()
        await APIClient.shared.setzeToken(nil)
        ZahlungenCache.loeschen()
        Einstellungen.abmelden()
        portal.leeren()
        WerbungStore.shared.leeren()
        StudioMehrStore.shared.leeren()
        StudioTokens.alleVergessen()
        StudioWechselStore.shared.leeren()
        sitzung = nil
        zugangGesperrt = false
        sprungziel = nil
        sperre.entsperrt()
        abmeldeHinweis = hinweis
        tab = .heute
        pfade = [:]
        auswahl = [:]
        phase = .anmeldung
    }

    /// 401 vom Server (Token widerrufen, „auf allen Geräten abmelden“, Adresse entfernt …)
    func sitzungAbgelaufen() {
        guard phase != .anmeldung else { return }
        Task { await lokalAbmelden(hinweis: Texte.Anmelden.abgelaufen) }
    }

    /// Push-Mitteilung angetippt
    func mitteilungGeoeffnet(typ: String?, zahlungId: String?, payoutId: String?) {
        guard sitzung != nil else { return }
        switch typ {
        case "auszahlung":
            tab = .zahlungen
            sprungziel = .auszahlungen
        default:
            if let zahlungId {
                tab = .zahlungen
                sprungziel = .zahlung(zahlungId)
            }
        }
    }

    /// Push-Mitteilung im Vordergrund erhalten
    func mitteilungErhalten(typ: String?, zahlungId: String?) {
        if typ == "zahlung", let zahlungId {
            pushZahlung = (zahlungId, (pushZahlung?.zaehler ?? 0) + 1)
        }
        Task { await portal.laden() }
    }
}

/// Portal-Daten (GET /api/portal), geteilt von allen Tabs
@MainActor
@Observable
final class PortalStore {
    var studio: Studio?
    var zahlungen: [Zahlung] = []
    var kpis: KPIs?
    var config = PortalConfig()
    var laedt = false
    var fehler: String?
    var geladenAm: Date?

    var gutscheine: [Zahlung] { zahlungen.filter(\.zeigtInGutscheinListe) }

    func cacheLaden() {
        if zahlungen.isEmpty, let c = ZahlungenCache.laden() { zahlungen = c }
    }

    func laden() async {
        laedt = true
        defer { laedt = false }
        do {
            // Einmal holen, für Kasse und Konto lesen (kein zweites GET /api/portal durch den StudioMehrStore)
            let a = try await APIClient.shared.portalBeide()
            uebernehmen(a)
            fehler = nil
        } catch is CancellationError {
        } catch {
            fehler = fehlerText(error)
        }
    }

    func uebernehmen(_ a: PortalAntwort) {
        studio = a.studio
        zahlungen = a.zahlungen.sorted { ($0.createdAt ?? "") > ($1.createdAt ?? "") }
        kpis = a.kpis
        if let c = a.config { config = c }
        geladenAm = .now
        ZahlungenCache.speichern(zahlungen)
        if let z = a.studio.zahlseite { Einstellungen.zahlseite = z }
        Einstellungen.studioName = a.studio.name
    }

    /// Einzelne Zahlung in der Liste ersetzen bzw. vorne einfügen
    func aktualisieren(_ z: Zahlung) {
        let alt = zahlungen.first { $0.id == z.id }
        // Unverändert (z. B. Abfrage alle 3 s im Zahlungslink-Blatt): nichts neu auf die Platte schreiben
        if alt == z { return }
        if let i = zahlungen.firstIndex(where: { $0.id == z.id }) { zahlungen[i] = z } else { zahlungen.insert(z, at: 0) }
        ZahlungenCache.speichern(zahlungen)
        // Kennzahlen (Umsatz, Anzahl, offene Links) rechnet der Server: bei neuem Link oder geändertem Status neu holen
        if alt == nil || alt?.status != z.status { kennzahlenNeuLaden() }
    }

    private var kennzahlenTask: Task<Void, Never>?
    private func kennzahlenNeuLaden() {
        kennzahlenTask?.cancel()
        kennzahlenTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled, let self else { return }
            if let a = try? await APIClient.shared.portalBeide() { self.uebernehmen(a) }  // ds-ok: Hintergrund-Nachladen der Kennzahlen; einen Fehler zeigt das nächste portal.laden() mit Stand-Zeile
        }
    }

    func leeren() {
        studio = nil
        zahlungen = []
        kpis = nil
        config = PortalConfig()
        fehler = nil
        geladenAm = nil
    }
}

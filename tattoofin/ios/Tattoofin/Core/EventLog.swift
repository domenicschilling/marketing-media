import Foundation
import UIKit

/// Nutzungsmessung (Mess-Protokoll der DSX-Apps, 18.12.2026): wenige feste Ereignisse über den eigenen Server
/// (`POST /api/app/events`, ohne Anmeldung). Keine Fremd-SDKs, kein Tracking, keine Konto-Daten.
/// Jedes Ereignis trägt nur eine zufällige Geräte-Nummer (`dev`), die beim ersten Start erzeugt wird und nur in dieser App
/// (UserDefaults) liegt: nicht IDFV, nicht IDFA, nicht Schlüsselbund. Beim Löschen der App ist sie weg.
/// Nie Namen, Mails, Nummern, Beträge, Texte oder Konto-IDs in `props`.
/// Ereignisse warten auf dem Gerät (höchstens 200) und gehen gebündelt raus (höchstens 50 je Aufruf).
@MainActor final class EventLog {
    static let shared = EventLog()

    enum Name: String {
        /// jeder Kaltstart
        case appStart = "app_start"
        /// Studio-Konto angelegt (Kauf bestätigt, Server hat das Konto erzeugt), nicht bei Anmeldung in ein bestehendes Konto
        case kontoAngelegt = "konto_angelegt"
        /// Apple-Abo gekauft und vom Server bestätigt (nicht „Wiederherstellen“); props `produkt`
        case aboGestartet = "abo_gestartet"
        /// erstes Mal je Gerät: in der App erscheint eine Zahlung eines Kunden als bezahlt
        case erstZahlung = "erste_zahlung"
    }

    private let queueKey = "tf.events.queue"
    private let deviceKey = "tf.events.device"
    private let zahlungKey = "tf.events.erstezahlung"   // "ja" = gemeldet, "basis" = schon beim ersten Laden Zahlungen da (bestehendes Studio)
    private var queue: [[String: Any]]
    private var flushing = false
    private let maxQueue = 200

    /// Unter Tests (XCTest läuft) wird nichts gespeichert und nichts gesendet
    private let unterTest = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil

    private init() {
        queue = (UserDefaults.standard.array(forKey: queueKey) as? [[String: Any]]) ?? []
    }

    private static let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    /// Zufällige Geräte-Nummer, beim ersten Start erzeugt
    private var geraeteNummer: String {
        if let v = UserDefaults.standard.string(forKey: deviceKey), !v.isEmpty { return v }
        let neu = UUID().uuidString.lowercased()
        UserDefaults.standard.set(neu, forKey: deviceKey)
        return neu
    }

    /// Ereignis vormerken (props nur feste, unpersönliche Werte)
    func log(_ name: Name, props: [String: String] = [:]) {
        guard !unterTest else { return }
        var e: [String: Any] = [
            // Eigene id je Ereignis: Der Server speichert jede id nur einmal. Geht dasselbe Paket später nochmal raus
            // (iOS friert die App ein, bevor die Antwort da ist), entstehen keine Doppelten.
            "id": UUID().uuidString.lowercased(),
            "event": name.rawValue,
            "at": Self.iso.string(from: Date()),
            "app": APIClient.appVersionText,
            "os": UIDevice.current.systemVersion,
            "dev": geraeteNummer,
        ]
        if !props.isEmpty { e["props"] = props }
        queue.append(e)
        if queue.count > maxQueue { queue.removeFirst(queue.count - maxQueue) }
        save()
    }

    /// Zahlungsliste angesehen: beim allerersten Mal je Gerät, dass eine Zahlung als bezahlt erscheint, `erste_zahlung`.
    /// Hatte schon das erste Laden bezahlte Zahlungen (bestehendes Studio, neues Gerät), zählt das nicht als erste Zahlung.
    /// Aufrufen mit frischen Daten vom Server (nicht aus dem Zwischenspeicher), vor `zahlungenGeladen`.
    func zahlungenGesehen(_ zahlungen: [Zahlung]) {
        guard !unterTest, UserDefaults.standard.string(forKey: zahlungKey) == nil else { return }
        guard zahlungen.contains(where: \.istBezahlt) else { return }
        if hatSchonGeladen {
            UserDefaults.standard.set("ja", forKey: zahlungKey)
            log(.erstZahlung)
        } else {
            UserDefaults.standard.set("basis", forKey: zahlungKey)
        }
    }

    /// Zahlungsliste war schon einmal (ohne bezahlte Zahlung) geladen: dann ist eine spätere bezahlte Zahlung wirklich neu
    private var hatSchonGeladen: Bool { UserDefaults.standard.bool(forKey: "tf.events.zahlungenGeladen") }

    /// Merken, dass die Liste einmal vom Server kam (ohne bezahlte Zahlung)
    func zahlungenGeladen(_ zahlungen: [Zahlung]) {
        guard !unterTest else { return }
        if !zahlungen.contains(where: \.istBezahlt) { UserDefaults.standard.set(true, forKey: "tf.events.zahlungenGeladen") }
    }

    /// Gebündelt senden. Ohne Netz oder bei Fehlern bleiben die Ereignisse für den nächsten Versuch liegen.
    func flush() {
        guard !unterTest, !flushing, !queue.isEmpty else { return }
        flushing = true
        let batch = Array(queue.prefix(50))
        // Im Hintergrund noch kurz weiterlaufen lassen, damit das Senden nicht mitten drin eingefroren wird
        var bgTask = UIBackgroundTaskIdentifier.invalid
        bgTask = UIApplication.shared.beginBackgroundTask(withName: "Tattoofin Nutzungsmessung") {
            UIApplication.shared.endBackgroundTask(bgTask)
            bgTask = .invalid
        }
        Task {
            defer {
                flushing = false
                if bgTask != .invalid { UIApplication.shared.endBackgroundTask(bgTask); bgTask = .invalid }
            }
            var req = URLRequest(url: APIClient.basisURL().appending(path: "api/app/events"))
            req.httpMethod = "POST"
            req.timeoutInterval = 20
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            guard let body = try? JSONSerialization.data(withJSONObject: ["events": batch]) else { return }
            req.httpBody = body
            guard let (_, response) = try? await URLSession.shared.data(for: req),
                  let status = (response as? HTTPURLResponse)?.statusCode else { return }
            // 4xx (außer 429): Server nimmt das Stück nie an, verwerfen statt ewig zu wiederholen
            guard (200..<300).contains(status) || (status >= 400 && status < 500 && status != 429) else { return }
            queue.removeFirst(min(batch.count, queue.count))
            save()
            if !queue.isEmpty { flush() }
        }
    }

    private func save() {
        UserDefaults.standard.set(queue, forKey: queueKey)
    }
}

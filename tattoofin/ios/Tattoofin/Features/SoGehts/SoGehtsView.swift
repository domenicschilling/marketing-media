import AVKit
import Observation
import SwiftUI

/// „So geht's“: Erklärvideo mit Kapiteln. Das Kapitel „App auf den Startbildschirm“ (Web-App) fehlt und wird beim Abspielen übersprungen.
struct SoGehtsView: View {
    @Environment(WerbungStore.self) private var werbung
    @State private var spieler = SoGehtsSpieler()

    private var basis: URL { APIClient.basisURL() }
    private var info: SoGehtsInfo? { werbung.werbung?.soGehts }
    private var kapitel: [VideoKapitel] {
        // Vom Server (schon ohne Web-App-Kapitel), zur Sicherheit noch einmal gefiltert
        let k = (info?.kapitel?.isEmpty == false ? info!.kapitel! : WerbungRegeln.SoGehts.kapitel)
        return k.filter { $0.name != WerbungRegeln.SoGehts.ohneName }
    }

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        GelbSeite(zurueck: { dismiss() }) {
            SeitenTitel(WerbungTexte.soGehtsTitel)
        } rechts: {
            EmptyView()
        } inhalt: {
            VStack(alignment: .leading, spacing: 16) {
                AbsatzB(WerbungTexte.soGehtsText)

                Group {
                    if let p = spieler.player, !spieler.status.fehler {
                        VideoPlayer(player: p).accessibilityLabel(WerbungTexte.soGehtsLabel)
                    } else {
                        Button { spieler.neu(); starten(ab: 0) } label: {
                            ZStack {
                                Color.tfBlau
                                AsyncImage(url: WerbungRegeln.adresse(info?.poster ?? WerbungRegeln.SoGehts.poster, basis: basis)) { b in
                                    b.resizable().scaledToFill()
                                } placeholder: {
                                    Image(.figur).resizable().scaledToFit().frame(width: 90).opacity(0.6)
                                }
                                Image(systemName: spieler.status.fehler ? "arrow.clockwise" : "play.fill")
                                    .font(.system(size: 28, weight: .bold))  // ds-ok: Abspielsymbol auf dem Video, Knopf hat Beschriftung
                                    .foregroundStyle(Color.tfBlau)
                                    .frame(width: 76, height: 76)
                                    .background(Color.bGelb, in: Circle())
                                    .overlay(Circle().stroke(Color.tfBlau, lineWidth: 2))
                                    .shadow(color: .black.opacity(0.25), radius: 8, y: 3)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(spieler.status.fehler ? "\(WerbungTexte.videoFehler) \(WerbungTexte.nochmal)" : "\(WerbungTexte.soGehtsLabel). \(WerbungTexte.abspielen)")
                    }
                }
                .aspectRatio(9.0 / 16.0, contentMode: .fit)
                .frame(maxHeight: 520)
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .frame(maxWidth: .infinity)

                if spieler.status.fehler { FehlerZeile(text: WerbungTexte.videoFehler) }

                VStack(alignment: .leading, spacing: 0) {
                    // Ohne Zahl: Das Video zählt seine Kapitel selbst (mit dem Web-Kapitel), das passt sonst nicht zusammen
                    UeberB(WerbungTexte.kapitel, groesse: 18)
                    ForEach(Array(kapitel.enumerated()), id: \.element.id) { i, k in
                        let an = spieler.laeuft && aktuell == i
                        LinieB()
                        Button { starten(ab: k.ab) } label: {
                            HStack(spacing: 12) {
                                Text(Self.zeit(k.ab))
                                    .bText(14, .semibold, farbe: an ? .tfBlau : .bLeise)
                                    .padding(.horizontal, 8)
                                    .frame(minWidth: 52, minHeight: 28)
                                    .background(an ? Color.bGelb : Color.bFlaeche, in: Capsule())
                                Text(k.name)
                                    .bText(16, an ? .bold : .regular)
                                    .fixedSize(horizontal: false, vertical: true)
                                Spacer(minLength: 0)
                                if an { Image(systemName: "speaker.wave.2.fill").foregroundStyle(Color.bText).accessibilityHidden(true) }
                            }
                            .frame(minHeight: 52)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(k.name), ab \(Self.gesprochen(k.ab))")
                        .accessibilityAddTraits(an ? .isSelected : [])
                    }
                    LinieB()
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text(info?.hinweis ?? WerbungTexte.soGehtsFuss).bText(12, farbe: .bLeise).fixedSize(horizontal: false, vertical: true)
                    // Klarna-Fußnote nur mit Klarna dauerhaft (Server: soGehts.fussnote), sonst ein kurzer Satz
                    if werbung.klarnaMaterial {
                        KlarnaFussnote(text: info?.fussnote ?? WerbungTexte.fussnote)
                    } else {
                        Text(info?.ohneKlarna ?? WerbungTexte.soGehtsOhneKlarna).bText(12, farbe: .bLeise)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
        }
        .task { await werbung.laden() }
        .onDisappear { spieler.anhalten() }
    }

    private var aktuell: Int {
        var a = 0
        for (i, k) in kapitel.enumerated() where spieler.zeit >= k.ab - 0.2 { a = i }
        return a
    }

    private func starten(ab: Double) {
        guard let u = WerbungRegeln.adresse(info?.url ?? WerbungRegeln.SoGehts.video, basis: basis) else { return }
        spieler.abspielen(u, ab: ab)
    }

    static func zeit(_ s: Double) -> String {
        let t = Int(s.rounded())
        return "\(t / 60):" + String(format: "%02d", t % 60)
    }

    static func gesprochen(_ s: Double) -> String {
        let t = Int(s.rounded())
        let m = t / 60, sek = t % 60
        if m == 0 { return "\(sek) Sekunden" }
        return sek == 0 ? "\(m) Minuten" : "\(m) Minuten \(sek)"
    }
}

/// Player mit Zeitbeobachtung: aktuelles Kapitel hervorheben, Web-App-Teil überspringen
@MainActor
@Observable
final class SoGehtsSpieler {
    var player: AVPlayer?
    var zeit: Double = 0
    var laeuft = false
    let status = VideoLadeStatus()
    @ObservationIgnored private var beobachter: Any?

    /// Nach einem Ladefehler: Player verwerfen, damit „Nochmal versuchen“ neu lädt
    func neu() {
        guard status.fehler else { return }
        if let b = beobachter { player?.removeTimeObserver(b) }
        beobachter = nil
        player = nil
        laeuft = false
        status.zuruecksetzen()
    }

    func abspielen(_ url: URL, ab: Double) {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)  // ds-ok: Ton-Kategorie optional, Video spielt trotzdem
        neu()
        if player == nil {
            let item = AVPlayerItem(url: url)
            status.beobachten(item)
            let p = AVPlayer(playerItem: item)
            player = p
            beobachter = p.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] t in
                MainActor.assumeIsolated { self?.tick(t.seconds) }
            }
        }
        let ziel = WerbungRegeln.SoGehts.ueberspringen.contains(ab) ? WerbungRegeln.SoGehts.ueberspringen.upperBound : ab
        player?.seek(to: CMTime(seconds: ziel, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
        player?.play()
        laeuft = true
        zeit = ziel
    }

    private func tick(_ s: Double) {
        guard s.isFinite else { return }
        zeit = s
        // Teil „App auf den Startbildschirm“ (nur Web-App) überspringen
        let b = WerbungRegeln.SoGehts.ueberspringen
        if s >= b.lowerBound && s < b.upperBound - 0.3 {
            player?.seek(to: CMTime(seconds: b.upperBound, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
        }
    }

    func anhalten() {
        player?.pause()
    }
}

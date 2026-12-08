import AVKit
import SwiftUI

/// Inhalt für das Teilen-Menü (als Sheet-Element)
struct TeilenInhalt: Identifiable {
    let id = UUID()
    let dinge: [Any]
}

/// Posting-Text zum Lesen (auswählbar)
struct PostingText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.dm(.footnote))
            .foregroundStyle(Color.tfTinte)
            .textSelection(.enabled)
            .fixedSize(horizontal: false, vertical: true)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.tfHintergrund, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(Color.tfLinie, lineWidth: 1))
    }
}

/// Video mit Vorschaubild: lädt erst beim Antippen (spart Datenvolumen), dann normaler iOS-Player.
/// Lädt das Video nicht (kein Internet), erscheint ein kurzer Hinweis mit „Nochmal versuchen“.
struct PosterVideo: View {
    let video: URL
    let poster: URL?
    let seitenverhaeltnis: CGFloat
    let label: String

    @State private var player: AVPlayer?
    @State private var status = VideoLadeStatus()

    var body: some View {
        ZStack {
            if let player, !status.fehler {
                VideoPlayer(player: player)
                    .accessibilityLabel(label)
            } else {
                Button { abspielen() } label: {
                    ZStack {
                        Color.tfBlau
                        AsyncImage(url: poster) { bild in
                            bild.resizable().scaledToFill()
                        } placeholder: {
                            Image(.figur).resizable().scaledToFit().frame(width: 90).opacity(0.6)
                        }
                        Image(systemName: status.fehler ? "arrow.clockwise.circle.fill" : "play.circle.fill")
                            .font(.system(size: 64))  // ds-ok: Abspielsymbol auf dem Video (64 pt), Knopf hat Beschriftung
                            .symbolRenderingMode(.palette)
                            .foregroundStyle(Color.tfBlau, Color.tfGelb)
                            .shadow(radius: 6)
                    }
                }
                .buttonStyle(.plain)
                .accessibilityLabel(status.fehler ? "\(WerbungTexte.videoFehler) \(WerbungTexte.nochmal)" : "\(label). \(WerbungTexte.abspielen)")
            }
        }
        .aspectRatio(seitenverhaeltnis, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.tfLinie, lineWidth: 1))
        .overlay(alignment: .bottom) {
            if status.fehler {
                Text(WerbungTexte.videoFehler)
                    .font(.dm(.footnote, weight: .semibold))
                    .foregroundStyle(Color.tfBlau)
                    .multilineTextAlignment(.center)
                    .padding(8)
                    .frame(maxWidth: .infinity)
                    .background(Color.tfGelbHell.opacity(0.95))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .padding(8)
                    .accessibilityHidden(true)
            }
        }
        .onChange(of: video) {
            player?.pause()
            player = nil
            status.zuruecksetzen()
        }
        .onDisappear { player?.pause() }
    }

    private func abspielen() {
        // Ton auch bei stummgeschaltetem iPhone (wie jedes Video)
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)  // ds-ok: Ton-Kategorie optional, Video spielt trotzdem
        let item = AVPlayerItem(url: video)
        status.beobachten(item)
        let p = AVPlayer(playerItem: item)
        player = p
        p.play()
    }
}

/// Beobachtet, ob ein Video laden kann (AVPlayerItem.status == .failed → Hinweis statt schwarzem Bild)
@MainActor
@Observable
final class VideoLadeStatus {
    var fehler = false
    @ObservationIgnored private var beobachter: NSKeyValueObservation?
    @ObservationIgnored private var abbruch: NSObjectProtocol?

    func beobachten(_ item: AVPlayerItem) {
        zuruecksetzen()
        beobachter = item.observe(\.status, options: [.new]) { [weak self] i, _ in
            let kaputt = i.status == .failed
            Task { @MainActor in if kaputt { self?.fehler = true } }
        }
        abbruch = NotificationCenter.default.addObserver(forName: AVPlayerItem.failedToPlayToEndTimeNotification, object: item, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.fehler = true }
        }
    }

    func zuruecksetzen() {
        fehler = false
        beobachter?.invalidate()
        beobachter = nil
        if let abbruch { NotificationCenter.default.removeObserver(abbruch) }
        abbruch = nil
    }
}

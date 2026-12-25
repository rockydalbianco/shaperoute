import SwiftUI
import WatchCore

/// Tennis and padel by points (TASK-552 part F6, the user's «Game in alto»
/// of 2026-12-25), in the phone's order (src/match/play/TennisPlay.tsx): the
/// games of the set on, large; the set and the sets won; and a card in two
/// halves, «Us» and «Them», with the points of the game, where a touch is a
/// point to that side. «Undo» and the four taps are MatchView's, under it.
struct TennisScoreView: View {
    let score: TennisScore
    let onPoint: (TennisSide) -> Void

    @ScaledMetric(relativeTo: .largeTitle) private var pointSize: CGFloat = 44

    var body: some View {
        VStack(spacing: 4) {
            VStack(spacing: 0) {
                Text(verbatim: MatchWords.big(score))
                    .font(.system(.title2, design: .rounded).weight(.semibold))
                    .monospacedDigit()
                if let line = MatchWords.line(score) {
                    Text(verbatim: line)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
            }
            .accessibilityElement(children: .combine)
            HStack(spacing: 0) {
                ForEach(TennisSide.allCases, id: \.self) { side in
                    half(side)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
        // As the phone says it after each change (useSpokenScore).
        .onChange(of: score) { _, now in
            AccessibilityNotification.Announcement(MatchWords.spoken(now)).post()
        }
    }

    private func half(_ side: TennisSide) -> some View {
        let word = tr(MatchWords.label(side.rawValue))
        let point = score.point(of: side)
        let said = MatchWords.point(point)
        return Button {
            onPoint(side)
        } label: {
            VStack(spacing: 0) {
                Text(verbatim: word)
                    .font(.footnote.weight(.semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text(verbatim: said)
                    .font(
                        point == .advantage
                            ? .system(.body, design: .rounded).weight(.bold)
                            : .system(size: pointSize, weight: .bold, design: .rounded)
                    )
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(maxHeight: .infinity)
            }
            .padding(6)
            .frame(maxWidth: .infinity, minHeight: 88)
            .foregroundStyle(side == .us ? Color.black : Color.white)
            .background(side == .us ? Color.yellow : Color(white: 0.17))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(score.isOver)
        .accessibilityLabel("\(word): \(said)")
    }
}

/// The words of the score, as the phone writes them (tennisText.ts).
extension MatchWords {
    /// The games of the set on; the sets won once the match is over.
    static func big(_ score: TennisScore) -> String {
        pair(score.isOver ? score.sets : score.games)
    }

    /// «Set 2 · 1–0», «Set 1 · Tie-break»: the sets from the second on; nil
    /// once the match is over, when they are above.
    static func line(_ score: TennisScore) -> String? {
        guard !score.isOver else {
            return nil
        }
        var parts = [setText(score.setNumber)]
        if score.isTieBreak {
            parts.append(tr("Tie-break"))
        }
        if score.sets != .zero {
            parts.append(pair(score.sets))
        }
        return parts.joined(separator: " · ")
    }

    /// «30», «Advantage», or the count of the tie-break.
    static func point(_ point: TennisPoint?) -> String {
        switch point {
        case let .number(number): return String(number)
        case .advantage: return tr("Advantage")
        case nil: return noNumber
        }
    }

    /// «Us: 30, Them: 15. Set 2: 4–3», or the sets once the match is over.
    static func spoken(_ score: TennisScore) -> String {
        guard !score.isOver else {
            return big(score)
        }
        let points = TennisSide.allCases.map {
            "\(tr(label($0.rawValue))): \(point(score.point(of: $0)))"
        }
        return "\(points.joined(separator: ", ")). \(setText(score.setNumber)): \(big(score))"
    }

    private static func pair(_ pair: MatchPair) -> String {
        "\(pair.us)–\(pair.them)"
    }
}

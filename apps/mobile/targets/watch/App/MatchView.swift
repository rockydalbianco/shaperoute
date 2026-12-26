import SwiftUI
import WatchCore

/// The match on the wrist (TASK-552 part F, ADR-0436; the user's choices of
/// 2026-12-16): the phone's buttons, all of them; a short tap on the wrist
/// and, for about a second, the tap with its minute («Goal 23'»); «Undo»
/// below, scrolling down. With the phone the score and the period come from
/// it; without it the buttons count on their own and the taps go with the
/// workout's file. Golf (part F4c) has its hole above, a stroke and a putt
/// counted, the fairway marked, and the two buttons from hole to hole.
/// Tennis and padel (part F6) have their score above, by points
/// (TennisMatchView.swift), then «Undo», then the four taps.
struct MatchView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    @Environment(\.dynamicTypeSize) private var textSize
    /// The tap whose text shows now; nil once its second is over.
    @State private var shown: MatchTapRecord?

    var body: some View {
        if let pad = workouts.matchPad {
            ScrollView {
                VStack(spacing: 6) {
                    if let score = pad.score {
                        TennisScoreView(score: score) { side in
                            workouts.matchTap(side.rawValue)
                        }
                        undo(pad)
                        taps(pad)
                    } else {
                        header(pad)
                        taps(pad)
                        if pad.last != nil {
                            undo(pad)
                        }
                    }
                }
            }
            .onChange(of: pad.flash) { _, flash in
                show(flash)
            }
        }
    }

    /// The buttons, or for about a second the tap just made.
    @ViewBuilder
    private func taps(_ pad: MatchPad) -> some View {
        if let shown {
            Text(MatchWords.tapText(shown, pad: pad))
                .font(.title3.weight(.semibold))
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 90)
                .accessibilityAddTraits(.updatesFrequently)
        } else {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6) {
                ForEach(MatchWords.shownKeys(pad), id: \.self) { key in
                    button(key, pad: pad)
                }
            }
        }
    }

    private func undo(_ pad: MatchPad) -> some View {
        Button {
            workouts.matchUndo()
            shown = nil
        } label: {
            Label(tr("Undo"), systemImage: "arrow.uturn.backward")
        }
        .disabled(pad.last == nil)
    }

    @ViewBuilder
    private func header(_ pad: MatchPad) -> some View {
        if pad.sport == .golf {
            // Golf has no score of two sides: the hole, also without the
            // phone (the wrist moves it on its own).
            Text(MatchWords.hole(pad.hole))
                .font(.headline)
                .frame(maxWidth: .infinity, alignment: .leading)
        } else if let card = pad.card {
            HStack {
                Text("\(card.scoreUs)–\(card.scoreThem)")
                    .font(.headline.monospacedDigit())
                Spacer()
                Text(MatchWords.period(card))
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .accessibilityElement(children: .combine)
        }
    }

    private func button(_ key: String, pad: MatchPad) -> some View {
        let count = pad.count(of: key)
        let word = tr(MatchWords.label(key))
        let spoken: String = MatchWords.isCounted(key) ? "\(word): \(count)" : word
        return Button {
            workouts.matchTap(key)
        } label: {
            VStack(spacing: 0) {
                Text(MatchWords.mark(key, count: count))
                    .font(.title3.monospacedDigit())
                // Golf's words are pairs («Fairway missed»): on two lines, as
                // every long one with the largest texts, so none is cut on
                // the smallest watch.
                Text(word)
                    .font(.caption2)
                    .multilineTextAlignment(.center)
                    .lineLimit(pad.sport == .golf || textSize.isAccessibilitySize ? 2 : 1)
                    .minimumScaleFactor(0.5)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
        }
        .disabled(MatchWords.isOff(key, pad: pad))
        .accessibilityLabel(spoken)
        .accessibilityAddTraits(MatchWords.isMarked(key, count: count) ? .isSelected : [])
    }

    /// The tap's text, for about a second (`MatchPad.flashMs`).
    private func show(_ flash: MatchTapRecord?) {
        shown = flash
        guard let flash else {
            return
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: UInt64(MatchPad.flashMs) * 1_000_000)
            if shown == flash {
                shown = nil
            }
        }
    }
}

/// The words of the match, as the phone writes them (MatchLive.tsx,
/// basketText.ts, tennisText.ts, GolfLive.tsx), in the watch's language.
enum MatchWords {
    /// Golf's two buttons from hole to hole, and its two of the fairway.
    private static let golfMoves = ["previous_hole", "next_hole"]
    private static let golfFairway = ["fairway_hit", "fairway_missed"]
    /// The most holes of a round, as MatchPad keeps it (golfHolesMax).
    private static let golfHolesMax = 18

    static func label(_ key: String) -> String {
        switch key {
        case "goal": return "Goal"
        case "assist": return "Assist"
        case "yellow": return "Yellow card"
        case "red": return "Red card"
        case "two": return "2 points"
        case "three": return "3 points"
        case "free_throw": return "Free throw"
        case "rebound": return "Rebound"
        case "foul": return "Foul"
        case "us": return "Us"
        case "them": return "Them"
        case "ace": return "Ace"
        case "double_fault": return "Double fault"
        case "winner": return "Winning shot"
        case "error": return "Error"
        case "stroke": return "Stroke"
        case "putt": return "Putt"
        case "fairway_hit": return "Fairway hit"
        case "fairway_missed": return "Fairway missed"
        case "previous_hole": return "Previous hole"
        case "next_hole": return "Next hole"
        default: return key
        }
    }

    /// The buttons in the order shown: golf's «‹» on the left and «›» on
    /// the right, as on the phone; the others as the match gives them. By
    /// points, «Us» and «Them» are the two halves of the score instead.
    static func shownKeys(_ pad: MatchPad) -> [String] {
        var keys = pad.keys
        if pad.score != nil {
            keys.removeAll { TennisSide(rawValue: $0) != nil }
        }
        if pad.sport == .golf, let next = keys.firstIndex(of: "next_hole"),
            let previous = keys.firstIndex(of: "previous_hole"), next < previous
        {
            keys.swapAt(next, previous)
        }
        return keys
    }

    /// A button with a count: all but golf's moves and its fairway.
    static func isCounted(_ key: String) -> Bool {
        !golfMoves.contains(key) && !golfFairway.contains(key)
    }

    /// The fairway marked: hit, or missed.
    static func isMarked(_ key: String, count: Int) -> Bool {
        golfFairway.contains(key) && count > 0
    }

    /// No hole before the first, none after the last.
    static func isOff(_ key: String, pad: MatchPad) -> Bool {
        guard pad.sport == .golf else {
            return false
        }
        return (key == "previous_hole" && pad.hole <= 1)
            || (key == "next_hole" && pad.hole >= golfHolesMax)
    }

    /// What a button shows above its word: its sign and its count; the
    /// phone's arrows from hole to hole; the fairway marked or not.
    static func mark(_ key: String, count: Int) -> String {
        switch key {
        case "previous_hole": return "‹"
        case "next_hole": return "›"
        case "fairway_hit", "fairway_missed": return count > 0 ? "●" : "○"
        default:
            let symbol = sign(key)
            return symbol.isEmpty ? String(count) : "\(symbol) \(count)"
        }
    }

    /// «Set 2».
    static func setText(_ number: Int) -> String {
        numbered("Set {number}", number)
    }

    /// «Hole 3».
    static func hole(_ number: Int) -> String {
        numbered("Hole {number}", max(1, number))
    }

    /// The phone's signs on the buttons.
    static func sign(_ key: String) -> String {
        switch key {
        case "goal": return "⚽"
        case "assist": return "🤝"
        case "yellow": return "🟨"
        case "red": return "🟥"
        case "two": return "🏀"
        case "three": return "🎯"
        case "free_throw": return "☝️"
        case "rebound": return "🙌"
        case "foul": return "✋"
        case "ace": return "🎯"
        case "double_fault": return "2️⃣"
        case "winner": return "⚡"
        case "error": return "🤦"
        default: return ""
        }
    }

    /// «2nd half», «Q3», «Set 2», «Half-time».
    static func period(_ card: WatchMatchCard) -> String {
        switch card.sport {
        case .football, .futsal:
            switch card.phase {
            case .before: return ""
            case .break: return tr("Half-time")
            case .period, .over: return tr(card.period >= 2 ? "2nd half" : "1st half")
            }
        case .basketball:
            return card.period == 0 ? "" : numbered("Q{number}", card.period)
        case .tennis, .padel:
            return card.period == 0 ? "" : setText(card.period)
        case .golf:
            return hole(card.period)
        }
    }

    /// «Goal 23'», or the tap alone outside a period. Golf has no minute,
    /// and a move shows the hole it went to.
    static func tapText(_ tap: MatchTapRecord, pad: MatchPad) -> String {
        if pad.sport == .golf {
            return golfMoves.contains(tap.key) ? hole(pad.hole) : tr(label(tap.key))
        }
        let words = "\(sign(tap.key)) \(tr(label(tap.key)))"
        guard let minute = pad.minute(at: tap.atMs) else {
            return words
        }
        return "\(words) \(minute)'"
    }

    private static func numbered(_ text: String, _ number: Int) -> String {
        tr(text).replacingOccurrences(of: "{number}", with: String(number))
    }
}

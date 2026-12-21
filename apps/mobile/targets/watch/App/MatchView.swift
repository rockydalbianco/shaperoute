import SwiftUI
import WatchCore

/// The match on the wrist (TASK-552 part F, ADR-0436; the user's choices of
/// 2026-12-16): the phone's buttons, all of them; a short tap on the wrist
/// and, for about a second, the tap with its minute («Goal 23'»); «Undo»
/// below, scrolling down. With the phone the score and the period come from
/// it; without it the buttons count on their own and the taps go with the
/// workout's file.
struct MatchView: View {
    @EnvironmentObject private var workouts: WorkoutManager
    /// The tap whose text shows now; nil once its second is over.
    @State private var shown: MatchTapRecord?

    var body: some View {
        if let pad = workouts.matchPad {
            ScrollView {
                VStack(spacing: 6) {
                    header(pad)
                    if let shown {
                        Text(MatchWords.tapText(shown, pad: pad))
                            .font(.title3.weight(.semibold))
                            .multilineTextAlignment(.center)
                            .frame(maxWidth: .infinity, minHeight: 90)
                            .accessibilityAddTraits(.updatesFrequently)
                    } else {
                        LazyVGrid(
                            columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 6
                        ) {
                            ForEach(pad.keys, id: \.self) { key in
                                button(key, pad: pad)
                            }
                        }
                    }
                    if pad.last != nil {
                        Button {
                            workouts.matchUndo()
                            shown = nil
                        } label: {
                            Label(tr("Undo"), systemImage: "arrow.uturn.backward")
                        }
                    }
                }
            }
            .onChange(of: pad.flash) { _, flash in
                show(flash)
            }
        }
    }

    @ViewBuilder
    private func header(_ pad: MatchPad) -> some View {
        if let card = pad.card {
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
        return Button {
            workouts.matchTap(key)
        } label: {
            VStack(spacing: 0) {
                Text("\(MatchWords.sign(key)) \(count)")
                    .font(.title3.monospacedDigit())
                Text(word)
                    .font(.caption2)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
        }
        .accessibilityLabel("\(word): \(count)")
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
/// basketText.ts, tennisText.ts), in the watch's language.
enum MatchWords {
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
        default: return key
        }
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
            return card.period == 0 ? "" : numbered("Set {number}", card.period)
        case .golf:
            // Golf's words on the wrist come with part F4c.
            return ""
        }
    }

    /// «Goal 23'», or the tap alone outside a period.
    static func tapText(_ tap: MatchTapRecord, pad: MatchPad) -> String {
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

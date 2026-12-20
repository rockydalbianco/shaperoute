import Foundation

/// What VoiceOver says on the wrist where the screen shows a sign (TASK-587):
/// the English texts the watch translates, all already approved and
/// translated in the app. The turns are the voice guide's (src/voice/), the
/// zones the app's names of the heart rate zones; the watch's .strings have
/// them all (src/watch/watchTexts.ts).
public enum WatchSpeech {
    /// The voice guide's words for each turn the engine names
    /// (src/voice/en.ts, `turns`).
    public static let turns: [String: String] = [
        "depart": "Head out",
        "left": "Turn left",
        "right": "Turn right",
        "sharp-left": "Turn sharp left",
        "sharp-right": "Turn sharp right",
        "straight": "Continue straight",
        "u-turn": "Make a U-turn",
    ]

    /// The app's names of the five heart rate zones, the easy one first.
    public static let zones = [
        "Zone 1 Recovery", "Zone 2 Endurance", "Zone 3 Tempo", "Zone 4 Threshold", "Zone 5 Max",
    ]

    /// An arrow this close to straight up says «straight on»; this far round
    /// a U-turn; between, a turn, sharp past `sharpDeg`.
    static let straightDeg = 30.0
    static let sharpDeg = 120.0
    static let uTurnDeg = 150.0

    /// Where the arrow of the guide points, as the voice would say it; nil
    /// with no arrow, and at the end, which the screen's title says. Along
    /// the route, the turn ahead as the engine names it, straight on with
    /// none; off it, or before it, the turn the arrow's angle is.
    public static func direction(of screen: GuideScreen) -> String? {
        switch screen.mode {
        case .arrived:
            return nil
        case .following:
            if let turn = screen.turn, let words = turns[turn] {
                return words
            }
            return screen.arrowDeg.map(turn(atDeg:))
        case .waiting, .offRoute:
            return screen.arrowDeg.map(turn(atDeg:))
        }
    }

    /// The turn of an arrow `deg` degrees clockwise from straight up.
    static func turn(atDeg deg: Double) -> String {
        let size = abs(deg)
        let side = deg < 0 ? "left" : "right"
        let turn: String
        if size <= straightDeg {
            turn = "straight"
        } else if size >= uTurnDeg {
            turn = "u-turn"
        } else {
            turn = size > sharpDeg ? "sharp-\(side)" : side
        }
        return turns[turn] ?? turn
    }

    /// The name of heart rate zone `zone`, 1 to 5; nil out of them.
    public static func zone(_ zone: Int) -> String? {
        zones.indices.contains(zone - 1) ? zones[zone - 1] : nil
    }
}

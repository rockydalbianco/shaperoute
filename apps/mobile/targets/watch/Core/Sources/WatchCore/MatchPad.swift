import Foundation

/// The sports whose match the wrist shows (TASK-552 part F, ADR-0436): the
/// same list as the phone's WATCH_MATCH_SPORTS (src/watch/watchMessages.ts).
public enum WatchMatchSport: String, CaseIterable, Sendable {
    case football
    case futsal
    case basketball
    case tennis
    case padel
    /// A round of golf (part F4): its hole is the card's period.
    case golf

    /// The sport of an activity of the app; nil for one without a match.
    public init?(activity: String) {
        self.init(rawValue: activity)
    }

    /// The buttons, in the order the wrist shows them: the phone's (the
    /// user's choice of 2026-12-16, «all of them»), as the API names the
    /// taps, and «us» and «them» for a point of tennis or padel.
    public var keys: [String] {
        switch self {
        case .football, .futsal:
            return ["goal", "assist", "yellow", "red"]
        case .basketball:
            return ["two", "three", "free_throw", "rebound", "assist", "foul"]
        case .tennis, .padel:
            return ["us", "them", "ace", "double_fault", "winner", "error"]
        case .golf:
            return [
                "stroke", "putt", "fairway_hit", "fairway_missed", "next_hole", "previous_hole",
            ]
        }
    }

    /// The most sets of tennis and padel, the phone's COURT_RULES; nil for
    /// a sport without sets.
    var setsMost: Int? {
        switch self {
        case .tennis: return 5
        case .padel: return 3
        case .football, .futsal, .basketball, .golf: return nil
        }
    }
}

/// Where the match is: before its first period, in one, between two, over.
public enum WatchMatchPhase: String, CaseIterable, Sendable {
    case before
    case period
    case `break`
    case over
}

/// A number for each side, in tennis and padel: the games of the set on, the
/// points of the game on, the sets won.
public struct MatchPair: Equatable, Sendable {
    public static let zero = MatchPair(us: 0, them: 0)

    public var us: Int
    public var them: Int

    public init(us: Int, them: Int) {
        self.us = us
        self.them = them
    }

    subscript(side: TennisSide) -> Int {
        get { side == .us ? us : them }
        set {
            if side == .us {
                us = newValue
            } else {
                them = newValue
            }
        }
    }
}

/// What the phone says of the match it records: the wrist writes its own
/// texts from it. The phone's WatchMatchCard, field for field.
public struct WatchMatchCard: Equatable, Sendable {
    public static let keysMax = 12
    public static let countMax = 999

    public var sport: WatchMatchSport
    public var keys: [String]
    public var counts: [Int]
    public var phase: WatchMatchPhase
    /// The period on, or the last one ended; 0 before the first.
    public var period: Int
    /// When the period on began, on the phone's clock; nil outside one.
    public var periodFromMs: Int64?
    /// The minutes before the period on (football's second half).
    public var baseMinutes: Int
    public var scoreUs: Int
    public var scoreThem: Int
    /// Tennis and padel: the games of the set on; nil otherwise.
    public var games: MatchPair?
    /// Tennis and padel (part F6): the points of the game on, counted one by
    /// one. Nil from a phone that counts games alone, and in other sports.
    public var points: MatchPair?

    public init(
        sport: WatchMatchSport, keys: [String], counts: [Int], phase: WatchMatchPhase,
        period: Int, periodFromMs: Int64?, baseMinutes: Int, scoreUs: Int, scoreThem: Int,
        games: MatchPair?, points: MatchPair? = nil
    ) {
        self.sport = sport
        self.keys = keys
        self.counts = counts
        self.phase = phase
        self.period = period
        self.periodFromMs = periodFromMs
        self.baseMinutes = baseMinutes
        self.scoreUs = scoreUs
        self.scoreThem = scoreThem
        self.games = games
        self.points = points
    }

    /// The count of `key`; 0 for a button the card does not have.
    public func count(of key: String) -> Int {
        guard let index = keys.firstIndex(of: key) else {
            return 0
        }
        return counts[index]
    }
}

/// A tap on the wrist, kept for the phone: also in the workout's file, when
/// the workout was the watch's alone (part F1b).
public struct MatchTapRecord: Equatable, Sendable {
    public static let idMax = 64

    public var id: String
    public var key: String
    public var atMs: Int64

    public init(id: String, key: String, atMs: Int64) {
        self.id = id
        self.key = key
        self.atMs = atMs
    }
}

/// The match's buttons on the wrist (TASK-552 part F; the user's choices of
/// 2026-12-16). The phone keeps the match when it records it: each tap goes
/// to it, and its card puts the wrist right (a tap it refused, a tap of the
/// phone). Without the phone, the wrist counts on its own and the taps go
/// with the workout's file. A tap counts at once on the wrist, and «Undo»
/// takes back the wrist's last one. In tennis and padel «us» and «them» are
/// points (part F6), and the score closes its games and sets on its own.
/// Pure: the app sends what it returns.
public struct MatchPad: Equatable, Sendable {
    /// How long the tap's text shows, the user's choice: about a second.
    public static let flashMs: Int64 = 1_000

    public let sport: WatchMatchSport
    /// When the workout began, for a minute without the phone's periods.
    public let startedAtMs: Int64
    /// The phone's last card; nil while it sent none.
    public private(set) var card: WatchMatchCard?
    /// The counts shown, a tap of the wrist already in.
    public private(set) var counts: [String: Int]
    /// Every tap of the wrist, for the workout's file.
    public private(set) var taps: [MatchTapRecord] = []
    /// The last tap, while «Undo» may take it back.
    public private(set) var last: MatchTapRecord?
    /// The tap whose text shows now, and when it was pressed.
    public private(set) var flash: MatchTapRecord?
    /// Golf: the hole being played, the card's period, or moved on the
    /// wrist without the phone. 1 in the other sports.
    public private(set) var hole = 1
    /// Tennis and padel: the score by points, the phone's or, without it,
    /// the wrist's own. Nil in the other sports, and with a phone that
    /// counts games alone: «us» and «them» are then games, in `counts`.
    public private(set) var score: TennisScore?
    /// The score before the wrist's last point, which «Undo» shows again;
    /// nil when the phone's match went on without it.
    private var scoreBefore: TennisScore?

    /// Golf's buttons that move from hole to hole, and the most holes.
    static let golfMoves = ["next_hole", "previous_hole"]
    static let golfHolesMax = 18

    public init(sport: WatchMatchSport, startedAtMs: Int64) {
        self.sport = sport
        self.startedAtMs = startedAtMs
        counts = Dictionary(uniqueKeysWithValues: sport.keys.map { ($0, 0) })
        score = TennisScore(sport: sport)
    }

    /// The buttons: the phone's, else the sport's own.
    public var keys: [String] {
        card?.keys ?? sport.keys
    }

    public func count(of key: String) -> Int {
        counts[key] ?? 0
    }

    /// The phone's card: its counts are the match's, the wrist's taps that
    /// the phone has not counted yet come in its next one.
    public mutating func apply(_ card: WatchMatchCard) {
        guard card.sport == sport else {
            return
        }
        self.card = card
        if sport == .golf {
            hole = max(1, card.period)
        }
        counts = Dictionary(
            zip(card.keys, card.counts).map { ($0, $1) }, uniquingKeysWith: { first, _ in first })
        score = TennisScore(card: card)
        forgetScoreBefore()
    }

    /// The phone's score has the wrist's last point, or does not have it
    /// yet; any other came after it (a point given on the phone), and
    /// «Undo» leaves the score to the phone's next card.
    private mutating func forgetScoreBefore() {
        guard let before = scoreBefore, let side = last.flatMap({ TennisSide(rawValue: $0.key) })
        else {
            scoreBefore = nil
            return
        }
        var after = before
        after.addPoint(to: side)
        if score != before, score != after {
            scoreBefore = nil
        }
    }

    /// A button pressed at `atMs`: counted on the wrist, kept, and the
    /// message for the phone. Nil for a button the match does not have, and
    /// for a point once the match is over.
    public mutating func tap(_ key: String, id: String, atMs: Int64) -> WatchMessage? {
        guard keys.contains(key), !id.isEmpty, id.count <= MatchTapRecord.idMax else {
            return nil
        }
        let side = score == nil ? nil : TennisSide(rawValue: key)
        if side != nil, score?.isOver == true {
            return nil
        }
        let record = MatchTapRecord(id: id, key: key, atMs: atMs)
        taps.append(record)
        // A point has no text of its own: the score shows it at once.
        flash = side == nil ? record : nil
        scoreBefore = nil
        if let side {
            scoreBefore = score
            score?.addPoint(to: side)
            countGames()
            last = record
        } else if sport == .golf, Self.golfMoves.contains(key) {
            // Another hole: its counts begin at nothing, and «Undo» waits
            // for the next tap, as on the phone (watchMatch.ts).
            hole = min(max(1, hole + (key == "next_hole" ? 1 : -1)), Self.golfHolesMax)
            counts = Dictionary(uniqueKeysWithValues: keys.map { ($0, 0) })
            last = nil
        } else {
            if sport == .golf, key == "fairway_hit" || key == "fairway_missed" {
                // One or the other: the fairway was hit, or missed.
                counts["fairway_hit"] = 0
                counts["fairway_missed"] = 0
            }
            counts[key, default: 0] += 1
            last = record
        }
        return .matchTap(id: id, key: key, atMs: atMs, at: atMs)
    }

    /// «Undo»: the wrist's last tap taken back, and the message for the
    /// phone. Nil when there is none to take back.
    public mutating func undo(at ms: Int64) -> WatchMessage? {
        guard let record = last else {
            return nil
        }
        if score != nil, TennisSide(rawValue: record.key) != nil {
            // Back to the score before, also when the point had closed a
            // game or a set.
            score = scoreBefore ?? score
            countGames()
        } else {
            counts[record.key] = max(0, count(of: record.key) - 1)
        }
        if let index = taps.lastIndex(of: record) {
            taps.remove(at: index)
        }
        last = nil
        scoreBefore = nil
        if flash == record {
            flash = nil
        }
        return .matchUndo(id: record.id, at: ms)
    }

    /// The counts of «us» and «them» are the games, as on the phone's card.
    private mutating func countGames() {
        guard let score else {
            return
        }
        for side in TennisSide.allCases {
            counts[side.rawValue] = score.games[side]
        }
    }

    /// The tap whose text shows at `nowMs`, for about a second.
    public func flashing(at nowMs: Int64) -> MatchTapRecord? {
        guard let flash, nowMs >= flash.atMs, nowMs - flash.atMs < Self.flashMs else {
            return nil
        }
        return flash
    }

    /// The minute shown with a tap at `atMs`, «23'»: in the phone's period
    /// on, counted as the phone counts it; nil outside one. Without the
    /// phone, the minutes since the workout began.
    public func minute(at atMs: Int64) -> Int? {
        guard let card else {
            return atMs < startedAtMs ? nil : Int((atMs - startedAtMs) / 60_000) + 1
        }
        guard card.phase == .period, let from = card.periodFromMs, atMs >= from else {
            return nil
        }
        return card.baseMinutes + Int((atMs - from) / 60_000) + 1
    }
}

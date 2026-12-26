import Foundation

/// A side of a match of tennis or padel, named as its button.
public enum TennisSide: String, CaseIterable, Sendable {
    case us
    case them

    var other: TennisSide {
        self == .us ? .them : .us
    }
}

/// How the points of a side are said: a number (0, 15, 30, 40, or the count
/// in the tie-break), or the advantage.
public enum TennisPoint: Equatable, Sendable {
    case number(Int)
    case advantage
}

/// The score of tennis and padel on the wrist (TASK-552 part F6, the user's
/// «Sì, a punti» of 2026-12-25): a touch is a point, and the games and the
/// sets close on their own. The rules are the phone's, one by one
/// (src/match/tennisState.ts): 15, 30, 40 and the advantage, two ahead; at
/// 6-6 the tie-break to 7, two ahead; a set at 6 with two ahead, or at 7.
/// So a match counted on the wrist has the same sets and games when the
/// phone plays its touches again: both are tested on
/// Fixtures/match-points.json. Pure.
public struct TennisScore: Equatable, Sendable {
    /// A set closes at this many games with two ahead…
    static let setGames = 6
    /// …or at this many in any case (7-5, 7-6 after the tie-break).
    static let setGamesMost = 7
    /// A game is won at this many points (0, 15, 30, 40, game)…
    static let gamePoints = 4
    /// …the tie-break at this many, both with two ahead.
    static let tieBreakPoints = 7

    /// The most sets of the sport.
    let setsMost: Int
    /// The sets each side won.
    public private(set) var sets: MatchPair
    /// The set on, from 1, or the last one once the match is over.
    public private(set) var setNumber: Int
    /// The games of the set on.
    public private(set) var games: MatchPair
    /// The points of the game on, counted one by one (0, 1, 2, 3 are 0, 15,
    /// 30 and 40); past 40 all they go on.
    public private(set) var points: MatchPair
    /// Whether the last set closed, or the phone's recording ended.
    public private(set) var isOver: Bool

    /// A match just begun, in its first set; nil for a sport without sets.
    public init?(sport: WatchMatchSport) {
        guard let setsMost = sport.setsMost else {
            return nil
        }
        self.setsMost = setsMost
        sets = .zero
        setNumber = 1
        games = .zero
        points = .zero
        isOver = false
    }

    /// The score the phone's card says. Nil for a sport without sets, and
    /// for a phone that counts games alone (before part F6): its card has
    /// no points, and the wrist shows its games.
    public init?(card: WatchMatchCard) {
        guard let points = card.points, var score = TennisScore(sport: card.sport) else {
            return nil
        }
        score.sets = MatchPair(us: card.scoreUs, them: card.scoreThem)
        score.setNumber = max(1, card.period)
        score.games = card.games ?? .zero
        score.points = points
        score.isOver = card.phase == .over
        self = score
    }

    /// Whether the game on is the tie-break: 6-6 in the set.
    public var isTieBreak: Bool {
        !isOver && games == MatchPair(us: Self.setGames, them: Self.setGames)
    }

    /// The points of `side`, as they are said; nil once the match is over.
    public func point(of side: TennisSide) -> TennisPoint? {
        guard !isOver else {
            return nil
        }
        let mine = points[side]
        if isTieBreak {
            return .number(mine)
        }
        if mine >= Self.gamePoints, mine > points[side.other] {
            return .advantage
        }
        return .number(mine < 3 ? mine * 15 : 40)
    }

    /// A point to `side`: the one that wins the game gives it, and the game
    /// may close the set. Nothing once the match is over.
    public mutating func addPoint(to side: TennisSide) {
        guard !isOver else {
            return
        }
        let needed = isTieBreak ? Self.tieBreakPoints : Self.gamePoints
        points[side] += 1
        if points[side] >= needed, points[side] - points[side.other] >= 2 {
            addGame(to: side)
        }
    }

    private mutating func addGame(to side: TennisSide) {
        points = .zero
        games[side] += 1
        let most = games[side]
        guard
            most >= Self.setGamesMost
                || (most >= Self.setGames && most - games[side.other] >= 2)
        else {
            return
        }
        // The set is over: the next begins, up to the sets of the sport.
        sets[side] += 1
        games = .zero
        if setNumber < setsMost {
            setNumber += 1
        } else {
            isOver = true
        }
    }
}

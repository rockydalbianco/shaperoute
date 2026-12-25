import XCTest

@testable import WatchCore

/// Tennis and padel by points on the wrist (TASK-552 part F6): the touches
/// and the scores of Fixtures/match-points.json, which the phone's jest
/// plays too (src/watch/watchMatchPoints.test.ts), so that the wrist and
/// the phone count alike. A step is a button, how many times it is touched,
/// and the score after: the sets won, the set on, its games, the points
/// («1-0 2 4-3 40-30»; A is the advantage), or «over».
final class TennisScoreTests: XCTestCase {
    private func points() throws -> [String: Any] {
        try XCTUnwrap(fixture("match-points.json") as? [String: Any])
    }

    private func said(_ score: TennisScore?) -> String {
        guard let score else {
            return "no score"
        }
        let sets = "\(score.sets.us)-\(score.sets.them) \(score.setNumber)"
        guard !score.isOver else {
            return "\(sets) over"
        }
        let points = TennisSide.allCases.map { side -> String in
            switch score.point(of: side) {
            case let .number(number): return String(number)
            case .advantage: return "A"
            case nil: return "–"
            }
        }
        return "\(sets) \(score.games.us)-\(score.games.them) \(points.joined(separator: "-"))"
    }

    /// The card the phone sends of a match with this score.
    private func card(_ sport: WatchMatchSport, _ score: TennisScore) -> WatchMatchCard {
        WatchMatchCard(
            sport: sport, keys: sport.keys,
            counts: [score.games.us, score.games.them, 0, 0, 0, 0],
            phase: score.isOver ? .over : .period, period: score.setNumber, periodFromMs: nil,
            baseMinutes: 0, scoreUs: score.sets.us, scoreThem: score.sets.them,
            games: score.isOver ? nil : score.games, points: score.points)
    }

    private struct Step {
        let key: String
        let times: Int
        let score: String
    }

    /// Plays every match of the fixture: `touch` presses a button once, and
    /// `after` checks the score of each step.
    private func eachMatch(
        _ play: (_ name: String, _ sport: WatchMatchSport, _ steps: [Step]) throws -> Void
    ) throws {
        let matches = cases(try points()["matches"])
        XCTAssertFalse(matches.isEmpty)
        for entry in matches {
            let name = try XCTUnwrap(entry["name"] as? String)
            let sport = try XCTUnwrap(
                (entry["sport"] as? String).flatMap(WatchMatchSport.init(rawValue:)), name)
            let steps = try XCTUnwrap(entry["steps"] as? [[Any]], name).map { step in
                Step(
                    key: try XCTUnwrap(step[0] as? String, name),
                    times: try XCTUnwrap(step[1] as? Int, name),
                    score: try XCTUnwrap(step[2] as? String, name))
            }
            try play(name, sport, steps)
        }
    }

    func testTheWristAloneCountsAsThePhone() throws {
        try eachMatch { name, sport, steps in
            var pad = MatchPad(sport: sport, startedAtMs: 0)
            var at: Int64 = 0
            for (index, step) in steps.enumerated() {
                for _ in 0..<step.times {
                    at += 1_000
                    if step.key == "undo" {
                        _ = pad.undo(at: at)
                    } else {
                        _ = pad.tap(step.key, id: "t\(at)", atMs: at)
                    }
                }
                XCTAssertEqual(said(pad.score), step.score, "\(name), step \(index + 1)")
            }
        }
    }

    func testThePhonesCardsLeaveTheSameScore() throws {
        try eachMatch { name, sport, steps in
            var pad = MatchPad(sport: sport, startedAtMs: 0)
            // The phone's own count of the messages the wrist sends.
            var phone = MatchPad(sport: sport, startedAtMs: 0)
            var at: Int64 = 0
            for (index, step) in steps.enumerated() {
                for _ in 0..<step.times {
                    at += 1_000
                    let message =
                        step.key == "undo"
                        ? pad.undo(at: at) : pad.tap(step.key, id: "t\(at)", atMs: at)
                    switch message {
                    case let .matchTap(id, key, atMs, _): _ = phone.tap(key, id: id, atMs: atMs)
                    case .matchUndo: _ = phone.undo(at: at)
                    default: break
                    }
                    // At once on the wrist, before the phone answers…
                    XCTAssertEqual(pad.score, phone.score, "\(name), step \(index + 1)")
                    // …and the same with its card.
                    pad.apply(card(sport, try XCTUnwrap(phone.score, name)))
                }
                XCTAssertEqual(said(pad.score), step.score, "\(name), step \(index + 1)")
            }
        }
    }

    func testTheCardSaysTheScore() throws {
        let messages = cases(try points()["messages"])
        XCTAssertFalse(messages.isEmpty)
        for entry in messages {
            let name = entry["name"] as? String ?? "?"
            let json = try XCTUnwrap(entry["json"] as? [String: Any], name)
            let message = try WatchMessage.decode(json)
            XCTAssertEqual(
                NSDictionary(dictionary: message.encoded()), NSDictionary(dictionary: json), name)
            guard case let .match(card, _) = message else {
                XCTFail("\(name): not a card")
                continue
            }
            XCTAssertEqual(said(TennisScore(card: card)), entry["score"] as? String, name)
        }
    }

    func testPointsThatAreNotRightAreRefused() throws {
        let invalid = cases(try points()["invalid"])
        XCTAssertFalse(invalid.isEmpty)
        for entry in invalid {
            let name = entry["name"] as? String ?? "?"
            let json = try XCTUnwrap(entry["json"], name)
            XCTAssertThrowsError(try WatchMessage.decode(json), name) { error in
                XCTAssertEqual(
                    (error as? WatchMessageError)?.rawValue, entry["error"] as? String, name)
            }
        }
    }

    /// A phone from before the points: the wrist shows its games, and a
    /// touch is a game, as it was.
    func testAPhoneThatCountsGamesAloneShowsItsGames() throws {
        let messages = cases(try points()["gamesOnly"])
        XCTAssertFalse(messages.isEmpty)
        for entry in messages {
            let name = entry["name"] as? String ?? "?"
            var json = try XCTUnwrap(entry["json"] as? [String: Any], name)
            for points in [nil, NSNull()] as [Any?] {
                json["points"] = points
                guard case let .match(card, _) = try WatchMessage.decode(json) else {
                    XCTFail("\(name): not a card")
                    continue
                }
                XCTAssertNil(card.points, name)
                var pad = MatchPad(sport: card.sport, startedAtMs: 0)
                pad.apply(card)
                XCTAssertNil(pad.score, name)
                let games = pad.count(of: "us")
                XCTAssertEqual(games, card.games?.us, name)
                _ = pad.tap("us", id: "a", atMs: 5)
                XCTAssertEqual(pad.count(of: "us"), games + 1, name)
                XCTAssertEqual(pad.flash?.key, "us", name)
                _ = pad.undo(at: 6)
                XCTAssertEqual(pad.count(of: "us"), games, name)
            }
        }
    }

    /// As an older watch reads a card with the points: a field it does not
    /// know is left out, and the games are where they were.
    func testAFieldTheWristDoesNotKnowIsLeftOut() throws {
        let entry = try XCTUnwrap(cases(try points()["gamesOnly"]).first)
        var json = try XCTUnwrap(entry["json"] as? [String: Any])
        let before = try WatchMessage.decode(json)
        json["ofLater"] = ["us": 1, "them": 2]
        XCTAssertEqual(try WatchMessage.decode(json), before)
    }

    func testAPointHasNoTextOfItsOwnAnAceHas() {
        var pad = MatchPad(sport: .tennis, startedAtMs: 0)
        _ = pad.tap("ace", id: "a", atMs: 1_000)
        XCTAssertEqual(pad.flashing(at: 1_100)?.key, "ace")
        _ = pad.tap("us", id: "b", atMs: 1_200)
        XCTAssertNil(pad.flashing(at: 1_300))
        XCTAssertEqual(pad.count(of: "ace"), 1)
        XCTAssertEqual(pad.last?.id, "b")
    }

    func testATouchThePhoneRefusedComesBackRight() throws {
        var pad = MatchPad(sport: .padel, startedAtMs: 0)
        let before = WatchMatchCard(
            sport: .padel, keys: WatchMatchSport.padel.keys, counts: [0, 0, 0, 0, 0, 0],
            phase: .before, period: 0, periodFromMs: nil, baseMinutes: 0, scoreUs: 0,
            scoreThem: 0, games: nil, points: .zero)
        pad.apply(before)
        XCTAssertNotNil(pad.tap("us", id: "a", atMs: 1_000))
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 15-0")
        // Before «Done» the phone's match has no set: its card again.
        pad.apply(before)
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 0-0")
    }

    func testTwoQuickTouchesKeepUndoWhileTheCardsArrive() throws {
        var pad = MatchPad(sport: .tennis, startedAtMs: 0)
        var phone = try XCTUnwrap(TennisScore(sport: .tennis))
        _ = pad.tap("us", id: "a", atMs: 1_000)
        _ = pad.tap("us", id: "b", atMs: 1_100)
        phone.addPoint(to: .us)
        pad.apply(card(.tennis, phone))
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 15-0")
        phone.addPoint(to: .us)
        pad.apply(card(.tennis, phone))
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 30-0")
        XCTAssertEqual(pad.undo(at: 2_000), .matchUndo(id: "b", at: 2_000))
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 15-0")
    }

    func testAPointGivenOnThePhoneLeavesUndoToThePhone() throws {
        var pad = MatchPad(sport: .tennis, startedAtMs: 0)
        var phone = try XCTUnwrap(TennisScore(sport: .tennis))
        _ = pad.tap("us", id: "a", atMs: 1_000)
        phone.addPoint(to: .us)
        pad.apply(card(.tennis, phone))
        phone.addPoint(to: .them)
        pad.apply(card(.tennis, phone))
        // The phone does not take it back: something came after it.
        XCTAssertEqual(pad.undo(at: 2_000), .matchUndo(id: "a", at: 2_000))
        XCTAssertEqual(said(pad.score), "0-0 1 0-0 15-15")
    }

    func testOnceOverNoPointGoesToThePhone() throws {
        var pad = MatchPad(sport: .padel, startedAtMs: 0)
        for index in 0..<72 {
            XCTAssertNotNil(pad.tap("us", id: "t\(index)", atMs: Int64(index)))
        }
        XCTAssertEqual(said(pad.score), "3-0 3 over")
        XCTAssertNil(pad.tap("us", id: "late", atMs: 100))
        XCTAssertNil(pad.tap("them", id: "late", atMs: 100))
        XCTAssertEqual(pad.taps.count, 72)
        XCTAssertNotNil(pad.tap("ace", id: "ace", atMs: 101))
    }

    func testTheOtherSportsHaveNoScoreByPoints() {
        for sport in WatchMatchSport.allCases where sport != .tennis && sport != .padel {
            XCTAssertNil(MatchPad(sport: sport, startedAtMs: 0).score)
        }
    }
}

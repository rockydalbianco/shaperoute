import XCTest

@testable import WatchCore

/// The match's buttons on the wrist (TASK-552 part F; the user's choices of
/// 2026-12-16): the phone's buttons, a short text with the minute, the taps
/// also without the phone.
final class MatchPadTests: XCTestCase {
    private let start: Int64 = 1_762_358_400_000
    private let minute: Int64 = 60_000

    private func card(
        _ sport: WatchMatchSport = .football, counts: [Int]? = nil,
        phase: WatchMatchPhase = .period, period: Int = 1, from: Int64? = nil,
        base: Int = 0
    ) -> WatchMatchCard {
        WatchMatchCard(
            sport: sport, keys: sport.keys,
            counts: counts ?? sport.keys.map { _ in 0 }, phase: phase, period: period,
            periodFromMs: from, baseMinutes: base, scoreUs: 0, scoreThem: 0, games: nil)
    }

    func testEachSportHasThePhonesButtons() {
        XCTAssertEqual(WatchMatchSport.football.keys, ["goal", "assist", "yellow", "red"])
        XCTAssertEqual(WatchMatchSport.futsal.keys, WatchMatchSport.football.keys)
        XCTAssertEqual(
            WatchMatchSport.basketball.keys,
            ["two", "three", "free_throw", "rebound", "assist", "foul"])
        XCTAssertEqual(
            WatchMatchSport.padel.keys, ["us", "them", "ace", "double_fault", "winner", "error"])
        XCTAssertEqual(
            WatchMatchSport.golf.keys,
            ["stroke", "putt", "fairway_hit", "fairway_missed", "next_hole", "previous_hole"])
        XCTAssertNil(WatchMatchSport(activity: "running"))
        XCTAssertEqual(WatchMatchSport(activity: "tennis"), .tennis)
    }

    func testATapCountsAtOnceAndGoesToThePhone() {
        var pad = MatchPad(sport: .football, startedAtMs: start)
        let message = pad.tap("goal", id: "a", atMs: start + 5 * minute)
        XCTAssertEqual(message, .matchTap(id: "a", key: "goal", atMs: start + 5 * minute, at: start + 5 * minute))
        XCTAssertEqual(pad.count(of: "goal"), 1)
        XCTAssertEqual(pad.taps, [MatchTapRecord(id: "a", key: "goal", atMs: start + 5 * minute)])
    }

    func testAButtonTheSportHasNotIsLeftOut() {
        var pad = MatchPad(sport: .football, startedAtMs: start)
        XCTAssertNil(pad.tap("three", id: "a", atMs: start))
        XCTAssertNil(pad.tap("goal", id: "", atMs: start))
        XCTAssertTrue(pad.taps.isEmpty)
    }

    func testThePhonesCardPutsTheWristRight() {
        var pad = MatchPad(sport: .football, startedAtMs: start)
        _ = pad.tap("red", id: "a", atMs: start)
        _ = pad.tap("red", id: "b", atMs: start + minute)
        XCTAssertEqual(pad.count(of: "red"), 2)
        // The phone took one red card: no more than one in a match.
        pad.apply(card(counts: [0, 0, 0, 1]))
        XCTAssertEqual(pad.count(of: "red"), 1)
        // A card of another sport is not this match's.
        pad.apply(card(.basketball))
        XCTAssertEqual(pad.count(of: "red"), 1)
    }

    func testUndoTakesBackTheWristsLastTapOnce() {
        var pad = MatchPad(sport: .basketball, startedAtMs: start)
        _ = pad.tap("three", id: "a", atMs: start)
        XCTAssertEqual(pad.undo(at: start + 1_000), .matchUndo(id: "a", at: start + 1_000))
        XCTAssertEqual(pad.count(of: "three"), 0)
        XCTAssertTrue(pad.taps.isEmpty)
        XCTAssertNil(pad.undo(at: start + 2_000))
        XCTAssertNil(pad.flashing(at: start + 500))
    }

    func testTheTapsTextShowsForAboutASecond() {
        var pad = MatchPad(sport: .football, startedAtMs: start)
        _ = pad.tap("goal", id: "a", atMs: start + 10_000)
        XCTAssertEqual(pad.flashing(at: start + 10_500)?.key, "goal")
        XCTAssertNil(pad.flashing(at: start + 11_000))
    }

    func testTheMinuteIsThePhonesInItsPeriod() {
        var pad = MatchPad(sport: .football, startedAtMs: start)
        // Without the phone: the minutes since the workout began.
        XCTAssertEqual(pad.minute(at: start + 22 * minute + 5_000), 23)
        // The second half, after a first half of 45 minutes.
        pad.apply(card(period: 2, from: start + 60 * minute, base: 45))
        XCTAssertEqual(pad.minute(at: start + 62 * minute), 48)
        // In the break, no minute.
        pad.apply(card(phase: .break, from: nil))
        XCTAssertNil(pad.minute(at: start + 50 * minute))
    }

    func testTheKeysAreThePhonesOnceItSpeaks() {
        var pad = MatchPad(sport: .tennis, startedAtMs: start)
        var tennis = card(.tennis, counts: [3, 2, 1, 0, 0, 0])
        tennis.games = MatchGames(us: 3, them: 2)
        pad.apply(tennis)
        XCTAssertEqual(pad.keys, WatchMatchSport.tennis.keys)
        XCTAssertEqual(pad.count(of: "us"), 3)
        XCTAssertEqual(pad.card?.games, MatchGames(us: 3, them: 2))
    }

    func testGolfMovesFromHoleToHoleOnTheWrist() throws {
        var pad = MatchPad(sport: .golf, startedAtMs: start)
        _ = pad.tap("stroke", id: "a", atMs: start + 1_000)
        _ = pad.tap("fairway_hit", id: "b", atMs: start + 2_000)
        _ = pad.tap("fairway_missed", id: "c", atMs: start + 3_000)
        XCTAssertEqual(pad.count(of: "fairway_hit"), 0)
        XCTAssertEqual(pad.count(of: "fairway_missed"), 1)
        let moved = pad.tap("next_hole", id: "d", atMs: start + 4_000)
        XCTAssertEqual(
            moved, .matchTap(id: "d", key: "next_hole", atMs: start + 4_000, at: start + 4_000))
        XCTAssertEqual(pad.hole, 2)
        XCTAssertEqual(pad.count(of: "stroke"), 0)
        XCTAssertNil(pad.last)
        XCTAssertNil(pad.undo(at: start + 5_000))
        XCTAssertEqual(pad.taps.count, 4)
        _ = pad.tap("previous_hole", id: "e", atMs: start + 6_000)
        _ = pad.tap("previous_hole", id: "f", atMs: start + 7_000)
        XCTAssertEqual(pad.hole, 1)
    }

    func testGolfTakesItsHoleFromThePhonesCard() {
        var pad = MatchPad(sport: .golf, startedAtMs: start)
        pad.apply(
            WatchMatchCard(
                sport: .golf, keys: WatchMatchSport.golf.keys, counts: [3, 1, 1, 0, 0, 0],
                phase: .period, period: 4, periodFromMs: nil, baseMinutes: 0, scoreUs: 17,
                scoreThem: 12, games: nil))
        XCTAssertEqual(pad.hole, 4)
        XCTAssertEqual(pad.count(of: "stroke"), 3)
    }
}

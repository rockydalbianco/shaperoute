import XCTest

@testable import WatchCore

final class WatchSpeechTests: XCTestCase {
    private func screen(
        _ mode: GuideScreen.Mode, turn: String? = nil, arrowDeg: Double? = nil
    ) -> GuideScreen {
        var screen = GuideScreen(mode: mode)
        screen.turn = turn
        screen.arrowDeg = arrowDeg
        return screen
    }

    func testAlongTheRouteTheTurnAheadAsTheVoiceSaysIt() {
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, turn: "left", arrowDeg: -85)),
            "Turn left")
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, turn: "sharp-right", arrowDeg: 140)),
            "Turn sharp right")
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, turn: "u-turn", arrowDeg: 180)),
            "Make a U-turn")
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, turn: "depart", arrowDeg: 0)),
            "Head out")
    }

    func testTowardsTheEndStraightOn() {
        // No turn left before the end: the arrow points straight up.
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, arrowDeg: 0)), "Continue straight")
    }

    func testAnUnknownTurnSaysTheArrow() {
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.following, turn: "roundabout", arrowDeg: 90)),
            "Turn right")
    }

    func testOffTheRouteTheArrowsAngle() {
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.offRoute, arrowDeg: 10)), "Continue straight")
        XCTAssertEqual(WatchSpeech.direction(of: screen(.offRoute, arrowDeg: -60)), "Turn left")
        XCTAssertEqual(WatchSpeech.direction(of: screen(.offRoute, arrowDeg: 60)), "Turn right")
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.offRoute, arrowDeg: -130)), "Turn sharp left")
        XCTAssertEqual(
            WatchSpeech.direction(of: screen(.waiting, arrowDeg: 179)), "Make a U-turn")
    }

    func testTheEdgesOfTheAngles() {
        XCTAssertEqual(WatchSpeech.turn(atDeg: 30), "Continue straight")
        XCTAssertEqual(WatchSpeech.turn(atDeg: 31), "Turn right")
        XCTAssertEqual(WatchSpeech.turn(atDeg: 120), "Turn right")
        XCTAssertEqual(WatchSpeech.turn(atDeg: -121), "Turn sharp left")
        XCTAssertEqual(WatchSpeech.turn(atDeg: -150), "Make a U-turn")
    }

    func testNothingWithoutAnArrowOrAtTheEnd() {
        XCTAssertNil(WatchSpeech.direction(of: screen(.offRoute)))
        XCTAssertNil(WatchSpeech.direction(of: screen(.arrived, arrowDeg: 0)))
    }

    func testEveryTurnOfTheEngineHasItsWords() {
        XCTAssertEqual(
            Set(WatchSpeech.turns.keys),
            ["depart", "left", "right", "sharp-left", "sharp-right", "straight", "u-turn"])
    }

    func testTheZones() {
        XCTAssertEqual(WatchSpeech.zone(1), "Zone 1 Recovery")
        XCTAssertEqual(WatchSpeech.zone(5), "Zone 5 Max")
        XCTAssertNil(WatchSpeech.zone(0))
        XCTAssertNil(WatchSpeech.zone(6))
        XCTAssertEqual(WatchSpeech.zones.count, HeartZones.count)
    }
}

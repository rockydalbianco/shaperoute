import XCTest

@testable import WatchCore

final class MapPaceTests: XCTestCase {
    func testTheFirstFixMovesTheMap() {
        var pace = MapPace()
        XCTAssertTrue(pace.follows(at: 0, dimmed: false))
    }

    func testAFixASecondMovesTheMapEveryThreeSeconds() {
        var pace = MapPace()
        let moves = stride(from: Int64(0), to: 60_000, by: 1000)
            .filter { pace.follows(at: $0, dimmed: false) }
        XCTAssertEqual(moves.count, 20)
        XCTAssertEqual(Array(moves.prefix(3)), [0, 3000, 6000])
    }

    func testTheDimmedScreenNeverMovesIt() {
        var pace = MapPace()
        for at in stride(from: Int64(0), to: 60_000, by: 1000) {
            XCTAssertFalse(pace.follows(at: at, dimmed: true))
        }
    }

    func testLitAgainItMovesAtOnce() {
        var pace = MapPace()
        XCTAssertTrue(pace.follows(at: 0, dimmed: false))
        XCTAssertFalse(pace.follows(at: 1000, dimmed: true))
        pace.reset()
        XCTAssertTrue(pace.follows(at: 1500, dimmed: false))
        XCTAssertFalse(pace.follows(at: 2500, dimmed: false))
    }

    func testADimmedFixDoesNotCountAsAMove() {
        var pace = MapPace()
        XCTAssertTrue(pace.follows(at: 0, dimmed: false))
        XCTAssertFalse(pace.follows(at: 3000, dimmed: true))
        XCTAssertTrue(pace.follows(at: 3500, dimmed: false))
    }
}

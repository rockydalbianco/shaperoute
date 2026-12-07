import XCTest

@testable import WatchCore

/// The phone's commands for the workout going on only (TASK-586 part B).
final class CommandAgeTests: XCTestCase {
    func testACommandSentAfterTheStartIsForThisWorkout() {
        XCTAssertTrue(CommandAge.accepts(at: 100_000, startedAtMs: 90_000))
        XCTAssertTrue(CommandAge.accepts(at: 90_000, startedAtMs: 90_000))
    }

    func testTheClocksMayDifferByFiveSeconds() {
        XCTAssertTrue(CommandAge.accepts(at: 85_000, startedAtMs: 90_000))
        XCTAssertFalse(CommandAge.accepts(at: 84_999, startedAtMs: 90_000))
    }

    func testAnOldWorkoutsEndDeliveredLateIsLeftOut() {
        // The «end» of a run, queued at 60 s, arrives during the next
        // workout, started at 10 minutes.
        XCTAssertFalse(CommandAge.accepts(at: 60_000, startedAtMs: 600_000))
    }

    func testWithoutAWorkoutNoCommandIsForIt() {
        XCTAssertFalse(CommandAge.accepts(at: 100_000, startedAtMs: nil))
    }
}

import XCTest

@testable import WatchCore

final class SummaryLeaveTests: XCTestCase {
    private let finishedAt: Int64 = 1_800_000_000_000

    func testAStartAfterTheEndLeavesTheSummary() {
        XCTAssertTrue(SummaryLeave.leaves(startAt: finishedAt + 60_000, finishedAtMs: finishedAt))
        XCTAssertTrue(SummaryLeave.leaves(startAt: finishedAt, finishedAtMs: finishedAt))
    }

    func testAStartOfTheWorkoutOnTheSummaryStays() {
        // The phone sends its start twice (the second once the watch app is
        // up): a copy that comes after the end must not start a workout.
        let itsOwnStart = finishedAt - 30 * 60_000
        XCTAssertFalse(SummaryLeave.leaves(startAt: itsOwnStart, finishedAtMs: finishedAt))
        XCTAssertFalse(
            SummaryLeave.leaves(
                startAt: finishedAt - SummaryLeave.slackMs - 1, finishedAtMs: finishedAt))
    }

    func testTheClocksMayDifferByTheSlack() {
        XCTAssertTrue(
            SummaryLeave.leaves(
                startAt: finishedAt - SummaryLeave.slackMs, finishedAtMs: finishedAt))
    }

    func testAnEndTheWatchDoesNotKnowLeaves() {
        XCTAssertTrue(SummaryLeave.leaves(startAt: 0, finishedAtMs: nil))
    }

    func testLeavingBeforeThePhoneIsHeardKeepsItFollowing() {
        // The order in WorkoutManager.receive: leaving the summary says the
        // workout is over, which stops the updates; the start heard after
        // it makes the phone follow the new workout.
        let start = WatchMessage.start(activity: "running", from: .phone, at: finishedAt)
        var heardFirst = PhoneUpdates()
        heardFirst.heard(start, during: true)
        heardFirst.workoutOver()
        XCTAssertFalse(heardFirst.phoneFollows)

        var leftFirst = PhoneUpdates()
        leftFirst.workoutOver()
        leftFirst.heard(start, during: false)
        XCTAssertTrue(leftFirst.phoneFollows)
    }
}

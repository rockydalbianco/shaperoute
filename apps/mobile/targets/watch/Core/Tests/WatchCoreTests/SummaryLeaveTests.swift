import XCTest

@testable import WatchCore

final class SummaryLeaveTests: XCTestCase {
    private let finishedAt: Int64 = 1_800_000_000_000

    func testANewStartLeavesTheSummary() {
        XCTAssertTrue(
            SummaryLeave.leaves(.finished, startAt: finishedAt + 60_000, finishedAtMs: finishedAt))
        // One second after «Finish», before Apple Health has saved.
        XCTAssertTrue(
            SummaryLeave.leaves(.finished, startAt: finishedAt + 1000, finishedAtMs: finishedAt))
    }

    func testAStartOlderThanTheEndStays() {
        // The phone sends its start twice (the second once the watch app is
        // up): a copy that comes after the end must not start a workout.
        let itsOwnStart = finishedAt - 30 * 60_000
        XCTAssertFalse(
            SummaryLeave.leaves(.finished, startAt: itsOwnStart, finishedAtMs: finishedAt))
        XCTAssertFalse(
            SummaryLeave.leaves(
                .finished, startAt: finishedAt - SummaryLeave.slackMs - 1,
                finishedAtMs: finishedAt))
    }

    func testTheClocksMayDifferByTheSlack() {
        XCTAssertTrue(
            SummaryLeave.leaves(
                .finished, startAt: finishedAt - SummaryLeave.slackMs, finishedAtMs: finishedAt))
    }

    func testAWorkoutGoingOnLetsTheStartGo() {
        // As before: only the summary is left.
        for phase in WorkoutPhase.allCases where phase != .finished {
            XCTAssertFalse(
                SummaryLeave.leaves(phase, startAt: finishedAt + 60_000, finishedAtMs: finishedAt),
                phase.rawValue)
            XCTAssertFalse(
                SummaryLeave.leaves(phase, startAt: finishedAt + 60_000, finishedAtMs: nil),
                phase.rawValue)
        }
    }

    func testAnEndTheWatchDoesNotKnowLeaves() {
        XCTAssertTrue(SummaryLeave.leaves(.finished, startAt: 0, finishedAtMs: nil))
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

import XCTest

@testable import WatchCore

/// The finished workouts waiting for the phone (TASK-586 part B, ADR-0457).
final class TrackOutboxTests: XCTestCase {
    private let day: Int64 = 24 * 3600 * 1000
    private let now: Int64 = 1_800_000_000_000

    private func entry(_ startedAtMs: Int64, ageMs: Int64 = 0) -> TrackOutbox.Entry {
        TrackOutbox.Entry(name: TrackOutbox.name(startedAtMs: startedAtMs), createdAtMs: now - ageMs)
    }

    func testTheNameIsTheOneThePhoneReadsBack() {
        XCTAssertEqual(TrackOutbox.name(startedAtMs: 1_765_000_000_123), "workout-1765000000123.json")
        XCTAssertTrue(TrackOutbox.isTrack("workout-1.json"))
        XCTAssertFalse(TrackOutbox.isTrack("routes.json"))
        XCTAssertFalse(TrackOutbox.isTrack("workout-1.json.tmp"))
    }

    func testPendingFilesAreSentOldestFirst() {
        let plan = TrackOutbox.plan(
            pending: [entry(3, ageMs: 1000), entry(1, ageMs: 3000), entry(2, ageMs: 2000)],
            sent: [], outstanding: [], nowMs: now)
        XCTAssertEqual(plan.send, ["workout-1.json", "workout-2.json", "workout-3.json"])
        XCTAssertTrue(plan.dropPending.isEmpty)
        XCTAssertTrue(plan.dropSent.isEmpty)
    }

    func testAFileBeingTransferredIsNotSentAgain() {
        let plan = TrackOutbox.plan(
            pending: [entry(1), entry(2)], sent: [], outstanding: ["workout-1.json"], nowMs: now)
        XCTAssertEqual(plan.send, ["workout-2.json"])
    }

    func testASentFileIsNeverSentAgain() {
        let plan = TrackOutbox.plan(
            pending: [], sent: [entry(1, ageMs: day)], outstanding: [], nowMs: now)
        XCTAssertTrue(plan.send.isEmpty)
        XCTAssertTrue(plan.dropSent.isEmpty)
    }

    func testFilesOlderThanTwoWeeksAreDropped() {
        let old = 14 * day + 1
        let plan = TrackOutbox.plan(
            pending: [entry(1, ageMs: old), entry(2, ageMs: 14 * day)],
            sent: [entry(3, ageMs: old), entry(4, ageMs: old), entry(5, ageMs: 1)],
            outstanding: ["workout-4.json"], nowMs: now)
        XCTAssertEqual(plan.send, ["workout-2.json"])
        XCTAssertEqual(plan.dropPending, ["workout-1.json"])
        // One still transferring is kept, however old.
        XCTAssertEqual(plan.dropSent, ["workout-3.json"])
    }

    func testAtMostFiftyWaitTheOldestGoFirst() {
        let pending = (1...Int64(52)).map { entry($0, ageMs: 100 - $0) }
        let plan = TrackOutbox.plan(pending: pending, sent: [], outstanding: [], nowMs: now)
        XCTAssertEqual(plan.send.count, TrackOutbox.maxPending)
        XCTAssertEqual(plan.send.first, "workout-3.json")
        XCTAssertEqual(plan.send.last, "workout-52.json")
        XCTAssertEqual(Set(plan.dropPending), ["workout-1.json", "workout-2.json"])
    }

    func testOtherFilesAreLeftAlone() {
        let plan = TrackOutbox.plan(
            pending: [TrackOutbox.Entry(name: "notes.txt", createdAtMs: 0)],
            sent: [TrackOutbox.Entry(name: "notes.txt", createdAtMs: 0)], outstanding: [],
            nowMs: now)
        XCTAssertEqual(plan, TrackOutbox.Plan())
    }

    func testNothingWaitingNothingToDo() {
        XCTAssertEqual(
            TrackOutbox.plan(pending: [], sent: [], outstanding: [], nowMs: now), TrackOutbox.Plan())
    }

    func testTheOldCachesAreRemovedUnlessStillTransferring() {
        XCTAssertEqual(
            TrackOutbox.oldCachesToDrop(
                ["workout-2.json", "workout-1.json", "workout-3.json", "other.json"],
                outstanding: ["workout-3.json"]),
            ["workout-1.json", "workout-2.json"])
    }
}

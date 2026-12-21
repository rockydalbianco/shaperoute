import XCTest

@testable import WatchCore

final class PhoneUpdatesTests: XCTestCase {
    private let phoneStart = WatchMessage.start(activity: "running", from: .phone, at: 1)
    private let phonePause = WatchMessage.command(.pause, from: .phone, at: 1)
    private let settings = WatchMessage.settings(units: .km, heartZones: nil, at: 1)

    func testAWorkoutFromTheWristTellsThePhoneNothing() {
        var updates = PhoneUpdates()
        XCTAssertFalse(updates.phaseChanged(at: 0))
        for at in stride(from: Int64(0), through: 60_000, by: 1000) {
            XCTAssertEqual(updates.collected(at: at, bpm: 140, during: true), PhoneUpdates.Due())
        }
        XCTAssertFalse(updates.phaseChanged(at: 61_000))
        XCTAssertFalse(updates.phoneFollows)
    }

    func testThePhoneStartTellsItAsBefore() {
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        XCTAssertTrue(updates.phoneFollows)
        XCTAssertTrue(updates.phaseChanged(at: 0))
        // The state went with the change: the heart rate goes at once, the
        // state again 5 s after the change.
        XCTAssertEqual(
            updates.collected(at: 1000, bpm: 120, during: true), PhoneUpdates.Due(heartBpm: 120))
        XCTAssertEqual(updates.collected(at: 4999, bpm: 121, during: true), PhoneUpdates.Due())
        XCTAssertEqual(
            updates.collected(at: 5000, bpm: 122, during: true), PhoneUpdates.Due(state: true))
        XCTAssertEqual(
            updates.collected(at: 6000, bpm: 123, during: true),
            PhoneUpdates.Due(heartBpm: 123))
    }

    func testTheHeartAndTheStateEveryFiveSeconds() {
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        var hearts = 0
        var states = 0
        for at in stride(from: Int64(0), through: 59_000, by: 1000) {
            let due = updates.collected(at: at, bpm: 150, during: true)
            hearts += due.heartBpm == nil ? 0 : 1
            states += due.state ? 1 : 0
        }
        XCTAssertEqual(hearts, 12)
        XCTAssertEqual(states, 12)
    }

    func testAMeasureOutOfRangeIsNotTold() {
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        XCTAssertNil(updates.collected(at: 0, bpm: 0, during: true).heartBpm)
        XCTAssertNil(updates.collected(at: 0, bpm: 301, during: true).heartBpm)
        XCTAssertNil(updates.collected(at: 0, bpm: nil, during: true).heartBpm)
        XCTAssertEqual(updates.collected(at: 0, bpm: 300, during: true).heartBpm, 300)
    }

    func testNoStateWithoutAWorkout() {
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        XCTAssertFalse(updates.collected(at: 0, bpm: nil, during: false).state)
    }

    func testTheRunScreenOpenOnAWorkoutFromTheWrist() {
        // The phone's settings, sent as its run screen opens.
        var updates = PhoneUpdates()
        XCTAssertFalse(updates.phaseChanged(at: 0))
        updates.heard(settings, during: true)
        XCTAssertTrue(updates.phoneFollows)
        XCTAssertEqual(
            updates.collected(at: 30_000, bpm: 130, during: true),
            PhoneUpdates.Due(heartBpm: 130, state: true))
    }

    func testAPhoneCommandDuringAWorkoutFollows() {
        var updates = PhoneUpdates()
        updates.heard(phonePause, during: true)
        XCTAssertTrue(updates.phoneFollows)
    }

    func testThePhoneOutsideAWorkoutDoesNotFollow() {
        var updates = PhoneUpdates()
        updates.heard(settings, during: false)
        updates.heard(phonePause, during: false)
        XCTAssertFalse(updates.phoneFollows)
    }

    func testTheWatchsOwnMessagesAndRoutesDoNotFollow() {
        var updates = PhoneUpdates()
        updates.heard(.start(activity: "running", from: .watch, at: 1), during: true)
        updates.heard(.command(.end, from: .watch, at: 1), during: true)
        updates.heard(.heartRate(bpm: 120, at: 1), during: true)
        updates.heard(.routes(favorites: [], at: 1), during: true)
        XCTAssertFalse(updates.phoneFollows)
    }

    func testAPhoneStartDuringAWorkoutFromTheWristFollows() {
        // The watch lets the start go, its workout already on; the phone's
        // run screen follows that workout all the same.
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: true)
        XCTAssertTrue(updates.phoneFollows)
    }

    func testTheWakeFollows() {
        var updates = PhoneUpdates()
        updates.phoneWoke()
        XCTAssertTrue(updates.phaseChanged(at: 0))
    }

    func testTheEndOfTheWorkoutStopsFollowing() {
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        _ = updates.collected(at: 0, bpm: 140, during: true)
        updates.workoutOver()
        XCTAssertFalse(updates.phoneFollows)
        XCTAssertFalse(updates.phaseChanged(at: 1000))
        XCTAssertEqual(updates.collected(at: 1000, bpm: 140, during: true), PhoneUpdates.Due())
        // The next phone start tells it at once again.
        updates.heard(phoneStart, during: false)
        XCTAssertEqual(
            updates.collected(at: 1000, bpm: 140, during: true),
            PhoneUpdates.Due(heartBpm: 140, state: true))
    }

    func testFollowingAgainKeepsTheTimes() {
        // A second phone message does not reset the 5 s.
        var updates = PhoneUpdates()
        updates.heard(phoneStart, during: false)
        _ = updates.collected(at: 0, bpm: 140, during: true)
        updates.heard(phonePause, during: true)
        XCTAssertEqual(updates.collected(at: 1000, bpm: 140, during: true), PhoneUpdates.Due())
    }
}

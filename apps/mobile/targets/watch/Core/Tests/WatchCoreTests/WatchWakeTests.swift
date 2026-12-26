import XCTest

@testable import WatchCore

/// The gym, the matches and the flight are looked for among all the sports:
/// the watch offers them no more (TASK-726), the rule stays.
final class WatchWakeTests: XCTestCase {
    func testARunWakesTheRun() throws {
        let sports = try WatchSports.offered()
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 37, outdoor: true, among: sports)?.activity, "running")
    }

    func testTheGymIsIndoors() throws {
        let sports = try WatchSports.all()
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 50, outdoor: false, among: sports)?.activity, "gym")
        // Indoors or not, the gym is the only one of its kind.
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 50, outdoor: true, among: sports)?.activity, "gym")
    }

    func testSportsOfTheSameKindTakeTheFirst() throws {
        // Cycling, mountain biking and gravel are all Apple's cycling: the
        // phone's start, with the app's sport, says which.
        let sports = try WatchSports.offered()
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 13, outdoor: true, among: sports)?.activity, "cycling")
    }

    func testAMatchWakesItsSport() throws {
        // Futsal is Apple's football and padel its tennis: the phone's
        // start, with the app's sport, says which.
        let sports = try WatchSports.all()
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 41, outdoor: true, among: sports)?.activity, "football")
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 6, outdoor: true, among: sports)?.activity, "basketball")
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 48, outdoor: true, among: sports)?.activity, "tennis")
    }

    func testAFlightWakesTheFlight() throws {
        // Apple's `.other`, the paragliding flight's (TASK-305 part R4).
        let sports = try WatchSports.all()
        XCTAssertEqual(
            WatchWake.sport(appleWorkout: 3000, outdoor: true, among: sports)?.activity,
            "paragliding")
    }

    func testASportTheWatchDoesNotOfferWakesNothing() throws {
        let sports = try WatchSports.offered()
        // The open-water swim is off on the watch.
        XCTAssertNil(WatchWake.sport(appleWorkout: 46, outdoor: true, among: sports))
        // American football: no sport of MuW's.
        XCTAssertNil(WatchWake.sport(appleWorkout: 1, outdoor: true, among: sports))
    }
}

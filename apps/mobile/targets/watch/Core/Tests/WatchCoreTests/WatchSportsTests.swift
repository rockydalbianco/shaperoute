import XCTest

@testable import WatchCore

final class WatchSportsTests: XCTestCase {
    func testTheTableIsRead() throws {
        let sports = try WatchSports.all()
        XCTAssertFalse(sports.isEmpty)
        XCTAssertEqual(Set(sports.map(\.activity)).count, sports.count)
        XCTAssertEqual(sports.first?.activity, "running")
    }

    func testARunIsGuidedOutdoors() throws {
        let run = try XCTUnwrap(try WatchSports.all().first { $0.activity == "running" })
        XCTAssertEqual(run.appleWorkout, 37)
        XCTAssertEqual(run.pace, .km)
        XCTAssertTrue(run.guided)
        XCTAssertTrue(run.gps)
        XCTAssertTrue(run.onWatch)
    }

    func testTheGymHasNoGPSAndTheSkiNoRoute() throws {
        let sports = try WatchSports.all()
        let gym = try XCTUnwrap(sports.first { $0.activity == "gym" })
        XCTAssertFalse(gym.gps)
        XCTAssertFalse(gym.guided)
        let ski = try XCTUnwrap(sports.first { $0.activity == "skiing" })
        XCTAssertTrue(ski.gps)
        XCTAssertFalse(ski.guided)
    }

    func testTheSwimIsNotOfferedYet() throws {
        let swim = try XCTUnwrap(try WatchSports.all().first { $0.activity == "swimming" })
        XCTAssertEqual(swim.pace, .swim)
        XCTAssertTrue(swim.onWater)
        XCTAssertFalse(swim.onWatch)
        XCTAssertFalse(try WatchSports.offered().contains(swim))
    }

    func testTheWatchOffersTheFourSportsOfRoutesOnly() throws {
        // TASK-726: a walk, a run, a ride and a paddle, no match nor gym.
        let offered = try WatchSports.offered()
        XCTAssertEqual(
            Set(offered.map(\.activity)), ["running", "walking", "cycling", "paddling"])
        // Only a run starts without a route.
        XCTAssertEqual(offered.filter(\.free).map(\.activity), ["running"])
        XCTAssertTrue(offered.allSatisfy { $0.guided && $0.gps })
    }

    func testTheRoutesOfTheSportsGoneAreFollowedWithTheFour() throws {
        // Favorites already on the watch, drawn for a hike or an MTB.
        let offered = try WatchSports.offered()
        func sport(of activity: String) -> String? {
            offered.first { $0.takes(activity) }?.activity
        }
        XCTAssertEqual(sport(of: "hiking"), "walking")
        XCTAssertEqual(sport(of: "snowshoeing"), "walking")
        XCTAssertEqual(sport(of: "mountain_biking"), "cycling")
        XCTAssertEqual(sport(of: "gravel_biking"), "cycling")
        XCTAssertEqual(sport(of: "running"), "running")
        XCTAssertEqual(sport(of: "paddling"), "paddling")
        // A swim is followed by none of them.
        XCTAssertNil(sport(of: "swimming"))
    }

    func testATableOfBeforeStartsEverySport() throws {
        let data = Data(
            #"{"version":1,"sports":[{"activity":"running","name":"Run","emoji":"","appleWorkout":37,"pace":"km","onWater":false,"guided":true,"gps":true,"onWatch":true}]}"#
                .utf8)
        let run = try XCTUnwrap(try WatchSports.read(data).first)
        XCTAssertTrue(run.free)
        XCTAssertEqual(run.follows, [])
    }

    func testAnotherVersionIsRefused() {
        let data = Data(#"{"version":2,"sports":[]}"#.utf8)
        XCTAssertThrowsError(try WatchSports.read(data))
    }
}

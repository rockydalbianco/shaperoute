import XCTest

@testable import WatchCore

/// One workout, its own track, once (TASK-586 part A, ADR-0457).
final class WorkoutRecordTests: XCTestCase {
    private func fix(_ second: Int64) -> TrackFixPoint {
        TrackFixPoint(
            point: LatLon(46 + Double(second) * 1e-5, 11), timeMs: second * 1000,
            accuracyM: 5, altitudeM: nil)
    }

    /// A run outdoors: fixes from 10 s to 70 s, a pause from 30 s to 40 s.
    private func outdoorRun() -> WorkoutRecord {
        var record = WorkoutRecord(activity: "running", startedAtMs: 5000, route: nil)
        for second in Int64(10)...30 {
            record.log.add(fix(second))
        }
        record.log.pause(at: 30_500)
        record.log.resume(at: 40_000)
        for second in Int64(41)...70 {
            record.log.add(fix(second))
        }
        record.distanceM = 400
        return record
    }

    func testTheGymAfterARunHasNoneOfItsLineNorItsPauses() throws {
        var first = outdoorRun()
        XCTAssertNotNil(first.takeTrack(endedAtMs: 71_000, movingMs: 56_000))
        // A1: the next workout, indoors, starts from a record of its own.
        var gym = WorkoutRecord(activity: "gym", startedAtMs: 100_000, route: nil)
        gym.log.pause(at: 200_000)
        gym.log.resume(at: 260_000)
        let track = try XCTUnwrap(gym.takeTrack(endedAtMs: 400_000, movingMs: 240_000))
        XCTAssertEqual(track.activity, "gym")
        XCTAssertTrue(track.fixes.isEmpty)
        XCTAssertEqual(track.pauses, [TrackPause(fromMs: 200_000, toMs: 260_000)])
    }

    func testThePausesOfTwoIndoorWorkoutsDoNotAddUp() throws {
        var yoga = WorkoutRecord(activity: "yoga", startedAtMs: 0, route: nil)
        yoga.log.pause(at: 10_000)
        yoga.log.resume(at: 20_000)
        _ = yoga.takeTrack(endedAtMs: 60_000, movingMs: 50_000)
        var stretching = WorkoutRecord(activity: "stretching", startedAtMs: 100_000, route: nil)
        let track = try XCTUnwrap(stretching.takeTrack(endedAtMs: 160_000, movingMs: 60_000))
        XCTAssertTrue(track.pauses.isEmpty)
    }

    func testTheTrackIsGivenOnce() {
        var record = outdoorRun()
        XCTAssertNotNil(record.takeTrack(endedAtMs: 71_000, movingMs: 56_000))
        // A5: the system ended the session, then «Finish».
        XCTAssertNil(record.takeTrack(endedAtMs: 90_000, movingMs: 56_000))
        XCTAssertTrue(record.trackTaken)
    }

    func testANewWorkoutWhileTheOldIsSavingLeavesTheOldTrackAsItWas() throws {
        // A2: the record left the app at «Finish»; «Done» and a new start
        // make a record of their own.
        var ended = outdoorRun()
        ended.arrived = true
        ended.kcal = 31
        ended.heartAvgBpm = 142
        var next = WorkoutRecord(activity: "cycling", startedAtMs: 80_000, route: nil)
        next.log.add(fix(81))
        next.distanceM = 5
        let track = try XCTUnwrap(ended.takeTrack(endedAtMs: 71_000, movingMs: 56_000))
        XCTAssertEqual(track.activity, "running")
        XCTAssertEqual(track.startedAtMs, 5000)
        XCTAssertEqual(track.status, .arrived)
        XCTAssertEqual(track.fixes.count, 51)
        XCTAssertEqual(track.distanceM, 400)
        XCTAssertEqual(track.kcal, 31)
        XCTAssertEqual(track.heartAvgBpm, 142)
    }

    func testNoCaloriesAndAnEndBeforeTheStartAreAsTheTrackHadThem() throws {
        var record = WorkoutRecord(activity: "running", startedAtMs: 50_000, route: nil)
        let track = try XCTUnwrap(record.takeTrack(endedAtMs: 40_000, movingMs: 0))
        XCTAssertNil(track.kcal)
        XCTAssertEqual(track.endedAtMs, 50_000)
        XCTAssertEqual(track.status, .stopped)
    }

    func testTheRouteGoesWithTheTrack() throws {
        let route = WatchRoute(
            key: "k", title: "Star", activity: "running", distanceM: 1000,
            points: [LatLon(46, 11), LatLon(46.001, 11)], directions: [], walks: [],
            word: nil, anywhere: false, ride: false, paddle: false, announceM: 50,
            similarity: 0.9)
        var record = WorkoutRecord(activity: "running", startedAtMs: 0, route: route)
        let track = try XCTUnwrap(record.takeTrack(endedAtMs: 1000, movingMs: 1000))
        XCTAssertEqual(track.route, TrackedRoute(route))
    }

    /// Same numbers: for every valid track of the fixtures, the record gives
    /// the track `TrackLog.track` gave before TASK-586.
    func testEveryValidFixtureGivesTheSameTrackAsTheLogDid() throws {
        let fixtures = try XCTUnwrap(fixture("tracks.json") as? [String: Any])
        let valid = cases(fixtures["valid"])
        XCTAssertFalse(valid.isEmpty)
        for entry in valid {
            let name = entry["name"] as? String ?? "?"
            let json = try XCTUnwrap(entry["json"] as? [String: Any], name)
            let saved = try WatchTrack.decode(json)
            var log = TrackLog()
            var pauses = saved.pauses[...]
            for fix in saved.fixes {
                while let pause = pauses.first, pause.toMs <= fix.timeMs {
                    log.pause(at: pause.fromMs)
                    log.resume(at: pause.toMs)
                    pauses = pauses.dropFirst()
                }
                log.add(fix)
            }
            for pause in pauses {
                log.pause(at: pause.fromMs)
                log.resume(at: pause.toMs)
            }
            let before = log.track(
                activity: saved.activity, startedAtMs: saved.startedAtMs,
                endedAtMs: max(saved.endedAtMs, saved.startedAtMs), status: saved.status,
                route: nil, distanceM: saved.distanceM, movingMs: saved.movingMs,
                kcal: (saved.kcal ?? 0) > 0 ? saved.kcal : nil, heartAvgBpm: saved.heartAvgBpm)
            var record = WorkoutRecord(
                activity: saved.activity, startedAtMs: saved.startedAtMs, route: nil)
            record.log = log
            record.arrived = saved.status == .arrived
            record.distanceM = saved.distanceM
            record.kcal = saved.kcal ?? 0
            record.heartAvgBpm = saved.heartAvgBpm
            XCTAssertEqual(
                record.takeTrack(endedAtMs: saved.endedAtMs, movingMs: saved.movingMs), before,
                name)
        }
    }
}

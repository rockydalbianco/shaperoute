import XCTest

@testable import WatchCore

/// The waves and the top speed of the watch (TASK-533 part F): the same
/// numbers as the phone's for the same tracks, Fixtures/water.json, which
/// src/water/waterParity.test.ts writes and checks too.
final class WaterTests: XCTestCase {
    private struct Case {
        let name: String
        let steps: [WaterStep]
        let waves: [Double]
        let longestM: Double?
        let topSpeedMps: Double?
        let surfTopSpeedMps: Double?
    }

    private func waterCases() throws -> [Case] {
        let file = try XCTUnwrap(fixture("water.json") as? [String: Any])
        XCTAssertEqual(file["version"] as? Int, 1)
        return try cases(file["cases"]).map { entry in
            let name = entry["name"] as? String ?? "?"
            let pauses = cases(entry["pauses"]).map {
                TrackPause(
                    fromMs: Int64(($0["fromMs"] as? NSNumber)?.int64Value ?? 0),
                    toMs: Int64(($0["toMs"] as? NSNumber)?.int64Value ?? 0))
            }
            let fixes = try cases(entry["fixes"]).map { fix -> (TrackFixPoint, Bool) in
                let lat = try XCTUnwrap(fix["lat"] as? Double, name)
                let lon = try XCTUnwrap(fix["lon"] as? Double, name)
                let time = try XCTUnwrap(fix["timeMs"] as? NSNumber, name)
                return (
                    TrackFixPoint(
                        point: LatLon(lat, lon), timeMs: time.int64Value, accuracyM: 4,
                        altitudeM: nil),
                    fix["gap"] as? Bool ?? false
                )
            }
            let steps = fixes.indices.dropFirst().map { index in
                WaterStep.between(
                    fixes[index - 1].0, fixes[index].0, gap: fixes[index].1, pauses: pauses)
            }
            return Case(
                name: name, steps: steps,
                waves: entry["waves"] as? [Double] ?? [],
                longestM: entry["longestM"] as? Double,
                topSpeedMps: entry["topSpeedMps"] as? Double,
                surfTopSpeedMps: entry["surfTopSpeedMps"] as? Double)
        }
    }

    func testTheWavesAreThePhones() throws {
        let all = try waterCases()
        XCTAssertEqual(all.count, 9)
        for entry in all {
            var scan = SurfScan()
            entry.steps.forEach { scan.add($0) }
            XCTAssertEqual(scan.waves.count, entry.waves.count, entry.name)
            for (wave, expected) in zip(scan.waves, entry.waves) {
                XCTAssertEqual(wave, expected, accuracy: 1e-6, entry.name)
            }
            if let longest = entry.longestM {
                XCTAssertEqual(try XCTUnwrap(scan.longestM, entry.name), longest, accuracy: 1e-6)
            } else {
                XCTAssertNil(scan.longestM, entry.name)
            }
        }
    }

    func testTheTopSpeedIsThePhones() throws {
        for entry in try waterCases() {
            for (holdMs, expected) in [
                (TopSpeedScan.holdMs, entry.topSpeedMps),
                (SurfScan.speedHoldMs, entry.surfTopSpeedMps),
            ] {
                var scan = TopSpeedScan(holdMs: holdMs)
                entry.steps.forEach { scan.add($0) }
                if let top = expected {
                    XCTAssertEqual(
                        try XCTUnwrap(scan.topMps, entry.name), top, accuracy: 1e-6, entry.name)
                } else {
                    XCTAssertNil(scan.topMps, entry.name)
                }
            }
        }
    }

    func testTheWavesSoFarCountTheRideGoingOn() {
        // Ten seconds at 5 m/s, not yet ended: already a wave on the wrist.
        var scan = SurfScan()
        for _ in 0..<10 {
            scan.add(WaterStep(metres: 5, ms: 1000, gap: false))
        }
        XCTAssertEqual(scan.waves, [50])
        // Three seconds slower end it, and it stays one.
        for _ in 0..<3 {
            scan.add(WaterStep(metres: 0.5, ms: 1000, gap: false))
        }
        XCTAssertEqual(scan.waves, [50])
        XCTAssertEqual(scan.longestM, 50)
    }

    func testAPauseLeavesNoMetresAndNoTime() {
        let from = TrackFixPoint(point: LatLon(45.88, 10.84), timeMs: 0, accuracyM: 4, altitudeM: nil)
        let to = TrackFixPoint(point: LatLon(45.89, 10.84), timeMs: 61_000, accuracyM: 4, altitudeM: nil)
        let step = WaterStep.between(
            from, to, gap: true, pauses: [TrackPause(fromMs: 500, toMs: 60_500)])
        XCTAssertEqual(step, WaterStep(metres: 0, ms: 1000, gap: true))
    }

    func testTheWristCountsTheFixesOfTheFile() throws {
        // WaterLive takes the fixes as the TrackLog keeps them: the same
        // numbers as the steps, the gap after a pause from `resume`.
        let file = try XCTUnwrap(fixture("water.json") as? [String: Any])
        let entry = try XCTUnwrap(
            cases(file["cases"]).first { $0["name"] as? String == "a pause in a ride" })
        let pauses = cases(entry["pauses"]).map {
            TrackPause(
                fromMs: ($0["fromMs"] as? NSNumber)?.int64Value ?? 0,
                toMs: ($0["toMs"] as? NSNumber)?.int64Value ?? 0)
        }
        // The wind sports hold their top speed for ten seconds, a surf
        // session for three, as the phone's waterNumbers.
        for (waves, key) in [(false, "topSpeedMps"), (true, "surfTopSpeedMps")] {
            var live = WaterLive(waves: waves)
            for fix in cases(entry["fixes"]) {
                if fix["gap"] as? Bool == true {
                    live.resume()
                }
                let point = TrackFixPoint(
                    point: LatLon(fix["lat"] as? Double ?? 0, fix["lon"] as? Double ?? 0),
                    timeMs: (fix["timeMs"] as? NSNumber)?.int64Value ?? 0, accuracyM: 4,
                    altitudeM: nil)
                live.add(point, pauses: pauses)
            }
            let expected = entry["waves"] as? [Double] ?? []
            XCTAssertEqual(live.surf.waves.count, expected.count)
            for (wave, metres) in zip(live.surf.waves, expected) {
                XCTAssertEqual(wave, metres, accuracy: 1e-6)
            }
            XCTAssertEqual(
                try XCTUnwrap(live.top.topMps), try XCTUnwrap(entry[key] as? Double),
                accuracy: 1e-6, key)
        }
    }

    func testTheSpeedsAndMilesAreWrittenAsTheApp() {
        // src/water/WaterCards.test.tsx: 15.6 kn, 21.6 km/h, 1.67 NM.
        XCTAssertEqual(WatchFormat.speed(mps: 8, speed: .knots), "15.6 kn")
        XCTAssertEqual(WatchFormat.speed(mps: 8, speed: .knots, units: .mi), "15.6 kn")
        XCTAssertEqual(WatchFormat.speed(mps: 6, speed: .units), "21.6 km/h")
        XCTAssertEqual(WatchFormat.speed(mps: 6, speed: .units, units: .mi), "13.4 mph")
        XCTAssertEqual(WatchFormat.speed(mps: -1, speed: .knots), "0.0 kn")
        XCTAssertEqual(WatchFormat.nauticalMiles(metres: 3096), "1.67 NM")
        XCTAssertEqual(WatchFormat.nauticalMiles(metres: 13_520), "7.30 NM")
        // toFixed(1) takes the larger of an exact half.
        XCTAssertEqual(WatchFormat.fixed1(0.25), "0.3")
    }

    func testTheWaterSportsAreReadWithTheirKeysAndWithout() throws {
        let sports = try WatchSports.all()
        let surf = try XCTUnwrap(sports.first { $0.activity == "surfing" })
        XCTAssertEqual(surf.speed, .units)
        XCTAssertTrue(surf.waves)
        let sail = try XCTUnwrap(sports.first { $0.activity == "sailing" })
        XCTAssertEqual(sail.speed, .knots)
        XCTAssertTrue(sail.nauticalMiles)
        let run = try XCTUnwrap(sports.first { $0.activity == "running" })
        XCTAssertNil(run.speed)
        XCTAssertFalse(run.waves)
        // A sports.json written before the water sports: a pace, no waves.
        let old = Data(
            """
            {"version": 1, "sports": [{"activity": "running", "name": "Run", "emoji": "x",
            "appleWorkout": 37, "pace": "km", "onWater": false, "guided": true, "gps": true,
            "onWatch": true}]}
            """.utf8)
        let read = try XCTUnwrap(try WatchSports.read(old).first)
        XCTAssertNil(read.speed)
        XCTAssertFalse(read.nauticalMiles)
        XCTAssertFalse(read.waves)
    }
}

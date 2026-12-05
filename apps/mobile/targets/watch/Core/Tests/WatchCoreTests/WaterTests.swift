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
                topSpeedMps: entry["topSpeedMps"] as? Double)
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
            var scan = TopSpeedScan()
            entry.steps.forEach { scan.add($0) }
            if let top = entry.topSpeedMps {
                XCTAssertEqual(try XCTUnwrap(scan.topMps, entry.name), top, accuracy: 1e-6)
            } else {
                XCTAssertNil(scan.topMps, entry.name)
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
}

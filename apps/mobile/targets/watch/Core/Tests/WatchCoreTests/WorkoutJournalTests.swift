import XCTest

@testable import WatchCore

/// The watch app during a workout, as WorkoutManager and PhoneLink do it: it
/// asks the journal at each change of phase and every five seconds, and adds
/// what is due to the file.
private struct Wrist {
    var record: WorkoutRecord
    var workout: Workout
    var pad: MatchPad?
    var journal = WorkoutJournal()
    /// The workout's file; nil while there is none.
    var file: Data?
    /// No room on the disk: what is due is not written.
    var full = false
    /// The positions of each block written.
    var blocks: [Int] = []
    var nowMs: Int64

    init(_ activity: String, startedAtMs: Int64 = 1_000_000, route: WatchRoute? = nil) {
        record = WorkoutRecord(activity: activity, startedAtMs: startedAtMs, route: route)
        workout = Workout(activity: activity)
        pad = WatchMatchSport(activity: activity).map {
            MatchPad(sport: $0, startedAtMs: startedAtMs)
        }
        nowMs = startedAtMs
        workout.apply(.start, at: nowMs)
    }

    mutating func apply(_ event: WorkoutEvent) throws {
        let applied = workout.apply(event, at: nowMs)
        XCTAssertTrue(applied)
        if event == .pause {
            record.log.pause(at: nowMs)
        } else if event == .resume {
            record.log.resume(at: nowMs)
        }
        try keep()
    }

    /// The countdown, then the clock runs.
    mutating func begin() throws {
        nowMs += 3000
        try apply(.countdownDone)
    }

    /// `seconds` go by, each with a position when the sport has the GPS.
    mutating func go(_ seconds: Int, gps: Bool = true) throws {
        for _ in 0..<seconds {
            nowMs += 1000
            if gps {
                record.log.add(Self.fix(nowMs))
            }
            if workout.phase == .running {
                record.distanceM += 2.7
                record.kcal += 0.21
                record.heartAvgBpm = 140 + Int(nowMs / 1000) % 7
            }
            if (nowMs - record.startedAtMs) % 5000 == 3000 {
                try keep()
            }
        }
    }

    mutating func keep() throws {
        guard
            let entry = journal.entry(
                of: record, workout: workout, taps: pad?.taps ?? [], at: nowMs)
        else {
            return
        }
        XCTAssertEqual(entry.startedAtMs, record.startedAtMs)
        if !full {
            file = (file ?? Data()) + (try entry.data(making: file == nil))
        }
        blocks.append(entry.block.fixes.count)
    }

    /// The track «Finish» would give now.
    func finished() throws -> WatchTrack {
        var record = record
        var track = try XCTUnwrap(
            record.takeTrack(endedAtMs: nowMs, movingMs: workout.movingMs(at: nowMs)))
        track.matchTaps = pad?.taps ?? []
        return track
    }

    static func fix(_ ms: Int64) -> TrackFixPoint {
        let second = Double(ms) / 1000
        return TrackFixPoint(
            point: LatLon(46.012345678901234 + second * 1e-5, 11.3 + second / 3 * 1e-5), timeMs: ms,
            accuracyM: Int(second).isMultiple(of: 9) ? nil : 4.7,
            altitudeM: Int(second).isMultiple(of: 4) ? nil : 448.25 + second / 7)
    }
}

/// What the phone gets of a file found at the opening of the app.
private func left(_ file: Data?) throws -> WatchTrack? {
    WorkoutJournal.track(in: try XCTUnwrap(file))
}

/// The workout going on, kept in a file (TASK-586 part D, ADR-0457).
final class WorkoutJournalTests: XCTestCase {
    private let route = WatchRoute(
        key: "k", title: "Cuore di «Levico»\nè qui", activity: "running", distanceM: 1000,
        points: [LatLon(46.1, 11.2), LatLon(46.123456789012345, 11), LatLon(46.2, 11.3)],
        directions: [], walks: [[0, 1]], word: "CIAO", anywhere: false, ride: false,
        paddle: false, announceM: 50, similarity: 0.91)

    // MARK: Written and read again

    func testTheFileGivesTheTrackFinishWouldHaveGiven() throws {
        var wrist = Wrist("running", route: route)
        try wrist.begin()
        try wrist.go(90)
        try wrist.apply(.pause)
        try wrist.go(45)
        try wrist.apply(.resume)
        try wrist.go(60)
        // The last block is of this moment.
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track, try wrist.finished())
        XCTAssertEqual(track.status, .stopped)
        XCTAssertEqual(track.route, TrackedRoute(route))
        XCTAssertEqual(track.fixes.count, 150)
        XCTAssertEqual(track.pauses, [TrackPause(fromMs: 1_093_000, toMs: 1_138_000)])
        XCTAssertEqual(track.movingMs, 150_000)
        // And the phone reads it as any other.
        let read = try WatchTrack.decode(JSONSerialization.jsonObject(with: track.data()))
        XCTAssertEqual(read, track)
    }

    func testABlockEveryHalfMinuteNeverAtEachPosition() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(300)
        // The start, then ten blocks of thirty positions.
        XCTAssertEqual(wrist.blocks, [0] + Array(repeating: 30, count: 10))
        XCTAssertEqual(try left(wrist.file)?.fixes, wrist.record.log.fixes)
    }

    func testABlockEveryHundredPositionsWhenTheyComeFaster() throws {
        var wrist = Wrist("cycling")
        try wrist.begin()
        for _ in 0..<250 {
            wrist.nowMs += 100
            wrist.record.log.add(Wrist.fix(wrist.nowMs))
            try wrist.keep()
        }
        XCTAssertEqual(wrist.blocks, [0, 100, 100])
        XCTAssertEqual(try left(wrist.file)?.fixes.count, 200)
    }

    func testOnlyWhatCameAfterTheLastBlockIsLost() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(119)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.fixes.count, 90)
        XCTAssertEqual(track.endedAtMs, 1_093_000)
        XCTAssertEqual(track.endedAtMs, track.fixes.last?.timeMs)
        XCTAssertEqual(track.movingMs, 90_000)
    }

    func testAfterFinishTheFileHasTheWholeWorkout() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(47)
        try wrist.apply(.end)
        // Apple Health is still saving, and the app closes: nothing is lost.
        XCTAssertEqual(try left(wrist.file), try wrist.finished())
        XCTAssertEqual(try left(wrist.file)?.fixes.count, 47)
    }

    func testAClockGoneBackDoesNotStopTheBlocks() throws {
        var wrist = Wrist("gym")
        try wrist.begin()
        try wrist.go(60, gps: false)
        wrist.nowMs -= 3_600_000
        try wrist.keep()
        XCTAssertEqual(wrist.blocks.count, 4)
    }

    func testALongWorkoutKeepsTheMostThePhoneTakes() throws {
        var wrist = Wrist("hiking")
        try wrist.begin()
        try wrist.go(WatchTrack.maxFixes + 100)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.fixes.count, WatchTrack.maxFixes)
        XCTAssertEqual(track, try wrist.finished())
    }

    // MARK: A file cut short

    /// Cut at any byte, the file gives the workout as it was at the last
    /// block it has whole.
    func testAFileCutAnywhereIsReadUpToItsLastWholeBlock() throws {
        var wrist = Wrist("running", route: route)
        /// How long the file was after each block, and its workout then.
        var whole: [(bytes: Int, track: WatchTrack?)] = []
        try wrist.begin()
        whole.append((try XCTUnwrap(wrist.file).count, nil))
        for step in 0..<4 {
            if step == 2 {
                try wrist.apply(.pause)
                whole.append((try XCTUnwrap(wrist.file).count, try wrist.finished()))
                wrist.nowMs += 5000
                try wrist.apply(.resume)
                whole.append((try XCTUnwrap(wrist.file).count, try wrist.finished()))
            }
            wrist.nowMs += 30_000
            wrist.record.log.add(Wrist.fix(wrist.nowMs))
            try wrist.keep()
            whole.append((try XCTUnwrap(wrist.file).count, try wrist.finished()))
        }
        let file = try XCTUnwrap(wrist.file)
        XCTAssertEqual(whole.count, 7)
        XCTAssertEqual(whole.last?.bytes, file.count)
        for bytes in 0...file.count {
            let expected = whole.last { $0.bytes <= bytes }?.track
            XCTAssertEqual(try left(file.prefix(bytes)), expected, "\(bytes) bytes")
        }
    }

    /// The disk was full for a moment: a block stays cut, and the ones after
    /// it are read all the same.
    func testABlockCutInTheMiddleCostsOnlyItsOwnPositions() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(60)
        let whole = try XCTUnwrap(wrist.file).count
        try wrist.go(30)
        wrist.file = wrist.file?.prefix(whole + 40)
        try wrist.go(30)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.fixes, wrist.record.log.fixes.filter {
            $0.timeMs <= 1_063_000 || $0.timeMs > 1_093_000
        })
        XCTAssertEqual(track.movingMs, 120_000)
        XCTAssertEqual(track.distanceM, wrist.record.distanceM)
    }

    /// No room as the workout began: the file is made at the first block
    /// that finds some, and has the totals of the whole workout.
    func testAFileMadeLaterHasTheWorkoutFromThereOn() throws {
        var wrist = Wrist("running", route: route)
        wrist.full = true
        try wrist.begin()
        try wrist.go(60)
        XCTAssertNil(wrist.file)
        wrist.full = false
        try wrist.go(60)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.route, TrackedRoute(route))
        XCTAssertEqual(track.startedAtMs, 1_000_000)
        XCTAssertEqual(track.fixes, Array(wrist.record.log.fixes.suffix(60)))
        XCTAssertEqual(track.movingMs, 120_000)
        XCTAssertEqual(track.distanceM, wrist.record.distanceM)
    }

    func testAFileThatIsNotAJournalGivesNothing() throws {
        let files = [
            "", "\n", "\n\n{}", "[]", "not a file", "{\"v\":1}", "{\"activity\":\"running\"}",
            // A version after this one's.
            "{\"v\":2,\"activity\":\"gym\",\"startedAtMs\":5}\n"
                + "{\"atMs\":60000,\"movingMs\":55000,\"fixes\":[],\"pauses\":[],"
                + "\"distanceM\":0,\"kcal\":1,\"tapsKept\":0,\"taps\":[]}",
        ]
        for file in files {
            XCTAssertNil(try left(Data(file.utf8)), file)
        }
    }

    /// Never a crash at the opening of the app, whatever the numbers are.
    func testNumbersOutOfPlaceAreNoCrash() throws {
        let file = "{\"v\":1,\"activity\":\"football\",\"startedAtMs\":5000}\n"
            + "{\"atMs\":10,\"movingMs\":60000,\"fixes\":[[46,11,9,null,null],[46,11,3,5,1]],"
            + "\"pauses\":[{\"fromMs\":9,\"toMs\":2}],\"pausedSinceMs\":50,\"distanceM\":0,"
            + "\"kcal\":0,\"tapsKept\":-3,\"taps\":[]}"
        let track = try XCTUnwrap(left(Data(file.utf8)))
        XCTAssertEqual(track.endedAtMs, 5000)
        XCTAssertEqual(try WatchTrack.decode(track.encoded()), track)
        // No number at all: the track's JSON would stop the app.
        let huge = file.replacingOccurrences(of: "\"distanceM\":0", with: "\"distanceM\":1e999")
        XCTAssertNotEqual(huge, file)
        XCTAssertNil(try left(Data(huge.utf8)))
    }

    /// A measure that is no number stays out of the file, and the app goes on.
    func testAMeasureThatIsNoNumberIsAnErrorNotACrash() throws {
        var wrist = Wrist("gym")
        wrist.record.kcal = .nan
        wrist.nowMs += 3000
        wrist.workout.apply(.countdownDone, at: wrist.nowMs)
        let entry = wrist.journal.entry(
            of: wrist.record, workout: wrist.workout, taps: [], at: wrist.nowMs)
        XCTAssertThrowsError(try XCTUnwrap(entry).data(making: true))
    }

    // MARK: Pauses, no GPS, countdown

    func testInAPauseNothingIsWrittenAndTheWorkoutEndsWhereItBegan() throws {
        var wrist = Wrist("hiking")
        try wrist.begin()
        try wrist.go(40)
        try wrist.apply(.pause)
        let paused = try wrist.finished()
        let blocks = wrist.blocks.count
        // An hour at the hut, then the battery is empty.
        try wrist.go(3600)
        XCTAssertEqual(wrist.blocks.count, blocks)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track, paused)
        XCTAssertEqual(track.endedAtMs, 1_043_000)
        XCTAssertEqual(track.movingMs, 40_000)
        XCTAssertEqual(track.fixes.count, 40)
    }

    func testAWorkoutWithoutTheGPSKeepsItsTimeItsPausesAndItsTotals() throws {
        var wrist = Wrist("gym")
        try wrist.begin()
        try wrist.go(600, gps: false)
        try wrist.apply(.pause)
        try wrist.go(60, gps: false)
        try wrist.apply(.resume)
        try wrist.go(300, gps: false)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track, try wrist.finished())
        XCTAssertTrue(track.fixes.isEmpty)
        XCTAssertEqual(track.movingMs, 900_000)
        XCTAssertEqual(track.endedAtMs, 1_963_000)
        XCTAssertEqual(track.pauses, [TrackPause(fromMs: 1_603_000, toMs: 1_663_000)])
        XCTAssertEqual(track.kcal ?? 0, 189, accuracy: 0.001)
        XCTAssertNotNil(track.heartAvgBpm)
    }

    /// Positions lost in a tunnel, or on a treadmill: the time goes on.
    func testARunWhoseGPSStoppedKeepsItsTime() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(60)
        try wrist.go(600, gps: false)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track, try wrist.finished())
        XCTAssertEqual(track.fixes.count, 60)
        XCTAssertEqual(track.movingMs, 660_000)
    }

    func testACountdownStoppedLeavesNoFile() throws {
        var wrist = Wrist("running")
        try wrist.go(2)
        try wrist.keep()
        try wrist.apply(.cancel)
        try wrist.go(60)
        XCTAssertNil(wrist.file)
    }

    func testTheStartAloneIsNothingToSend() throws {
        var wrist = Wrist("running")
        try wrist.begin()
        try wrist.go(20)
        XCTAssertNil(try left(wrist.file))
    }

    func testTheNextWorkoutHasAFileOfItsOwn() throws {
        var first = Wrist("running")
        try first.begin()
        try first.go(60)
        var second = Wrist("gym", startedAtMs: 9_000_000)
        try second.begin()
        try second.go(30, gps: false)
        let track = try XCTUnwrap(left(second.file))
        XCTAssertEqual(track.activity, "gym")
        XCTAssertEqual(track.startedAtMs, 9_000_000)
        XCTAssertTrue(track.fixes.isEmpty)
    }

    // MARK: Never twice

    /// The app closed after the workout's track was written and before its
    /// journal was removed: the journal goes unread, whether the track waits
    /// or was handed over. Another workout's track says nothing of it.
    func testAWorkoutAlreadyInTheOutboxIsNotSentFromItsJournal() {
        let names = [Int64(1), 2, 3, 4].map(TrackOutbox.name)
        let found = WorkoutJournal.found(
            names, pending: [names[1], "notes.txt"],
            sent: [names[3], TrackOutbox.name(startedAtMs: 9)])
        XCTAssertEqual(found.cut, [names[0], names[2]])
        XCTAssertEqual(found.spent, [names[1], names[3]])
    }

    /// The app closed while it made a file: the system's own unfinished file
    /// is left, under another name.
    func testWhatIsLeftOfAFileNotMadeWholeGoesAway() {
        let left = "workout-5.json.sb-5c737d32-GR9Na4"
        let found = WorkoutJournal.found([left, "workout-6.json"], pending: [], sent: [])
        XCTAssertEqual(found.cut, ["workout-6.json"])
        XCTAssertEqual(found.spent, [left])
    }

    func testNoJournalNothingToDo() {
        let found = WorkoutJournal.found([], pending: ["workout-1.json"], sent: [])
        XCTAssertTrue(found.cut.isEmpty)
        XCTAssertTrue(found.spent.isEmpty)
    }

    // MARK: The match

    func testTheTapsOfTheMatchComeBackAlsoAfterAnUndo() throws {
        var wrist = Wrist("tennis")
        try wrist.begin()
        for index in 0..<40 {
            try wrist.go(20)
            let key = index.isMultiple(of: 3) ? "them" : "us"
            _ = wrist.pad?.tap(key, id: "tap-\(index)", atMs: wrist.nowMs)
            if index.isMultiple(of: 5) {
                // One the file has already, one it does not.
                try wrist.go(index.isMultiple(of: 2) ? 35 : 1)
                _ = wrist.pad?.undo(at: wrist.nowMs)
            }
        }
        try wrist.go(60)
        let taps = try XCTUnwrap(wrist.pad?.taps)
        XCTAssertEqual(taps.count, 32)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.matchTaps, taps)
        XCTAssertEqual(try WatchTrack.decode(track.encoded()).matchTaps, taps)
    }

    func testATapInAPauseIsWritten() throws {
        var wrist = Wrist("football")
        try wrist.begin()
        try wrist.go(60)
        try wrist.apply(.pause)
        try wrist.go(10)
        _ = wrist.pad?.tap("goal", id: "g", atMs: wrist.nowMs)
        try wrist.go(120)
        let track = try XCTUnwrap(left(wrist.file))
        XCTAssertEqual(track.matchTaps.map(\.id), ["g"])
        XCTAssertEqual(track.movingMs, 60_000)
        // Written once: the rest of the pause has nothing new.
        XCTAssertEqual(wrist.blocks.count, 5)
    }
}

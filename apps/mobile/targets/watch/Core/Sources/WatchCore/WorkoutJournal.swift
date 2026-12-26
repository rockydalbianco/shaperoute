import Foundation

/// The workout going on, written to a file while it goes (TASK-586 part D,
/// ADR-0457). It was only in memory: a crash, the system closing the app or
/// an empty battery lost it whole. Now the next opening of the app sends the
/// phone what the file has, and only what came after its last block is lost.
///
/// The file grows by a block at a time, a line of JSON: at each change of
/// phase, and when `everyMs` went by or `everyFixes` positions came since
/// the last, never at each position. The first line says what the workout
/// is; a block has the positions and the match's taps since the one before,
/// the pauses and the totals so far. A line the app did not live to write
/// whole is left out. Nothing is written during the countdown: stopped
/// there, a workout leaves no file.
///
/// Pure: the app adds the lines to the file, which has the name of the
/// workout's track (`TrackOutbox.name`), and removes it once the track is in
/// the outbox.
public struct WorkoutJournal: Sendable {
    /// The version of the file.
    static let version = 1
    /// While the clock runs, a block is due this long after the last one.
    public static let everyMs: Int64 = 30_000
    /// A block is due when this many positions wait for it.
    public static let everyFixes = 100
    /// A workout without a position is sent from this moving time on: the
    /// first block, written as the clock starts, has nothing to save.
    static let leastMs: Int64 = 1000

    /// The file's first line; nil before the first block.
    private var start: Start?
    /// Of the last block: its phase, when it was written, the positions and
    /// the taps the file has with it.
    private var phase: WorkoutPhase?
    private var writtenAtMs: Int64 = 0
    private var fixesWritten = 0
    private var tapsWritten: [MatchTapRecord] = []

    /// The journal of a workout about to start.
    public init() {}

    /// What is due at `ms`, to add to the file; nil when nothing is. The app
    /// asks at each change of phase and every few seconds.
    public mutating func entry(
        of record: WorkoutRecord, workout: Workout, taps: [MatchTapRecord], at ms: Int64
    ) -> Entry? {
        guard workout.phase != .ready, workout.phase != .countdown else {
            return nil
        }
        let log = record.log
        if workout.phase == phase {
            // In a pause only the taps of a match are new. A clock gone back
            // does not hold the next block.
            let something = phase == .running || taps != tapsWritten
            let due = abs(ms - writtenAtMs) >= Self.everyMs
                || log.fixes.count - fixesWritten >= Self.everyFixes
            guard something, due else {
                return nil
            }
        }
        // «Undo» took back a tap the file has: the ones before it stay.
        let tapsKept = zip(tapsWritten, taps).prefix { $0 == $1 }.count
        let start = self.start ?? Start(record)
        let entry = Entry(
            start: start,
            block: Block(
                atMs: ms, movingMs: workout.movingMs(at: ms),
                fixes: log.fixes.dropFirst(fixesWritten).map(Fix.init),
                pauses: log.pauses.map(Pause.init), pausedSinceMs: log.pausedSinceMs,
                distanceM: record.distanceM, kcal: record.kcal, heartAvgBpm: record.heartAvgBpm,
                tapsKept: tapsKept, taps: taps.dropFirst(tapsKept).map(Tap.init)))
        self.start = start
        phase = workout.phase
        writtenAtMs = ms
        fixesWritten = log.fixes.count
        tapsWritten = taps
        return entry
    }

    /// The files found in the journals' folder at the opening of the app, by
    /// name. `cut`: of a workout the app did not live to end. `spent`: the
    /// others, to remove unread. The workout's own track is in the outbox,
    /// waiting (`pending`) or handed over (`sent`), and the app closed
    /// before it could remove the journal: the phone must not get the
    /// workout twice. Or it is what is left of a file not made whole.
    public static func found(
        _ files: [String], pending: [String], sent: [String]
    ) -> (cut: [String], spent: [String]) {
        let outbox = Set(pending).union(sent)
        let cut = files.filter { TrackOutbox.isTrack($0) && !outbox.contains($0) }
        return (cut, files.filter { !cut.contains($0) })
    }

    /// The workout in `data`, the bytes of a journal, as the track «Finish»
    /// would have given at its last whole block, always `stopped`. Nil when
    /// no more than the start was written, and there is nothing to send, or
    /// when `data` is no journal.
    public static func track(in data: Data) -> WatchTrack? {
        let decoder = JSONDecoder()
        let lines = data.split(separator: UInt8(ascii: "\n"))
        guard let first = lines.first, let start = try? decoder.decode(Start.self, from: first),
            start.v <= version
        else {
            return nil
        }
        var record = WorkoutRecord(
            activity: start.activity, startedAtMs: start.startedAtMs, route: nil)
        var taps: [MatchTapRecord] = []
        var last: Block?
        for line in lines.dropFirst() {
            // Not whole: the app closed, or the disk was full, meanwhile.
            guard let block = try? decoder.decode(Block.self, from: line) else {
                continue
            }
            for fix in block.fixes {
                record.log.add(fix.point)
            }
            taps = Array(taps.prefix(max(0, block.tapsKept))) + block.taps.map(\.record)
            last = block
        }
        guard let last, last.movingMs >= leastMs || !record.log.fixes.isEmpty else {
            return nil
        }
        for pause in last.pauses {
            record.log.pause(at: pause.fromMs)
            record.log.resume(at: pause.toMs)
        }
        if let since = last.pausedSinceMs {
            record.log.pause(at: since)
        }
        record.distanceM = last.distanceM
        record.kcal = last.kcal
        record.heartAvgBpm = last.heartAvgBpm
        var track = record.takeTrack(endedAtMs: last.atMs, movingMs: last.movingMs)
        track?.route = start.route?.tracked
        track?.matchTaps = Array(taps.suffix(WatchTrack.maxMatchTaps))
        return track
    }
}

// MARK: The file

extension WorkoutJournal {
    /// A block to add to the file, and the line that begins the file.
    public struct Entry: Sendable {
        let start: Start
        let block: Block

        /// The start of the workout, which names its file.
        public var startedAtMs: Int64 {
            start.startedAtMs
        }

        /// The bytes to add at the end of the file; all of it when `making`
        /// it: at the first block, or at a later one when there was no room
        /// before. A block brings its own new line, before it: whatever is
        /// left of one not written whole does not spoil it.
        public func data(making: Bool) throws -> Data {
            let encoder = JSONEncoder()
            var data = making ? try encoder.encode(start) : Data()
            data.append(UInt8(ascii: "\n"))
            data.append(try encoder.encode(block))
            return data
        }
    }

    /// The first line: what the workout is.
    struct Start: Codable, Sendable {
        let v: Int
        let activity: String
        let startedAtMs: Int64
        let route: Route?

        init(_ record: WorkoutRecord) {
            v = WorkoutJournal.version
            activity = record.activity
            startedAtMs = record.startedAtMs
            route = record.route.map { Route(TrackedRoute($0)) }
        }
    }

    /// Any other line.
    struct Block: Codable, Sendable {
        let atMs: Int64
        let movingMs: Int64
        /// The positions since the block before.
        let fixes: [Fix]
        /// All the pauses so far, and when the one going on began.
        let pauses: [Pause]
        let pausedSinceMs: Int64?
        let distanceM: Double
        let kcal: Double
        let heartAvgBpm: Int?
        /// How many of the taps of the blocks before stay, and the new ones.
        let tapsKept: Int
        let taps: [Tap]
    }

    /// The route, as the track takes it to the phone. A point is `[lat, lon]`.
    struct Route: Codable, Sendable {
        let key: String
        let title: String
        let points: [[Double]]
        let walks: [[Int]]
        let word: String?
        let similarity: Double?

        init(_ route: TrackedRoute) {
            key = route.key
            title = route.title
            points = route.points.map { [$0.lat, $0.lon] }
            walks = route.walks
            word = route.word
            similarity = route.similarity
        }

        var tracked: TrackedRoute {
            TrackedRoute(
                key: key, title: title,
                points: points.compactMap { $0.count == 2 ? LatLon($0[0], $0[1]) : nil },
                walks: walks, word: word, similarity: similarity)
        }
    }

    /// A position, as in the phone's file: `[lat, lon, timeMs, accuracyM,
    /// altitudeM]`.
    struct Fix: Codable, Sendable {
        let point: TrackFixPoint

        init(_ point: TrackFixPoint) {
            self.point = point
        }

        init(from decoder: Decoder) throws {
            var values = try decoder.unkeyedContainer()
            point = TrackFixPoint(
                point: LatLon(try values.decode(Double.self), try values.decode(Double.self)),
                timeMs: try values.decode(Int64.self),
                accuracyM: try values.decodeIfPresent(Double.self),
                altitudeM: try values.decodeIfPresent(Double.self))
        }

        func encode(to encoder: Encoder) throws {
            var values = encoder.unkeyedContainer()
            try values.encode(point.point.lat)
            try values.encode(point.point.lon)
            try values.encode(point.timeMs)
            try values.encode(point.accuracyM)
            try values.encode(point.altitudeM)
        }
    }

    struct Pause: Codable, Sendable {
        let fromMs: Int64
        let toMs: Int64

        init(_ pause: TrackPause) {
            fromMs = pause.fromMs
            toMs = pause.toMs
        }
    }

    struct Tap: Codable, Sendable {
        let id: String
        let key: String
        let atMs: Int64

        init(_ tap: MatchTapRecord) {
            id = tap.id
            key = tap.key
            atMs = tap.atMs
        }

        var record: MatchTapRecord {
            MatchTapRecord(id: id, key: key, atMs: atMs)
        }
    }
}

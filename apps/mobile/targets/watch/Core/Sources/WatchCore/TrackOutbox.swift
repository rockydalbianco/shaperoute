import Foundation

/// The finished workouts waiting to reach the phone (TASK-586 part B,
/// ADR-0457), as files in two folders of the watch: `pending`, written and
/// not handed to WatchConnectivity yet (no session then, or its transfer
/// failed), and `sent`, handed over and waiting for the answer. A pending
/// file is sent; a sent one is never sent again, since a transfer that
/// arrived but whose answer was lost would bring back a workout the phone
/// already saved. Pure: the app lists the folders and does what the plan
/// says.
public enum TrackOutbox {
    /// A file kept no longer than this.
    public static let keepMs: Int64 = 14 * 24 * 3600 * 1000
    /// At most this many waiting to be sent, the newest.
    public static let maxPending = 50

    /// A file in one of the folders.
    public struct Entry: Equatable, Sendable {
        public let name: String
        public let createdAtMs: Int64

        public init(name: String, createdAtMs: Int64) {
            self.name = name
            self.createdAtMs = createdAtMs
        }
    }

    /// What to do now: the pending files to send, oldest first; the files
    /// to remove from `pending`, and from `sent`.
    public struct Plan: Equatable, Sendable {
        public var send: [String] = []
        public var dropPending: [String] = []
        public var dropSent: [String] = []
    }

    /// The file of a workout, named by its start as the phone expects
    /// (ADR-0455 reads it back from `FilesReceived`).
    public static func name(startedAtMs: Int64) -> String {
        "workout-\(startedAtMs).json"
    }

    public static func isTrack(_ name: String) -> Bool {
        name.hasPrefix("workout-") && name.hasSuffix(".json")
    }

    /// `outstanding`: the names of the files WatchConnectivity is still
    /// transferring. Files that are not a workout's are left alone.
    public static func plan(
        pending: [Entry], sent: [Entry], outstanding: Set<String>, nowMs: Int64
    ) -> Plan {
        var plan = Plan()
        let fresh = { (entry: Entry) in nowMs - entry.createdAtMs <= keepMs }
        let waiting = pending.filter { isTrack($0.name) }
            .sorted { ($0.createdAtMs, $0.name) > ($1.createdAtMs, $1.name) }
        for (index, entry) in waiting.enumerated() {
            if index >= maxPending || !fresh(entry) {
                plan.dropPending.append(entry.name)
            } else if !outstanding.contains(entry.name) {
                plan.send.append(entry.name)
            }
        }
        plan.send.reverse()
        plan.dropSent = sent.filter {
            isTrack($0.name) && !outstanding.contains($0.name) && !fresh($0)
        }.map(\.name).sorted()
        return plan
    }

    /// The files of the watch before TASK-586, in its caches: a workout's
    /// that WatchConnectivity is no longer transferring was sent already,
    /// or will never be; either way it is removed, never sent again.
    public static func oldCachesToDrop(_ names: [String], outstanding: Set<String>) -> [String] {
        names.filter { isTrack($0) && !outstanding.contains($0) }.sorted()
    }
}

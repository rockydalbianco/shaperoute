import Foundation

/// What the track of one workout needs, kept apart from the screen
/// (TASK-586 part A, ADR-0457): a new record at every start, whatever the
/// sport, so a workout never carries the positions or the pauses of the one
/// before (A1); taken out of the app at «Finish», so «Done» or a new start
/// while Apple Health is still saving change nothing of it (A2); and its
/// track given once, so a session the system ended and a «Finish» after it
/// do not send two (A5). Pure: the app fills it from HealthKit and
/// CoreLocation.
public struct WorkoutRecord: Equatable, Sendable {
    public let activity: String
    /// When the workout started, before its countdown: the phone keeps the
    /// positions and pauses from here on (ADR-0455).
    public let startedAtMs: Int64
    /// The route followed; nil for a workout without one.
    public let route: WatchRoute?
    /// The positions and the pauses, handed over by the recorder at the end.
    public var log = TrackLog()
    /// Whether the end of the route was reached.
    public var arrived = false
    /// As Apple Health measured them.
    public var distanceM = 0.0
    public var kcal = 0.0
    public var heartAvgBpm: Int?
    /// Whether the track was already given.
    public private(set) var trackTaken = false

    public init(activity: String, startedAtMs: Int64, route: WatchRoute?) {
        self.activity = activity
        self.startedAtMs = startedAtMs
        self.route = route
    }

    /// The finished workout for the phone, the first time; nil after that.
    /// An end before the start (a clock gone back) ends at the start.
    public mutating func takeTrack(endedAtMs: Int64, movingMs: Int64) -> WatchTrack? {
        guard !trackTaken else {
            return nil
        }
        trackTaken = true
        return log.track(
            activity: activity, startedAtMs: startedAtMs,
            endedAtMs: max(endedAtMs, startedAtMs), status: arrived ? .arrived : .stopped,
            route: route, distanceM: distanceM, movingMs: movingMs,
            kcal: kcal > 0 ? kcal : nil, heartAvgBpm: heartAvgBpm)
    }
}

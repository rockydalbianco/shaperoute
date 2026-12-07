import Foundation

/// What the watch tells the phone during a workout (TASK-587, ADR-0458).
/// On the phone only the run screen listens (`followWatch` in
/// src/watch/useWatch.ts), and a message from the watch wakes the iPhone
/// app even when nothing there listens: a workout started on the wrist
/// sends nothing until the phone says it follows it. Once it does, the
/// state goes at each change and, with the heart rate, every `everyMs`, as
/// before.
///
/// The phone follows from its start (even one the watch lets go of, its
/// workout already on), from the wake of the watch app, and from any other
/// of its messages during a workout: the run screen sends its settings as
/// it opens, also on a workout started on the wrist. It stops following
/// when the workout on the watch is over: seen to the end, or stopped
/// during the countdown.
public struct PhoneUpdates: Equatable, Sendable {
    /// How often the phone hears the heart rate and the state.
    public static let everyMs: Int64 = 5000
    /// The heart rates the phone is told: a measure out of these is noise.
    public static let heartBpm = 1...300

    /// What to tell the phone now.
    public struct Due: Equatable, Sendable {
        /// The heart rate, beats a minute; nil when it is not due.
        public var heartBpm: Int?
        /// The state of the workout.
        public var state: Bool

        public init(heartBpm: Int? = nil, state: Bool = false) {
            self.heartBpm = heartBpm
            self.state = state
        }
    }

    /// Whether the phone follows the workout: its run screen is open.
    public private(set) var phoneFollows = false
    private var stateSentAt: Int64?
    private var heartSentAt: Int64?

    public init() {}

    /// A message from the phone, `during` a workout on the watch or not.
    public mutating func heard(_ message: WatchMessage, during workout: Bool) {
        switch message {
        case .start(_, .phone, _):
            follow()
        case .command(_, .phone, _), .settings:
            if workout {
                follow()
            }
        default:
            break
        }
    }

    /// The phone woke the watch app for a workout (TASK-370 part B4).
    public mutating func phoneWoke() {
        follow()
    }

    /// The workout on the watch is over: the next one, from the wrist,
    /// tells the phone nothing until the phone follows it.
    public mutating func workoutOver() {
        phoneFollows = false
        stateSentAt = nil
        heartSentAt = nil
    }

    /// The phase changed at `at`: whether the phone is told the state now.
    public mutating func phaseChanged(at: Int64) -> Bool {
        guard phoneFollows else {
            return false
        }
        stateSentAt = at
        return true
    }

    /// Apple Health measured at `at`, `bpm` among it, during `workout` or
    /// not: what is due to the phone.
    public mutating func collected(at: Int64, bpm: Int?, during workout: Bool) -> Due {
        guard phoneFollows else {
            return Due()
        }
        var due = Due()
        if let bpm, Self.heartBpm.contains(bpm), Self.due(heartSentAt, at: at) {
            heartSentAt = at
            due.heartBpm = bpm
        }
        if workout, Self.due(stateSentAt, at: at) {
            stateSentAt = at
            due.state = true
        }
        return due
    }

    /// Following anew, the next measure tells the phone everything at once.
    private mutating func follow() {
        guard !phoneFollows else {
            return
        }
        phoneFollows = true
        stateSentAt = nil
        heartSentAt = nil
    }

    private static func due(_ sentAt: Int64?, at: Int64) -> Bool {
        guard let sentAt else {
            return true
        }
        return at - sentAt >= everyMs
    }
}

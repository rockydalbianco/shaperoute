import Foundation

/// Whether a command of the phone is for the workout going on (TASK-586
/// part B, ADR-0457): one sent before it started is an old workout's,
/// delivered late (the phone queues an «end» it could not send), and is
/// left out. The clocks of the two may differ by `slackMs`, as the phone
/// allows for the watch's states (`CLOCK_SLACK_MS` of useWatch.ts).
public enum CommandAge {
    public static let slackMs: Int64 = 5000

    /// `startedAtMs`: when the workout going on started, before its
    /// countdown; nil with none, and then no command is for it.
    public static func accepts(at: Int64, startedAtMs: Int64?) -> Bool {
        guard let startedAtMs else {
            return false
        }
        return at >= startedAtMs - slackMs
    }
}

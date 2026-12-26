import Foundation

/// Whether a start of the phone takes the watch off the summary of the
/// workout before (TASK-713). The summary stays until «Done» is tapped,
/// and a watch left on it let the phone's next workout go: no heart rate,
/// nothing on the wrist. The workout on the summary is handed over at its
/// end, so nothing of it is lost by leaving.
///
/// A start sent before that workout ended is its own, or an older one's,
/// delivered late (the phone sends its start twice): the summary stays,
/// and no workout starts from it. The clocks of the two may differ by
/// `slackMs`, as the phone allows for the watch's states (`CLOCK_SLACK_MS`
/// of useWatch.ts). The two times are minutes apart in every real case: a
/// clock further off than the slack only keeps the summary for a start
/// sent within seconds of the end, as before this rule.
public enum SummaryLeave {
    public static let slackMs: Int64 = 5000

    /// `phase`: where the watch is; only the summary is left, a workout
    /// going on lets the start go as before. `startAt`: when the phone
    /// sent its start. `finishedAtMs`: when the workout on the summary
    /// ended; nil when the watch does not know, and then the start counts
    /// as a new one.
    public static func leaves(
        _ phase: WorkoutPhase, startAt: Int64, finishedAtMs: Int64?
    ) -> Bool {
        guard phase == .finished else {
            return false
        }
        guard let finishedAtMs else {
            return true
        }
        return startAt >= finishedAtMs - slackMs
    }
}

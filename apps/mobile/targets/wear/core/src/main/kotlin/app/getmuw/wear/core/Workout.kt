package app.getmuw.wear.core

/**
 * One workout on the watch (TASK-527 part A1): its phase and its moving
 * time, the pauses left out, as the Apple Watch's Workout.swift. The clock
 * is given to it (`at`, milliseconds since 1970), so the tests need no real
 * time.
 */
class Workout(val activity: String) {
    var phase: WorkoutPhase = WorkoutPhase.READY
        private set

    /** When the clock first ran, at the end of the countdown. */
    var startedAt: Long? = null
        private set

    /** The moving time up to the last pause. */
    private var movedMs: Long = 0

    /** When the clock last started running; null while it does not run. */
    private var runningSince: Long? = null

    /** Applies `event` at `at`; false, and nothing changed, when it does not
     * apply in this phase. */
    fun apply(event: WorkoutEvent, at: Long): Boolean {
        val next = phase.after(event) ?: return false
        if (phase == WorkoutPhase.RUNNING) {
            movedMs = movingMs(at)
            runningSince = null
        }
        if (next == WorkoutPhase.RUNNING) {
            runningSince = at
            if (startedAt == null) startedAt = at
        }
        if (next == WorkoutPhase.READY) {
            startedAt = null
            movedMs = 0
        }
        phase = next
        return true
    }

    /** Applies what the other side asked: an end during the countdown stops
     * it, with nothing recorded. */
    fun apply(command: WatchCommand, at: Long): Boolean = when (command) {
        WatchCommand.START -> apply(WorkoutEvent.START, at)
        WatchCommand.PAUSE -> apply(WorkoutEvent.PAUSE, at)
        WatchCommand.RESUME -> apply(WorkoutEvent.RESUME, at)
        WatchCommand.END -> apply(
            if (phase == WorkoutPhase.COUNTDOWN) WorkoutEvent.CANCEL else WorkoutEvent.END,
            at,
        )
    }

    /** The moving time at `at`: never less than the time already counted, if
     * a clock goes back. */
    fun movingMs(at: Long): Long {
        val since = runningSince ?: return movedMs
        return movedMs + maxOf(0L, at - since)
    }

    /** The message that tells the other side where this workout is. */
    fun stateMessage(from: WatchSide, at: Long, distanceM: Double): WatchMessage =
        WatchMessage.State(phase, activity, from, at, movingMs(at), distanceM)

    /** A copy with the same phase and clock, for the tests' «nothing changed». */
    fun copyState(): Workout = Workout(activity).also {
        it.phase = phase
        it.startedAt = startedAt
        it.movedMs = movedMs
        it.runningSince = runningSince
    }

    override fun equals(other: Any?): Boolean =
        other is Workout && other.activity == activity && other.phase == phase &&
            other.startedAt == startedAt && other.movedMs == movedMs &&
            other.runningSince == runningSince

    override fun hashCode(): Int =
        listOf(activity, phase, startedAt, movedMs, runningSince).hashCode()
}

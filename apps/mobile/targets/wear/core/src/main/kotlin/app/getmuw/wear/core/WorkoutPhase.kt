package app.getmuw.wear.core

/**
 * Where a workout is (TASK-527 part A1): the same names as the Apple
 * Watch's WorkoutPhase.swift and the phone's `WATCH_PHASES`
 * (src/watch/watchMessages.ts), in the order a workout goes through them.
 */
enum class WorkoutPhase(val raw: String) {
    READY("ready"),
    COUNTDOWN("countdown"),
    RUNNING("running"),
    PAUSED("paused"),
    FINISHED("finished"),
    ;

    /**
     * The phase after `event`, or null when `event` does not apply here: a
     * pause while paused, a resume while running. The table is
     * Fixtures/transitions.json, which the tests read.
     */
    fun after(event: WorkoutEvent): WorkoutPhase? = when (this to event) {
        READY to WorkoutEvent.START -> COUNTDOWN
        COUNTDOWN to WorkoutEvent.COUNTDOWN_DONE -> RUNNING
        COUNTDOWN to WorkoutEvent.CANCEL -> READY
        RUNNING to WorkoutEvent.PAUSE -> PAUSED
        PAUSED to WorkoutEvent.RESUME -> RUNNING
        RUNNING to WorkoutEvent.END, PAUSED to WorkoutEvent.END -> FINISHED
        FINISHED to WorkoutEvent.RESET -> READY
        else -> null
    }

    companion object {
        fun of(raw: String): WorkoutPhase? = entries.firstOrNull { it.raw == raw }
    }
}

/** What moves a workout from one phase to the next. */
enum class WorkoutEvent(val raw: String) {
    /** From the wrist or the phone: the countdown starts. */
    START("start"),

    /** The countdown is over: the clock runs. */
    COUNTDOWN_DONE("countdownDone"),

    /** Stopped during the countdown: back to ready, nothing recorded. */
    CANCEL("cancel"),
    PAUSE("pause"),
    RESUME("resume"),
    END("end"),

    /** A finished workout saved or thrown away: ready for the next one. */
    RESET("reset"),
}

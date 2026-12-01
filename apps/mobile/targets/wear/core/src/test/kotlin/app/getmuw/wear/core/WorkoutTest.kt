package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The Apple Watch's WorkoutTests.swift, case for case. */
class WorkoutTest {
    @Test
    fun theMovingTimeLeavesThePausesOut() {
        val workout = Workout("running")
        assertTrue(workout.apply(WorkoutEvent.START, 1_000))
        assertEquals(WorkoutPhase.COUNTDOWN, workout.phase)
        assertEquals(0, workout.movingMs(4_000))
        assertTrue(workout.apply(WorkoutEvent.COUNTDOWN_DONE, 4_000))
        assertEquals(4_000, workout.startedAt)
        assertEquals(60_000, workout.movingMs(64_000))
        assertTrue(workout.apply(WorkoutEvent.PAUSE, 64_000))
        assertEquals(60_000, workout.movingMs(100_000))
        assertTrue(workout.apply(WorkoutEvent.RESUME, 100_000))
        assertEquals(90_000, workout.movingMs(130_000))
        assertTrue(workout.apply(WorkoutEvent.END, 130_000))
        assertEquals(WorkoutPhase.FINISHED, workout.phase)
        assertEquals(90_000, workout.movingMs(500_000))
        assertEquals(4_000, workout.startedAt)
    }

    @Test
    fun anEventThatDoesNotApplyChangesNothing() {
        val workout = Workout("cycling")
        workout.apply(WorkoutEvent.START, 0)
        workout.apply(WorkoutEvent.COUNTDOWN_DONE, 3_000)
        val before = workout.copyState()
        assertFalse(workout.apply(WorkoutEvent.RESUME, 10_000))
        assertFalse(workout.apply(WorkoutEvent.START, 10_000))
        assertEquals(before, workout)
    }

    @Test
    fun theSameCommandTwiceIsAppliedOnce() {
        val workout = Workout("running")
        workout.apply(WorkoutEvent.START, 0)
        workout.apply(WorkoutEvent.COUNTDOWN_DONE, 3_000)
        assertTrue(workout.apply(WatchCommand.PAUSE, 13_000))
        assertFalse(workout.apply(WatchCommand.PAUSE, 14_000))
        assertEquals(10_000, workout.movingMs(20_000))
    }

    @Test
    fun anEndDuringTheCountdownRecordsNothing() {
        val workout = Workout("walking")
        workout.apply(WatchCommand.START, 0)
        assertTrue(workout.apply(WatchCommand.END, 1_000))
        assertEquals(WorkoutPhase.READY, workout.phase)
        assertNull(workout.startedAt)
    }

    @Test
    fun aResetStartsAgainFromNothing() {
        val workout = Workout("gym")
        workout.apply(WorkoutEvent.START, 0)
        workout.apply(WorkoutEvent.COUNTDOWN_DONE, 3_000)
        workout.apply(WorkoutEvent.END, 63_000)
        assertTrue(workout.apply(WorkoutEvent.RESET, 70_000))
        assertEquals(WorkoutPhase.READY, workout.phase)
        assertNull(workout.startedAt)
        assertEquals(0, workout.movingMs(80_000))
    }

    @Test
    fun aClockGoingBackTakesNothingAway() {
        val workout = Workout("running")
        workout.apply(WorkoutEvent.START, 0)
        workout.apply(WorkoutEvent.COUNTDOWN_DONE, 10_000)
        assertEquals(0, workout.movingMs(9_000))
    }

    @Test
    fun theStateMessageSaysWhereTheWorkoutIs() {
        val workout = Workout("paddling")
        workout.apply(WorkoutEvent.START, 0)
        workout.apply(WorkoutEvent.COUNTDOWN_DONE, 3_000)
        val message = workout.stateMessage(WatchSide.WATCH, 63_000, 250.0)
        assertEquals(
            WatchMessage.State(WorkoutPhase.RUNNING, "paddling", WatchSide.WATCH, 63_000, 60_000, 250.0),
            message,
        )
        assertEquals(message, WatchMessage.fromJson(message.toJson()))
    }
}

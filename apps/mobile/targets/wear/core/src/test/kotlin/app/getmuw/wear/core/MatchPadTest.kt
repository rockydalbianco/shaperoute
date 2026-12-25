package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/** The match's buttons on the wrist (TASK-552 part F3), as the Apple
 * Watch's MatchPadTests.swift. */
class MatchPadTest {
    private val t0 = 1_762_358_400_000L
    private val minute = 60_000L

    private fun card(
        sport: WatchMatchSport = WatchMatchSport.FOOTBALL,
        counts: List<Int> = sport.keys.map { 0 },
        phase: WatchMatchPhase = WatchMatchPhase.PERIOD,
        period: Int = 1,
        from: Long? = t0,
        base: Int = 0,
    ) = WatchMatchCard(sport, sport.keys, counts, phase, period, from, base, 0, 0, null)

    @Test
    fun aTapCountsAtOnceAndGoesToThePhone() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, t0)
        val message = pad.tap("goal", "a", t0 + 5 * minute)
        assertEquals(WatchMessage.MatchTap("a", "goal", t0 + 5 * minute, t0 + 5 * minute), message)
        assertEquals(1, pad.count("goal"))
        assertEquals(listOf(MatchTapRecord("a", "goal", t0 + 5 * minute)), pad.taps)
        assertEquals("a", pad.last?.id)
    }

    @Test
    fun aButtonTheMatchHasNotAndABadIdAreRefused() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, t0)
        assertNull(pad.tap("ace", "a", t0))
        assertNull(pad.tap("goal", "", t0))
        assertNull(pad.tap("goal", "x".repeat(65), t0))
        assertEquals(emptyList(), pad.taps)
    }

    @Test
    fun undoTakesBackTheLastTapOnlyOnce() {
        val pad = MatchPad(WatchMatchSport.BASKETBALL, t0)
        pad.tap("two", "a", t0)
        pad.tap("three", "b", t0 + 1)
        assertEquals(WatchMessage.MatchUndo("b", t0 + 2), pad.undo(t0 + 2))
        assertEquals(0, pad.count("three"))
        assertEquals(1, pad.count("two"))
        assertNull(pad.undo(t0 + 3))
        assertEquals(listOf("a"), pad.taps.map { it.id })
    }

    @Test
    fun thePhonesCardPutsTheWristRight() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, t0)
        pad.tap("goal", "a", t0)
        pad.apply(card(counts = listOf(2, 1, 0, 0)))
        assertEquals(2, pad.count("goal"))
        assertEquals(1, pad.count("assist"))
        pad.apply(card(sport = WatchMatchSport.TENNIS))
        assertEquals(2, pad.count("goal"), "another sport's card is left out")
    }

    @Test
    fun theMinuteIsThePhonesInItsPeriodAndTheWorkoutsWithoutIt() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, t0)
        assertEquals(1, pad.minute(t0))
        assertEquals(23, pad.minute(t0 + 22 * minute + 5))
        assertNull(pad.minute(t0 - 1))
        pad.apply(card(period = 2, from = t0 + 50 * minute, base = 45))
        assertEquals(46, pad.minute(t0 + 50 * minute))
        assertNull(pad.minute(t0 + 49 * minute))
        pad.apply(card(phase = WatchMatchPhase.BREAK, from = null))
        assertNull(pad.minute(t0 + 60 * minute))
    }

    @Test
    fun theTapsTextShowsForAboutASecond() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, t0)
        pad.tap("goal", "a", t0)
        assertEquals("a", pad.flashing(t0 + 999)?.id)
        assertNull(pad.flashing(t0 + 1_000))
        pad.undo(t0 + 10)
        assertNull(pad.flashing(t0 + 20))
    }

    @Test
    fun golfMovesFromHoleToHoleAndItsFairwayIsOneOrTheOther() {
        val pad = MatchPad(WatchMatchSport.GOLF, t0)
        pad.tap("stroke", "a", t0)
        pad.tap("fairway_hit", "b", t0 + 1)
        pad.tap("fairway_missed", "c", t0 + 2)
        assertEquals(0, pad.count("fairway_hit"))
        assertEquals(1, pad.count("fairway_missed"))
        pad.tap("previous_hole", "d", t0 + 3)
        assertEquals(1, pad.hole, "no hole before the first")
        pad.tap("next_hole", "e", t0 + 4)
        assertEquals(2, pad.hole)
        assertEquals(0, pad.count("stroke"), "a new hole begins at nothing")
        assertNull(pad.last, "«Undo» waits for the next tap")
        assertNull(pad.undo(t0 + 5))
        pad.apply(card(sport = WatchMatchSport.GOLF, period = 7, from = null))
        assertEquals(7, pad.hole)
        repeat(20) { pad.tap("next_hole", "n$it", t0 + 10 + it) }
        assertEquals(MatchPad.GOLF_HOLES_MAX, pad.hole)
    }
}

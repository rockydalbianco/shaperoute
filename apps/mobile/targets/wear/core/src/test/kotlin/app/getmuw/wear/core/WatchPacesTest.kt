package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The Apple Watch's WatchPacesTests.swift, case for case. */
class WatchPacesTest {
    /** A steady 5:00 a kilometre, a sample every 10 s. */
    private fun steady(seconds: Int): WatchPaces = WatchPaces().also { paces ->
        for (second in 0..seconds step 10) paces.add(second * 1000L, second * (1000.0 / 300))
    }

    @Test
    fun noPaceBeforeAHundredMetres() {
        assertNull(steady(20).recentPaceS(20_000))
    }

    @Test
    fun thePaceNowIsOfTheLastTwoHundredMetres() {
        val paces = steady(600)
        val start = paces.samples.last()
        for (step in 1..8) paces.add(start.movingMs + step * 9000L, start.metres + step * 37.5)
        val pace = paces.recentPaceS(paces.samples.last().movingMs)!!
        assertEquals(240.0, pace, 1.0)
    }

    @Test
    fun standingStillSlowsThePaceThenHidesIt() {
        val paces = steady(300)
        val now = paces.samples.last().movingMs
        val moving = paces.recentPaceS(now)!!
        assertEquals(300.0, moving, 0.5)
        val slower = paces.recentPaceS(now + 60_000)!!
        assertTrue(slower > moving)
        assertNull(paces.recentPaceS(now + 600_000))
        assertNotNull(paces.recentPaceS(now + 600_000, WatchPaces.SWIM_STANDING_S_PER_KM))
    }

    @Test
    fun onlyAStepForwardIsKept() {
        val paces = WatchPaces()
        paces.add(0, 0.0)
        paces.add(10_000, 30.0)
        paces.add(12_000, 25.0)
        paces.add(9_000, 40.0)
        paces.add(14_000, 30.0)
        assertEquals(listOf(0.0, 30.0), paces.samples.map { it.metres })
    }

    @Test
    fun theLastWholeKilometre() {
        assertNull(steady(290).lastSplit())
        val first = steady(320).lastSplit()!!
        assertEquals(1, first.number)
        assertEquals(300.0, first.seconds, 0.01)
        val paces = steady(600)
        val start = paces.samples.last()
        paces.add(start.movingMs + 240_000, start.metres + 1000)
        val third = paces.lastSplit()!!
        assertEquals(3, third.number)
        assertEquals(240.0, third.seconds, 0.01)
    }

    @Test
    fun theEndOfAKilometreFallsBetweenSamples() {
        val paces = WatchPaces()
        paces.add(0, 0.0)
        paces.add(290_000, 900.0)
        paces.add(330_000, 1100.0)
        assertEquals(310.0, paces.lastSplit()!!.seconds, 0.01)
    }

    @Test
    fun aMile() {
        val mile = steady(600).lastSplit(WatchUnits.MI.metres)!!
        assertEquals(1, mile.number)
        assertEquals(300 * 1.609344, mile.seconds, 0.01)
    }

    @Test
    fun aNewWorkoutStartsEmpty() {
        val paces = steady(300)
        paces.clear()
        assertTrue(paces.samples.isEmpty())
    }
}

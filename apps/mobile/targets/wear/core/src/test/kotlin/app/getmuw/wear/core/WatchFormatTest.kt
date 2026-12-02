package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The texts of Fixtures/format.json, which XCTest and jest read too. */
class WatchFormatTest {
    private val file = fixture("format.json") as Map<*, *>

    @Test
    fun theClock() {
        val all = cases(file["clock"])
        assertTrue(all.isNotEmpty())
        for (item in all) {
            val ms = (item["ms"] as Number).toLong()
            assertEquals(item["text"], WatchFormat.clock(ms), "$ms ms")
        }
    }

    @Test
    fun theDistance() {
        val all = cases(file["distance"])
        assertTrue(all.isNotEmpty())
        for (item in all) {
            val metres = (item["metres"] as Number).toDouble()
            val units = WatchUnits.of(item["units"])!!
            assertEquals(item["text"], WatchFormat.distance(metres, units), "$metres m in $units")
        }
    }

    @Test
    fun thePace() {
        val all = cases(file["pace"])
        assertTrue(all.isNotEmpty())
        for (item in all) {
            val metres = (item["metres"] as Number).toDouble()
            val ms = (item["ms"] as Number).toLong()
            val pace = WatchPace.of(item["pace"])!!
            val units = WatchUnits.of(item["units"])!!
            assertEquals(item["text"], WatchFormat.pace(metres, ms, pace, units), "$metres m in $ms ms, $pace $units")
        }
    }
}

package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** A finished workout as a file for the phone: the Apple Watch's
 * WatchTrackTests.swift on the same Fixtures/tracks.json as the phone's jest. */
class WatchTrackTest {
    private val fixtures = fixture("tracks.json") as Map<*, *>

    @Test
    fun everyValidFixtureIsReadAndWrittenBack() {
        val valid = cases(fixtures["valid"])
        assertTrue(valid.isNotEmpty())
        for (entry in valid) {
            val name = entry["name"]
            val track = WatchTrack.decode(entry["json"])
            assertTrue(sameJson(track.encoded(), entry["json"]), "$name: ${track.encoded()}")
            assertEquals(track, WatchTrack.fromJson(track.toJson()), "$name")
        }
    }

    @Test
    fun everyInvalidFixtureIsRefusedWithItsCode() {
        val invalid = cases(fixtures["invalid"])
        assertTrue(invalid.isNotEmpty())
        for (entry in invalid) {
            val error = assertFailsWith<WatchMessageException>("${entry["name"]}") { WatchTrack.decode(entry["json"]) }
            assertEquals(entry["error"], error.error.raw, "${entry["name"]}")
        }
    }

    private fun fix(second: Long, accuracy: Double? = 5.0) =
        TrackFixPoint(LatLon(46 + second * 1e-5, 11.0), second * 1000, accuracy, null)

    @Test
    fun theLogLeavesOutPoorFixesFixesOutOfOrderAndThePauses() {
        val log = TrackLog()
        log.add(fix(1))
        log.add(fix(2, 60.0))
        log.add(fix(1))
        log.add(fix(3, null))
        log.pause(4000)
        log.add(fix(5))
        log.resume(9000)
        log.add(fix(10))
        assertEquals(listOf(1000L, 3000L, 10_000L), log.fixes.map { it.timeMs })
        assertEquals(listOf(TrackPause(4000, 9000)), log.pauses)
    }

    @Test
    fun thePauseGoingOnEndsWithTheWorkout() {
        val log = TrackLog()
        log.add(fix(1))
        log.pause(2000)
        val track = log.track("running", 0, 7000, WatchTrack.Status.STOPPED, null, 10.0, 2000, null, null)
        assertEquals(listOf(TrackPause(2000, 7000)), track.pauses)
        assertNull(track.route)
    }

    @Test
    fun aLongTrackKeepsTheMostThePhoneTakesEvenly() {
        val log = TrackLog()
        for (second in 1..(WatchTrack.MAX_FIXES + 500).toLong()) log.add(fix(second))
        val track = log.track("cycling", 0, 30_000_000, WatchTrack.Status.STOPPED, null, 1.0, 1, null, null)
        assertEquals(WatchTrack.MAX_FIXES, track.fixes.size)
        assertEquals(log.fixes.first(), track.fixes.first())
        assertEquals(log.fixes.last(), track.fixes.last())
    }

    @Test
    fun theRouteGoesBackWithItsSimilarity() {
        val route = WatchRoute(
            "k", "Star", "running", 1000.0, listOf(LatLon(46.0, 11.0), LatLon(46.001, 11.0)), emptyList(),
            emptyList(), null, false, false, false, 50.0, 0.9,
        )
        val track = TrackLog().track("running", 0, 1, WatchTrack.Status.ARRIVED, route, 0.0, 0, 1.0, 120)
        assertEquals(0.9, track.route?.similarity)
        assertEquals(track, WatchTrack.decode(track.encoded()))
    }

    /** A file with the match's taps (TASK-552 part F3): not in the shared
     * tracks.json, which the phone's SAME_NUMBERS reads too. */
    @Test
    fun theMatchsTapsGoWithTheFileAndBadOnesAreRefused() {
        val base = WatchTrack.decode(cases(fixtures["valid"]).first()["json"])
        assertTrue(!base.encoded().containsKey("matchTaps"), "no taps, no field")
        val taps = listOf(MatchTapRecord("a", "goal", 5), MatchTapRecord("b", "red", 9))
        val track = base.copy(matchTaps = taps)
        assertEquals(track, WatchTrack.fromJson(track.toJson()))
        val bad = track.encoded().toMutableMap()
        bad["matchTaps"] = listOf(mapOf("id" to "", "key" to "goal", "atMs" to 5L))
        assertFailsWith<WatchMessageException> { WatchTrack.decode(bad) }
        bad["matchTaps"] = (0..WatchTrack.MAX_MATCH_TAPS).map { mapOf("id" to "t$it", "key" to "goal", "atMs" to 5L) }
        assertFailsWith<WatchMessageException> { WatchTrack.decode(bad) }
    }

    /** A long tennis match by points (part F6), as long as the phone reads. */
    @Test
    fun theLongestFileGoesAndComesBack() {
        val base = WatchTrack.decode(cases(fixtures["valid"]).first()["json"])
        val taps = List(WatchTrack.MAX_MATCH_TAPS) { index ->
            MatchTapRecord("t$index", if (index % 2 == 0) "us" else "them", 1_000L * index)
        }
        assertEquals(2_000, taps.size)
        val track = base.copy(matchTaps = taps)
        assertEquals(track, WatchTrack.fromJson(track.toJson()))
    }
}

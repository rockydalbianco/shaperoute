package app.getmuw.wear.core.guide

import app.getmuw.wear.core.GuideDirection
import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.Json
import app.getmuw.wear.core.cases
import java.io.File
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * The Wear OS guidance against the phone's (TASK-527 part B1): each file in
 * Fixtures/guide/ is a made-up run on a real route with what the phone's
 * navigator did after each fix (scripts/watch-guide.sh). The Apple Watch's
 * GuideTests.swift follows the same files: the metres within a centimetre,
 * the rest alike.
 */
class GuideTest {
    /** Metres and degrees may differ this much: sines and roots round apart. */
    private val tolerance = 0.01

    private val guideDir = File(System.getProperty("fixtures"), "guide")

    @Test
    fun everyTraceIsFollowedAsOnThePhone() {
        val names = guideDir.listFiles { file -> file.name.endsWith(".json") }!!.map { it.name }.sorted()
        assertTrue(names.size >= 26, "the guide traces are missing")
        for (name in names) follow(name)
    }

    @Test
    fun aChainOfJoinedTurnsIsCountedTogether() {
        val directions = listOf(
            GuideDirection(0.0, "depart", 0.0, false, null),
            GuideDirection(100.0, "left", -90.0, false, null),
            GuideDirection(108.0, "right", 90.0, true, null),
            GuideDirection(300.0, "left", -90.0, false, null),
        )
        assertEquals(2, Navigator.chainCount(directions, 1))
        assertEquals(1, Navigator.chainCount(directions, 3))
    }

    @Test
    fun noFixIsTakenAfterArriving() {
        val points = listOf(LatLon(46.0, 11.0), LatLon(46.0005, 11.0))
        var (navigation, cues) = Navigator.start(points, emptyList())
        assertEquals(emptyList<GuideCue>(), cues)
        repeat(2) {
            val after = Navigator.onFix(navigation, points[1])
            navigation = after.first
            cues = after.second
        }
        assertTrue(navigation.arrived)
        assertEquals(listOf<GuideCue>(GuideCue.Arrived), cues)
        val after = Navigator.onFix(navigation, points[0])
        assertEquals(navigation, after.first)
        assertEquals(emptyList<GuideCue>(), after.second)
    }

    private fun follow(file: String) {
        val trace = Json.parse(File(guideDir, file).readText()) as Map<*, *>
        assertEquals(2L, trace["version"], file)
        val points = (trace["points"] as List<*>).map(::latLon)
        val directions = (trace["directions"] as List<*>).map { direction(it as Map<*, *>) }
        val announceM = number(trace["announceM"])!!
        val anywhere = trace["anywhere"] as Boolean
        var (navigation, cues) = Navigator.start(points, directions, announceM, anywhere)
        expect(cues, trace["start"], "$file start")
        var pen = startPen(trace["pen"], navigation.along, file)
        for ((i, step) in cases(trace["steps"]).withIndex()) {
            val at = "$file step $i"
            val fix = latLon(step["fix"])
            val accuracyM = number(step["accuracyM"])
            val reading = GuideReading(accuracyM, number(step["timeMs"]))
            val after = Navigator.onFix(navigation, fix, reading)
            navigation = after.first
            cues = after.second
            close(navigation.alongM, step["alongM"], "$at alongM")
            assertEquals((step["next"] as Number).toInt(), navigation.next, "$at next")
            assertEquals((step["saidUpTo"] as Number).toInt(), navigation.saidUpTo, "$at saidUpTo")
            assertEquals(step["offRoute"], navigation.offRoute, "$at offRoute")
            assertEquals(step["lost"], navigation.lost, "$at lost")
            assertEquals(step["arrived"], navigation.arrived, "$at arrived")
            val rejoin = step["rejoin"] as? Map<*, *>
            if (rejoin != null) {
                val mine = assertNotNull(navigation.rejoin, "$at rejoin")
                close(mine.alongM, rejoin["alongM"], "$at rejoin alongM")
                close(mine.distanceM, rejoin["distanceM"], "$at rejoin distanceM")
                close(mine.bearingDeg, rejoin["bearingDeg"], "$at rejoin bearingDeg")
            } else {
                assertNull(navigation.rejoin, "$at rejoin")
            }
            expect(cues, step["cues"], at)
            assertEquals(step["waiting"], navigation.waitingToJoin, "$at waiting")
            val joinedAtM = number(step["joinedAtM"])
            if (joinedAtM != null) {
                close(assertNotNull(navigation.joinedAtM, at), joinedAtM, "$at joinedAtM")
            } else {
                assertNull(navigation.joinedAtM, "$at joinedAtM")
            }
            val route = step["route"] as? Map<*, *>
            if (route != null) {
                assertEquals((route["pointCount"] as Number).toInt(), navigation.points.size, "$at route points")
                close(navigation.along.lastOrNull() ?: 0.0, route["lengthM"], "$at route length")
                val want = (route["directions"] as List<*>).map { direction(it as Map<*, *>) }
                same(navigation.directions, want, "$at route")
            }
            val drawing = pen
            if (drawing != null) {
                val moved = Pen.move(drawing, navigation.alongM, accuracyM)
                pen = moved.pen
                val want = step["pen"] as? Map<*, *> ?: fail("$at pen")
                assertEquals((want["next"] as Number).toInt(), moved.pen.next, "$at pen next")
                assertEquals(want["up"], moved.pen.up, "$at pen up")
                expect(moved.cues, want["cues"], "$at pen")
            } else {
                assertTrue(step.containsKey("pen") && step["pen"] == null, "$at pen")
            }
            if (navigation.alongM.isNaN()) fail("$at: lost the route")
        }
    }

    private fun expect(cues: List<GuideCue>, json: Any?, at: String) {
        val expected = cases(json)
        assertEquals(expected.size, cues.size, "$at cues $cues")
        for ((cue, want) in cues.zip(expected)) {
            assertEquals(want["vibrate"], cue.vibrates, "$at $cue vibrate")
            when (cue) {
                is GuideCue.Depart -> {
                    assertEquals("depart", want["kind"], at)
                    assertEquals((want["index"] as Number).toInt(), cue.index, at)
                }
                is GuideCue.Turn -> {
                    assertEquals("turn", want["kind"], at)
                    assertEquals((want["index"] as Number).toInt(), cue.index, "$at turn index")
                    assertEquals((want["count"] as Number).toInt(), cue.count, "$at turn count")
                    close(cue.aheadM, want["aheadM"], "$at turn aheadM")
                }
                GuideCue.OffRoute -> assertEquals("offRoute", want["kind"], at)
                is GuideCue.RouteAt -> {
                    assertEquals("routeAt", want["kind"], at)
                    close(cue.distanceM, want["distanceM"], "$at routeAt distanceM")
                    close(cue.bearingDeg, want["bearingDeg"], "$at routeAt bearingDeg")
                }
                GuideCue.BackOnRoute -> assertEquals("backOnRoute", want["kind"], at)
                GuideCue.Arrived -> assertEquals("arrived", want["kind"], at)
                is GuideCue.PenUp -> {
                    assertEquals("penUp", want["kind"], at)
                    assertEquals(want["letter"], cue.letter, "$at pen letter")
                }
                is GuideCue.PenDown -> {
                    assertEquals("penDown", want["kind"], at)
                    assertEquals(want["letter"], cue.letter, "$at pen letter")
                }
            }
        }
    }

    private fun number(value: Any?): Double? = (value as? Number)?.toDouble()

    private fun close(value: Double, json: Any?, at: String) {
        val want = number(json) ?: fail("$at missing")
        assertEquals(want, value, tolerance, at)
    }

    private fun latLon(value: Any?): LatLon {
        val pair = value as List<*>
        assertEquals(2, pair.size)
        return LatLon((pair[0] as Number).toDouble(), (pair[1] as Number).toDouble())
    }

    private fun direction(json: Map<*, *>) = GuideDirection(
        distanceM = number(json["distance_m"])!!,
        turn = json["turn"] as String,
        angleDeg = number(json["angle_deg"])!!,
        joined = json["joined"] as Boolean,
        street = json["street"] as? String,
        branches = (json["branches"] as Number).toInt(),
    )

    /** Two lists of directions alike, but where each junction is. */
    private fun same(mine: List<GuideDirection>, want: List<GuideDirection>, at: String) {
        assertEquals(want.size, mine.size, "$at directions")
        for ((i, pair) in mine.zip(want).withIndex()) {
            val (a, b) = pair
            assertEquals(b.distanceM, a.distanceM, tolerance, "$at $i distance")
            assertEquals(b.angleDeg, a.angleDeg, tolerance, "$at $i angle")
            assertEquals(b.turn, a.turn, "$at $i turn")
            assertEquals(b.joined, a.joined, "$at $i joined")
            assertEquals(b.street, a.street, "$at $i street")
            assertEquals(b.branches, a.branches, "$at $i branches")
        }
    }

    /** The pen of a trace's route in pieces, started as the phone's and
     * checked against it; null for a route of one piece. */
    private fun startPen(json: Any?, along: List<Double>, file: String): Pen? {
        val want = json as? Map<*, *> ?: return null
        val walks = cases(want["walks"])
        val indices = walks.map { walk ->
            val fromM = number(walk["fromM"])!!
            val toM = number(walk["toM"])!!
            val from = along.indexOfFirst { abs(it - fromM) < tolerance }
            val to = along.indexOfFirst { abs(it - toM) < tolerance }
            assertTrue(from >= 0 && to >= 0, file)
            listOf(from, to)
        }
        val letters = walks.map { it["letter"] as? String }
        val parts = want["parts"] as Boolean
        val ride = want["ride"] as Boolean
        val paddle = want["paddle"] as Boolean
        // The word that names these letters: the first is never said.
        val word = if (parts) null else "?" + letters.joinToString("") { it ?: "" }
        val pen = Pen.start(along, indices, word, ride, paddle)
        assertEquals(letters, pen.walks.map { it.letter }, "$file pen letters")
        assertEquals(parts, pen.parts, "$file pen parts")
        assertEquals(ride, pen.ride, "$file pen ride")
        assertEquals(paddle, pen.paddle, "$file pen paddle")
        assertEquals(number(want["downM"])!!, pen.downM, "$file pen downM")
        return pen
    }
}

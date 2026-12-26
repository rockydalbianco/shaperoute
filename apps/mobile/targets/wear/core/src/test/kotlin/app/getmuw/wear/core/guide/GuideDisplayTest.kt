package app.getmuw.wear.core.guide

import app.getmuw.wear.core.GuideDirection
import app.getmuw.wear.core.LatLon
import kotlin.math.abs
import kotlin.math.cos
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** What the wrist shows and feels on a run with a route: the Apple Watch's
 * GuideDisplayTests.swift, case for case. */
class GuideDisplayTest {
    // 500 m north from the start, then 500 m east: a right turn onto Via Est.
    private val start = LatLon(46.0, 11.0)
    private val metrePerDegLat = 111_195.0

    private fun north(m: Double) = LatLon(start.lat + m / metrePerDegLat, start.lon)

    private fun east(m: Double, of: LatLon) =
        LatLon(of.lat, of.lon + m / (metrePerDegLat * cos(of.lat * Math.PI / 180)))

    private val points = (0..10).map { north(it * 50.0) } + (1..10).map { east(it * 50.0, north(500.0)) }

    private val directions = listOf(
        GuideDirection(0.0, "depart", 0.0, false, "Via Nord"),
        GuideDirection(500.0, "right", 90.0, false, "Via Est"),
    )

    private fun run(fixes: List<LatLon>, everyMs: Double = 3000.0): Pair<Navigation, List<List<GuideCue>>> {
        var navigation = Navigator.start(points, directions).first
        val cues = ArrayList<List<GuideCue>>()
        for ((i, fix) in fixes.withIndex()) {
            val step = Navigator.onFix(navigation, fix, GuideReading(5.0, i * everyMs))
            navigation = step.first
            cues.add(step.second)
        }
        return navigation to cues
    }

    @Test
    fun alongTheRouteTheArrowShowsTheTurnAheadWithItsMetresAndRoad() {
        val (navigation, _) = run(listOf(north(0.0), north(10.0)))
        val screen = GuideDisplay.screen(navigation, null, 0.0)
        assertEquals(GuideScreen.Mode.FOLLOWING, screen.mode)
        assertEquals(90.0, screen.arrowDeg)
        assertEquals(490.0, screen.metres!!, 1.0)
        assertEquals("right", screen.turn)
        assertEquals("Via Est", screen.street)
        assertNull(screen.pen)
    }

    @Test
    fun aRoadWithoutANameShowsNone() {
        for (street in listOf("", null)) {
            val unnamed = listOf(directions[0], GuideDirection(500.0, "right", 90.0, false, street))
            val started = Navigator.start(points, unnamed).first
            val navigation = Navigator.onFix(started, north(10.0), GuideReading(5.0, 0.0)).first
            val screen = GuideDisplay.screen(navigation, null, 0.0)
            assertEquals("right", screen.turn)
            assertNull(screen.street)
        }
    }

    @Test
    fun aTurnToTheRightVibratesAsAppleMapsDoes() {
        val (_, cues) = run((0..19).map { north(it * 25.0) })
        val turned = cues.flatten().filterIsInstance<GuideCue.Turn>()
        assertEquals(1, turned.size)
        assertEquals(listOf(GuideHaptic.RIGHT), GuideDisplay.haptics(turned, directions))
    }

    @Test
    fun offTheRouteTheArrowPointsToItFromTheWayTheRunnerGoes() {
        val off = east(-100.0, north(300.0))
        val (navigation, cues) = run(listOf(north(0.0), north(100.0), north(200.0), north(300.0), off, off, off, off))
        assertTrue(navigation.offRoute)
        assertEquals(listOf(GuideHaptic.OFF_ROUTE), GuideDisplay.haptics(cues.flatten(), directions))
        val facingNorth = GuideDisplay.screen(navigation, null, 0.0)
        assertEquals(GuideScreen.Mode.OFF_ROUTE, facingNorth.mode)
        assertEquals(90.0, facingNorth.arrowDeg!!, 2.0)
        assertEquals(100.0, facingNorth.metres!!, 2.0)
        val facingWest = GuideDisplay.screen(navigation, null, 270.0)
        assertEquals(180.0, abs(facingWest.arrowDeg!!), 2.0)
        val noCourse = GuideDisplay.screen(navigation, null, null)
        assertEquals(90.0, noCourse.arrowDeg!!, 2.0)
    }

    @Test
    fun atTheEndTheScreenSaysSo() {
        val end = east(500.0, north(500.0))
        val (navigation, cues) = run(points + end)
        assertTrue(navigation.arrived)
        assertEquals(GuideScreen.Mode.ARRIVED, GuideDisplay.screen(navigation, null, 90.0).mode)
        assertEquals(listOf(GuideHaptic.RIGHT, GuideHaptic.ARRIVED), GuideDisplay.haptics(cues.flatten(), directions))
    }

    @Test
    fun pastTheLastTurnTheArrowPointsAheadToTheEnd() {
        val (navigation, _) = run((0..10).map { north(it * 50.0) } + east(100.0, north(500.0)))
        val screen = GuideDisplay.screen(navigation, null, 90.0)
        assertEquals(0.0, screen.arrowDeg)
        assertNull(screen.turn)
        assertEquals(400.0, screen.metres!!, 2.0)
    }

    @Test
    fun aClosedRouteNotJoinedYetWaits() {
        var (navigation, cues) = Navigator.start(points + start, emptyList(), anywhere = true)
        assertEquals(emptyList<GuideCue>(), cues)
        navigation = Navigator.onFix(navigation, east(-500.0, north(250.0))).first
        val screen = GuideDisplay.screen(navigation, null, 0.0)
        assertEquals(GuideScreen.Mode.WAITING, screen.mode)
        assertNull(screen.arrowDeg)
    }

    @Test
    fun thePenUpNamesTheNextLetterOrPart() {
        val along = RouteProgress.cumulative(points)
        var word = Pen.start(along, listOf(listOf(2, 5)), "io", ride = false, paddle = false)
        assertNull(GuideDisplay.penNote(word))
        val up = Pen.move(word, along[2] + 1)
        word = up.pen
        assertEquals(listOf(GuideHaptic.PEN), GuideDisplay.haptics(up.cues, emptyList()))
        assertEquals(GuideScreen.PenNote.ToLetter("O"), GuideDisplay.penNote(word))
        val parts = Pen.move(Pen.start(along, listOf(listOf(2, 5)), null, ride = false, paddle = false), along[2] + 1).pen
        assertEquals(GuideScreen.PenNote.NextPart, GuideDisplay.penNote(parts))
        val (navigation, _) = run(listOf(north(0.0), north(120.0)))
        assertEquals(GuideScreen.PenNote.ToLetter("O"), GuideDisplay.screen(navigation, word, 0.0).pen)
    }

    @Test
    fun theCuesThatAreOnlyShownDoNotVibrate() {
        assertEquals(
            emptyList(),
            GuideDisplay.haptics(listOf(GuideCue.Depart(0), GuideCue.RouteAt(40.0, 10.0)), directions),
        )
        assertEquals(
            listOf(GuideHaptic.BACK_ON_ROUTE, GuideHaptic.RIGHT),
            GuideDisplay.haptics(listOf(GuideCue.BackOnRoute, GuideCue.Turn(1, 1, 40.0)), directions),
        )
    }

    @Test
    fun everyTurnHasItsArrowAndItsVibration() {
        data class Case(val turn: String, val angle: Double, val arrow: Double, val haptic: GuideHaptic)
        val cases = listOf(
            Case("left", -90.0, -90.0, GuideHaptic.LEFT),
            Case("sharp-left", -150.0, -150.0, GuideHaptic.LEFT),
            Case("right", 80.0, 80.0, GuideHaptic.RIGHT),
            Case("sharp-right", 140.0, 140.0, GuideHaptic.RIGHT),
            Case("u-turn", -175.0, 180.0, GuideHaptic.MANEUVER),
            Case("straight", 12.0, 0.0, GuideHaptic.MANEUVER),
        )
        for (case in cases) {
            val made = GuideDirection(100.0, case.turn, case.angle, false, null)
            assertEquals(case.arrow, GuideDisplay.arrow(made), case.turn)
            assertEquals(case.haptic, GuideDisplay.haptic(GuideCue.Turn(0, 1, 40.0), listOf(made)), case.turn)
        }
        assertEquals(GuideHaptic.MANEUVER, GuideDisplay.haptic(GuideCue.Turn(5, 1, 40.0), emptyList()))
    }
}

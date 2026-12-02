package app.getmuw.wear.core.guide

import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.WatchMessage
import app.getmuw.wear.core.WatchMessageException
import app.getmuw.wear.core.WatchRoute
import app.getmuw.wear.core.cases
import app.getmuw.wear.core.fixture
import app.getmuw.wear.core.sameJson
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The Apple Watch's WatchRouteTests.swift and LoopTests.swift: the routes
 * the phone sends (Fixtures/routes.json) and the edges of StartAnywhere. */
class RouteAndLoopTest {
    private val entries = cases((fixture("routes.json") as Map<*, *>)["routes"])

    private fun route(name: String): WatchRoute =
        WatchRoute.decode(entries.first { it["name"] == name }["route"])

    @Test
    fun everyRouteOfThePhoneIsReadAndWrittenBack() {
        assertEquals(3, entries.size)
        for (entry in entries) {
            val json = entry["route"]
            val route = WatchRoute.decode(json)
            assertTrue(sameJson(route.encoded(), json), "${entry["name"]}")
            assertEquals(route, WatchRoute.decode(route.encoded()))
        }
    }

    @Test
    fun aRunStartsAtItsStartAndTellsItsDeparture() {
        val run = route("a run with its directions")
        val (navigation, cues, pen) = run.start()
        assertFalse(navigation.waitingToJoin)
        assertEquals(50.0, navigation.announceM)
        assertEquals(listOf<GuideCue>(GuideCue.Depart(0)), cues)
        assertNull(pen)
        assertTrue(run.directions.isNotEmpty())
    }

    @Test
    fun aWordByBikeLiftsThePenAndTellsTurnsFurtherAhead() {
        val (navigation, _, pen) = route("a word by bike with the pen up").start()
        assertEquals(100.0, navigation.announceM)
        assertTrue(pen!!.ride)
        assertFalse(pen.parts)
        assertEquals(listOf<String?>("O"), pen.walks.map { it.letter })
        assertEquals(navigation.along[2], pen.walks[0].fromM, 1e-9)
    }

    @Test
    fun aClosedSwimWaitsToBeJoined() {
        val (navigation, cues, pen) = route("a closed swim without directions").start()
        assertTrue(navigation.waitingToJoin)
        assertEquals(emptyList<GuideCue>(), cues)
        assertNull(pen)
    }

    @Test
    fun aRouteMessageCarriesItsRoute() {
        val run = route("a run with its directions")
        val message = WatchMessage.Route(run, true, 42)
        assertEquals(message, WatchMessage.decode(message.encoded()))
        val keys = WatchMessage.Routes(listOf(run.key), 43)
        assertEquals(keys, WatchMessage.decode(keys.encoded()))
    }

    @Test
    fun aWalkThatDoesNotFitIsRefused() {
        val fields = route("a word by bike with the pen up").encoded().toMutableMap()
        for (walks in listOf(listOf(listOf(5L, 2L)), listOf(listOf(2L, 99L)), listOf(listOf(2L, 5L), listOf(4L, 6L)))) {
            fields["walks"] = walks
            assertFailsWith<WatchMessageException> { WatchRoute.decode(fields) }
        }
    }

    @Test
    fun aRouteIsClosedWhenItEndsWithin25MetresOfItsStart() {
        val start = LatLon(46.0, 11.0)
        fun north(m: Double) = LatLon(46.0 + m / 111_195, 11.0)
        assertTrue(StartAnywhere.isClosed(listOf(start, north(500.0), north(20.0))))
        assertFalse(StartAnywhere.isClosed(listOf(start, north(500.0), north(30.0))))
        assertFalse(StartAnywhere.isClosed(listOf(start, start)))
    }

    @Test
    fun aWordOrARouteInPiecesStartsAtItsStart() {
        val closed = listOf(LatLon(46.0, 11.0), LatLon(46.005, 11.0), LatLon(46.0, 11.0))
        assertTrue(StartAnywhere.startsAnywhere(closed, null, 0))
        assertTrue(StartAnywhere.startsAnywhere(closed, "", 0))
        assertFalse(StartAnywhere.startsAnywhere(closed, "O", 0))
        assertFalse(StartAnywhere.startsAnywhere(closed, null, 1))
    }

    @Test
    fun turnsAreNamedAsTheEngineNamesThem() {
        assertEquals("straight", StartAnywhere.turnOf(30.0))
        assertEquals("left", StartAnywhere.turnOf(-31.0))
        assertEquals("right", StartAnywhere.turnOf(90.0))
        assertEquals("sharp-right", StartAnywhere.turnOf(135.0))
        assertEquals("sharp-left", StartAnywhere.turnOf(-140.0))
        assertEquals("u-turn", StartAnywhere.turnOf(165.0))
        assertEquals("u-turn", StartAnywhere.turnOf(-180.0))
    }

    @Test
    fun anglesWrapIntoTheHalfOpenCircle() {
        assertEquals(-170.0, StartAnywhere.signed(190.0), 1e-9)
        assertEquals(170.0, StartAnywhere.signed(-190.0), 1e-9)
        assertEquals(180.0, StartAnywhere.signed(180.0))
        assertEquals(180.0, StartAnywhere.signed(-180.0))
        assertEquals(180.0, StartAnywhere.signed(540.0))
    }

    @Test
    fun aRoadOfTwoNamesIsTwoNamesOnce() {
        assertEquals(listOf("Via Roma", "SS47"), StartAnywhere.namesOf("Via Roma / SS47 / Via Roma"))
        assertEquals(emptyList<String>(), StartAnywhere.namesOf(null))
        assertEquals(emptyList<String>(), StartAnywhere.namesOf(""))
    }
}

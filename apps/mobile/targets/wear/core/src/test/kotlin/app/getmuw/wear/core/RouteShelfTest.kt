package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The routes kept on the watch: the Apple Watch's RouteShelfTests.swift. */
class RouteShelfTest {
    private fun route(key: String) = WatchRoute(
        key, "R $key", "running", 1000.0, listOf(LatLon(46.0, 11.0), LatLon(46.001, 11.0)), emptyList(),
        emptyList(), null, false, false, false, 50.0,
    )

    @Test
    fun aNewRouteComesFirstAndTheSameRouteReplacesItself() {
        val shelf = RouteShelf()
        shelf.receive(WatchMessage.Route(route("a"), false, 1))
        shelf.receive(WatchMessage.Route(route("b"), false, 2))
        shelf.receive(WatchMessage.Route(route("a"), true, 3))
        assertEquals(listOf("a", "b"), shelf.routes.map { it.route.key })
        assertTrue(shelf.routes[0].favorite)
        assertEquals(3, shelf.routes[0].sentAt)
    }

    @Test
    fun onlyTheLast20AreKeptBesidesTheFavorites() {
        val shelf = RouteShelf()
        shelf.receive(WatchMessage.Route(route("fav"), true, 0))
        for (i in 1..25) shelf.receive(WatchMessage.Route(route("r$i"), false, i.toLong()))
        assertEquals(21, shelf.routes.size)
        assertTrue(shelf.routes.any { it.route.key == "fav" })
        assertEquals("r25", shelf.routes.first().route.key)
        assertTrue(shelf.routes.none { it.route.key == "r5" })
    }

    @Test
    fun theFavoritesKeysMarkTheRoutesKept() {
        val shelf = RouteShelf()
        shelf.receive(WatchMessage.Route(route("a"), true, 1))
        shelf.receive(WatchMessage.Route(route("b"), false, 2))
        shelf.receive(WatchMessage.Routes(listOf("b"), 3))
        assertEquals(mapOf("b" to true, "a" to false), shelf.routes.associate { it.route.key to it.favorite })
    }

    @Test
    fun otherMessagesChangeNothing() {
        val shelf = RouteShelf()
        shelf.receive(WatchMessage.Route(route("a"), false, 1))
        val before = shelf.routes
        shelf.receive(WatchMessage.HeartRate(120, 2))
        assertEquals(before, shelf.routes)
    }

    @Test
    fun theShelfIsKeptOnDiskAndReadBack() {
        val shelf = RouteShelf()
        shelf.receive(WatchMessage.Route(route("a"), true, 1))
        shelf.receive(WatchMessage.Route(route("b"), false, 2))
        val read = RouteShelf.decode(Json.parse(Json.write(shelf.encoded())))
        assertEquals(shelf.routes, read.routes)
        assertEquals(emptyList(), RouteShelf.decode("nonsense").routes)
        assertEquals(1, RouteShelf.decode(listOf(mapOf("route" to "x"), Json.parse(Json.write(shelf.encoded().first())))).routes.size)
    }
}

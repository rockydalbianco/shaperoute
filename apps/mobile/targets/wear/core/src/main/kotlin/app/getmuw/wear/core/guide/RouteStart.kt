package app.getmuw.wear.core.guide

import app.getmuw.wear.core.WatchRoute

/** The start of a route followed on the watch: the navigation, what is told
 * then, and the pen of a route in pieces (null for one of a piece), as the
 * Apple Watch's `WatchRoute.start()`. */
data class RouteStart(val navigation: Navigation, val cues: List<GuideCue>, val pen: Pen?)

fun WatchRoute.start(): RouteStart {
    val (navigation, cues) = Navigator.start(points, directions, announceM, anywhere)
    val pen = if (walks.isEmpty()) {
        null
    } else {
        Pen.start(navigation.along, walks, word, ride, paddle)
    }
    return RouteStart(navigation, cues, pen)
}

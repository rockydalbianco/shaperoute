package app.getmuw.wear.core.guide

import app.getmuw.wear.core.GuideDirection
import app.getmuw.wear.core.LatLon
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min

/** A closed route twice round, so that a fix is followed across the route's
 * start as anywhere else on it. `lengthM` is once round, with the step from
 * the last point to the first when they are not the same. */
data class RouteLoop(val points: List<LatLon>, val along: List<Double>, val lengthM: Double)

/** A route followed from where a run joined it. */
data class JoinedRoute(
    val points: List<LatLon>,
    val along: List<Double>,
    val directions: List<GuideDirection>,
    /** Where it was joined, along the route as drawn: 0 at its start. */
    val joinedAtM: Double,
)

/**
 * A closed shape starts wherever the runner reaches it: the Apple Watch's
 * Loop.swift and the phone's src/navigation/startAnywhere.ts, with the same
 * numbers. Which routes do is the phone's to say when it sends one
 * (`anywhere`); the watch turns the route at run time.
 */
object StartAnywhere {
    /** A route whose end is this close to its start is closed. */
    const val CLOSED_M = 25.0

    /** Joined this close to its start, either side, the route is as drawn. */
    const val AT_START_M = 25.0

    // The engine's own (directions.py), for the turn at the route's start.
    private const val HEADING_PROBE_M = 20.0
    private const val TURN_MIN_DEG = 30.0
    private const val SHARP_MIN_DEG = 135.0
    private const val U_TURN_MIN_DEG = 165.0
    private const val MIN_BRANCHES = 3

    /** Directions closer than this to the one before are read with it. */
    private const val GROUP_M = 15.0

    /** Whether the route ends where it starts. */
    fun isClosed(points: List<LatLon>): Boolean =
        points.size >= 3 && RouteProgress.metresBetween(points.first(), points.last()) <= CLOSED_M

    /** Whether a run along `points` starts wherever it reaches them. */
    fun startsAnywhere(points: List<LatLon>, word: String?, walks: Int): Boolean =
        isClosed(points) && word.isNullOrEmpty() && walks == 0

    /** The loop of a closed route whose metres along it are `along`. */
    fun loopOf(points: List<LatLon>, along: List<Double>): RouteLoop {
        val gapM = RouteProgress.metresBetween(points[points.size - 1], points[0])
        val twice = points + (if (gapM > 0) points else points.drop(1))
        return RouteLoop(twice, RouteProgress.cumulative(twice), (along.lastOrNull() ?: 0.0) + gapM)
    }

    /** The closed route from `joinM` metres along it round to there again,
     * with its directions at their distances from there. */
    fun joinRoute(
        points: List<LatLon>,
        along: List<Double>,
        directions: List<GuideDirection>,
        loop: RouteLoop,
        joinM: Double,
    ): JoinedRoute {
        val lengthM = loop.lengthM
        if (joinM <= AT_START_M || lengthM - joinM <= AT_START_M) {
            return JoinedRoute(points, along, directions, 0.0)
        }
        val turned = cut(loop.points, loop.along, joinM, joinM + lengthM)
        return JoinedRoute(
            turned,
            RouteProgress.cumulative(turned),
            joinDirections(points, along, directions, turned[0], joinM, lengthM),
            joinM,
        )
    }

    internal fun joinDirections(
        points: List<LatLon>,
        along: List<Double>,
        directions: List<GuideDirection>,
        at: LatLon,
        joinM: Double,
        lengthM: Double,
    ): List<GuideDirection> {
        val depart = directions.firstOrNull()?.takeIf { it.turn == "depart" }
        val turns = if (depart == null) directions else directions.drop(1)
        val head = directions.lastOrNull { it.distanceM <= joinM }
            ?.let { listOf(it.copy(point = at, distanceM = 0.0, turn = "depart", angleDeg = 0.0, joined = false)) }
            ?: emptyList()
        val ahead = turns.filter { it.distanceM >= joinM }.map { it.copy(distanceM = it.distanceM - joinM) }
        val behind = turns.filter { it.distanceM < joinM }.map { it.copy(distanceM = it.distanceM + lengthM - joinM) }
        val atStart = if (depart != null) {
            startTurn(points, along, depart, turns.lastOrNull() ?: depart)
                ?.let { listOf(it.copy(distanceM = lengthM - joinM)) } ?: emptyList()
        } else {
            emptyList()
        }
        val all = (head + ahead + atStart + behind).toMutableList()
        for (i in 1 until all.size) {
            all[i] = all[i].copy(joined = all[i].distanceM - all[i - 1].distanceM < GROUP_M)
        }
        return all
    }

    /** The turn at the start of a closed route, from the road it ends on
     * onto the road it heads out on; null when there is none. */
    internal fun startTurn(
        points: List<LatLon>,
        along: List<Double>,
        depart: GuideDirection,
        came: GuideDirection,
    ): GuideDirection? {
        val totalM = along.lastOrNull() ?: 0.0
        if (depart.branches < MIN_BRANCHES || totalM < 2 * HEADING_PROBE_M) return null
        val node = points[0]
        val arrival = bearing(node, pointAt(points, along, totalM - HEADING_PROBE_M)) + 180
        val angle = signed(bearing(node, pointAt(points, along, HEADING_PROBE_M)) - arrival)
        val from = namesOf(came.street)
        val onto = namesOf(depart.street)
        val both = onto.filter { it in from }
        val changed = both.isEmpty() && (from.isNotEmpty() || onto.isNotEmpty())
        val turn = turnOf(angle)
        if (turn == "straight" && !changed) return null
        return depart.copy(
            turn = turn,
            angleDeg = angle,
            street = if (both.isEmpty()) depart.street else both.sorted().joinToString(" / "),
            joined = false,
        )
    }

    internal fun turnOf(angle: Double): String {
        val size = abs(angle)
        return when {
            size <= TURN_MIN_DEG -> "straight"
            size >= U_TURN_MIN_DEG -> "u-turn"
            size >= SHARP_MIN_DEG -> if (angle > 0) "sharp-right" else "sharp-left"
            else -> if (angle > 0) "right" else "left"
        }
    }

    internal fun namesOf(street: String?): List<String> {
        if (street.isNullOrEmpty()) return emptyList()
        val names = ArrayList<String>()
        for (name in street.split(" / ")) if (name !in names) names.add(name)
        return names
    }

    internal fun cut(points: List<LatLon>, along: List<Double>, fromM: Double, toM: Double): List<LatLon> {
        val line = arrayListOf(pointAt(points, along, fromM))
        for (i in points.indices) if (along[i] > fromM && along[i] < toM) line.add(points[i])
        line.add(pointAt(points, along, toM))
        return line
    }

    internal fun pointAt(points: List<LatLon>, along: List<Double>, m: Double): LatLon {
        var i = 1
        while (i < points.size - 1 && along[i] < m) i++
        val a = points[i - 1]
        val b = points[i]
        val span = along[i] - along[i - 1]
        val t = if (span > 0) min(1.0, max(0.0, (m - along[i - 1]) / span)) else 0.0
        return LatLon(a.lat + t * (b.lat - a.lat), a.lon + t * (b.lon - a.lon))
    }

    internal fun bearing(from: LatLon, to: LatLon): Double {
        val rad = Math.PI / 180
        val x = (to.lon - from.lon) * cos(from.lat * rad)
        val y = to.lat - from.lat
        return (atan2(x, y) / rad + 360) % 360
    }

    /** An angle in (-180, 180]. */
    internal fun signed(angle: Double): Double {
        val wrapped = (((angle + 180) % 360 + 360) % 360) - 180
        return if (wrapped == -180.0) 180.0 else wrapped
    }
}

/** Each pass of the route within [RouteProgress.OFF_ROUTE_M] of the fix, at
 * its point nearest to it, in their order along the route. */
fun RouteProgress.passesNear(points: List<LatLon>, along: List<Double>, fix: LatLon): List<RouteProgress.Located> {
    val passes = ArrayList<RouteProgress.Located>()
    var within = false
    for (i in 1 until points.size) {
        val here = onSegment(points, along, fix, i)
        if (here.offM > OFF_ROUTE_M) {
            within = false
            continue
        }
        if (!within || passes.isEmpty()) {
            passes.add(here)
            within = true
        } else if (here.offM < passes[passes.size - 1].offM) {
            passes[passes.size - 1] = here
        }
    }
    return passes
}

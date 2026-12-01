package app.getmuw.wear.core.guide

import app.getmuw.wear.core.LatLon
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Where the runner is along the route, from a GPS fix (TASK-527 part B1):
 * the Apple Watch's RouteProgress.swift and the phone's
 * src/navigation/progress.ts, line for line, with the same numbers. The
 * guide traces of Fixtures/guide/ keep the three alike.
 *
 * A shape crosses itself and passes the same street twice, so the fix is
 * placed only near where the runner last was: from [BACK_M] behind to
 * [AHEAD_M] ahead. Going ahead costs a little ([FORWARD_COST]), going back
 * as much as being off the route; among the places within [OFF_ROUTE_M]
 * the cheapest wins, off it the nearest.
 */
object RouteProgress {
    const val BACK_M = 50.0
    const val AHEAD_M = 300.0

    /** What a metre ahead along the route costs, against a metre off it. */
    const val FORWARD_COST = 0.25

    /** Farther than this from the route, a fix is off it. */
    const val OFF_ROUTE_M = 40.0

    data class Located(
        /** Metres along the route to the point nearest to the fix. */
        val alongM: Double,
        /** Metres from the fix to the route. */
        val offM: Double,
    )

    private const val EARTH_RADIUS_M = 6_371_000.0
    private const val RAD = Math.PI / 180

    /** Great-circle distance in metres, as the route engine measures it. */
    fun metresBetween(a: LatLon, b: LatLon): Double {
        val dLat = (b.lat - a.lat) * RAD
        val dLon = (b.lon - a.lon) * RAD
        val s = sin(dLat / 2).pow(2) + cos(a.lat * RAD) * cos(b.lat * RAD) * sin(dLon / 2).pow(2)
        return 2 * EARTH_RADIUS_M * asin(sqrt(s))
    }

    /** Metres along the route at each of its points. */
    fun cumulative(points: List<LatLon>): List<Double> {
        val along = ArrayList<Double>(points.size)
        if (points.isEmpty()) return along
        along.add(0.0)
        for (i in 1 until points.size) along.add(along[i - 1] + metresBetween(points[i - 1], points[i]))
        return along
    }

    /** The fix placed on the route near `fromM`, up to `aheadM` ahead. */
    fun locate(
        points: List<LatLon>,
        along: List<Double>,
        fix: LatLon,
        fromM: Double,
        aheadM: Double = AHEAD_M,
    ): Located {
        var onRoute: Located? = null
        var onRouteCost = Double.POSITIVE_INFINITY
        var nearest = Located(fromM, Double.POSITIVE_INFINITY)
        for (i in 1 until points.size) {
            if (along[i] < fromM - BACK_M) continue
            if (along[i - 1] > fromM + aheadM) break
            val here = onSegment(points, along, fix, i)
            if (here.offM < nearest.offM) nearest = here
            if (here.offM > OFF_ROUTE_M) continue
            val cost = here.offM + max(0.0, fromM - here.alongM) +
                FORWARD_COST * max(0.0, here.alongM - fromM)
            if (cost < onRouteCost) {
                onRoute = here
                onRouteCost = cost
            }
        }
        return onRoute ?: nearest
    }

    /** The point of the route nearest to the fix, between `fromM` and `toM`
     * metres along it. */
    fun nearest(
        points: List<LatLon>,
        along: List<Double>,
        fix: LatLon,
        fromM: Double = Double.NEGATIVE_INFINITY,
        toM: Double = Double.POSITIVE_INFINITY,
    ): Located {
        var best = Located(0.0, Double.POSITIVE_INFINITY)
        for (i in 1 until points.size) {
            if (along[i] < fromM) continue
            if (along[i - 1] > toM) break
            val here = onSegment(points, along, fix, i)
            if (here.offM < best.offM) best = here
        }
        return best
    }

    /** The point of the segment ending at point `i` nearest to the fix, on
     * the plane tangent at the fix: segments are short. */
    internal fun onSegment(points: List<LatLon>, along: List<Double>, fix: LatLon, i: Int): Located {
        val (ax, ay) = toPlane(fix, points[i - 1])
        val (bx, by) = toPlane(fix, points[i])
        val dx = bx - ax
        val dy = by - ay
        val length2 = dx * dx + dy * dy
        val t = if (length2 > 0) min(1.0, max(0.0, -(ax * dx + ay * dy) / length2)) else 0.0
        return Located(
            alongM = along[i - 1] + t * (along[i] - along[i - 1]),
            offM = hypot(ax + t * dx, ay + t * dy),
        )
    }

    internal fun toPlane(origin: LatLon, point: LatLon): Pair<Double, Double> = Pair(
        (point.lon - origin.lon) * RAD * EARTH_RADIUS_M * cos(origin.lat * RAD),
        (point.lat - origin.lat) * RAD * EARTH_RADIUS_M,
    )
}

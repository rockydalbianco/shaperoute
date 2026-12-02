package app.getmuw.wear.core.guide

import app.getmuw.wear.core.LatLon
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min

/**
 * Where a runner off the route gets back on it: the Apple Watch's
 * Rejoin.swift and the phone's src/navigation/rejoin.ts. The point of the
 * route nearest in a straight line, ahead of where they left it, looked for
 * [RouteProgress.AHEAD_M] on and [PER_M] more for each metre run off it.
 */
data class Rejoin(
    /** The fix it is seen from: where the runner is. */
    val from: LatLon,
    /** The point of the route to get back to. */
    val to: LatLon,
    /** Metres along the route to it. */
    val alongM: Double,
    /** Metres to it in a straight line. */
    val distanceM: Double,
    /** Which way, in degrees clockwise from north. */
    val bearingDeg: Double,
) {
    companion object {
        const val PER_M = 2.0

        /** How far along the route from where the runner left it they are
         * looked for, after `offRunM` metres run off it. */
        fun aheadM(offRunM: Double): Double = RouteProgress.AHEAD_M + PER_M * offRunM

        /** The point of the route between `fromM` and `toM` nearest to `fix`;
         * null when the route has no stretch there. */
        fun of(points: List<LatLon>, along: List<Double>, fix: LatLon, fromM: Double, toM: Double): Rejoin? {
            val near = RouteProgress.nearest(points, along, fix, fromM, toM)
            if (!near.offM.isFinite()) return null
            // `nearest` takes the whole of the segments at either end: no further.
            val alongM = min(max(near.alongM, fromM), toM)
            val to = pointAt(points, along, alongM)
            return Rejoin(fix, to, alongM, RouteProgress.metresBetween(fix, to), bearing(fix, to))
        }

        /** The point `alongM` metres along the route. */
        internal fun pointAt(points: List<LatLon>, along: List<Double>, alongM: Double): LatLon {
            for (i in 1 until points.size) {
                if (along[i] >= alongM) {
                    val length = along[i] - along[i - 1]
                    val t = if (length > 0) (alongM - along[i - 1]) / length else 0.0
                    val a = points[i - 1]
                    val b = points[i]
                    return LatLon(a.lat + t * (b.lat - a.lat), a.lon + t * (b.lon - a.lon))
                }
            }
            return points[points.size - 1]
        }

        /** Degrees clockwise from north of the way from `from` to `to`, on the
         * plane tangent at `from`: the way is short. */
        internal fun bearing(from: LatLon, to: LatLon): Double {
            val east = (to.lon - from.lon) * cos(from.lat * Math.PI / 180)
            val north = to.lat - from.lat
            return (atan2(east, north) * 180 / Math.PI + 360) % 360
        }
    }
}

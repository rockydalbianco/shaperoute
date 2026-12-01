package app.getmuw.wear.core.guide

import app.getmuw.wear.core.GuideDirection
import app.getmuw.wear.core.LatLon
import kotlin.math.abs
import kotlin.math.max

/** What the guidance tells the runner after a fix: the watch shows and
 * vibrates, so a cue is what is told, not how. */
sealed class GuideCue {
    /** The road the route starts on: the direction at `index`. */
    data class Depart(val index: Int) : GuideCue()

    /** A turn coming: the direction at `index` and the `count - 1` joined to
     * it, the first `aheadM` metres on. */
    data class Turn(val index: Int, val count: Int, val aheadM: Double) : GuideCue()

    data object OffRoute : GuideCue()

    /** Where the route is, from a runner off it. */
    data class RouteAt(val distanceM: Double, val bearingDeg: Double) : GuideCue()

    data object BackOnRoute : GuideCue()

    data object Arrived : GuideCue()

    /** The end of a letter or part: the pen up until `letter`, the next one. */
    data class PenUp(val letter: String?) : GuideCue()

    /** The start of the next letter or part. */
    data class PenDown(val letter: String?) : GuideCue()

    /** Whether the watch vibrates for it: a turn, leaving the route,
     * arriving and the pen. */
    val vibrates: Boolean
        get() = when (this) {
            is Turn, OffRoute, Arrived, is PenUp, is PenDown -> true
            is Depart, is RouteAt, BackOnRoute -> false
        }
}

/** What the GPS says about a fix besides where it is. */
data class GuideReading(
    /** Radius of the fix's error, in metres, when given. */
    val accuracyM: Double? = null,
    /** When the fix was taken, in milliseconds. */
    val timeMs: Double? = null,
)

/**
 * The guidance along a route (TASK-527 part B1): the Apple Watch's
 * Navigator.swift and the phone's src/navigation/navigator.ts, with the same
 * constants and the same steps.
 */
data class Navigation(
    var points: List<LatLon>,
    var along: List<Double>,
    var directions: List<GuideDirection>,
    /** Metres along the route to the last fix placed on it. */
    var alongM: Double = 0.0,
    /** The next direction to follow; directions.size when none is left. */
    var next: Int = 0,
    /** Directions up to this index have been told. */
    var saidUpTo: Int = -1,
    var offRoute: Boolean = false,
    var offStreak: OffStreak? = null,
    /** Fixes on the route in a row while off it. */
    var backFixes: Int = 0,
    /** Fixes in a row at the end of the route. */
    var endFixes: Int = 0,
    var lastFixMs: Double? = null,
    /** A gap was seen and the runner is not placed on the route since. */
    var lost: Boolean = false,
    var found: Found? = null,
    /** Off the route: where the runner gets back on it, from the last fix. */
    var rejoin: Rejoin? = null,
    /** Off the route, the metres run since it was left. */
    var offRunM: Double = 0.0,
    var arrived: Boolean = false,
    /** How far ahead a turn is told. */
    var announceM: Double = Navigator.ANNOUNCE_M,
    /** A closed route the run joins wherever it reaches it, until it does. */
    var loop: RouteLoop? = null,
    /** Fixes on the route in a row before the run joins it, on each pass. */
    var joining: List<Pass>? = null,
    /** Where the run joined a closed route, along the route as drawn. */
    var joinedAtM: Double? = null,
) {
    /** Fixes in a row beyond the route, not yet told. */
    data class OffStreak(val fixes: Int, val sinceMs: Double?)

    /** After a gap, or off the route, where on the route ahead the fixes
     * were placed, the first and the last, and how many in a row. */
    data class Found(val firstM: Double, val alongM: Double, val fixes: Int)

    /** Before a run joins a closed route, the fixes in a row on one pass. */
    data class Pass(val firstM: Double, val lastM: Double, val fixes: Int)

    /** Whether the run is still to join a closed route. */
    val waitingToJoin: Boolean get() = loop != null
}

object Navigator {
    /** A turn is told this far ahead: about 15 s at a running pace. */
    const val ANNOUNCE_M = 50.0

    /** A junction is passed this far beyond it. */
    const val PASS_M = 10.0

    /** The end of the route is reached this close to it, */
    const val ARRIVE_M = 25.0

    /** after this many fixes in a row there, none of them poor. */
    const val ARRIVE_FIXES = 2

    /** Off the route is told after this many fixes in a row lasting
     * [OFF_SECONDS]. */
    const val OFF_FIXES = 3
    const val OFF_SECONDS = 8.0

    /** Back on the route after this many fixes in a row on it. */
    const val BACK_FIXES = 2

    /** A fix less accurate than this says nothing about being off. */
    const val POOR_FIX_M = 40.0

    /** No fix for this long, in milliseconds, is a gap. */
    const val GAP_MS = 20_000.0

    /** A closed route is joined after this many fixes in a row on a pass, */
    const val JOIN_FIXES = 3

    /** once they have gone this far along it, either way. */
    const val JOIN_M = 20.0

    /** The navigation at the start of a route, and what is told then. */
    fun start(
        points: List<LatLon>,
        directions: List<GuideDirection>,
        announceM: Double = ANNOUNCE_M,
        anywhere: Boolean = false,
    ): Pair<Navigation, List<GuideCue>> {
        val departs = directions.firstOrNull()?.turn == "depart"
        val along = RouteProgress.cumulative(points)
        val navigation = Navigation(
            points = points,
            along = along,
            directions = directions,
            next = if (departs) 1 else 0,
            saidUpTo = if (departs) 0 else -1,
            announceM = announceM,
        )
        if (anywhere) navigation.loop = StartAnywhere.loopOf(points, along)
        return navigation to (if (departs && !anywhere) listOf(GuideCue.Depart(0)) else emptyList())
    }

    /** A fix along the route, or towards a closed route not joined yet. */
    fun onFix(navigation: Navigation, fix: LatLon, reading: GuideReading = GuideReading()): Pair<Navigation, List<GuideCue>> {
        val loop = navigation.loop
        if (loop != null && !navigation.arrived) return towardsJoin(navigation, loop, fix, reading)
        return follow(navigation, fix, reading)
    }

    private fun towardsJoin(
        navigation: Navigation,
        loop: RouteLoop,
        fix: LatLon,
        reading: GuideReading,
    ): Pair<Navigation, List<GuideCue>> {
        val seen = navigation.copy(lastFixMs = reading.timeMs ?: navigation.lastFixMs)
        val accuracyM = reading.accuracyM
        if (accuracyM != null && accuracyM > POOR_FIX_M) return seen to emptyList()
        val joining = joiningWith(navigation, loop, fix)
            // Farther than `offRouteM` from all the route: off it, from its start.
            ?: return follow(navigation.copy(joining = null), fix, reading)
        val pass = joinedPass(joining)
        if (pass == null) {
            // Off the route before, the way to it is still shown.
            val waiting = if (navigation.offRoute) stillOff(navigation, seen, fix) else seen
            waiting.joining = joining
            waiting.offStreak = null
            return waiting to emptyList()
        }
        val route = StartAnywhere.joinRoute(
            navigation.points, navigation.along, navigation.directions, loop, pass.firstM % loop.lengthM,
        )
        val departs = route.directions.firstOrNull()?.turn == "depart"
        val joined = seen.copy(
            points = route.points,
            along = route.along,
            directions = route.directions,
            alongM = 0.0,
            next = if (departs) 1 else 0,
            saidUpTo = if (departs) 0 else -1,
            offRoute = false,
            offStreak = null,
            backFixes = 0,
            loop = null,
            joining = null,
            joinedAtM = route.joinedAtM,
        )
        val cues = ArrayList<GuideCue>()
        if (navigation.offRoute) cues.add(GuideCue.BackOnRoute)
        if (departs) cues.add(GuideCue.Depart(0))
        val followed = follow(joined, fix, reading)
        return followed.first to (cues + followed.second)
    }

    private fun joiningWith(navigation: Navigation, loop: RouteLoop, fix: LatLon): List<Navigation.Pass>? {
        val going = (navigation.joining ?: emptyList()).mapNotNull { pass ->
            val near = RouteProgress.nearest(
                loop.points, loop.along, fix,
                pass.lastM - RouteProgress.BACK_M, pass.lastM + RouteProgress.BACK_M,
            )
            if (near.offM <= RouteProgress.OFF_ROUTE_M) {
                Navigation.Pass(pass.firstM, near.alongM, pass.fixes + 1)
            } else {
                null
            }
        }
        if (going.isNotEmpty()) return going
        val passes = RouteProgress.passesNear(navigation.points, navigation.along, fix).map { located ->
            val atM = if (located.alongM < loop.lengthM / 2) located.alongM + loop.lengthM else located.alongM
            Navigation.Pass(atM, atM, 1)
        }
        return passes.ifEmpty { null }
    }

    private fun joinedPass(passes: List<Navigation.Pass>): Navigation.Pass? {
        fun gone(pass: Navigation.Pass) = pass.lastM - pass.firstM
        val ready = passes.filter { it.fixes >= JOIN_FIXES && abs(gone(it)) >= JOIN_M }
        val ahead = ready.filter { gone(it) > 0 }
        if (ahead.isNotEmpty()) {
            var best = ahead.first()
            for (pass in ahead.drop(1)) if (gone(pass) > gone(best)) best = pass
            return best
        }
        // Another pass may be the route's way, still short of `joinM`.
        return if (passes.any { gone(it) > 0 }) null else ready.firstOrNull()
    }

    private fun follow(navigation: Navigation, fix: LatLon, reading: GuideReading): Pair<Navigation, List<GuideCue>> {
        if (navigation.arrived) return navigation to emptyList()
        val poor = reading.accuracyM?.let { it > POOR_FIX_M } ?: false
        val timeMs = reading.timeMs
        val located = RouteProgress.locate(navigation.points, navigation.along, fix, navigation.alongM)
        var alongM = located.alongM
        var offM = located.offM
        // After a gap the runner may be anywhere ahead.
        val lost = navigation.lost || gapBefore(navigation, timeMs)
        // Off the route, they may get back on it further on than `locate` looks.
        val detour = navigation.offRoute && navigation.alongM > 0 && !navigation.waitingToJoin
        var found: Navigation.Found? = null
        if (offM > RouteProgress.OFF_ROUTE_M && (lost || detour)) {
            // A poor fix neither ends nor extends the fixes found ahead.
            found = if (poor) {
                navigation.found
            } else {
                foundAhead(
                    navigation, fix,
                    if (lost) Double.POSITIVE_INFINITY else Rejoin.aheadM(navigation.offRunM),
                )
            }
        }
        var rejoined = false
        if (found != null && found.fixes >= BACK_FIXES && (lost || found.alongM - found.firstM >= JOIN_M)) {
            rejoined = true
            alongM = found.alongM
            offM = 0.0
        }
        // What this fix changes, whatever it says about the route.
        val seen = navigation.copy(lastFixMs = timeMs ?: navigation.lastFixMs, lost = lost, found = found)

        if (offM > RouteProgress.OFF_ROUTE_M) {
            if (poor) return seen to emptyList()
            if (navigation.offRoute) {
                val still = stillOff(navigation, seen, fix)
                still.backFixes = 0
                return still to emptyList()
            }
            val streak = Navigation.OffStreak(
                (navigation.offStreak?.fixes ?: 0) + 1,
                if (navigation.offStreak != null) navigation.offStreak?.sinceMs else timeMs,
            )
            // Without times, the count alone decides.
            var lasted = true
            val since = streak.sinceMs
            if (since != null && timeMs != null) lasted = timeMs - since >= OFF_SECONDS * 1000
            if (streak.fixes < OFF_FIXES || !lasted) {
                seen.offStreak = streak
                return seen to emptyList()
            }
            // Once, as the runner leaves: where the route is.
            val rejoin = rejoinFor(seen, fix, 0.0)
            seen.offRoute = true
            seen.offStreak = null
            seen.backFixes = 0
            seen.rejoin = rejoin
            seen.offRunM = 0.0
            val cues = arrayListOf<GuideCue>(GuideCue.OffRoute)
            if (rejoin != null) cues.add(GuideCue.RouteAt(rejoin.distanceM, rejoin.bearingDeg))
            return seen to cues
        }
        if (navigation.offRoute && !rejoined) {
            if (poor) return seen to emptyList()
            val back = navigation.backFixes + 1
            if (back < BACK_FIXES) {
                val still = stillOff(navigation, seen, fix)
                still.backFixes = back
                return still to emptyList()
            }
        }
        val cues = ArrayList<GuideCue>()
        if (navigation.offRoute) cues.add(GuideCue.BackOnRoute)
        // A poor fix on the route neither ends nor extends a streak off it,
        // nor places a runner lost after a gap.
        val offStreak = if (poor) navigation.offStreak else null
        val placed = seen.copy(lost = poor && lost, found = null)
        if (seen.rejoin != null) {
            placed.rejoin = null
            placed.offRunM = 0.0
        }
        val directions = navigation.directions
        var next = navigation.next
        while (next < directions.size && directions[next].distanceM + PASS_M <= alongM) next++
        val total = navigation.along.lastOrNull() ?: 0.0
        val atEnd = total - alongM <= ARRIVE_M
        if (atEnd) next = directions.size
        var saidUpTo = max(navigation.saidUpTo, next - 1)
        val endFixes = if (atEnd && !poor) navigation.endFixes + 1 else 0
        placed.alongM = alongM
        placed.next = next
        placed.offRoute = false
        placed.backFixes = 0
        placed.endFixes = endFixes
        if (endFixes >= ARRIVE_FIXES) {
            cues.add(GuideCue.Arrived)
            placed.saidUpTo = saidUpTo
            placed.offStreak = null
            placed.arrived = true
            return placed to cues
        }
        if (next < directions.size && next > saidUpTo) {
            val aheadM = directions[next].distanceM - alongM
            if (aheadM <= navigation.announceM) {
                val count = chainCount(directions, next)
                cues.add(GuideCue.Turn(next, count, aheadM))
                saidUpTo = next + count - 1
            }
        }
        placed.saidUpTo = saidUpTo
        placed.offStreak = offStreak
        return placed to cues
    }

    /** The direction at `index` and how many are joined to it. */
    fun chainCount(directions: List<GuideDirection>, index: Int): Int {
        var count = 1
        while (index + count < directions.size && directions[index + count].joined) count++
        return count
    }

    /** For the screen: the next direction, how far it is, and how many are
     * joined to it; null when none is left. */
    data class Upcoming(val index: Int, val inM: Double, val count: Int)

    fun upcoming(navigation: Navigation): Upcoming? {
        val next = navigation.next
        if (next >= navigation.directions.size) return null
        return Upcoming(
            next,
            max(0.0, navigation.directions[next].distanceM - navigation.alongM),
            chainCount(navigation.directions, next),
        )
    }

    /** Metres left to the end of the route. */
    fun remainingM(navigation: Navigation): Double = max(0.0, (navigation.along.lastOrNull() ?: 0.0) - navigation.alongM)

    /** Where along the route a runner off it gets back on it. */
    fun rejoinWindow(navigation: Navigation, offRunM: Double): Pair<Double, Double> {
        val alongM = navigation.alongM
        if (navigation.waitingToJoin) return Double.NEGATIVE_INFINITY to Double.POSITIVE_INFINITY
        if (alongM <= 0) return 0.0 to RouteProgress.AHEAD_M
        val aheadM = if (navigation.lost) Double.POSITIVE_INFINITY else Rejoin.aheadM(offRunM)
        return alongM to alongM + aheadM
    }

    private fun gapBefore(navigation: Navigation, timeMs: Double?): Boolean {
        val lastMs = navigation.lastFixMs
        if (timeMs == null || lastMs == null) return false
        return timeMs - lastMs >= GAP_MS && navigation.alongM > 0
    }

    private fun foundAhead(navigation: Navigation, fix: LatLon, aheadM: Double): Navigation.Found? {
        val points = navigation.points
        val along = navigation.along
        val found = navigation.found
        if (found != null) {
            val near = RouteProgress.locate(points, along, fix, found.alongM)
            if (near.offM <= RouteProgress.OFF_ROUTE_M) {
                return Navigation.Found(found.firstM, near.alongM, found.fixes + 1)
            }
        }
        val far = RouteProgress.locate(points, along, fix, navigation.alongM, aheadM)
        return if (far.offM <= RouteProgress.OFF_ROUTE_M) Navigation.Found(far.alongM, far.alongM, 1) else null
    }

    private fun rejoinFor(navigation: Navigation, fix: LatLon, offRunM: Double): Rejoin? {
        val (fromM, toM) = rejoinWindow(navigation, offRunM)
        return Rejoin.of(navigation.points, navigation.along, fix, fromM, toM)
    }

    /** `seen` for a runner still off the route: the metres run since it was
     * left, and where to get back on it from here. A copy: `seen` is kept. */
    private fun stillOff(navigation: Navigation, seen: Navigation, fix: LatLon): Navigation {
        val still = seen.copy()
        val before = navigation.rejoin?.from
        still.offRunM = if (before != null) navigation.offRunM + RouteProgress.metresBetween(before, fix) else navigation.offRunM
        still.rejoin = rejoinFor(seen, fix, still.offRunM)
        return still
    }
}

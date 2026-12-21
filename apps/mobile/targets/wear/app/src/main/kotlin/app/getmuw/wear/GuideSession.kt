package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.WatchRoute
import app.getmuw.wear.core.guide.GuideDisplay
import app.getmuw.wear.core.guide.GuideReading
import app.getmuw.wear.core.guide.GuideScreen
import app.getmuw.wear.core.guide.Navigation
import app.getmuw.wear.core.guide.Navigator
import app.getmuw.wear.core.guide.Pen
import app.getmuw.wear.core.guide.start
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** What the guide pages show: a new value at each fix. */
data class GuideUi(
    val route: WatchRoute? = null,
    val screen: GuideScreen = GuideScreen(),
    /** The route being followed: as drawn, or turned from where a closed one
     * was joined. */
    val points: List<LatLon> = emptyList(),
    /** Metres along `points` to the last fix placed on it. */
    val alongM: Double = 0.0,
    /** The last fix, for the dot on the map. */
    val fix: LatLon? = null,
)

/**
 * The guide along a route on the watch (TASK-527 part B2), the Apple
 * Watch's GuideSession: each GPS fix from Health Services goes through
 * WearCore's Navigator and Pen; the screen and the vibrations come from
 * GuideDisplay. Only the fixes of a running workout are followed: a pause
 * stops the guide as it stops the clock.
 */
object GuideSession {
    private val state = MutableStateFlow(GuideUi())
    val ui: StateFlow<GuideUi> = state.asStateFlow()

    private var navigation: Navigation? = null
    private var pen: Pen? = null

    val active: Boolean get() = navigation != null

    /** Fixes come by hand (the debug build's TryFixReceiver, in the
     * emulator): the GPS's own are left out. Never set in a release build. */
    @Volatile
    var fixesByHand = false

    fun start(context: Context, route: WatchRoute) {
        val (started, cues, startPen) = route.start()
        navigation = started
        pen = startPen
        state.value = GuideUi(
            route = route,
            screen = GuideDisplay.screen(started, startPen, null),
            points = started.points,
        )
        Haptics.play(context, GuideDisplay.haptics(cues, started.directions))
    }

    fun stop() {
        fixesByHand = false
        navigation = null
        pen = null
        state.value = GuideUi()
    }

    /** A fix of the watch's GPS. `bearingDeg` is the course, null when the
     * GPS has none; `accuracyM` the radius of its error. */
    fun onFix(context: Context, fix: LatLon, bearingDeg: Double?, accuracyM: Double?, timeMs: Double) {
        val current = navigation ?: return
        val (next, cues) = Navigator.onFix(current, fix, GuideReading(accuracyM, timeMs))
        val penMoved = pen?.let { Pen.move(it, next.alongM, accuracyM) }
        navigation = next
        pen = penMoved?.pen ?: pen
        val all = cues + (penMoved?.cues ?: emptyList())
        state.value = state.value.copy(
            screen = GuideDisplay.screen(next, pen, bearingDeg),
            points = next.points,
            alongM = next.alongM,
            fix = fix,
        )
        Haptics.play(context, GuideDisplay.haptics(all, next.directions))
    }
}

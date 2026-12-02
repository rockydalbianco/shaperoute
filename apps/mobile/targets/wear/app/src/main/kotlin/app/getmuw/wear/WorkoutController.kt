package app.getmuw.wear

import android.content.Context
import android.content.Intent
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.ExerciseConfig
import androidx.health.services.client.data.ExerciseLapSummary
import androidx.health.services.client.data.ExerciseUpdate
import androidx.health.services.client.data.LocationAccuracy
import androidx.health.services.client.data.LocationData
import androidx.health.services.client.endExercise
import androidx.health.services.client.getCapabilities
import androidx.health.services.client.pauseExercise
import androidx.health.services.client.resumeExercise
import androidx.health.services.client.startExercise
import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.WatchCommand
import app.getmuw.wear.core.WatchRoute
import app.getmuw.wear.core.WatchPaces
import app.getmuw.wear.core.WatchSport
import app.getmuw.wear.core.WatchSports
import app.getmuw.wear.core.WatchUnits
import app.getmuw.wear.core.Workout
import app.getmuw.wear.core.WorkoutEvent
import app.getmuw.wear.core.WorkoutPhase
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** What the screens show of the workout: a new value at each change. */
data class WorkoutUi(
    val phase: WorkoutPhase = WorkoutPhase.READY,
    val sport: WatchSport? = null,
    /** 3, 2, 1 during the countdown. */
    val countdown: Int = 0,
    val distanceM: Double = 0.0,
    val kcal: Double = 0.0,
    val heartRate: Int? = null,
    val heartAvgBpm: Int? = null,
    val units: WatchUnits = WatchUnits.KM,
    /** Bumped at each update, so a screen reads the clock again. */
    val tick: Long = 0,
)

/**
 * The workout of the Wear OS app (TASK-527 part A2), the Apple Watch's
 * WorkoutManager: the phases and the moving time come from WearCore's
 * [Workout], the metres, calories and heart rate from Health Services. The
 * clock is the elapsed real time, so a change of the watch's time does not
 * move it.
 */
object WorkoutController {
    /** The countdown before the clock runs, as on the Apple Watch. */
    private const val COUNTDOWN_S = 3

    private val state = MutableStateFlow(WorkoutUi())
    val ui: StateFlow<WorkoutUi> = state.asStateFlow()

    private var workout: Workout? = null
    private val paces = WatchPaces()
    private var appContext: Context? = null
    private var route: WatchRoute? = null

    /** Health Services' calls, one after the other on the main thread. */
    private val scope = MainScope()

    fun now(): Long = SystemClock.elapsedRealtime()

    /** The sports the watch offers, from sports.json in the assets. */
    fun sports(context: Context): List<WatchSport> =
        WatchSports.offered(context.assets.open("sports.json").bufferedReader().use { it.readText() })

    fun movingMs(): Long = workout?.movingMs(now()) ?: 0

    fun paces(): WatchPaces = paces

    /** The countdown, then the exercise; along `route` when there is one
     * (part B2), with the guide from the end of the countdown. */
    fun start(context: Context, sport: WatchSport, route: WatchRoute? = null) {
        if (state.value.phase != WorkoutPhase.READY) return
        appContext = context.applicationContext
        this.route = route
        val next = Workout(sport.activity)
        next.apply(WorkoutEvent.START, now())
        workout = next
        paces.clear()
        state.value = WorkoutUi(
            phase = next.phase, sport = sport, countdown = COUNTDOWN_S, units = state.value.units,
        )
        countDown(COUNTDOWN_S)
    }

    private fun countDown(left: Int) {
        val handler = android.os.Handler(android.os.Looper.getMainLooper())
        handler.postDelayed({
            val current = workout ?: return@postDelayed
            if (current.phase != WorkoutPhase.COUNTDOWN) return@postDelayed
            if (left > 1) {
                state.value = state.value.copy(countdown = left - 1)
                countDown(left - 1)
            } else {
                current.apply(WorkoutEvent.COUNTDOWN_DONE, now())
                state.value = state.value.copy(phase = current.phase, countdown = 0)
                route?.let { followed -> appContext?.let { GuideSession.start(it, followed) } }
                startExercise()
            }
        }, 1000)
    }

    private fun startExercise() {
        val context = appContext ?: return
        val sport = state.value.sport ?: return
        ContextCompat.startForegroundService(
            context, Intent(context, WorkoutService::class.java).putExtra(WorkoutService.GPS, sport.gps),
        )
        val client = HealthServices.getClient(context).exerciseClient
        val executor = ContextCompat.getMainExecutor(context)
        client.setUpdateCallback(executor, callback)
        val type = Exercises.of(sport.activity)
        scope.launch {
            val supported = runCatching {
                client.getCapabilities().getExerciseTypeCapabilities(type).supportedDataTypes
            }.getOrDefault(emptySet())
            val wanted = buildSet<DataType<*, *>> {
                add(DataType.HEART_RATE_BPM)
                add(DataType.HEART_RATE_BPM_STATS)
                add(DataType.CALORIES_TOTAL)
                if (sport.gps) add(DataType.DISTANCE_TOTAL)
                // The fixes the guide follows (part B2).
                if (sport.gps && route != null) add(DataType.LOCATION)
            }.filter { it in supported }.toSet()
            val config = ExerciseConfig.builder(type)
                .setDataTypes(wanted)
                .setIsAutoPauseAndResumeEnabled(false)
                .setIsGpsEnabled(sport.gps && DataType.LOCATION in supported)
                .build()
            // Without Health Services (no permission, a watch without the
            // sensors) the clock still runs: the workout records its time.
            runCatching { client.startExercise(config) }
        }
    }

    /** What the wrist asks: the same rules as a command from the phone. */
    fun command(command: WatchCommand) {
        val current = workout ?: return
        val wasCountdown = current.phase == WorkoutPhase.COUNTDOWN
        if (!current.apply(command, now())) return
        val context = appContext
        if (context != null && !wasCountdown) {
            val client = HealthServices.getClient(context).exerciseClient
            scope.launch {
                runCatching {
                    when (command) {
                        WatchCommand.PAUSE -> client.pauseExercise()
                        WatchCommand.RESUME -> client.resumeExercise()
                        WatchCommand.END -> client.endExercise()
                        WatchCommand.START -> Unit
                    }
                }
            }
            when (command) {
                WatchCommand.END -> {
                    GuideSession.stop()
                    context.stopService(Intent(context, WorkoutService::class.java))
                }
                // The clock on the face stops and goes on with the workout's.
                WatchCommand.PAUSE, WatchCommand.RESUME -> context.startService(
                    Intent(context, WorkoutService::class.java)
                        .setAction(WorkoutService.ACTION_CLOCK)
                        .putExtra(WorkoutService.PAUSED, command == WatchCommand.PAUSE),
                )
                WatchCommand.START -> Unit
            }
        }
        state.value = state.value.copy(phase = current.phase, tick = state.value.tick + 1)
    }

    /** The units the runner chose on the phone (part A3): kept for the
     * next workouts too. */
    fun setUnits(units: WatchUnits) {
        state.value = state.value.copy(units = units)
    }

    /** The summary seen: ready for the next workout. */
    fun done() {
        val current = workout ?: return
        if (current.apply(WorkoutEvent.RESET, now())) {
            workout = null
            route = null
            GuideSession.stop()
            state.value = WorkoutUi(units = state.value.units)
        }
    }

    private val callback = object : ExerciseUpdateCallback {
        override fun onExerciseUpdateReceived(update: ExerciseUpdate) {
            val current = workout ?: return
            if (current.phase != WorkoutPhase.RUNNING && current.phase != WorkoutPhase.PAUSED) return
            val metrics = update.latestMetrics
            var next = state.value
            metrics.getData(DataType.DISTANCE_TOTAL)?.total?.let { metres ->
                if (current.phase == WorkoutPhase.RUNNING) paces.add(current.movingMs(now()), metres)
                next = next.copy(distanceM = metres)
            }
            metrics.getData(DataType.CALORIES_TOTAL)?.total?.let { next = next.copy(kcal = it) }
            metrics.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value?.let { bpm ->
                if (bpm > 0) next = next.copy(heartRate = bpm.toInt())
            }
            metrics.getData(DataType.HEART_RATE_BPM_STATS)?.average?.let { average ->
                if (average > 0) next = next.copy(heartAvgBpm = Math.round(average).toInt())
            }
            state.value = next.copy(tick = next.tick + 1)
            if (current.phase == WorkoutPhase.RUNNING && GuideSession.active && !GuideSession.fixesByHand) {
                val context = appContext ?: return
                for (point in metrics.getData(DataType.LOCATION)) {
                    val location: LocationData = point.value
                    val accuracy = (point.accuracy as? LocationAccuracy)?.horizontalPositionErrorMeters
                    // Health Services gives -1 when the GPS has no course.
                    val bearing = location.bearing.takeIf { it >= 0 }
                    GuideSession.onFix(
                        context,
                        LatLon(location.latitude, location.longitude),
                        bearing,
                        accuracy?.takeIf { it > 0 },
                        point.timeDurationFromBoot.toMillis().toDouble(),
                    )
                }
            }
        }

        override fun onLapSummaryReceived(lapSummary: ExerciseLapSummary) = Unit

        override fun onRegistered() = Unit

        override fun onRegistrationFailed(throwable: Throwable) = Unit

        override fun onAvailabilityChanged(dataType: DataType<*, *>, availability: Availability) = Unit
    }
}

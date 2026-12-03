package app.getmuw.wear

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.wear.compose.material3.MaterialTheme
import app.getmuw.wear.core.WorkoutPhase

/**
 * The Wear OS app (TASK-527 part A2): the permissions first, with the
 * approved explanation; then, as the Apple Watch's RootView, a screen for
 * each phase of the workout.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The link to MuW on the phone (part A3).
        PhoneLink.start(this)
        setContent {
            MaterialTheme {
                Root()
            }
        }
    }
}

/** What the workout needs: the GPS, the heart rate, the steps, the
 * notification of the foreground service. */
fun workoutPermissions(): Array<String> = buildList {
    add(Manifest.permission.ACCESS_FINE_LOCATION)
    add(Manifest.permission.ACTIVITY_RECOGNITION)
    add(Manifest.permission.POST_NOTIFICATIONS)
    if (Build.VERSION.SDK_INT >= 36) {
        add("android.permission.health.READ_HEART_RATE")
    } else {
        add(Manifest.permission.BODY_SENSORS)
    }
}.toTypedArray()

@Composable
private fun Root() {
    val context = LocalContext.current
    val texts = remember { WearTexts.load(context) }
    fun allowed() = workoutPermissions().all {
        ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
    }
    var asked by remember { mutableStateOf(allowed()) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        // Whatever the answers, on to the sports: a sport without the GPS
        // or the heart rate still records its time.
        asked = true
    }
    if (!asked) {
        PermissionScreen(texts) { launcher.launch(workoutPermissions()) }
        return
    }
    val ui by WorkoutController.ui.collectAsState()
    when (ui.phase) {
        WorkoutPhase.READY -> {
            // The phone's routes, newest first; the debug build's to try after them.
            val kept by RouteStore.routes.collectAsState()
            val tries = remember { TryRoutes.all(context) }
            SportListScreen(
                texts,
                remember { WorkoutController.sports(context) },
                kept.map { it.route } + tries.filter { t -> kept.none { it.route.key == t.key } },
            ) { sport, route -> WorkoutController.start(context, sport, route) }
        }
        WorkoutPhase.COUNTDOWN -> CountdownScreen(texts, ui)
        WorkoutPhase.RUNNING, WorkoutPhase.PAUSED -> WorkoutScreen(texts, ui)
        WorkoutPhase.FINISHED -> SummaryScreen(texts, ui)
    }
}

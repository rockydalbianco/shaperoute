package app.getmuw.wear

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import app.getmuw.wear.core.Texts
import app.getmuw.wear.core.WatchCommand
import app.getmuw.wear.core.WatchFormat
import app.getmuw.wear.core.WatchPace
import app.getmuw.wear.core.WatchPaces
import app.getmuw.wear.core.WatchRoute
import app.getmuw.wear.core.WatchSport
import app.getmuw.wear.core.WatchUnits
import app.getmuw.wear.core.WorkoutPhase
import kotlinx.coroutines.delay

// The screens of the Wear OS app (TASK-527 part A2), the Apple Watch's
// SwiftUI views one by one: the same texts, the same numbers. Colours are
// the theme's roles, none written by hand.

/** A column that scrolls, with room for the round screen's edges. */
@Composable
private fun Page(content: @Composable () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 28.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        content()
    }
}

/** The explanation before Android's permission dialogs (appendix A). */
@Composable
fun PermissionScreen(texts: Texts, onContinue: () -> Unit) {
    Page {
        Text(
            text = texts.tr(
                "MuW uses your location and heart rate during a workout to guide you along your route and to record it.",
            ),
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.bodyMedium,
        )
        Button(onClick = onContinue, modifier = Modifier.fillMaxWidth()) {
            Text(texts.tr("Continue"))
        }
    }
}

@Composable
fun SportListScreen(
    texts: Texts,
    sports: List<WatchSport>,
    routes: List<WatchRoute>,
    onStart: (WatchSport, WatchRoute?) -> Unit,
) {
    Page {
        Text("MuW", style = MaterialTheme.typography.titleMedium)
        // The others follow a route sent from the phone.
        for (sport in sports.filter { it.free }) {
            Button(onClick = { onStart(sport, null) }, modifier = Modifier.fillMaxWidth()) {
                Text("${sport.emoji}  ${texts.tr(sport.name)}")
            }
        }
        // The routes on the watch, with the sport each is followed with, a
        // walk for a hike's: the phone's «Send to watch» and favorites
        // (part B3).
        val followed = routes.mapNotNull { route ->
            sports.firstOrNull { it.gps && it.takes(route.activity) }?.let { route to it }
        }
        Text(texts.tr("Routes"), style = MaterialTheme.typography.titleSmall)
        if (followed.isEmpty()) {
            Text(
                texts.tr("Send a route from MuW on your phone"),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        } else {
            for ((route, sport) in followed) {
                Button(onClick = { onStart(sport, route) }, modifier = Modifier.fillMaxWidth()) {
                    Column {
                        Text("${sport.emoji}  ${route.title}")
                        Text(
                            WatchFormat.distance(route.distanceM),
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun CountdownScreen(texts: Texts, ui: WorkoutUi) {
    Column(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("${ui.countdown}", style = MaterialTheme.typography.displayLarge)
        Text(texts.tr("Get ready"))
    }
}

/** The pages of a workout: the controls on the left, then, along a route,
 * the arrow and the small map before the numbers (part B2). */
@Composable
fun WorkoutScreen(texts: Texts, ui: WorkoutUi) {
    val guided = GuideSession.active
    // A match (TASK-552 part F3): its buttons first, after the controls.
    val match = WorkoutController.matchPad != null
    val pages = buildList<@Composable () -> Unit> {
        add { ControlsPage(texts, ui) }
        if (match) add { MatchPage(texts, ui) }
        if (guided) {
            add { GuidePage(texts, ui.units) }
            add { RouteMapPage() }
        }
        add { MetricsPage(texts, ui) }
        add { DetailsPage(texts, ui) }
    }
    val pager = rememberPagerState(initialPage = 1) { pages.size }
    HorizontalPager(state = pager) { page -> pages[page]() }
}

/** The moving time, read again every second. */
@Composable
private fun movingMs(): Long {
    var now by remember { mutableLongStateOf(WorkoutController.movingMs()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = WorkoutController.movingMs()
            delay(1000)
        }
    }
    return now
}

@Composable
private fun ControlsPage(texts: Texts, ui: WorkoutUi) {
    Page {
        if (ui.phase == WorkoutPhase.PAUSED) {
            Button(onClick = { WorkoutController.command(WatchCommand.RESUME) }, modifier = Modifier.fillMaxWidth()) {
                Text(texts.tr("Resume"))
            }
        } else {
            Button(onClick = { WorkoutController.command(WatchCommand.PAUSE) }, modifier = Modifier.fillMaxWidth()) {
                Text(texts.tr("Pause"))
            }
        }
        Button(
            onClick = { WorkoutController.command(WatchCommand.END) },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.filledTonalButtonColors(),
        ) {
            Text(texts.tr("Finish"))
        }
    }
}

@Composable
private fun MetricsPage(texts: Texts, ui: WorkoutUi) {
    val ms = movingMs()
    val colors = MaterialTheme.colorScheme
    Page {
        if (ui.phase == WorkoutPhase.PAUSED) {
            Text(texts.tr("Paused"), style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
        }
        Text(
            WatchFormat.clock(ms),
            style = MaterialTheme.typography.displayMedium,
            color = if (ui.phase == WorkoutPhase.PAUSED) colors.onSurfaceVariant else colors.onSurface,
        )
        val sport = ui.sport
        if (sport != null && sport.gps) {
            Text(WatchFormat.distance(ui.distanceM, ui.units), style = MaterialTheme.typography.titleLarge, color = colors.primary)
            Metric(texts.tr("Pace now"), paceNow(sport, ui.units, ms), colors.secondary)
        } else {
            Metric(texts.tr("Calories"), calories(ui), colors.tertiary)
        }
        Metric("bpm", ui.heartRate?.toString() ?: WatchFormat.NO_NUMBER, colors.error)
    }
}

@Composable
private fun DetailsPage(texts: Texts, ui: WorkoutUi) {
    val ms = movingMs()
    val colors = MaterialTheme.colorScheme
    Page {
        val sport = ui.sport
        if (sport != null && sport.gps) {
            Metric(averageLabel(texts, sport), average(sport, ui, ms), colors.secondary)
            Metric(splitLabel(texts, sport, ui.units), split(sport, ui.units, WorkoutController.paces()), colors.secondary)
        }
        Metric(texts.tr("Avg heart rate"), ui.heartAvgBpm?.let { "$it bpm" } ?: WatchFormat.NO_NUMBER, colors.error)
        Metric(texts.tr("Calories"), calories(ui), colors.tertiary)
    }
}

/** What the workout was, until it is seen. */
@Composable
fun SummaryScreen(texts: Texts, ui: WorkoutUi) {
    val ms = WorkoutController.movingMs()
    val colors = MaterialTheme.colorScheme
    Page {
        Text("MuW", style = MaterialTheme.typography.titleMedium)
        ui.sport?.let { Text("${it.emoji} ${texts.tr(it.name)}", style = MaterialTheme.typography.titleSmall) }
        Metric(texts.tr("Time"), WatchFormat.clock(ms), colors.onSurface)
        val sport = ui.sport
        if (sport != null && sport.gps) {
            Metric(texts.tr("Distance"), WatchFormat.distance(ui.distanceM, ui.units), colors.primary)
            Metric(
                texts.tr("Avg pace"),
                WatchFormat.pace(ui.distanceM, ms, sport.pace, ui.units) ?: WatchFormat.NO_NUMBER,
                colors.secondary,
            )
        }
        ui.heartAvgBpm?.let { Metric(texts.tr("Avg heart rate"), "$it bpm", colors.error) }
        if (ui.kcal > 0) Metric(texts.tr("Calories"), calories(ui), colors.tertiary)
        Button(onClick = { WorkoutController.done() }, modifier = Modifier.fillMaxWidth()) {
            Text(texts.tr("Done"))
        }
    }
}

/** A number with its name above it, small. */
@Composable
private fun Metric(label: String, value: String, tint: Color) {
    Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.titleMedium, color = tint)
    }
}

private fun calories(ui: WorkoutUi): String =
    if (ui.kcal > 0) "${Math.round(ui.kcal)} kcal" else WatchFormat.NO_NUMBER

private fun paceNow(sport: WatchSport, units: WatchUnits, ms: Long): String {
    val standing = if (sport.pace == WatchPace.SWIM) WatchPaces.SWIM_STANDING_S_PER_KM else WatchPaces.STANDING_S_PER_KM
    val pace = WorkoutController.paces().recentPaceS(ms, standing) ?: return WatchFormat.NO_NUMBER
    return WatchFormat.pace(pace, sport.pace, units)
}

private fun averageLabel(texts: Texts, sport: WatchSport): String = when (sport.pace) {
    WatchPace.KM -> texts.tr("Avg pace")
    WatchPace.PADDLE -> texts.tr("Avg /500 m")
    WatchPace.SWIM -> texts.tr("Avg /100 m")
}

/** On the water the unit is in the name, as in the app. */
private fun average(sport: WatchSport, ui: WorkoutUi, ms: Long): String {
    val pace = WatchFormat.pace(ui.distanceM, ms, sport.pace, ui.units) ?: return WatchFormat.NO_NUMBER
    return if (sport.pace == WatchPace.KM) pace else pace.substringBefore(' ')
}

private fun splitLabel(texts: Texts, sport: WatchSport, units: WatchUnits): String = when (sport.pace) {
    WatchPace.KM -> if (units == WatchUnits.MI) texts.tr("Last mi") else texts.tr("Last km")
    WatchPace.PADDLE -> texts.tr("Last 500 m")
    WatchPace.SWIM -> texts.tr("Last 100 m")
}

private fun split(sport: WatchSport, units: WatchUnits, paces: WatchPaces): String {
    val unitM = when (sport.pace) {
        WatchPace.KM -> units.metres
        WatchPace.PADDLE -> 500.0
        WatchPace.SWIM -> 100.0
    }
    val split = paces.lastSplit(unitM) ?: return WatchFormat.NO_NUMBER
    val clock = WatchFormat.paceClock(split.seconds)
    return if (sport.pace == WatchPace.KM) "$clock /${units.raw}" else clock
}

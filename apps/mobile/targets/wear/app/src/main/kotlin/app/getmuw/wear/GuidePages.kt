package app.getmuw.wear

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.Texts
import app.getmuw.wear.core.WatchFormat
import app.getmuw.wear.core.WatchUnits
import app.getmuw.wear.core.guide.GuideScreen
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min

// The two guide pages of a run along a route (TASK-527 part B2), the Apple
// Watch's GuideView and RouteMapView: the arrow first («Freccia prima»),
// then the small map with the line and the dot (ADR-0423 choice 4: no
// tiles, no keys, drawn by the app).

/** Metres as a turn is told: whole metres up to a kilometre, then the
 * kilometres; feet up to a tenth of a mile, then the miles. */
fun shortDistance(metres: Double, units: WatchUnits): String = when (units) {
    WatchUnits.KM -> if (metres < 1000) "${Math.round(metres)} m" else WatchFormat.distance(metres, WatchUnits.KM)
    WatchUnits.MI -> {
        val feet = metres / 0.3048
        if (feet < 528) "${Math.round(feet)} ft" else WatchFormat.distance(metres, WatchUnits.MI)
    }
}

/** The title of the page for its mode; null while following. */
fun guideTitle(texts: Texts, mode: GuideScreen.Mode): String? = when (mode) {
    GuideScreen.Mode.WAITING -> texts.tr("Reach the route to start")
    GuideScreen.Mode.OFF_ROUTE -> texts.tr("Off route")
    GuideScreen.Mode.ARRIVED -> texts.tr("Arrived")
    GuideScreen.Mode.FOLLOWING -> null
}

fun penText(texts: Texts, pen: GuideScreen.PenNote): String = when (pen) {
    is GuideScreen.PenNote.ToLetter -> texts.tr("To the {letter}").replace("{letter}", pen.letter)
    GuideScreen.PenNote.NextPart -> texts.tr("Next part")
}

@Composable
fun GuidePage(texts: Texts, units: WatchUnits) {
    val guide by GuideSession.ui.collectAsState()
    val screen = guide.screen
    val colors = MaterialTheme.colorScheme
    val route = colorResource(R.color.route)
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        guideTitle(texts, screen.mode)?.let {
            Text(
                it,
                style = MaterialTheme.typography.titleSmall,
                color = if (screen.mode == GuideScreen.Mode.OFF_ROUTE) colors.error else colors.onSurface,
                textAlign = TextAlign.Center,
            )
        }
        val arrow = screen.arrowDeg
        if (screen.mode == GuideScreen.Mode.ARRIVED) {
            Text("🏁", style = MaterialTheme.typography.displayLarge)
        } else if (arrow != null) {
            val tint = if (screen.mode == GuideScreen.Mode.OFF_ROUTE) colors.error else route
            Canvas(
                modifier = Modifier.size(84.dp).semantics { contentDescription = screen.turn ?: "" },
            ) {
                rotate(arrow.toFloat()) {
                    val w = size.width
                    val h = size.height
                    val path = Path().apply {
                        moveTo(w / 2, h * 0.06f)
                        lineTo(w * 0.86f, h * 0.5f)
                        lineTo(w * 0.62f, h * 0.5f)
                        lineTo(w * 0.62f, h * 0.94f)
                        lineTo(w * 0.38f, h * 0.94f)
                        lineTo(w * 0.38f, h * 0.5f)
                        lineTo(w * 0.14f, h * 0.5f)
                        close()
                    }
                    drawPath(path, tint)
                }
            }
        }
        screen.metres?.let {
            Text(shortDistance(it, units), style = MaterialTheme.typography.displaySmall, color = colors.onSurface)
        }
        screen.street?.let {
            Text(it, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant, textAlign = TextAlign.Center, maxLines = 2)
        }
        screen.pen?.let {
            Text(penText(texts, it), style = MaterialTheme.typography.labelMedium, color = route)
        }
    }
}

/** The route on the plane, in metres east and north of its middle. */
fun routePlane(points: List<LatLon>): List<Pair<Double, Double>> {
    if (points.isEmpty()) return emptyList()
    val lat0 = (points.minOf { it.lat } + points.maxOf { it.lat }) / 2
    val lon0 = (points.minOf { it.lon } + points.maxOf { it.lon }) / 2
    val metresPerDeg = 111_195.0
    val k = cos(lat0 * Math.PI / 180)
    return points.map { (it.lon - lon0) * metresPerDeg * k to (it.lat - lat0) * metresPerDeg }
}

@Composable
fun RouteMapPage() {
    val guide by GuideSession.ui.collectAsState()
    val route = colorResource(R.color.route)
    val colors = MaterialTheme.colorScheme
    Box(modifier = Modifier.fillMaxSize().padding(26.dp), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val points = guide.points
            if (points.size < 2) return@Canvas
            val plane = routePlane(points + listOfNotNull(guide.fix))
            val span = max(
                plane.maxOf { it.first } - plane.minOf { it.first },
                plane.maxOf { it.second } - plane.minOf { it.second },
            ).coerceAtLeast(1.0)
            val scale = min(size.width, size.height) / span
            fun at(p: Pair<Double, Double>) = Offset(
                (size.width / 2 + p.first * scale).toFloat(),
                (size.height / 2 - p.second * scale).toFloat(),
            )
            val line = plane.take(points.size)
            // The part already run in the full yellow, the rest dimmed.
            val along = cumulativeMetres(line)
            val ahead = Path()
            val done = Path()
            for (i in line.indices) {
                val o = at(line[i])
                if (i == 0) {
                    ahead.moveTo(o.x, o.y)
                    done.moveTo(o.x, o.y)
                } else {
                    ahead.lineTo(o.x, o.y)
                    if (along[i - 1] < guide.alongM) done.lineTo(o.x, o.y)
                }
            }
            val stroke = Stroke(width = 5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round)
            drawPath(ahead, route.copy(alpha = 0.35f), style = stroke)
            drawPath(done, route, style = stroke)
            guide.fix?.let {
                val o = at(plane.last())
                drawCircle(colors.onSurface, radius = 6.dp.toPx(), center = o)
                drawCircle(colors.primary, radius = 4.dp.toPx(), center = o)
            }
        }
    }
}

/** Metres along a line of plane points, as the map dims the part ahead. */
private fun cumulativeMetres(line: List<Pair<Double, Double>>): List<Double> {
    val along = ArrayList<Double>(line.size)
    var total = 0.0
    for (i in line.indices) {
        if (i > 0) total += Math.hypot(line[i].first - line[i - 1].first, line[i].second - line[i - 1].second)
        along.add(total)
    }
    return along
}

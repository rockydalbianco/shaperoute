package app.getmuw.wear

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import app.getmuw.wear.core.MatchPad
import app.getmuw.wear.core.MatchTapRecord
import app.getmuw.wear.core.MatchWords
import app.getmuw.wear.core.Texts
import app.getmuw.wear.core.WatchMatchSport
import kotlinx.coroutines.delay

/**
 * The match on the wrist (TASK-552 part F3, ADR-0436; the user's choices of
 * 2026-12-16), the Apple Watch's MatchView: the phone's buttons, all of
 * them, two by two; a short tap on the wrist and, for about a second, the
 * tap with its minute («⚽ Goal 23'»); «Undo» below. With the phone the
 * score and the period come from it; without it the buttons count on their
 * own and the taps go with the workout's file. Golf has its hole above, a
 * stroke and a putt counted, the fairway marked, «‹» and «›».
 */
@Composable
fun MatchPage(texts: Texts, ui: WorkoutUi) {
    val pad = WorkoutController.matchPad ?: return
    val flash = pad.flash
    var shown by remember { mutableStateOf<MatchTapRecord?>(null) }
    LaunchedEffect(flash) {
        shown = flash
        if (flash != null) {
            delay(MatchPad.FLASH_MS)
            if (shown == flash) shown = null
        }
    }
    // The tick: a new card or tap reads the pad again.
    val tick = ui.tick
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 26.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Header(texts, pad, tick)
        val tap = shown
        if (tap != null) {
            Text(
                MatchWords.tapText(tap, pad, texts::tr),
                style = MaterialTheme.typography.titleMedium,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().heightIn(min = 90.dp),
            )
        } else {
            for (row in MatchWords.shownKeys(pad).chunked(2)) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                    for (key in row) {
                        KeyButton(texts, key, pad.count(key), MatchWords.isOff(key, pad), Modifier.weight(1f))
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
        if (pad.last != null) {
            Button(
                onClick = {
                    WorkoutController.matchUndo()
                    shown = null
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.filledTonalButtonColors(),
            ) {
                Text("↩ ${texts.tr("Undo")}")
            }
        }
    }
}

/** The hole in golf, else the phone's score and period. The pad is the
 * same object from tap to tap: `tick` makes a change read again. */
@Composable
private fun Header(texts: Texts, pad: MatchPad, @Suppress("UNUSED_PARAMETER") tick: Long) {
    val card = pad.card
    if (pad.sport == WatchMatchSport.GOLF) {
        // Golf has no score of two sides: the hole, also without the phone.
        Text(MatchWords.hole(pad.hole, texts::tr), style = MaterialTheme.typography.titleSmall)
    } else if (card != null) {
        val period = MatchWords.period(card, texts::tr)
        Row(
            modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("${card.scoreUs}–${card.scoreThem}", style = MaterialTheme.typography.titleMedium)
            Text(period, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun KeyButton(texts: Texts, key: String, count: Int, off: Boolean, modifier: Modifier) {
    val word = texts.tr(MatchWords.label(key))
    val spoken = if (MatchWords.isCounted(key)) "$word: $count" else word
    val marked = MatchWords.isMarked(key, count)
    Button(
        onClick = { WorkoutController.matchTap(key) },
        enabled = !off,
        modifier = modifier.heightIn(min = 44.dp).semantics {
            contentDescription = spoken
            selected = marked
        },
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Text(MatchWords.mark(key, count), style = MaterialTheme.typography.titleSmall)
            Text(word, style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

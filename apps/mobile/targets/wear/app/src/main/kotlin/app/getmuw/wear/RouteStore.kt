package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.Json
import app.getmuw.wear.core.KeptRoute
import app.getmuw.wear.core.RouteShelf
import app.getmuw.wear.core.WatchMessage
import java.io.File
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * The routes on the watch (TASK-527 part B3), the Apple Watch's RouteStore:
 * WearCore's RouteShelf kept in a file, filled by the phone's «Send to
 * watch» and favorites, read by the sport list.
 */
object RouteStore {
    private const val FILE = "routes.json"

    private val state = MutableStateFlow<List<KeptRoute>>(emptyList())
    val routes: StateFlow<List<KeptRoute>> = state.asStateFlow()

    private var shelf: RouteShelf? = null

    @Synchronized
    private fun shelf(context: Context): RouteShelf {
        shelf?.let { return it }
        val file = File(context.filesDir, FILE)
        val read = runCatching { RouteShelf.decode(Json.parse(file.readText())) }.getOrDefault(RouteShelf())
        shelf = read
        state.value = read.routes
        return read
    }

    fun load(context: Context) {
        shelf(context)
    }

    /** A route or the favorites' keys from the phone. */
    @Synchronized
    fun receive(context: Context, message: WatchMessage) {
        val kept = shelf(context)
        kept.receive(message)
        state.value = kept.routes
        File(context.filesDir, FILE).writeText(Json.write(kept.encoded()))
    }
}

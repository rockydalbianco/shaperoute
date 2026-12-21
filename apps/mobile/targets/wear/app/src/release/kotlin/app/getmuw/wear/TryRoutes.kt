package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.WatchRoute

/** No routes to try in the release build: they come from the phone. */
object TryRoutes {
    fun all(context: Context): List<WatchRoute> = emptyList()
}

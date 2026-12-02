package app.getmuw.wear

import android.content.Context
import app.getmuw.wear.core.Json
import app.getmuw.wear.core.WatchRoute

/**
 * Routes to try the guide with before the phone can send one (TASK-527
 * part B2): the phone's own routes of the Apple Watch's routes.json,
 * copied into the debug build's assets only. The release build has none
 * (src/release/.../TryRoutes.kt): its routes come from the phone (part B3).
 */
object TryRoutes {
    fun all(context: Context): List<WatchRoute> = runCatching {
        val file = Json.parse(context.assets.open("try-routes.json").bufferedReader().use { it.readText() }) as Map<*, *>
        (file["routes"] as List<*>).map { WatchRoute.decode((it as Map<*, *>)["route"]) }
    }.getOrDefault(emptyList())
}

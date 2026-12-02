package app.getmuw.wear.core

/** A route kept on the watch: favorite or sent, and when it came. */
data class KeptRoute(val route: WatchRoute, val favorite: Boolean, val sentAt: Long)

/**
 * The routes kept on the watch (TASK-527 part B3), the Apple Watch's
 * RouteShelf: the favorites the phone sends, and the last [RECENT_KEPT]
 * sent with «Send to watch», the newest first. The same route sent again
 * replaces itself; the favorites' keys mark which ones stay favorites.
 */
class RouteShelf(routes: List<KeptRoute> = emptyList()) {
    var routes: List<KeptRoute> = trim(routes)
        private set

    fun receive(message: WatchMessage) {
        routes = when (message) {
            is WatchMessage.Route ->
                trim(listOf(KeptRoute(message.route, message.favorite, message.at)) + routes.filter { it.route.key != message.route.key })
            is WatchMessage.Routes -> {
                val keys = message.favorites.toSet()
                trim(routes.map { it.copy(favorite = it.route.key in keys) })
            }
            else -> return
        }
    }

    /** The shelf as JSON values, to keep on disk. */
    fun encoded(): List<Map<String, Any?>> =
        routes.map { linkedMapOf("route" to it.route.encoded(), "favorite" to it.favorite, "sentAt" to it.sentAt) }

    companion object {
        const val RECENT_KEPT = 20

        private fun trim(routes: List<KeptRoute>): List<KeptRoute> {
            var recent = 0
            return routes.filter { kept -> kept.favorite || ++recent <= RECENT_KEPT }
        }

        /** The shelf kept on disk; what does not read is left out. */
        fun decode(value: Any?): RouteShelf = RouteShelf(
            (value as? List<*> ?: emptyList<Any?>()).mapNotNull { entry ->
                val fields = entry as? Map<*, *> ?: return@mapNotNull null
                val route = runCatching { WatchRoute.decode(fields["route"]) }.getOrNull() ?: return@mapNotNull null
                val favorite = fields["favorite"] as? Boolean ?: return@mapNotNull null
                val sentAt = integer(fields["sentAt"]) ?: return@mapNotNull null
                KeptRoute(route, favorite, sentAt)
            },
        )
    }
}

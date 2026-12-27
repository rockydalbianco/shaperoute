package app.getmuw.wear.core

/** How the pace of a sport is written, as in the app: per km (or mile),
 * per 500 m on the water, per 100 m swimming. */
enum class WatchPace(val raw: String) {
    KM("km"),
    PADDLE("paddle"),
    SWIM("swim"),
    ;

    companion object {
        fun of(raw: Any?): WatchPace? = entries.firstOrNull { it.raw == raw }
    }
}

/**
 * A sport as the watch knows it: a row of the Apple Watch's sports.json
 * (targets/watch/Core/Sources/WatchCore/Resources), generated from the app's
 * sport registry (src/watch/watchSports.ts). The Wear OS app reads the same
 * file (TASK-527 part A2); `appleWorkout` is Apple's and stays unread here.
 */
data class WatchSport(
    /** The activity of the app: "running", "cycling", … */
    val activity: String,
    /** In English, as the app names it; translated with [Texts]. */
    val name: String,
    val emoji: String,
    val pace: WatchPace,
    /** On a lake or the sea: no climb to speak of. */
    val onWater: Boolean,
    /** The app draws routes for it. */
    val guided: Boolean,
    /** Outdoors with the watch's GPS; false indoors (the gym). */
    val gps: Boolean,
    /** Offered on the watch. */
    val onWatch: Boolean,
    /** It may start without a route; false, only along one sent from the
     * phone (MuW for routes only, TASK-726). Missing in a table of before:
     * it may. */
    val free: Boolean = true,
    /** The other activities whose routes it follows: a walk a hike's (MuW for
     * routes only, TASK-726). Missing in a table of before: none. */
    val follows: List<String> = emptyList(),
) {
    /** Whether a route made for `activity` is followed with it. */
    fun takes(activity: String): Boolean = this.activity == activity || activity in follows
}

/** The sport table of the watch. */
object WatchSports {
    /** The version of sports.json this code reads. */
    const val VERSION = 1L

    /** Every sport of `json`, in its order; throws when it is not a table of
     * this version. */
    fun read(json: String): List<WatchSport> {
        val file = Json.parse(json) as? Map<*, *> ?: throw IllegalArgumentException("not a table")
        require(file["version"] == VERSION) { "sports.json version ${file["version"]}" }
        val sports = file["sports"] as? List<*> ?: throw IllegalArgumentException("no sports")
        return sports.map { item ->
            val row = item as? Map<*, *> ?: throw IllegalArgumentException("not a sport")
            WatchSport(
                activity = row["activity"] as String,
                name = row["name"] as String,
                emoji = row["emoji"] as String,
                pace = WatchPace.of(row["pace"]) ?: throw IllegalArgumentException("pace ${row["pace"]}"),
                onWater = row["onWater"] as Boolean,
                guided = row["guided"] as Boolean,
                gps = row["gps"] as Boolean,
                onWatch = row["onWatch"] as Boolean,
                free = row["free"] as? Boolean ?: true,
                follows = (row["follows"] as? List<*>)?.filterIsInstance<String>() ?: emptyList(),
            )
        }
    }

    /** The sports the watch offers, in their order. */
    fun offered(json: String): List<WatchSport> = read(json).filter { it.onWatch }
}

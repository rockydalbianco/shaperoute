package app.getmuw.wear.core

/** A point of a route, in degrees, WGS84. */
data class LatLon(val lat: Double, val lon: Double)

/** What to do at one junction of the route, as much of the phone's
 * `Direction` as the watch needs to follow it. */
data class GuideDirection(
    /** Along the route from its start, in metres. */
    val distanceM: Double,
    /** "depart" for the first: the road the route starts on. */
    val turn: String,
    /** The turn in degrees, positive to the right. */
    val angleDeg: Double,
    /** Shown with the direction before. */
    val joined: Boolean,
    /** Name or ref of the road entered; null when OSM has neither. */
    val street: String?,
    /** Roads that meet at the junction. */
    val branches: Int = 0,
    /** Where the junction is; null when the phone did not send it. */
    val point: LatLon? = null,
)

/**
 * A route as the watch follows it on its own: what the phone's
 * src/watch/watchRoute.ts sends, read as the Apple Watch's WatchRoute.swift
 * reads it. Part A1 only reads and writes it; following it (the Navigator
 * and the Pen) is part B.
 */
data class WatchRoute(
    /** The key the phone makes from the line: the same route sent again
     * replaces the one the watch has. */
    val key: String,
    /** What it draws, in the phone's language. */
    val title: String,
    val activity: String,
    val distanceM: Double,
    val points: List<LatLon>,
    val directions: List<GuideDirection>,
    /** The stretches with the pen up, as point indices. */
    val walks: List<List<Int>>,
    val word: String?,
    val anywhere: Boolean,
    val ride: Boolean,
    val paddle: Boolean,
    val announceM: Double,
    /** How much the route looks like its shape; null from a phone that did
     * not say. */
    val similarity: Double? = null,
) {
    /** The route as a message carries it. */
    fun encoded(): Map<String, Any?> = linkedMapOf(
        "key" to key,
        "title" to title,
        "activity" to activity,
        "distanceM" to distanceM,
        "points" to points.map { listOf(it.lat, it.lon) },
        "directions" to directions.map {
            linkedMapOf(
                "distance_m" to it.distanceM,
                "turn" to it.turn,
                "angle_deg" to it.angleDeg,
                "joined" to it.joined,
                "street" to it.street,
                "branches" to it.branches.toLong(),
            )
        },
        "walks" to walks.map { walk -> walk.map { it.toLong() } },
        "word" to word,
        "anywhere" to anywhere,
        "ride" to ride,
        "paddle" to paddle,
        "announceM" to announceM,
        "similarity" to similarity,
    )

    companion object {
        /** At most this many points: the phone's MAX_WATCH_POINTS. */
        const val MAX_POINTS = 6000

        /** The turns a direction may say: the engine's. */
        val TURNS = setOf(
            "depart", "left", "right", "sharp-left", "sharp-right", "straight", "u-turn",
        )

        /** The route in `value`, as a message carries it; refused with
         * `invalidField` as the phone and the Apple Watch refuse it. */
        fun decode(value: Any?): WatchRoute {
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.INVALID_FIELD)
            val key = (fields["key"] as? String)?.takeIf { it.isNotEmpty() }
            val title = fields["title"] as? String
            val activity = (fields["activity"] as? String)?.takeIf { it.isNotEmpty() }
            val distanceM = real(fields["distanceM"])?.takeIf { it >= 0 }
            val anywhere = fields["anywhere"] as? Boolean
            val ride = fields["ride"] as? Boolean
            val paddle = fields["paddle"] as? Boolean
            val announceM = real(fields["announceM"])?.takeIf { it > 0 }
            val points = fields["points"] as? List<*>
            val directions = fields["directions"] as? List<*>
            val walks = fields["walks"] as? List<*>
            if (key == null || title == null || activity == null || distanceM == null ||
                anywhere == null || ride == null || paddle == null || announceM == null ||
                points == null || directions == null || walks == null
            ) {
                fail(WatchMessageError.INVALID_FIELD)
            }
            val word = nullableString(fields, "word")
            val line = points.map(::point)
            if (line.size < 2 || line.size > MAX_POINTS) fail(WatchMessageError.INVALID_FIELD)
            return WatchRoute(
                key = key,
                title = title,
                activity = activity,
                distanceM = distanceM,
                points = line,
                directions = directions.map(::direction),
                walks = fitting(walks, line.size),
                word = word,
                anywhere = anywhere,
                ride = ride,
                paddle = paddle,
                announceM = announceM,
                similarity = optionalReal(fields, "similarity"),
            )
        }

        internal fun point(value: Any?): LatLon {
            val pair = value as? List<*>
            if (pair == null || pair.size != 2) fail(WatchMessageError.INVALID_FIELD)
            val lat = real(pair[0])
            val lon = real(pair[1])
            if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
                fail(WatchMessageError.INVALID_FIELD)
            }
            return LatLon(lat, lon)
        }

        private fun direction(value: Any?): GuideDirection {
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.INVALID_FIELD)
            val distanceM = real(fields["distance_m"])?.takeIf { it >= 0 }
            val turn = (fields["turn"] as? String)?.takeIf { it in TURNS }
            val angleDeg = real(fields["angle_deg"])
            val joined = fields["joined"] as? Boolean
            val branches = integer(fields["branches"])?.takeIf { it >= 0 }
            if (distanceM == null || turn == null || angleDeg == null || joined == null ||
                branches == null
            ) {
                fail(WatchMessageError.INVALID_FIELD)
            }
            return GuideDirection(
                distanceM, turn, angleDeg, joined, nullableString(fields, "street"),
                branches.toInt(),
            )
        }

        /** A text or JSON null; a missing field is refused, as in Swift. */
        private fun nullableString(fields: Map<*, *>, key: String): String? {
            if (!fields.containsKey(key)) fail(WatchMessageError.INVALID_FIELD)
            val value = fields[key] ?: return null
            return value as? String ?: fail(WatchMessageError.INVALID_FIELD)
        }

        /** The walks when they fit the points: whole indices, in order, one
         * after the other, each at least one step long. A message with one
         * that does not fit is refused: the phone never sends it. */
        internal fun fitting(walks: List<*>, pointCount: Int): List<List<Int>> {
            var after = 0L
            return walks.map { walk ->
                val pair = walk as? List<*>
                if (pair == null || pair.size != 2) fail(WatchMessageError.INVALID_FIELD)
                val from = integer(pair[0])
                val to = integer(pair[1])
                if (from == null || to == null || from < after || to <= from || to >= pointCount) {
                    fail(WatchMessageError.INVALID_FIELD)
                }
                after = to
                listOf(from.toInt(), to.toInt())
            }
        }
    }
}

package app.getmuw.wear.core

import app.getmuw.wear.core.guide.Navigator

/** A position the watch kept during a workout. */
data class TrackFixPoint(
    val point: LatLon,
    /** When it was taken, milliseconds since 1970. */
    val timeMs: Long,
    /** Radius of its error, in metres, when the GPS gives it. */
    val accuracyM: Double?,
    /** Height above the sea, in metres, when the GPS gives it. */
    val altitudeM: Double?,
)

/** A stretch of the workout that is not of it: the runner paused. */
data class TrackPause(val fromMs: Long, val toMs: Long)

/** The route a workout followed, as the phone needs it back to score the
 * drawing (the phone may no longer have it). */
data class TrackedRoute(
    val key: String,
    val title: String,
    val points: List<LatLon>,
    val walks: List<List<Int>>,
    val word: String?,
    val similarity: Double?,
) {
    constructor(route: WatchRoute) : this(route.key, route.title, route.points, route.walks, route.word, route.similarity)
}

/**
 * A workout of the watch, finished, as it goes to the phone in a file
 * (TASK-527 part B3): the Apple Watch's WatchTrack.swift, read by the phone's
 * src/watch/watchTrack.ts, all three tested on Fixtures/tracks.json. A fix is
 * `[lat, lon, timeMs, accuracyM, altitudeM]`.
 */
data class WatchTrack(
    val activity: String,
    val startedAtMs: Long,
    val endedAtMs: Long,
    val status: Status,
    /** null for a workout without a route. */
    val route: TrackedRoute?,
    val fixes: List<TrackFixPoint>,
    val pauses: List<TrackPause>,
    /** As Health Services measured it. */
    val distanceM: Double,
    val movingMs: Long,
    val kcal: Double?,
    val heartAvgBpm: Int?,
    /** The match's taps on the wrist (TASK-552 part F3): the phone counts
     * them at the match's end when it did not record the match itself. */
    val matchTaps: List<MatchTapRecord> = emptyList(),
) {
    enum class Status(val raw: String) {
        /** The runner ended it. */
        STOPPED("stopped"),

        /** The end of the route was reached. */
        ARRIVED("arrived"),
    }

    /** The file's JSON values. */
    fun encoded(): Map<String, Any?> = linkedMapOf(
        "v" to VERSION.toLong(),
        "activity" to activity,
        "startedAtMs" to startedAtMs,
        "endedAtMs" to endedAtMs,
        "status" to status.raw,
        "route" to route?.let {
            linkedMapOf(
                "key" to it.key,
                "title" to it.title,
                "points" to it.points.map { p -> listOf(p.lat, p.lon) },
                "walks" to it.walks.map { walk -> walk.map(Int::toLong) },
                "word" to it.word,
                "similarity" to it.similarity,
            )
        },
        "fixes" to fixes.map { listOf(it.point.lat, it.point.lon, it.timeMs, it.accuracyM, it.altitudeM) },
        "pauses" to pauses.map { linkedMapOf("fromMs" to it.fromMs, "toMs" to it.toMs) },
        "distanceM" to distanceM,
        "movingMs" to movingMs,
        "kcal" to kcal,
        "heartAvgBpm" to heartAvgBpm?.toLong(),
    ).apply {
        if (matchTaps.isNotEmpty()) {
            put("matchTaps", matchTaps.map { linkedMapOf("id" to it.id, "key" to it.key, "atMs" to it.atMs) })
        }
    }

    /** The file as JSON bytes. */
    fun toJson(): ByteArray = Json.write(encoded()).toByteArray(Charsets.UTF_8)

    companion object {
        const val VERSION = 1

        /** At most this many fixes: the phone's MAX_POINTS for a run it saves. */
        const val MAX_FIXES = 20_000

        /** The track in `value`; refused as the phone refuses it. */
        fun decode(value: Any?): WatchTrack {
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.NOT_AN_OBJECT)
            val version = integer(fields["v"])
            if (version == null || version < 1) fail(WatchMessageError.INVALID_FIELD)
            if (version > VERSION) fail(WatchMessageError.UNSUPPORTED_VERSION)
            val activity = (fields["activity"] as? String)?.takeIf { it.isNotEmpty() }
            val startedAtMs = integer(fields["startedAtMs"])?.takeIf { it >= 0 }
            val endedAtMs = integer(fields["endedAtMs"])
            val status = Status.entries.firstOrNull { it.raw == fields["status"] }
            val fixes = (fields["fixes"] as? List<*>)?.takeIf { it.size <= MAX_FIXES }
            val pauses = fields["pauses"] as? List<*>
            val distanceM = real(fields["distanceM"])?.takeIf { it >= 0 }
            val movingMs = integer(fields["movingMs"])?.takeIf { it >= 0 }
            if (activity == null || startedAtMs == null || endedAtMs == null || endedAtMs < startedAtMs ||
                status == null || fixes == null || pauses == null || distanceM == null || movingMs == null
            ) {
                fail(WatchMessageError.INVALID_FIELD)
            }
            return WatchTrack(
                activity, startedAtMs, endedAtMs, status,
                trackedRoute(fields["route"]),
                fixesOf(fixes),
                pauses.map(::pause),
                distanceM, movingMs,
                optionalReal(fields, "kcal"),
                optionalWhole(fields["heartAvgBpm"])?.toInt(),
                matchTapsOf(fields["matchTaps"]),
            )
        }

        /** At most this many taps: the API's taps in a match
         * (MATCH_EVENTS_MAX) and the points of a long tennis match, each a
         * tap (part F6). */
        const val MAX_MATCH_TAPS = 2_000

        /** The taps of the file: none when the field is not there. */
        internal fun matchTapsOf(value: Any?): List<MatchTapRecord> {
            if (value == null) return emptyList()
            val list = value as? List<*>
            if (list == null || list.size > MAX_MATCH_TAPS) fail(WatchMessageError.INVALID_FIELD)
            return list.map { item ->
                val tap = item as? Map<*, *> ?: fail(WatchMessageError.INVALID_FIELD)
                val key = (tap["key"] as? String)?.takeIf { it.isNotEmpty() }
                val atMs = integer(tap["atMs"])?.takeIf { it >= 0 }
                if (key == null || atMs == null) fail(WatchMessageError.INVALID_FIELD)
                MatchTapRecord(WatchMessage.tapId(tap["id"]), key, atMs)
            }
        }

        fun fromJson(bytes: ByteArray): WatchTrack = decode(
            try {
                Json.parse(String(bytes, Charsets.UTF_8))
            } catch (_: JsonException) {
                fail(WatchMessageError.NOT_AN_OBJECT)
            },
        )

        private fun trackedRoute(value: Any?): TrackedRoute? {
            if (value == null) return null
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.INVALID_FIELD)
            val key = (fields["key"] as? String)?.takeIf { it.isNotEmpty() }
            val title = fields["title"] as? String
            val points = fields["points"] as? List<*>
            val walks = fields["walks"] as? List<*>
            if (key == null || title == null || points == null || walks == null) fail(WatchMessageError.INVALID_FIELD)
            val line = points.map { WatchRoute.point(it) }
            if (line.size < 2) fail(WatchMessageError.INVALID_FIELD)
            val word = when (val w = fields["word"]) {
                null -> null
                is String -> w
                else -> fail(WatchMessageError.INVALID_FIELD)
            }
            return TrackedRoute(key, title, line, WatchRoute.fitting(walks, line.size), word, optionalReal(fields, "similarity"))
        }

        private fun fixesOf(values: List<*>): List<TrackFixPoint> {
            var last = -1L
            return values.map { value ->
                val parts = value as? List<*>
                if (parts == null || parts.size != 5) fail(WatchMessageError.INVALID_FIELD)
                val lat = real(parts[0])
                val lon = real(parts[1])
                val timeMs = integer(parts[2])
                if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || timeMs == null || timeMs <= last) {
                    fail(WatchMessageError.INVALID_FIELD)
                }
                last = timeMs
                TrackFixPoint(LatLon(lat, lon), timeMs, optionalNumber(parts[3]), optionalNumber(parts[4]))
            }
        }

        private fun pause(value: Any?): TrackPause {
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.INVALID_FIELD)
            val fromMs = integer(fields["fromMs"])
            val toMs = integer(fields["toMs"])
            if (fromMs == null || toMs == null || toMs < fromMs) fail(WatchMessageError.INVALID_FIELD)
            return TrackPause(fromMs, toMs)
        }

        private fun optionalNumber(value: Any?): Double? {
            if (value == null) return null
            return real(value) ?: fail(WatchMessageError.INVALID_FIELD)
        }

        private fun optionalWhole(value: Any?): Long? {
            if (value == null) return null
            return integer(value) ?: fail(WatchMessageError.INVALID_FIELD)
        }
    }
}

/**
 * What the watch keeps of a workout while it runs: the fixes, the pauses
 * (the Apple Watch's TrackLog). A poor fix, one out of order, one during a
 * pause are left out.
 */
class TrackLog {
    private val fixList = ArrayList<TrackFixPoint>()
    private val pauseList = ArrayList<TrackPause>()

    val fixes: List<TrackFixPoint> get() = fixList
    val pauses: List<TrackPause> get() = pauseList
    var pausedSinceMs: Long? = null
        private set

    fun add(fix: TrackFixPoint) {
        if (pausedSinceMs != null) return
        val accuracy = fix.accuracyM
        if (accuracy != null && accuracy > Navigator.POOR_FIX_M) return
        val last = fixList.lastOrNull()
        if (last != null && fix.timeMs <= last.timeMs) return
        fixList.add(fix)
    }

    fun pause(atMs: Long) {
        if (pausedSinceMs == null) pausedSinceMs = atMs
    }

    fun resume(atMs: Long) {
        val since = pausedSinceMs ?: return
        pauseList.add(TrackPause(since, maxOf(since, atMs)))
        pausedSinceMs = null
    }

    /** The finished workout; a pause still going ends with it. */
    fun track(
        activity: String,
        startedAtMs: Long,
        endedAtMs: Long,
        status: WatchTrack.Status,
        route: WatchRoute?,
        distanceM: Double,
        movingMs: Long,
        kcal: Double?,
        heartAvgBpm: Int?,
    ): WatchTrack {
        val pauses = ArrayList(pauseList)
        pausedSinceMs?.let { pauses.add(TrackPause(it, maxOf(it, endedAtMs))) }
        return WatchTrack(
            activity, startedAtMs, endedAtMs, status, route?.let(::TrackedRoute),
            evenly(fixList, WatchTrack.MAX_FIXES), pauses, distanceM, movingMs, kcal, heartAvgBpm,
        )
    }

    companion object {
        /** At most `most` of `items`, evenly, the first and the last kept. */
        fun <T> evenly(items: List<T>, most: Int): List<T> {
            if (items.size <= most || most < 2) return items
            val step = (items.size - 1).toDouble() / (most - 1)
            return (0 until most).map { items[Math.round(it * step).toInt()] }
        }
    }
}

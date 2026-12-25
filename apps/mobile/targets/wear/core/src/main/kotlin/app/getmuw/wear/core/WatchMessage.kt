package app.getmuw.wear.core

/**
 * The version of the messages between the phone and the watch: the Apple
 * Watch's `watchProtocolVersion` (WatchMessage.swift, ADR-0314 A1). Every
 * message says its `v`; a side reads the versions up to its own and refuses
 * a newer one, since the watch app is not updated by an OTA. A later
 * version only adds fields: the ones a side does not know are left out.
 * The phone does not tell the two watches apart (ADR-0423).
 */
const val WATCH_PROTOCOL_VERSION = 1

/** Who sent a message. */
enum class WatchSide(val raw: String) {
    PHONE("phone"),
    WATCH("watch"),
    ;

    companion object {
        fun of(raw: Any?): WatchSide? = entries.firstOrNull { it.raw == raw }
    }
}

/** What either side asks of the workout. */
enum class WatchCommand(val raw: String) {
    START("start"),
    PAUSE("pause"),
    RESUME("resume"),
    END("end"),
    ;

    companion object {
        fun of(raw: Any?): WatchCommand? = entries.firstOrNull { it.raw == raw }
    }
}

/** The units the runner chose on the phone. */
enum class WatchUnits(val raw: String, val metres: Double) {
    KM("km", 1000.0),
    MI("mi", 1609.344),
    ;

    companion object {
        fun of(raw: Any?): WatchUnits? = entries.firstOrNull { it.raw == raw }
    }
}

/** Why a message was not read: the same codes as the phone's and the Apple
 * Watch's. */
enum class WatchMessageError(val raw: String) {
    NOT_AN_OBJECT("notAnObject"),
    UNSUPPORTED_VERSION("unsupportedVersion"),
    UNKNOWN_TYPE("unknownType"),
    INVALID_FIELD("invalidField"),
}

/** A message that was not read, with its code. */
class WatchMessageException(val error: WatchMessageError) : Exception(error.raw)

/**
 * A message between the phone and the watch: on Wear OS the bytes of a
 * JSON object, read with [Json]. Times are milliseconds since 1970,
 * distances metres.
 */
sealed class WatchMessage {
    /** A start says the sport: an activity of the app ("running"), which a
     * watch older than the phone may not know. */
    data class Start(val activity: String, val from: WatchSide, val at: Long) : WatchMessage()

    data class Command(val command: WatchCommand, val from: WatchSide, val at: Long) :
        WatchMessage()

    /** Where the workout of `from` is, sent at each change and now and then. */
    data class State(
        val phase: WorkoutPhase,
        val activity: String,
        val from: WatchSide,
        val at: Long,
        val movingMs: Long,
        val distanceM: Double,
    ) : WatchMessage()

    /** The heart rate the watch measures, beats per minute. */
    data class HeartRate(val bpm: Int, val at: Long) : WatchMessage()

    /** What the runner chose on the phone, for the watch to keep; the heart
     * rate zones when the phone has them. */
    data class Settings(val units: WatchUnits, val heartZones: HeartZones?, val at: Long) :
        WatchMessage()

    /** A route to follow on the watch alone, from «Send to watch» or among
     * the favorites. */
    data class Route(val route: WatchRoute, val favorite: Boolean, val at: Long) :
        WatchMessage()

    /** The keys of all the favorites: the others are let go of. */
    data class Routes(val favorites: List<String>, val at: Long) : WatchMessage()

    /** The match on the phone (TASK-552 part F3), for the wrist's buttons:
     * the phone sends it at each change. A type an older watch leaves out. */
    data class Match(val card: WatchMatchCard, val at: Long) : WatchMessage()

    /** A button pressed on the wrist: `id` names it once, `atMs` is when. */
    data class MatchTap(val id: String, val key: String, val atMs: Long, val at: Long) :
        WatchMessage()

    /** «Undo» on the wrist: the tap `id`, if it is still the last. */
    data class MatchUndo(val id: String, val at: Long) : WatchMessage()

    /** The message as an object of JSON values, for [Json.write]. */
    fun encoded(): Map<String, Any?> {
        val fields = LinkedHashMap<String, Any?>()
        fields["v"] = WATCH_PROTOCOL_VERSION.toLong()
        when (this) {
            is Start -> {
                fields["type"] = "command"
                fields["command"] = WatchCommand.START.raw
                fields["activity"] = activity
                fields["from"] = from.raw
                fields["at"] = at
            }
            is Command -> {
                fields["type"] = "command"
                fields["command"] = command.raw
                fields["from"] = from.raw
                fields["at"] = at
            }
            is State -> {
                fields["type"] = "state"
                fields["phase"] = phase.raw
                fields["activity"] = activity
                fields["from"] = from.raw
                fields["at"] = at
                fields["movingMs"] = movingMs
                fields["distanceM"] = distanceM
            }
            is HeartRate -> {
                fields["type"] = "heartRate"
                fields["bpm"] = bpm.toLong()
                fields["at"] = at
            }
            is Settings -> {
                fields["type"] = "settings"
                fields["units"] = units.raw
                if (heartZones != null) {
                    fields["heartZones"] = heartZones.limits.map { it.toLong() }
                }
                fields["at"] = at
            }
            is Route -> {
                fields["type"] = "route"
                fields["route"] = route.encoded()
                fields["favorite"] = favorite
                fields["at"] = at
            }
            is Routes -> {
                fields["type"] = "routes"
                fields["favorites"] = favorites
                fields["at"] = at
            }
            is Match -> {
                fields["type"] = "match"
                fields["sport"] = card.sport.raw
                fields["keys"] = card.keys
                fields["counts"] = card.counts.map { it.toLong() }
                fields["phase"] = card.phase.raw
                fields["period"] = card.period.toLong()
                fields["periodFromMs"] = card.periodFromMs
                fields["baseMinutes"] = card.baseMinutes.toLong()
                fields["scoreUs"] = card.scoreUs.toLong()
                fields["scoreThem"] = card.scoreThem.toLong()
                fields["games"] = card.games?.let { pairFields(it) }
                // Only with a phone that counts the points (part F6).
                card.points?.let { fields["points"] = pairFields(it) }
                fields["at"] = at
            }
            is MatchTap -> {
                fields["type"] = "matchTap"
                fields["id"] = id
                fields["key"] = key
                fields["atMs"] = atMs
                fields["at"] = at
            }
            is MatchUndo -> {
                fields["type"] = "matchUndo"
                fields["id"] = id
                fields["at"] = at
            }
        }
        return fields
    }

    /** The message as the bytes the Data Layer carries. */
    fun toJson(): ByteArray = Json.write(encoded()).toByteArray(Charsets.UTF_8)

    companion object {
        /** The message in `value`, an object of JSON values. */
        fun decode(value: Any?): WatchMessage {
            val fields = value as? Map<*, *> ?: fail(WatchMessageError.NOT_AN_OBJECT)
            val version = integer(fields["v"])
            if (version == null || version < 1) fail(WatchMessageError.INVALID_FIELD)
            if (version > WATCH_PROTOCOL_VERSION) fail(WatchMessageError.UNSUPPORTED_VERSION)
            val type = fields["type"] as? String ?: fail(WatchMessageError.INVALID_FIELD)
            return when (type) {
                "command" -> {
                    val from = side(fields["from"])
                    val at = time(fields["at"])
                    val command = WatchCommand.of(fields["command"])
                        ?: fail(WatchMessageError.INVALID_FIELD)
                    if (command == WatchCommand.START) {
                        Start(activity(fields["activity"]), from, at)
                    } else {
                        Command(command, from, at)
                    }
                }
                "state" -> {
                    val phase = (fields["phase"] as? String)?.let(WorkoutPhase::of)
                    val movingMs = integer(fields["movingMs"])
                    val distanceM = real(fields["distanceM"])
                    if (phase == null || movingMs == null || movingMs < 0 ||
                        distanceM == null || distanceM < 0
                    ) {
                        fail(WatchMessageError.INVALID_FIELD)
                    }
                    State(
                        phase, activity(fields["activity"]), side(fields["from"]),
                        time(fields["at"]), movingMs, distanceM,
                    )
                }
                "heartRate" -> {
                    val bpm = integer(fields["bpm"])
                    if (bpm == null || bpm <= 0 || bpm > 300) fail(WatchMessageError.INVALID_FIELD)
                    HeartRate(bpm.toInt(), time(fields["at"]))
                }
                "settings" -> {
                    val units = WatchUnits.of(fields["units"])
                        ?: fail(WatchMessageError.INVALID_FIELD)
                    Settings(units, heartZones(fields), time(fields["at"]))
                }
                "route" -> {
                    val favorite = fields["favorite"] as? Boolean
                        ?: fail(WatchMessageError.INVALID_FIELD)
                    Route(WatchRoute.decode(fields["route"]), favorite, time(fields["at"]))
                }
                "routes" -> {
                    val keys = fields["favorites"] as? List<*>
                        ?: fail(WatchMessageError.INVALID_FIELD)
                    val favorites = keys.map { key ->
                        (key as? String)?.takeIf { it.isNotEmpty() }
                            ?: fail(WatchMessageError.INVALID_FIELD)
                    }
                    Routes(favorites, time(fields["at"]))
                }
                "match" -> Match(matchCard(fields), time(fields["at"]))
                "matchTap" -> {
                    val key = (fields["key"] as? String)?.takeIf { it.isNotEmpty() }
                        ?: fail(WatchMessageError.INVALID_FIELD)
                    MatchTap(tapId(fields["id"]), key, time(fields["atMs"]), time(fields["at"]))
                }
                "matchUndo" -> MatchUndo(tapId(fields["id"]), time(fields["at"]))
                else -> fail(WatchMessageError.UNKNOWN_TYPE)
            }
        }

        /** The message in the bytes of a JSON object. */
        fun fromJson(bytes: ByteArray): WatchMessage {
            val value = try {
                Json.parse(String(bytes, Charsets.UTF_8))
            } catch (_: JsonException) {
                fail(WatchMessageError.NOT_AN_OBJECT)
            }
            return decode(value)
        }

        private fun time(value: Any?): Long {
            val at = integer(value)
            if (at == null || at < 0) fail(WatchMessageError.INVALID_FIELD)
            return at
        }

        private fun side(value: Any?): WatchSide =
            WatchSide.of(value) ?: fail(WatchMessageError.INVALID_FIELD)

        private fun activity(value: Any?): String =
            (value as? String)?.takeIf { it.isNotEmpty() } ?: fail(WatchMessageError.INVALID_FIELD)

        /** A count of the match: whole, from 0 to `most`. */
        private fun count(value: Any?, most: Int = WatchMatchCard.COUNT_MAX): Int {
            val count = integer(value)
            if (count == null || count < 0 || count > most) fail(WatchMessageError.INVALID_FIELD)
            return count.toInt()
        }

        internal fun tapId(value: Any?): String =
            (value as? String)?.takeIf { it.isNotEmpty() && it.length <= MatchTapRecord.ID_MAX }
                ?: fail(WatchMessageError.INVALID_FIELD)

        /** The card of a match message, with the phone's rules: one count for
         * each button, no button twice, the games there (null outside
         * tennis). The points may not be there: an older phone counts games
         * alone. */
        private fun matchCard(fields: Map<*, *>): WatchMatchCard {
            val sport = WatchMatchSport.of(fields["sport"])
            val phase = WatchMatchPhase.of(fields["phase"])
            val keyList = fields["keys"] as? List<*>
            val countList = fields["counts"] as? List<*>
            if (sport == null || phase == null || keyList == null || keyList.isEmpty() ||
                keyList.size > WatchMatchCard.KEYS_MAX || countList == null ||
                countList.size != keyList.size || !fields.containsKey("periodFromMs") ||
                !fields.containsKey("games")
            ) {
                fail(WatchMessageError.INVALID_FIELD)
            }
            val keys = keyList.map { key ->
                (key as? String)?.takeIf { it.isNotEmpty() } ?: fail(WatchMessageError.INVALID_FIELD)
            }
            if (keys.toSet().size != keys.size) fail(WatchMessageError.INVALID_FIELD)
            val periodFromMs = fields["periodFromMs"]?.let { time(it) }
            return WatchMatchCard(
                sport, keys, countList.map { count(it) }, phase,
                count(fields["period"], most = 99), periodFromMs,
                count(fields["baseMinutes"]), count(fields["scoreUs"]), count(fields["scoreThem"]),
                pair(fields["games"]), pair(fields["points"]),
            )
        }

        /** A count for each side; null when the field is null or not there. */
        private fun pair(value: Any?): MatchPair? = when (value) {
            null -> null
            is Map<*, *> -> MatchPair(count(value["us"]), count(value["them"]))
            else -> fail(WatchMessageError.INVALID_FIELD)
        }

        private fun pairFields(pair: MatchPair): Map<String, Any?> =
            linkedMapOf("us" to pair.us.toLong(), "them" to pair.them.toLong())

        /** The zones of a settings message: none when the field is not there,
         * and six whole limits in order when it is. */
        private fun heartZones(fields: Map<*, *>): HeartZones? {
            if (!fields.containsKey("heartZones")) return null
            val list = fields["heartZones"] as? List<*> ?: fail(WatchMessageError.INVALID_FIELD)
            val limits = list.map { (integer(it) ?: fail(WatchMessageError.INVALID_FIELD)).toInt() }
            return HeartZones.of(limits) ?: fail(WatchMessageError.INVALID_FIELD)
        }
    }
}

internal fun fail(error: WatchMessageError): Nothing = throw WatchMessageException(error)

/** A finite number; a JSON true is not one. */
internal fun real(value: Any?): Double? {
    if (value !is Number) return null
    val real = value.toDouble()
    return if (real.isFinite()) real else null
}

/** A whole number, also when written as 12.0, as the phone's
 * Number.isInteger reads it. */
internal fun integer(value: Any?): Long? {
    if (value is Long || value is Int) {
        val whole = (value as Number).toLong()
        return if (Math.abs(whole) < MAX_SAFE) whole else null
    }
    val real = real(value) ?: return null
    if (Math.rint(real) != real || Math.abs(real) >= MAX_SAFE.toDouble()) return null
    return real.toLong()
}

/** 2^53: past it a JavaScript number is not exact. */
private const val MAX_SAFE = 9_007_199_254_740_992L

/** A number or JSON null; anything else is refused. A missing field is none. */
internal fun optionalReal(fields: Map<*, *>, key: String): Double? {
    val value = fields[key] ?: return null
    return real(value) ?: fail(WatchMessageError.INVALID_FIELD)
}

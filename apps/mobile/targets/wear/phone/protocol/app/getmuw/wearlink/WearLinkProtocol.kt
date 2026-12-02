package app.getmuw.wearlink

/**
 * The Data Layer between MuW on the phone and MuW on a Wear OS watch
 * (TASK-527 part A3, ADR-0423): the same messages as the Apple Watch's
 * WatchConnectivity (ADR-0314 A1), as the bytes of a JSON object, on these
 * paths. Compiled into both: the phone's module (targets/wear/phone) and
 * the watch app (targets/wear/app), so the two cannot drift.
 */
object WearLinkProtocol {
    /** What the watch app declares (res/values/wear.xml): the phone finds it by it. */
    const val WATCH_CAPABILITY = "muw_wear"

    /** What the phone app declares: the watch finds it by it. */
    const val PHONE_CAPABILITY = "muw_phone"

    /** A message now, while the other side's app is open (sendMessage). */
    const val MESSAGE = "/muw/message"

    /** The reply to a message that waits for one: REPLY + its id. */
    const val REPLY = "/muw/reply/"

    /** The watch's state, kept for a phone that was away (application context). */
    const val CONTEXT = "/muw/context"

    /** Kept and delivered later, also with the app closed (transferUserInfo):
     * USER_INFO + a unique part, deleted by the side that reads it. */
    const val USER_INFO = "/muw/userinfo/"

    /** A file from the watch (a finished workout, part B3): FILE + its id,
     * a data item with the bytes as an asset and the metadata as JSON;
     * deleted by the phone once kept. */
    const val FILE = "/muw/file/"

    /** The asset of a file item. */
    const val FILE_ASSET = "file"

    /** The metadata of a file item, JSON: {"type": "track", "v": 1}. */
    const val FILE_METADATA = "metadata"

    /** The field of a data item that holds the JSON. */
    const val JSON_KEY = "json"

    /** The field of a data item with when it was put, milliseconds. */
    const val TIME_KEY = "at"

    /** The id of a reply path; null when it is not one. */
    fun replyId(path: String): String? = path.removePrefix(REPLY).takeIf { path.startsWith(REPLY) && it.isNotEmpty() }

    /** The id of a file path; null when it is not one. */
    fun fileId(path: String): String? = path.removePrefix(FILE).takeIf { path.startsWith(FILE) && it.isNotEmpty() && '/' !in it }

    /** Whether a data item path is a user info. */
    fun isUserInfo(path: String): Boolean = path.startsWith(USER_INFO) && path.length > USER_INFO.length
}

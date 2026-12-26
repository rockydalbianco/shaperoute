package app.getmuw.wear.core

/**
 * The sports whose match the wrist shows (TASK-552 part F3, ADR-0436): the
 * Apple Watch's WatchMatchSport (MatchPad.swift) and the phone's
 * WATCH_MATCH_SPORTS (src/watch/watchMessages.ts).
 */
enum class WatchMatchSport(val raw: String) {
    FOOTBALL("football"),
    FUTSAL("futsal"),
    BASKETBALL("basketball"),
    TENNIS("tennis"),
    PADEL("padel"),

    /** A round of golf: its hole is the card's period. */
    GOLF("golf"),
    ;

    /** The buttons, in the order the wrist shows them: the phone's, as the
     * API names the taps, and «us» and «them» for a point of tennis or padel. */
    val keys: List<String>
        get() = when (this) {
            FOOTBALL, FUTSAL -> listOf("goal", "assist", "yellow", "red")
            BASKETBALL -> listOf("two", "three", "free_throw", "rebound", "assist", "foul")
            TENNIS, PADEL -> listOf("us", "them", "ace", "double_fault", "winner", "error")
            GOLF -> listOf("stroke", "putt", "fairway_hit", "fairway_missed", "next_hole", "previous_hole")
        }

    /** The most sets of tennis and padel, the phone's COURT_RULES; null for
     * a sport without sets. */
    val setsMost: Int?
        get() = when (this) {
            TENNIS -> 5
            PADEL -> 3
            FOOTBALL, FUTSAL, BASKETBALL, GOLF -> null
        }

    companion object {
        /** The sport of an activity of the app; null for one without a match. */
        fun of(raw: Any?): WatchMatchSport? = entries.firstOrNull { it.raw == raw }
    }
}

/** Where the match is: before its first period, in one, between two, over. */
enum class WatchMatchPhase(val raw: String) {
    BEFORE("before"),
    PERIOD("period"),
    BREAK("break"),
    OVER("over"),
    ;

    companion object {
        fun of(raw: Any?): WatchMatchPhase? = entries.firstOrNull { it.raw == raw }
    }
}

/**
 * What the phone says of the match it records: the wrist writes its own
 * texts from it. The phone's WatchMatchCard, field for field.
 */
data class WatchMatchCard(
    val sport: WatchMatchSport,
    val keys: List<String>,
    val counts: List<Int>,
    val phase: WatchMatchPhase,
    /** The period on, or the last one ended; 0 before the first. */
    val period: Int,
    /** When the period on began, on the phone's clock; null outside one. */
    val periodFromMs: Long?,
    /** The minutes before the period on (football's second half). */
    val baseMinutes: Int,
    val scoreUs: Int,
    val scoreThem: Int,
    /** Tennis and padel: the games of the set on; null otherwise. */
    val games: MatchPair?,
    /** Tennis and padel (part F6): the points of the game on, counted one by
     * one. Null from a phone that counts games alone, and in other sports. */
    val points: MatchPair? = null,
) {
    /** The count of `key`; 0 for a button the card does not have. */
    fun count(key: String): Int {
        val index = keys.indexOf(key)
        return if (index < 0) 0 else counts[index]
    }

    companion object {
        const val KEYS_MAX = 12
        const val COUNT_MAX = 999
    }
}

/** A tap on the wrist, kept for the phone: also in the workout's file, when
 * the workout was the watch's alone (part F1b). */
data class MatchTapRecord(val id: String, val key: String, val atMs: Long) {
    companion object {
        const val ID_MAX = 64
    }
}

/**
 * The match's buttons on the wrist (TASK-552 part F3; the user's choices of
 * 2026-12-16), as the Apple Watch's MatchPad. The phone keeps the match when
 * it records it: each tap goes to it, and its card puts the wrist right.
 * Without the phone, the wrist counts on its own and the taps go with the
 * workout's file. A tap counts at once on the wrist, and «Undo» takes back
 * the wrist's last one. In tennis and padel «us» and «them» are points (part
 * F6), and the score closes its games and sets on its own. Pure: the app
 * sends what it returns.
 */
class MatchPad(val sport: WatchMatchSport, val startedAtMs: Long) {
    /** The phone's last card; null while it sent none. */
    var card: WatchMatchCard? = null
        private set

    private var countOf: MutableMap<String, Int> = sport.keys.associateWith { 0 }.toMutableMap()
    private val tapList = ArrayList<MatchTapRecord>()

    /** Every tap of the wrist, for the workout's file. */
    val taps: List<MatchTapRecord> get() = tapList

    /** The last tap, while «Undo» may take it back. */
    var last: MatchTapRecord? = null
        private set

    /** The tap whose text shows now. */
    var flash: MatchTapRecord? = null
        private set

    /** Golf: the hole being played, the card's period, or moved on the wrist
     * without the phone. 1 in the other sports. */
    var hole = 1
        private set

    /** Tennis and padel: the score by points, the phone's or, without it, the
     * wrist's own. Null in the other sports, and with a phone that counts
     * games alone: «us» and «them» are then games, in the counts. */
    var score: TennisScore? = TennisScore.of(sport)
        private set

    /** The score before the wrist's last point, which «Undo» shows again;
     * null when the phone's match went on without it. */
    private var scoreBefore: TennisScore? = null

    /** The buttons: the phone's, else the sport's own. */
    val keys: List<String> get() = card?.keys ?: sport.keys

    fun count(key: String): Int = countOf[key] ?: 0

    /** The phone's card: its counts are the match's. */
    fun apply(card: WatchMatchCard) {
        if (card.sport != sport) return
        this.card = card
        if (sport == WatchMatchSport.GOLF) hole = maxOf(1, card.period)
        val counts = LinkedHashMap<String, Int>()
        card.keys.zip(card.counts).forEach { (key, count) -> counts.putIfAbsent(key, count) }
        countOf = counts
        score = TennisScore.of(card)
        forgetScoreBefore()
    }

    /** The phone's score has the wrist's last point, or does not have it yet;
     * any other came after it (a point given on the phone), and «Undo» leaves
     * the score to the phone's next card. */
    private fun forgetScoreBefore() {
        val before = scoreBefore ?: return
        val side = last?.let { TennisSide.of(it.key) }
        if (side == null || (score != before && score != before.withPoint(side))) scoreBefore = null
    }

    /** A button pressed at `atMs`: counted on the wrist, kept, and the
     * message for the phone. Null for a button the match does not have, and
     * for a point once the match is over. */
    fun tap(key: String, id: String, atMs: Long): WatchMessage? {
        if (key !in keys || id.isEmpty() || id.length > MatchTapRecord.ID_MAX) return null
        val before = score
        val side = if (before == null) null else TennisSide.of(key)
        if (side != null && before?.isOver == true) return null
        val record = MatchTapRecord(id, key, atMs)
        tapList.add(record)
        // A point has no text of its own: the score shows it at once.
        flash = if (side == null) record else null
        scoreBefore = null
        if (side != null) {
            scoreBefore = before
            score = before?.withPoint(side)
            countGames()
            last = record
        } else if (sport == WatchMatchSport.GOLF && key in GOLF_MOVES) {
            // Another hole: its counts begin at nothing, and «Undo» waits for
            // the next tap, as on the phone (watchMatch.ts).
            hole = (hole + if (key == "next_hole") 1 else -1).coerceIn(1, GOLF_HOLES_MAX)
            countOf = keys.associateWith { 0 }.toMutableMap()
            last = null
        } else {
            if (sport == WatchMatchSport.GOLF && (key == "fairway_hit" || key == "fairway_missed")) {
                // One or the other: the fairway was hit, or missed.
                countOf["fairway_hit"] = 0
                countOf["fairway_missed"] = 0
            }
            countOf[key] = count(key) + 1
            last = record
        }
        return WatchMessage.MatchTap(id, key, atMs, atMs)
    }

    /** «Undo»: the wrist's last tap taken back, and the message for the
     * phone. Null when there is none to take back. */
    fun undo(atMs: Long): WatchMessage? {
        val record = last ?: return null
        if (score != null && TennisSide.of(record.key) != null) {
            // Back to the score before, also when the point had closed a game
            // or a set.
            score = scoreBefore ?: score
            countGames()
        } else {
            countOf[record.key] = maxOf(0, count(record.key) - 1)
        }
        val index = tapList.lastIndexOf(record)
        if (index >= 0) tapList.removeAt(index)
        last = null
        scoreBefore = null
        if (flash == record) flash = null
        return WatchMessage.MatchUndo(record.id, atMs)
    }

    /** The counts of «us» and «them» are the games, as on the phone's card. */
    private fun countGames() {
        val games = score?.games ?: return
        for (side in TennisSide.entries) countOf[side.raw] = games[side]
    }

    /** The tap whose text shows at `nowMs`, for about a second. */
    fun flashing(nowMs: Long): MatchTapRecord? {
        val flash = flash ?: return null
        return if (nowMs >= flash.atMs && nowMs - flash.atMs < FLASH_MS) flash else null
    }

    /** The minute shown with a tap at `atMs`, «23'»: in the phone's period
     * on, counted as the phone counts it; null outside one. Without the
     * phone, the minutes since the workout began. */
    fun minute(atMs: Long): Int? {
        val card = card ?: return if (atMs < startedAtMs) null else ((atMs - startedAtMs) / 60_000).toInt() + 1
        val from = card.periodFromMs
        if (card.phase != WatchMatchPhase.PERIOD || from == null || atMs < from) return null
        return card.baseMinutes + ((atMs - from) / 60_000).toInt() + 1
    }

    companion object {
        /** How long the tap's text shows, the user's choice: about a second. */
        const val FLASH_MS = 1_000L

        /** Golf's buttons that move from hole to hole, and the most holes. */
        val GOLF_MOVES = listOf("next_hole", "previous_hole")
        const val GOLF_HOLES_MAX = 18
    }
}

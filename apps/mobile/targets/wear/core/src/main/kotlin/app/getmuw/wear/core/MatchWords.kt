package app.getmuw.wear.core

/**
 * The words of the match on the wrist (TASK-552 part F3), the Apple Watch's
 * MatchWords (MatchView.swift) one by one: the phone's words (MatchLive.tsx,
 * basketText.ts, tennisText.ts, GolfLive.tsx), in the watch's language
 * through `tr`, from the Apple Watch's Localizable.strings.
 */
object MatchWords {
    /** Golf's two buttons from hole to hole, and its two of the fairway. */
    private val GOLF_MOVES = listOf("previous_hole", "next_hole")
    private val GOLF_FAIRWAY = listOf("fairway_hit", "fairway_missed")

    fun label(key: String): String = when (key) {
        "goal" -> "Goal"
        "assist" -> "Assist"
        "yellow" -> "Yellow card"
        "red" -> "Red card"
        "two" -> "2 points"
        "three" -> "3 points"
        "free_throw" -> "Free throw"
        "rebound" -> "Rebound"
        "foul" -> "Foul"
        "us" -> "Us"
        "them" -> "Them"
        "ace" -> "Ace"
        "double_fault" -> "Double fault"
        "winner" -> "Winning shot"
        "error" -> "Error"
        "stroke" -> "Stroke"
        "putt" -> "Putt"
        "fairway_hit" -> "Fairway hit"
        "fairway_missed" -> "Fairway missed"
        "previous_hole" -> "Previous hole"
        "next_hole" -> "Next hole"
        else -> key
    }

    /** The buttons in the order shown: golf's «‹» on the left and «›» on
     * the right, as on the phone; the others as the match gives them. By
     * points, «Us» and «Them» are the two halves of the score instead. */
    fun shownKeys(pad: MatchPad): List<String> {
        if (pad.score != null) return pad.keys.filter { TennisSide.of(it) == null }
        val keys = pad.keys.toMutableList()
        val next = keys.indexOf("next_hole")
        val previous = keys.indexOf("previous_hole")
        if (pad.sport == WatchMatchSport.GOLF && next >= 0 && previous >= 0 && next < previous) {
            keys[next] = "previous_hole"
            keys[previous] = "next_hole"
        }
        return keys
    }

    /** A button with a count: all but golf's moves and its fairway. */
    fun isCounted(key: String): Boolean = key !in GOLF_MOVES && key !in GOLF_FAIRWAY

    /** The fairway marked: hit, or missed. */
    fun isMarked(key: String, count: Int): Boolean = key in GOLF_FAIRWAY && count > 0

    /** No hole before the first, none after the last. */
    fun isOff(key: String, pad: MatchPad): Boolean {
        if (pad.sport != WatchMatchSport.GOLF) return false
        return (key == "previous_hole" && pad.hole <= 1) ||
            (key == "next_hole" && pad.hole >= MatchPad.GOLF_HOLES_MAX)
    }

    /** What a button shows above its word: its sign and its count; the
     * phone's arrows from hole to hole; the fairway marked or not. */
    fun mark(key: String, count: Int): String = when (key) {
        "previous_hole" -> "‹"
        "next_hole" -> "›"
        "fairway_hit", "fairway_missed" -> if (count > 0) "●" else "○"
        else -> sign(key).let { if (it.isEmpty()) "$count" else "$it $count" }
    }

    /** «Set 2». */
    fun set(number: Int, tr: (String) -> String): String = numbered("Set {number}", number, tr)

    /** «Hole 3». */
    fun hole(number: Int, tr: (String) -> String): String = numbered("Hole {number}", maxOf(1, number), tr)

    /** The phone's signs on the buttons. */
    fun sign(key: String): String = when (key) {
        "goal" -> "⚽"
        "assist" -> "🤝"
        "yellow" -> "🟨"
        "red" -> "🟥"
        "two" -> "🏀"
        "three" -> "🎯"
        "free_throw" -> "☝️"
        "rebound" -> "🙌"
        "foul" -> "✋"
        "ace" -> "🎯"
        "double_fault" -> "2️⃣"
        "winner" -> "⚡"
        "error" -> "🤦"
        else -> ""
    }

    /** «2nd half», «Q3», «Set 2», «Half-time». */
    fun period(card: WatchMatchCard, tr: (String) -> String): String = when (card.sport) {
        WatchMatchSport.FOOTBALL, WatchMatchSport.FUTSAL -> when (card.phase) {
            WatchMatchPhase.BEFORE -> ""
            WatchMatchPhase.BREAK -> tr("Half-time")
            WatchMatchPhase.PERIOD, WatchMatchPhase.OVER -> tr(if (card.period >= 2) "2nd half" else "1st half")
        }
        WatchMatchSport.BASKETBALL -> if (card.period == 0) "" else numbered("Q{number}", card.period, tr)
        WatchMatchSport.TENNIS, WatchMatchSport.PADEL ->
            if (card.period == 0) "" else set(card.period, tr)
        WatchMatchSport.GOLF -> hole(card.period, tr)
    }

    /** «⚽ Goal 23'», or the tap alone outside a period. Golf has no minute,
     * and a move shows the hole it went to. */
    fun tapText(tap: MatchTapRecord, pad: MatchPad, tr: (String) -> String): String {
        if (pad.sport == WatchMatchSport.GOLF) {
            return if (tap.key in GOLF_MOVES) hole(pad.hole, tr) else tr(label(tap.key))
        }
        val words = "${sign(tap.key)} ${tr(label(tap.key))}"
        val minute = pad.minute(tap.atMs) ?: return words
        return "$words $minute'"
    }

    /** By points, large above them: the games of the set on, or the sets won
     * once the match is over. */
    fun big(score: TennisScore): String = sides(if (score.isOver) score.sets else score.games)

    /** «Set 2 · 1–0», «Set 1 · Tie-break»: the sets from the second on; null
     * once the match is over, when they are above. */
    fun line(score: TennisScore, tr: (String) -> String): String? {
        if (score.isOver) return null
        return listOfNotNull(
            set(score.setNumber, tr),
            if (score.isTieBreak) tr("Tie-break") else null,
            if (score.sets != MatchPair.ZERO) sides(score.sets) else null,
        ).joinToString(" · ")
    }

    /** «30», «Advantage», or the count of the tie-break. */
    fun point(point: TennisPoint?, tr: (String) -> String): String = when (point) {
        is TennisPoint.Number -> point.value.toString()
        TennisPoint.Advantage -> tr("Advantage")
        null -> WatchFormat.NO_NUMBER
    }

    /** «Us: 30, Them: 15. Set 2: 4–3», or the sets once the match is over. */
    fun spoken(score: TennisScore, tr: (String) -> String): String {
        if (score.isOver) return big(score)
        val points = TennisSide.entries.joinToString(", ") { side(it, score, tr) }
        return "$points. ${set(score.setNumber, tr)}: ${big(score)}"
    }

    /** «Us: 30». */
    fun side(side: TennisSide, score: TennisScore, tr: (String) -> String): String =
        "${tr(label(side.raw))}: ${point(score.point(side), tr)}"

    private fun sides(pair: MatchPair): String = "${pair.us}–${pair.them}"

    private fun numbered(text: String, number: Int, tr: (String) -> String): String =
        tr(text).replace("{number}", number.toString())
}

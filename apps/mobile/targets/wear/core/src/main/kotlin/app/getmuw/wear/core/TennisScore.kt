package app.getmuw.wear.core

/** A side of a match of tennis or padel, named as its button. */
enum class TennisSide(val raw: String) {
    US("us"),
    THEM("them"),
    ;

    val other: TennisSide get() = if (this == US) THEM else US

    companion object {
        /** The side of a button; null for a button that gives no point. */
        fun of(key: String): TennisSide? = entries.firstOrNull { it.raw == key }
    }
}

/** A number for each side, in tennis and padel: the games of the set on, the
 * points of the game on, the sets won. */
data class MatchPair(val us: Int, val them: Int) {
    operator fun get(side: TennisSide): Int = if (side == TennisSide.US) us else them

    /** One more to `side`. */
    fun plusOne(side: TennisSide): MatchPair =
        if (side == TennisSide.US) copy(us = us + 1) else copy(them = them + 1)

    companion object {
        val ZERO = MatchPair(0, 0)
    }
}

/** How the points of a side are said: a number (0, 15, 30, 40, or the count
 * in the tie-break), or the advantage. */
sealed interface TennisPoint {
    data class Number(val value: Int) : TennisPoint

    data object Advantage : TennisPoint
}

/**
 * The score of tennis and padel on the wrist (TASK-552 part F6, the user's
 * «Sì, a punti» of 2026-12-25), the Apple Watch's TennisScore: a touch is a
 * point, and the games and the sets close on their own. The rules are the
 * phone's, one by one (src/match/tennisState.ts): 15, 30, 40 and the
 * advantage, two ahead; at 6-6 the tie-break to 7, two ahead; a set at 6
 * with two ahead, or at 7. So a match counted on the wrist has the same sets
 * and games when the phone plays its touches again: all three are tested on
 * Fixtures/match-points.json. Pure: a point gives a new score.
 */
data class TennisScore(
    /** The most sets of the sport. */
    val setsMost: Int,
    /** The sets each side won. */
    val sets: MatchPair = MatchPair.ZERO,
    /** The set on, from 1, or the last one once the match is over. */
    val setNumber: Int = 1,
    /** The games of the set on. */
    val games: MatchPair = MatchPair.ZERO,
    /** The points of the game on, counted one by one (0, 1, 2, 3 are 0, 15,
     * 30 and 40); past 40 all they go on. */
    val points: MatchPair = MatchPair.ZERO,
    /** Whether the last set closed, or the phone's recording ended. */
    val isOver: Boolean = false,
) {
    /** Whether the game on is the tie-break: 6-6 in the set. */
    val isTieBreak: Boolean get() = !isOver && games == MatchPair(SET_GAMES, SET_GAMES)

    /** The points of `side`, as they are said; null once the match is over. */
    fun point(side: TennisSide): TennisPoint? {
        if (isOver) return null
        val mine = points[side]
        return when {
            isTieBreak -> TennisPoint.Number(mine)
            mine >= GAME_POINTS && mine > points[side.other] -> TennisPoint.Advantage
            else -> TennisPoint.Number(if (mine < 3) mine * 15 else 40)
        }
    }

    /** With a point to `side`: the one that wins the game gives it, and the
     * game may close the set. The same score once the match is over. */
    fun withPoint(side: TennisSide): TennisScore {
        if (isOver) return this
        val needed = if (isTieBreak) TIE_BREAK_POINTS else GAME_POINTS
        val next = points.plusOne(side)
        return if (next[side] >= needed && next[side] - next[side.other] >= 2) withGame(side) else copy(points = next)
    }

    private fun withGame(side: TennisSide): TennisScore {
        val next = games.plusOne(side)
        val most = next[side]
        if (most < SET_GAMES_MOST && (most < SET_GAMES || most - next[side.other] < 2)) {
            return copy(games = next, points = MatchPair.ZERO)
        }
        // The set is over: the next begins, up to the sets of the sport.
        val last = setNumber >= setsMost
        return copy(
            sets = sets.plusOne(side), setNumber = if (last) setNumber else setNumber + 1,
            games = MatchPair.ZERO, points = MatchPair.ZERO, isOver = last,
        )
    }

    companion object {
        /** A set closes at this many games with two ahead… */
        const val SET_GAMES = 6

        /** …or at this many in any case (7-5, 7-6 after the tie-break). */
        const val SET_GAMES_MOST = 7

        /** A game is won at this many points (0, 15, 30, 40, game)… */
        const val GAME_POINTS = 4

        /** …the tie-break at this many, both with two ahead. */
        const val TIE_BREAK_POINTS = 7

        /** A match just begun, in its first set; null for a sport without
         * sets. */
        fun of(sport: WatchMatchSport): TennisScore? = sport.setsMost?.let { TennisScore(it) }

        /** The score the phone's card says. Null for a sport without sets,
         * and for a phone that counts games alone (before part F6): its card
         * has no points, and the wrist shows its games. */
        fun of(card: WatchMatchCard): TennisScore? {
            val setsMost = card.sport.setsMost ?: return null
            val points = card.points ?: return null
            return TennisScore(
                setsMost, MatchPair(card.scoreUs, card.scoreThem), maxOf(1, card.period),
                card.games ?: MatchPair.ZERO, points, card.phase == WatchMatchPhase.OVER,
            )
        }
    }
}

package app.getmuw.wear.core

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The words of the match on the wrist (TASK-552 part F3), from the Apple
 * Watch's Localizable.strings: none of them is new. */
class MatchWordsTest {
    private val watchDir = File(System.getProperty("watchDir"))
    private val english: (String) -> String = { it }

    private fun texts(language: String) =
        Texts.of(File(watchDir, "$language.lproj/Localizable.strings").readText())

    @Test
    fun everyWordHasItsTextInEveryLanguage() {
        val words = WatchMatchSport.entries.flatMap { it.keys }.map(MatchWords::label).toSet() +
            setOf("Undo", "Half-time", "1st half", "2nd half", "Q{number}", "Set {number}", "Hole {number}") +
            setOf("Advantage", "Tie-break")
        for (language in Texts.LANGUAGES) {
            val table = Texts.parse(File(watchDir, "$language.lproj/Localizable.strings").readText())
            for (word in words) assertTrue(word in table.keys, "$word in $language")
        }
    }

    @Test
    fun theTapSaysItsMinute() {
        val pad = MatchPad(WatchMatchSport.FOOTBALL, 0)
        pad.tap("goal", "a", 22 * 60_000L)
        assertEquals("⚽ Goal 23'", MatchWords.tapText(pad.taps[0], pad, english))
        assertEquals("⚽ Gol 23'", MatchWords.tapText(pad.taps[0], pad, texts("it")::tr))
    }

    @Test
    fun thePeriodIsThePhones() {
        fun card(sport: WatchMatchSport, phase: WatchMatchPhase, period: Int) =
            WatchMatchCard(sport, sport.keys, sport.keys.map { 0 }, phase, period, null, 0, 0, 0, null)
        assertEquals("2nd half", MatchWords.period(card(WatchMatchSport.FOOTBALL, WatchMatchPhase.PERIOD, 2), english))
        assertEquals("Half-time", MatchWords.period(card(WatchMatchSport.FUTSAL, WatchMatchPhase.BREAK, 1), english))
        assertEquals("", MatchWords.period(card(WatchMatchSport.FOOTBALL, WatchMatchPhase.BEFORE, 0), english))
        assertEquals("Q3", MatchWords.period(card(WatchMatchSport.BASKETBALL, WatchMatchPhase.PERIOD, 3), english))
        assertEquals("Set 2", MatchWords.period(card(WatchMatchSport.PADEL, WatchMatchPhase.PERIOD, 2), english))
        assertEquals("Buca 4", MatchWords.period(card(WatchMatchSport.GOLF, WatchMatchPhase.PERIOD, 4), texts("it")::tr))
    }

    /** Tennis and padel by points (part F6), in the phone's words. */
    @Test
    fun theScoreByPointsHasThePhonesWords() {
        val four = listOf("ace", "double_fault", "winner", "error")
        assertEquals(four, MatchWords.shownKeys(MatchPad(WatchMatchSport.TENNIS, 0)))
        val score = TennisScore(
            5, sets = MatchPair(1, 0), setNumber = 2, games = MatchPair(4, 3), points = MatchPair(4, 3),
        )
        assertEquals("4–3", MatchWords.big(score))
        assertEquals("Set 2 · 1–0", MatchWords.line(score, english))
        assertEquals("Us: Advantage, Them: 40. Set 2: 4–3", MatchWords.spoken(score, english))
        assertEquals("Vantaggio", MatchWords.point(score.point(TennisSide.US), texts("it")::tr))
        val tieBreak = TennisScore(3, games = MatchPair(6, 6), points = MatchPair(5, 4))
        assertEquals("Set 1 · Tie-break", MatchWords.line(tieBreak, english))
        assertEquals("Them: 4", MatchWords.side(TennisSide.THEM, tieBreak, english))
        val over = TennisScore(3, sets = MatchPair(2, 1), setNumber = 3, isOver = true)
        assertEquals("2–1", MatchWords.big(over))
        assertNull(MatchWords.line(over, english))
        assertEquals("Us: –", MatchWords.side(TennisSide.US, over, english))
        assertEquals("2–1", MatchWords.spoken(over, english))
    }

    @Test
    fun golfHasItsArrowsItsFairwayAndNoHoleOutOfTheRound() {
        val pad = MatchPad(WatchMatchSport.GOLF, 0)
        val keys = MatchWords.shownKeys(pad)
        assertTrue(keys.indexOf("previous_hole") < keys.indexOf("next_hole"))
        assertEquals("‹", MatchWords.mark("previous_hole", 0))
        assertEquals("○", MatchWords.mark("fairway_hit", 0))
        assertEquals("●", MatchWords.mark("fairway_hit", 1))
        assertEquals("⚽ 2", MatchWords.mark("goal", 2))
        assertEquals("3", MatchWords.mark("stroke", 3))
        assertTrue(MatchWords.isOff("previous_hole", pad))
        assertTrue(!MatchWords.isOff("next_hole", pad))
        assertTrue(!MatchWords.isCounted("fairway_missed") && MatchWords.isCounted("putt"))
        pad.tap("next_hole", "a", 5)
        assertEquals("Hole 2", MatchWords.tapText(pad.taps[0], pad, english))
    }
}

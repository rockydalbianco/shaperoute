package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Tennis and padel by points on the wrist (TASK-552 part F6), as the Apple
 * Watch's TennisScoreTests.swift: the touches and the scores of
 * Fixtures/match-points.json, which the phone's jest plays too
 * (src/watch/watchMatchPoints.test.ts), so that both wrists and the phone
 * count alike. A step is a button, how many times it is touched, and the
 * score after: the sets won, the set on, its games, the points («1-0 2 4-3
 * 40-30»; A is the advantage), or «over». */
class TennisScoreTest {
    private val fixtures = fixture("match-points.json") as Map<*, *>

    private fun said(score: TennisScore?): String {
        if (score == null) return "no score"
        val sets = "${score.sets.us}-${score.sets.them} ${score.setNumber}"
        if (score.isOver) return "$sets over"
        val points = TennisSide.entries.joinToString("-") { side ->
            when (val point = score.point(side)) {
                is TennisPoint.Number -> point.value.toString()
                TennisPoint.Advantage -> "A"
                null -> "–"
            }
        }
        return "$sets ${score.games.us}-${score.games.them} $points"
    }

    /** The card the phone sends of a match with this score. */
    private fun card(sport: WatchMatchSport, score: TennisScore) = WatchMatchCard(
        sport, sport.keys, listOf(score.games.us, score.games.them, 0, 0, 0, 0),
        if (score.isOver) WatchMatchPhase.OVER else WatchMatchPhase.PERIOD, score.setNumber, null, 0,
        score.sets.us, score.sets.them, if (score.isOver) null else score.games, score.points,
    )

    private class Step(val key: String, val times: Int, val score: String)

    /** Every match of the fixture, with its steps. */
    private fun eachMatch(play: (name: String, sport: WatchMatchSport, steps: List<Step>) -> Unit) {
        val matches = cases(fixtures["matches"])
        assertTrue(matches.isNotEmpty())
        for (entry in matches) {
            val name = "${entry["name"]}"
            val sport = assertNotNull(WatchMatchSport.of(entry["sport"]), name)
            val steps = (entry["steps"] as List<*>).map { step ->
                val (key, times, score) = step as List<*>
                Step(key as String, (times as Number).toInt(), score as String)
            }
            play(name, sport, steps)
        }
    }

    @Test
    fun theWristAloneCountsAsThePhone() {
        eachMatch { name, sport, steps ->
            val pad = MatchPad(sport, 0)
            var at = 0L
            steps.forEachIndexed { index, step ->
                repeat(step.times) {
                    at += 1_000
                    if (step.key == "undo") pad.undo(at) else pad.tap(step.key, "t$at", at)
                }
                assertEquals(step.score, said(pad.score), "$name, step ${index + 1}")
            }
        }
    }

    @Test
    fun thePhonesCardsLeaveTheSameScore() {
        eachMatch { name, sport, steps ->
            val pad = MatchPad(sport, 0)
            // The phone's own count of the messages the wrist sends.
            val phone = MatchPad(sport, 0)
            var at = 0L
            steps.forEachIndexed { index, step ->
                val where = "$name, step ${index + 1}"
                repeat(step.times) {
                    at += 1_000
                    val message = if (step.key == "undo") pad.undo(at) else pad.tap(step.key, "t$at", at)
                    when (message) {
                        is WatchMessage.MatchTap -> phone.tap(message.key, message.id, message.atMs)
                        is WatchMessage.MatchUndo -> phone.undo(at)
                        else -> Unit
                    }
                    // At once on the wrist, before the phone answers…
                    assertEquals(phone.score, pad.score, where)
                    // …and the same with its card.
                    pad.apply(card(sport, assertNotNull(phone.score, where)))
                }
                assertEquals(step.score, said(pad.score), where)
            }
        }
    }

    @Test
    fun theCardSaysTheScore() {
        val messages = cases(fixtures["messages"])
        assertTrue(messages.isNotEmpty())
        for (entry in messages) {
            val name = "${entry["name"]}"
            val message = WatchMessage.decode(entry["json"])
            assertTrue(sameJson(message.encoded(), entry["json"]), "$name: ${message.encoded()}")
            assertEquals(message, WatchMessage.fromJson(message.toJson()), "$name, through bytes")
            assertEquals("${entry["score"]}", said(TennisScore.of((message as WatchMessage.Match).card)), name)
        }
    }

    @Test
    fun pointsThatAreNotRightAreRefused() {
        val invalid = cases(fixtures["invalid"])
        assertTrue(invalid.isNotEmpty())
        for (entry in invalid) {
            val name = "${entry["name"]}"
            val error = assertFailsWith<WatchMessageException>(name) { WatchMessage.decode(entry["json"]) }
            assertEquals(entry["error"], error.error.raw, name)
        }
    }

    /** A phone from before the points: the wrist shows its games, and a touch
     * is a game, as it was. */
    @Test
    fun aPhoneThatCountsGamesAloneShowsItsGames() {
        val messages = cases(fixtures["gamesOnly"])
        assertTrue(messages.isNotEmpty())
        for (entry in messages) {
            val name = "${entry["name"]}"
            val without = entry["json"] as Map<*, *>
            for (json in listOf(without, without + ("points" to null))) {
                val card = (WatchMessage.decode(json) as WatchMessage.Match).card
                assertNull(card.points, name)
                val pad = MatchPad(card.sport, 0)
                pad.apply(card)
                assertNull(pad.score, name)
                val games = pad.count("us")
                assertEquals(card.games?.us, games, name)
                pad.tap("us", "a", 5)
                assertEquals(games + 1, pad.count("us"), name)
                assertEquals("us", pad.flash?.key, name)
                pad.undo(6)
                assertEquals(games, pad.count("us"), name)
            }
        }
    }

    /** As an older watch reads a card with the points: a field it does not
     * know is left out, and the games are where they were. */
    @Test
    fun aFieldTheWristDoesNotKnowIsLeftOut() {
        val json = cases(fixtures["gamesOnly"]).first()["json"] as Map<*, *>
        val later = json + ("ofLater" to mapOf("us" to 1L, "them" to 2L))
        assertEquals(WatchMessage.decode(json), WatchMessage.decode(later))
    }

    @Test
    fun aPointHasNoTextOfItsOwnAnAceHas() {
        val pad = MatchPad(WatchMatchSport.TENNIS, 0)
        pad.tap("ace", "a", 1_000)
        assertEquals("ace", pad.flashing(1_100)?.key)
        pad.tap("us", "b", 1_200)
        assertNull(pad.flashing(1_300))
        assertEquals(1, pad.count("ace"))
        assertEquals("b", pad.last?.id)
    }

    @Test
    fun aTouchThePhoneRefusedComesBackRight() {
        val pad = MatchPad(WatchMatchSport.PADEL, 0)
        val before = WatchMatchCard(
            WatchMatchSport.PADEL, WatchMatchSport.PADEL.keys, listOf(0, 0, 0, 0, 0, 0),
            WatchMatchPhase.BEFORE, 0, null, 0, 0, 0, null, MatchPair.ZERO,
        )
        pad.apply(before)
        assertNotNull(pad.tap("us", "a", 1_000))
        assertEquals("0-0 1 0-0 15-0", said(pad.score))
        // Before «Done» the phone's match has no set: its card again.
        pad.apply(before)
        assertEquals("0-0 1 0-0 0-0", said(pad.score))
    }

    @Test
    fun twoQuickTouchesKeepUndoWhileTheCardsArrive() {
        val pad = MatchPad(WatchMatchSport.TENNIS, 0)
        val phone = assertNotNull(TennisScore.of(WatchMatchSport.TENNIS))
        pad.tap("us", "a", 1_000)
        pad.tap("us", "b", 1_100)
        val one = phone.withPoint(TennisSide.US)
        pad.apply(card(WatchMatchSport.TENNIS, one))
        assertEquals("0-0 1 0-0 15-0", said(pad.score))
        pad.apply(card(WatchMatchSport.TENNIS, one.withPoint(TennisSide.US)))
        assertEquals("0-0 1 0-0 30-0", said(pad.score))
        assertEquals(WatchMessage.MatchUndo("b", 2_000), pad.undo(2_000))
        assertEquals("0-0 1 0-0 15-0", said(pad.score))
    }

    @Test
    fun aPointGivenOnThePhoneLeavesUndoToThePhone() {
        val pad = MatchPad(WatchMatchSport.TENNIS, 0)
        val phone = assertNotNull(TennisScore.of(WatchMatchSport.TENNIS))
        pad.tap("us", "a", 1_000)
        val one = phone.withPoint(TennisSide.US)
        pad.apply(card(WatchMatchSport.TENNIS, one))
        pad.apply(card(WatchMatchSport.TENNIS, one.withPoint(TennisSide.THEM)))
        // The phone does not take it back: something came after it.
        assertEquals(WatchMessage.MatchUndo("a", 2_000), pad.undo(2_000))
        assertEquals("0-0 1 0-0 15-15", said(pad.score))
    }

    @Test
    fun onceOverNoPointGoesToThePhone() {
        val pad = MatchPad(WatchMatchSport.PADEL, 0)
        repeat(72) { assertNotNull(pad.tap("us", "t$it", it.toLong())) }
        assertEquals("3-0 3 over", said(pad.score))
        assertNull(pad.tap("us", "late", 100))
        assertNull(pad.tap("them", "late", 100))
        assertEquals(72, pad.taps.size)
        assertNotNull(pad.tap("ace", "ace", 101))
    }

    @Test
    fun theOtherSportsHaveNoScoreByPoints() {
        for (sport in WatchMatchSport.entries - WatchMatchSport.TENNIS - WatchMatchSport.PADEL) {
            assertNull(MatchPad(sport, 0).score, sport.raw)
        }
    }
}

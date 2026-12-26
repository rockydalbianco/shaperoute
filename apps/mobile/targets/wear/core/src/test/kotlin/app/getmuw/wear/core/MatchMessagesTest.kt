package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

/** The match's messages (TASK-552 part F3): the Apple Watch's and the
 * phone's Fixtures/match-messages.json, read and written back the same. */
class MatchMessagesTest {
    private val fixtures = fixture("match-messages.json") as Map<*, *>

    @Test
    fun everyValidFixtureIsReadAndWrittenBack() {
        val valid = cases(fixtures["valid"])
        assertTrue(valid.size >= 6)
        for (entry in valid) {
            val name = entry["name"]
            val message = WatchMessage.decode(entry["json"])
            assertTrue(sameJson(message.encoded(), entry["json"]), "$name: ${message.encoded()}")
            assertEquals(message, WatchMessage.fromJson(message.toJson()), "$name, through bytes")
        }
    }

    @Test
    fun everyInvalidFixtureIsRefusedWithItsCode() {
        val invalid = cases(fixtures["invalid"])
        assertTrue(invalid.isNotEmpty())
        for (entry in invalid) {
            val name = entry["name"]
            val error = assertFailsWith<WatchMessageException>("$name") { WatchMessage.decode(entry["json"]) }
            assertEquals(entry["error"], error.error.raw, "$name")
        }
    }

    /** As the Apple Watch's testAnEmptyFieldMayNotBeThere: every example, a
     * route or a match, says the same without its nulls. */
    @Test
    fun anEmptyFieldMayNotBeThere() {
        var shorter = 0
        for (file in listOf("messages.json", "match-messages.json")) {
            for (entry in cases((fixture(file) as Map<*, *>)["valid"])) {
                val json = entry["json"]
                val sent = withoutNulls(json)
                assertEquals(WatchMessage.decode(json), WatchMessage.decode(sent), "${entry["name"]}")
                if (sent != json) shorter += 1
            }
        }
        assertTrue(shorter > 3)
    }

    private fun withoutNulls(value: Any?): Any? = when (value) {
        is Map<*, *> -> value.filterValues { it != null }.mapValues { withoutNulls(it.value) }
        is List<*> -> value.map { withoutNulls(it) }
        else -> value
    }

    @Test
    fun theGolfCardSaysItsHole() {
        val golf = cases(fixtures["valid"]).first { (it["json"] as Map<*, *>)["sport"] == "golf" }
        val message = WatchMessage.decode(golf["json"]) as WatchMessage.Match
        assertEquals(WatchMatchSport.GOLF, message.card.sport)
        assertEquals(4, message.card.period)
        assertEquals(3, message.card.count("stroke"))
        assertEquals(0, message.card.count("goal"))
    }

    @Test
    fun theButtonsAreTheAppleWatchsOnes() {
        assertEquals(listOf("goal", "assist", "yellow", "red"), WatchMatchSport.FOOTBALL.keys)
        assertEquals(WatchMatchSport.TENNIS.keys, WatchMatchSport.PADEL.keys)
        assertEquals(6, WatchMatchSport.BASKETBALL.keys.size)
        assertEquals(null, WatchMatchSport.of("running"))
        assertEquals(WatchMatchSport.FUTSAL, WatchMatchSport.of("futsal"))
    }
}

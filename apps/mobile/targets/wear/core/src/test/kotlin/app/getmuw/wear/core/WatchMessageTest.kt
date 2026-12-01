package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

/** The Apple Watch's WatchMessageTests.swift, on the same fixtures. */
class WatchMessageTest {
    private val fixtures = fixture("messages.json") as Map<*, *>

    @Test
    fun everyValidFixtureIsReadAndWrittenBack() {
        val valid = cases(fixtures["valid"])
        assertTrue(valid.isNotEmpty())
        for (entry in valid) {
            val name = entry["name"]
            val json = entry["json"]
            val message = WatchMessage.decode(json)
            val expected = if (entry.containsKey("encoded")) entry["encoded"] else json
            assertTrue(sameJson(message.encoded(), expected), "$name: ${message.encoded()}")
            assertEquals(message, WatchMessage.fromJson(message.toJson()), "$name, through bytes")
        }
    }

    @Test
    fun everyInvalidFixtureIsRefusedWithItsCode() {
        val invalid = cases(fixtures["invalid"])
        assertTrue(invalid.isNotEmpty())
        for (entry in invalid) {
            val name = entry["name"]
            val error = assertFailsWith<WatchMessageException>("$name") {
                WatchMessage.decode(entry["json"])
            }
            assertEquals(entry["error"], error.error.raw, "$name")
        }
    }

    @Test
    fun theBytesOfAMessageAreRead() {
        assertEquals(
            WatchMessage.HeartRate(120, 5),
            WatchMessage.fromJson("""{"v":1,"type":"heartRate","bpm":120,"at":5}""".toByteArray()),
        )
        val error = assertFailsWith<WatchMessageException> { WatchMessage.fromJson("{".toByteArray()) }
        assertEquals(WatchMessageError.NOT_AN_OBJECT, error.error)
    }

    @Test
    fun aStartSaysItsSport() {
        val message = WatchMessage.Start("running", WatchSide.PHONE, 7)
        val fields = message.encoded()
        assertEquals("start", fields["command"])
        assertEquals("running", fields["activity"])
        assertEquals(message, WatchMessage.decode(fields))
    }

    @Test
    fun theZonesOfThePhoneAreRead() {
        val limits = listOf(95, 114, 133, 152, 171, 190)
        val fields = mapOf(
            "v" to 1L, "type" to "settings", "units" to "km",
            "heartZones" to limits.map { it.toLong() }, "at" to 9L,
        )
        val zones = HeartZones.of(limits)
        assertEquals(WatchMessage.Settings(WatchUnits.KM, zones, 9), WatchMessage.decode(fields))
        assertEquals(3, zones?.zone(140))
        assertEquals(null, zones?.zone(80))
        assertEquals(5, zones?.zone(220))
    }

    @Test
    fun aWholeNumberWrittenWithAPointIsWhole() {
        val message = WatchMessage.fromJson("""{"v":1.0,"type":"heartRate","bpm":120.0,"at":5}""".toByteArray())
        assertEquals(WatchMessage.HeartRate(120, 5), message)
    }
}

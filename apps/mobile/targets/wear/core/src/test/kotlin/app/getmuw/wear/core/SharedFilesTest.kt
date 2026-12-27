package app.getmuw.wear.core

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** The sport table and the texts the Wear OS app reads from the Apple
 * Watch's files, and its own texts (TASK-527 part A2). */
class SharedFilesTest {
    private val watchDir = File(System.getProperty("watchDir"))
    private val wearTexts = File(System.getProperty("wearTexts"))

    private fun sportsJson() = File(watchDir, "Core/Sources/WatchCore/Resources/sports.json").readText()

    @Test
    fun theSportTableIsRead() {
        val sports = WatchSports.read(sportsJson())
        assertTrue(sports.size >= 10)
        assertEquals("running", sports.first().activity)
        val offered = WatchSports.offered(sportsJson())
        assertTrue(offered.all { it.onWatch })
        // MuW for routes only (TASK-726): four sports, a run alone without a route.
        assertEquals(setOf("running", "walking", "cycling", "paddling"), offered.map { it.activity }.toSet())
        assertEquals(listOf("running"), offered.filter { it.free }.map { it.activity })
        assertTrue(sports.any { !it.gps }, "a sport without GPS, the gym")
        // The routes of the sports gone are followed with the four.
        fun sportOf(activity: String) = offered.firstOrNull { it.takes(activity) }?.activity
        assertEquals("walking", sportOf("hiking"))
        assertEquals("cycling", sportOf("mountain_biking"))
        assertEquals("running", sportOf("running"))
        assertEquals(null, sportOf("swimming"))
    }

    @Test
    fun everySportNameHasItsTextInEveryLanguage() {
        val names = WatchSports.read(sportsJson()).map { it.name }
        for (language in Texts.LANGUAGES) {
            val texts = Texts.of(File(watchDir, "$language.lproj/Localizable.strings").readText())
            for (name in names) assertTrue(name in texts.keys, "$name in $language")
        }
    }

    @Test
    fun theWearTextsAreTheSameInEveryLanguage() {
        val english = Texts.parse(File(wearTexts, "en.strings").readText())
        assertEquals(4, english.size)
        english.forEach { (key, value) -> assertEquals(key, value, "English is its own key") }
        for (language in Texts.LANGUAGES) {
            val table = Texts.parse(File(wearTexts, "$language.strings").readText())
            assertEquals(english.keys, table.keys, language)
            assertTrue(table.values.all { it.isNotBlank() }, language)
        }
    }

    @Test
    fun aTextWithoutTranslationStaysEnglish() {
        val texts = Texts.of(""""Pause" = "Pausa";""")
        assertEquals("Pausa", texts.tr("Pause"))
        assertEquals("Finish", texts.tr("Finish"))
        assertEquals("en", Texts.language("ja"))
        assertEquals("it", Texts.language("IT"))
    }

    @Test
    fun commentsEscapesAndALaterFileAreRead() {
        val table = Texts.parse("/* a */\n// b\n\"A \\\"q\\\"\" = \"x\\ny\";\n")
        assertEquals(mapOf("A \"q\"" to "x\ny"), table)
        assertEquals("2", Texts.of("\"k\" = \"1\";", "\"k\" = \"2\";").tr("k"))
    }
}

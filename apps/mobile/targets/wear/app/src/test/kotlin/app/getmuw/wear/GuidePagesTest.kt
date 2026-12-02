package app.getmuw.wear

import app.getmuw.wear.core.LatLon
import app.getmuw.wear.core.Texts
import app.getmuw.wear.core.WatchUnits
import app.getmuw.wear.core.guide.GuideHaptic
import app.getmuw.wear.core.guide.GuideScreen
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The guide pages' texts and numbers, and the vibrations (TASK-527 B2). */
class GuidePagesTest {
    private val watchDir = File(System.getProperty("watchDir"))

    @Test
    fun metresAsATurnIsTold() {
        assertEquals("49 m", shortDistance(49.4, WatchUnits.KM))
        assertEquals("999 m", shortDistance(999.0, WatchUnits.KM))
        assertEquals("1.20 km", shortDistance(1200.0, WatchUnits.KM))
        assertEquals("328 ft", shortDistance(100.0, WatchUnits.MI))
        assertEquals("0.12 mi", shortDistance(200.0, WatchUnits.MI))
    }

    @Test
    fun everyGuideTextIsTranslatedInEveryLanguage() {
        for (language in Texts.LANGUAGES) {
            val texts = Texts.of(File(watchDir, "$language.lproj/Localizable.strings").readText())
            for (mode in GuideScreen.Mode.entries) {
                guideTitle(texts, mode)?.let { assertTrue(it.isNotBlank(), "$language $mode") }
            }
            for (key in listOf("Off route", "Arrived", "Reach the route to start", "To the {letter}", "Next part", "Routes")) {
                assertTrue(key in texts.keys, "$key in $language")
            }
            assertTrue(penText(texts, GuideScreen.PenNote.ToLetter("O")).contains("O"), language)
        }
        assertNull(guideTitle(Texts.of(), GuideScreen.Mode.FOLLOWING))
    }

    @Test
    fun aRightAndALeftFeelDifferent() {
        val patterns = GuideHaptic.entries.associateWith { Haptics.pattern(it).toList() }
        assertTrue(patterns[GuideHaptic.RIGHT] != patterns[GuideHaptic.LEFT])
        assertTrue(patterns[GuideHaptic.OFF_ROUTE] != patterns[GuideHaptic.BACK_ON_ROUTE])
        for ((haptic, pattern) in patterns) {
            assertEquals(0L, pattern.first(), "$haptic starts at once")
            assertTrue(pattern.size % 2 == 0 && pattern.all { it >= 0 }, "$haptic")
        }
    }

    @Test
    fun theMapPlaneIsInMetresAroundTheMiddle() {
        val plane = routePlane(listOf(LatLon(46.0, 11.0), LatLon(46.009, 11.0)))
        assertEquals(0.0, plane[0].first, 1e-6)
        assertEquals(-500.0, plane[0].second, 1.0)
        assertEquals(500.0, plane[1].second, 1.0)
    }
}

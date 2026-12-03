package app.getmuw.wear

import androidx.health.services.client.data.ExerciseType
import app.getmuw.wear.core.WatchSports
import java.io.File
import kotlin.test.Test
import kotlin.test.assertNotEquals

class ExercisesTest {
    @Test
    fun everySportOfTheTableHasAnExerciseOfItsOwn() {
        val json = File(System.getProperty("watchDir"), "Core/Sources/WatchCore/Resources/sports.json").readText()
        for (sport in WatchSports.read(json)) {
            assertNotEquals(ExerciseType.WORKOUT, Exercises.of(sport.activity), sport.activity)
        }
    }
}

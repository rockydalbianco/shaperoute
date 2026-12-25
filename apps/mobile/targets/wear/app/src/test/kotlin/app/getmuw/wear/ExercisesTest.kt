package app.getmuw.wear

import androidx.health.services.client.data.ExerciseType
import app.getmuw.wear.core.WatchSports
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

class ExercisesTest {
    private val json =
        File(System.getProperty("watchDir"), "Core/Sources/WatchCore/Resources/sports.json").readText()

    @Test
    fun everySportOfferedHasAnExerciseOfItsOwn() {
        // The sports off on the watch (yoga) wait for theirs; one offered
        // with no exercise would record as a workout.
        val offered = WatchSports.offered(json)
        assertTrue(offered.isNotEmpty())
        for (sport in offered) {
            assertNotEquals(ExerciseType.WORKOUT, Exercises.of(sport.activity), sport.activity)
        }
    }

    @Test
    fun aSportWithNoExerciseIsAGenericWorkout() {
        assertEquals(ExerciseType.WORKOUT, Exercises.of("no_such_sport"))
    }

    @Test
    fun theWaterSportsAreSailingAndSurfing() {
        // TASK-533 part F2: as Health Connect on the phone and the iPhone.
        assertEquals(ExerciseType.SAILING, Exercises.of("sailing"))
        assertEquals(ExerciseType.SURFING, Exercises.of("windsurfing"))
        assertEquals(ExerciseType.SURFING, Exercises.of("kitesurfing"))
        assertEquals(ExerciseType.SURFING, Exercises.of("surfing"))
    }

    @Test
    fun theFieldSportsAreFootballBasketballTennisAndGolf() {
        // TASK-552 part F6: as Health Connect on the phone and the iPhone.
        assertEquals(ExerciseType.SOCCER, Exercises.of("football"))
        assertEquals(ExerciseType.SOCCER, Exercises.of("futsal"))
        assertEquals(ExerciseType.BASKETBALL, Exercises.of("basketball"))
        assertEquals(ExerciseType.TENNIS, Exercises.of("tennis"))
        assertEquals(ExerciseType.TENNIS, Exercises.of("padel"))
        assertEquals(ExerciseType.GOLF, Exercises.of("golf"))
    }
}

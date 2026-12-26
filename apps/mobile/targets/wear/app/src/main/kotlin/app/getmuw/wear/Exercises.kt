package app.getmuw.wear

import androidx.health.services.client.data.ExerciseType

/**
 * The Health Services exercise of each sport of the app (TASK-527 part A2),
 * as `appleWorkout` is Apple's in sports.json. A sport with no exercise of
 * its own records as a generic workout; ExercisesTest keeps every offered
 * sport mapped on purpose (the ones off on the watch may wait for theirs).
 */
object Exercises {
    fun of(activity: String): ExerciseType = when (activity) {
        "running" -> ExerciseType.RUNNING
        "cycling", "gravel_biking" -> ExerciseType.BIKING
        "mountain_biking" -> ExerciseType.MOUNTAIN_BIKING
        "paddling" -> ExerciseType.PADDLING
        "swimming" -> ExerciseType.SWIMMING_OPEN_WATER
        "hiking" -> ExerciseType.HIKING
        "alpinism" -> ExerciseType.ROCK_CLIMBING
        "inline_skating" -> ExerciseType.INLINE_SKATING
        "snowshoeing" -> ExerciseType.SNOWSHOEING
        // No wheelchair exercise in Health Services: a walk, its pace and
        // distance; the phone writes «Wheelchair» to Health Connect (TASK-414).
        "walking", "wheelchair" -> ExerciseType.WALKING
        "skiing" -> ExerciseType.ALPINE_SKIING
        // Health Services has no ski touring: the Apple Watch records it as
        // cross-country skiing too.
        "xc_skiing", "ski_touring" -> ExerciseType.CROSS_COUNTRY_SKIING
        "paragliding" -> ExerciseType.PARA_GLIDING
        "gym" -> ExerciseType.STRENGTH_TRAINING
        "stretching" -> ExerciseType.STRETCHING
        // The water sports (TASK-533 part F2), as Health Connect on the phone
        // (SAILING, SURFING) and the iPhone's map (sailing; surfingSports for
        // the three boards): no windsurf or kitesurf exercise of their own.
        "sailing" -> ExerciseType.SAILING
        "windsurfing", "kitesurfing", "surfing" -> ExerciseType.SURFING
        // The field sports with a match (TASK-552 part F6), as Health Connect
        // on the phone and the iPhone's map: futsal is football, padel tennis.
        "football", "futsal" -> ExerciseType.SOCCER
        "basketball" -> ExerciseType.BASKETBALL
        "tennis", "padel" -> ExerciseType.TENNIS
        "golf" -> ExerciseType.GOLF
        else -> ExerciseType.WORKOUT
    }
}

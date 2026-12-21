package app.getmuw.wear

import android.content.Context
import android.os.VibrationEffect
import android.os.VibratorManager
import app.getmuw.wear.core.guide.GuideHaptic

/**
 * The vibrations of the guide on the wrist (TASK-527 part B2): one pattern
 * for each of the Apple Watch's haptics («Come Apple Maps»), so a runner
 * tells a right from a left without looking. Right: two short; left: three
 * short; any other turn: one long; off the route: long-short-long; back on
 * it and arrived: a rising double; the pen: one tick.
 */
object Haptics {
    fun pattern(haptic: GuideHaptic): LongArray = when (haptic) {
        GuideHaptic.RIGHT -> longArrayOf(0, 80, 120, 80)
        GuideHaptic.LEFT -> longArrayOf(0, 80, 120, 80, 120, 80)
        GuideHaptic.MANEUVER -> longArrayOf(0, 300)
        GuideHaptic.OFF_ROUTE -> longArrayOf(0, 300, 150, 100, 150, 300)
        GuideHaptic.BACK_ON_ROUTE, GuideHaptic.ARRIVED -> longArrayOf(0, 60, 80, 160)
        GuideHaptic.PEN -> longArrayOf(0, 40)
    }

    fun play(context: Context, haptics: List<GuideHaptic>) {
        if (haptics.isEmpty()) return
        val vibrator = context.getSystemService(VibratorManager::class.java)?.defaultVibrator ?: return
        // The cues of one fix, one after the other with a pause between.
        val all = ArrayList<Long>()
        for ((i, haptic) in haptics.withIndex()) {
            val pattern = pattern(haptic)
            if (i == 0) all.addAll(pattern.toList()) else {
                all.add(250 + pattern[0])
                all.addAll(pattern.drop(1))
            }
        }
        vibrator.vibrate(VibrationEffect.createWaveform(all.toLongArray(), -1))
    }
}

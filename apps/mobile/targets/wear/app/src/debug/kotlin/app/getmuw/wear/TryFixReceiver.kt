package app.getmuw.wear

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import app.getmuw.wear.core.LatLon

/**
 * Fixes sent by hand to try the guide in the emulator (TASK-527 part B2),
 * debug build only: the emulator's Health Services gives a made-up GPS that
 * `adb emu geo fix` does not move. Once one arrives, the GPS's own fixes
 * are left out of the guide.
 *
 *   adb shell am broadcast -a app.getmuw.wear.TRY_FIX -p app.getmuw.android \
 *     --ed lat 46.0106 --ed lon 11.2979
 */
class TryFixReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val lat = intent.getDoubleExtra("lat", Double.NaN)
        val lon = intent.getDoubleExtra("lon", Double.NaN)
        if (lat.isNaN() || lon.isNaN()) return
        GuideSession.fixesByHand = true
        val bearing = intent.getDoubleExtra("bearing", -1.0).takeIf { it >= 0 }
        GuideSession.onFix(context, LatLon(lat, lon), bearing, 5.0, SystemClock.elapsedRealtime().toDouble())
    }
}

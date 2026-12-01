package app.getmuw.wear.core

import java.math.BigDecimal
import java.math.RoundingMode

/**
 * How the watch writes its numbers: the Apple Watch's WatchFormat.swift,
 * the same texts as the run screen of the app. Both read Fixtures/format.json.
 */
object WatchFormat {
    /** Below this the pace is noise: the first strides and the GPS settling. */
    const val MIN_PACE_M = 100.0

    /** What the app writes where a number is not there yet. */
    const val NO_NUMBER = "–"

    /** "0:07", "12:34", "1:02:03": a running clock. */
    fun clock(ms: Long): String {
        val total = maxOf(0L, ms / 1000)
        val hours = total / 3600
        val minutes = (total % 3600) / 60
        val seconds = two(total % 60)
        return if (hours > 0) "$hours:${two(minutes)}:$seconds" else "$minutes:$seconds"
    }

    /** "4.01 km", "2.49 mi": two decimals and a point in every language. */
    fun distance(metres: Double, units: WatchUnits = WatchUnits.KM): String =
        "${fixed2(maxOf(0.0, metres) / units.metres)} ${units.raw}"

    /** The average pace; null before [MIN_PACE_M]. */
    fun pace(metres: Double, ms: Long, pace: WatchPace, units: WatchUnits = WatchUnits.KM): String? {
        if (metres < MIN_PACE_M || ms <= 0) return null
        // Milliseconds a metre are seconds a kilometre, as the app reckons.
        return pace(ms.toDouble() / metres, pace, units)
    }

    /** A pace of `perKmS` seconds a kilometre, written as `pace` says. */
    fun pace(perKmS: Double, pace: WatchPace, units: WatchUnits = WatchUnits.KM): String = when (pace) {
        WatchPace.KM -> "${paceClock(perKmS * (units.metres / 1000))} /${units.raw}"
        WatchPace.PADDLE -> "${paceClock(perKmS * 500 / 1000)} /500 m"
        WatchPace.SWIM -> "${paceClock(perKmS * 100 / 1000)} /100 m"
    }

    /** "5:42": minutes and seconds, rounded as JavaScript's Math.round. */
    fun paceClock(seconds: Double): String {
        val whole = Math.floor(seconds + 0.5).toLong()
        return "${whole / 60}:${two(whole % 60)}"
    }

    private fun two(value: Long): String = if (value < 10) "0$value" else "$value"

    /** `value` with two decimals as JavaScript's toFixed(2) writes it: on
     * the exact binary value (4.015 is a little under, so 4.01), an exact
     * half going up (0.125 is 0.13). Java's String.format rounds the decimal
     * text instead, and would write 4.02. */
    private fun fixed2(value: Double): String =
        BigDecimal(value).setScale(2, RoundingMode.HALF_UP).toPlainString()
}

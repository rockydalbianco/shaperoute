package app.getmuw.wear.core

/** The last whole kilometre (or mile): which one, and the seconds it took. */
data class WatchSplit(val number: Int, val seconds: Double)

/**
 * The pace now and the last whole kilometre: the Apple Watch's
 * WatchPaces.swift, with the rules of the app's run screen. The watch reads
 * them from the distance Health Services gives with the moving time, so a
 * pause counts neither its time nor its metres.
 */
class WatchPaces {
    data class Sample(val movingMs: Long, val metres: Double)

    private val list = ArrayList<Sample>()

    val samples: List<Sample> get() = list

    /** A new workout: no samples. */
    fun clear() = list.clear()

    /** The distance at a moving time; only a step forward is kept. */
    fun add(movingMs: Long, metres: Double) {
        val last = list.lastOrNull()
        if (last != null && (movingMs < last.movingMs || metres <= last.metres)) return
        list.add(Sample(movingMs, metres))
    }

    /** Seconds a kilometre over the last [RECENT_M] up to `movingNowMs`;
     * null before [WatchFormat.MIN_PACE_M], and when standing. */
    fun recentPaceS(movingNowMs: Long, standingSPerKm: Double = STANDING_S_PER_KM): Double? {
        val last = list.lastOrNull() ?: return null
        var from = list.size - 1
        while (from > 0 && last.metres - list[from].metres < RECENT_M) from--
        val metres = last.metres - list[from].metres
        if (metres < WatchFormat.MIN_PACE_M) return null
        val ms = maxOf(movingNowMs, last.movingMs) - list[from].movingMs
        val pace = ms.toDouble() / metres
        return if (pace > standingSPerKm) null else pace
    }

    /** The last whole unit of `unitM` metres; null before the first. */
    fun lastSplit(unitM: Double = 1000.0): WatchSplit? {
        val last = list.lastOrNull() ?: return null
        if (unitM <= 0) return null
        val number = Math.floor(last.metres / unitM).toInt()
        if (number < 1) return null
        val end = movingMs(number * unitM)
        val start = if (number == 1) 0.0 else movingMs((number - 1) * unitM)
        return WatchSplit(number, (end - start) / 1000)
    }

    /** The moving time when the workout passed `metres`. */
    private fun movingMs(metres: Double): Double {
        val after = list.indexOfFirst { it.metres >= metres }
        if (after < 0) return (list.lastOrNull()?.movingMs ?: 0L).toDouble()
        val next = list[after]
        if (after == 0) return next.movingMs.toDouble()
        val before = list[after - 1]
        val share = (metres - before.metres) / (next.metres - before.metres)
        return before.movingMs + share * (next.movingMs - before.movingMs)
    }

    companion object {
        /** "Pace now" is the pace over this much of the way behind. */
        const val RECENT_M = 200.0

        /** Slower than this, seconds a kilometre, is standing. */
        const val STANDING_S_PER_KM = 20.0 * 60

        /** A swim is slower: 6:00 every 100 m. */
        const val SWIM_STANDING_S_PER_KM = 60.0 * 60
    }
}

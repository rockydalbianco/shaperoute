package app.getmuw.wear.core

/**
 * The five heart rate zones of «Heart rate zones» on the phone, which it
 * sends with its settings: the six limits, from the bottom of zone 1 to the
 * max heart rate, in beats a minute. The Apple Watch's HeartZones.swift.
 */
class HeartZones private constructor(val limits: List<Int>) {
    /** The zone `bpm` is in, 1 to 5: over the max still the last, under the
     * first none. */
    fun zone(bpm: Int): Int? {
        if (bpm < limits[0]) return null
        for (zone in 1..COUNT) {
            if (bpm < limits[zone]) return zone
        }
        return COUNT
    }

    override fun equals(other: Any?): Boolean = other is HeartZones && other.limits == limits

    override fun hashCode(): Int = limits.hashCode()

    override fun toString(): String = "HeartZones($limits)"

    companion object {
        const val COUNT = 5

        /** The heart rates a limit may have. */
        val BPM_RANGE = 30..300

        /** Null unless there are six limits, each in [BPM_RANGE], each over
         * the one before. */
        fun of(limits: List<Int>): HeartZones? {
            if (limits.size != COUNT + 1) return null
            if (!limits.all { it in BPM_RANGE }) return null
            if (!limits.zipWithNext().all { (a, b) -> a < b }) return null
            return HeartZones(limits.toList())
        }
    }
}

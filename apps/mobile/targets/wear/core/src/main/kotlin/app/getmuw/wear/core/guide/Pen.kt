package app.getmuw.wear.core.guide

import java.text.BreakIterator

/**
 * The pen of a word or a shape in pieces, along the run: the Apple Watch's
 * Pen.swift and the phone's src/navigation/penUp.ts. The pen goes up when
 * the runner reaches the first point of a walk, the end of a letter or
 * part, and comes down [downM] before its last point, the start of the next.
 * Both are read from the navigator's metres along the route.
 */
data class Pen(
    val walks: List<Stretch>,
    /** The walk ahead or being walked; walks.size after the last. */
    val next: Int = 0,
    /** The pen is up: the runner is on walks[next]. */
    val up: Boolean = false,
    /** Between the letters by bike: "Ride to the U". */
    val ride: Boolean,
    /** The pieces of a shape, not letters: "the next part". */
    val parts: Boolean,
    /** Between the pieces on the water. */
    val paddle: Boolean,
    /** How far before the end of a walk the pen comes down. */
    val downM: Double,
) {
    /** A walk in metres along the route, and the letter it leads to. */
    data class Stretch(val fromM: Double, val toM: Double, val letter: String?)

    /** What the pen did at a fix. */
    enum class Move { UP, DOWN }

    data class Moved(val pen: Pen, val move: Move?, val cues: List<GuideCue>)

    companion object {
        /** The next letter starts the recording this far before it. */
        const val DOWN_M = Navigator.POOR_FIX_M / 2

        /** On the water the next part starts this far before it. */
        const val DOWN_ON_WATER_M = 5.0

        /** The pen at the start of a route whose metres from its start are
         * `along`, with its walks as pairs of point indices. */
        fun start(along: List<Double>, walks: List<List<Int>>, word: String?, ride: Boolean, paddle: Boolean): Pen {
            val letters = characters((word ?: "").uppercase())
            val named = letters.size == walks.size + 1
            fun point(i: Int) = if (i in along.indices) along[i] else 0.0
            return Pen(
                walks = walks.mapIndexed { i, walk ->
                    Stretch(point(walk[0]), point(walk[1]), if (named) letters[i + 1] else null)
                },
                ride = ride,
                parts = word.isNullOrEmpty(),
                paddle = paddle,
                downM = if (paddle) DOWN_ON_WATER_M else DOWN_M,
            )
        }

        /** The pen after a fix placed `alongM` along the route, and the cue
         * for it. A poor fix moves nothing; one move at most per fix. */
        fun move(pen: Pen, alongM: Double, accuracyM: Double? = null): Moved {
            if (pen.next >= pen.walks.size) return Moved(pen, null, emptyList())
            if (accuracyM != null && accuracyM > Navigator.POOR_FIX_M) return Moved(pen, null, emptyList())
            val walk = pen.walks[pen.next]
            if (!pen.up) {
                if (alongM < walk.fromM) return Moved(pen, null, emptyList())
                return Moved(pen.copy(up = true), Move.UP, listOf(GuideCue.PenUp(walk.letter)))
            }
            if (alongM < walk.toM - pen.downM) return Moved(pen, null, emptyList())
            return Moved(pen.copy(next = pen.next + 1, up = false), Move.DOWN, listOf(GuideCue.PenDown(walk.letter)))
        }

        /** The characters of `text` as a reader sees them, as Swift's. */
        private fun characters(text: String): List<String> {
            val iterator = BreakIterator.getCharacterInstance()
            iterator.setText(text)
            val out = ArrayList<String>()
            var start = iterator.first()
            var end = iterator.next()
            while (end != BreakIterator.DONE) {
                out.add(text.substring(start, end))
                start = end
                end = iterator.next()
            }
            return out
        }
    }
}

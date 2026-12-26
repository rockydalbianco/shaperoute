package app.getmuw.wear.core.guide

import app.getmuw.wear.core.GuideDirection
import kotlin.math.max
import kotlin.math.min

/** The vibration of a cue on the wrist, as the Apple Watch plays them
 * («Come Apple Maps»); the Wear OS app gives each its own pattern. */
enum class GuideHaptic { RIGHT, LEFT, MANEUVER, OFF_ROUTE, BACK_ON_ROUTE, ARRIVED, PEN }

/** What the first page of a run with a route shows: a big arrow, the
 * metres, the road (the Apple Watch's GuideScreen). */
data class GuideScreen(
    val mode: Mode = Mode.FOLLOWING,
    /** How far to turn an arrow that points up, in degrees clockwise. */
    val arrowDeg: Double? = null,
    /** The metres to the next turn, to the end, or to the route. */
    val metres: Double? = null,
    /** The turn ahead, as the engine names it. */
    val turn: String? = null,
    /** The road the turn goes onto; null when OSM has no name. */
    val street: String? = null,
    val pen: PenNote? = null,
) {
    enum class Mode { WAITING, FOLLOWING, OFF_ROUTE, ARRIVED }

    /** The pen of a route in pieces, while it is up. */
    sealed class PenNote {
        /** «To the O»: the next letter. */
        data class ToLetter(val letter: String) : PenNote()

        /** «Next part»: a shape in pieces, or letters the route does not name. */
        data object NextPart : PenNote()
    }
}

/** From the guidance's state and cues to what the wrist shows and feels:
 * the Apple Watch's GuideDisplay.swift, pure. */
object GuideDisplay {
    /** The vibration of a cue; null for a cue that is only shown. */
    fun haptic(cue: GuideCue, directions: List<GuideDirection>): GuideHaptic? = when (cue) {
        is GuideCue.Turn -> when (directions.getOrNull(cue.index)?.turn) {
            "right", "sharp-right" -> GuideHaptic.RIGHT
            "left", "sharp-left" -> GuideHaptic.LEFT
            else -> GuideHaptic.MANEUVER
        }
        GuideCue.OffRoute -> GuideHaptic.OFF_ROUTE
        GuideCue.BackOnRoute -> GuideHaptic.BACK_ON_ROUTE
        GuideCue.Arrived -> GuideHaptic.ARRIVED
        is GuideCue.PenUp, is GuideCue.PenDown -> GuideHaptic.PEN
        is GuideCue.Depart, is GuideCue.RouteAt -> null
    }

    /** The vibrations of the cues of one fix, each kind once, in order. */
    fun haptics(cues: List<GuideCue>, directions: List<GuideDirection>): List<GuideHaptic> {
        val played = ArrayList<GuideHaptic>()
        for (cue in cues) {
            val haptic = haptic(cue, directions)
            if (haptic != null && haptic !in played) played.add(haptic)
        }
        return played
    }

    /** The first page after a fix. `headingDeg` is where the runner goes. */
    fun screen(navigation: Navigation, pen: Pen?, headingDeg: Double?): GuideScreen {
        val note = penNote(pen)
        if (navigation.arrived) return GuideScreen(mode = GuideScreen.Mode.ARRIVED)
        if (navigation.offRoute || navigation.waitingToJoin) {
            val mode = if (navigation.waitingToJoin && !navigation.offRoute) GuideScreen.Mode.WAITING else GuideScreen.Mode.OFF_ROUTE
            val rejoin = navigation.rejoin
                ?: return GuideScreen(mode = mode, pen = note)
            return GuideScreen(
                mode = mode,
                arrowDeg = StartAnywhere.signed(rejoin.bearingDeg - (headingDeg ?: 0.0)),
                metres = rejoin.distanceM,
                pen = note,
            )
        }
        val next = Navigator.upcoming(navigation)
            ?: return GuideScreen(arrowDeg = 0.0, metres = Navigator.remainingM(navigation), pen = note)
        val direction = navigation.directions[next.index]
        return GuideScreen(
            arrowDeg = arrow(direction),
            metres = next.inM,
            turn = direction.turn,
            // "" from the phone is no name (watchRoute.ts): nothing to show.
            street = direction.street?.ifEmpty { null },
            pen = note,
        )
    }

    /** The arrow of a turn: its angle, a U-turn all the way round, the
     * departure and straight on up. */
    internal fun arrow(direction: GuideDirection): Double = when (direction.turn) {
        "depart", "straight" -> 0.0
        "u-turn" -> 180.0
        else -> max(-180.0, min(180.0, direction.angleDeg))
    }

    internal fun penNote(pen: Pen?): GuideScreen.PenNote? {
        if (pen == null || !pen.up || pen.next !in pen.walks.indices) return null
        val letter = pen.walks[pen.next].letter
        if (!pen.parts && letter != null) return GuideScreen.PenNote.ToLetter(letter)
        return GuideScreen.PenNote.NextPart
    }
}

package app.getmuw.wear.core

import kotlin.test.Test
import kotlin.test.assertEquals

class WorkoutPhaseTest {
    @Test
    fun phasesAndEventsAreTheFixtureOnes() {
        val table = fixture("transitions.json") as Map<*, *>
        assertEquals(table["phases"], WorkoutPhase.entries.map { it.raw })
        assertEquals(table["events"], WorkoutEvent.entries.map { it.raw })
    }

    @Test
    fun everyPairGoesWhereTheFixtureSays() {
        val table = fixture("transitions.json") as Map<*, *>
        val allowed = cases(table["allowed"]).associate {
            "${it["from"]} ${it["event"]}" to it["to"] as String
        }
        assertEquals(8, allowed.size)
        for (phase in WorkoutPhase.entries) {
            for (event in WorkoutEvent.entries) {
                assertEquals(
                    allowed["${phase.raw} ${event.raw}"],
                    phase.after(event)?.raw,
                    "$phase after $event",
                )
            }
        }
    }
}

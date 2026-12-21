import type { StretchSessionActivity } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { showSavedLogo } from "../intro/SavedLogo";
import type { Exercise } from "../stretch/exercises";
import type { RoutineKey } from "../stretch/routines";
import { StretchScreen } from "../stretch/StretchScreen";
import { noteCourseDay } from "../yoga/courseProgress";
import { chosenRoutine } from "./stretchChoice";
import { useStretchOutbox } from "./useStretchOutbox";

/**
 * A stretching session of the sport «Stretching» over the whole app
 * (TASK-475 part B, ADR-0386), from «Start stretching» in «Draw»: the
 * stretching screen of TASK-466 with the routine ticked there, which asks
 * how long first. As it ends the session is kept and goes to the API, as a
 * workout at the gym (GymWorkoutHost), and the logo says «Saved to My
 * activities»; a session with no exercise held to its end keeps nothing.
 * Those left from before go from here too. `fetchFn` is for the tests.
 */

/**
 * What a session is of: one of the three routines, whose length the screen
 * asks first; or the routine composed from a category of the stretching
 * home (TASK-520, ADR-0415), its exercises and minutes already chosen. A
 * yoga practice is one of these too (TASK-531 part B3, ADR-0426), saved as
 * `yoga`: the only session that says what it is saved as.
 */
export type StretchSession =
  | { routine: RoutineKey }
  | {
      category: string;
      minutes: number;
      exercises: readonly Exercise[];
      activity?: StretchSessionActivity;
    };

const listeners = new Set<(session: StretchSession) => void>();

/** «Start stretching»: the routine ticked on «Draw», unless one is on. */
export function startStretchSession(routine: RoutineKey = chosenRoutine()): void {
  listeners.forEach((listener) => listener({ routine }));
}

/** «Start» on the stretching home or on a category's page: that routine, at
 * once, unless a session is on. A yoga practice says `yoga`; stretching
 * says nothing, as it always did. */
export function startCategorySession(
  category: string,
  minutes: number,
  exercises: readonly Exercise[],
  activity?: StretchSessionActivity,
): void {
  listeners.forEach((listener) =>
    listener(
      activity === undefined
        ? { category, minutes, exercises }
        : { category, minutes, exercises, activity },
    ),
  );
}

/**
 * Told of every session asked for, as the host is; nothing else changes.
 * «Ready today?» (TASK-603 part C1) opens a category or a practice of its
 * own and needs to know whether «Start» was touched there or it was only
 * closed. The returned call stops it.
 */
export function onStretchSessionStart(
  listener: (session: StretchSession) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function StretchSessionHost({ fetchFn }: { fetchFn?: typeof fetch } = {}) {
  const [session, setSession] = useState<StretchSession | null>(null);
  const { save } = useStretchOutbox(fetchFn);
  useEffect(() => {
    const start = (next: StretchSession) => setSession((on) => on ?? next);
    listeners.add(start);
    return () => {
      listeners.delete(start);
    };
  }, []);
  if (session === null) {
    return null;
  }
  return (
    <StretchScreen
      {...("routine" in session
        ? { routine: session.routine }
        : {
            exercises: session.exercises,
            session: { routine: session.category, minutes: session.minutes },
          })}
      onDone={(done) => {
        const kept = save(done, "routine" in session ? undefined : session.activity);
        if (kept === "kept") {
          showSavedLogo();
        }
        // A day of a yoga course is done with a pose held to its end, signed
        // in or not (TASK-531 part C).
        if (kept !== "nothing" && !("routine" in session)) {
          noteCourseDay(session.category);
        }
      }}
      onLeave={() => setSession(null)}
    />
  );
}

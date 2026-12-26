import type { StretchDone } from "../stretch/StretchScreen";
import type { PilatesExercise } from "./exercises";
import type { PilatesSession, SessionPlan, SessionStep } from "./sessions";

/**
 * A pilates session as it goes (TASK-676 part D1, ADR-0492): which exercise,
 * whether one gets in place, moves or turns to the other side, and what was
 * done so far. Pure: every function is given the time, in milliseconds, and
 * gives back the next state, so nothing here waits or ticks.
 *
 * The app does not see the movements: a repetition is one cycle of the
 * figure, counted by the time the figure has moved. A pause stops both.
 */

/** Getting in place, moving, turning to the other side, or at the end. */
export type RunPhase = "prepare" | "move" | "turn" | "done";

/** To turn to the other side, in milliseconds. */
export const TURN_MS = 8000;

export type SessionRun = {
  phase: RunPhase;
  /** Which of the steps, from 0. */
  index: number;
  side: 0 | 1;
  /** How long this phase has gone on, up to `since`. */
  spent: number;
  /** Since when it goes on; null while it does not. */
  since: number | null;
  /** The first touch on «Start when ready»; null before it. */
  startedAt: number | null;
  endedAt: number | null;
  pausedAt: number | null;
  pauses: readonly { from: number; to: number }[];
  /** The repetitions done in each step, its two sides together. Done again
   * after «Previous», a step keeps the most: it is never counted twice. */
  reps: readonly number[];
  /** The steps done to their last repetition. */
  held: readonly boolean[];
};

/** Every exercise of the session in its order, the rounds one after the other. */
export function stepsOf(plan: SessionPlan): SessionStep[] {
  return Array.from({ length: plan.rounds }, () => plan.steps).flat();
}

export function newRun(steps: readonly SessionStep[]): SessionRun {
  return {
    phase: "prepare",
    index: 0,
    side: 0,
    spent: 0,
    since: null,
    startedAt: null,
    endedAt: null,
    pausedAt: null,
    pauses: [],
    reps: steps.map(() => 0),
    held: steps.map(() => false),
  };
}

function spentAt(run: SessionRun, now: number): number {
  return run.spent + (run.since === null ? 0 : Math.max(0, now - run.since));
}

/** The time a phase takes in all; none while one gets in place. */
function phaseMs(run: SessionRun, step: SessionStep): number {
  return run.phase === "turn" ? TURN_MS : step.reps * step.exercise.repMs;
}

/** The repetitions finished on this side. */
function finished(run: SessionRun, step: SessionStep, now: number): number {
  return run.phase === "move"
    ? Math.min(step.reps, Math.floor(spentAt(run, now) / step.exercise.repMs))
    : 0;
}

/** With the repetitions done up to `now` written down. */
function counted(
  run: SessionRun,
  steps: readonly SessionStep[],
  now: number,
): SessionRun {
  const step = steps[run.index];
  if (step === undefined || (run.phase !== "move" && run.phase !== "turn")) {
    return run;
  }
  const done = (run.side === 1 ? step.reps : 0) + finished(run, step, now);
  if (done <= run.reps[run.index]) {
    return run;
  }
  return { ...run, reps: run.reps.map((n, i) => (i === run.index ? done : n)) };
}

/** On without a pause: one still open ends at `now`. */
function unpaused(run: SessionRun, now: number): SessionRun {
  if (run.pausedAt === null) {
    return run;
  }
  return {
    ...run,
    pausedAt: null,
    pauses: [...run.pauses, { from: run.pausedAt, to: Math.max(now, run.pausedAt) }],
  };
}

/** Getting in place for step `index`, or the end after the last one. */
function to(
  run: SessionRun,
  steps: readonly SessionStep[],
  index: number,
  now: number,
): SessionRun {
  if (index >= steps.length) {
    return finish(run, steps, now);
  }
  return {
    ...unpaused(run, now),
    phase: "prepare",
    index: Math.max(0, index),
    side: 0,
    spent: 0,
    since: null,
  };
}

/** «Start when ready»: the figure and the count go. */
export function start(run: SessionRun, now: number): SessionRun {
  if (run.phase !== "prepare") {
    return run;
  }
  return {
    ...unpaused(run, now),
    phase: "move",
    side: 0,
    spent: 0,
    since: now,
    startedAt: run.startedAt ?? now,
  };
}

/** What `now` brings: the other side, the next exercise or the end. The same
 * state when nothing is over yet. */
export function advance(
  run: SessionRun,
  steps: readonly SessionStep[],
  now: number,
): SessionRun {
  const step = steps[run.index];
  if (step === undefined || (run.phase !== "move" && run.phase !== "turn")) {
    return run;
  }
  if (run.since === null || spentAt(run, now) < phaseMs(run, step)) {
    return run;
  }
  if (run.phase === "turn") {
    return { ...run, phase: "move", side: 1, spent: 0, since: now };
  }
  const done = counted(run, steps, now);
  if (step.exercise.sides === 2 && run.side === 0) {
    return { ...done, phase: "turn", side: 1, spent: 0, since: now };
  }
  const held = done.held.map((was, i) => was || i === run.index);
  return to({ ...done, held }, steps, run.index + 1, now);
}

/** Stopped where it is. While one gets in place nothing moves, but the time
 * away is a pause of the session all the same. */
export function pause(run: SessionRun, now: number): SessionRun {
  if (run.pausedAt !== null || run.startedAt === null || run.phase === "done") {
    return run;
  }
  return { ...run, spent: spentAt(run, now), since: null, pausedAt: now };
}

export function resume(run: SessionRun, now: number): SessionRun {
  if (run.pausedAt === null) {
    return run;
  }
  const moving = run.phase === "move" || run.phase === "turn";
  return { ...unpaused(run, now), since: moving ? now : null };
}

/** «Next» and «Skip this exercise»: the repetitions done so far count. */
export function next(
  run: SessionRun,
  steps: readonly SessionStep[],
  now: number,
): SessionRun {
  return to(counted(run, steps, now), steps, run.index + 1, now);
}

/** «Previous»: the exercise before, or this one again when it is the first. */
export function previous(
  run: SessionRun,
  steps: readonly SessionStep[],
  now: number,
): SessionRun {
  return to(counted(run, steps, now), steps, run.index - 1, now);
}

/** To the end, from wherever it is. */
export function finish(
  run: SessionRun,
  steps: readonly SessionStep[],
  now: number,
): SessionRun {
  if (run.phase === "done") {
    return run;
  }
  return {
    ...unpaused(counted(run, steps, now), now),
    phase: "done",
    since: null,
    endedAt: now,
  };
}

/** The time of the session without its pauses, in seconds. */
export function sessionSeconds(run: SessionRun, now: number): number {
  if (run.startedAt === null) {
    return 0;
  }
  const end = run.endedAt ?? run.pausedAt ?? now;
  const away = run.pauses.reduce((sum, { from, to }) => sum + (to - from), 0);
  return Math.max(0, (end - run.startedAt - away) / 1000);
}

/** Every repetition done, and the exercises done to their last one. */
export function totalsOf(run: SessionRun): { exercises: number; reps: number } {
  return {
    exercises: run.held.filter(Boolean).length,
    reps: run.reps.reduce((sum, n) => sum + n, 0),
  };
}

export type BreathNow = {
  way: "in" | "out";
  /** Another one for every breath of the exercise. */
  key: string;
  secondsLeft: number;
};

/** The repetition going on, from 1, and the breath in it. */
export function repNow(
  run: SessionRun,
  exercise: PilatesExercise,
  reps: number,
  now: number,
): { rep: number; breath: BreathNow } {
  const last = reps * exercise.repMs;
  const spent = Math.min(spentAt(run, now), last - 1);
  const rep = Math.floor(spent / exercise.repMs);
  const at = (spent % exercise.repMs) / exercise.repMs;
  const { breaths } = exercise;
  let which = 0;
  breaths.forEach(({ from }, i) => {
    if (from <= at) {
      which = i;
    }
  });
  const until = breaths[which + 1]?.from ?? 1;
  return {
    rep: rep + 1,
    breath: {
      way: breaths[which].way,
      key: `${run.index}-${run.side}-${rep}-${which}`,
      secondsLeft: ((until - at) * exercise.repMs) / 1000,
    },
  };
}

/** The session as the server keeps it: null when nothing of it was begun. */
export function doneOf(run: SessionRun, session: PilatesSession): StretchDone | null {
  const { startedAt, endedAt } = run;
  if (startedAt === null || endedAt === null) {
    return null;
  }
  const since = (ms: number) => Math.max(0, (ms - startedAt) / 1000);
  return {
    routine: session.key,
    minutes: session.minutes,
    startedAt,
    endedAt,
    pauses: run.pauses.map(({ from, to }) => ({
      from_s: since(from),
      to_s: since(to),
    })),
    exercises: totalsOf(run).exercises,
  };
}

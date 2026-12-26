import { exerciseByKey } from "./exercises";
import {
  advance,
  doneOf,
  finish,
  newRun,
  next,
  pause,
  previous,
  repNow,
  resume,
  type SessionRun,
  sessionSeconds,
  start,
  stepsOf,
  totalsOf,
  TURN_MS,
} from "./sessionRun";
import { planOf, SESSIONS, type SessionStep } from "./sessions";

// TASK-676 part D1: the count that follows the figure, without a screen.

function step(key: string, reps: number): SessionStep {
  const exercise = exerciseByKey(key);
  if (exercise === undefined) {
    throw new Error(key);
  }
  return { exercise, reps };
}

/** Ten seconds a repetition, on one side; then five, on both. */
const STEPS = [step("rollUp", 4), step("singleLegCircles", 5)];
const T0 = 1_000_000;

/** The first exercise moving since T0. */
function moving(): SessionRun {
  return start(newRun(STEPS), T0);
}

test("the rounds of a session come one after the other", () => {
  for (const session of SESSIONS) {
    const plan = planOf(session);
    const steps = stepsOf(plan);
    expect(steps).toHaveLength(plan.rounds * session.exercises.length);
    // What the server takes for one session (MAX_EXERCISES).
    expect(steps.length).toBeLessThanOrEqual(100);
  }
});

test("nothing goes on before «Start when ready»", () => {
  const run = newRun(STEPS);
  expect(advance(run, STEPS, T0 + 1e6)).toBe(run);
  expect(sessionSeconds(run, T0 + 1e6)).toBe(0);
  expect(pause(run, T0)).toBe(run);
});

test("a repetition is one cycle of the figure", () => {
  const run = moving();
  const { exercise, reps } = STEPS[0];
  expect(repNow(run, exercise, reps, T0).rep).toBe(1);
  expect(repNow(run, exercise, reps, T0 + 9_999).rep).toBe(1);
  expect(repNow(run, exercise, reps, T0 + 10_000).rep).toBe(2);
  // Never one more than there are, even if a tick comes late.
  expect(repNow(run, exercise, reps, T0 + 99_000).rep).toBe(4);
});

test("the breath is the one of the figure's moment", () => {
  const run = moving();
  const { exercise, reps } = STEPS[0];
  const at = (ms: number) => repNow(run, exercise, reps, T0 + ms).breath;
  expect(at(0)).toMatchObject({ way: "in", secondsLeft: expect.closeTo(1.4) });
  expect(at(1_500).way).toBe("out");
  expect(at(5_500).way).toBe("in");
  expect(at(9_000)).toMatchObject({ way: "out", secondsLeft: expect.closeTo(1) });
  // Each breath is another one, also the same one of the next repetition.
  expect(at(0).key).not.toBe(at(5_500).key);
  expect(at(0).key).not.toBe(at(10_000).key);
});

test("the last repetition over, one gets in place for the next exercise", () => {
  const run = moving();
  expect(advance(run, STEPS, T0 + 39_999)).toBe(run);
  const after = advance(run, STEPS, T0 + 40_000);
  expect(after).toMatchObject({ phase: "prepare", index: 1, reps: [4, 0] });
  expect(after.held).toEqual([true, false]);
  // It waits: no exercise starts by itself.
  expect(advance(after, STEPS, T0 + 1e6)).toBe(after);
});

test("an exercise on both sides turns, and both sides count", () => {
  let run = start(next(moving(), STEPS, T0), T0);
  run = advance(run, STEPS, T0 + 25_000);
  expect(run).toMatchObject({ phase: "turn", side: 1, reps: [0, 5] });
  expect(run.held).toEqual([false, false]);
  expect(advance(run, STEPS, T0 + 25_000 + TURN_MS - 1)).toBe(run);
  const second = T0 + 25_000 + TURN_MS;
  run = advance(run, STEPS, second);
  expect(run).toMatchObject({ phase: "move", side: 1 });
  run = advance(run, STEPS, second + 25_000);
  expect(run).toMatchObject({ phase: "done", endedAt: second + 25_000 });
  expect(totalsOf(run)).toEqual({ exercises: 1, reps: 10 });
});

test("a pause stops the count and the clock, and they go on from there", () => {
  let run = pause(moving(), T0 + 12_000);
  const { exercise, reps } = STEPS[0];
  expect(repNow(run, exercise, reps, T0 + 60_000).rep).toBe(2);
  expect(advance(run, STEPS, T0 + 1e6)).toBe(run);
  expect(sessionSeconds(run, T0 + 60_000)).toBe(12);
  // Paused twice (the button, then out of the app): the first one counts.
  expect(pause(run, T0 + 20_000)).toBe(run);
  run = resume(run, T0 + 60_000);
  expect(sessionSeconds(run, T0 + 61_000)).toBe(13);
  expect(repNow(run, exercise, reps, T0 + 68_000).rep).toBe(3);
  expect(advance(run, STEPS, T0 + 87_999)).toBe(run);
  expect(advance(run, STEPS, T0 + 88_000).index).toBe(1);
});

test("away while getting in place is a pause, and nothing starts on coming back", () => {
  let run = next(moving(), STEPS, T0 + 10_000);
  run = resume(pause(run, T0 + 20_000), T0 + 50_000);
  expect(run).toMatchObject({ phase: "prepare", since: null });
  expect(sessionSeconds(run, T0 + 50_000)).toBe(20);
});

test("«Next» keeps the repetitions done, without the exercise", () => {
  const run = next(moving(), STEPS, T0 + 25_000);
  expect(run).toMatchObject({ phase: "prepare", index: 1 });
  expect(totalsOf(run)).toEqual({ exercises: 0, reps: 2 });
});

test("«Previous» goes back, and an exercise done again is not counted twice", () => {
  let run = advance(moving(), STEPS, T0 + 40_000);
  run = previous(run, STEPS, T0 + 41_000);
  expect(run).toMatchObject({ phase: "prepare", index: 0 });
  run = next(start(run, T0 + 50_000), STEPS, T0 + 71_000);
  expect(totalsOf(run)).toEqual({ exercises: 1, reps: 4 });
  // From the first there is none before: it begins again.
  expect(previous(moving(), STEPS, T0 + 5_000)).toMatchObject({
    phase: "prepare",
    index: 0,
  });
});

test("«Next» on a pause ends the pause", () => {
  const run = next(pause(moving(), T0 + 10_000), STEPS, T0 + 30_000);
  expect(run.pausedAt).toBeNull();
  expect(run.pauses).toEqual([{ from: T0 + 10_000, to: T0 + 30_000 }]);
});

test("what is saved: the session's key, its times, its pauses and its exercises", () => {
  const session = SESSIONS[0];
  expect(doneOf(finish(newRun(STEPS), STEPS, T0), session)).toBeNull();
  let run = resume(pause(moving(), T0 + 5_000), T0 + 8_000);
  run = advance(run, STEPS, T0 + 43_000);
  run = finish(pause(run, T0 + 50_000), STEPS, T0 + 60_000);
  expect(doneOf(run, session)).toEqual({
    routine: session.key,
    minutes: session.minutes,
    startedAt: T0,
    endedAt: T0 + 60_000,
    pauses: [
      { from_s: 5, to_s: 8 },
      { from_s: 50, to_s: 60 },
    ],
    exercises: 1,
  });
  expect(sessionSeconds(run, T0 + 1e6)).toBe(47);
  // Over is over.
  expect(finish(run, STEPS, T0 + 1e6)).toBe(run);
});

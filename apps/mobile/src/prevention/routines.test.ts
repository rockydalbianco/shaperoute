import { grounding } from "../stretch/poses";
import { ALL_EXERCISES } from "../stretch/allExercises";
import { PREVENTION_EXERCISES } from "./exercisesPrevention";
import { routineMinutes, routineOf } from "./routines";
import { ownExerciseKeys, ROUTINE_SIZE, ZONES } from "./zones";

// TASK-634 part B (ADR-0481): eighteen exercises of the section's own, and
// a routine of six for each zone on the stretching screen.

test("the section's exercises are the ones its zones name, each once", () => {
  const keys = PREVENTION_EXERCISES.map((exercise) => exercise.key);
  expect(new Set(keys).size).toBe(18);
  expect([...keys].sort()).toEqual(ownExerciseKeys().sort());
});

test("no key of the section is a stretch's", () => {
  const stretches = new Set(ALL_EXERCISES.map((exercise) => exercise.key));
  for (const { key } of PREVENTION_EXERCISES) {
    expect([key, stretches.has(key)]).toEqual([key, false]);
  }
});

test("every exercise has a name, a short line and a time", () => {
  for (const exercise of PREVENTION_EXERCISES) {
    expect(exercise.name.trim()).not.toBe("");
    expect([exercise.key, exercise.howTo.length <= 110]).toEqual([exercise.key, true]);
    expect(exercise.seconds).toBeGreaterThanOrEqual(20);
    // A movement says how fast it goes; a hold breathes a little.
    expect([exercise.key, exercise.kind === "move"]).toEqual([
      exercise.key,
      exercise.tempoMs !== undefined,
    ]);
    expect(grounding(exercise.pose)).toBeGreaterThanOrEqual(0);
  }
});

test("every zone has a routine of six, under ten minutes", () => {
  for (const zone of ZONES) {
    expect([zone, routineOf(zone).length]).toEqual([zone, ROUTINE_SIZE]);
    const minutes = routineMinutes(zone);
    expect([zone, minutes >= 4 && minutes <= 10]).toEqual([zone, true]);
  }
});

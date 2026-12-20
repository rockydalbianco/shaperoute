import { ALL_EXERCISES, exerciseByKey } from "./allExercises";
import { EXERCISES, MORE_EXERCISES, sessionSeconds } from "./exercises";
import { NEW_EXERCISES } from "./exercisesMore";
import {
  defaultSeconds,
  exerciseAreas,
  ROUTINE_SECONDS,
  routineExercises,
  routineMinutes,
} from "./routineItems";

// TASK-466 part E: a routine someone made, as the stretching screen does it.

test("each exercise is held for the seconds chosen, in the order chosen", () => {
  const { exercises, unknown } = routineExercises([
    { exercise: "hamstring", seconds: 45 },
    { exercise: "quad", seconds: 20 },
  ]);
  expect(unknown).toBe(0);
  expect(exercises.map((one) => [one.key, one.seconds])).toEqual([
    ["hamstring", 45],
    ["quad", 20],
  ]);
  // The rest of the exercise is as the app has it.
  expect(exercises[1].pose).toBe(exerciseByKey("quad")?.pose);
});

test("a key this version does not know is left out and counted", () => {
  const { exercises, unknown } = routineExercises([
    { exercise: "someNewPose", seconds: 30 },
    { exercise: "quad", seconds: 30 },
  ]);
  expect(unknown).toBe(1);
  expect(exercises.map((one) => one.key)).toEqual(["quad"]);
});

test("its minutes are the screen's: holds, both sides, «Get ready»", () => {
  const { exercises } = routineExercises([
    { exercise: "quad", seconds: 60 },
    { exercise: "hamstring", seconds: 60 },
  ]);
  expect(routineMinutes(exercises)).toBe(Math.round(sessionSeconds(exercises) / 60));
  expect(routineMinutes([])).toBe(1);
});

test("a new exercise starts with the hold nearest its own", () => {
  for (const exercise of ALL_EXERCISES) {
    expect(ROUTINE_SECONDS).toContain(defaultSeconds(exercise));
  }
  expect(defaultSeconds({ ...EXERCISES[0], seconds: 25 })).toBe(20);
  expect(defaultSeconds({ ...EXERCISES[0], seconds: 40 })).toBe(45);
  expect(defaultSeconds({ ...EXERCISES[0], seconds: 90 })).toBe(60);
});

test("every stretching exercise is offered once, by area; no yoga pose", () => {
  const areas = exerciseAreas();
  const offered = areas.flatMap((area) => area.exercises.map((one) => one.key));
  const stretches = [...EXERCISES, ...MORE_EXERCISES, ...NEW_EXERCISES].map(
    (one) => one.key,
  );
  expect(offered.length).toBe(new Set(offered).size);
  expect([...offered].sort()).toEqual([...stretches].sort());
  expect(offered.length).toBe(65);
  // The areas are the twelve of «Body», in their order.
  expect(areas[0].category).toBe("neck");
  expect(areas[areas.length - 1].category).toBe("fullBody");
});

import { exerciseByKey } from "../stretch/allExercises";
import { PREVENTION_ON } from "./preventionOn";
import {
  daysSince,
  ownExerciseKeys,
  ROUTINE_SIZE,
  ZONE_EXERCISES,
  ZONES,
} from "./zones";

// TASK-634 part B (ADR-0481): five zones, six exercises each.

test("the section is on since part E, with the user's yes", () => {
  expect(PREVENTION_ON).toBe(true);
});

test("every zone has six different exercises", () => {
  expect(ZONES).toEqual(["shoulder", "knee", "lowerBack", "ankle", "hip"]);
  for (const zone of ZONES) {
    const keys = ZONE_EXERCISES[zone];
    expect([zone, keys.length]).toEqual([zone, ROUTINE_SIZE]);
    expect(new Set(keys).size).toBe(ROUTINE_SIZE);
  }
});

test("the stretches a routine borrows are ones the app has", () => {
  const borrowed = ZONES.flatMap((zone) =>
    ZONE_EXERCISES[zone].filter((key) => !key.startsWith("prev")),
  );
  expect([...new Set(borrowed)].sort()).toEqual([
    "ankleCircles",
    "bridge",
    "calf",
    "calfRaises",
    "catCow",
    "child",
    "hipFlexor",
    "ninetyNinety",
    "shoulder",
  ]);
  for (const key of borrowed) {
    expect([key, exerciseByKey(key) !== undefined]).toEqual([key, true]);
  }
});

test("the section has eighteen exercises of its own", () => {
  expect(ownExerciseKeys()).toHaveLength(18);
});

test("days since a routine was done follow the calendar, not the hours", () => {
  const evening = new Date(2026, 11, 21, 23, 30).getTime();
  const morning = new Date(2026, 11, 22, 6, 0).getTime();
  expect(daysSince(evening, evening)).toBe(0);
  expect(daysSince(evening, morning)).toBe(1);
  expect(daysSince(evening, new Date(2026, 11, 24, 12, 0).getTime())).toBe(3);
  expect(daysSince(morning, evening)).toBe(0);
});

import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import { sessionOn, sessionsOfWeek } from "./program";
import { raceWeeksOf, withoutRaceWeek, withRaceWeek } from "./raceWeek";
import { draftOf, openedPlan, settled } from "./planDraft";

// TASK-704, the user's choice of 2026-12-25: in the last week the race is on
// its day and the day before is free.

const TODAY = "2026-12-25";
const RACE = "2027-04-04"; // a Sunday

const gym = (day: number): GymPlanSession => ({
  day,
  name: `Gym ${day}`,
  items: [{ exercise: "bench_press", kind: "load", sets: 4, reps: 10, load_kg: 40 }],
});
const run = (day: number, kind: "easy" | "long", km: number): GymPlanSession => ({
  day,
  name: `${kind} run`,
  items: [],
  run: { kind, distance_m: km * 1000 },
});

/** The guide's own days: gym Mon, Wed, Fri; runs Tue and Sat (the long). */
function halfOn(on: string, sessions?: GymPlanSession[]): GymProgram {
  return {
    goal: "muscle",
    starts_on: "2026-12-28",
    weeks: 14,
    mode: "load",
    step_kg: 2.5,
    sessions: sessions ?? [
      gym(1),
      run(2, "easy", 4),
      gym(3),
      gym(5),
      run(6, "long", 8),
    ],
    custom: [],
    target: { sport: "run", distance_m: 21_097, on },
  };
}

const daysOf = (sessions: GymPlanSession[]) =>
  sessions.map((one) => [one.day, one.run?.kind ?? one.outing?.kind ?? "gym"]);

test("the race is on Sunday, Saturday is free, the other weeks do not change", () => {
  const plain = halfOn(RACE);
  const program = withRaceWeek(plain);
  expect(program.custom.map((one) => one.week)).toEqual([14]);
  expect(daysOf(sessionsOfWeek(program, 14))).toEqual([
    [1, "gym"],
    [2, "easy"],
    [3, "gym"],
    [5, "gym"],
    [7, "long"],
  ]);
  expect(sessionOn(program, new Date(2027, 3, 4, 9))?.session.run?.distance_m).toBe(
    21_000,
  );
  expect(sessionOn(program, new Date(2027, 3, 3, 9))).toBeNull();
  // The gym of that week as the mode has it: its values do not move.
  expect(sessionsOfWeek(program, 14)[0]).toEqual(sessionsOfWeek(plain, 14)[0]);
  for (let week = 1; week < 14; week += 1) {
    expect(sessionsOfWeek(program, week)).toEqual(sessionsOfWeek(plain, week));
  }
  expect(raceWeeksOf(plain).leftOut).toEqual([]);
});

test("a workout on the race's day or the day before is left out, and said", () => {
  const plain = halfOn(RACE, [run(2, "easy", 4), run(4, "long", 8), gym(6), gym(7)]);
  const { weeks, leftOut } = raceWeeksOf(plain);
  expect(daysOf(weeks[0].sessions)).toEqual([
    [2, "easy"],
    [7, "long"],
  ]);
  expect(leftOut.map((one) => one.day)).toEqual([6, 7]);
  // The race on its day already: only the day before.
  const onDay = raceWeeksOf(halfOn(RACE, [gym(6), run(7, "long", 8)]));
  expect(daysOf(onDay.weeks[0].sessions)).toEqual([[7, "long"]]);
  expect(onDay.leftOut.map((one) => one.day)).toEqual([6]);
});

test("nothing to write: on its day with a free day before, no date, weeks that end elsewhere", () => {
  const fine = halfOn(RACE, [gym(1), run(7, "long", 8)]);
  expect(withRaceWeek(fine)).toBe(fine);
  const { on: _on, ...undated } = fine.target!;
  for (const one of [
    { ...halfOn(RACE), target: undated },
    { ...halfOn(RACE), weeks: 4 },
    { ...halfOn(RACE), weeks: 1, target: { ...fine.target!, on: "2027-01-03" } },
  ]) {
    expect(withRaceWeek(one)).toBe(one);
  }
});

test("a race on a Monday: the Sunday of the week before is free", () => {
  // Monday 5 April: the 15th week.
  const plain = { ...halfOn("2027-04-05", [gym(3), run(7, "long", 8)]), weeks: 15 };
  const program = withRaceWeek(plain);
  expect(program.custom.map((one) => one.week)).toEqual([14, 15]);
  expect(daysOf(sessionsOfWeek(program, 14))).toEqual([[3, "gym"]]);
  expect(daysOf(sessionsOfWeek(program, 15))).toEqual([
    [1, "long"],
    [3, "gym"],
  ]);
  expect(raceWeeksOf(plain).leftOut.map((one) => one.day)).toEqual([7]);
  expect(withoutRaceWeek(program)).toEqual(plain);
});

test("read again it is the guide's, whatever the order of the fields and the answers", () => {
  const plain = halfOn(RACE);
  const program = withRaceWeek(plain);
  const back = JSON.parse(JSON.stringify(program)) as GymProgram;
  back.custom = back.custom.map(({ week, sessions }) => ({
    sessions: sessions.map(({ day, name, ...rest }) => ({ ...rest, name, day })),
    week,
  }));
  expect(withoutRaceWeek(back)).toEqual(plain);
  // «Adapts to how it went»: Monday two steps heavier since. The step is
  // added when the week is read, once.
  const adapt = { days: [{ day: 1, steps: 2 }] } as unknown as GymProgram["adapt"];
  expect(withoutRaceWeek({ ...program, adapt })).toEqual({ ...plain, adapt });
  expect(sessionsOfWeek({ ...program, adapt }, 14)[0]).toEqual(
    sessionsOfWeek({ ...plain, adapt }, 14)[0],
  );
});

test("changed by hand it is not the guide's, and is not written again", () => {
  const program = withRaceWeek(halfOn(RACE));
  const [week] = program.custom;
  const byHand = {
    ...program,
    custom: [{ ...week, sessions: week.sessions.slice(1) }],
  };
  expect(withoutRaceWeek(byHand)).toBe(byHand);
  expect(withRaceWeek(byHand)).toBe(byHand);
});

test("another start, date or long run: one week of the race, the last", () => {
  const opened = openedPlan(withRaceWeek(halfOn(RACE)), false);
  const plain = opened.program;
  const on = (program: GymProgram, startsOn = plain.starts_on) =>
    settled({ ...draftOf(plain, startsOn), program }, opened, TODAY).program;
  const today = on(plain, TODAY);
  expect(today.weeks).toBe(15);
  expect(today.custom.map((one) => one.week)).toEqual([15]);
  const later = { ...plain, target: { ...plain.target!, on: "2027-04-18" } };
  expect(on(later).weeks).toBe(16);
  expect(on(later).custom.map((one) => one.week)).toEqual([16]);
  // By hand it goes with the race too, never left in the middle.
  const [week] = withRaceWeek(plain).custom;
  const byHand = { ...week, sessions: week.sessions.slice(1) };
  expect(on({ ...later, custom: [byHand] }).custom).toEqual([{ ...byHand, week: 16 }]);
});

test("the week as it is written today: a plan kept with it is still the guide's", () => {
  // Nothing in a kept plan says who wrote the week: it is the guide's because
  // the guide would write the same. If this fails, the way the guide writes it
  // changed, and `withoutRaceWeek` has to know this form too, or every plan
  // already kept looks changed by hand.
  const plain = halfOn(RACE);
  const kept: GymProgram["custom"] = [
    {
      week: 14,
      sessions: [
        {
          day: 1,
          name: "Gym 1",
          items: [
            { exercise: "bench_press", kind: "load", sets: 3, reps: 10, load_kg: 40 },
          ],
        },
        {
          day: 2,
          name: "easy run",
          items: [],
          run: { kind: "easy", distance_m: 7500 },
        },
        {
          day: 3,
          name: "Gym 3",
          items: [
            { exercise: "bench_press", kind: "load", sets: 3, reps: 10, load_kg: 40 },
          ],
        },
        {
          day: 5,
          name: "Gym 5",
          items: [
            { exercise: "bench_press", kind: "load", sets: 3, reps: 10, load_kg: 40 },
          ],
        },
        {
          day: 7,
          name: "long run",
          items: [],
          run: { kind: "long", distance_m: 21000 },
        },
      ],
    },
  ];
  expect(withRaceWeek(plain).custom).toEqual(kept);
  expect(withoutRaceWeek({ ...plain, custom: kept })).toEqual(plain);
});

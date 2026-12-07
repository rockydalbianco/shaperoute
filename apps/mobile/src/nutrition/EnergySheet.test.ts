import fixture from "@shaperoute/shared-types/fixtures/activities.json";

import type { Activity } from "../api/activities";
import type { HealthWorkout } from "../health/energyReader";
import { runDistanceLabel } from "../units/format";
import { activityName, startTime, workoutName } from "./EnergySheet";

// The lines of «Energy you use» (TASK-575 D1): the sport and how much of
// it, and when it began.

/** The run of the fixture: 4007 m in 19 minutes. */
const STAR = fixture.activities[0] as unknown as Activity;

function workout(fields: Partial<HealthWorkout>): HealthWorkout {
  return {
    id: "w1",
    activityType: 37,
    startMs: 0,
    endMs: 45 * 60_000,
    kcal: null,
    metres: null,
    ...fields,
  } as HealthWorkout;
}

describe("activityName", () => {
  it("names a run by its distance in the app's units", () => {
    expect(activityName(STAR)).toBe(`Run · ${runDistanceLabel(4007)}`);
  });

  it("names a workout with no track by its time", () => {
    expect(activityName({ ...STAR, activity: "gym", duration_s: 3000 })).toBe(
      "Gym · 50:00",
    );
  });

  it("names a swim with no line a pool swim", () => {
    const swim = {
      ...STAR,
      activity: "swimming",
      distance_m: 800,
      route_preview: null,
      track_preview: [],
    } as Activity;
    expect(activityName(swim)).toBe(`Pool swim · ${runDistanceLabel(800)}`);
  });

  it("reads an activity of an API before sports as a run", () => {
    expect(activityName({ ...STAR, activity: null } as unknown as Activity)).toBe(
      `Run · ${runDistanceLabel(4007)}`,
    );
  });
});

describe("startTime", () => {
  it("is the start on the phone's clock, as the app's language writes it", () => {
    const started = new Date(2026, 10, 23, 7, 5).toISOString();
    expect(startTime({ ...STAR, started_at: started })).toBe("7:05 AM");
  });

  it("is empty for a start that is no date", () => {
    expect(startTime({ ...STAR, started_at: "not a date" })).toBe("");
  });
});

describe("workoutName", () => {
  it("names a workout of a sport MuW knows, by its distance", () => {
    expect(workoutName(workout({ activityType: 13, metres: 21_400 }))).toBe(
      `Bike · ${runDistanceLabel(21_400)}`,
    );
  });

  it("names a workout without distance by its time", () => {
    expect(workoutName(workout({ activityType: 50 }))).toBe("Gym · 45:00");
    expect(workoutName(workout({ activityType: 37, metres: 0 }))).toBe("Run · 45:00");
  });

  it("calls a sport MuW does not know a workout", () => {
    expect(workoutName(workout({ activityType: 9999 }))).toBe("Workout · 45:00");
  });
});

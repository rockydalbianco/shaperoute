import { fireEvent, render, screen } from "@testing-library/react-native";

import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import type { FileTrack } from "./fileTrack";
import { HealthWorkoutList, type TracklessRows } from "./HealthWorkoutList";

// «From Apple Health» with the workouts with no route (TASK-672 part A2):
// the ones MuW can add are picked, the others stay grey with why, and one
// added already says so. Without `trackless` the list is the one of
// HealthWorkoutList.test.tsx.

const START = Date.UTC(2026, 11, 6, 7, 0);
const NOW = START + 86_400_000;
const GYM_KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed";

function workout(changes: Partial<RouteWorkout>): RouteWorkout {
  return {
    id: "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
    startMs: START,
    endMs: START + 45 * 60_000,
    metres: null,
    sourceName: "Apple Watch",
    sport: null,
    hasRoute: false,
    activityType: 50,
    kcal: 310,
    durationS: 2700,
    poolLengthM: null,
    ...changes,
  };
}

const GYM = workout({});
const DANCE = workout({ id: "2B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED", activityType: 14 });
const SWIM_NO_METRES = workout({
  id: "3B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  activityType: 46,
});
const LONG_YOGA = workout({
  id: "4B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  activityType: 57,
  startMs: START - 5 * 3_600_000,
  endMs: START,
});
const OLD_GYM = workout({
  id: "5B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  startMs: Date.UTC(2019, 5, 1, 7, 0),
  endMs: Date.UTC(2019, 5, 1, 8, 0),
});
const TRACK: FileTrack = {
  points: [
    { point: [46.01, 11.3], timeMs: START },
    { point: [46.011, 11.3], timeMs: START + 10_000 },
  ],
  sport: "swimming",
};

function fake(workouts: RouteWorkout[]): HealthRoutes {
  return {
    ask: jest.fn(async () => undefined),
    workouts: jest.fn(async () => workouts),
    track: jest.fn(async () => TRACK),
  };
}

function rows(changes: Partial<TracklessRows> = {}) {
  return {
    added: jest.fn(() => false),
    alreadyKept: jest.fn(async () => false),
    onPick: jest.fn(),
    ...changes,
  };
}

async function show(workouts: RouteWorkout[], trackless?: TracklessRows) {
  const onPick = jest.fn();
  await render(
    <HealthWorkoutList
      routes={fake(workouts)}
      onPick={onPick}
      trackless={trackless}
      nowMs={() => NOW}
    />,
  );
  await screen.findByTestId("health-workouts");
  return onPick;
}

function row(workout: RouteWorkout) {
  return screen.getByTestId(`health-workout-${workout.id}`);
}

test("without the switch a workout at the gym stays grey, as always", async () => {
  await show([GYM]);
  expect(row(GYM)).toBeDisabled();
  expect(screen.getByText("No route in Apple Health")).toBeTruthy();
});

test("a workout MuW can add is picked: asked by its key, then to its form", async () => {
  const trackless = rows();
  const onPick = await show([GYM], trackless);
  expect(row(GYM)).toBeEnabled();
  expect(screen.queryByText("No route in Apple Health")).toBeNull();
  await fireEvent.press(row(GYM));
  expect(trackless.alreadyKept).toHaveBeenCalledWith(GYM_KEY);
  expect(trackless.onPick).toHaveBeenCalledWith(GYM);
  // Not the way of a route.
  expect(onPick).not.toHaveBeenCalled();
});

test("one among the activities the phone knows says «Already added»", async () => {
  const trackless = rows({ added: jest.fn((key: string) => key === GYM_KEY) });
  await show([GYM], trackless);
  expect(row(GYM)).toBeDisabled();
  expect(screen.getByText("Already added")).toBeTruthy();
});

test("one the API has already says «Already added» at the tap, and no form opens", async () => {
  const trackless = rows({ alreadyKept: jest.fn(async () => true) });
  await show([GYM], trackless);
  await fireEvent.press(row(GYM));
  expect(await screen.findByText("Already added")).toBeTruthy();
  expect(row(GYM)).toBeDisabled();
  expect(trackless.onPick).not.toHaveBeenCalled();
});

test("when the API cannot say, the form opens: the key keeps it from entering twice", async () => {
  const trackless = rows({
    alreadyKept: jest.fn(async () => {
      throw new Error("offline");
    }),
  });
  await show([GYM], trackless);
  await fireEvent.press(row(GYM));
  expect(trackless.onPick).toHaveBeenCalledWith(GYM);
});

test("the others stay grey, each with why", async () => {
  await show([DANCE, SWIM_NO_METRES, LONG_YOGA, OLD_GYM], rows());
  for (const one of [DANCE, SWIM_NO_METRES, LONG_YOGA, OLD_GYM]) {
    expect(row(one)).toBeDisabled();
  }
  expect(screen.getByText("No route in Apple Health")).toBeTruthy();
  expect(screen.getByText("No distance in Apple Health")).toBeTruthy();
  expect(screen.getByText("Longer than 4 hours")).toBeTruthy();
  expect(screen.getByText("Can't be added")).toBeTruthy();
});

test("added without its route, then with one in Health: still «Already added», never twice", async () => {
  // The same row of Health, now with a route: the same activity.
  const swim = workout({
    activityType: 46,
    metres: 1500,
    sport: "swimming",
    hasRoute: true,
  });
  const trackless = rows({ added: jest.fn((key: string) => key === GYM_KEY) });
  const onPick = await show([swim], trackless);
  expect(row(swim)).toBeDisabled();
  expect(screen.getByText("Already added")).toBeTruthy();
  await fireEvent.press(row(swim));
  expect(onPick).not.toHaveBeenCalled();
});

test("taken away from MuW, the workout with a route can be added again", async () => {
  const swim = workout({
    activityType: 46,
    metres: 1500,
    sport: "swimming",
    hasRoute: true,
  });
  const onPick = await show([swim], rows());
  await fireEvent.press(row(swim));
  expect(onPick).toHaveBeenCalledWith(TRACK);
});

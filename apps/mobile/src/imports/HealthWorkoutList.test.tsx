import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import type { FileTrack } from "./fileTrack";
import { HealthWorkoutList } from "./HealthWorkoutList";

// The list of «From Apple Health» (TASK-598 part A, ex TASK-312 D): the
// workouts of other apps, the ones without a route in grey with why.

const START = Date.UTC(2026, 11, 6, 7, 0);

const COROS_RUN: RouteWorkout = {
  id: "coros",
  startMs: START,
  endMs: START + 40 * 60_000,
  metres: 8200,
  sourceName: "COROS",
  sport: "running",
  hasRoute: true,
};

const GARMIN_RIDE: RouteWorkout = {
  id: "garmin",
  startMs: START - 86_400_000,
  endMs: START - 86_400_000 + 3_600_000,
  metres: 30_000,
  sourceName: "Garmin Connect",
  sport: "cycling",
  hasRoute: false,
};

const TRACK: FileTrack = {
  points: [
    { point: [46.01, 11.3], timeMs: START },
    { point: [46.011, 11.3], timeMs: START + 10_000 },
  ],
  sport: "running",
};

function fake(
  workouts: RouteWorkout[] | Error,
  track: FileTrack | null = TRACK,
): HealthRoutes & { ask: jest.Mock; track: jest.Mock } {
  return {
    ask: jest.fn(async () => undefined),
    workouts: jest.fn(async () => {
      if (workouts instanceof Error) {
        throw workouts;
      }
      return workouts;
    }),
    track: jest.fn(async () => track),
  };
}

test("it asks to read, then lists the workouts; the ones without a route in grey", async () => {
  const routes = fake([COROS_RUN, GARMIN_RIDE]);
  await render(<HealthWorkoutList routes={routes} onPick={jest.fn()} />);
  expect(await screen.findByText("Run · COROS")).toBeTruthy();
  expect(routes.ask).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/8\.20 km$/)).toBeTruthy();
  expect(screen.getByText("Bike · Garmin Connect")).toBeTruthy();
  expect(screen.getAllByText("No route in Apple Health")).toHaveLength(1);
  expect(screen.getByTestId("health-workout-garmin")).toBeDisabled();
  expect(
    screen.getByText(
      "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.",
    ),
  ).toBeTruthy();
});

test("without a route the workout's words dim, the reason stays readable (TASK-675)", async () => {
  await render(
    <HealthWorkoutList routes={fake([COROS_RUN, GARMIN_RIDE])} onPick={jest.fn()} />,
  );
  await screen.findByText("Bike · Garmin Connect");
  const light = (props: { style?: unknown }) =>
    (StyleSheet.flatten(props.style as object) as { opacity?: number }).opacity ?? 1;
  expect(light(screen.getByText("Bike · Garmin Connect").props)).toBe(0.5);
  expect(light(screen.getByText(/30\.\d+ km$/).props)).toBe(0.5);
  expect(light(screen.getByText("No route in Apple Health").props)).toBe(1);
  // The row itself is whole: dimmed, it would take the reason with it.
  const row = screen.getByTestId("health-workout-garmin");
  expect(light(row.props)).toBe(1);
  // For VoiceOver: still off, and named by all its words, the reason too.
  expect(row.props.accessibilityState.disabled).toBe(true);
  expect(row.props.accessibilityLabel).toBeUndefined();
  expect(row).toHaveTextContent(/No route in Apple Health$/);
  // One with a route keeps its full light.
  expect(light(screen.getByText("Run · COROS").props)).toBe(1);
});

test("a workout with a route, tapped, gives its track", async () => {
  const routes = fake([COROS_RUN]);
  const onPick = jest.fn();
  await render(<HealthWorkoutList routes={routes} onPick={onPick} />);
  await fireEvent.press(await screen.findByTestId("health-workout-coros"));
  expect(routes.track).toHaveBeenCalledWith("coros");
  expect(onPick).toHaveBeenCalledWith(TRACK);
});

test("a route that is not there after all turns the row grey", async () => {
  const onPick = jest.fn();
  await render(<HealthWorkoutList routes={fake([COROS_RUN], null)} onPick={onPick} />);
  await fireEvent.press(await screen.findByTestId("health-workout-coros"));
  expect(onPick).not.toHaveBeenCalled();
  expect(screen.getByText("No route in Apple Health")).toBeTruthy();
  expect(screen.getByTestId("health-workout-coros")).toBeDisabled();
});

test("with no workouts it says so", async () => {
  await render(<HealthWorkoutList routes={fake([])} onPick={jest.fn()} />);
  expect(
    await screen.findByText("No workouts from other apps in Apple Health."),
  ).toBeTruthy();
});

test("a reading that fails says so", async () => {
  await render(
    <HealthWorkoutList routes={fake(new Error("no store"))} onPick={jest.fn()} />,
  );
  expect(await screen.findByText("Something went wrong.")).toBeTruthy();
});

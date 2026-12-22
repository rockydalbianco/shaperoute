import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import type { FileTrack } from "./fileTrack";
import {
  forgetHealthRoutesRead,
  HealthWorkoutList,
  MAPPED_ROWS,
} from "./HealthWorkoutList";

// The list of «From Apple Health» (TASK-598 part A, ex TASK-312 D): the
// workouts of other apps, the ones without a route in grey with why.

const START = Date.UTC(2026, 11, 6, 7, 0);

beforeEach(() => {
  forgetHealthRoutesRead();
});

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
  expect(screen.getByText(/8\.20 km · 40 min$/)).toBeTruthy();
  expect(screen.getByText("Bike · Garmin Connect")).toBeTruthy();
  expect(screen.getAllByText("No route in Apple Health")).toHaveLength(1);
  expect(screen.getByTestId("health-workout-garmin")).toBeDisabled();
  expect(
    screen.getByText(
      "Missing a workout? In the Health app, allow MuW to read workouts and workout routes.",
    ),
  ).toBeTruthy();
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

// TASK-621 part B: the days, the sport's sign, the little maps.

test("the workouts sit under their day, with the sport's sign", async () => {
  await render(
    <HealthWorkoutList routes={fake([COROS_RUN, GARMIN_RIDE])} onPick={jest.fn()} />,
  );
  await screen.findByText("Run · COROS");
  expect(screen.getAllByRole("header")).toHaveLength(2);
  expect(
    screen.getByTestId("sport-icon-running", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(
    screen.getByTestId("sport-icon-cycling", { includeHiddenElements: true }),
  ).toBeTruthy();
});

test("a workout with a route gets its little map; one without does not", async () => {
  const routes = fake([COROS_RUN, GARMIN_RIDE]);
  await render(<HealthWorkoutList routes={routes} onPick={jest.fn()} />);
  expect(await screen.findByTestId("health-map-coros")).toBeTruthy();
  expect(screen.queryByTestId("health-map-garmin")).toBeNull();
  // Only the routes Apple Health has are read.
  expect(routes.track).toHaveBeenCalledTimes(1);
  expect(routes.track).toHaveBeenCalledWith("coros");
});

test("a route read for the map is not read again: not on a tap, not on a new list", async () => {
  const routes = fake([COROS_RUN]);
  const onPick = jest.fn();
  const first = await render(<HealthWorkoutList routes={routes} onPick={onPick} />);
  await screen.findByTestId("health-map-coros");
  await fireEvent.press(screen.getByTestId("health-workout-coros"));
  expect(onPick).toHaveBeenCalledWith(TRACK);
  await first.unmount();
  await render(<HealthWorkoutList routes={routes} onPick={jest.fn()} />);
  await screen.findByTestId("health-map-coros");
  expect(routes.track).toHaveBeenCalledTimes(1);
});

test("the routes are read one at a time, and only for the rows at the top", async () => {
  const many: RouteWorkout[] = Array.from({ length: MAPPED_ROWS + 3 }, (_, i) => ({
    ...COROS_RUN,
    id: `w${i}`,
    startMs: START - i * 3_600_000,
  }));
  let going = 0;
  let most = 0;
  const routes = fake(many);
  routes.track.mockImplementation(async () => {
    going += 1;
    most = Math.max(most, going);
    await new Promise((done) => setTimeout(done, 1));
    going -= 1;
    return TRACK;
  });
  await render(<HealthWorkoutList routes={routes} onPick={jest.fn()} />);
  await screen.findByTestId(`health-map-w${MAPPED_ROWS - 1}`);
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(most).toBe(1);
  expect(routes.track).toHaveBeenCalledTimes(MAPPED_ROWS);
  expect(screen.queryByTestId(`health-map-w${MAPPED_ROWS}`)).toBeNull();
});

test("a route that fails leaves the row without a map, and says nothing", async () => {
  const routes = fake([COROS_RUN]);
  routes.track.mockRejectedValueOnce(new Error("no route"));
  await render(<HealthWorkoutList routes={routes} onPick={jest.fn()} />);
  await screen.findByText("Run · COROS");
  await act(async () => {
    await new Promise((done) => setTimeout(done, 5));
  });
  expect(screen.queryByTestId("health-map-coros")).toBeNull();
  expect(screen.queryByText("Something went wrong.")).toBeNull();
  expect(screen.queryByText("No route in Apple Health")).toBeNull();
});

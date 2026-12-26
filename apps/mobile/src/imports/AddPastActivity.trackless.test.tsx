import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { HealthRoutes, RouteWorkout } from "../health/workoutRoutes";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { AddPastActivity } from "./AddPastActivity";

// «From Apple Health» in «Add past activity» with the workouts with no
// route (TASK-672 part A2): off, the list is today's; on, a workout at the
// gym opens the form without a map and «Add» keeps it.

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native-view-shot");
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));
jest.mock("../health/heartModules", () => ({ heartReader: () => null }));

const signedIn = session as Session;
const START = Date.UTC(2026, 10, 5, 17, 0);
const KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed";

const GYM: RouteWorkout = {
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
};

const SAVED = {
  id: KEY,
  started_at: new Date(START).toISOString(),
  duration_s: 2700,
  rests: 0,
  rest_s: 0,
  show_exercises: true,
  sets: [],
  source: "file",
};

function routes(): HealthRoutes {
  return {
    ask: jest.fn(async () => undefined),
    workouts: jest.fn(async () => [GYM]),
    track: jest.fn(async () => null),
  };
}

const follows = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedIn", session: signedIn },
    sessionEnded: () => {},
  },
  openProfile: () => {},
} as unknown as FollowsDoor;

async function show(
  trackless: boolean | undefined,
  door: Partial<ActivitiesDoor> = {},
  fetchFn: jest.Mock = answers(),
) {
  const whole = {
    signedIn: true,
    owner: signedIn.user.id,
    list: [],
    refresh: jest.fn(),
    recordImported: jest.fn(() => true),
    alreadyKept: jest.fn(async () => false),
    ...door,
  } as unknown as ActivitiesDoor;
  await render(
    <FollowsContext.Provider value={follows}>
      <ActivitiesContext.Provider value={whole}>
        <AddPastActivity
          available={false}
          routes={routes()}
          trackless={trackless}
          fetchFn={fetchFn as unknown as typeof fetch}
        />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Add past activity" }));
  await fireEvent.press(screen.getByTestId("add-from-health"));
  await screen.findByTestId("health-workouts");
  return whole;
}

const row = () => screen.getByTestId(`health-workout-${GYM.id}`);

test("off, as on every build, the workout at the gym stays grey", async () => {
  await show(undefined);
  expect(row()).toBeDisabled();
  expect(screen.getByText("No route in Apple Health")).toBeTruthy();
});

test("on, it opens the form without a map; «Back to the list» returns", async () => {
  const door = await show(true);
  await fireEvent.press(row());
  expect(door.alreadyKept).toHaveBeenCalledWith(KEY);
  expect(await screen.findByTestId("trackless-form")).toBeTruthy();
  expect(screen.queryByTestId("imported-form")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-back"));
  expect(await screen.findByTestId("health-workouts")).toBeTruthy();
});

test("on, «Add» sends it under Health's id and closes", async () => {
  const fetchFn = answers({ status: 201, body: SAVED }, new Error("offline"));
  const door = await show(true, {}, fetchFn);
  await fireEvent.press(row());
  await fireEvent.press(await screen.findByTestId("trackless-add"));
  await act(async () => {});
  expect(String(fetchFn.mock.calls[0][0])).toBe(`http://api/me/gym-sessions/${KEY}`);
  expect(door.refresh).toHaveBeenCalled();
  expect(screen.queryByTestId("trackless-form")).toBeNull();
});

test("on, one among «My activities» says «Already added»", async () => {
  await show(true, { list: [{ id: KEY }] as unknown as ActivitiesDoor["list"] });
  expect(row()).toBeDisabled();
  expect(screen.getByText("Already added")).toBeTruthy();
});

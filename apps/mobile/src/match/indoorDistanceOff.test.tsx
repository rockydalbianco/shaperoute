/**
 * The distance from Apple Health kept off at the end of a match indoors
 * until the 1.3.0 build (TASK-552 part B6b, health/matchDistanceOn.ts):
 * the 1.2.2 binary's Health text does not name it. Off, the end never asks
 * Health for the metres walked and run, so no sheet names them, and reads
 * none; the heart rate is read as today. On, the phone's reader as before.
 */
import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { DistanceReader } from "../health/distanceReader";
import type { HeartReader } from "../health/heartSamples";
import { MATCH_DISTANCE_ON, matchDistanceReader } from "../health/matchDistanceOn";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { newBasket, withBasketSetup } from "./basketState";
import { IndoorMatchHost } from "./IndoorMatchHost";
import { forgetHeldCourtIndoor, startCourtIndoor } from "./useCourtIndoor";
import { forgetHeldIndoorMatch, startIndoorMatch } from "./useIndoorMatch";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));
jest.mock("./courtOn", () => ({ COURT_MATCHES_ON: true }));

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

/** The phone's reader of the metres, as Health would give them. */
const mockDistance = {
  store: "apple",
  available: jest.fn(async () => true),
  ask: jest.fn(async () => {}),
  metres: jest.fn(async () => 2450),
};
/** The phone's reader of the heart rate. */
const mockHeart = {
  store: "apple",
  available: async () => true,
  ask: jest.fn(async () => {}),
  samples: jest.fn(async (fromMs: number) => [
    { fromMs: fromMs + MIN, toMs: fromMs + MIN, bpm: 140 },
    { fromMs: fromMs + 2 * MIN, toMs: fromMs + 2 * MIN, bpm: 160 },
  ]),
};
jest.mock("../health/distanceModules", () => ({
  distanceReader: () => mockDistance as unknown as DistanceReader,
}));
jest.mock("../health/heartModules", () => ({
  heartReader: () => mockHeart as unknown as HeartReader,
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;

function doors(children: React.ReactNode) {
  return (
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: signedIn },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={
          {
            signedIn: true,
            owner: signedIn.user.id,
            refresh: jest.fn(),
            signIn: jest.fn(),
          } as unknown as ActivitiesDoor
        }
      >
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  files.clear();
  setCurrentOwner(signedIn.user.id);
  forgetHeldIndoorMatch();
  forgetHeldCourtIndoor();
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
});

test("off until the 1.3.0 build", () => {
  expect(MATCH_DISTANCE_ON).toBe(false);
  expect(matchDistanceReader()).toBeNull();
  expect(matchDistanceReader(true)).toBe(mockDistance);
});

test("football indoors: no distance asked or read, the heart rate as today", async () => {
  startIndoorMatch(
    "futsal",
    { format: null, team: null, opponent: null, position: null },
    T0,
  );
  await render(doors(<IndoorMatchHost />));
  await fireEvent.press(screen.getByText("1st half"));
  await wait(20 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByText("160")).toBeTruthy());
  expect(screen.getByText("150")).toBeTruthy();
  expect(mockHeart.samples).toHaveBeenCalled();
  expect(mockDistance.ask).not.toHaveBeenCalled();
  expect(mockDistance.metres).not.toHaveBeenCalled();
  expect(screen.queryByText(/\(estimate\)/)).toBeNull();
});

test("basketball indoors: no distance asked or read, the heart rate as today", async () => {
  startCourtIndoor(
    withBasketSetup(newBasket(T0), { team: null, opponent: null, position: null }),
    T0,
  );
  await render(doors(<IndoorMatchHost />));
  await fireEvent.press(screen.getByText("Q1"));
  await wait(20 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByText("160")).toBeTruthy());
  expect(screen.getByText("150")).toBeTruthy();
  expect(mockHeart.samples).toHaveBeenCalled();
  expect(mockDistance.ask).not.toHaveBeenCalled();
  expect(mockDistance.metres).not.toHaveBeenCalled();
  expect(screen.queryByText(/\(estimate\)/)).toBeNull();
});

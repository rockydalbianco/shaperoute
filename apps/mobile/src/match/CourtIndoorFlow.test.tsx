/**
 * A match of basketball, tennis or padel indoors from the sheet to «Save»
 * (TASK-552 part D1b-A): «Indoors» on the sheet only with the court matches
 * on, remembered for each sport; the match over the app with its board and
 * «Stop» held; its end with the score of its sport, the metres «(estimate)»
 * and the heart rate from Health; «Save» sends its run and then its match.
 */
import type { Session } from "@shaperoute/shared-types";
import example from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { DistanceReader } from "../health/distanceReader";
import type { HeartReader } from "../health/heartSamples";
import { emptyTrack } from "../navigation/trackRecorder";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { BasketLive } from "./BasketLive";
import { newBasket, withBasketSetup } from "./basketState";
import { loadCourtIndoorChoice } from "./courtIndoorChoice";
import { loadCourtIndoorOutbox } from "./courtIndoorOut";
import { loadCourtIndoor } from "./courtIndoorStore";
import { loadCourtMatch } from "./courtStore";
import { IndoorMatchHost } from "./IndoorMatchHost";
import { TennisLive } from "./TennisLive";
import { newTennis, withTennisSetup } from "./tennisState";
import { loadTennisMatch } from "./tennisStore";
import { forgetHeldCourtIndoor, startCourtIndoor } from "./useCourtIndoor";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const mockSwitch = { on: true };

jest.mock("./courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockSwitch.on;
  },
}));

let mockPlayOn = false;
jest.mock("./play/courtPlayOn", () => ({ courtPlayOn: () => mockPlayOn }));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const API = "http://api";
const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;
const NOTE =
  "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.";
const refresh = jest.fn();

function doors(children: React.ReactNode) {
  return (
    <FollowsContext.Provider
      value={
        {
          apiUrl: API,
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
            owner: OWNER,
            refresh,
            signIn: jest.fn(),
          } as unknown as ActivitiesDoor
        }
      >
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

const distance: DistanceReader = {
  store: "apple",
  available: async () => true,
  ask: async () => {},
  metres: async () => 3100,
};

const heart: HeartReader = {
  store: "apple",
  available: async () => true,
  ask: async () => {},
  samples: async (fromMs) =>
    [140, 170].map((bpm, i) => ({
      fromMs: fromMs + (i + 1) * MIN,
      toMs: fromMs + (i + 1) * MIN,
      bpm,
    })),
};

function api() {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push({ path, body });
    const answer = path.startsWith("/me/indoor-court-matches/")
      ? {
          id: "r1",
          activity: body.activity,
          started_at: String(body.started_at),
          duration_s: 1200,
          distance_m: Number(body.distance_m ?? 0),
        }
      : {
          format: null,
          sets: null,
          ...example,
          id: "r1",
          activity: "basketball",
          updated_at: "2026-12-04T20:00:00Z",
        };
    return Response.json(answer, { status: 201 });
  }) as unknown as jest.Mock & typeof fetch;
  return { calls, fetchFn };
}

async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  files.clear();
  mockSwitch.on = true;
  setCurrentOwner(OWNER);
  forgetHeldCourtIndoor();
  refresh.mockClear();
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
});

test("switched off, the sheets have no «Indoors» and the match is never indoors", async () => {
  mockSwitch.on = false;
  const basket = await render(doors(<BasketLive track={emptyTrack()} />));
  expect(screen.queryByTestId("court-indoors")).toBeNull();
  await fireEvent.press(screen.getByText("Done"));
  expect(loadCourtIndoor()).toBeNull();
  expect(screen.getByTestId("basket-live")).toBeTruthy();
  await basket.unmount();
  await render(doors(<TennisLive sport="padel" track={emptyTrack()} />));
  expect(screen.queryByTestId("court-indoors")).toBeNull();
});

test("switched off, a choice left on the phone does not play indoors", async () => {
  mockSwitch.on = true;
  const before = await render(
    doors(<TennisLive sport="tennis" track={emptyTrack()} />),
  );
  await fireEvent(screen.getByTestId("court-indoors"), "valueChange", true);
  await before.unmount();
  mockSwitch.on = false;
  await render(doors(<TennisLive sport="tennis" track={emptyTrack()} />));
  await fireEvent.press(screen.getByText("Done"));
  expect(loadCourtIndoor()).toBeNull();
  expect(screen.getByTestId("tennis-live")).toBeTruthy();
});

test("basketball: «Indoors» on is remembered, and «Done» starts the match indoors", async () => {
  await render(doors(<BasketLive track={emptyTrack()} />));
  expect(screen.queryByText(NOTE)).toBeNull();
  await fireEvent(screen.getByTestId("court-indoors"), "valueChange", true);
  expect(loadCourtIndoorChoice().basketball).toBe(true);
  expect(loadCourtIndoorChoice().tennis).toBe(false);
  expect(screen.getByText(NOTE)).toBeTruthy();
  await fireEvent.press(screen.getByText("Done"));
  expect(loadCourtIndoor()?.match).toMatchObject({
    sport: "basketball",
    endedMs: null,
  });
  expect(loadCourtMatch()).toBeNull();
});

test("padel: «Done» with «Indoors» starts the first set indoors, side kept", async () => {
  await render(doors(<TennisLive sport="padel" track={emptyTrack()} />));
  await fireEvent(screen.getByTestId("court-indoors"), "valueChange", true);
  await fireEvent.press(screen.getByText("Done"));
  const indoor = loadCourtIndoor();
  expect(indoor?.match.sport).toBe("padel");
  expect(indoor?.match.endedMs).toBeNull();
  expect(loadTennisMatch()).toBeNull();
});

test("«Indoors» off, basketball goes on with the recording as before", async () => {
  await render(doors(<BasketLive track={emptyTrack()} />));
  await fireEvent.press(screen.getByText("Done"));
  expect(loadCourtIndoor()).toBeNull();
  expect(screen.getByTestId("basket-live")).toBeTruthy();
});

test("basketball over the app: quarter, taps, «Stop» held, its end, «Save»", async () => {
  const { calls, fetchFn } = api();
  startCourtIndoor(
    withBasketSetup(newBasket(T0), {
      team: "Bar Sport",
      opponent: null,
      position: null,
    }),
    T0,
  );
  await render(
    doors(<IndoorMatchHost fetchFn={fetchFn} distance={distance} heart={heart} />),
  );
  expect(screen.getByTestId("court-indoor")).toBeTruthy();
  expect(screen.getByTestId("court-indoor-clock").props.children).toBe("0:00");
  await fireEvent.press(screen.getByText("Q1"));
  await wait(10 * MIN);
  expect(screen.getByTestId("court-indoor-clock").props.children).toBe("10:00");
  await fireEvent.press(screen.getByLabelText("3 points: 0"));
  await wait(10 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByTestId("court-indoor-end")).toBeTruthy());
  await waitFor(() => expect(screen.getByText("3.10 km (estimate)")).toBeTruthy());
  expect(screen.getByText("20:00")).toBeTruthy();
  expect(screen.getByText("Points scored")).toBeTruthy();
  expect(screen.getByText("155")).toBeTruthy();
  expect(screen.getByText("170")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("court-indoor-save"));
  await waitFor(() => expect(calls).toHaveLength(2));
  const key = calls[0].path.split("/").pop();
  expect(calls.map((call) => call.path)).toEqual([
    `/me/indoor-court-matches/${key}`,
    `/me/court-matches/${key}`,
  ]);
  expect(calls[0].body).toMatchObject({
    activity: "basketball",
    distance_m: 3100,
    heart_avg_bpm: 155,
    heart_max_bpm: 170,
  });
  expect(calls[1].body).toMatchObject({ team: "Bar Sport", score_us: 3 });
  expect(loadCourtIndoor()).toBeNull();
  await waitFor(() => expect(loadCourtIndoorOutbox()).toEqual([]));
  expect(screen.queryByTestId("court-indoor-end")).toBeNull();
});

test("«Keep running» goes back to the match, «Discard» lets it go", async () => {
  const { calls, fetchFn } = api();
  startCourtIndoor(
    withBasketSetup(newBasket(T0), { team: null, opponent: null, position: null }),
    T0,
  );
  await render(
    doors(<IndoorMatchHost fetchFn={fetchFn} distance={null} heart={null} />),
  );
  await fireEvent.press(screen.getByText("Q1"));
  await wait(5 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  expect(screen.queryByText(/\(estimate\)/)).toBeNull();
  await fireEvent.press(screen.getByTestId("court-indoor-resume"));
  expect(screen.getByTestId("court-indoor")).toBeTruthy();
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await fireEvent.press(screen.getByTestId("court-indoor-discard"));
  await fireEvent.press(screen.getByTestId("court-indoor-discard-sure"));
  expect(loadCourtIndoor()).toBeNull();
  expect(screen.queryByTestId("court-indoor-end")).toBeNull();
  expect(calls).toEqual([]);
});

test("padel indoors on the playing screen: points, «Stop» held, its end", async () => {
  mockPlayOn = true;
  startCourtIndoor(
    withTennisSetup(
      newTennis("padel", T0),
      { format: null, side: null, team: null, opponent: null },
      T0,
    ),
    T0,
  );
  await render(doors(<IndoorMatchHost distance={distance} heart={heart} />));
  expect(screen.getByTestId("play-screen")).toBeTruthy();
  expect(screen.queryByTestId("court-indoor")).toBeNull();
  await wait(10 * MIN);
  expect(screen.getByTestId("play-time")).toHaveTextContent("10:00");
  await fireEvent.press(screen.getByTestId("play-point-us"));
  expect(screen.getByLabelText("Us: 15")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Stop"));
  expect(loadCourtIndoor()?.match.endedMs).toBeNull();
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByTestId("court-indoor-end")).toBeTruthy());
  mockPlayOn = false;
});

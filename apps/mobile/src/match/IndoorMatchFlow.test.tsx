/**
 * A match indoors from the sheet to «Save» (TASK-552 part B6b, ADR-0436):
 * «Indoors» on the sheet, remembered; the match over the app with its
 * whistle and taps and «Stop» held; its end with the metres «(estimate)»
 * and the heart rate from Health, or its time alone; «Save» sends its run
 * and then its match; «Discard» and «Keep running».
 */
import type { Session } from "@shaperoute/shared-types";
import matchFixture from "@shaperoute/shared-types/fixtures/match.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { DistanceReader } from "../health/distanceReader";
import type { HeartReader } from "../health/heartSamples";
import { emptyTrack } from "../navigation/trackRecorder";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { loadIndoorChoice } from "./indoorChoice";
import { loadIndoorMatch } from "./indoorMatchStore";
import { loadIndoorOutbox } from "./indoorOutbox";
import { IndoorMatchHost } from "./IndoorMatchHost";
import { MatchLive } from "./MatchLive";
import { loadMatch } from "./matchStore";
import { forgetHeldIndoorMatch, startIndoorMatch } from "./useIndoorMatch";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const API = "http://api";
const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;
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

function distanceOf(metres: number | null): DistanceReader & { ask: jest.Mock } {
  return {
    store: "apple",
    available: async () => true,
    ask: jest.fn(async () => {}),
    metres: async () => metres,
  };
}

function heartOf(bpm: number[]): HeartReader {
  return {
    store: "apple",
    available: async () => true,
    ask: async () => {},
    samples: async (fromMs) =>
      bpm.map((one, i) => ({
        fromMs: fromMs + (i + 1) * MIN,
        toMs: fromMs + (i + 1) * MIN,
        bpm: one,
      })),
  };
}

/** The API: the run, then its match. */
function api() {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    calls.push({ path, body });
    const answer = path.startsWith("/me/indoor-matches/")
      ? {
          id: "r1",
          activity: "futsal",
          started_at: String(body.started_at),
          duration_s: 1200,
          distance_m: Number(body.distance_m ?? 0),
        }
      : {
          ...matchFixture,
          id: "r1",
          activity: "futsal",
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
  setCurrentOwner(OWNER);
  forgetHeldIndoorMatch();
  refresh.mockClear();
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
});

test("«Indoors» on the sheet is remembered, and «Done» starts the match indoors", async () => {
  await render(doors(<MatchLive sport="futsal" track={emptyTrack()} />));
  expect(
    screen.queryByText(
      "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.",
    ),
  ).toBeNull();
  await fireEvent(screen.getByTestId("match-indoors"), "valueChange", true);
  expect(loadIndoorChoice().futsal).toBe(true);
  expect(
    screen.getByText(
      "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.",
    ),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Done"));
  expect(loadIndoorMatch()?.match).toMatchObject({
    sport: "futsal",
    set: true,
    endedMs: null,
  });
  // The match of the recording is let go with it.
  expect(loadMatch()).toBeNull();
});

test("«Indoors» off, the match goes on with the recording as before", async () => {
  await render(doors(<MatchLive sport="football" track={emptyTrack()} />));
  await fireEvent.press(screen.getByText("Done"));
  expect(loadIndoorMatch()).toBeNull();
  expect(screen.getByTestId("match-live")).toBeTruthy();
});

test("the match over the app: whistle, taps, «Stop» held, its end with the estimate", async () => {
  const { calls, fetchFn } = api();
  startIndoorMatch(
    "futsal",
    { format: null, team: "Bar Sport", opponent: null, position: null },
    T0,
  );
  await render(
    doors(
      <IndoorMatchHost
        fetchFn={fetchFn}
        distance={distanceOf(2450)}
        heart={heartOf([140, 160])}
      />,
    ),
  );
  expect(screen.getByTestId("indoor-match")).toBeTruthy();
  await fireEvent.press(screen.getByText("1st half"));
  await wait(10 * MIN);
  expect(screen.getByTestId("indoor-clock").props.children).toBe("10:00");
  await fireEvent.press(screen.getByLabelText("Goal: 0"));
  await wait(10 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByTestId("indoor-end")).toBeTruthy());
  await waitFor(() => expect(screen.getByText("2.45 km (estimate)")).toBeTruthy());
  expect(screen.getByText("20:00")).toBeTruthy();
  expect(screen.getByText("150")).toBeTruthy();
  expect(screen.getByText("160")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("indoor-save"));
  await waitFor(() =>
    expect(calls.map((call) => call.path)).toEqual([
      `/me/indoor-matches/${calls[0].path.split("/").pop()}`,
      `/me/matches/${calls[0].path.split("/").pop()}`,
    ]),
  );
  expect(calls[0].body).toMatchObject({
    activity: "futsal",
    distance_m: 2450,
    heart_avg_bpm: 150,
    heart_max_bpm: 160,
  });
  expect(calls[1].body).toMatchObject({ team: "Bar Sport", score_us: 1 });
  expect(loadIndoorMatch()).toBeNull();
  await waitFor(() => expect(loadIndoorOutbox()).toEqual([]));
  expect(screen.queryByTestId("indoor-end")).toBeNull();
});

test("without Health (Android, or the permission refused) the time alone, no km", async () => {
  const { calls, fetchFn } = api();
  startIndoorMatch(
    "football",
    { format: null, team: null, opponent: null, position: null },
    T0,
  );
  await render(
    doors(<IndoorMatchHost fetchFn={fetchFn} distance={null} heart={null} />),
  );
  await fireEvent.press(screen.getByText("1st half"));
  await wait(5 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  expect(screen.queryByText(/\(estimate\)/)).toBeNull();
  expect(screen.queryByText("Distance")).toBeNull();
  await fireEvent.press(screen.getByTestId("indoor-save"));
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[0].body.distance_m).toBe(0);
  expect(calls[0].body.heart_avg_bpm).toBeUndefined();
});

test("nothing recorded in Health: no km either", async () => {
  startIndoorMatch(
    "futsal",
    { format: null, team: null, opponent: null, position: null },
    T0,
  );
  await render(
    doors(<IndoorMatchHost distance={distanceOf(null)} heart={heartOf([])} />),
  );
  await fireEvent.press(screen.getByText("1st half"));
  await wait(5 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await waitFor(() => expect(screen.getByTestId("indoor-save")).toBeEnabled());
  expect(screen.queryByText(/\(estimate\)/)).toBeNull();
});

test("«Keep running» goes back to the match, «Discard» lets it go", async () => {
  const { calls, fetchFn } = api();
  startIndoorMatch(
    "futsal",
    { format: null, team: null, opponent: null, position: null },
    T0,
  );
  await render(
    doors(<IndoorMatchHost fetchFn={fetchFn} distance={null} heart={null} />),
  );
  await fireEvent.press(screen.getByText("1st half"));
  await wait(5 * MIN);
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await fireEvent.press(screen.getByTestId("indoor-resume"));
  expect(screen.getByTestId("indoor-match")).toBeTruthy();
  expect(loadIndoorMatch()?.match.halves[0].toMs).toBeNull();
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  await fireEvent.press(screen.getByTestId("indoor-discard"));
  await fireEvent.press(screen.getByTestId("indoor-discard-sure"));
  expect(loadIndoorMatch()).toBeNull();
  expect(screen.queryByTestId("indoor-end")).toBeNull();
  expect(calls).toEqual([]);
});

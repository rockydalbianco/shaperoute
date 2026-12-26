/**
 * A workout of Apple Health with no route, from its row to «My activities»
 * (TASK-672 part A2): the heart rate read from Health, the form without a
 * map over the form of its post, «Add» to the API under the key of Health's
 * id, then its post through the drawings' own file.
 */
import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { HeartReader } from "../health/heartSamples";
import type { RouteWorkout } from "../health/workoutRoutes";
import { loadDrawingOutbox } from "../social/drawingOutbox";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { pickOf } from "./healthTrackless";
import { activityOf, TracklessImport } from "./TracklessImport";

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
jest.mock("react-native-view-shot");

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const START = Date.UTC(2026, 10, 5, 17, 0);
const END = START + 45 * 60_000;
const NOW = END + 3_600_000;
const KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed";

const GYM: RouteWorkout = {
  id: "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  startMs: START,
  endMs: END,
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
  heart_avg_bpm: 120,
  heart_max_bpm: 140,
  heart_shown: true,
};

function heart(bpm: number[] = [100, 140]): HeartReader {
  return {
    store: "apple",
    available: async () => true,
    ask: jest.fn(async () => {}),
    samples: async () =>
      bpm.map((one, i) => ({
        fromMs: START + (i + 1) * 1000,
        toMs: START + (i + 1) * 1000,
        bpm: one,
      })),
  };
}

function follows(signed: boolean): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: signed
        ? { status: "signedIn", session: signedIn }
        : { status: "signedOut" },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

type Shown = {
  onDone: jest.Mock;
  onCancel: jest.Mock;
  refresh: jest.Mock;
};

async function show(
  fetchFn: jest.Mock,
  extra: Partial<Parameters<typeof TracklessImport>[0]> = {},
  signed = true,
): Promise<Shown> {
  const onDone = jest.fn();
  const onCancel = jest.fn();
  const refresh = jest.fn();
  const door = {
    signedIn: signed,
    owner: signed ? OWNER : null,
    refresh,
    signIn: jest.fn(),
  } as unknown as ActivitiesDoor;
  await render(
    <FollowsContext.Provider value={follows(signed)}>
      <ActivitiesContext.Provider value={door}>
        <TracklessImport
          workout={GYM}
          onDone={onDone}
          onCancel={onCancel}
          heart={heart()}
          fetchFn={fetchFn as unknown as typeof fetch}
          nowMs={() => NOW}
          {...extra}
        />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
  return { onDone, onCancel, refresh };
}

function sent(fetchFn: jest.Mock, call: number): { url: string; body: unknown } {
  const [url, init] = fetchFn.mock.calls[call] as [string, RequestInit];
  return { url, body: JSON.parse(String(init.body)) };
}

beforeEach(() => {
  files.clear();
});

test("the workout of the list becomes what the form knows of it", () => {
  expect(pickOf(GYM)).toEqual({
    healthId: GYM.id,
    activityType: 50,
    startMs: START,
    endMs: END,
    metres: null,
    isMuw: false,
  });
});

test("the post says the sport of what is sent", () => {
  expect(activityOf({ kind: "gym", body: {} as never })).toBe("gym");
  expect(activityOf({ kind: "pool", body: {} as never })).toBe("swimming");
  expect(activityOf({ kind: "stretch", body: { activity: "yoga" } as never })).toBe(
    "yoga",
  );
});

test("it shows the form without a map, «Imported», with Health's heart rate", async () => {
  const fetchFn = answers();
  await show(fetchFn);
  expect(screen.getByTestId("imported-mark")).toBeTruthy();
  expect(screen.getByText("Gym · Apple Watch")).toBeTruthy();
  expect(screen.getByText("Show heart rate")).toBeTruthy();
  // Nothing leaves the phone before «Add».
  expect(fetchFn).not.toHaveBeenCalled();
});

test("«Add» sends the workout under Health's id, then its post, and is done", async () => {
  // The workout saved; the drawing does not go now: it waits in its file.
  const fetchFn = answers({ status: 201, body: SAVED }, new Error("offline"));
  const { onDone, refresh } = await show(fetchFn, { visibility: "everyone" });
  await fireEvent.press(screen.getByTestId("trackless-add"));
  await act(async () => {});
  const first = sent(fetchFn, 0);
  expect(first.url).toBe(`http://api/me/gym-sessions/${KEY}`);
  expect(first.body).toMatchObject({
    source: "file",
    heart_avg_bpm: 120,
    heart_max_bpm: 140,
    heart_shown: true,
  });
  expect(loadDrawingOutbox()).toMatchObject([
    { owner: OWNER, key: KEY, activity: "gym", visibility: "everyone" },
  ]);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("«Show heart rate» off is sent as left", async () => {
  const fetchFn = answers(
    { status: 201, body: { ...SAVED, heart_shown: false } },
    new Error("offline"),
  );
  await show(fetchFn);
  await fireEvent.press(screen.getByRole("switch", { name: "Show heart rate" }));
  await fireEvent.press(screen.getByTestId("trackless-add"));
  await act(async () => {});
  expect(sent(fetchFn, 0).body).toMatchObject({ heart_shown: false });
});

test("a sending that fails keeps the form, with «Try again», and no post", async () => {
  const fetchFn = answers(new Error("offline"));
  const { onDone, refresh } = await show(fetchFn);
  await fireEvent.press(screen.getByTestId("trackless-add"));
  await act(async () => {});
  expect(screen.getByText("Try again")).toBeTruthy();
  expect(loadDrawingOutbox()).toEqual([]);
  expect(refresh).not.toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
});

test("without Health's heart rate there is no switch", async () => {
  await show(answers(), { heart: null });
  expect(screen.queryByText("Show heart rate")).toBeNull();
});

test("signed out, it says how to keep it and sends nothing", async () => {
  const fetchFn = answers();
  const { onCancel } = await show(fetchFn, {}, false);
  expect(screen.queryByTestId("trackless-form")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-back"));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(fetchFn).not.toHaveBeenCalled();
});

const SWIM: RouteWorkout = {
  ...GYM,
  activityType: 46,
  metres: 1500,
  poolLengthM: 22.86,
};

const SAVED_SWIM = {
  id: KEY,
  started_at: new Date(START).toISOString(),
  duration_s: 2700,
  distance_m: 1509,
  pool_length_m: 22.86,
  lengths: 66,
  source: "file",
};

test("a swim in a pool of 25 yards goes with Health's pool, nothing asked", async () => {
  const fetchFn = answers({ status: 201, body: SAVED_SWIM }, new Error("offline"));
  await show(fetchFn, { workout: SWIM, heart: null });
  expect(screen.queryByText("Pool length")).toBeNull();
  await fireEvent.press(screen.getByTestId("trackless-add"));
  await act(async () => {});
  const first = sent(fetchFn, 0);
  expect(first.url).toBe(`http://api/me/pool-swims/${KEY}`);
  expect(first.body).toMatchObject({ pool_length_m: 22.86, lengths: 66 });
  expect(loadDrawingOutbox()).toMatchObject([{ key: KEY, activity: "swimming" }]);
});

test("a swim Health has no pool of asks it, and «Add» waits for it", async () => {
  const fetchFn = answers({ status: 201, body: SAVED_SWIM }, new Error("offline"));
  await show(fetchFn, { workout: { ...SWIM, poolLengthM: null }, heart: null });
  expect(screen.getByText("Pool length")).toBeTruthy();
  expect(screen.getByTestId("trackless-add")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("trackless-pool-25"));
  await fireEvent.press(screen.getByTestId("trackless-add"));
  await act(async () => {});
  expect(sent(fetchFn, 0).body).toMatchObject({ pool_length_m: 25, lengths: 60 });
});

test("a pool of Health the API would not take is asked again", async () => {
  await show(answers(), { workout: { ...SWIM, poolLengthM: 400 }, heart: null });
  expect(screen.getByText("Pool length")).toBeTruthy();
});

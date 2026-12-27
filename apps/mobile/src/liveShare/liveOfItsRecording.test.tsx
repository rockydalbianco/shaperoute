/**
 * Two recordings at once (TASK-592): a workout at the gym made small goes on
 * under a run, a match or a swim, or is begun over them. With the real
 * screens of each, the real store and a small server that keeps what its live
 * was sent. A live is of the recording it was started in: only that one gives
 * it numbers and points, only its end ends it, and only its screen says that
 * it is on.
 */
import type { LiveUpdate, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";
import { useEffect, useState } from "react";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { GymWorkoutHost } from "../gym/GymWorkoutHost";
import { forgetRestQuestion } from "../gym/restAlert";
import {
  changeWorkout,
  endGymWorkout,
  forgetHeldWorkout,
  startGymWorkout,
} from "../gym/useWorkout";
import { minimizeWorkout, restoreWorkout } from "../gym/useWorkoutMinimized";
import { chooseExercise, finishWorkout, type Workout } from "../gym/workout";
import { WorkoutBar } from "../gym/WorkoutBar";
import { loadWorkout } from "../gym/workoutStore";
import { addFix, emptyTrack, type Track } from "../navigation/trackRecorder";
import { PoolSwimHost } from "../pool/PoolSwimHost";
import { endPoolSwim, forgetHeldPoolSwim, startPoolSwim } from "../pool/usePoolSwim";
import { FreeRunCard } from "../screens/FreeRunScreen";
import type { Sport } from "../settings/sport";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import {
  liveShareFix,
  liveShareStatus,
  resetLiveShare,
  startLiveShare,
  startPlannedLive,
} from "./liveShareStore";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("../watch/useWatch", () => ({ useWatch: () => null }));
let mockSport: Sport = "run";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const API = "http://api";
const ME = session as Session;
const T0 = Date.UTC(2026, 11, 27, 9);
const MINUTE = 60_000;

const DOOR = {
  apiUrl: API,
  account: {
    state: { status: "signedIn", session: ME },
    sessionEnded: () => {},
  },
  openProfile: () => {},
} as unknown as FollowsDoor;
const ACTIVITIES = {
  signedIn: true,
  owner: ME.user.id,
  refresh: jest.fn(),
  signIn: jest.fn(),
} as unknown as ActivitiesDoor;

/** What the one live was sent, its points too. */
function server() {
  const live = {
    sent: [] as LiveUpdate[],
    get points() {
      return live.sent.flatMap((update) => update.points);
    },
  };
  jest.spyOn(globalThis, "fetch").mockImplementation((async (
    url: string,
    init: RequestInit,
  ) => {
    if (url === `${API}/me/live-shares` || url.endsWith("/start")) {
      const made = { id: "live", url: null, expires_at: "" };
      return Response.json(made, { status: 201 });
    }
    if (url === `${API}/me/live-shares/live/updates`) {
      const update = JSON.parse(String(init.body)) as LiveUpdate;
      live.sent.push(update);
      return Response.json({ id: "live", status: update.state, expires_at: "" });
    }
    return Response.json(null, { status: 404 });
  }) as never);
  return live;
}

/** A point every 10 s, a metre a second, up to `seconds` after T0. */
function trackTo(seconds: number): Track {
  let track = emptyTrack();
  for (let s = 0; s <= seconds; s += 10) {
    const point: [number, number] = [46 + s / 100_000, 11.1];
    track = addFix(track, { point, timeMs: T0 + s * 1000, accuracyM: 5 });
  }
  return track;
}

/** The recording with a track: up to `seconds`, or over with null. */
let run: (track: Track | null) => void = () => {};
function App() {
  const [track, setTrack] = useState<Track | null>(null);
  useEffect(() => {
    run = setTrack;
  }, []);
  return (
    <FollowsContext.Provider value={DOOR}>
      <ActivitiesContext.Provider value={ACTIVITIES}>
        {track !== null && <FreeRunCard running track={track} onStop={() => {}} />}
        <GymWorkoutHost />
        <PoolSwimHost />
        <WorkoutBar />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}
async function runTo(seconds: number | null): Promise<void> {
  await act(async () => run(seconds === null ? null : trackTo(seconds)));
}

/** What the phone's position task hears with the screen locked. */
async function lockedFix(seconds: number): Promise<void> {
  const coords = { latitude: 46 + seconds / 100_000, longitude: 11.1, accuracy: 5 };
  await act(async () => liveShareFix({ coords, timestamp: T0 + seconds * 1000 }));
}

/** The clock moves to `ms` after T0, and what is due then has its answers. */
async function at(ms: number): Promise<void> {
  jest.setSystemTime(T0 + ms);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(5000);
  });
}

/** «Minimize workout». */
async function makeSmall(): Promise<void> {
  await act(async () => minimizeWorkout(loadWorkout() as Workout));
}
/** What the workout is doing changes. */
async function choose(exercise: "bench_press" | "deadlift"): Promise<void> {
  await act(async () => {
    changeWorkout((workout, nowMs) =>
      chooseExercise(workout, { exercise, kind: "load" }, nowMs),
    );
  });
}

const OWN = { baseUrl: API, token: ME.token, key: null };
/** The ways a live of a recording with a track starts. */
const WAYS = {
  "by hand": () => startLiveShare(OWN, "running", null, { link: false, of: "track" }),
  "for the Live map": () =>
    startLiveShare(OWN, "running", null, { link: false, audience: "followers" }),
  planned: () => startPlannedLive(OWN, "p1"),
};
async function start(how: () => Promise<unknown>): Promise<void> {
  await act(async () => void (await how()));
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "live" });
}

beforeEach(() => {
  // As in the other tests of the run's card: a workout that ends takes its tick
  // away in a microtask, and the clock would look for it a moment after.
  jest.useFakeTimers({ now: T0, doNotFake: ["queueMicrotask", "nextTick"] });
  files.clear();
  mockSport = "run";
  setCurrentOwner(ME.user.id);
  resetLiveShare();
  forgetHeldWorkout();
  forgetHeldPoolSwim();
  forgetRestQuestion();
  restoreWorkout();
});

afterEach(() => {
  resetLiveShare();
  setCurrentOwner(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test.each([
  ["run", "by hand"],
  ["run", "for the Live map"],
  ["run", "planned"],
  ["tennis", "by hand"],
] as const)(
  "%s, its live started %s: a workout left small ends by itself, and the live goes on",
  async (sport, way) => {
    mockSport = sport;
    const live = server();
    await render(<App />);
    await act(async () => startGymWorkout());
    await makeSmall();
    await runTo(60);
    await start(WAYS[way]);
    // A change of the workout is not the run's.
    await choose("bench_press");
    await at(MINUTE);
    // Nobody answers «Still training?»: it is over at its last set.
    await at(36 * MINUTE);
    await at(37 * MINUTE);
    expect(liveShareStatus().kind).toBe("sharing");
    // With the phone locked too.
    await lockedFix(2230);
    await at(38 * MINUTE);
    expect(live.points.length).toBeGreaterThan(0);
    expect(live.sent.every((update) => update.state === "live")).toBe(true);
    expect(live.sent.every((update) => "distance_m" in update.stats)).toBe(true);
    // The run's end is its end.
    await runTo(null);
    await at(38 * MINUTE + 5000);
    expect(live.sent.at(-1)).toMatchObject({
      state: "finished",
      stats: { distance_m: Math.round(trackTo(60).distanceM) },
    });
    expect(liveShareStatus()).toEqual({ kind: "off" });
  },
);

test.each(["run", "tennis"] as const)(
  "the workout's own live, and a %s without one: none of its points go out, nor does it end it",
  async (sport) => {
    mockSport = sport;
    const live = server();
    await render(<App />);
    await act(async () => startGymWorkout());
    await start(() => startLiveShare(OWN, "gym", null, { link: false, of: "gym" }));
    await makeSmall();
    // On its screen, that neither says that it is shared nor can share it.
    await runTo(60);
    expect(screen.queryByTestId("live-share-on")).toBeNull();
    expect(screen.queryByTestId("live-share")).toBeNull();
    // And with the phone locked.
    await lockedFix(70);
    await at(2 * MINUTE);
    // Small, the workout goes on saying what it does.
    await choose("deadlift");
    await runTo(120);
    await at(3 * MINUTE);
    expect(live.sent.at(-1)?.stats.exercise).toBe("Deadlift");
    await runTo(null);
    await at(4 * MINUTE);
    expect(liveShareStatus().kind).toBe("sharing");
    expect(live.sent.length).toBeGreaterThan(2);
    expect(live.points).toEqual([]);
    expect(live.sent.some((update) => "distance_m" in update.stats)).toBe(false);
    // Whole again and ended, by hand: its live ends with it.
    await act(async () => restoreWorkout());
    await act(async () => void changeWorkout(finishWorkout));
    await at(5 * MINUTE);
    expect(live.sent.at(-1)).toMatchObject({ state: "finished" });
    expect(live.sent.at(-1)?.stats).not.toHaveProperty("distance_m");
    expect(liveShareStatus()).toEqual({ kind: "off" });
  },
);

test("a workout begun over a run with its live: discarded, the live is the run's as before", async () => {
  const live = server();
  await render(<App />);
  await runTo(60);
  await start(WAYS["by hand"]);
  await act(async () => startGymWorkout());
  await choose("bench_press");
  // Its screen, over the run's, has no button: there is a live, not its own.
  expect(screen.getAllByTestId("live-share-on")).toHaveLength(1);
  expect(screen.queryByTestId("live-share")).toBeNull();
  await lockedFix(90);
  await at(2 * MINUTE);
  await act(async () => endGymWorkout());
  await runTo(180);
  await at(3 * MINUTE);
  expect(liveShareStatus().kind).toBe("sharing");
  expect(live.sent.every((update) => "distance_m" in update.stats)).toBe(true);
  expect(live.sent.at(-1)?.stats.distance_m).toBe(Math.round(trackTo(180).distanceM));
  expect(live.points.length).toBeGreaterThan(1);
});

test("a swim in a pool with its live, a workout small under it: each ends its own", async () => {
  const live = server();
  await render(<App />);
  await act(async () => startGymWorkout());
  await makeSmall();
  await act(async () => startPoolSwim(25));
  await start(() => startLiveShare(OWN, "swimming", 25, { link: false, of: "pool" }));
  await choose("bench_press");
  await at(36 * MINUTE);
  await at(37 * MINUTE);
  expect(liveShareStatus().kind).toBe("sharing");
  expect(live.sent.length).toBeGreaterThan(1);
  expect(live.sent.every((update) => "lengths" in update.stats)).toBe(true);
  await act(async () => endPoolSwim());
  await at(38 * MINUTE);
  expect(live.sent.at(-1)).toMatchObject({ state: "finished" });
  expect(live.sent.at(-1)?.stats).toHaveProperty("lengths");
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

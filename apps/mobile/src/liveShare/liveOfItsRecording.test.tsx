/**
 * Two recordings at once (TASK-592): a workout at the gym made small goes on
 * under a run, with the real screens of the workout, the real store and a
 * small server that keeps what each live was sent. A live is of the recording
 * it was started in: only that one gives it numbers and points, and only its
 * end ends it.
 */
import type { LiveUpdate, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";
import { useState } from "react";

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
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { LiveShareButton } from "./LiveShareButton";
import {
  liveShareFix,
  liveShareStatus,
  resetLiveShare,
  startLiveShare,
} from "./liveShareStore";
import { useLiveShareFeed } from "./useLiveShareFeed";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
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

/** What the live that is on was sent, how many were made, and whether one was
 * stopped. */
function server() {
  const live = { sent: [] as LiveUpdate[], stopped: false, made: 0 };
  jest.spyOn(globalThis, "fetch").mockImplementation((async (
    url: string,
    init: RequestInit,
  ) => {
    if (url === `${API}/me/live-shares`) {
      live.made += 1;
      const made = { id: "live", url: null, expires_at: "" };
      return Response.json(made, { status: 201 });
    }
    if (url === `${API}/me/live-shares/live/updates`) {
      const update = JSON.parse(String(init.body)) as LiveUpdate;
      live.sent.push(update);
      return Response.json({ id: "live", status: update.state, expires_at: "" });
    }
    live.stopped ||= init.method === "DELETE";
    return new Response(null, { status: 204 });
  }) as never);
  return live;
}

/** A point every 10 s, ten metres or so apart, up to `seconds` after T0. */
function trackTo(seconds: number): Track {
  let track = emptyTrack();
  for (let s = 0; s <= seconds; s += 10) {
    const point: [number, number] = [46 + s / 100_000, 11.1];
    track = addFix(track, { point, timeMs: T0 + s * 1000, accuracyM: 5 });
  }
  return track;
}

/** The run's screen, on or not; `run` says its track. */
let run: (track: Track | null) => void = () => {};
function RunScreen({ track }: { track: Track }) {
  useLiveShareFeed(track, null, null, false);
  return <LiveShareButton canStart />;
}
function App() {
  const [track, setTrack] = useState<Track | null>(null);
  run = setTrack;
  return (
    <FollowsContext.Provider value={DOOR}>
      <ActivitiesContext.Provider value={ACTIVITIES}>
        {track !== null && <RunScreen track={track} />}
        <GymWorkoutHost />
        <WorkoutBar />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

/** The clock moves to `ms` after T0, and what is due then has its answers. */
async function at(ms: number): Promise<void> {
  jest.setSystemTime(T0 + ms);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(5000);
  });
}

async function runTo(seconds: number | null): Promise<void> {
  await act(async () => run(seconds === null ? null : trackTo(seconds)));
}

/** «Minimize workout». */
async function makeSmall(): Promise<void> {
  await act(async () => minimizeWorkout(loadWorkout() as Workout));
}

/** «Share live» on the screen in front: the run's, or the workout's. */
async function share(activity: "running" | "gym"): Promise<void> {
  const api = { baseUrl: API, token: ME.token, key: null };
  await act(async () => {
    await startLiveShare(api, activity, null, {
      link: false,
      of: activity === "gym" ? "gym" : "track",
    });
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  files.clear();
  setCurrentOwner(ME.user.id);
  resetLiveShare();
  forgetHeldWorkout();
  forgetRestQuestion();
  restoreWorkout();
});

afterEach(() => {
  resetLiveShare();
  setCurrentOwner(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("a workout left small ends by itself under a run: the run's live goes on, with the run's numbers", async () => {
  const live = server();
  await render(<App />);
  await act(async () => startGymWorkout());
  await makeSmall();
  await runTo(60);
  await share("running");
  expect(screen.getByTestId("live-share-on")).toBeOnTheScreen();
  // The workout goes on under it: a change of it is not the run's.
  await act(async () => void changeWorkout((workout) => ({ ...workout, rests: 1 })));
  await at(MINUTE);
  // Nobody answers «Still training?»: it is over at its last set.
  await at(36 * MINUTE);
  await at(37 * MINUTE);
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "live" });
  await runTo(2230);
  await at(38 * MINUTE);
  expect(live.sent.every((update) => update.state === "live")).toBe(true);
  expect(live.sent.every((update) => "distance_m" in update.stats)).toBe(true);
  // The run's end is its end.
  await runTo(null);
  await at(38 * MINUTE + 5000);
  expect(live.sent.at(-1)).toMatchObject({
    state: "finished",
    stats: { distance_m: Math.round(trackTo(2230).distanceM) },
  });
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

test("the workout's own live, and a run without one: nothing of the run goes out, nor ends it", async () => {
  const live = server();
  await render(<App />);
  await act(async () => startGymWorkout());
  await share("gym");
  await makeSmall();
  // The run on its screen, that does not say that it is shared.
  await runTo(60);
  expect(screen.queryByTestId("live-share-on")).toBeNull();
  expect(screen.getByTestId("live-share")).toBeOnTheScreen();
  // And with the phone locked.
  await act(async () =>
    liveShareFix({
      coords: { latitude: 46.01, longitude: 11.1, accuracy: 5 },
      timestamp: T0 + 70_000,
    }),
  );
  await at(2 * MINUTE);
  // Small, the workout goes on saying what it does.
  await act(async () => {
    changeWorkout((workout, nowMs) =>
      chooseExercise(workout, { exercise: "bench_press", kind: "load" }, nowMs),
    );
  });
  await runTo(120);
  await at(3 * MINUTE);
  expect(live.sent.at(-1)?.stats.exercise).toBe("Bench press");
  await runTo(null);
  await at(4 * MINUTE);
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "live" });
  expect(live.sent.length).toBeGreaterThan(2);
  expect(live.sent.flatMap((update) => update.points)).toEqual([]);
  expect(live.sent.some((update) => "distance_m" in update.stats)).toBe(false);
  // Whole again and ended, by hand: its live ends with it.
  await act(async () => restoreWorkout());
  await act(async () => void changeWorkout(finishWorkout));
  await at(5 * MINUTE);
  expect(live.sent.at(-1)).toMatchObject({ state: "finished" });
  expect(live.sent.at(-1)?.stats).not.toHaveProperty("distance_m");
  expect(liveShareStatus()).toEqual({ kind: "off" });
  await act(async () => endGymWorkout());
});

test("«Share live» on the run while the workout's live is on: one at a time, the run's from then on", async () => {
  const live = server();
  await render(<App />);
  await act(async () => startGymWorkout());
  await share("gym");
  await makeSmall();
  await runTo(60);
  await share("running");
  expect(live).toMatchObject({ made: 2, stopped: true });
  expect(screen.getByTestId("live-share-on")).toBeOnTheScreen();
  live.sent.length = 0;
  await at(MINUTE);
  expect(live.sent.at(-1)?.stats).toHaveProperty("distance_m");
  // The same one, asked for twice, is on already.
  await share("running");
  expect(live.made).toBe(2);
  // The workout's end is not the run's.
  await act(async () => endGymWorkout());
  await at(2 * MINUTE);
  expect(liveShareStatus().kind).toBe("sharing");
});

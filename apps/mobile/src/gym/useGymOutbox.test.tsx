/**
 * The workouts at the gym going up (TASK-385 part B, TASK-569): one saved
 * while another is on its way goes as soon as that one ends, without
 * waiting for the app to be opened again.
 */
import manual from "@shaperoute/shared-types/fixtures/gym-session-manual.json";
import type { GymSessionRequest, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { keptHistories } from "./gymHistoryCache";
import { gymToSend, keepGymWaiting } from "./gymOutbox";
import { useGymOutbox } from "./useGymOutbox";

// The switches of «Recent» (TASK-653) and of «New best» (TASK-664): on in the
// testers' preview only.
let mockRecent = false;
let mockNewBest = false;
jest.mock("./recentExercisesOn", () => ({
  get RECENT_EXERCISES_ON() {
    return mockRecent;
  },
}));
jest.mock("./newBestOn", () => ({
  get NEW_BEST_ON() {
    return mockNewBest;
  },
}));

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
const API = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const refresh = jest.fn();

function wrapper({ children }: { children: ReactNode }) {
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
        value={{ signedIn: true, owner: OWNER, refresh } as unknown as ActivitiesDoor}
      >
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

/** The API, faked: the first save held until the test lets it go; every
 * call recorded. */
function heldApi(answer: unknown) {
  const calls: string[] = [];
  let release: () => void = () => {};
  let reached: () => void = () => {};
  const firstOnItsWay = new Promise<void>((resolve) => {
    reached = resolve;
  });
  let holdOne = true;
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url.slice(API.length)}`);
    if (holdOne) {
      holdOne = false;
      reached();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    }
    return Response.json(answer);
  }) as unknown as typeof fetch;
  return { calls, fetchFn, firstOnItsWay, release: () => release() };
}

/** The API, faked for a whole round: each path answers as told (taken,
 * a 500, or no network); every call recorded. */
function scriptedApi(answers: Record<string, "ok" | 500 | "offline">, taken: unknown) {
  const calls: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    const answer = answers[path] ?? "ok";
    if (answer === "offline") {
      throw new TypeError("Network request failed");
    }
    return answer === 500 ? new Response("{}", { status: 500 }) : Response.json(taken);
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

beforeEach(() => {
  mockRecent = false;
  mockNewBest = false;
  files.clear();
  refresh.mockClear();
});

test("a workout saved while one goes up goes right after it", async () => {
  const api = heldApi({
    id: "x",
    started_at: "2026-11-04T17:30:00Z",
    duration_s: 3900,
    rests: 0,
    rest_s: 0,
    show_exercises: true,
    sets: [],
  });
  const { result } = await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
  await act(async () => {
    result.current.saveRequest("g1", manual as GymSessionRequest);
  });
  await api.firstOnItsWay;
  await act(async () => {
    result.current.saveRequest("g2", manual as GymSessionRequest);
  });
  api.release();
  await waitFor(() =>
    expect(api.calls).toEqual(["PUT /me/gym-sessions/g1", "PUT /me/gym-sessions/g2"]),
  );
  await waitFor(() => expect(gymToSend(OWNER)).toEqual([]));
  expect(refresh).toHaveBeenCalled();
});

const TAKEN = {
  id: "x",
  started_at: "2026-11-04T17:30:00Z",
  duration_s: 3900,
  rests: 0,
  rest_s: 0,
  show_exercises: true,
  sets: [],
};

/** Workouts already waiting on the phone, in this order. */
function waitingWorkouts(keys: string[], show?: boolean): void {
  for (const key of keys) {
    keepGymWaiting({
      owner: OWNER,
      key,
      request: manual as GymSessionRequest,
      ...(show === undefined ? {} : { show }),
    });
  }
}

// The rule of the runs (TASK-572, TASK-252): one workout the API fails on
// does not keep those after it waiting.

test("a workout the API answers with a 500 does not hold those after it", async () => {
  waitingWorkouts(["a", "b"]);
  const api = scriptedApi({ "/me/gym-sessions/a": 500 }, TAKEN);
  await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(gymToSend(OWNER).map((each) => each.key)).toEqual(["a"]));
  expect(api.calls).toEqual(["PUT /me/gym-sessions/a", "PUT /me/gym-sessions/b"]);
  expect(refresh).toHaveBeenCalled();
});

test("two 500s in a row stop the round", async () => {
  waitingWorkouts(["a", "b", "c"]);
  const api = scriptedApi(
    { "/me/gym-sessions/a": 500, "/me/gym-sessions/b": 500 },
    TAKEN,
  );
  await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(2));
  expect(api.calls).toEqual(["PUT /me/gym-sessions/a", "PUT /me/gym-sessions/b"]);
  expect(gymToSend(OWNER).map((each) => each.key)).toEqual(["a", "b", "c"]);
});

test("with no network the round stops at the first workout", async () => {
  waitingWorkouts(["a", "b"]);
  const api = scriptedApi({ "/me/gym-sessions/a": "offline" }, TAKEN);
  await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(1));
  expect(api.calls).toEqual(["PUT /me/gym-sessions/a"]);
  expect(gymToSend(OWNER).map((each) => each.key)).toEqual(["a", "b"]);
  expect(refresh).not.toHaveBeenCalled();
});

test("a workout whose exercises cannot be hidden waits, and the next goes", async () => {
  waitingWorkouts(["a"], false);
  waitingWorkouts(["b"]);
  const api = scriptedApi({ "/me/gym-sessions/a/show-exercises": 500 }, TAKEN);
  await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(gymToSend(OWNER).map((each) => each.key)).toEqual(["a"]));
  expect(api.calls).toEqual([
    "PUT /me/gym-sessions/a",
    "PUT /me/gym-sessions/a/show-exercises",
    "PUT /me/gym-sessions/b",
  ]);
});

// «Recent» of «+ Exercise» (TASK-653) and «New best» (TASK-664) count a
// workout still on the phone; once the API has it, it is in the histories
// kept, whichever of the two is on.

test.each<[string, boolean, boolean, number]>([
  ["«Recent»", true, false, 3],
  ["«New best»", false, true, 3],
  ["neither", false, false, 0],
])(
  "a workout sent is in the histories kept, with %s",
  async (_on, recent, best, kept) => {
    mockRecent = recent;
    mockNewBest = best;
    waitingWorkouts(["a", "b"]);
    const api = scriptedApi({ "/me/gym-sessions/b": "offline" }, TAKEN);
    await renderHook(() => useGymOutbox(api.fetchFn), { wrapper });
    await waitFor(() => expect(gymToSend(OWNER).map(({ key }) => key)).toEqual(["b"]));
    const histories = keptHistories(OWNER);
    // The bench, the squat and the plank of the workout by hand.
    expect(histories).toHaveLength(kept);
    expect(
      histories.every(({ workouts }) => workouts.map(({ id }) => id).join() === "a"),
    ).toBe(true);
  },
);

// An API older than the app (TASK-705): a 404 of its own is no refusal.

/** The API, faked: `answer` for each path, its words with a 404. */
function wordsApi(words: Record<string, string>) {
  return jest.fn(async (url: string) => {
    const message = words[url.slice(API.length)];
    return message === undefined
      ? Response.json(TAKEN)
      : Response.json({ error: { code: "http_error", message } }, { status: 404 });
  }) as unknown as typeof fetch;
}

test("without the route a workout waits, then goes; the API's own words refuse it", async () => {
  waitingWorkouts(["a", "b"]);
  const older = wordsApi({
    "/me/gym-sessions/a": "Not Found",
    "/me/gym-sessions/b": "This key is of a run, not of a workout at the gym.",
  });
  const first = await renderHook(() => useGymOutbox(older), { wrapper });
  await waitFor(() => expect(gymToSend(OWNER).map(({ key }) => key)).toEqual(["a"]));
  await first.unmount();
  await renderHook(() => useGymOutbox(wordsApi({})), { wrapper });
  await waitFor(() => expect(gymToSend(OWNER)).toEqual([]));
});

test("exercises to hide on an API that cannot yet: the workout waits", async () => {
  waitingWorkouts(["a"], false);
  waitingWorkouts(["b"]);
  const older = wordsApi({ "/me/gym-sessions/a/show-exercises": "Not Found" });
  await renderHook(() => useGymOutbox(older), { wrapper });
  await waitFor(() => expect(gymToSend(OWNER).map(({ key }) => key)).toEqual(["a"]));
});

test.each<[string, number, string[]]>([
  // A code the app does not know: it waits.
  ["maintenance", 503, ["a"]],
  // A «no» of the API: marked, not sent again.
  ["http_error", 404, []],
])(
  "exercises not hidden (%s): the post does not go out",
  async (code, status, waiting) => {
    keepGymWaiting({
      owner: OWNER,
      key: "a",
      request: manual as GymSessionRequest,
      show: false,
      drawing: {
        title: null,
        description: null,
        activity: "gym",
        tags: [],
        visibility: "everyone",
      },
    });
    waitingWorkouts(["b"]);
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string) => {
      const path = url.slice(API.length);
      calls.push(path);
      return path.endsWith("/show-exercises")
        ? Response.json({ error: { code, message: "Not hidden." } }, { status })
        : Response.json(TAKEN);
    }) as unknown as typeof fetch;
    await renderHook(() => useGymOutbox(fetchFn), { wrapper });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(gymToSend(OWNER).map(({ key }) => key)).toEqual(waiting);
    // Nobody sees the exercises: the post of the workout never left.
    expect(calls).toEqual([
      "/me/gym-sessions/a",
      "/me/gym-sessions/a/show-exercises",
      "/me/gym-sessions/b",
    ]);
  },
);

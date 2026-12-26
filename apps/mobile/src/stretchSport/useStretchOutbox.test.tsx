/**
 * The stretching sessions going up (TASK-475, TASK-569): one saved while
 * another is on its way goes as soon as that one ends, without waiting for
 * the app to be opened again.
 */
import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import type { StretchDone } from "../stretch/StretchScreen";
import { keepStretchWaiting, stretchRequest, stretchToSend } from "./stretchOutbox";
import { useStretchOutbox } from "./useStretchOutbox";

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
  files.clear();
  refresh.mockClear();
});

const T0 = Date.UTC(2026, 10, 20, 7);

function done(startedAt: number): StretchDone {
  return {
    routine: "neck",
    minutes: 5,
    startedAt,
    endedAt: startedAt + 5 * 60_000,
    pauses: [],
    exercises: 4,
  };
}

test("a session saved while one goes up goes right after it", async () => {
  const api = heldApi({
    id: "k",
    started_at: new Date(T0).toISOString(),
    duration_s: 300,
    routine: "neck",
    minutes: 5,
    exercises: 4,
  });
  const { result } = await renderHook(() => useStretchOutbox(api.fetchFn, () => 0.5), {
    wrapper,
  });
  await act(async () => {
    result.current.save(done(T0));
  });
  await api.firstOnItsWay;
  await act(async () => {
    result.current.save(done(T0 + 3_600_000));
  });
  api.release();
  await waitFor(() => expect(api.calls).toHaveLength(2));
  expect(api.calls.every((call) => call.startsWith("PUT /me/stretch-sessions/"))).toBe(
    true,
  );
  expect(new Set(api.calls).size).toBe(2);
  await waitFor(() => expect(stretchToSend(OWNER)).toEqual([]));
  expect(refresh).toHaveBeenCalled();
});

const TAKEN = {
  id: "k",
  started_at: new Date(T0).toISOString(),
  duration_s: 300,
  routine: "neck",
  minutes: 5,
  exercises: 4,
};

/** Sessions already waiting on the phone, in this order. */
function waitingSessions(keys: string[]): void {
  keys.forEach((key, at) => {
    const request = stretchRequest(done(T0 + at * 3_600_000));
    if (request === null) {
      throw new Error("not a session");
    }
    keepStretchWaiting({ owner: OWNER, key, request });
  });
}

// The rule of the runs (TASK-572, TASK-252): one session the API fails on
// does not keep those after it waiting.

test("a session the API answers with a 500 does not hold those after it", async () => {
  waitingSessions(["a", "b"]);
  const api = scriptedApi({ "/me/stretch-sessions/a": 500 }, TAKEN);
  await renderHook(() => useStretchOutbox(api.fetchFn), { wrapper });
  await waitFor(() =>
    expect(stretchToSend(OWNER).map((each) => each.key)).toEqual(["a"]),
  );
  expect(api.calls).toEqual([
    "PUT /me/stretch-sessions/a",
    "PUT /me/stretch-sessions/b",
  ]);
  expect(refresh).toHaveBeenCalled();
});

test("two 500s in a row stop the round", async () => {
  waitingSessions(["a", "b", "c"]);
  const api = scriptedApi(
    { "/me/stretch-sessions/a": 500, "/me/stretch-sessions/b": 500 },
    TAKEN,
  );
  await renderHook(() => useStretchOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(2));
  expect(api.calls).toEqual([
    "PUT /me/stretch-sessions/a",
    "PUT /me/stretch-sessions/b",
  ]);
  expect(stretchToSend(OWNER).map((each) => each.key)).toEqual(["a", "b", "c"]);
});

test("with no network the round stops at the first session", async () => {
  waitingSessions(["a", "b"]);
  const api = scriptedApi({ "/me/stretch-sessions/a": "offline" }, TAKEN);
  await renderHook(() => useStretchOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(1));
  expect(api.calls).toEqual(["PUT /me/stretch-sessions/a"]);
  expect(stretchToSend(OWNER).map((each) => each.key)).toEqual(["a", "b"]);
  expect(refresh).not.toHaveBeenCalled();
});

test("without the route a session waits, then goes; the API's words refuse it", async () => {
  // TASK-705: an API older than the app says 404 «Not Found» of its own.
  waitingSessions(["a", "b"]);
  const words: Record<string, string> = {
    "/me/stretch-sessions/a": "Not Found",
    "/me/stretch-sessions/b": "This key is of a run, not of a stretching session.",
  };
  const older = jest.fn(async (url: string) =>
    Response.json(
      { error: { code: "http_error", message: words[url.slice(API.length)] } },
      { status: 404 },
    ),
  ) as unknown as typeof fetch;
  const first = await renderHook(() => useStretchOutbox(older), { wrapper });
  await waitFor(() =>
    expect(stretchToSend(OWNER).map(({ key }) => key)).toEqual(["a"]),
  );
  await first.unmount();
  const { fetchFn } = scriptedApi({}, TAKEN);
  await renderHook(() => useStretchOutbox(fetchFn), { wrapper });
  await waitFor(() => expect(stretchToSend(OWNER)).toEqual([]));
});

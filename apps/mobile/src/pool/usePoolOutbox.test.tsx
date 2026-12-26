/**
 * The swims in a pool going up (TASK-400, TASK-569): one saved while
 * another is on its way goes as soon as that one ends, without waiting for
 * the app to be opened again.
 */
import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { keepPoolWaiting, poolToSend } from "./poolOutbox";
import { poolSwimRequest, type PoolSwim } from "./poolSwim";
import { usePoolOutbox } from "./usePoolOutbox";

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

function swim(key: string, startedMs: number): PoolSwim {
  return {
    key,
    poolLengthM: 25,
    startedMs,
    pauses: [],
    endedMs: startedMs + 30 * 60_000,
  };
}

test("a swim saved while one goes up goes right after it", async () => {
  const api = heldApi({
    id: "x",
    started_at: new Date(T0).toISOString(),
    duration_s: 1800,
    distance_m: 1000,
    pool_length_m: 25,
    lengths: 40,
  });
  const { result } = await renderHook(() => usePoolOutbox(api.fetchFn), { wrapper });
  await act(async () => {
    result.current.save(swim("s1", T0), 40);
  });
  await api.firstOnItsWay;
  await act(async () => {
    result.current.save(swim("s2", T0 + 3_600_000), 40);
  });
  api.release();
  await waitFor(() =>
    expect(api.calls).toEqual(["PUT /me/pool-swims/s1", "PUT /me/pool-swims/s2"]),
  );
  await waitFor(() => expect(poolToSend(OWNER)).toEqual([]));
  expect(refresh).toHaveBeenCalled();
});

const TAKEN = {
  id: "x",
  started_at: new Date(T0).toISOString(),
  duration_s: 1800,
  distance_m: 1000,
  pool_length_m: 25,
  lengths: 40,
};

/** Swims already waiting on the phone, in this order. */
function waitingSwims(keys: string[]): void {
  keys.forEach((key, at) => {
    const request = poolSwimRequest(swim(key, T0 + at * 3_600_000), 40);
    if (request === null) {
      throw new Error("not a swim");
    }
    keepPoolWaiting({ owner: OWNER, key, request });
  });
}

// The rule of the runs (TASK-572, TASK-252): one swim the API fails on
// does not keep those after it waiting.

test("a swim the API answers with a 500 does not hold those after it", async () => {
  waitingSwims(["a", "b"]);
  const api = scriptedApi({ "/me/pool-swims/a": 500 }, TAKEN);
  await renderHook(() => usePoolOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(poolToSend(OWNER).map((each) => each.key)).toEqual(["a"]));
  expect(api.calls).toEqual(["PUT /me/pool-swims/a", "PUT /me/pool-swims/b"]);
  expect(refresh).toHaveBeenCalled();
});

test("two 500s in a row stop the round", async () => {
  waitingSwims(["a", "b", "c"]);
  const api = scriptedApi({ "/me/pool-swims/a": 500, "/me/pool-swims/b": 500 }, TAKEN);
  await renderHook(() => usePoolOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(2));
  expect(api.calls).toEqual(["PUT /me/pool-swims/a", "PUT /me/pool-swims/b"]);
  expect(poolToSend(OWNER).map((each) => each.key)).toEqual(["a", "b", "c"]);
});

test("with no network the round stops at the first swim", async () => {
  waitingSwims(["a", "b"]);
  const api = scriptedApi({ "/me/pool-swims/a": "offline" }, TAKEN);
  await renderHook(() => usePoolOutbox(api.fetchFn), { wrapper });
  await waitFor(() => expect(api.calls).toHaveLength(1));
  expect(api.calls).toEqual(["PUT /me/pool-swims/a"]);
  expect(poolToSend(OWNER).map((each) => each.key)).toEqual(["a", "b"]);
  expect(refresh).not.toHaveBeenCalled();
});

test("without the route a swim waits, then goes; the API's words refuse it", async () => {
  // TASK-705: an API older than the app says 404 «Not Found» of its own.
  waitingSwims(["a", "b"]);
  const words: Record<string, string> = {
    "/me/pool-swims/a": "Not Found",
    "/me/pool-swims/b": "This key is of a run, not of a swim in a pool.",
  };
  const older = jest.fn(async (url: string) =>
    Response.json(
      { error: { code: "http_error", message: words[url.slice(API.length)] } },
      { status: 404 },
    ),
  ) as unknown as typeof fetch;
  const first = await renderHook(() => usePoolOutbox(older), { wrapper });
  await waitFor(() => expect(poolToSend(OWNER).map(({ key }) => key)).toEqual(["a"]));
  await first.unmount();
  const { fetchFn } = scriptedApi({}, TAKEN);
  await renderHook(() => usePoolOutbox(fetchFn), { wrapper });
  await waitFor(() => expect(poolToSend(OWNER)).toEqual([]));
});

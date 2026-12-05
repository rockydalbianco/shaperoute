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
import { stretchToSend } from "./stretchOutbox";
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

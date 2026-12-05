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
import { gymToSend } from "./gymOutbox";
import { useGymOutbox } from "./useGymOutbox";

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

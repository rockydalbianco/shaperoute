/**
 * A match indoors going up (TASK-552 part B6b): its run first, its match
 * only once the API has the run, one round at a time.
 */
import type { Session } from "@shaperoute/shared-types";
import matchFixture from "@shaperoute/shared-types/fixtures/match.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import type { IndoorMatch } from "./indoorMatch";
import { indoorToSend, loadIndoorOutbox } from "./indoorOutbox";
import { newMatch, withSetup } from "./matchState";
import { useIndoorOutbox } from "./useIndoorOutbox";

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
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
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

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

function played(key: string): IndoorMatch {
  const set = withSetup(newMatch("futsal", T0), {
    format: null,
    team: null,
    opponent: null,
    position: null,
  });
  return {
    key,
    match: {
      ...set,
      sport: "futsal",
      halves: [{ fromMs: T0 + MIN, toMs: T0 + 26 * MIN }],
      endedMs: T0 + 30 * MIN,
    },
  };
}

const RUN_SAVED = {
  id: "r1",
  activity: "futsal",
  started_at: new Date(T0 + MIN).toISOString(),
  duration_s: 1740,
  distance_m: 3200,
};
const MATCH_SAVED = {
  ...matchFixture,
  id: "r1",
  activity: "futsal",
  updated_at: "2026-12-04T20:00:00Z",
};

type Reply = { status: number; body: unknown } | "offline";

/** The API, faked: each path answers its list of replies in turn. */
function api(replies: Record<string, Reply[]>) {
  const calls: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    const kind = path.startsWith("/me/indoor-matches/") ? "run" : "match";
    const reply = replies[kind]?.shift() ?? "offline";
    if (reply === "offline") {
      throw new TypeError("Network request failed");
    }
    return Response.json(reply.body, { status: reply.status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

const ok = (body: unknown): Reply => ({ status: 200, body });
const refused = (status: number): Reply => ({
  status,
  body: { error: { code: "invalid_request", message: "No." } },
});

beforeEach(() => {
  files.clear();
  setCurrentOwner(OWNER);
  refresh.mockClear();
});

test("the run goes first, then its match, and «My activities» asks again", async () => {
  const fake = api({ run: [ok(RUN_SAVED)], match: [ok(MATCH_SAVED)] });
  const { result } = await renderHook(() => useIndoorOutbox(fake.fetchFn), { wrapper });
  let saved: string | undefined;
  await act(async () => {
    saved = result.current.save(played("k1"), 3200.4, {
      avgBpm: 150,
      maxBpm: 181,
      shown: true,
    });
  });
  expect(saved).toBe("kept");
  await waitFor(() =>
    expect(fake.calls).toEqual(["PUT /me/indoor-matches/k1", "PUT /me/matches/k1"]),
  );
  await waitFor(() => expect(loadIndoorOutbox()).toEqual([]));
  expect(refresh).toHaveBeenCalled();
  const runBody = JSON.parse(
    String((fake.fetchFn as jest.Mock).mock.calls[0][1].body),
  ) as Record<string, unknown>;
  expect(runBody).toMatchObject({
    activity: "futsal",
    distance_m: 3200,
    heart_avg_bpm: 150,
    heart_shown: true,
  });
});

test("offline after the run, only the match goes the next time", async () => {
  const fake = api({ run: [ok(RUN_SAVED)], match: ["offline", ok(MATCH_SAVED)] });
  const { result, rerender } = await renderHook(() => useIndoorOutbox(fake.fetchFn), {
    wrapper,
  });
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(indoorToSend()[0]?.runSent).toBe(true));
  // The next round, as when the app has a network again.
  await act(async () => {
    result.current.save(played("k2"), null);
  });
  rerender({});
  await waitFor(() =>
    expect(fake.calls).toEqual([
      "PUT /me/indoor-matches/k1",
      "PUT /me/matches/k1",
      "PUT /me/matches/k1",
      "PUT /me/indoor-matches/k2",
    ]),
  );
});

test("the match is never sent before the API has its run", async () => {
  const fake = api({ run: ["offline"] });
  const { result } = await renderHook(() => useIndoorOutbox(fake.fetchFn), { wrapper });
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(fake.calls).toEqual(["PUT /me/indoor-matches/k1"]));
  expect(indoorToSend()).toHaveLength(1);
  expect(indoorToSend()[0].runSent).toBeUndefined();
  expect(refresh).not.toHaveBeenCalled();
});

test("a run the API refuses stays aside, and the next one goes", async () => {
  const fake = api({ run: [refused(422), ok(RUN_SAVED)], match: [ok(MATCH_SAVED)] });
  const { result } = await renderHook(() => useIndoorOutbox(fake.fetchFn), { wrapper });
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(loadIndoorOutbox()[0]?.refused).toBeDefined());
  await act(async () => {
    result.current.save(played("k2"), null);
  });
  await waitFor(() =>
    expect(fake.calls).toEqual([
      "PUT /me/indoor-matches/k1",
      "PUT /me/indoor-matches/k2",
      "PUT /me/matches/k2",
    ]),
  );
  await waitFor(() =>
    expect(loadIndoorOutbox().map((item) => item.key)).toEqual(["k1"]),
  );
});

test("signed out, or not ended: nothing is kept", async () => {
  const fake = api({});
  const { result } = await renderHook(() => useIndoorOutbox(fake.fetchFn), { wrapper });
  const going = played("k1");
  expect(
    result.current.save({ ...going, match: { ...going.match, endedMs: null } }, null),
  ).toBe("nothing");
  expect(loadIndoorOutbox()).toEqual([]);
});

test("an API without the routes yet holds nobody and loses nothing (TASK-705)", async () => {
  const noRoute: Reply = {
    status: 404,
    body: { error: { code: "http_error", message: "Not Found" } },
  };
  const taken: Reply = {
    status: 409,
    body: {
      error: { code: "http_error", message: "This key is of a run, not of a match…" },
    },
  };
  // The first round: no route for the run of k1.
  const fake = api({
    run: [noRoute, noRoute, taken, ok(RUN_SAVED)],
    match: [noRoute, ok(MATCH_SAVED)],
  });
  const { result } = await renderHook(() => useIndoorOutbox(fake.fetchFn), { wrapper });
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(fake.calls).toEqual(["PUT /me/indoor-matches/k1"]));
  expect(indoorToSend().map((item) => item.key)).toEqual(["k1"]);
  // k1 again without a route; k2, a true refusal, is marked after it.
  await act(async () => {
    result.current.save(played("k2"), null);
  });
  await waitFor(() => expect(fake.calls).toHaveLength(3));
  await waitFor(() =>
    expect(loadIndoorOutbox().map((item) => item.refused !== undefined)).toEqual([
      false,
      true,
    ]),
  );
  // The run goes, its match has no route: only the match is left to send.
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(indoorToSend()[0]?.runSent).toBe(true));
  await waitFor(() => expect(fake.calls).toHaveLength(5));
  expect(indoorToSend().map((item) => item.key)).toEqual(["k1"]);
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(indoorToSend()).toEqual([]));
  expect(fake.calls.slice(3)).toEqual([
    "PUT /me/indoor-matches/k1",
    "PUT /me/matches/k1",
    "PUT /me/matches/k1",
  ]);
});

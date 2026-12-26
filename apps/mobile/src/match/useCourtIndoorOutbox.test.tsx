/**
 * A match of basketball, tennis or padel indoors going up (TASK-552 part
 * D1b-A): kept at «Save», its run first, its match only once the API has
 * the run, one round at a time. Here with the court matches on.
 */
import type { Session } from "@shaperoute/shared-types";
import example from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { basketWhistle, newBasket, withBasketSetup } from "./basketState";
import { type CourtIndoor, endCourtIndoor } from "./courtIndoor";
import { loadCourtIndoorOutbox } from "./courtIndoorOut";
import { useCourtIndoorOutbox } from "./useCourtIndoorOutbox";

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));
jest.mock("./courtOn", () => ({ COURT_MATCHES_ON: true }));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const API = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const refresh = jest.fn();

function door(owner: number | null) {
  return function wrapper({ children }: { children: ReactNode }) {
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
          value={{ signedIn: true, owner, refresh } as unknown as ActivitiesDoor}
        >
          {children}
        </ActivitiesContext.Provider>
      </FollowsContext.Provider>
    );
  };
}

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

function played(key: string): CourtIndoor {
  const set = withBasketSetup(newBasket(T0), {
    team: null,
    opponent: null,
    position: null,
  });
  return {
    key,
    match: endCourtIndoor(basketWhistle(set, T0 + MIN), T0 + 40 * MIN),
  };
}

const RUN_SAVED = {
  id: "k1",
  activity: "basketball",
  started_at: new Date(T0 + MIN).toISOString(),
  duration_s: 2340,
  distance_m: 3200,
};
const MATCH_SAVED = {
  format: null,
  sets: null,
  ...example,
  id: "k1",
  activity: "basketball",
  updated_at: "2026-12-12T10:00:00Z",
};

type Reply = { status: number; body: unknown } | "offline";

function api(replies: { run?: Reply[]; match?: Reply[] }) {
  const calls: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    const kind = path.startsWith("/me/indoor-court-matches/") ? "run" : "match";
    const reply = replies[kind]?.shift() ?? "offline";
    if (reply === "offline") {
      throw new TypeError("Network request failed");
    }
    return Response.json(reply.body, { status: reply.status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(OWNER);
  refresh.mockClear();
});

test("the run goes first, then its match, and «My activities» asks again", async () => {
  const fake = api({
    run: [{ status: 201, body: RUN_SAVED }],
    match: [{ status: 201, body: MATCH_SAVED }],
  });
  const { result } = await renderHook(() => useCourtIndoorOutbox(fake.fetchFn), {
    wrapper: door(OWNER),
  });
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
    expect(fake.calls).toEqual([
      "PUT /me/indoor-court-matches/k1",
      "PUT /me/court-matches/k1",
    ]),
  );
  await waitFor(() => expect(loadCourtIndoorOutbox()).toEqual([]));
  expect(refresh).toHaveBeenCalled();
  const runBody = JSON.parse(
    String((fake.fetchFn as jest.Mock).mock.calls[0][1].body),
  ) as Record<string, unknown>;
  expect(runBody).toMatchObject({
    activity: "basketball",
    distance_m: 3200,
    heart_avg_bpm: 150,
    heart_shown: true,
  });
});

test("the match is never sent before the API has its run", async () => {
  const fake = api({ run: ["offline"] });
  const { result } = await renderHook(() => useCourtIndoorOutbox(fake.fetchFn), {
    wrapper: door(OWNER),
  });
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(fake.calls).toEqual(["PUT /me/indoor-court-matches/k1"]));
  expect(loadCourtIndoorOutbox()).toHaveLength(1);
  expect(refresh).not.toHaveBeenCalled();
});

test("signed out, or not ended: nothing is kept", async () => {
  const fake = api({});
  const out = await renderHook(() => useCourtIndoorOutbox(fake.fetchFn), {
    wrapper: door(null),
  });
  expect(out.result.current.save(played("k1"), null)).toBe("signed_out");
  const going: CourtIndoor = { key: "k2", match: basketWhistle(newBasket(T0), T0) };
  const signed = await renderHook(() => useCourtIndoorOutbox(fake.fetchFn), {
    wrapper: door(OWNER),
  });
  expect(signed.result.current.save(going, null)).toBe("nothing");
  expect(loadCourtIndoorOutbox()).toEqual([]);
});

test("kept without a network, a match goes on the app's return (TASK-705)", async () => {
  let listener: (next: AppStateStatus) => void = () => {};
  const remove = jest.fn();
  const listen = jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((_type, on) => {
      listener = on as (next: AppStateStatus) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  const fake = api({
    run: ["offline", { status: 201, body: RUN_SAVED }],
    match: [{ status: 201, body: MATCH_SAVED }],
  });
  const { result, unmount } = await renderHook(
    () => useCourtIndoorOutbox(fake.fetchFn),
    { wrapper: door(OWNER) },
  );
  // Nothing waits: the return asks nothing.
  await act(async () => listener("active"));
  expect(fake.calls).toEqual([]);
  await act(async () => {
    result.current.save(played("k1"), null);
  });
  await waitFor(() => expect(fake.calls).toHaveLength(1));
  await act(async () => listener("background"));
  expect(fake.calls).toHaveLength(1);
  await act(async () => listener("active"));
  await waitFor(() => expect(loadCourtIndoorOutbox()).toEqual([]));
  expect(fake.calls).toEqual([
    "PUT /me/indoor-court-matches/k1",
    "PUT /me/indoor-court-matches/k1",
    "PUT /me/court-matches/k1",
  ]);
  await unmount();
  expect(remove).toHaveBeenCalled();
  listen.mockRestore();
});

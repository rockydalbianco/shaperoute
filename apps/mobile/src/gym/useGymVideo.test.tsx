/**
 * The video of one's own workout at the gym for the share page (TASK-669
 * part B2, ADR-0487): nothing asked nor made until the page is on «Video»;
 * then the workout asked once as its owner, the card of a Story without a
 * photo given to `gymVideoScene`, and «Share» told when what the post shows
 * is known. The pictures themselves are `gymVideo.test.ts`'s: here the
 * scene is a stand-in, so what is checked is what it is made from and how
 * often.
 */
import type { GymSession, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import type { AccountState } from "../account/useAccount";
import { dayLabel } from "../activities/activityText";
import { appBody } from "../body/bodyProfile";
import { appLanguage } from "../i18n/language";
import type { VideoScene } from "../share/videoScene";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { appUnits } from "../units/units";
import { gymShareCard } from "./gymShareModel";
import { GYM_VIDEO_FORMAT, type GymVideo, gymVideoScene } from "./gymVideo";
import { useGymVideo } from "./useGymVideo";

jest.mock("./gymVideo", () => ({
  ...jest.requireActual<typeof import("./gymVideo")>("./gymVideo"),
  gymVideoScene: jest.fn(),
}));

const make = jest.mocked(gymVideoScene);
const fetchSpy = jest.spyOn(globalThis, "fetch");

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };

const WORKOUT: GymSession = {
  id: "key12345",
  started_at: "2026-12-22T17:00:00Z",
  duration_s: 3_480,
  rests: 0,
  rest_s: 0,
  show_exercises: true,
  heart_avg_bpm: 128,
  heart_max_bpm: 164,
  heart_shown: true,
  sets: [
    {
      exercise: "bench_press",
      kind: "load",
      reps: 8,
      load_kg: 70,
      at_s: 0,
      live: true,
    },
    {
      exercise: "lat_pulldown",
      kind: "load",
      reps: 12,
      load_kg: 45,
      at_s: 180,
      live: true,
    },
    { exercise: "plank", kind: "timed", duration_s: 90, at_s: 270, live: true },
  ],
};

type Asked = Parameters<typeof useGymVideo>[0];

/** The page on «Video», with all it knows of the workout. */
const ON_VIDEO: Asked = {
  on: true,
  gymKey: "key12345",
  durationS: 3_480,
  name: "Luca",
  title: "Push day",
  startedAt: "2026-12-22T17:00:00",
};

function door(state: AccountState, apiUrl: string | null): FollowsDoor {
  return {
    apiUrl,
    account: { state, sessionEnded: () => {} },
    openProfile: () => {},
  };
}

function videoOf(
  asked: Asked = ON_VIDEO,
  more: { state?: AccountState; apiUrl?: string | null } = {},
) {
  const value = door(
    more.state ?? SIGNED_IN,
    more.apiUrl === undefined ? "http://api" : more.apiUrl,
  );
  return renderHook((props: Asked) => useGymVideo(props), {
    initialProps: asked,
    wrapper: ({ children }: { children: ReactNode }) => (
      <FollowsContext.Provider value={value}>{children}</FollowsContext.Provider>
    ),
  });
}

/** The API answers the workout with this. */
function answer(body: GymSession) {
  fetchSpy.mockImplementation(async () => Response.json(body));
}

/** The API has not answered yet: the call that makes it answer. */
function waiting(): (response: Response) => void {
  let give: (response: Response) => void = () => {};
  fetchSpy.mockReturnValue(
    new Promise<Response>((resolve) => {
      give = resolve;
    }),
  );
  return (response) => give(response);
}

/** The requests made, as «METHOD address». */
function asked(): string[] {
  return fetchSpy.mock.calls.map(
    ([address, init]) => `${init?.method ?? "GET"} ${String(address)}`,
  );
}

/** What the last scene was made from. */
function lastVideo(): GymVideo {
  const calls = make.mock.calls;
  if (calls.length === 0) {
    throw new Error("No scene was made");
  }
  return calls[calls.length - 1][0];
}

/** The card the page shares of `workout`, as the video's: a Story's
 * without a photo. */
function cardOf(workout: GymSession | null) {
  return gymShareCard({
    session: workout,
    durationS: ON_VIDEO.durationS,
    format: GYM_VIDEO_FORMAT,
    body: appBody(),
    year: new Date().getFullYear(),
    units: appUnits(),
    language: appLanguage(),
  });
}

beforeEach(() => {
  fetchSpy.mockReset();
  answer(WORKOUT);
  make.mockReset();
  // A scene of its own for each time one is made.
  make.mockImplementation(() => ({ frames: [] }) as unknown as VideoScene);
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("nothing is asked nor made until the page is on «Video»", async () => {
  const { result } = await videoOf({ ...ON_VIDEO, on: false });
  await act(async () => {});
  expect(result.current).toEqual({ scene: null, ready: false });
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(make).not.toHaveBeenCalled();
});

test("on «Video» the workout is asked as its owner, once, and «Share» waits for it", async () => {
  const give = waiting();
  const { result } = await videoOf();
  // Not known yet what the post shows: the time alone, and not ready.
  expect(result.current.ready).toBe(false);
  expect(result.current.scene).not.toBeNull();
  expect(lastVideo().card).toEqual(cardOf(null));
  expect(lastVideo().card.exercises).toBe(false);
  await act(async () => {
    give(Response.json(WORKOUT));
  });
  expect(result.current.ready).toBe(true);
  expect(lastVideo().card).toEqual(cardOf(WORKOUT));
  expect(lastVideo().card.exercises).toBe(true);
  expect(lastVideo().card.rows.length).toBeGreaterThan(0);
  expect(asked()).toEqual(["GET http://api/me/gym-sessions/key12345"]);
  const headers = new Headers(fetchSpy.mock.calls[0]?.[1]?.headers);
  expect(headers.get("Authorization")).toBe(`Bearer ${(session as Session).token}`);
});

test("the scene is made from what the card has: name, day, title and seconds", async () => {
  const { result } = await videoOf();
  await act(async () => {});
  expect(lastVideo()).toEqual({
    name: "Luca",
    day: dayLabel("2026-12-22T17:00:00"),
    title: "Push day",
    card: cardOf(WORKOUT),
    durationS: 3_480,
  });
  // The scene the page gets is the one made last.
  expect(result.current.scene).toBe(
    make.mock.results[make.mock.results.length - 1].value,
  );
});

test("a title the runner did not write is no title, and the day is the API's when the page has none", async () => {
  const give = waiting();
  await videoOf({
    on: true,
    gymKey: "key12345",
    durationS: 3_480,
    name: "Luca",
    title: "  ",
  });
  expect(lastVideo().title).toBeNull();
  expect(lastVideo().day).toBe("");
  await act(async () => {
    give(Response.json(WORKOUT));
  });
  expect(lastVideo().title).toBeNull();
  expect(lastVideo().day).toBe(dayLabel(WORKOUT.started_at));
});

test("with the exercises hidden on the post, the video has none either", async () => {
  const hidden: GymSession = { ...WORKOUT, show_exercises: false };
  answer(hidden);
  const { result } = await videoOf();
  await act(async () => {});
  expect(result.current.ready).toBe(true);
  expect(lastVideo().card).toEqual(cardOf(hidden));
  expect(lastVideo().card.exercises).toBe(false);
  expect(lastVideo().card.rows).toEqual([]);
});

test.each<[string, Partial<Asked>, { state?: AccountState; apiUrl?: string | null }]>([
  ["no key", { gymKey: null }, {}],
  ["no account", {}, { state: SIGNED_OUT }],
  ["no API", {}, { apiUrl: null }],
])(
  "with %s nothing is asked: the time alone, ready at once",
  async (_what, over, more) => {
    const { result } = await videoOf({ ...ON_VIDEO, ...over }, more);
    await act(async () => {});
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.current.ready).toBe(true);
    expect(result.current.scene).not.toBeNull();
    expect(lastVideo().card).toEqual(cardOf(null));
  },
);

test("a workout the API does not have, or no answer at all: the time alone, and ready", async () => {
  fetchSpy.mockImplementation(async () =>
    Response.json({ detail: "Not found" }, { status: 404 }),
  );
  const missing = await videoOf();
  await act(async () => {});
  expect(missing.result.current.ready).toBe(true);
  expect(lastVideo().card).toEqual(cardOf(null));
  await missing.unmount();

  fetchSpy.mockReset();
  fetchSpy.mockRejectedValue(new TypeError("Network request failed"));
  const offline = await videoOf();
  await act(async () => {});
  expect(offline.result.current.ready).toBe(true);
  expect(lastVideo().card).toEqual(cardOf(null));
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("the pictures are made once for what they show, not at every render", async () => {
  const { result, rerender } = await videoOf();
  await act(async () => {});
  const made = make.mock.calls.length;
  const scene = result.current.scene;
  await rerender({ ...ON_VIDEO });
  await rerender({ ...ON_VIDEO });
  expect(make).toHaveBeenCalledTimes(made);
  expect(result.current.scene).toBe(scene);
  // Before the answer and after it: two scenes, no more.
  expect(made).toBe(2);
});

test("the answer is kept while the page is open: back on «Video» nothing is asked again", async () => {
  const { result, rerender } = await videoOf();
  await act(async () => {});
  await rerender({ ...ON_VIDEO, on: false });
  expect(result.current).toEqual({ scene: null, ready: false });
  await rerender({ ...ON_VIDEO });
  await act(async () => {});
  expect(result.current.ready).toBe(true);
  expect(lastVideo().card).toEqual(cardOf(WORKOUT));
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("the key found later is asked then, and another workout starts without the first's", async () => {
  // From the Feed the page has no key at first (part A2b).
  const { result, rerender } = await videoOf({ ...ON_VIDEO, gymKey: null });
  await act(async () => {});
  expect(fetchSpy).not.toHaveBeenCalled();
  await rerender({ ...ON_VIDEO });
  await act(async () => {});
  expect(result.current.ready).toBe(true);
  expect(lastVideo().card.exercises).toBe(true);

  const give = waiting();
  await rerender({ ...ON_VIDEO, gymKey: "another-key" });
  expect(result.current.ready).toBe(false);
  expect(lastVideo().card).toEqual(cardOf(null));
  await act(async () => {
    give(Response.json({ ...WORKOUT, id: "another-key" }));
  });
  expect(result.current.ready).toBe(true);
  expect(asked()).toEqual([
    "GET http://api/me/gym-sessions/key12345",
    "GET http://api/me/gym-sessions/another-key",
  ]);
});

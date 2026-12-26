/**
 * One activity with both its starts, the real store and the real requests
 * (TASK-592, review of #2501): the live the app makes by itself for the Live
 * map (`useLiveMapAtStart`), and the person's, who starts a planned one
 * (`usePlannedStart`) or uses the one that is on; with what sees to the lives
 * that nobody sends (`useLiveEnds`). What counts is what the server is left
 * with: one live, the right one, on the map; and none open that no phone can
 * end.
 */
import page from "@shaperoute/shared-types/fixtures/lives-page.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveItem, LivesPage, Session } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { reopenLiveEnds } from "../liveShare/liveEnds";
import {
  finishLiveShare,
  liveInFeed,
  liveShareLink,
  liveShareStatus,
  liveShareUse,
  resetLiveShare,
  sendLiveTo,
  startLiveShare,
  stopLiveShare,
} from "../liveShare/liveShareStore";
import { resetPlannedPost, takePlannedRun } from "../liveShare/plannedPost";
import { useLiveEnds } from "../liveShare/useLiveEnds";
import { usePlannedStart } from "../liveShare/usePlannedStart";
import type { RunPhase } from "../navigation/runControl";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { joinMapNow, leaveMapNow, useLiveMapAtStart } from "./useLiveMapAtStart";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

// The run's phase, moved by the test.
let mockPhase: RunPhase = "idle";
const mockListeners = new Set<() => void>();
jest.mock("../navigation/runControl", () => ({
  runControl: () => ({ phase: mockPhase }),
  subscribeRunControl: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
}));
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));

const API = "http://api";
const LATER = "2026-12-27T09:00:00Z";
const APPS = "the-app-s-own";
const THEIRS = "the-planned-one";
const BY_HAND = "for-a-friend";
const LINK = "https://getmuw.app/live/#AbC";
const PLANNED: LiveItem = { ...(page as LivesPage).lives[1], can_start: true };
const START = `POST /me/planned-lives/${PLANNED.planned_live_id}/start`;
/** An update goes this often while moving. */
const WORD_MS = 15_000;

type Live = { id: string; feed: string; map: "the app's" | "theirs" | null };

function refuse(status: 410 | 422): Response {
  const code = status === 422 ? "invalid_request" : "http_error";
  const error = { code, message: "…", suggested_distance_m: null, reason: null };
  return Response.json({ error }, { status });
}

/** The server, as far as these requests go: the live that is on, one at a
 * time, and what was asked. `meets` is what becomes of a request before it
 * gets there: null lets it through, an error is no network. */
function server() {
  let made = 0;
  const api = {
    on: null as Live | null,
    asked: [] as string[],
    /** «Who can see me on the Live map». */
    audience: "followers",
    /** The lives that had an update. */
    sent: new Set<string>(),
    meets: async (_request: string, _signal: AbortSignal): Promise<Response | null> =>
      null,
    answer: (request: string, body: Record<string, unknown> | null): Response => {
      const begin = (id: string, feed: string, url: string | null = null) => {
        api.on = { id, feed, map: null };
        return Response.json({ id, url, expires_at: LATER }, { status: 201 });
      };
      if (request === "GET /me/live-map") {
        return Response.json({ audience: api.audience, adult_confirmed: false });
      }
      if (request === "GET /me/planned-lives") {
        return Response.json([PLANNED]);
      }
      if (request === "GET /lives") {
        const { id = "", feed = "none" } = api.on ?? {};
        const sent = api.sent.has(id);
        const row: LiveItem = {
          ...(page as LivesPage).lives[0],
          owner: {
            public_id: (session as Session).user.public_id ?? "",
            username: "me",
            photo: null,
          },
          planned_live_id: id === THEIRS ? PLANNED.planned_live_id : null,
          share_id: id,
          state: "live",
          distance_m: sent ? 900 : null,
          duration_s: sent ? 300 : null,
        };
        return Response.json({ lives: feed === "none" ? [] : [row], next: null });
      }
      if (request === "POST /me/live-shares" && body?.link !== false) {
        return begin(BY_HAND, String(body?.audience_feed ?? "none"), LINK);
      }
      if (request === "POST /me/live-shares") {
        made += 1;
        return begin(
          made === 1 ? APPS : `${APPS}-${made}`,
          String(body?.audience_feed),
        );
      }
      if (request === START) {
        return begin(THEIRS, PLANNED.audience_feed);
      }
      const [, method, id, what] =
        /^(\w+) \/me\/live-shares\/([^/]+)\/?(\w*)$/.exec(request) ?? [];
      const live = api.on;
      if (live === null || live.id !== id) {
        return refuse(410);
      }
      if (what === "updates") {
        api.sent.add(id);
      }
      if (method === "DELETE") {
        api.on = null;
        return new Response(null, { status: 204 });
      }
      if (what === "map") {
        live.map = body?.made_for_map === true ? "the app's" : "theirs";
        return new Response(null, { status: 204 });
      }
      if (what === "send") {
        return Response.json({ sent: body?.to, skipped: [] });
      }
      if (what === "link") {
        return Response.json({ id, url: LINK, expires_at: LATER });
      }
      if (method === "PATCH") {
        live.feed = String(body?.audience_feed);
      } else if (body?.state === "finished") {
        api.on = null;
      }
      const status = body?.state ?? "live";
      return Response.json({ id, status, expires_at: LATER });
    },
  };
  jest.spyOn(globalThis, "fetch").mockImplementation((async (
    input: string,
    init: RequestInit,
  ) => {
    const request = `${init.method} ${input.replace(API, "")}`;
    api.asked.push(request);
    const met = await api.meets(request, init.signal as AbortSignal);
    const body = init.body === undefined ? null : JSON.parse(String(init.body));
    return met ?? api.answer(request, body);
  }) as never);
  return api;
}

const NO_NETWORK = new Error("Network request failed");

/** `request` gets there and is done, and its answer never comes back: the
 * phone gives it up after a while. */
function loses(api: ReturnType<typeof server>, request: string, signal: AbortSignal) {
  api.answer(request, { link: false, audience_feed: "followers" });
  return new Promise<never>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(NO_NETWORK));
  });
}
/** The PUT that puts a live on the map. */
function isMap(request: string): boolean {
  return request.endsWith("/map");
}

/** The choice made in «Who can see me», saved, and what the app does then. */
async function choose(api: ReturnType<typeof server>, audience: string) {
  api.audience = audience;
  await act(async () => void (audience === "nobody" ? leaveMapNow() : joinMapNow()));
  await wait();
}

/** What is held until `go`. */
function held() {
  let go: () => void = () => {};
  const until = new Promise<void>((resolve) => {
    go = resolve;
  });
  return { until, go };
}

/** The clock moves `ms`, and what it starts gets its answers. */
function wait(ms = 0): Promise<void> {
  return act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
    for (let turn = 0; turn < 10; turn += 1) {
      await jest.advanceTimersByTimeAsync(0);
    }
  });
}

async function moveTo(next: RunPhase): Promise<void> {
  await act(async () => {
    mockPhase = next;
    for (const listener of mockListeners) {
      listener();
    }
  });
  await wait();
}

/** The app with both starts, as it has them, to the end of a countdown. */
async function setOut() {
  const door = {
    apiUrl: API,
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
  } as unknown as FollowsDoor;
  function App() {
    usePlannedStart();
    useLiveMapAtStart({ on: true });
    useLiveEnds();
    return null;
  }
  const app = await render(
    <FollowsContext.Provider value={door}>
      <App />
    </FollowsContext.Provider>,
  );
  await moveTo("countdown");
  await moveTo("running");
  return app;
}

/** The end of the activity, as the recording screen tells it. */
async function finish(): Promise<void> {
  await act(async () => finishLiveShare());
  await wait();
}

let alert: jest.SpiedFunction<typeof Alert.alert>;

/** A button of the last question that has it. */
async function press(text: string): Promise<void> {
  const button = alert.mock.calls
    .flatMap(([, , buttons]) => (buttons ?? []) as AlertButton[])
    .filter((one) => one.text === text)
    .at(-1);
  expect(button).toBeDefined();
  await act(async () => button?.onPress?.());
  await wait();
}

beforeEach(() => {
  jest.useFakeTimers();
  mockPhase = "idle";
  mockListeners.clear();
  files.clear();
  resetLiveShare();
  reopenLiveEnds();
  resetPlannedPost();
  setCurrentOwner((session as Session).user.id);
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(() => {
  resetLiveShare();
  setCurrentOwner(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("«Start live» of a planned live takes the place of the app's own, on the map as theirs", async () => {
  const api = server();
  await setOut();
  // The app has made its own before the question can be read.
  expect(alert.mock.calls.map(([title]) => title)).toEqual([
    'Start live "Milano Marathon"?',
  ]);
  expect(api.on).toEqual({ id: APPS, feed: "followers", map: "the app's" });

  await press("Start live");
  expect(api.on).toEqual({ id: THEIRS, feed: "everyone", map: "theirs" });
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: THEIRS, url: null });
  // No second question; and the server had stopped the app's by itself.
  expect(alert).toHaveBeenCalledTimes(1);
  expect(api.asked.some((request) => request.startsWith("DELETE"))).toBe(false);

  // The updates are the planned one's, and so is the end, with its post.
  api.asked.length = 0;
  await wait(WORD_MS);
  expect(api.asked).toEqual([`POST /me/live-shares/${THEIRS}/updates`]);
  await finish();
  expect(api.on).toBeNull();
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(takePlannedRun()?.plannedLiveId).toBe(PLANNED.planned_live_id);
});

test("pressed while the app's own is still on its way: the planned one, on the map all the same", async () => {
  const api = server();
  const made = held();
  api.meets = async (request) => {
    if (request === "POST /me/live-shares") {
      await made.until;
    }
    return null;
  };
  await setOut();
  expect(liveShareStatus()).toEqual({ kind: "starting" });
  await press("Start live");
  expect(api.asked).not.toContain(START);
  made.go();
  await wait();
  expect(api.on).toEqual({ id: THEIRS, feed: "everyone", map: "theirs" });
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: THEIRS, url: null });
});

test("an activity that ends in that wait leaves nothing on, and starts nothing more", async () => {
  const api = server();
  const made = held();
  api.meets = async (request) => {
    if (request === "POST /me/live-shares") {
      await made.until;
    }
    return null;
  };
  await setOut();
  await press("Start live");
  await finish();
  made.go();
  await wait();
  expect(api.asked).not.toContain(START);
  expect(api.on).toBeNull();
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

test("a planned live that cannot start leaves the app's own as it was", async () => {
  const api = server();
  await setOut();
  api.meets = async (request) => {
    if (request === START) {
      throw NO_NETWORK;
    }
    return null;
  };
  await press("Start live");
  // Said, for «Sharing live» would look the same: this one is the app's. Once
  // the server has said that it goes on, for no answer said nothing.
  expect(alert).toHaveBeenCalledTimes(1);
  await wait(WORD_MS);
  expect(alert.mock.lastCall).toEqual([
    "The planned live didn't start. The one you're sharing now goes on.",
  ]);
  expect(api.on).toEqual({ id: APPS, feed: "followers", map: "the app's" });
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: APPS, url: null });
  // Nothing of theirs to post at the end; and it gives way to the next one.
  expect(takePlannedRun()).toBeNull();
  expect(liveShareUse()).toBe("none");
  api.meets = async () => null;
  await press("Start live");
  expect(api.on).toEqual({ id: THEIRS, feed: "everyone", map: "theirs" });
});

test("the planned one made and its answer lost: the phone goes on with that one, not with one that is over", async () => {
  const api = server();
  await setOut();
  api.meets = async (request, signal) =>
    request === START ? loses(api, request, signal) : null;
  await press("Start live");
  // The app's own is told that it is over while the answer is waited for:
  // no other start gets in between.
  await wait(WORD_MS);
  expect(liveShareStatus()).toEqual({ kind: "starting" });
  await wait(WORD_MS);
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: THEIRS, url: null });
  expect(api.on).toMatchObject({ id: THEIRS, feed: "everyone" });
  expect(api.sent).toContain(THEIRS);
  // Nothing was said of one that goes on; and at its end there is its post.
  expect(alert).toHaveBeenCalledTimes(1);
  await finish();
  expect(api.on).toBeNull();
  expect(takePlannedRun()?.plannedLiveId).toBe(PLANNED.planned_live_id);
});

test("«Nobody» by mistake and back, or chosen halfway for the first time: on the map from then on", async () => {
  for (const first of ["followers", "nobody"]) {
    const api = server();
    api.audience = first;
    const app = await setOut();
    if (first === "followers") {
      expect(api.on).toEqual({ id: APPS, feed: "followers", map: "the app's" });
      await choose(api, "nobody");
    }
    expect(api.on).toBeNull();
    expect(liveShareStatus()).toEqual({ kind: "off" });

    await choose(api, "followers");
    const id = first === "followers" ? `${APPS}-2` : APPS;
    expect(api.on).toEqual({ id, feed: "followers", map: "the app's" });
    expect(liveShareStatus()).toEqual({ kind: "sharing", id, url: null });
    // One live, that ends with the activity.
    await finish();
    expect(api.on).toBeNull();
    await act(async () => void (await app.unmount()));
    await moveTo("idle");
    resetLiveShare();
    reopenLiveEnds();
    files.clear();
  }
});

test("a live of the person's own is on: «Followers» halfway puts that one on the map, as it is", async () => {
  const api = server();
  api.audience = "nobody";
  await setOut();
  const mine = { baseUrl: API, token: (session as Session).token };
  await act(async () => void (await startLiveShare(mine, "running")));
  await choose(api, "followers");
  expect(api.on).toEqual({ id: BY_HAND, feed: "none", map: "theirs" });
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: BY_HAND, url: LINK });
});

test("the app's own over while the planned one is asked for, and that one refused: nothing is on", async () => {
  const api = server();
  await setOut();
  const asked = held();
  api.meets = async (request) => {
    if (request === START) {
      await asked.until;
      return refuse(422);
    }
    return null;
  };
  await press("Start live");
  api.on = null;
  await wait(WORD_MS);
  expect(liveShareStatus()).toEqual({ kind: "starting" });
  asked.go();
  await wait();
  expect(liveShareStatus()).toEqual({ kind: "off" });
  // Nor is anybody told that it goes on.
  expect(alert).toHaveBeenCalledTimes(1);
});

test("the app's own made and its answer lost: it does not stay in the followers' Feed", async () => {
  for (const nobody of [false, true]) {
    const api = server();
    let away = false;
    api.meets = async (request, signal) => {
      if (request === "POST /me/live-shares") {
        away = nobody;
        return loses(api, request, signal);
      }
      if (away) {
        throw NO_NETWORK;
      }
      return null;
    };
    const app = await setOut();
    expect(api.on).toMatchObject({ id: APPS, feed: "followers" });
    await wait(20_000);
    expect(liveShareStatus()).toEqual({ kind: "off" });
    if (nobody) {
      // The network is back much later, and «Nobody» is saved: it is looked
      // for then, not at its turn.
      await wait(10 * WORD_MS);
      expect(api.on).not.toBeNull();
      away = false;
      await act(async () => void leaveMapNow());
      await wait();
    }
    expect(api.asked).toContain(`DELETE /me/live-shares/${APPS}`);
    expect(api.on).toBeNull();
    await act(async () => void (await app.unmount()));
    await moveTo("idle");
    resetLiveShare();
    reopenLiveEnds();
    files.clear();
  }
});

test("no network for a while at the start: the live is kept, gets on the map and ends with the activity", async () => {
  const api = server();
  let down = false;
  api.meets = async (request) => {
    down ||= isMap(request);
    if (down) {
      throw NO_NETWORK;
    }
    return null;
  };
  await setOut();
  const tried = api.asked.filter(isMap).length;
  await wait(5 * 60_000);
  // Nothing is heard of the server: the map is not asked in vain.
  expect(api.asked.filter(isMap)).toHaveLength(tried);
  // Stopped now, it would stay on the server with no phone to end it.
  expect(api.asked.some((request) => request.startsWith("DELETE"))).toBe(false);
  expect(api.on).toEqual({ id: APPS, feed: "followers", map: null });
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: APPS, url: null });

  api.meets = async () => null;
  api.asked.length = 0;
  await wait(2 * WORD_MS);
  expect(api.asked).toEqual([
    `POST /me/live-shares/${APPS}/updates`,
    `POST /me/live-shares/${APPS}/updates`,
    `PUT /me/live-shares/${APPS}/map`,
  ]);
  expect(api.on).toEqual({ id: APPS, feed: "followers", map: "the app's" });
  await finish();
  expect(api.on).toBeNull();
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

test("over while the map was asked in vain: nothing of it is left for the next activity", async () => {
  const api = server();
  const lost = held();
  api.meets = async (request) => {
    if (isMap(request)) {
      await lost.until;
      throw NO_NETWORK;
    }
    return null;
  };
  await setOut();
  await finish();
  lost.go();
  await wait();
  api.meets = async () => null;
  api.asked.length = 0;
  await moveTo("idle");
  await moveTo("countdown");
  await moveTo("running");
  expect(api.on).toEqual({ id: `${APPS}-2`, feed: "followers", map: "the app's" });
  expect(api.asked.filter(isMap)).toHaveLength(1);
});

test("«Stop sharing», then a link for one friend: the map still being asked does not get it", async () => {
  const api = server();
  const lost = held();
  api.meets = async (request) => {
    if (isMap(request)) {
      await lost.until;
      throw NO_NETWORK;
    }
    return null;
  };
  await setOut();
  await act(async () => stopLiveShare());
  await wait();
  expect(api.on).toBeNull();
  const own = { baseUrl: API, token: (session as Session).token };
  await act(async () => void (await startLiveShare(own, "running")));
  lost.go();
  api.meets = async () => null;
  await wait(10 * WORD_MS);
  // Whoever follows them does not see it: one friend has the link.
  expect(api.on).toEqual({ id: BY_HAND, feed: "none", map: null });
  expect(api.asked.filter(isMap)).toHaveLength(1);
});

test("refused by the map with nobody using it: stopped, on the server too", async () => {
  const api = server();
  api.meets = async (request) => (isMap(request) ? refuse(422) : null);
  await setOut();
  expect(api.on).toBeNull();
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

// `feed`: who sees it there in the end. The map's followers go, unless the
// person chose them.
test.each([
  ["sent with «Send in MuW»", () => sendLiveTo(["grace"]), "none"],
  ["its link taken", () => liveShareLink(), "none"],
  ["«Followers» chosen by hand", () => liveInFeed("followers"), "followers"],
])("refused by the map once used, %s: it goes on", async (_what, uses, feed) => {
  const api = server();
  const asked = held();
  api.meets = async (request) => {
    if (!isMap(request)) {
      return null;
    }
    await asked.until;
    return refuse(422);
  };
  await setOut();
  await act(async () => void (await uses()));
  asked.go();
  await wait();
  expect(api.on).toEqual({ id: APPS, feed, map: null });
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: APPS });
});

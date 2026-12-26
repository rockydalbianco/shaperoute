/**
 * A live ends even without network (TASK-592 part G1-8), with the real store
 * and the real file, against a small server that knows whose each live is.
 * What counts is what the server is left with: no live open that nobody can
 * end, none ended that is somebody else's or goes on, and a phone that does
 * not ask for ever.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { addFix, emptyTrack } from "../navigation/trackRecorder";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { LIVE_ENDS_FILE, reopenLiveEnds } from "./liveEnds";
import {
  finishLiveShare,
  liveShareLink,
  liveShareStatus,
  observeLiveNumbers,
  observeLiveShare,
  resetLiveShare,
  startLiveShare,
  stopLiveShare,
} from "./liveShareStore";
import { MOST_TRIES, TAKEN_UP_WITHIN_MS, useLiveEnds } from "./useLiveEnds";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const API = "http://api";
const LINK = "https://getmuw.app/live/#AbC";
const T0 = Date.parse("2026-12-26T10:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NUMBERS = { distance_m: 12_400, duration_s: 4800, heart_bpm: 151 };

const ADA = { ...(session as Session), token: "ada's" };
const BOB: Session = {
  ...ADA,
  token: "bob's",
  user: { ...ADA.user, id: ADA.user.id + 1 },
};

type Live = {
  of: string;
  is: "on" | "stopped" | "finished";
  stats?: unknown;
  /** When its points were taken, and the state of its last update. */
  points?: string[];
  state?: string;
};

/** The server: whose each live is and how it is, one on for each account;
 * who asked what. `up` false is no network, and `silent` one that never
 * answers; `says`, an answer in the place of its own; `checkin`, the state of
 * the safety check-in on every live. */
function server() {
  const api = {
    lives: {} as Record<string, Live>,
    asked: [] as string[],
    up: true,
    silent: false,
    checkin: null as string | null,
    says: (_request: string): Response | null => null,
  };
  const refuse = (status: number, message: string, code = "http_error") =>
    Response.json(
      { error: { code, message, suggested_distance_m: null, reason: null } },
      { status },
    );
  jest.spyOn(globalThis, "fetch").mockImplementation((async (
    input: string,
    { method, headers, body, signal }: RequestInit,
  ) => {
    const path = input.replace(API, "");
    const of = (headers as Record<string, string>).Authorization.replace("Bearer ", "");
    if (!api.up) {
      throw new Error("Network request failed");
    }
    if (api.silent) {
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("cut")));
      });
    }
    api.asked.push(`${of} ${method} ${path}`);
    const said = api.says(`${method} ${path}`);
    if (said !== null) {
      return said;
    }
    if (path === "/me/live-shares") {
      const id = `live-${Object.keys(api.lives).length + 1}`;
      for (const live of Object.values(api.lives)) {
        live.is = live.of === of && live.is === "on" ? "stopped" : live.is;
      }
      api.lives[id] = { of, is: "on" };
      const url = JSON.parse(String(body)).link === false ? null : LINK;
      return Response.json({ id, url, expires_at: "" }, { status: 201 });
    }
    const [, id, what] = /^\/me\/live-shares\/([^/]+)\/?(\w*)$/.exec(path) ?? [];
    const live = api.lives[id];
    if (live?.of !== of) {
      return refuse(404, "No live share with this id.");
    }
    if (what === "checkin") {
      return api.checkin === null
        ? refuse(404, "No safety check-in on this live share.")
        : Response.json({ state: api.checkin });
    }
    if (method === "DELETE") {
      live.is = "stopped";
      return new Response(null, { status: 204 });
    }
    if (live.is !== "on") {
      return refuse(410, "This live share has ended: make a new one.");
    }
    if (what === "link") {
      const url = `${LINK}-${api.asked.length}`;
      return Response.json({ id, url, expires_at: "" }, { status: 201 });
    }
    const update = JSON.parse(String(body));
    live.state = update.state;
    live.points = [
      ...(live.points ?? []),
      ...update.points.map((point: { at: string }) => point.at),
    ];
    if (update.state === "finished") {
      Object.assign(live, { is: "finished", stats: update.stats });
    }
    return Response.json({ id, status: update.state, expires_at: "" });
  }) as never);
  return api;
}

let turned: ((next: AppStateStatus) => void)[] = [];

/** The clock moves `ms`, and what it starts gets its answers. */
function wait(ms = 0): Promise<void> {
  return act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
    for (let turn = 0; turn < 10; turn += 1) {
      await jest.advanceTimersByTimeAsync(0);
    }
  });
}

async function backInFront(): Promise<void> {
  await act(async () => turned.forEach((listener) => listener("active")));
  await wait();
}

/** The app open with `who` signed in; again for another account. */
async function appOf(who: Session | null) {
  setCurrentOwner(who?.user.id ?? null);
  const door = {
    apiUrl: API,
    account: {
      state:
        who === null ? { status: "signedOut" } : { status: "signedIn", session: who },
      sessionEnded: () => {},
    },
  } as unknown as FollowsDoor;
  function App() {
    useLiveEnds();
    return null;
  }
  const app = await render(
    <FollowsContext.Provider value={door}>
      <App />
    </FollowsContext.Provider>,
  );
  await wait();
  return app;
}

/** The app closed by the phone: nothing of it is left but its files, and
 * what was on its way ends with it. */
async function closed(app: { unmount: () => Promise<void> | void }): Promise<void> {
  await act(async () => void (await app.unmount()));
  jest.clearAllTimers();
  resetLiveShare();
  reopenLiveEnds();
}

/** A recording without a track on screen: a workout. */
function workout(): void {
  observeLiveNumbers(() => NUMBERS, false);
}

/** A run on screen, a point every 10 s from `from` to `to`. */
function run(from: number, to: number, paused = false): void {
  let track = emptyTrack();
  for (let at = from; at <= to; at += 10_000) {
    const point: [number, number] = [46 + (at - from) / 1e8, 11.1];
    track = addFix(track, { point, timeMs: at, accuracyM: 5 });
  }
  observeLiveShare({ track, kcal: null, bpm: null, paused });
}

/** «Share live» of `who` during what is `onScreen`, and the first update. */
async function share(
  who: Session,
  onScreen: () => void = workout,
  choice: { link?: boolean } = {},
): Promise<void> {
  onScreen();
  await act(async () => {
    const api = { baseUrl: API, token: who.token, key: null };
    await startLiveShare(api, "running", null, choice);
  });
  await wait();
  expect(liveShareStatus().kind).toBe("sharing");
}

/** The activity ends, or «Stop sharing». */
async function end(how: () => unknown): Promise<void> {
  await act(async () => void how());
  await wait();
}

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  files.clear();
  resetLiveShare();
  reopenLiveEnds();
  turned = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    const mine = listener as (next: AppStateStatus) => void;
    turned.push(mine);
    return {
      remove: () => {
        turned = turned.filter((other) => other !== mine);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  resetLiveShare();
  setCurrentOwner(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("with the network there, an end is told once and nothing is left", async () => {
  const api = server();
  await appOf(ADA);
  for (const [how, is] of [
    [finishLiveShare, "finished"],
    [stopLiveShare, "stopped"],
  ] as const) {
    await share(ADA);
    const asked = api.asked.length;
    await end(how);
    await wait(2 * HOUR);
    expect(api.asked).toHaveLength(asked + 1);
    expect(Object.values(api.lives).at(-1)?.is).toBe(is);
    expect([...files.keys()].filter((name) => name.includes(LIVE_ENDS_FILE))).toEqual(
      [],
    );
  }
});

test("no network as the activity ends: finished once it is back, with its numbers", async () => {
  const api = server();
  await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(finishLiveShare);
  await wait(5 * MINUTE);
  // The phone has given the live up; the server has it on.
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.lives["live-1"].is).toBe("on");
  api.up = true;
  await wait(8 * MINUTE);
  expect(api.lives["live-1"]).toMatchObject({
    is: "finished",
    // As they were at the end; the heart rate is not kept on the phone.
    stats: { ...NUMBERS, heart_bpm: null },
  });
  const asked = api.asked.length;
  await wait(24 * HOUR);
  expect(api.asked).toHaveLength(asked);
});

test("no network at «Stop sharing»: stopped as the app comes back in front", async () => {
  const api = server();
  await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(stopLiveShare);
  await wait(MINUTE);
  expect(api.lives["live-1"].is).toBe("on");
  api.up = true;
  await backInFront();
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("the app closed before the network is back: told as it opens", async () => {
  const api = server();
  // They ended it: said whatever counts on it, and with nothing asked first.
  api.checkin = "armed";
  for (const [how, id, is, request] of [
    [finishLiveShare, "live-1", "finished", "POST /me/live-shares/live-1/updates"],
    [stopLiveShare, "live-2", "stopped", "DELETE /me/live-shares/live-2"],
  ] as const) {
    const app = await appOf(ADA);
    await share(ADA);
    api.silent = true;
    await end(how);
    // At once: before anybody has given up.
    await closed(app);
    api.silent = false;
    await wait(10 * MINUTE);
    expect(api.lives[id].is).toBe("on");
    api.asked.length = 0;
    const again = await appOf(ADA);
    expect(api.asked).toEqual([`ada's ${request}`]);
    expect(api.lives[id].is).toBe(is);
    await closed(again);
  }
});

test("more than an hour after the end the live is over: stopped, not «finished» for an hour more", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(finishLiveShare);
  await closed(app);
  await wait(HOUR);
  api.up = true;
  await appOf(ADA);
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("numbers the server does not take: over all the same", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA);
  api.says = (request) =>
    request.endsWith("/updates")
      ? Response.json(
          {
            error: {
              code: "invalid_request",
              message: "…",
              suggested_distance_m: null,
              reason: null,
            },
          },
          { status: 422 },
        )
      : null;
  await end(finishLiveShare);
  await wait();
  expect(api.lives["live-1"].is).toBe("stopped");
  await closed(app);
});

test("another account on the phone: never its live nor its token; back, it is told", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(stopLiveShare);
  await closed(app);
  api.up = true;
  api.asked.length = 0;

  const bobs = await appOf(BOB);
  await wait(HOUR);
  await backInFront();
  expect(api.asked).toEqual([]);
  // Bob's own live does not let go of what is Ada's, nor end it.
  await share(BOB);
  await end(stopLiveShare);
  expect(api.asked.every((request) => request.startsWith("bob's "))).toBe(true);
  expect(api.lives).toMatchObject({
    "live-1": { of: "ada's", is: "on" },
    "live-2": { of: "bob's", is: "stopped" },
  });
  await closed(bobs);
  const nobody = await appOf(null);
  await wait(HOUR);
  await closed(nobody);

  api.asked.length = 0;
  await appOf(ADA);
  expect(api.asked).toEqual(["ada's DELETE /me/live-shares/live-1"]);
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("a live over on the server already, or not there: asked once, and forgotten", async () => {
  for (const status of [404, 410]) {
    const api = server();
    const app = await appOf(ADA);
    await share(ADA);
    api.up = false;
    await end(finishLiveShare);
    await closed(app);
    api.up = true;
    api.asked.length = 0;
    if (status === 410) {
      api.lives["live-1"].is = "stopped";
    } else {
      delete api.lives["live-1"];
    }
    const again = await appOf(ADA);
    await wait(HOUR);
    await backInFront();
    expect(api.asked).toEqual(["ada's POST /me/live-shares/live-1/updates"]);
    await closed(again);
  }
});

test("a new live meanwhile: it goes on, and nothing more is asked of the one before", async () => {
  const api = server();
  await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(stopLiveShare);
  api.up = true;
  await share(ADA);
  api.asked.length = 0;
  await wait(30 * MINUTE);
  await backInFront();
  // The server stopped the one before as it made this one.
  expect(api.lives).toMatchObject({
    "live-1": { is: "stopped" },
    "live-2": { is: "on" },
  });
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "live-2" });
  expect(new Set(api.asked)).toEqual(
    new Set(["ada's POST /me/live-shares/live-2/updates"]),
  );
});

test("a network that never comes back: a few tries, each later, then none until the app is in front", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(stopLiveShare);
  await closed(app);
  // Every try gets there and finds the server in trouble.
  api.up = true;
  api.says = () => new Response(null, { status: 503 });
  api.asked.length = 0;
  await appOf(ADA);
  expect(api.asked).toHaveLength(1);
  await wait(30_000);
  expect(api.asked).toHaveLength(2);
  await wait(30_000);
  expect(api.asked).toHaveLength(2);
  await wait(30_000);
  expect(api.asked).toHaveLength(3);
  await wait(10 * HOUR);
  expect(api.asked).toHaveLength(MOST_TRIES);
  await backInFront();
  expect(api.asked).toHaveLength(MOST_TRIES + 1);
  // A day later there is nothing to tell: no request at all.
  await wait(15 * HOUR);
  const asked = api.asked.length;
  await backInFront();
  expect(api.asked).toHaveLength(asked);
});

test("a session that ended is asked nothing more; the live waits for its account", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(stopLiveShare);
  await closed(app);
  api.up = true;
  api.asked.length = 0;
  api.says = () =>
    Response.json(
      {
        error: {
          code: "session_expired",
          message: "…",
          suggested_distance_m: null,
          reason: null,
        },
      },
      { status: 401 },
    );
  const out = await appOf(ADA);
  await wait(HOUR);
  expect(api.asked).toHaveLength(1);
  await closed(out);
  api.says = () => null;
  await appOf({ ...ADA, token: "ada's" });
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("the app closed in the middle of a live: it ends, unless a safety check-in counts on it", async () => {
  for (const [checkin, is] of [
    [null, "stopped"],
    ["ok", "stopped"],
    ["ended", "stopped"],
    ["armed", "on"],
    ["asking", "on"],
    ["alerted", "on"],
    ["a state of tomorrow", "on"],
  ] as const) {
    const api = server();
    const app = await appOf(ADA);
    await share(ADA);
    await closed(app);
    api.checkin = checkin;
    api.asked.length = 0;
    const again = await appOf(ADA);
    expect(api.asked[0]).toBe("ada's GET /me/live-shares/live-1/checkin");
    await wait(HOUR);
    expect(api.lives["live-1"].is).toBe(is);
    expect(api.asked.length).toBeLessThanOrEqual(MOST_TRIES);
    await closed(again);
    files.clear();
  }
});

test("a run the app was closed in opens again: its live goes on, behind the same link", async () => {
  const api = server();
  let app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  const on = { kind: "sharing", id: "live-1", url: LINK };
  let now = T0;
  // Whichever is known first, the run or the account; and more than once.
  for (const first of ["the account", "the run", "the account"]) {
    await closed(app);
    expect(liveShareStatus()).toEqual({ kind: "off" });
    await wait(5 * MINUTE);
    now = Date.now();
    api.asked.length = 0;
    const seen = [...(api.lives["live-1"].points ?? [])];
    if (first === "the run") {
      run(T0, now);
      expect(liveShareStatus()).toEqual({ kind: "off" });
      app = await appOf(ADA);
    } else {
      app = await appOf(ADA);
      // Meanwhile nothing is asked, nor told of it.
      expect(api.asked).toEqual([]);
      await act(async () => run(T0, now));
      await wait();
    }
    expect(liveShareStatus()).toEqual(on);
    await wait(MINUTE);
    await act(async () => run(T0, now + MINUTE));
    await wait(HOUR);
    // An update after the other, and nothing else.
    expect(new Set(api.asked)).toEqual(
      new Set(["ada's POST /me/live-shares/live-1/updates"]),
    );
    expect(api.lives["live-1"].is).toBe("on");
    // The points from here on: those before are not sent again.
    const points = (api.lives["live-1"].points ?? []).slice(seen.length);
    expect(points.length).toBeGreaterThan(0);
    expect(points.every((at) => Date.parse(at) > now)).toBe(true);
  }
  await end(finishLiveShare);
  expect(api.lives["live-1"].is).toBe("finished");
  expect(files.size).toBe(0);
});

test("a run that opens again in a pause: its live is in a pause too", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  await closed(app);
  await wait(HOUR);
  await appOf(ADA);
  await act(async () => run(T0, T0 + MINUTE, true));
  await wait();
  expect(api.lives["live-1"]).toMatchObject({ is: "on", state: "paused" });
  await end(stopLiveShare);
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("only the run it was made in takes a live up; else it ends a minute after", async () => {
  const another = () => run(T0 + HOUR, T0 + HOUR + MINUTE);
  const over = () => {
    run(T0, T0 + MINUTE);
    finishLiveShare();
  };
  const nothing = () => {};
  for (const [before, after] of [
    [nothing, nothing],
    [another, nothing],
    [nothing, another],
    [workout, workout],
    // Seen and ended before the account was known.
    [over, nothing],
  ]) {
    const api = server();
    let app = await appOf(ADA);
    await share(ADA, () => run(T0, T0 + MINUTE));
    await closed(app);
    api.asked.length = 0;
    before();
    app = await appOf(ADA);
    await act(async () => after());
    await wait(TAKEN_UP_WITHIN_MS - 1);
    expect(api.asked).toEqual([]);
    expect(api.lives["live-1"].is).toBe("on");
    await wait(1);
    expect(api.asked).toEqual([
      "ada's GET /me/live-shares/live-1/checkin",
      "ada's DELETE /me/live-shares/live-1",
    ]);
    // Too late now, for its own run too.
    await act(async () => run(T0, T0 + MINUTE));
    expect(liveShareStatus()).toEqual({ kind: "off" });
    expect(api.lives["live-1"].is).toBe("stopped");
    await closed(app);
    files.clear();
  }
});

test("a recording without a track is not known again: its live ends as the app opens", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, workout);
  await closed(app);
  workout();
  await appOf(ADA);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("the run opens again with another account, or none: the live is not theirs to go on with", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  await closed(app);
  api.asked.length = 0;
  for (const who of [BOB, null]) {
    const theirs = await appOf(who);
    await act(async () => run(T0, T0 + MINUTE));
    await wait(HOUR);
    expect(liveShareStatus()).toEqual({ kind: "off" });
    expect(api.asked).toEqual([]);
    await closed(theirs);
  }
  // Its account goes away before the run is there.
  const hers = await appOf(ADA);
  await act(async () => void (await hers.unmount()));
  run(T0, T0 + MINUTE);
  await wait(HOUR);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.asked).toEqual([]);
});

test("«Stop sharing» before the app was closed: the run opens again without its live", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  api.silent = true;
  await end(stopLiveShare);
  await closed(app);
  api.silent = false;
  run(T0, T0 + 2 * MINUTE);
  await appOf(ADA);
  await wait(HOUR);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.lives["live-1"].is).toBe("stopped");
  expect(api.lives["live-1"].points).toEqual([]);
});

test("a live over on the server meanwhile: the run goes on without it", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  await closed(app);
  api.lives["live-1"].is = "stopped";
  api.asked.length = 0;
  run(T0, T0 + MINUTE);
  await appOf(ADA);
  await wait(HOUR);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.asked).toEqual([
    "ada's POST /me/live-shares/live-1/updates",
    "ada's DELETE /me/live-shares/live-1",
  ]);
  expect(files.size).toBe(0);
});

test("taken up and stopped in the first minute, without network: it ends all the same", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  await closed(app);
  run(T0, T0 + MINUTE);
  await appOf(ADA);
  expect(liveShareStatus().kind).toBe("sharing");
  api.up = false;
  await end(stopLiveShare);
  api.up = true;
  await wait(TAKEN_UP_WITHIN_MS);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.lives["live-1"].is).toBe("stopped");
  expect(files.size).toBe(0);
});

test("a new live before the run is back: it is the one that goes on", async () => {
  const api = server();
  const app = await appOf(ADA);
  await share(ADA, () => run(T0, T0 + MINUTE));
  await closed(app);
  await appOf(ADA);
  await share(ADA, () => run(T0 + HOUR, T0 + HOUR + MINUTE));
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "live-2" });
  await end(stopLiveShare);
  // The one before is over: its own run does not bring it back.
  await act(async () => run(T0, T0 + MINUTE));
  await wait(HOUR);
  expect(liveShareStatus()).toEqual({ kind: "off" });
  expect(api.lives).toMatchObject({
    "live-1": { is: "stopped" },
    "live-2": { is: "stopped" },
  });
});

test("what is known after the live was made is kept too: the first point, and «Share link»", async () => {
  const api = server();
  const app = await appOf(ADA);
  // A run before this one, and its live, are no part of it; then no point yet.
  await share(ADA, () => run(T0 - HOUR, T0 - HOUR + MINUTE));
  await end(finishLiveShare);
  await share(ADA, () => {}, { link: false });
  await act(async () => run(T0, T0 - 1));
  await act(async () => run(T0, T0 + MINUTE));
  const url = await liveShareLink();
  expect(url).toMatch(LINK);
  await closed(app);
  run(T0, T0 + 2 * MINUTE);
  await appOf(ADA);
  expect(liveShareStatus()).toEqual({ kind: "sharing", id: "live-2", url });
  expect(api.asked.filter((request) => request.endsWith("/link"))).toHaveLength(1);
});

test("over while it was being made, without network: it does not stay open", async () => {
  const api = server();
  await appOf(ADA);
  api.says = (request) => {
    if (request === "POST /me/live-shares") {
      // Made, and the network goes as the answer comes.
      api.lives["live-1"] = { of: "ada's", is: "on" };
      finishLiveShare();
      api.up = false;
      return Response.json(
        { id: "live-1", url: LINK, expires_at: "" },
        { status: 201 },
      );
    }
    return null;
  };
  await act(async () => {
    const own = { baseUrl: API, token: ADA.token, key: null };
    expect(await startLiveShare(own, "running")).toEqual({ kind: "failed" });
  });
  await wait();
  expect(api.lives["live-1"].is).toBe("on");
  api.up = true;
  await wait(MINUTE);
  expect(api.lives["live-1"].is).toBe("stopped");
});

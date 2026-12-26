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
import { newWorkout } from "../gym/workout";
import { saveWorkout } from "../gym/workoutStore";
import {
  controlRun,
  runControl,
  type RunSession,
  skipCountdown,
} from "../navigation/runControl";
import { clearRun, startRun } from "../navigation/trackStore";
import { newPoolSwim } from "../pool/poolSwim";
import { savePoolSwim } from "../pool/poolStore";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { LIVE_ENDS_FILE, reopenLiveEnds } from "./liveEnds";
import {
  finishLiveShare,
  liveShareStatus,
  observeLiveNumbers,
  resetLiveShare,
  startLiveShare,
  stopLiveShare,
} from "./liveShareStore";
import { videoMayBeOn, videoToRemove } from "../liveVideo/liveVideoEnds";
import { MOST_TRIES, useLiveEnds } from "./useLiveEnds";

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

type Live = { of: string; is: "on" | "stopped" | "finished"; stats?: unknown };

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
      return Response.json({ id, url: LINK, expires_at: "" }, { status: 201 });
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
    const update = JSON.parse(String(body));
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

/** The app asleep for `ms`, and back in front: the phone's clock goes on
 * without it. */
async function asleep(ms: number): Promise<void> {
  jest.setSystemTime(Date.now() + ms);
  await backInFront();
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

/** «Share live» of `who`, and the first update. */
async function share(who: Session): Promise<void> {
  observeLiveNumbers(() => NUMBERS, false);
  await act(async () => {
    await startLiveShare({ baseUrl: API, token: who.token, key: null }, "running");
  });
  await wait();
  expect(liveShareStatus().kind).toBe("sharing");
}

/** The controls of the last run: a test that stops halfway leaves none on. */
let controls: RunSession | null = null;

/** A run as the app records it, taken up from its file when there is one. */
function record() {
  const recorder = startRun([], Date.now());
  const mine = controlRun(recorder, { onChange: () => {}, say: () => {} });
  controls = mine;
  skipCountdown();
  return {
    /** Moving, with a fix every 5 s. */
    async go(ms: number) {
      for (let done = 0; done < ms; done += 5000) {
        await wait(5000);
        const point: [number, number] = [46 + (Date.now() - T0) / 5e7, 11.1];
        mine.onFix({ point, timeMs: Date.now(), accuracyM: 5 }, false);
      }
    },
    /** Its screen goes first, and the rest in the same turn. */
    over() {
      finishLiveShare();
      mine.end();
      recorder.stop();
    },
    /** The app is closed: only its file is left. */
    gone: () => mine.end(),
  };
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
  controls?.end();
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

/** A live on in the middle of a run, and the app closed there for `ms`. */
async function closedInARun(ms: number) {
  const api = server();
  const app = await appOf(ADA);
  const run = record();
  await run.go(MINUTE);
  await share(ADA);
  run.gone();
  await closed(app);
  await wait(ms);
  api.asked.length = 0;
  return api;
}

const ENDED = [
  "ada's GET /me/live-shares/live-1/checkin",
  "ada's DELETE /me/live-shares/live-1",
];

test("the app closed in the middle of a run that goes on: its live is left alone until the run ends", async () => {
  for (const [away, phase, over] of [
    // It goes on by itself; or in a pause, for as long as it stays there.
    [9 * MINUTE, "running", () => {}],
    [HOUR, "paused", () => {}],
    // «Discard» at its end.
    [HOUR, "paused", clearRun],
  ] as const) {
    const api = await closedInARun(away);
    const app = await appOf(ADA);
    const run = record();
    expect(runControl().phase).toBe(phase);
    await wait(MINUTE);
    await asleep(2 * HOUR);
    expect(api.asked).toEqual([]);
    expect(api.lives["live-1"].is).toBe("on");
    await end(() => {
      run.over();
      over();
    });
    expect(api.asked).toEqual(ENDED);
    expect(api.lives["live-1"].is).toBe("stopped");
    await closed(app);
    files.clear();
  }
});

test("the app updated in the middle of a run: opened again and again, the live is left alone", async () => {
  const api = await closedInARun(0);
  for (let times = 0; times < 3; times += 1) {
    const app = await appOf(ADA);
    const run = record();
    await run.go(MINUTE);
    run.gone();
    await closed(app);
  }
  expect(api.asked).toEqual([]);
  expect(api.lives["live-1"].is).toBe("on");
  // From the version before this one nothing is known of a live: it stays.
  for (const name of [...files.keys()].filter((one) => one.includes(LIVE_ENDS_FILE))) {
    files.delete(name);
  }
  await appOf(ADA);
  await end(record().over);
  expect(api.asked).toEqual([]);
});

test("nothing to take up as the app opens: the live ends there", async () => {
  // More than the two hours a run opens again in.
  const api = await closedInARun(2 * HOUR + MINUTE);
  await appOf(ADA);
  expect(api.asked).toEqual(ENDED);
  expect(api.lives["live-1"].is).toBe("stopped");
});

test("nothing to take up and no network: a new activity does not keep it waiting", async () => {
  const api = await closedInARun(3 * HOUR);
  api.up = false;
  await appOf(ADA);
  // «Discard» on the end the app opened on, and another run.
  clearRun();
  const run = record();
  api.up = true;
  await run.go(MINUTE);
  expect(runControl().phase).toBe("running");
  expect(api.lives["live-1"].is).toBe("stopped");
  await end(run.over);
});

test("a workout and a swim in a pool opened again are waited for too", async () => {
  for (const keep of [
    (on: boolean) => saveWorkout(on ? newWorkout("w", T0) : null),
    (on: boolean) => savePoolSwim(on ? newPoolSwim("s", 25, T0) : null),
  ]) {
    const api = server();
    const app = await appOf(ADA);
    keep(true);
    await share(ADA);
    await closed(app);
    api.asked.length = 0;
    const again = await appOf(ADA);
    await wait(HOUR);
    expect(api.asked).toEqual([]);
    await end(() => {
      keep(false);
      finishLiveShare();
    });
    expect(api.asked).toEqual(ENDED);
    await closed(again);
  }
});

test("a new live in the run taken up again: the one before ends at once", async () => {
  const api = await closedInARun(MINUTE);
  await appOf(ADA);
  const run = record();
  await share(ADA);
  expect(api.lives).toMatchObject({
    "live-1": { is: "stopped" },
    "live-2": { is: "on" },
  });
  await end(run.over);
  await wait(HOUR);
  expect(api.lives["live-2"].is).toBe("finished");
  expect(api.asked.filter((request) => request.includes("live-1"))).toEqual([]);
});

test("an end asked for is told whatever goes on", async () => {
  for (const [how, is] of [
    [finishLiveShare, "finished"],
    [stopLiveShare, "stopped"],
  ] as const) {
    const api = server();
    const app = await appOf(ADA);
    const run = record();
    await run.go(MINUTE);
    await share(ADA);
    api.silent = true;
    await end(how);
    run.gone();
    await closed(app);
    api.silent = false;
    // «Keep running», or the run opened again after «Stop sharing».
    const again = await appOf(ADA);
    expect(api.lives["live-1"].is).toBe(is);
    await closed(again);
    files.clear();
  }
});

test("turned away by the server in the middle: seen to when the run ends, never over a safety check-in", async () => {
  for (const [status, code] of [
    [401, "session_expired"],
    [404, "http_error"],
    [410, "http_error"],
  ] as const) {
    const api = server();
    const app = await appOf(ADA);
    const run = record();
    await share(ADA);
    api.checkin = "armed";
    api.says = (request) =>
      request.endsWith("/updates")
        ? Response.json(
            {
              error: {
                code,
                message: "…",
                suggested_distance_m: null,
                reason: null,
              },
            },
            { status },
          )
        : null;
    await run.go(MINUTE);
    expect(liveShareStatus()).toEqual({ kind: "off" });
    api.asked.length = 0;
    await wait(MINUTE);
    await asleep(HOUR);
    expect(api.asked).toEqual([]);
    await end(run.over);
    // Asked first, and somebody counts on it: it stays.
    expect(new Set(api.asked)).toEqual(
      new Set(["ada's GET /me/live-shares/live-1/checkin"]),
    );
    expect(api.lives["live-1"].is).toBe("on");
    api.checkin = "ok";
    await backInFront();
    expect(api.lives["live-1"].is).toBe("stopped");
    await closed(app);
    files.clear();
  }
});

test("the end not told and the app only suspended, for hours: stopped, not «finished» for an hour more", async () => {
  const api = server();
  await appOf(ADA);
  await share(ADA);
  api.up = false;
  await end(finishLiveShare);
  api.up = true;
  api.asked.length = 0;
  await asleep(3 * HOUR);
  await wait(MINUTE);
  expect(api.asked).toEqual(["ada's DELETE /me/live-shares/live-1"]);
  expect(api.lives["live-1"].is).toBe("stopped");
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

// --- The video of a live that ends (TASK-667 part B) ---

const VIDEO = "DELETE /me/live-shares/live-1/video";

/** The server takes the video off, or says `status`. */
function videoSays(api: ReturnType<typeof server>, status = 204) {
  api.says = (request) => (request === VIDEO ? new Response(null, { status }) : null);
}

test("a live with a video ends: «finished» goes as ever, and the video is taken off", async () => {
  const api = server();
  videoSays(api);
  await appOf(ADA);
  await share(ADA);
  videoMayBeOn("live-1");
  const asked = api.asked.length;
  await end(finishLiveShare);
  await wait(2 * HOUR);
  expect(api.asked.slice(asked).sort()).toEqual(
    [`ada's ${VIDEO}`, "ada's POST /me/live-shares/live-1/updates"].sort(),
  );
  expect(api.lives["live-1"].is).toBe("finished");
  expect(videoToRemove("live-1")).toBe(false);
});

test("the end never waits for the video: a removal that fails is asked again on its own", async () => {
  const api = server();
  videoSays(api, 500);
  await appOf(ADA);
  await share(ADA);
  videoMayBeOn("live-1");
  await end(finishLiveShare);
  await wait(MINUTE);
  // Over on the server at once, as without a video.
  expect(api.lives["live-1"].is).toBe("finished");
  expect(videoToRemove("live-1")).toBe(true);
  videoSays(api);
  await wait(10 * MINUTE);
  expect(videoToRemove("live-1")).toBe(false);
  const asked = api.asked.length;
  await wait(24 * HOUR);
  expect(api.asked).toHaveLength(asked);
});

test("no network at the end: the live and its video both go once it is back", async () => {
  const api = server();
  videoSays(api);
  await appOf(ADA);
  await share(ADA);
  videoMayBeOn("live-1");
  api.up = false;
  await end(finishLiveShare);
  await wait(5 * MINUTE);
  expect(api.lives["live-1"].is).toBe("on");
  api.up = true;
  await wait(8 * MINUTE);
  expect(api.lives["live-1"].is).toBe("finished");
  expect(api.asked).toContain(`ada's ${VIDEO}`);
  expect(videoToRemove("live-1")).toBe(false);
});

test("a live without a video asks nothing more at its end", async () => {
  const api = server();
  await appOf(ADA);
  await share(ADA);
  const asked = api.asked.length;
  await end(finishLiveShare);
  await wait(2 * HOUR);
  expect(api.asked.slice(asked)).toEqual(["ada's POST /me/live-shares/live-1/updates"]);
});

test("the app closed in the middle of a run that goes on: the video of its live goes, the live stays", async () => {
  const api = await closedInARun(9 * MINUTE);
  videoSays(api);
  videoMayBeOn("live-1");
  const app = await appOf(ADA);
  const run = record();
  await wait(MINUTE);
  // Nobody sends this live any more and nothing offers «Remove video».
  expect(api.asked).toEqual([`ada's ${VIDEO}`]);
  expect(videoToRemove("live-1")).toBe(false);
  await asleep(2 * HOUR);
  expect(api.asked).toHaveLength(1);
  expect(api.lives["live-1"].is).toBe("on");
  await end(run.over);
  expect(api.asked.slice(1)).toEqual(ENDED);
  await closed(app);
  files.clear();
});

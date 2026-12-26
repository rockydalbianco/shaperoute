/**
 * A safety check-in and the ends of a live that the server hears late or not
 * at all (TASK-597 part C2 with TASK-592 part G1-8), with the real modules of
 * both — the live's store and what it keeps on the phone, `useLiveEnds`, the
 * check-in's store — against a small server that has both. What counts: a
 * check-in on never goes silent while who is out is out, and never asks who
 * is home.
 */
import checkinBody from "@shaperoute/shared-types/fixtures/safety-checkin.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { SafetyCheckinState, Session } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";
import { Alert, AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { newWorkout } from "../gym/workout";
import { saveWorkout } from "../gym/workoutStore";
import { activityOver, reopenLiveEnds } from "../liveShare/liveEnds";
import {
  finishLiveShare,
  liveShareStatus,
  observeLiveNumbers,
  resetLiveShare,
  startLiveShare,
  stopLiveShare,
} from "../liveShare/liveShareStore";
import { useLiveEnds } from "../liveShare/useLiveEnds";
import { controlRun, type RunSession, skipCountdown } from "../navigation/runControl";
import { startRun } from "../navigation/trackStore";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { armCheckin, checkinShown, resetCheckin } from "./checkinStore";
import { alerts } from "./testing";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const API = "http://api";
const T0 = Date.parse("2026-12-27T10:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const ADA: Session = { ...(session as Session), token: "ada's" };
const LIVE = "/me/live-shares/live-1";
const CHECKIN = `${LIVE}/checkin`;
const CLOSED =
  "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.";
const TELL = "Tell your contacts you're OK?";

/** The server: one live and its check-in, `round` what it does each minute.
 * `up` false is no network; `turnsAway`, what it answers to an update. */
function server() {
  const api = {
    live: "none" as "none" | "on" | "stopped" | "finished",
    state: null as SafetyCheckinState | null,
    alerted: null as string | null,
    asked: [] as string[],
    up: true,
    turnsAway: null as number | null,
    warn() {
      api.state = "alerted";
      api.alerted = new Date(Date.now()).toISOString();
    },
    /** A live over closes its check-in, as safety_checkins.round. */
    round() {
      if (api.live !== "on" && api.state !== null && api.state !== "ok") {
        api.state = "ended";
      }
    },
  };
  const none = (status: number) =>
    Response.json(
      {
        error: {
          code: "http_error",
          message: "No.",
          suggested_distance_m: null,
          reason: null,
        },
      },
      { status },
    );
  const checkin = () =>
    Response.json({ ...checkinBody, state: api.state, alerted_at: api.alerted });
  jest.spyOn(globalThis, "fetch").mockImplementation((async (
    input: string,
    init: RequestInit,
  ) => {
    if (!api.up) {
      throw new Error("Network request failed");
    }
    const request = `${init.method} ${input.replace(API, "")}`;
    api.asked.push(request);
    switch (request) {
      case "POST /me/live-shares":
        api.live = "on";
        return Response.json(
          { id: "live-1", url: null, expires_at: "" },
          { status: 201 },
        );
      case `DELETE ${LIVE}`:
        api.live = "stopped";
        return new Response(null, { status: 204 });
      case `POST ${LIVE}/updates`: {
        if (api.turnsAway !== null || api.live !== "on") {
          return none(api.turnsAway ?? 410);
        }
        const { state } = JSON.parse(String(init.body)) as { state: string };
        api.live = state === "finished" ? "finished" : "on";
        return Response.json({ id: "live-1", status: state, expires_at: "" });
      }
      case `PUT ${CHECKIN}`:
        api.state = "armed";
        return checkin();
      case `GET ${CHECKIN}`:
        return api.state === null ? none(404) : checkin();
      case `POST ${CHECKIN}/ok`:
        api.state = api.alerted === null ? "armed" : "ok";
        return checkin();
      case `DELETE ${CHECKIN}`:
        api.state = "ended";
        return new Response(null, { status: 204 });
      default:
        throw new Error(`No answer for ${request}`);
    }
  }) as never);
  return api;
}

let turned: ((next: AppStateStatus) => void)[] = [];

/** The clock moves `ms`, and what it starts gets its answers. */
function wait(ms = 0): Promise<void> {
  return act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
    for (let turn = 0; turn < 20; turn += 1) {
      await jest.advanceTimersByTimeAsync(0);
    }
  });
}

/** The app open with ada signed in, the check-ins switched on. */
async function opened() {
  setCurrentOwner(ADA.user.id);
  const door = {
    apiUrl: API,
    account: { state: { status: "signedIn", session: ADA }, sessionEnded: () => {} },
  } as unknown as FollowsDoor;
  function App() {
    useLiveEnds({ safetyOn: true });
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

/** The app closed by the phone: nothing of it is left but its files. */
async function closed(app: { unmount: () => Promise<void> | void }): Promise<void> {
  await act(async () => void (await app.unmount()));
  resetCheckin();
  resetLiveShare();
  jest.clearAllTimers();
  reopenLiveEnds();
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
    async go(ms: number) {
      for (let done = 0; done < ms; done += 5000) {
        await wait(5000);
        const point: [number, number] = [46 + (Date.now() - T0) / 5e7, 11.1];
        mine.onFix({ point, timeMs: Date.now(), accuracyM: 5 }, false);
      }
    },
    /** Its screen goes first, and the rest in the same turn. */
    async over() {
      await act(async () => {
        finishLiveShare();
        mine.end();
        recorder.stop();
      });
      await wait();
    },
    /** The app is closed: only its file is left. */
    gone: () => mine.end(),
  };
}

/** Out, with a live and its check-in on. */
async function out() {
  const run = record();
  await run.go(MINUTE);
  const api = { baseUrl: API, token: ADA.token, key: null };
  observeLiveNumbers(() => ({ distance_m: 3000, duration_s: 900 }), false);
  await act(async () => {
    await startLiveShare(api, "running", null, { link: false });
  });
  await act(async () => {
    await armCheckin(api, "live-1", { backByMs: T0 + 2 * HOUR, contacts: ["a"] });
  });
  await wait();
  expect(checkinShown()?.checkin.state).toBe("armed");
  return run;
}

const times = (asked: string[], request: string) =>
  asked.filter((one) => one === request).length;

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  files.clear();
  resetLiveShare();
  resetCheckin();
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
  resetCheckin();
  resetLiveShare();
  setCurrentOwner(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("the app closed in the middle and opened again: the check-in is on, and seen", async () => {
  const said = alerts();
  const api = server();
  const app = await opened();
  const run = await out();
  run.gone();
  await closed(app);
  await wait(MINUTE);
  api.asked.length = 0;
  await opened();
  const again = record();
  await again.go(5 * MINUTE);
  expect(api).toMatchObject({ live: "on", state: "armed" });
  expect(checkinShown()?.checkin.state).toBe("armed");
  // Read again as any check-in on, and nothing of the live was touched.
  expect(new Set(api.asked)).toEqual(new Set([`GET ${CHECKIN}`]));
  expect(said.said()).toEqual([]);
});

test("the run taken up again ends: the check-in is closed, then the live", async () => {
  const said = alerts();
  const api = server();
  const app = await opened();
  const run = await out();
  run.gone();
  await closed(app);
  await opened();
  const again = record();
  await again.go(MINUTE);
  await again.over();
  await wait(5000);
  // Who is home is not asked «Are you OK?», and nothing is left on.
  expect(api).toMatchObject({ live: "stopped", state: "ended" });
  expect(api.asked.indexOf(`DELETE ${CHECKIN}`)).toBeLessThan(
    api.asked.indexOf(`DELETE ${LIVE}`),
  );
  expect(checkinShown()).toBeNull();
  expect(said.said()).toEqual([]);
});

test("nothing to take up: the live and the check-in stay for who may need them", async () => {
  const api = server();
  const app = await opened();
  observeLiveNumbers(() => ({ distance_m: 3000, duration_s: 900 }), false);
  const door = { baseUrl: API, token: ADA.token, key: null };
  await act(async () => {
    await startLiveShare(door, "running", null, { link: false });
    await armCheckin(door, "live-1", { backByMs: T0 + 2 * HOUR, contacts: ["a"] });
  });
  await wait();
  await closed(app);
  await opened();
  await wait(HOUR);
  expect(api).toMatchObject({ live: "on", state: "armed" });
});

test.each([401, 404, 410])(
  "an update answered %i in the middle leaves the check-in on, until the end",
  async (status) => {
    const said = alerts();
    const api = server();
    await opened();
    const run = await out();
    api.turnsAway = status;
    await run.go(5 * MINUTE);
    expect(liveShareStatus().kind).toBe("off");
    expect(api).toMatchObject({ live: "on", state: "armed" });
    expect(checkinShown()?.checkin.state).toBe("armed");
    expect(times(api.asked, `DELETE ${LIVE}`)).toBe(0);
    await run.over();
    await wait(5000);
    expect(api).toMatchObject({ live: "stopped", state: "ended" });
    expect(said.said()).toEqual([]);
  },
);

test("the end frozen without network, the phone asleep for hours: closed as it wakes", async () => {
  const said = alerts();
  const api = server();
  await opened();
  const run = await out();
  api.up = false;
  await run.over();
  jest.setSystemTime(Date.now() + 3 * HOUR);
  expect(api).toMatchObject({ live: "on", state: "armed" });
  api.up = true;
  await act(async () => turned.forEach((listener) => listener("active")));
  await wait(MINUTE);
  expect(api).toMatchObject({ live: "stopped", state: "ended" });
  expect(said.said()).toEqual([]);
});

test("the same, with the contacts warned meanwhile: asked once to tell them", async () => {
  const said = alerts();
  const api = server();
  await opened();
  const run = await out();
  api.up = false;
  await run.over();
  api.warn();
  jest.setSystemTime(Date.now() + 3 * HOUR);
  api.up = true;
  await act(async () => turned.forEach((listener) => listener("active")));
  await wait(20 * MINUTE);
  expect(said.said()).toEqual([TELL]);
  // Never «I've arrived» in the person's place.
  expect(times(api.asked, `DELETE ${CHECKIN}`)).toBe(0);
});

test("ended without network and the app closed, the contacts warned: asked as it opens", async () => {
  const api = server();
  const app = await opened();
  const run = await out();
  api.up = false;
  await run.over();
  await closed(app);
  api.warn();
  await wait(10 * MINUTE);
  api.up = true;
  const said = alerts();
  await opened();
  expect(api.live).toBe("finished");
  api.round();
  await wait(HOUR);
  expect(said.said()).toEqual([TELL]);
  const [, , buttons] = jest.mocked(Alert.alert).mock.calls[0];
  await act(async () => buttons?.find(({ text }) => text === "I'm OK")?.onPress?.());
  await wait();
  expect(api.state).toBe("ok");
});

test("stopped without network and the app closed: said closed once the server knows", async () => {
  const said = alerts();
  const api = server();
  const app = await opened();
  const run = await out();
  api.up = false;
  await act(async () => void stopLiveShare());
  await wait();
  run.gone();
  await closed(app);
  expect(said.said()).toEqual([]);
  api.up = true;
  await opened();
  expect(api.live).toBe("stopped");
  expect(said.said()).toEqual([CLOSED]);
});

test("a workout left small neither keeps the check-in of a run on, nor ends it", async () => {
  const api = server();
  const app = await opened();
  const run = await out();
  run.gone();
  await closed(app);
  saveWorkout(newWorkout("w", Date.now()));
  await opened();
  const again = record();
  await again.go(MINUTE);
  // The workout ends by itself, the run goes on.
  activityOver();
  await wait(5000);
  expect(api.state).toBe("armed");
  // The run ends, with the workout still there.
  await again.over();
  await wait(5000);
  expect(api.state).toBe("ended");
});

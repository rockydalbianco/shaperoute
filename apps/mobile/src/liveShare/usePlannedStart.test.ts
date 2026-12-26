/** The start of a planned live with a recording (TASK-468 part B2b1), over a
 * live that is on already too (TASK-592). */
import page from "@shaperoute/shared-types/fixtures/lives-page.json";
import type { LiveItem, LivesPage } from "@shaperoute/shared-types";
import { Alert, type AlertButton } from "react-native";

import type { RunPhase } from "../navigation/runControl";
import type { LiveApiOptions } from "./liveShareApi";
import {
  finishLiveShare,
  liveShareStatus,
  resetLiveShare,
  startLiveShare,
  TICK_MS,
} from "./liveShareStore";
import {
  askToStart,
  plannedNow,
  QUESTION_MS,
  startOwnPlanned,
} from "./usePlannedStart";

// A run is on, unless the test says that it is over.
let mockPhase: RunPhase = "running";
jest.mock("../navigation/runControl", () => ({
  runControl: () => ({ phase: mockPhase }),
  subscribeRunControl: () => () => {},
}));

const [, planned] = (page as LivesPage).lives as LiveItem[];

beforeEach(() => {
  mockPhase = "running";
});

afterEach(() => {
  resetLiveShare();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("only one's own planned live within its hours", () => {
  expect(plannedNow([planned])).toBeNull();
  const now = { ...planned, can_start: true };
  expect(plannedNow([planned, now])).toBe(now);
});

test("«Start live “…”?» says who can follow, and a no starts nothing", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const onStart = jest.fn();
  askToStart({ ...planned, can_start: true }, onStart);
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe('Start live "Milano Marathon"?');
  expect(message).toBe("Everyone can follow you now.");
  const choices = buttons as AlertButton[];
  expect(choices.map((b) => b.text)).toEqual(["Not this time", "Start live"]);
  expect(choices[0].onPress).toBeUndefined();
  choices[1].onPress?.();
  expect(onStart).toHaveBeenCalled();
  askToStart({ ...planned, audience_feed: "followers" }, onStart);
  expect(alert.mock.calls[1][1]).toBe("Your followers can follow you now.");
});

/** A server that makes every live but the planned ones once `down`, with the
 * id of what made it; and who asks it. `silent`: it starts the planned ones,
 * and the answer is lost; `over`, whether the one before is over then. */
function server() {
  const started: string[] = [];
  const net = { down: false, silent: false, over: false };
  const fetchFn = jest.fn(async (url: string) => {
    const [, id = "by-hand"] = /planned-lives\/([^/]+)\/start$/.exec(url) ?? [];
    if (url.endsWith("/updates")) {
      return net.over
        ? Response.json(null, { status: 410 })
        : Response.json({ id: "any", status: "live", expires_at: "" });
    }
    if (net.silent && id !== "by-hand") {
      throw new Error("Network request failed");
    }
    if (net.down && id !== "by-hand") {
      return Response.json(null, { status: 429 });
    }
    started.push(id);
    return Response.json({ id: `share-${id}`, url: null, expires_at: "" });
  });
  const api: LiveApiOptions = {
    baseUrl: "http://api",
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return { api, started, net };
}

type Asked = jest.SpiedFunction<typeof Alert.alert>;

/** The last question answered: «Not this time», or «Start live». */
function answer(alert: Asked, choice: 0 | 1): void {
  const asked = alert.mock.calls.filter(([, , buttons]) => buttons !== undefined);
  (asked.at(-1)?.[2] as AlertButton[])[choice].onPress?.();
}
const no = (alert: Asked) => answer(alert, 0);
const yes = (alert: Asked) => answer(alert, 1);

/** What is under way gets as far as it can without anybody. */
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
/** One's own live, made by hand. */
const byHand = (api: LiveApiOptions) =>
  startLiveShare(api, "running", null, { link: false });
const other: LiveItem = { ...planned, id: "b", planned_live_id: "b", title: null };

test("over one's own live it asks: a yes puts the planned one in its place", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await byHand(api);
  const answered = startOwnPlanned(api, planned);
  await turn();
  expect(alert).toHaveBeenCalledTimes(1);
  const [title, message, buttons, options] = alert.mock.calls[0];
  expect(title).toBe('Start live "Milano Marathon"?');
  expect(message).toBe("This stops the live you're sharing now.");
  // On Android a tap beside it would leave the question without an answer.
  expect(options).toEqual({ cancelable: false });
  const choices = buttons as AlertButton[];
  expect(choices.map((b) => b.text)).toEqual(["Not this time", "Start live"]);
  // Nothing was asked of the server yet.
  expect(started).toEqual(["by-hand"]);
  choices[1].onPress?.();
  expect(await answered).toEqual({ kind: "started_without_link" });
  expect(started).toEqual(["by-hand", planned.planned_live_id]);
  expect(liveShareStatus()).toMatchObject({ id: `share-${planned.planned_live_id}` });

  // Touched again before the row knows: it is on, and nothing is asked.
  expect(await startOwnPlanned(api, planned)).toEqual({ kind: "busy" });
  expect(alert).toHaveBeenCalledTimes(1);
  // Another planned one asks, for the first is theirs.
  void startOwnPlanned(api, other);
  await turn();
  expect(alert).toHaveBeenCalledTimes(2);
  no(alert);
  await turn();
  expect(started).toHaveLength(2);
});

test("over one's own live, a no leaves it as it is", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await byHand(api);
  const answered = startOwnPlanned(api, planned);
  await turn();
  (alert.mock.calls[0][2] as AlertButton[])[0].onPress?.();
  expect(await answered).toEqual({ kind: "busy" });
  expect(started).toEqual(["by-hand"]);
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "share-by-hand" });
});

test("nothing is asked over one the app made for the Live map, nor touched twice", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await startLiveShare(api, "running", null, { link: false, forMap: true });
  const twice = [startOwnPlanned(api, planned), startOwnPlanned(api, planned)];
  expect(await Promise.all(twice)).toEqual([
    { kind: "started_without_link" },
    { kind: "busy" },
  ]);
  expect(alert).not.toHaveBeenCalled();
  expect(started).toEqual(["by-hand", planned.planned_live_id]);
  // A live of somebody else, or one that was never planned.
  expect(await startOwnPlanned(api, { ...planned, planned_live_id: null })).toEqual({
    kind: "failed",
  });
});

test("a planned live that did not start is said when another goes on, and only then", async () => {
  const { api, started, net } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const said = () => alert.mock.calls.map(([title]) => title);
  const DID_NOT = "The planned live didn't start. The one you're sharing now goes on.";
  net.down = true;
  // With none on, «Share live» says it by being there.
  expect(await startOwnPlanned(api, planned)).toEqual({ kind: "failed" });
  expect(said()).toEqual([]);

  // Over the app's own, that nobody was asked about.
  await startLiveShare(api, "running", null, { link: false, forMap: true });
  expect(await startOwnPlanned(api, planned)).toEqual({ kind: "failed" });
  expect(said()).toEqual([DID_NOT]);
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "share-by-hand" });
  resetLiveShare();

  // Over one's own, after a yes.
  await byHand(api);
  const answered = startOwnPlanned(api, planned);
  await turn();
  (alert.mock.lastCall?.[2] as AlertButton[])[1].onPress?.();
  expect(await answered).toEqual({ kind: "failed" });
  expect(said()).toEqual([DID_NOT, 'Start live "Milano Marathon"?', DID_NOT]);
  expect(liveShareStatus()).toMatchObject({ kind: "sharing", id: "share-by-hand" });
  expect(started).toEqual(["by-hand", "by-hand"]);
});

test("a yes after the end, said on the watch with the question still here: nothing starts", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  // The question over a live that is on.
  await byHand(api);
  const answered = startOwnPlanned(api, planned);
  await turn();
  finishLiveShare();
  mockPhase = "idle";
  await turn();
  yes(alert);
  expect(await answered).toEqual({ kind: "failed" });
  // The question of the end of a countdown.
  let later: Promise<unknown> = Promise.resolve();
  askToStart(planned, () => {
    later = startOwnPlanned(api, planned);
  });
  yes(alert);
  expect(await later).toEqual({ kind: "failed" });
  expect(started).toEqual(["by-hand"]);
  // And nobody is told that something goes on.
  expect(alert).toHaveBeenCalledTimes(2);
});

test("over while it was asked for: nobody is told that the one before goes on", async () => {
  const { api, net } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await byHand(api);
  const answered = startOwnPlanned(api, planned);
  await turn();
  net.down = true;
  yes(alert);
  mockPhase = "idle";
  expect(await answered).toEqual({ kind: "failed" });
  await turn();
  expect(alert).toHaveBeenCalledTimes(1);
});

test("one question at a time", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await byHand(api);
  // Two quick taps, before the first question is on the screen.
  const taps = [startOwnPlanned(api, planned), startOwnPlanned(api, planned)];
  expect(await taps[1]).toEqual({ kind: "busy" });
  expect(alert).toHaveBeenCalledTimes(1);
  yes(alert);
  expect(await taps[0]).toEqual({ kind: "started_without_link" });
  expect(started).toEqual(["by-hand", planned.planned_live_id]);
  // Answered, the next one is put at once; and one that went away without an
  // answer is put again a little later.
  void startOwnPlanned(api, other);
  await turn();
  expect(alert).toHaveBeenCalledTimes(2);
  const later = Date.now() + QUESTION_MS;
  jest.spyOn(Date, "now").mockReturnValue(later);
  const next = startOwnPlanned(api, other);
  await turn();
  expect(alert).toHaveBeenCalledTimes(3);
  no(alert);
  expect(await next).toEqual({ kind: "busy" });
});

test("a yes to a planned live that is on by then starts nothing, and says nothing", async () => {
  const { api, started } = server();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await byHand(api);
  const first = startOwnPlanned(api, planned);
  await turn();
  const question = alert.mock.lastCall?.[2] as AlertButton[];
  // Put again later, and that one had the yes.
  const later = Date.now() + QUESTION_MS;
  jest.spyOn(Date, "now").mockReturnValue(later);
  const second = startOwnPlanned(api, planned);
  await turn();
  yes(alert);
  expect(await second).toEqual({ kind: "started_without_link" });
  question[1].onPress?.();
  expect(await first).toEqual({ kind: "busy" });
  await turn();
  expect(started).toEqual(["by-hand", planned.planned_live_id]);
  expect(alert).toHaveBeenCalledTimes(2);
});

test("the answer lost: that the one before goes on is said once the server has said so", async () => {
  const DID_NOT = "The planned live didn't start. The one you're sharing now goes on.";
  for (const over of [false, true]) {
    jest.useFakeTimers();
    const { api, net } = server();
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await byHand(api);
    await jest.advanceTimersByTimeAsync(0);
    const answered = startOwnPlanned(api, planned);
    await jest.advanceTimersByTimeAsync(0);
    Object.assign(net, { silent: true, over });
    yes(alert);
    expect(await answered).toEqual({ kind: "failed", lost: true });
    await jest.advanceTimersByTimeAsync(TICK_MS);
    expect(alert).toHaveBeenCalledTimes(1);
    // Its next update.
    await jest.advanceTimersByTimeAsync(2 * TICK_MS);
    expect(alert.mock.calls.slice(1)).toEqual(over ? [] : [[DID_NOT]]);
    expect(liveShareStatus().kind).toBe(over ? "off" : "sharing");
    resetLiveShare();
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});

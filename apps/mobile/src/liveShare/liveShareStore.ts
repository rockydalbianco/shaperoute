import type {
  LiveAudience,
  LiveItem,
  PlannedLiveAudience,
  LiveShareSent,
  LiveStats,
  RunActivity,
} from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";

import { currentOwner } from "../account/currentOwner";
import { emptyTrack, MAX_ACCURACY_M, type Track } from "../navigation/trackRecorder";
import {
  activityOver,
  liveAsked,
  liveEndAsked,
  liveEndHeard,
  liveEndNotHeard,
  liveMade,
  liveNotMade,
  liveUnheard,
} from "./liveEnds";
import {
  createLiveShare,
  createLiveShareMade,
  type LiveAnswer,
  type LiveApiOptions,
  makeLiveLink,
  sendLiveShareTo,
  sendLiveUpdate,
  setLiveAudience,
  startPlannedLiveRequest,
  stopLiveShareRequest,
} from "./liveShareApi";
import { type LiveEnd, LiveSharer } from "./liveSharer";
import { liveStats } from "./liveStats";
import { rememberPlannedLive } from "./plannedPost";

/**
 * The live link of the activity under way (TASK-424 part B1, ADR-0352):
 * one at a time, as the run. It lives here, outside React, because the
 * position task feeds it with the phone locked (`navigation/runPosition.ts`
 * calls `liveShareFix`): no task of its own. The recording screen tells it
 * the numbers (`observeLiveShare`) and the end (`finishLiveShare`); the
 * button starts and stops it. By itself only one starts, for who chose to
 * be on the Live map (TASK-592): a stand-in, that gives way to the first
 * one the person asks for and is theirs as soon as they use it. Its end is
 * kept on the phone until the server has it (`liveEnds.ts`).
 */

export type LiveShareStatus =
  | { kind: "off" }
  /** POST /me/live-shares on its way. */
  | { kind: "starting" }
  /** `url` null for a share made only for the chat (TASK-468 part B1),
   * until «Share link». */
  | { kind: "sharing"; id: string; url: string | null };

/** What the recording screen knows, for the numbers of the next update. */
export type LiveSnapshot = {
  track: Track;
  kcal: number | null;
  bpm: number | null;
  paused: boolean;
  /** A recording without a track (a swim in a pool, a workout at the gym,
   * part B2): its numbers at a time, in place of the track's. */
  numbers?: (atMs: number) => LiveStats;
};

/** In front, an update can be due with no fix: a pause, the end. */
export const TICK_MS = 5000;

const OFF: LiveShareStatus = { kind: "off" };

let status: LiveShareStatus = OFF;
let sharer: LiveSharer | null = null;
/** The live it sends: with another on its way in its place, `status` is of
 * that one. */
let sentId: string | null = null;
/** The requests of the share on: its link later, «Send in MuW». */
let sharing: LiveApiOptions | null = null;
let snapshot: LiveSnapshot = {
  track: emptyTrack(),
  kcal: null,
  bpm: null,
  paused: false,
};
/** When the activity ended, and its numbers then: what comes on screen after
 * it is another one's. */
let ended: { atMs: number; stats: LiveStats } | null = null;
/** The fixes of `snapshot.track` already handed to the link. */
let fedFixes = 0;
/** The activity ended while the link was being made. */
let cancelled = false;
/** The app made the live that is on, or on its way, by itself for the Live
 * map. */
let forTheMap = false;
/** What the person did with it. One they asked for is theirs at once. */
let use: LiveShareUse = "theirs";
/** A planned live the person said yes to, and no word of it came: theirs, if
 * the server made it after all (`takeLostLive`). */
let wanted: (Planned & { api: LiveApiOptions; owner: number | null }) | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();
/** How many times no live was on any more. */
let offs = 0;
/** Who waits for `liveShareHeard`. */
let waiting: (() => void)[] = [];

function put(next: LiveShareStatus): void {
  status = next;
  if (next.kind === "off") {
    offs += 1;
  }
  for (const listener of listeners) {
    listener();
  }
  if (next.kind !== "starting") {
    heard();
  }
}

function heard(): void {
  const all = waiting;
  waiting = [];
  for (const go of all) {
    go();
  }
}

function startTimer(): void {
  if (timer === null) {
    timer = setInterval(() => void sharer?.tick(), TICK_MS);
  }
}

function stopTimer(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

export function liveShareStatus(): LiveShareStatus {
  return status;
}

export function subscribeLiveShare(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The link's state, drawn again when it changes. */
export function useLiveShare(): LiveShareStatus {
  return useSyncExternalStore(subscribeLiveShare, liveShareStatus, liveShareStatus);
}

/** The live's state as soon as `holds` is true of it. */
function liveShareWhen(
  holds: (now: LiveShareStatus) => boolean,
): Promise<LiveShareStatus> {
  return new Promise((resolve) => {
    if (holds(status)) {
      resolve(status);
      return;
    }
    const stop = subscribeLiveShare(() => {
      if (holds(status)) {
        stop();
        resolve(status);
      }
    });
  });
}

/** The live's state, waiting for one on its way. */
export function settledLiveShare(): Promise<LiveShareStatus> {
  return liveShareWhen((now) => now.kind !== "starting");
}

/** The live's state once `id` is on no more: off, or another that took its
 * place. */
export function liveShareAfter(id: string): Promise<LiveShareStatus> {
  return liveShareWhen(
    (now) => now.kind === "off" || (now.kind === "sharing" && now.id !== id),
  );
}

/** When the server has taken the next update of the live that is on, so the
 * network is there; or when that live is on no more, at once with none. No
 * timer: with the phone locked the updates go with the position task. */
export function liveShareHeard(): Promise<void> {
  return new Promise((resolve) => {
    if (status.kind === "off") {
      resolve();
    } else {
      waiting.push(resolve);
    }
  });
}

/** How many times no live was on any more: the same number twice says that
 * one was on all along, the same or others in its place. */
export function liveShareOffs(): number {
  return offs;
}

/** Whether the app made the live that is on by itself, for the Live map:
 * also once the person has used it. */
export function liveShareMadeForMap(): boolean {
  return forTheMap;
}

/** What the person did with the live that is on. */
export type LiveShareUse =
  /** Nothing: the app made it by itself, and it gives way to theirs. */
  | "none"
  /** It is theirs: asked for, sent, or its link taken. */
  | "theirs"
  /** And they chose who sees it in the Feed. */
  | "feed_chosen";

export function liveShareUse(): LiveShareUse {
  return use;
}

/** The person counts on the live that is on, whoever made it: from here on
 * only they stop it or put another in its place. */
export function takeLiveShare(): void {
  if (use === "none") {
    use = "theirs";
  }
}

export type StartOutcome =
  | { kind: "started"; url: string }
  /** Made for the chat only (TASK-468 part B1): no link yet. */
  | { kind: "started_without_link" }
  /** The link could not be made: say so, and nothing is shared. `lost`: no
   * answer came, and the server may have made it. */
  | { kind: "failed"; lost?: true }
  /** A link is already on, or on its way. */
  | { kind: "busy" };

/** A live made with `make`, sent from here on. The app's stand-in for the
 * Live map gives way to it, once made if it is on its way; with `over`, so
 * does any live that is on. The server stops the account's live before as it
 * makes a new one, so the one before is left alone until then, and goes on
 * when none could be made. */
async function begin(
  api: LiveApiOptions,
  make: () => Promise<LiveAnswer<{ id: string; url: string | null }>>,
  {
    forMap = false,
    over = false,
    planned,
  }: { forMap?: boolean; over?: boolean; planned?: Planned } = {},
): Promise<StartOutcome> {
  // Before any wait: the live is of who asks for it, as `api` is.
  const owner = currentOwner();
  if (use === "none" && status.kind === "starting") {
    await settledLiveShare();
    if (cancelled) {
      // The activity ended meanwhile: nothing more is made for it.
      return { kind: "failed" };
    }
  }
  const before = status;
  const givesWay = over || use === "none";
  if (before.kind === "starting" || (before.kind === "sharing" && !givesWay)) {
    return { kind: "busy" };
  }
  const was = { forTheMap, use };
  cancelled = false;
  wanted = null;
  forTheMap = forMap;
  use = forMap ? "none" : "theirs";
  put({ kind: "starting" });
  liveAsked(owner);
  const answer = await make();
  if (answer.kind !== "ok") {
    // The one before, unless it ended meanwhile.
    ({ forTheMap, use } = was);
    put(sharer === null ? OFF : before);
    // Too many of them is a no as well; any other silence tells nothing.
    if (answer.kind !== "retry" || answer.status === 429) {
      liveNotMade(owner);
      return { kind: "failed" };
    }
    if (planned !== undefined && !cancelled) {
      wanted = { ...planned, api, owner };
    }
    liveUnheard(owner);
    return { kind: "failed", lost: true };
  }
  return adopt(api, owner, answer.value.id, answer.value.url);
}

/** What a planned live is started with, for the post at its end too. */
type Planned = {
  plannedLiveId: string;
  /** Its title and audience (part B2b2). */
  post?: { title: string; audience: PlannedLiveAudience };
};

/** A live of the person's own that the server made without this phone hearing
 * of it (`useLiveEnds`): taken up as if its answer came now, if they still
 * wait for it. False: it is nobody's, and is to be stopped. */
export function takeLostLive(live: LiveItem): boolean {
  const mine = wanted;
  if (
    mine === null ||
    live.share_id === null ||
    live.planned_live_id !== mine.plannedLiveId
  ) {
    return false;
  }
  wanted = null;
  cancelled = false;
  forTheMap = false;
  use = "theirs";
  adopt(mine.api, mine.owner, live.share_id, null);
  if (mine.post !== undefined) {
    rememberPlannedLive({ plannedLiveId: mine.plannedLiveId, ...mine.post });
  }
  return true;
}

/** Makes the link of the activity under way and starts sending. */
export function startLiveShare(
  api: LiveApiOptions,
  activity: RunActivity,
  /** A swim in a pool: its pool, and the page shows lengths (part B2). */
  poolLengthM: number | null = null,
  /** TASK-468 part B1: without its link, for the chat only; the heart rate
   * to the viewers in the app (off unless turned on). `forMap`: nobody asked
   * for it, it is the Live map's stand-in (TASK-592). */
  choice: {
    link?: boolean;
    heartVisible?: boolean;
    audience?: LiveAudience;
    forMap?: boolean;
  } = {},
): Promise<StartOutcome> {
  const request = {
    activity,
    ...(poolLengthM === null ? {} : { pool_length_m: poolLengthM }),
    ...(choice.link === false ? { link: false } : {}),
    ...(choice.heartVisible === true ? { heart_visible: true } : {}),
    ...(choice.audience !== undefined && choice.audience !== "none"
      ? { audience_feed: choice.audience }
      : {}),
  };
  return begin(
    api,
    () =>
      choice.link === false
        ? createLiveShareMade(api, request)
        : createLiveShare(api, request),
    { forMap: choice.forMap },
  );
}

/** A planned live started now (TASK-468 part B2b1, the user's choice 3):
 * its share, made by the server with the planned live's audience and heart
 * rate, without a link, sent from here as any other. */
export async function startPlannedLive(
  api: LiveApiOptions,
  plannedLiveId: string,
  poolLengthM: number | null = null,
  /** Its title and audience, for the post at the end (part B2b2). */
  planned?: { title: string; audience: PlannedLiveAudience },
  /** In the place of any live that is on: the person said so. */
  over = false,
): Promise<StartOutcome> {
  const outcome = await begin(
    api,
    () => startPlannedLiveRequest(api, plannedLiveId, poolLengthM),
    { over, planned: { plannedLiveId, post: planned } },
  );
  const started = outcome.kind === "started" || outcome.kind === "started_without_link";
  if (started && planned !== undefined) {
    // At the end, «Post it in the Feed?» (part B2b2).
    rememberPlannedLive({ plannedLiveId, ...planned });
  }
  return outcome;
}

/** The numbers at `atMs`, or when the activity ended. */
function statsAt(atMs: number): LiveStats {
  return snapshot.numbers !== undefined
    ? snapshot.numbers(atMs)
    : liveStats(snapshot.track, atMs, snapshot.kcal, snapshot.bpm);
}

/** The share made for `owner`, the account signed in when it was asked for,
 * sent from now on; the activity ended meanwhile: it stops before anyone has
 * it. */
function adopt(
  api: LiveApiOptions,
  owner: number | null,
  id: string,
  url: string | null,
): StartOutcome {
  const onTold = (heard: boolean) => (heard ? liveEndHeard(id) : liveEndNotHeard(id));
  liveMade(owner, id);
  if (cancelled) {
    // The activity ended meanwhile: the link goes before anyone has it.
    put(OFF);
    liveEndAsked(id, { kind: "stopped" });
    void stopLiveShareRequest(api, id).then((answer) => onTold(answer.kind === "ok"));
    return { kind: "failed" };
  }
  ended = null;
  // The route from here on: the server takes no point much older.
  fedFixes = snapshot.track.fixes.length;
  const mine: LiveSharer = new LiveSharer({
    update: async (update) => {
      const answer = await sendLiveUpdate(api, id, update);
      if (answer.kind === "ok" && sharer === mine) {
        heard();
      }
      return answer;
    },
    stop: () => stopLiveShareRequest(api, id),
    stats: () => ended?.stats ?? statsAt(Date.now()),
    state: () => (snapshot.paused ? "paused" : "live"),
    now: () => Date.now(),
    onEnd: (_why: LiveEnd) => {
      if (sharer === mine) {
        sharer = null;
        sentId = null;
        sharing = null;
        stopTimer();
        // The server stops it as it makes the one that takes its place: what
        // comes of that one says the state.
        if (status.kind !== "starting") {
          put(OFF);
        }
      }
    },
    onTold,
  });
  sharer = mine;
  sentId = id;
  sharing = api;
  put({ kind: "sharing", id, url });
  startTimer();
  // The first update at once: the page shows the numbers from the start.
  void mine.tick();
  return url === null ? { kind: "started_without_link" } : { kind: "started", url };
}

/** «Share link» while a share made for the chat is on (TASK-468 part B1):
 * its link, made now; null when it could not be made. */
export async function liveShareLink(): Promise<string | null> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null) {
    return null;
  }
  takeLiveShare();
  if (status.url !== null) {
    return status.url;
  }
  const { id } = status;
  const answer = await makeLiveLink(api, id);
  if (answer.kind !== "ok" || status.kind !== "sharing" || status.id !== id) {
    return null;
  }
  put({ kind: "sharing", id, url: answer.value.url });
  return answer.value.url;
}

/** «Live in the Feed» while a share is on (TASK-468 part B2a): who sees it
 * there; false when it could not be changed. */
export function liveInFeed(audience: LiveAudience): Promise<boolean> {
  if (status.kind === "sharing") {
    use = "feed_chosen";
  }
  return changeAudience(audience);
}

/** The live that is on seen by nobody in the Feed, from now on: the app's
 * word, not the person's (TASK-592). */
export function liveOutOfFeed(): Promise<boolean> {
  return changeAudience("none");
}

async function changeAudience(audience: LiveAudience): Promise<boolean> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null) {
    return false;
  }
  const answer = await setLiveAudience(api, status.id, audience);
  return answer.kind === "ok";
}

/** «Send in MuW» (TASK-468 part B1): the share in a message to each
 * person; null when it could not be sent. */
export async function sendLiveTo(publicIds: string[]): Promise<LiveShareSent | null> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null || publicIds.length === 0) {
    return null;
  }
  takeLiveShare();
  const answer = await sendLiveShareTo(api, status.id, publicIds);
  return answer.kind === "ok" ? answer.value : null;
}

/** «Stop sharing»: the link stops now, its points go on the server. */
export async function stopLiveShare(): Promise<void> {
  cancelled = true;
  wanted = null;
  if (sentId !== null) {
    liveEndAsked(sentId, { kind: "stopped" });
  }
  await sharer?.stop();
}

/** A fix of the position task, in front or with the phone locked. */
export function liveShareFix(position: {
  coords: { latitude: number; longitude: number; accuracy: number | null };
  timestamp: number;
}): void {
  const mine = sharer;
  if (mine === null) {
    return;
  }
  const { latitude, longitude, accuracy } = position.coords;
  // Where the runner was not (ADR-0070): the track leaves it out too.
  if (accuracy === null || accuracy <= MAX_ACCURACY_M) {
    mine.point(latitude, longitude, position.timestamp, accuracy);
  }
  void mine.tick();
}

/** The recording screen's numbers, again at each change. A pause or a
 * resume goes at once. Its track's new fixes go to the link too: where the
 * GPS is followed in the foreground only, they are the only ones; else the
 * task's came first, and the same fix is not taken twice. */
export function observeLiveShare(next: LiveSnapshot): void {
  const fixes = next.track.fixes;
  if (fixes.length < fedFixes) {
    // A new track: a new activity.
    fedFixes = 0;
  }
  snapshot = next;
  const mine = sharer;
  if (mine === null) {
    return;
  }
  for (let i = fedFixes; i < fixes.length; i += 1) {
    const [lat, lon] = fixes[i].point;
    mine.point(lat, lon, fixes[i].timeMs, fixes[i].accuracyM);
  }
  fedFixes = fixes.length;
  void mine.tick();
}

/** The numbers of a recording without a track (part B2: a swim in a pool, a
 * workout at the gym), again at each change: no points, the numbers worked
 * out at the time of each update. A pause or a resume goes at once. */
export function observeLiveNumbers(
  numbers: (atMs: number) => LiveStats,
  paused: boolean,
): void {
  observeLiveShare({ track: emptyTrack(), kcal: null, bpm: null, paused, numbers });
}

/** The activity ended: `finished`, and the link lasts one hour more. */
export function finishLiveShare(): void {
  wanted = null;
  if (status.kind === "starting") {
    cancelled = true;
  }
  const mine = sharer;
  if (mine === null) {
    // After this turn, in which the recording says that it is over too.
    void Promise.resolve().then(activityOver);
    return;
  }
  if (ended === null) {
    const atMs = Date.now();
    ended = { atMs, stats: statsAt(atMs) };
  }
  if (sentId !== null) {
    liveEndAsked(sentId, { kind: "finished", ...ended });
  }
  void mine.finish();
}

/** For the tests: as when the app opens. */
export function resetLiveShare(): void {
  stopTimer();
  sharer = null;
  sentId = null;
  sharing = null;
  status = OFF;
  snapshot = { track: emptyTrack(), kcal: null, bpm: null, paused: false };
  ended = null;
  fedFixes = 0;
  cancelled = false;
  forTheMap = false;
  use = "theirs";
  wanted = null;
  offs = 0;
  waiting = [];
  listeners.clear();
}

import type {
  LiveAudience,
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
  liveEndAsked,
  liveEndHeard,
  liveEndNotHeard,
  liveMade,
} from "./liveEnds";
import type { LiveRecording } from "./liveRecording";
import {
  createLiveShare,
  createLiveShareMade,
  type LiveAnswer,
  type LiveApiOptions,
  makeLiveLink,
  sendLiveShareTo,
  sendLiveUpdate,
  setLiveAudience,
  setLiveHeart,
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
 * button starts and stops it. It starts only from the button, never by
 * itself. Its end is kept on the phone until the server has it
 * (`liveEnds.ts`).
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
const ELSEWHERE = { kind: "elsewhere" } as const;

let status: LiveShareStatus = OFF;
let sharer: LiveSharer | null = null;
/** The requests of the share on: its link later, «Send in MuW». */
let sharing: LiveApiOptions | null = null;
/** What each recording under way last said of itself. */
const said = new Map<LiveRecording, LiveSnapshot>();
const NOTHING: LiveSnapshot = {
  track: emptyTrack(),
  kcal: null,
  bpm: null,
  paused: false,
};
/** The recording the live is of, from when it is asked for. */
let recording: LiveRecording = "track";
/** When the activity ended, and its numbers then: what comes on screen after
 * it is another one's. */
let ended: { atMs: number; stats: LiveStats } | null = null;
/** The fixes of its track already handed to the link. */
let fedFixes = 0;
/** The activity ended while the link was being made. */
let cancelled = false;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();
const endListeners = new Set<(shareId: string, why: LiveEnd) => void>();

function put(next: LiveShareStatus): void {
  status = next;
  for (const listener of listeners) {
    listener();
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

/** Calls `listener` each time a live of this phone is over, with its id and
 * why, until the returned function is called: a safety check-in on it is over
 * with it (TASK-597 part C2). */
export function onLiveShareEnd(
  listener: (shareId: string, why: LiveEnd) => void,
): () => void {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}

/** The link's state, drawn again when it changes, as the screen of the
 * recording `of` shows it. «elsewhere»: a live of another recording is on, or
 * on its way. This one is not shared, and only one live goes on at a time. */
export function useLiveShare(
  of: LiveRecording = "track",
): LiveShareStatus | { kind: "elsewhere" } {
  const now = useSyncExternalStore(
    subscribeLiveShare,
    liveShareStatus,
    liveShareStatus,
  );
  return now.kind === "off" || of === recording ? now : ELSEWHERE;
}

export type StartOutcome =
  | { kind: "started"; url: string }
  /** Made for the chat only (TASK-468 part B1): no link yet. */
  | { kind: "started_without_link" }
  /** The link could not be made: say so, and nothing is shared. */
  | { kind: "failed" }
  /** Not made: a safety check-in is still open on the share `shareId`, also
   * from another phone (TASK-597 part C2). `safetyCheckin/openCheckinAsk`
   * asks «I'm OK» and tries again. */
  | { kind: "checkin_open"; shareId: string }
  /** A link is already on, or on its way. */
  | { kind: "busy" };

/** Why a live asked for was not made. */
function notStarted(
  answer: Exclude<LiveAnswer<unknown>, { kind: "ok" }>,
): StartOutcome {
  return answer.kind === "rejected" && answer.openCheckin !== undefined
    ? { kind: "checkin_open", shareId: answer.openCheckin }
    : { kind: "failed" };
}

/** Makes the link of the activity under way and starts sending. */
export async function startLiveShare(
  api: LiveApiOptions,
  activity: RunActivity,
  /** A swim in a pool: its pool, and the page shows lengths (part B2). */
  poolLengthM: number | null = null,
  /** TASK-468 part B1: without its link, for the chat only; the heart rate
   * to the viewers in the app (off unless turned on). `of`: the recording
   * it is asked for in. */
  choice: {
    link?: boolean;
    heartVisible?: boolean;
    audience?: LiveAudience;
    of?: LiveRecording;
  } = {},
): Promise<StartOutcome> {
  if (status.kind !== "off") {
    return { kind: "busy" };
  }
  cancelled = false;
  recording = choice.of ?? "track";
  const owner = currentOwner();
  put({ kind: "starting" });
  const request = {
    activity,
    ...(poolLengthM === null ? {} : { pool_length_m: poolLengthM }),
    ...(choice.link === false ? { link: false } : {}),
    ...(choice.heartVisible === true ? { heart_visible: true } : {}),
    ...(choice.audience !== undefined && choice.audience !== "none"
      ? { audience_feed: choice.audience }
      : {}),
  };
  const answer =
    choice.link === false
      ? await createLiveShareMade(api, request)
      : await createLiveShare(api, request);
  if (answer.kind !== "ok") {
    put(OFF);
    return notStarted(answer);
  }
  return adopt(api, owner, answer.value.id, answer.value.url);
}

/** A planned live started now (TASK-468 part B2b1, the user's choice 3):
 * its share, made by the server with the planned live's audience and heart
 * rate, without a link, sent from here as any other. It is of a recording
 * with a track: only during one is it offered. */
export async function startPlannedLive(
  api: LiveApiOptions,
  plannedLiveId: string,
  poolLengthM: number | null = null,
  /** Its title and audience, for the post at the end (part B2b2). */
  planned?: { title: string; audience: PlannedLiveAudience },
): Promise<StartOutcome> {
  if (status.kind !== "off") {
    return { kind: "busy" };
  }
  cancelled = false;
  recording = "track";
  const owner = currentOwner();
  put({ kind: "starting" });
  const answer = await startPlannedLiveRequest(api, plannedLiveId, poolLengthM);
  if (answer.kind !== "ok") {
    put(OFF);
    return notStarted(answer);
  }
  const outcome = adopt(api, owner, answer.value.id, answer.value.url);
  if (outcome.kind !== "failed" && planned !== undefined) {
    // At the end, «Post it in the Feed?» (part B2b2).
    rememberPlannedLive({ plannedLiveId, ...planned });
  }
  return outcome;
}

/** What the recording of the live last said. */
function snapshot(): LiveSnapshot {
  return said.get(recording) ?? NOTHING;
}

/** The numbers at `atMs`, or when the activity ended. */
function statsAt(atMs: number): LiveStats {
  const { numbers, track, kcal, bpm } = snapshot();
  return numbers !== undefined ? numbers(atMs) : liveStats(track, atMs, kcal, bpm);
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
  liveMade(owner, id, recording);
  if (cancelled) {
    // The activity ended meanwhile: the link goes before anyone has it.
    put(OFF);
    liveEndAsked(id, { kind: "stopped" });
    void stopLiveShareRequest(api, id).then((answer) => onTold(answer.kind === "ok"));
    return { kind: "failed" };
  }
  ended = null;
  // The route from here on: the server takes no point much older.
  fedFixes = snapshot().track.fixes.length;
  const mine: LiveSharer = new LiveSharer({
    update: (update) => sendLiveUpdate(api, id, update),
    stop: () => stopLiveShareRequest(api, id),
    stats: () => ended?.stats ?? statsAt(Date.now()),
    state: () => (snapshot().paused ? "paused" : "live"),
    now: () => Date.now(),
    onEnd: (why: LiveEnd) => {
      if (sharer === mine) {
        sharer = null;
        sharing = null;
        stopTimer();
        put(OFF);
      }
      for (const told of [...endListeners]) {
        told(id, why);
      }
    },
    onTold,
  });
  sharer = mine;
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
export async function liveInFeed(audience: LiveAudience): Promise<boolean> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null) {
    return false;
  }
  const answer = await setLiveAudience(api, status.id, audience);
  return answer.kind === "ok";
}

/** The heart rate shown or not while a share is on; false when it could not
 * be changed. */
export async function liveHeart(visible: boolean): Promise<boolean> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null) {
    return false;
  }
  const answer = await setLiveHeart(api, status.id, visible);
  return answer.kind === "ok";
}

/** «Send in MuW» (TASK-468 part B1): the share in a message to each
 * person; null when it could not be sent. */
export async function sendLiveTo(publicIds: string[]): Promise<LiveShareSent | null> {
  const api = sharing;
  if (status.kind !== "sharing" || api === null || publicIds.length === 0) {
    return null;
  }
  const answer = await sendLiveShareTo(api, status.id, publicIds);
  return answer.kind === "ok" ? answer.value : null;
}

/** «Stop sharing»: the link stops now, its points go on the server. */
export async function stopLiveShare(): Promise<void> {
  cancelled = true;
  if (status.kind === "sharing") {
    liveEndAsked(status.id, { kind: "stopped" });
  }
  await sharer?.stop();
}

/** A fix of the position task, in front or with the phone locked: of the
 * recording with a track. */
export function liveShareFix(position: {
  coords: { latitude: number; longitude: number; accuracy: number | null };
  timestamp: number;
}): void {
  const mine = sharer;
  if (mine === null || recording !== "track") {
    return;
  }
  const { latitude, longitude, accuracy } = position.coords;
  // Where the runner was not (ADR-0070): the track leaves it out too.
  if (accuracy === null || accuracy <= MAX_ACCURACY_M) {
    mine.point(latitude, longitude, position.timestamp, accuracy);
  }
  void mine.tick();
}

/** The numbers of the screen of the recording `of`, again at each change; to
 * the link when it is its own. A pause or a resume goes at once. Its track's
 * new fixes go to the link too: where the GPS is followed in the foreground
 * only, they are the only ones; else the task's came first, and the same fix
 * is not taken twice. */
export function observeLiveShare(
  next: LiveSnapshot,
  of: LiveRecording = "track",
): void {
  said.set(of, next);
  const mine = sharer;
  if (mine === null || of !== recording) {
    return;
  }
  const fixes = next.track.fixes;
  if (fixes.length < fedFixes) {
    // A new track: a new activity.
    fedFixes = 0;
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
  of: Exclude<LiveRecording, "track"> = "gym",
): void {
  observeLiveShare({ ...NOTHING, paused, numbers }, of);
}

/** The activity of the recording `of` ended. Its own live, or none, is over:
 * `finished`, and the link lasts one hour more. Another one's goes on. */
export function finishLiveShare(of: LiveRecording = "track"): void {
  const its = of === recording;
  if (its && status.kind === "starting") {
    cancelled = true;
  }
  if (its && sharer !== null) {
    if (ended === null) {
      const atMs = Date.now();
      ended = { atMs, stats: statsAt(atMs) };
    }
    if (status.kind === "sharing") {
      liveEndAsked(status.id, { kind: "finished", ...ended });
    }
    void sharer.finish();
  } else {
    // After this turn, in which the recording says that it is over too.
    void Promise.resolve().then(activityOver);
  }
  // Its numbers go with it: the next one of its kind begins with none.
  said.delete(of);
}

/** For the tests: as when the app opens. */
export function resetLiveShare(): void {
  stopTimer();
  sharer = null;
  sharing = null;
  status = OFF;
  said.clear();
  recording = "track";
  ended = null;
  fedFixes = 0;
  cancelled = false;
  listeners.clear();
  endListeners.clear();
}

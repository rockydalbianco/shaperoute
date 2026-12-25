import type { RunActivity } from "@shaperoute/shared-types";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  liveInFeed,
  type LiveShareStatus,
  liveShareStatus,
  startLiveShare,
  stopLiveShare,
  subscribeLiveShare,
} from "../liveShare/liveShareStore";
import { runControl, subscribeRunControl } from "../navigation/runControl";
import { runActivityOf } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { useFollowsDoor } from "../social/followsDoor";
import { fetchLiveMapPref, type LiveMapApi, putLiveOnMap } from "./liveMapApi";
import { LIVE_MAP_ON } from "./liveMapOn";

/**
 * On the Live map from the start of an activity (TASK-592 part D, ADR-0456;
 * the user's choices 1 and 13): who chose «Followers» or «Everyone» in
 * «Who can see me on the Live map» is on it when the countdown of a new
 * activity ends, with no button to press. The app makes a live without a
 * link, for the followers (so it is also in their Feed's «Live» row, as
 * the setting says), and puts it on the map.
 *
 * Never by itself beyond that choice:
 * - with the Live map off (`LIVE_MAP_ON`) nothing is asked and nothing
 *   starts;
 * - the choice is read from the API at each start, never remembered on the
 *   phone and never guessed: unknown (no network), «Nobody», or «Everyone»
 *   without «I am 18 or older» start nothing;
 * - only at the end of a countdown: an activity taken up again keeps the
 *   live it had, or none;
 * - a live already on, or on its way (a flight's «Share live at start»),
 *   goes on the map too, as it is: its link and who sees it in the Feed do
 *   not change (the user's choice 14, 2026-12-10). It is the person's own:
 *   if the map does not take it, it is left alone;
 * - the map is told which live this made for it (`made_for_map`), and only
 *   that one: «Nobody» during the activity takes it back (the user's
 *   choice 28, 2026-12-25). It is said here, where it is known: the
 *   person may take its link before the map has it;
 * - a live this made and could not put on the map is stopped at once: none
 *   stays open that the person did not ask for and cannot see on the map.
 *   With its link taken meanwhile it goes on for the link alone, out of the
 *   followers' Feed: that was the map's, and «Nobody» would not take it
 *   back later, for the map does not know of this live;
 * - it ends with the activity, as every live (the recording screen tells
 *   the end, `useLiveShareFeed`).
 */

/** PUT …/map is tried this many times when the network fails, and so is
 * the way out of the Feed of a live the map did not get. */
export const MAP_TRIES = 2;

export type AtStartDeps = {
  on: boolean;
  readPref: typeof fetchLiveMapPref;
  start: typeof startLiveShare;
  /** The live's state once one on its way is made, or has failed. */
  settled: () => Promise<LiveShareStatus>;
  shared: typeof liveShareStatus;
  putOnMap: typeof putLiveOnMap;
  /** The live that is on leaves the Feed, false when it could not: all
   * that a start may change of who sees it there. */
  outOfFeed: () => Promise<boolean>;
  stop: typeof stopLiveShare;
};

/** The live's state, waiting for one on its way. */
function settledShare(): Promise<LiveShareStatus> {
  return new Promise((resolve) => {
    const now = liveShareStatus();
    if (now.kind !== "starting") {
      resolve(now);
      return;
    }
    const stop = subscribeLiveShare(() => {
      const next = liveShareStatus();
      if (next.kind !== "starting") {
        stop();
        resolve(next);
      }
    });
  });
}

const REAL: AtStartDeps = {
  on: LIVE_MAP_ON,
  readPref: fetchLiveMapPref,
  start: startLiveShare,
  settled: settledShare,
  shared: liveShareStatus,
  putOnMap: putLiveOnMap,
  outOfFeed: () => liveInFeed("none"),
  stop: stopLiveShare,
};

export type AtStartOutcome =
  /** The Live map is off in the app. */
  | "off"
  /** No choice to be on the map, or it could not be read. */
  | "not_chosen"
  /** The activity ended while the choice was read. */
  | "over"
  /** A live was made by something else meanwhile: left as it is. */
  | "busy"
  /** The person's own live, already on, could not go on the map: left as
   * it is. */
  | "left_as_it_is"
  /** The live could not be made: nothing is shared. */
  | "failed"
  | "on_map"
  /** Made, and not put on the map: stopped, or left to the link the person
   * took meanwhile. */
  | "taken_back";

/** The answer is worth a second try: no network, or the server's fault. */
function mayPass(answer: Awaited<ReturnType<typeof putLiveOnMap>>): boolean {
  return (
    answer.kind === "unreachable" ||
    (answer.kind === "bad_answer" && answer.status >= 500)
  );
}

/** PUT …/map, again when the network failed. `madeForMap`: this has just
 * made the live, for the map. */
async function onMap(
  api: LiveMapApi,
  shareId: string,
  madeForMap: boolean,
  deps: AtStartDeps,
): Promise<boolean> {
  for (let tried = 1; tried <= MAP_TRIES; tried += 1) {
    const answer = await deps.putOnMap(api, shareId, madeForMap);
    if (answer.kind === "ok") {
      return true;
    }
    if (!mayPass(answer)) {
      break;
    }
  }
  return false;
}

/** The live made for the map, that the map did not get. It is stopped,
 * unless the person took its link meanwhile: then only the followers' Feed
 * loses it. Its state is read at each try: the activity may be over. */
async function takeBack(madeId: string, deps: AtStartDeps): Promise<void> {
  for (let tried = 1; tried <= MAP_TRIES; tried += 1) {
    const now = deps.shared();
    if (now.kind !== "sharing" || now.id !== madeId) {
      return;
    }
    if (now.url === null) {
      await deps.stop();
      return;
    }
    if (await deps.outOfFeed()) {
      return;
    }
  }
}

/** What happens when the countdown of a new activity ends; `going` says
 * whether that activity is still under way. */
export async function goOnMapAtStart(
  api: LiveMapApi,
  activity: RunActivity,
  going: () => boolean,
  deps: AtStartDeps = REAL,
): Promise<AtStartOutcome> {
  if (!deps.on) {
    return "off";
  }
  const pref = await deps.readPref(api);
  if (
    pref.kind !== "ok" ||
    pref.value.audience === "nobody" ||
    (pref.value.audience === "everyone" && !pref.value.adult_confirmed)
  ) {
    return "not_chosen";
  }
  if (!going()) {
    return "over";
  }
  // A live already on (a flight's «Share live at start») goes on the map
  // as it is: the person's own, never stopped from here.
  const already = await deps.settled();
  if (already.kind === "sharing") {
    return (await onMap(api, already.id, false, deps)) ? "on_map" : "left_as_it_is";
  }
  if (!going()) {
    return "over";
  }
  // Without a link, for the followers: the map decides who else sees it.
  const outcome = await deps.start(api, activity, null, {
    link: false,
    audience: "followers",
  });
  if (outcome.kind === "busy") {
    return "busy";
  }
  const made = deps.shared();
  if (outcome.kind === "failed" || made.kind !== "sharing") {
    return "failed";
  }
  if (await onMap(api, made.id, true, deps)) {
    return "on_map";
  }
  await takeBack(made.id, deps);
  return "taken_back";
}

/** Mounted once, where it lives as long as the app: it listens to the
 * countdown of every activity recorded with a track. */
export function useLiveMapAtStart(given: Partial<AtStartDeps> = {}): void {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const activity = runActivityOf(useSport());
  const phase = useSyncExternalStore(subscribeRunControl, () => runControl().phase);
  const before = useRef(phase);
  const deps = useRef(given);
  // First of the effects: the start below reads what was given now.
  useEffect(() => {
    deps.current = given;
  });

  useEffect(() => {
    const was = before.current;
    before.current = phase;
    if (was !== "countdown" || phase !== "running") {
      return;
    }
    const all: AtStartDeps = { ...REAL, ...deps.current };
    if (!all.on || apiUrl === null || token === null) {
      return;
    }
    void goOnMapAtStart(
      { baseUrl: apiUrl, token },
      activity,
      () => runControl().phase !== "idle",
      all,
    );
  }, [phase, apiUrl, token, activity]);
}

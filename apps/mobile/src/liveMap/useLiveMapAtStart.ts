import type { RunActivity } from "@shaperoute/shared-types";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  liveShareStatus,
  startLiveShare,
  stopLiveShare,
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
 * - a live already on, or on its way (the «Share live» button, a flight's
 *   «Share live at start»), is left as it is;
 * - a live that could not be put on the map is stopped at once: none stays
 *   open that the person did not ask for and cannot see on the map;
 * - it ends with the activity, as every live (the recording screen tells
 *   the end, `useLiveShareFeed`).
 */

/** PUT …/map is tried this many times when the network fails. */
export const MAP_TRIES = 2;

export type AtStartDeps = {
  on: boolean;
  readPref: typeof fetchLiveMapPref;
  start: typeof startLiveShare;
  shared: typeof liveShareStatus;
  putOnMap: typeof putLiveOnMap;
  stop: typeof stopLiveShare;
};

const REAL: AtStartDeps = {
  on: LIVE_MAP_ON,
  readPref: fetchLiveMapPref,
  start: startLiveShare,
  shared: liveShareStatus,
  putOnMap: putLiveOnMap,
  stop: stopLiveShare,
};

export type AtStartOutcome =
  /** The Live map is off in the app. */
  | "off"
  /** No choice to be on the map, or it could not be read. */
  | "not_chosen"
  /** The activity ended while the choice was read. */
  | "over"
  /** A live is on already: left as it is. */
  | "busy"
  /** The live could not be made: nothing is shared. */
  | "failed"
  | "on_map"
  /** Made, not put on the map, and stopped. */
  | "taken_back";

/** The answer is worth a second try: no network, or the server's fault. */
function mayPass(answer: Awaited<ReturnType<typeof putLiveOnMap>>): boolean {
  return (
    answer.kind === "unreachable" ||
    (answer.kind === "bad_answer" && answer.status >= 500)
  );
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
  for (let tried = 1; tried <= MAP_TRIES; tried += 1) {
    const answer = await deps.putOnMap(api, made.id);
    if (answer.kind === "ok") {
      return "on_map";
    }
    if (!mayPass(answer)) {
      break;
    }
  }
  // Not on the map: the live made for it goes, unless the person took it
  // meanwhile for something else («Share link»).
  const now = deps.shared();
  if (now.kind === "sharing" && now.id === made.id && now.url === null) {
    await deps.stop();
  }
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

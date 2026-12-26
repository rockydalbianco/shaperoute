import type { ApiErrorCode, RunActivity } from "@shaperoute/shared-types";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { serverReached } from "../liveShare/liveEnds";
import {
  liveOutOfFeed,
  liveShareAfter,
  liveShareHeard,
  liveShareMadeForMap,
  liveShareOffs,
  liveShareUse,
  settledLiveShare,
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
 * - only at the end of a countdown, or when the person makes that choice in
 *   the middle of an activity, in the place of «Nobody» (`joinMapNow`): one
 *   taken up again keeps the live it had, or none;
 * - a live already on, or on its way (a flight's «Share live at start»),
 *   goes on the map too, as it is: its link and who sees it in the Feed do
 *   not change (the user's choice 14, 2026-12-10). It is the person's own:
 *   if the map does not take it, it is left alone;
 * - the map is told which live this made for it (`made_for_map`), and only
 *   that one: «Nobody» during the activity takes it back (the user's
 *   choice 28, 2026-12-25). It is said here, where it is known: the
 *   person may take its link before the map has it;
 * - without network the live goes on and the map is asked again when the
 *   server is heard again: stopped then, it would stay open on the server
 *   with nobody left to end it;
 * - one the map refuses is stopped at once, if nobody used it: none stays
 *   open that the person did not ask for and cannot see on the map. One the
 *   person used meanwhile (its link, «Send in MuW») goes on for that alone,
 *   out of the followers' Feed: that was the map's, and «Nobody» would not
 *   take it back later, for the map does not know of this live. A choice
 *   made by hand of who sees it in the Feed stays as it is;
 * - a live the person asks for in its place (a planned one) goes on the map
 *   as their own; a live started after «Stop sharing» does not, even when
 *   the map is still being asked for the one stopped;
 * - «Nobody» saved in the app takes it back from the phone too
 *   (`leaveMapNow`);
 * - it ends with the activity, as every live (the recording screen tells
 *   the end, `useLiveShareFeed`).
 */

/** The way out of the Feed of a live the map refused is tried this many
 * times. */
export const FEED_TRIES = 2;
/** The map is asked again at the first word of the server, then after two,
 * four and so on up to this many: a word comes every 15 s. */
export const WORDS_MOST = 8;

export type AtStartDeps = {
  on: boolean;
  readPref: typeof fetchLiveMapPref;
  start: typeof startLiveShare;
  /** The live's state once one on its way is made, or has failed. */
  settled: typeof settledLiveShare;
  /** Whether the live that is on was made here, for the map. */
  madeForMap: typeof liveShareMadeForMap;
  putOnMap: typeof putLiveOnMap;
  /** The next word of the server about the live that is on. */
  heard: typeof liveShareHeard;
  /** The live's state once this one is on no more. */
  after: typeof liveShareAfter;
  /** How many times no live was on any more. */
  offs: typeof liveShareOffs;
  /** What the person did with the live that is on. */
  use: typeof liveShareUse;
  /** The live that is on leaves the Feed, false when it could not: all
   * that a start may change of who sees it there. */
  outOfFeed: typeof liveOutOfFeed;
  stop: typeof stopLiveShare;
};

const REAL: AtStartDeps = {
  on: LIVE_MAP_ON,
  readPref: fetchLiveMapPref,
  start: startLiveShare,
  settled: settledLiveShare,
  madeForMap: liveShareMadeForMap,
  putOnMap: putLiveOnMap,
  heard: liveShareHeard,
  after: liveShareAfter,
  offs: liveShareOffs,
  use: liveShareUse,
  outOfFeed: liveOutOfFeed,
  stop: stopLiveShare,
};

export type AtStartOutcome =
  /** The Live map is off in the app. */
  | "off"
  /** No choice to be on the map, or it could not be read. */
  | "not_chosen"
  /** The activity ended while the choice was read. */
  | "over"
  /** The map refused the person's own live, already on: left as it is. */
  | "left_as_it_is"
  /** The live could not be made: nothing is shared. */
  | "failed"
  | "on_map"
  /** The live was over, or another had taken its place, before the map had
   * it. */
  | "gone"
  /** Made, and refused by the map: stopped, or left to what the person did
   * with it meanwhile. */
  | "taken_back";

/** What the server says when the fault is its own: not a refusal. */
const ITS_FAULT: readonly ApiErrorCode[] = [
  "engine_error",
  "accounts_unavailable",
  "too_many_requests",
];

/** The answer refuses nothing: no network, or the server's fault. */
function mayPass(answer: Awaited<ReturnType<typeof putLiveOnMap>>): boolean {
  return (
    answer.kind === "unreachable" ||
    (answer.kind === "bad_answer" && answer.status >= 500) ||
    (answer.kind === "api_error" && ITS_FAULT.includes(answer.code))
  );
}

/** PUT …/map, until the server says yes or no, as long as that live is on.
 * `madeForMap`: the app made that live by itself, for the map. */
async function onMap(
  api: LiveMapApi,
  shareId: string,
  madeForMap: boolean,
  deps: AtStartDeps,
): Promise<"on_map" | "refused" | "gone"> {
  for (let words = 1; ; words = Math.min(2 * words, WORDS_MOST)) {
    const answer = await deps.putOnMap(api, shareId, madeForMap);
    if (answer.kind === "ok") {
      return "on_map";
    }
    if (!mayPass(answer)) {
      return "refused";
    }
    for (let heard = 0; ; heard += 1) {
      const now = await deps.settled();
      if (now.kind !== "sharing" || now.id !== shareId) {
        return "gone";
      }
      if (heard === words) {
        break;
      }
      await deps.heard();
    }
  }
}

type TakeBackDeps = Pick<
  AtStartDeps,
  "settled" | "madeForMap" | "use" | "outOfFeed" | "stop"
>;

/** The live made for the map, that the map refused. It is stopped, unless
 * the person used it meanwhile: then only the followers' Feed loses it, and
 * not if who sees it there is their choice. Its state is read at each try:
 * the activity may be over. */
async function takeBack(madeId: string, deps: TakeBackDeps): Promise<void> {
  for (let tried = 1; tried <= FEED_TRIES; tried += 1) {
    const now = await deps.settled();
    if (now.kind !== "sharing" || now.id !== madeId) {
      return;
    }
    const use = deps.use();
    if (use === "none") {
      await deps.stop();
      return;
    }
    if (use === "feed_chosen" || (await deps.outOfFeed())) {
      return;
    }
  }
}

/** The live that is on, `shareId`, on the map. Refused, one made for the map
 * is taken back; the person's own is left alone. */
async function place(
  api: LiveMapApi,
  shareId: string,
  deps: AtStartDeps,
): Promise<AtStartOutcome> {
  const madeForMap = deps.madeForMap();
  const answer = await onMap(api, shareId, madeForMap, deps);
  if (answer !== "refused") {
    return answer;
  }
  if (!madeForMap) {
    return "left_as_it_is";
  }
  await takeBack(shareId, deps);
  return "taken_back";
}

/** Every live that takes the place of `shareId` in the same activity, on the
 * map too: the person asked for it. Until none is on: `offs` is the store's
 * count while `shareId` was. One that is on now with another count was
 * started after «Stop sharing», or in another activity, and is in nobody's
 * place: it does not go on the map by itself. */
async function followOn(
  api: LiveMapApi,
  shareId: string,
  offs: number,
  deps: AtStartDeps,
): Promise<void> {
  let last = shareId;
  for (;;) {
    const next = await deps.after(last);
    if (next.kind !== "sharing" || deps.offs() !== offs) {
      return;
    }
    last = next.id;
    await place(api, last, deps);
  }
}

/** «Nobody» just saved in the app, whoever sees it: the live that is on, if
 * it was made for the map, is taken back from here too. The server stops it
 * by itself once it is on the map, but the phone knows at its next update,
 * a minute later in a pause; and one the map does not have yet would stay in
 * the followers' Feed until the map is asked again. One made without this
 * phone hearing of it is looked for at once. */
export async function leaveMapNow(deps: TakeBackDeps = REAL): Promise<void> {
  serverReached();
  const now = await deps.settled();
  if (now.kind === "sharing" && deps.madeForMap()) {
    await takeBack(now.id, deps);
  }
}

/** Who puts the activity under way on the map: the app, while it is open. */
const joins = new Set<() => void>();

/** «Followers» or «Everyone» just saved in the place of «Nobody»: they are
 * seen from now on, as the words of the choice say, not from the next
 * activity. */
export function joinMapNow(): void {
  for (const join of [...joins]) {
    join();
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
  let share = await deps.settled();
  if (share.kind !== "sharing") {
    if (!going()) {
      return "over";
    }
    // Without a link, for the followers: the map decides who else sees it.
    await deps.start(api, activity, null, {
      link: false,
      audience: "followers",
      forMap: true,
    });
    // Whatever is on now: one the person asked for may have come first, or
    // be taking its place already.
    share = await deps.settled();
    if (share.kind !== "sharing") {
      return "failed";
    }
  }
  const offs = deps.offs();
  const outcome = await place(api, share.id, deps);
  void followOn(api, share.id, offs, deps);
  return outcome;
}

/** Mounted once, where it lives as long as the app: it listens to the
 * countdown of every activity recorded with a track, and to a choice made in
 * the middle of one. */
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

  const goOn = useCallback(() => {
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
  }, [apiUrl, token, activity]);

  useEffect(() => {
    const was = before.current;
    before.current = phase;
    if (was === "countdown" && phase === "running") {
      goOn();
    }
  }, [phase, goOn]);

  useEffect(() => {
    const join = () => {
      const { phase: now } = runControl();
      // The end of a countdown sees to it by itself.
      if (now === "running" || now === "paused") {
        goOn();
      }
    };
    joins.add(join);
    return () => {
      joins.delete(join);
    };
  }, [goOn]);
}

import type { SafetyCheckin } from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

import type { AccountOutcome } from "../api/accounts";
import { appLanguage } from "../i18n/language";
import { activityGoesOn } from "../liveShare/activityGoesOn";
import { activityOver, onLiveToEnd } from "../liveShare/liveEnds";
import { stopLiveShareRequest } from "../liveShare/liveShareApi";
import type { LiveEnd } from "../liveShare/liveSharer";
import { liveShareStatus, onLiveShareEnd } from "../liveShare/liveShareStore";
import {
  endCheckin,
  fetchCheckin,
  isGone,
  postCheckinOk,
  putCheckin,
} from "./checkinApi";
import { sayCheckinClosed, tellContactsOk } from "./checkinAlerts";
import type { SafetyApi } from "./safetyApi";

/**
 * The safety check-in of the live under way (TASK-597 part C2, ADR-0463): one
 * at a time, as the live it is on. The server decides everything (when it
 * asks, when it warns); here is only what it last said, read again while the
 * check-in is on, so that the screen shows «Are you OK?» asked and contacts
 * warned even when the push does not come.
 *
 * Whatever ends the live, the person knows what happens to the check-in:
 *
 * - the activity ended: the check-in is closed, without a word; with the
 *   contacts already warned, «Tell your contacts you're OK?»;
 * - the live stopped (by hand, or taken back because the Live map refused
 *   it) or over on the server: «Your live link has ended, so the check-in is
 *   closed too», said only once the server cannot warn any more;
 * - without network it is tried again: until then the server may still warn.
 *
 * The app closed in the middle (TASK-592 part G1-8, `useLiveEnds.ts`): the
 * live does not start again, and its check-in stays as it is, seen again here
 * while the activity taken up goes on (`resumeCheckin`), and closed as that
 * ends. An end the server heard only later is followed by what there is to
 * say of its check-in (`checkinAfterEnd`).
 */

/** How often the check-in is read again while it is on. */
export const CHECKIN_EVERY_MS = 30_000;

/** What the screens show. */
export type ShownCheckin = { shareId: string; checkin: SafetyCheckin };

type Watched = ShownCheckin & {
  api: SafetyApi;
  /** The live ended here, for this reason: what is left is to close the
   * check-in, and the screens show it no more. */
  closing: Exclude<LiveEnd, "ended"> | null;
};

let watched: Watched | null = null;
/** What `useCheckin` gives, the same object until something changes. */
let shown: ShownCheckin | null = null;
/** The shares whose contacts were warned: no check-in again on them (the API
 * answers 409). */
const warned = new Set<string>();
/** The shares whose check-in was closed or answered here: nothing more to say
 * of them. */
const settled = new Set<string>();
/** The lives left halfway whose check-in was looked for already. */
const resumed = new Set<string>();
/** The reading or the closing under way. */
let working: Promise<void> | null = null;
let stopWatching: (() => void) | null = null;
const listeners = new Set<() => void>();

function put(next: Watched | null): void {
  watched = next;
  shown =
    next === null || next.closing !== null
      ? null
      : { shareId: next.shareId, checkin: next.checkin };
  if (next !== null && next.checkin.alerted_at !== null) {
    warned.add(next.shareId);
  }
  if (next === null) {
    stopWatching?.();
    stopWatching = null;
  } else if (stopWatching === null) {
    stopWatching = startWatching();
  }
  for (const listener of [...listeners]) {
    listener();
  }
}

function startWatching(): () => void {
  const timer = setInterval(() => void refreshCheckin(), CHECKIN_EVERY_MS);
  // Back in front: at once, not at the next half minute.
  const app = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void refreshCheckin();
    }
  });
  const live = onLiveShareEnd(liveEnded);
  const activity = onLiveToEnd(activityEnded);
  return () => {
    clearInterval(timer);
    app.remove();
    live();
    activity();
  };
}

function isOpen(checkin: SafetyCheckin): boolean {
  return checkin.state !== "ok" && checkin.state !== "ended";
}

/** What the server says now of the check-in on `shareId`. One that is over is
 * watched no more. */
function take(api: SafetyApi, shareId: string, checkin: SafetyCheckin): void {
  if (isOpen(checkin)) {
    const closing = watched?.shareId === shareId ? watched.closing : null;
    put({ api, shareId, checkin, closing });
  } else if (watched?.shareId === shareId) {
    put(null);
  }
}

export function checkinShown(): ShownCheckin | null {
  return shown;
}

export function subscribeCheckin(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The check-in that is on, for a screen: drawn again when it changes. */
export function useCheckin(): ShownCheckin | null {
  return useSyncExternalStore(subscribeCheckin, checkinShown, checkinShown);
}

/** Whether a check-in can be turned on for `shareId`: not once its contacts
 * were warned. */
export function canArm(shareId: string): boolean {
  return !warned.has(shareId);
}

/** What the person chose: back by when, and the ids of the saved contacts. */
export type CheckinWish = { backByMs: number; contacts: readonly string[] };

/** The check-in on the live `shareId`, on. */
export async function armCheckin(
  api: SafetyApi,
  shareId: string,
  { backByMs, contacts }: CheckinWish,
): Promise<AccountOutcome<SafetyCheckin>> {
  const outcome = await putCheckin(api, shareId, {
    back_by: new Date(backByMs).toISOString(),
    utc_offset_min: -new Date().getTimezoneOffset(),
    language: appLanguage(),
    contacts: [...contacts],
  });
  if (outcome.kind === "ok") {
    take(api, shareId, outcome.value);
    const live = liveShareStatus();
    if (live.kind !== "sharing" || live.id !== shareId) {
      // The live ended while this was on its way (the Live map refused it,
      // say): nobody heard of that end.
      liveEnded(shareId, "stopped");
    }
  }
  return outcome;
}

/** Reads the check-in of `shareId`, and watches it while it is open: «Are you
 * OK?» touched, also by an app that was closed meanwhile. */
export async function watchCheckin(
  api: SafetyApi,
  shareId: string,
): Promise<AccountOutcome<SafetyCheckin>> {
  const outcome = await fetchCheckin(api, shareId);
  if (outcome.kind === "ok") {
    take(api, shareId, outcome.value);
  }
  return outcome;
}

/** The check-in of a live left halfway by an app that was closed, whose
 * activity is taken up and goes on: seen again, once for each live. */
export async function resumeCheckin(api: SafetyApi, shareId: string): Promise<void> {
  if (watched !== null || resumed.has(shareId)) {
    return;
  }
  resumed.add(shareId);
  const outcome = await watchCheckin(api, shareId);
  if (outcome.kind !== "ok" && !isGone(outcome)) {
    // No network, say: looked for again the next time.
    resumed.delete(shareId);
  }
}

/** «I'm OK», or «+30 min» with the minutes. */
export async function sayOk(
  api: SafetyApi,
  shareId: string,
  extendMin?: number,
): Promise<AccountOutcome<SafetyCheckin>> {
  const outcome = await postCheckinOk(
    api,
    shareId,
    extendMin === undefined ? {} : { extend_min: extendMin },
  );
  if (outcome.kind === "ok") {
    take(api, shareId, outcome.value);
    if (!isOpen(outcome.value)) {
      settled.add(shareId);
    }
    if (outcome.value.state === "ended" && outcome.value.alerted_at === null) {
      // The live had expired: there was nothing left to put off.
      sayCheckinClosed();
    }
  } else if (isGone(outcome)) {
    forgetCheckin(shareId);
  }
  return outcome;
}

/** «I've arrived». */
export async function sayArrived(
  api: SafetyApi,
  shareId: string,
): Promise<AccountOutcome<null>> {
  const outcome = await endCheckin(api, shareId);
  if (outcome.kind === "ok" || isGone(outcome)) {
    settled.add(shareId);
    forgetCheckin(shareId);
  }
  return outcome;
}

/** The API that watches the check-in on screen. */
export function checkinApiOf(shareId: string): SafetyApi | null {
  return watched?.shareId === shareId ? watched.api : null;
}

/** The check-in of `shareId` is over, or closed elsewhere. */
export function forgetCheckin(shareId: string): void {
  if (watched?.shareId === shareId) {
    put(null);
  }
}

/** The live of the check-in is over on this phone. */
function liveEnded(shareId: string, why: LiveEnd): void {
  if (watched === null || watched.shareId !== shareId) {
    return;
  }
  if (why !== "ended") {
    put({ ...watched, closing: why });
  }
  // «ended» by the server: what it says of the check-in decides. After the
  // reading under way, which began before the end.
  void (working ?? Promise.resolve()).then(refreshCheckin);
}

/** An activity is over, and no live of this phone said so: the check-in
 * watched was left on by an app that was closed, or its live was turned away
 * by the server. It ends with the activity all the same: who is home is not
 * asked «Are you OK?». */
function activityEnded(): void {
  if (
    watched !== null &&
    watched.closing === null &&
    liveShareStatus().kind === "off" &&
    !activityGoesOn()
  ) {
    liveEnded(watched.shareId, "finished");
  }
}

/** The check-in read again, or its closing tried again; one at a time. */
export function refreshCheckin(): Promise<void> {
  working ??= readOrClose().finally(() => {
    working = null;
  });
  return working;
}

async function readOrClose(): Promise<void> {
  const now = watched;
  if (now === null) {
    return;
  }
  const { api, shareId, closing } = now;
  if (closing === "stopped") {
    // The live may still be on, there: a check-in is said closed only once
    // the server has nothing left to warn about.
    const stopped = await stopLiveShareRequest(api, shareId);
    if (stopped.kind === "retry") {
      return;
    }
  }
  const outcome = await fetchCheckin(api, shareId);
  if (watched?.shareId !== shareId || watched.closing !== closing) {
    // Closed, or its live ended, while this was on its way.
    return;
  }
  if (outcome.kind !== "ok") {
    if (isGone(outcome)) {
      forgetCheckin(shareId);
    }
    return;
  }
  const checkin = outcome.value;
  if (closing === null) {
    const live = liveShareStatus();
    take(api, shareId, checkin);
    if (
      checkin.state === "ended" &&
      checkin.alerted_at === null &&
      !(live.kind === "sharing" && live.id === shareId)
    ) {
      sayCheckinClosed();
    }
    return;
  }
  if (settle(api, shareId, checkin, closing)) {
    forgetCheckin(shareId);
    return;
  }
  // The activity is over: closed here, not left to the live's own end, which
  // may not reach the server.
  const ended = await endCheckin(api, shareId);
  if (ended.kind === "ok" || isGone(ended)) {
    settled.add(shareId);
    forgetCheckin(shareId);
    // A live left halfway waited for this (`useLiveEnds.ts`).
    activityOver();
  }
}

/** What there is to say of the check-in of a live that is over: true once
 * nothing is left to do, false while the check-in is still to be closed. */
function settle(
  api: SafetyApi,
  shareId: string,
  checkin: SafetyCheckin,
  why: "stopped" | "finished",
): boolean {
  if (checkin.alerted_at !== null) {
    // Warned, also when the end of the live has closed the warning already.
    settled.add(shareId);
    if (checkin.state !== "ok") {
      tellContactsOk(async () => {
        const outcome = await postCheckinOk(api, shareId);
        if (outcome.kind === "ok") {
          activityOver();
        }
        return outcome;
      });
    }
    return true;
  }
  if (why === "stopped") {
    settled.add(shareId);
    sayCheckinClosed();
    return true;
  }
  return false;
}

/** The server has heard only now the end of a live, asked for before the app
 * was closed: what was left to say of its check-in. */
export async function checkinAfterEnd(
  api: SafetyApi,
  shareId: string,
  why: "stopped" | "finished",
): Promise<void> {
  const mine = () => watched?.shareId === shareId || settled.has(shareId);
  if (mine()) {
    return;
  }
  const outcome = await fetchCheckin(api, shareId);
  if (outcome.kind === "ok" && !mine()) {
    settle(api, shareId, outcome.value, why);
  }
}

/** For the tests: as when the app opens. */
export function resetCheckin(): void {
  put(null);
  warned.clear();
  settled.clear();
  resumed.clear();
  working = null;
  listeners.clear();
}

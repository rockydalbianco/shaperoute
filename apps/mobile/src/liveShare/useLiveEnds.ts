import { LIVE_AFTER_FINISH_S } from "@shaperoute/shared-types";
import { useEffect } from "react";
import { AppState } from "react-native";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord } from "../api/guards";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import { sendWaitingRound } from "../api/sendWaitingRound";
import { useFollowsDoor } from "../social/followsDoor";
import { type KeptLive, liveEndHeard, livesToEnd, onLiveToEnd } from "./liveEnds";
import { leaveToItsRun } from "./liveShareStore";

/**
 * Tells the server the ends it did not hear (TASK-592 part G1-8): what
 * `liveEnds.ts` keeps for the account signed in, as soon as the app opens,
 * when it comes back in front, and when who sends a live gives up. Without
 * network it is tried again, each time later, MOST_TRIES times in all; then
 * nothing until the app comes back in front. The phone has no word of a
 * network that is back, and wakes nobody for it.
 *
 * A live the app was closed in the middle of is left to its run for
 * TAKEN_UP_WITHIN_MS (`leaveToItsRun`): opened again with the app, the run
 * goes on and the live with it. Over then, if nobody took it up.
 *
 * Mounted once, where it lives as long as the app.
 */

/** From the first try to the second; then twice as long each time. */
export const FIRST_WAIT_MS = 30_000;
export const LAST_WAIT_MS = 8 * 60_000;
export const MOST_TRIES = 10;
/** A run opens again with the app, by itself: long enough for the screen and
 * the position to be there. */
export const TAKEN_UP_WITHIN_MS = 60_000;

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** The states of a safety check-in that is over (TASK-597). */
const CHECKIN_OVER: readonly unknown[] = ["ok", "ended"];
/** Not now: the live waits, as after an answer that refuses nothing. */
const WAITS: AccountOutcome<never> = { kind: "bad_answer", status: 409 };

function isCheckin(body: unknown): body is { state: unknown } {
  return isRecord(body) && "state" in body;
}

/** The server's words for an update, or none for a DELETE. */
function isDone(body: unknown): body is unknown {
  return body === null || isRecord(body);
}

/** One end told, so that the live is as it would be now had the server heard
 * it then: «finished» for the hour it lasts, over after that. */
async function endLive(
  baseUrl: string,
  token: string,
  { id, end }: KeptLive,
  options: Options,
): Promise<AccountOutcome<unknown>> {
  const path = `/me/live-shares/${encodeURIComponent(id)}`;
  if (end === null) {
    // The app was closed in the middle of it. A safety check-in still open
    // would end with the live without a word, and who is out counts on it.
    const checkin = await ask(
      baseUrl,
      `${path}/checkin`,
      { method: "GET", token },
      isCheckin,
      options,
    );
    const none = checkin.kind === "api_error" && checkin.code === "http_error";
    if (checkin.kind === "ok" && !CHECKIN_OVER.includes(checkin.value.state)) {
      return WAITS;
    }
    if (checkin.kind !== "ok" && !none) {
      return checkin;
    }
  }
  if (end?.kind === "finished" && Date.now() - end.atMs < LIVE_AFTER_FINISH_S * 1000) {
    const body = { points: [], stats: end.stats, state: "finished" };
    const told = await ask(
      baseUrl,
      `${path}/updates`,
      { method: "POST", token, body },
      isDone,
      options,
    );
    if (told.kind !== "api_error" || told.code !== "invalid_request") {
      return told;
    }
    // Numbers the server does not take: over all the same.
  }
  return ask(baseUrl, path, { method: "DELETE", token }, isDone, options);
}

export function useLiveEnds({ fetchFn, key }: Options = {}): void {
  const { apiUrl, account } = useFollowsDoor();
  // The number and the token of one session: a live is told with the token
  // of who made it, or not at all.
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const owner = session?.user.id ?? null;

  useEffect(() => {
    if (apiUrl === null || token === null || owner === null) {
      return;
    }
    let mounted = true;
    /** A live is left to its run: nothing is told until this ends. */
    let waiting: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const noTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const round = oneRoundAtATime(async () => {
      noTimer();
      const lives = mounted && waiting === null ? livesToEnd(owner) : [];
      if (lives.length === 0) {
        return;
      }
      tries += 1;
      // Refused is over too: ended or expired meanwhile, or not there.
      const over = (live: KeptLive) => liveEndHeard(live.id);
      const { end } = await sendWaitingRound(
        lives,
        (live) => endLive(apiUrl, token, live, { fetchFn, key }),
        { sent: over, refused: over },
      );
      const left = livesToEnd(owner).length > 0;
      if (mounted && left && end !== "session_ended" && tries < MOST_TRIES) {
        const wait = Math.min(FIRST_WAIT_MS * 2 ** (tries - 1), LAST_WAIT_MS);
        timer = setTimeout(() => void round(), wait);
      }
    });
    const afresh = () => {
      tries = 0;
      void round();
    };

    // The app was closed in the middle of the run it was made in.
    const cut = livesToEnd(owner).find(
      (live) => live.end === null && live.run !== null,
    );
    if (cut !== undefined) {
      waiting = setTimeout(() => {
        waiting = null;
        leaveToItsRun(null);
        afresh();
      }, TAKEN_UP_WITHIN_MS);
      leaveToItsRun({ api: { baseUrl: apiUrl, token, fetchFn, key }, live: cut });
    }
    afresh();
    const stopWaiting = onLiveToEnd(afresh);
    const subscription = AppState.addEventListener("change", (to) => {
      if (to === "active") {
        afresh();
      }
    });
    return () => {
      mounted = false;
      if (waiting !== null) {
        // Another account, or none: it is not to be taken up any more.
        clearTimeout(waiting);
        leaveToItsRun(null);
      }
      noTimer();
      stopWaiting();
      subscription.remove();
    };
  }, [apiUrl, fetchFn, key, owner, token]);
}

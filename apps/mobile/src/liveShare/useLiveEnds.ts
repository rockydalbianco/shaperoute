import { LIVE_AFTER_FINISH_S } from "@shaperoute/shared-types";
import { useEffect } from "react";
import { AppState } from "react-native";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord } from "../api/guards";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import { sendWaitingRound } from "../api/sendWaitingRound";
import { checkinAfterEnd, resumeCheckin } from "../safetyCheckin/checkinStore";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import { useFollowsDoor } from "../social/followsDoor";
import { activityGoesOn } from "./activityGoesOn";
import { type KeptLive, liveEndHeard, livesToEnd, onLiveToEnd } from "./liveEnds";

/**
 * Tells the server the ends it did not hear (TASK-592 part G1-8): what
 * `liveEnds.ts` keeps for the account signed in, as soon as the app opens,
 * when it comes back in front, and when who sends a live gives up. Without
 * network it is tried again, each time later, MOST_TRIES times in all; then
 * nothing until the app comes back in front. The phone has no word of a
 * network that is back, and wakes nobody for it.
 *
 * A live nobody ended is left as it is while its activity goes on
 * (`activityGoesOn.ts`): the app was closed in the middle, and who follows
 * keeps the last place seen. It ends with the activity, or as the app opens
 * when there is nothing to take up again.
 *
 * Its safety check-in (TASK-597 part C2) is on the screen again meanwhile, and
 * an end told late is followed by what is left to say of it.
 *
 * Mounted once, where it lives as long as the app.
 */

/** From the first try to the second; then twice as long each time. */
export const FIRST_WAIT_MS = 30_000;
export const LAST_WAIT_MS = 8 * 60_000;
export const MOST_TRIES = 10;

type Options = {
  fetchFn?: typeof fetch;
  key?: string | null;
  /** SAFETY_CHECKIN_ON; the tests turn it on. */
  safetyOn?: boolean;
};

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
  options: Pick<Options, "fetchFn" | "key">,
): Promise<AccountOutcome<unknown>> {
  const path = `/me/live-shares/${encodeURIComponent(id)}`;
  if (end === null) {
    // Nobody ended it. A safety check-in still open would end with the live
    // without a word, and who is out counts on it.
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

export function useLiveEnds({
  fetchFn,
  key,
  safetyOn = SAFETY_CHECKIN_ON,
}: Options = {}): void {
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
    const api = { baseUrl: apiUrl, token, fetchFn, key };
    /** The lives whose activity is over: one begun later is not theirs. */
    const past = new Set<string>();
    const waits = ({ id, end, of }: KeptLive) => {
      if (end !== null || past.has(id)) {
        return false;
      }
      if (activityGoesOn(of)) {
        if (safetyOn) {
          void resumeCheckin(api, id);
        }
        return true;
      }
      past.add(id);
      return false;
    };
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
      const lives = mounted ? livesToEnd(owner) : [];
      if (lives.length === 0) {
        return;
      }
      tries += 1;
      // Refused is over too: ended or expired meanwhile, or not there.
      const over = ({ id, end: asked }: KeptLive) => {
        liveEndHeard(id);
        if (safetyOn && asked !== null) {
          void checkinAfterEnd(api, id, asked.kind);
        }
      };
      const { end } = await sendWaitingRound(
        lives,
        async (live) =>
          waits(live) ? WAITS : endLive(apiUrl, token, live, { fetchFn, key }),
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

    afresh();
    const stopWaiting = onLiveToEnd(afresh);
    const subscription = AppState.addEventListener("change", (to) => {
      if (to === "active") {
        afresh();
      }
    });
    return () => {
      mounted = false;
      noTimer();
      stopWaiting();
      subscription.remove();
    };
  }, [apiUrl, fetchFn, key, owner, safetyOn, token]);
}

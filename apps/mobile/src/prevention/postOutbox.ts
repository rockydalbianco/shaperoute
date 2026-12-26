import { PREVENTION_MINUTES_MAX, type PreventionDone } from "@shaperoute/shared-types";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

import { oneRoundAtATime } from "../api/oneRoundAtATime";
import {
  keepPreventionPost,
  type PreventionPostKeep,
  sendWaitingPreventionPosts,
} from "../api/preventionPosts";
import { gymKey } from "../gym/gymKey";
import { useFollowsDoor } from "../social/followsDoor";
import type { StretchDone } from "../stretch/StretchScreen";
import { PREVENTION_ON } from "./preventionOn";
import { routineOf } from "./routines";
import { type Zone, ZONE_EXERCISES } from "./zones";

/**
 * A «Prevention» routine done, on its way to the Feed (TASK-634 part D,
 * ADR-0481): into a file on the phone first and up from there, now or
 * when there is a network (api/preventionPosts.ts), as a stretching
 * routine posted. While the section is off nothing is kept and nothing is
 * sent.
 */

/**
 * What the post of a session says, or null when there is none to make: a
 * routine is posted only when every exercise was held to its end. The
 * screen tells how many were, not which: with one skipped the post would
 * name an exercise that was not done.
 */
export function doneOf(zone: Zone, session: StretchDone): PreventionDone | null {
  const routine = routineOf(zone);
  if (routine.length === 0 || session.exercises < routine.length) {
    return null;
  }
  const paused = session.pauses.reduce(
    (sum, pause) => sum + Math.max(0, pause.to_s - pause.from_s),
    0,
  );
  const seconds = (session.endedAt - session.startedAt) / 1000 - paused;
  return {
    zone,
    minutes: Math.min(PREVENTION_MINUTES_MAX, Math.max(1, Math.round(seconds / 60))),
    // The keys the routine was made of, the ones this version can do.
    exercises: ZONE_EXERCISES[zone].filter((key) =>
      routine.some((exercise) => exercise.key === key),
    ),
  };
}

/** One round at a time for the whole app (TASK-569). */
const sendRound = oneRoundAtATime(
  async (url: string, token: string, owner: number, fetchFn?: typeof fetch) => {
    await sendWaitingPreventionPosts(url, token, owner, { fetchFn });
  },
);

/** What posting did: kept, too many, the phone refused, or nobody signed in. */
export type PreventionPostSaved = PreventionPostKeep | "signed_out";

/**
 * The routines done, into the file and up to the API: those left from
 * before go when the page opens with somebody signed in and when the app
 * comes back to the front.
 */
export function usePreventionPostOutbox(fetchFn?: typeof fetch): {
  post: (done: PreventionDone) => PreventionPostSaved;
  /** Somebody is signed in: a post can be made. */
  signedIn: boolean;
} {
  const { apiUrl, account } = useFollowsDoor();
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const owner = session?.user.id ?? null;
  const latest = useRef({ apiUrl, token, owner, fetchFn });
  useEffect(() => {
    latest.current = { apiUrl, token, owner, fetchFn };
  });

  const send = useCallback(async () => {
    const { apiUrl: url, token: key, owner: who, fetchFn: fetching } = latest.current;
    if (!PREVENTION_ON || url === null || key === null || who === null) {
      return;
    }
    await sendRound(url, key, who, fetching);
  }, []);

  useEffect(() => {
    void send();
  }, [send, token, owner]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void send();
      }
    });
    return () => subscription.remove();
  }, [send]);

  const post = useCallback(
    (done: PreventionDone) => {
      const who = latest.current.owner;
      if (who === null) {
        return "signed_out" as const;
      }
      // Seen by whoever sees the member's posts: a private account and the
      // blocks are the API's, as for every post.
      const kept = keepPreventionPost(who, gymKey(Date.now()), {
        prevention: done,
        visibility: "everyone",
      });
      if (kept === "kept") {
        void send();
      }
      return kept;
    },
    [send],
  );

  return { post, signedIn: owner !== null };
}

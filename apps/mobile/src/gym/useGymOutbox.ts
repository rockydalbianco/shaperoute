import type { GymSessionRequest, GymStretch } from "@shaperoute/shared-types";
import { useCallback, useEffect, useRef } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { sendWaitingSleep } from "../activities/sleepOut";
import { saveGymSession, showGymExercises } from "../api/gym";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import { sendWaitingRound } from "../api/sendWaitingRound";
import { useSendOnReturn } from "../api/useSendOnReturn";
import { keepForDrawing, sendWaitingDrawings } from "../social/drawingOutbox";
import { keepOrder } from "../social/drawingOrder";
import { keepPhotos } from "../social/drawingPhotos";
import { useFollowsDoor } from "../social/followsDoor";
import { saveVisibility } from "../social/visibilityChoice";
import {
  type GymKept,
  gymToSend,
  keepGymWaiting,
  refuseGymWaiting,
  stopGymWaiting,
} from "./gymOutbox";
import { keepWorkout } from "./gymHistoryCache";
import { type GymPost, postPhotos } from "./GymPostForm";
import { NEW_BEST_ON } from "./newBestOn";
import { RECENT_EXERCISES_ON } from "./recentExercisesOn";
import { sessionRequest, type Workout } from "./workout";

/** What «Save» did with a workout: as a run's, or nobody signed in, or
 * nothing to save. */
export type GymSaved = GymKept | "signed_out" | "nothing";

/**
 * «Save» of a workout at the gym (TASK-385 part B): first into its file on
 * the phone, then to the API, now or when there is a network; once the API
 * has it, «My activities» asks for its list again. A workout the API will
 * not take (422, or 409 for a key of a run) stays on the phone and is not
 * sent again. Its post (TASK-385 part D) goes after it: «Show exercises»
 * turned off first, then the drawing's choice with its photos and their
 * order, through the drawings' own file. `fetchFn` is for the tests.
 * `onReturn` false: another is always there to send what waits when the app
 * comes back, and two would send it twice.
 */
export function useGymOutbox(
  fetchFn?: typeof fetch,
  onReturn = true,
): {
  /** With the stretching done at its end, if any (TASK-466 part C2). */
  save: (workout: Workout, post?: GymPost, stretch?: GymStretch | null) => GymSaved;
  /** «Save» of a request made already: a workout written by hand
   * (TASK-484 part B), the same way as a recorded one. */
  saveRequest: (key: string, request: GymSessionRequest, post?: GymPost) => GymSaved;
} {
  const { apiUrl, account } = useFollowsDoor();
  const { owner, refresh } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const latest = useRef({ apiUrl, token, owner, refresh, fetchFn });
  // The latest of each, for a send that waits on the network.
  useEffect(() => {
    latest.current = { apiUrl, token, owner, refresh, fetchFn };
  });

  // One round at a time, and a «Save» made during one makes it go again
  // as soon as it ends (TASK-569).
  const rounds = useRef<(() => Promise<void>) | null>(null);
  const send = useCallback(() => {
    rounds.current ??= oneRoundAtATime(async () => {
      const { apiUrl: url, token: key, owner: who } = latest.current;
      if (url === null || key === null || who === null) {
        return;
      }
      let sent = false;
      let posts = false;
      const options = { fetchFn: latest.current.fetchFn };
      try {
        await sendWaitingRound(
          gymToSend(who),
          async (waiting) => {
            const outcome = await saveGymSession(
              url,
              key,
              waiting.key,
              waiting.request,
              options,
            );
            // Hidden before anybody sees the post: with any other answer the
            // post does not go. The workout waits and is sent again, the same;
            // a «no» of the API marks it refused.
            if (outcome.kind === "ok" && waiting.show === false) {
              const hidden = await showGymExercises(
                url,
                key,
                waiting.key,
                false,
                options,
              );
              if (hidden.kind !== "ok") {
                return hidden;
              }
            }
            return outcome;
          },
          {
            sent: (waiting) => {
              if (RECENT_EXERCISES_ON || NEW_BEST_ON) {
                // It leaves the phone's file: «Recent» still knows it, and so
                // does «New best» in a gym without a network.
                keepWorkout(who, waiting);
              }
              if (waiting.drawing !== undefined) {
                keepForDrawing({ owner: who, key: waiting.key, ...waiting.drawing });
                posts = true;
              }
              stopGymWaiting(who, waiting.key);
              sent = true;
            },
            refused: (waiting, why) => refuseGymWaiting(who, waiting.key, why),
          },
        );
        if (posts) {
          await sendWaitingDrawings(url, key, who, options);
        }
        // «Sleep last night» of what the API has now (TASK-467 part B2b):
        // nothing waits, and nothing is asked, unless a post shows a night.
        await sendWaitingSleep(url, key, who, options);
      } finally {
        if (sent) {
          latest.current.refresh();
        }
      }
    });
    return rounds.current();
  }, []);

  // Those left from before go as soon as somebody is signed in.
  useEffect(() => {
    void send();
  }, [send, token, owner]);
  useSendOnReturn(
    () => void send(),
    () => onReturn && owner !== null && gymToSend(owner).length > 0,
  );

  const saveRequest = useCallback(
    (key: string, request: GymSessionRequest, post?: GymPost): GymSaved => {
      const who = latest.current.owner;
      if (who === null) {
        return "signed_out";
      }
      const kept = keepGymWaiting({
        owner: who,
        key,
        request,
        ...(post === undefined
          ? {}
          : { drawing: post.choice, ...(post.show ? {} : { show: false }) }),
      });
      if (kept === "kept") {
        if (post !== undefined) {
          // The photos take the places of the post's order, as a run's.
          const { photos, order } = postPhotos(post);
          keepPhotos(who, key, photos);
          if (order !== null) {
            keepOrder(who, key, order);
          }
          saveVisibility(who, post.choice.visibility);
        }
        void send();
      }
      return kept;
    },
    [send],
  );

  const save = useCallback(
    (workout: Workout, post?: GymPost, stretch?: GymStretch | null): GymSaved => {
      if (latest.current.owner === null) {
        return "signed_out";
      }
      const request = sessionRequest(workout);
      if (request === null) {
        return "nothing";
      }
      // Without it the request is the same as before (TASK-466 C2).
      return saveRequest(
        workout.key,
        stretch == null ? request : { ...request, stretch },
        post,
      );
    },
    [saveRequest],
  );

  return { save, saveRequest };
}

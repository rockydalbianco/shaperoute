import { useCallback, useEffect, useRef } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import type { AccountOutcome } from "../api/accounts";
import { saveIndoorMatchOnApi } from "../api/indoorMatches";
import { saveMatchOnApi } from "../api/matches";
import { notNow } from "../api/notNow";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import { useSendOnReturn } from "../api/useSendOnReturn";
import { useFollowsDoor } from "../social/followsDoor";
import {
  type IndoorHeartSent,
  type IndoorMatch,
  indoorMatchOf,
  indoorMatchRequest,
} from "./indoorMatch";
import {
  type IndoorKept,
  indoorToSend,
  keepIndoorWaiting,
  refuseIndoorWaiting,
  runOfIndoorSent,
  stopIndoorWaiting,
} from "./indoorOutbox";

/** What «Save» did with a match indoors: as a swim's, or nobody signed in,
 * or nothing to save (not ended, or no time in it). */
export type IndoorSaved = IndoorKept | "signed_out" | "nothing";

/** What the API said of a body it will never take (422, 404, 409); null
 * for any other answer, and for one that is not a «no» (notNow.ts). */
function refusalOf<T>(
  outcome: AccountOutcome<T>,
): { code: string; message: string } | null {
  return outcome.kind === "api_error" &&
    (outcome.code === "invalid_request" || outcome.code === "http_error") &&
    notNow(outcome) === null
    ? { code: outcome.code, message: outcome.message }
    : null;
}

/**
 * «Save» of a match indoors (TASK-552 part B6b): first into its file on
 * the phone, then to the API, now or when there is a network: its run
 * (PUT /me/indoor-matches/{key}), and only once the API has it its match
 * (PUT /me/matches/{key}). Once the API has both, «My activities» asks for
 * its list again. A match the API will not take (422, or 409 for a key of
 * another run) stays on the phone and is not sent again. As a swim in a
 * pool (pool/usePoolOutbox.ts), one round at a time (TASK-569). `fetchFn`
 * is for the tests.
 */
export function useIndoorOutbox(fetchFn?: typeof fetch): {
  save: (
    indoor: IndoorMatch,
    metres: number | null,
    heart?: IndoorHeartSent | null,
  ) => IndoorSaved;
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

  const rounds = useRef<(() => Promise<void>) | null>(null);
  const send = useCallback(() => {
    rounds.current ??= oneRoundAtATime(async () => {
      const { apiUrl: url, token: key, owner: who } = latest.current;
      if (url === null || key === null || who === null) {
        return;
      }
      let sent = false;
      const options = { fetchFn: latest.current.fetchFn };
      try {
        for (const waiting of indoorToSend()) {
          if (waiting.runSent !== true) {
            const run = await saveIndoorMatchOnApi(
              url,
              key,
              waiting.key,
              waiting.run,
              options,
            );
            if (run.kind !== "ok") {
              const refused = refusalOf(run);
              if (refused !== null) {
                refuseIndoorWaiting(waiting.key, refused);
                continue;
              }
              // No network, or the API is away: they wait for the next time.
              // An answer about this one alone does not hold the others.
              if (notNow(run) === "all_wait") {
                break;
              }
              continue;
            }
            runOfIndoorSent(waiting.key);
            sent = true;
          }
          const match = await saveMatchOnApi(
            url,
            key,
            waiting.key,
            waiting.match,
            options,
          );
          const refused = refusalOf(match);
          if (match.kind === "ok") {
            stopIndoorWaiting(waiting.key);
            sent = true;
          } else if (refused !== null) {
            // The run is kept on the API; its match is not sent again.
            refuseIndoorWaiting(waiting.key, refused);
          } else if (notNow(match) === "all_wait") {
            break;
          }
        }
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
    () => indoorToSend().length > 0,
  );

  const save = useCallback(
    (
      indoor: IndoorMatch,
      metres: number | null,
      heart: IndoorHeartSent | null = null,
    ): IndoorSaved => {
      if (latest.current.owner === null) {
        return "signed_out";
      }
      const run = indoorMatchRequest(indoor, metres, heart);
      const match = indoorMatchOf(indoor);
      if (run === null || match === null) {
        return "nothing";
      }
      const kept = keepIndoorWaiting({ key: indoor.key, run, match });
      if (kept === "kept") {
        void send();
      }
      return kept;
    },
    [send],
  );

  return { save };
}

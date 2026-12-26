import { useCallback, useEffect, useRef } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { oneRoundAtATime } from "../api/oneRoundAtATime";
import { useSendOnReturn } from "../api/useSendOnReturn";
import { useFollowsDoor } from "../social/followsDoor";
import {
  type CourtIndoor,
  courtIndoorMatchRequest,
  courtIndoorRunRequest,
} from "./courtIndoor";
import {
  type CourtIndoorKept,
  keepCourtIndoorWaiting,
  loadCourtIndoorOutbox,
  sendCourtIndoorWaiting,
} from "./courtIndoorOut";
import type { IndoorHeartSent } from "./indoorMatch";

/** What «Save» did with a match indoors of basketball, tennis or padel:
 * as courtIndoorOut.ts, or nobody signed in, or nothing to save (not ended,
 * or no time in it). */
export type CourtIndoorSaved = CourtIndoorKept | "signed_out" | "nothing";

/**
 * «Save» of a match of basketball, tennis or padel indoors (TASK-552 part
 * D1b-A): first into its file on the phone, then to the API, now or when
 * there is a network: its run, then its match (courtIndoorOut.ts). Once the
 * API took something, «My activities» asks for its list again. One round at
 * a time (TASK-569), as football's (useIndoorOutbox.ts). `fetchFn` is for
 * the tests.
 */
export function useCourtIndoorOutbox(fetchFn?: typeof fetch): {
  save: (
    indoor: CourtIndoor,
    metres: number | null,
    heart?: IndoorHeartSent | null,
  ) => CourtIndoorSaved;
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
      const round = await sendCourtIndoorWaiting(url, key, {
        fetchFn: latest.current.fetchFn,
      });
      if (round === "sent") {
        latest.current.refresh();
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
    () => loadCourtIndoorOutbox().length > 0,
  );

  const save = useCallback(
    (
      indoor: CourtIndoor,
      metres: number | null,
      heart: IndoorHeartSent | null = null,
    ): CourtIndoorSaved => {
      if (latest.current.owner === null) {
        return "signed_out";
      }
      const run = courtIndoorRunRequest(indoor, metres, heart);
      const match = courtIndoorMatchRequest(indoor);
      if (run === null || match === null) {
        return "nothing";
      }
      const kept = keepCourtIndoorWaiting({ key: indoor.key, run, match });
      if (kept === "kept") {
        void send();
      }
      return kept;
    },
    [send],
  );

  return { save };
}

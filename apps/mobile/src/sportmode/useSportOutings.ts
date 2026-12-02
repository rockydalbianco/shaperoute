import type { OutingActivity, SportOuting } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { fetchSportOutings } from "../api/sportOutings";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The account's outings of `activity` between two days (TASK-526 part A,
 * ADR-0421), for «Today» and «Outings»: asked again when the account's
 * activities change, so an outing saved shows on coming back, as the
 * flights under «Record your flight» (air/useFlightData). Null signed out;
 * `outings` null until they come, or when the API said no.
 */
export type SportOutingsData = { outings: SportOuting[] | null };

export function useSportOutings(
  activity: OutingActivity,
  from: string,
  to: string,
  fetchFn?: typeof fetch,
): SportOutingsData | null {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [outings, setOutings] = useState<SportOuting[] | null>(null);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchSportOutings(apiUrl, token, activity, from, to, { fetchFn }).then(
      (outcome) => {
        if (live) {
          setOutings(outcome.kind === "ok" ? outcome.value.outings : null);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiUrl, token, activity, from, to, total, fetchFn]);

  return token === null || apiUrl === null ? null : { outings };
}

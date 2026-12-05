import type { MatchList, MatchSport } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { fetchMatchList } from "../api/matches";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The account's matches of `sport` between two days (TASK-552 part B4b,
 * ADR-0436), for «Today» and «Matches»: asked again when the account's
 * activities change, so a match saved shows on coming back, as the outings
 * (sportmode/useSportOutings). Null signed out; `list` null until it
 * comes, or when the API said no.
 */
export type MatchesData = { list: MatchList | null };

export function useMatches(
  sport: MatchSport,
  from: string,
  to: string,
  fetchFn?: typeof fetch,
): MatchesData | null {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [list, setList] = useState<MatchList | null>(null);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchMatchList(apiUrl, token, sport, from, to, { fetchFn }).then((outcome) => {
      if (live) {
        setList(outcome.kind === "ok" ? outcome.value : null);
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, sport, from, to, total, fetchFn]);

  return token === null || apiUrl === null ? null : { list };
}

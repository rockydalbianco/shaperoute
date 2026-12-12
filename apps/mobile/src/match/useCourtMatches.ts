import type { CourtMatchList, CourtSport } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { fetchCourtMatchList } from "../api/courtMatches";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The account's matches of a court sport between two days (TASK-552 part
 * D2b, ADR-0436), for «Today» and «Matches», as football's (useMatches):
 * asked again when the account's activities change, so a match saved shows
 * on coming back. Null signed out; `list` null until it comes, or when the
 * API said no (one that has no court matches yet says so too).
 */
export type CourtMatchesData = { list: CourtMatchList | null };

/** The list read, with the sport and account it was asked for. */
type Read = { asked: string; list: CourtMatchList | null };

export function useCourtMatches(
  sport: CourtSport,
  from: string,
  to: string,
  fetchFn?: typeof fetch,
): CourtMatchesData | null {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  // What a sport or an account asked shows only under it (useMatches).
  const asked = `${sport} ${token ?? ""}`;
  const [read, setRead] = useState<Read | null>(null);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchCourtMatchList(apiUrl, token, sport, from, to, { fetchFn }).then(
      (outcome) => {
        if (live) {
          setRead({ asked, list: outcome.kind === "ok" ? outcome.value : null });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiUrl, token, sport, from, to, total, fetchFn, asked]);

  return token === null || apiUrl === null
    ? null
    : { list: read !== null && read.asked === asked ? read.list : null };
}

import type { GolfRoundList } from "@shaperoute/shared-types/src/golf";
import { useEffect, useState } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { fetchGolfRoundList } from "../api/golfRounds";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The account's rounds of golf between two days (TASK-552 part C4,
 * ADR-0436), for «Today» and «Rounds», as the court matches
 * (match/useCourtMatches.ts): asked again when the account's activities
 * change, so a round saved shows on coming back. Null signed out; `list`
 * null until it comes, or when the API said no.
 */
export type GolfRoundsData = { list: GolfRoundList | null };

type Read = { asked: string; list: GolfRoundList | null };

export function useGolfRounds(
  from: string,
  to: string,
  fetchFn?: typeof fetch,
): GolfRoundsData | null {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  // What an account asked shows only under it.
  const asked = `${from} ${to} ${token ?? ""}`;
  const [read, setRead] = useState<Read | null>(null);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGolfRoundList(apiUrl, token, from, to, { fetchFn }).then((outcome) => {
      if (live) {
        setRead({ asked, list: outcome.kind === "ok" ? outcome.value : null });
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, from, to, total, fetchFn, asked]);

  return token === null || apiUrl === null
    ? null
    : { list: read !== null && read.asked === asked ? read.list : null };
}

/** The calendar year of `today` (the user's choice of 2026-12-17: golf is
 * played all year), not the matches' August to July. */
export function golfYearOf(today: Date): { from: string; to: string; years: string } {
  const year = today.getFullYear();
  return { from: `${year}-01-01`, to: `${year}-12-31`, years: String(year) };
}

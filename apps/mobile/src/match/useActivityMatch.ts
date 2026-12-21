import type { Match } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { fetchMatch } from "../api/matches";
import { useFollowsDoor } from "../social/followsDoor";
import { MATCHES_ON } from "./matchesOn";
import { isMatchSport } from "./matchSport";

/**
 * The match of an activity of football or five-a-side (TASK-552 part B5e,
 * ADR-0436), for its «Match» button: GET /me/matches/{key}. Null while it
 * comes, for a run without one (404), for any other sport, signed out, or
 * with the API not answering: then the card has no button. Off
 * (`MATCHES_ON` false, matchesOn.ts) it is never asked.
 */
export function useActivityMatch(
  activityKey: string,
  sport: string | null | undefined,
  fetchFn?: typeof fetch,
  on: boolean = MATCHES_ON,
): Match | null {
  // The match the API gave, with the key it was asked for: another card
  // shows none of it.
  const [got, setGot] = useState<{ key: string; match: Match } | null>(null);
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const asked = on && sport != null && isMatchSport(sport);

  useEffect(() => {
    if (!asked || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchMatch(apiUrl, token, activityKey, { fetchFn }).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setGot({ key: activityKey, match: outcome.value });
      }
    });
    return () => {
      live = false;
    };
  }, [asked, apiUrl, token, activityKey, fetchFn]);
  return asked && got?.key === activityKey ? got.match : null;
}

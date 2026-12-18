import { COURT_SPORTS, type CourtMatch } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { fetchCourtMatch } from "../api/courtMatches";
import { useFollowsDoor } from "../social/followsDoor";
import { COURT_MATCHES_ON } from "./courtOn";

/** A sport whose match is on /me/court-matches: basketball, tennis, padel. */
export function isCourtMatchSport(sport: string | null | undefined): boolean {
  return sport != null && (COURT_SPORTS as readonly string[]).includes(sport);
}

/**
 * The match of an activity of basketball, tennis or padel (TASK-552 part
 * D3/H3, ADR-0436), for its «Match» button, as useActivityMatch.ts for
 * football: GET /me/court-matches/{key}. Null while it comes, for a run
 * without one (404, also from a server without the route yet), for any
 * other sport, signed out, or with the API not answering: then the card has
 * no button. Off (`COURT_MATCHES_ON` false, courtOn.ts) it is never asked.
 */
export function useActivityCourtMatch(
  activityKey: string,
  sport: string | null | undefined,
  fetchFn?: typeof fetch,
  on: boolean = COURT_MATCHES_ON,
): CourtMatch | null {
  // The match the API gave, with the key it was asked for: another card
  // shows none of it.
  const [got, setGot] = useState<{ key: string; match: CourtMatch } | null>(null);
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const asked = on && isCourtMatchSport(sport);

  useEffect(() => {
    if (!asked || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchCourtMatch(apiUrl, token, activityKey, { fetchFn }).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setGot({ key: activityKey, match: outcome.value });
      }
    });
    return () => {
      live = false;
    };
  }, [asked, apiUrl, token, activityKey, fetchFn]);
  return asked && got?.key === activityKey && got.match.activity === sport
    ? got.match
    : null;
}

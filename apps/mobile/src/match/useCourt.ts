import { useEffect, useMemo, useState } from "react";

import { fetchCourts } from "../api/courts";
import type { TrackFix } from "../navigation/trackRecorder";
import { useFollowsDoor } from "../social/followsDoor";
import { COURT_MATCHES_ON } from "./courtOn";
import {
  type CourtKept,
  courtHeatSeconds,
  courtOfMatch,
  goodEnoughGps,
  halvesOf,
  hasCourtHeat,
  type TimedPeriod,
  withCourt,
  withCourtHeat,
} from "./courtMap";
import { middleOf } from "./pitchMap";

/** What the end of a match shows of its court: the heat map, two taps on
 * the corners, or nothing. */
export type CourtShown = "heat" | "taps" | null;

/**
 * At the end of a match of basketball or tennis (TASK-552 part J2,
 * ADR-0436), the court it was played on: the courts of OpenStreetMap near
 * the middle of its fixes (GET /courts), the one that holds most of its
 * time, kept in the match under way with its heat map, so «Save» sends
 * both and an app opened again does not ask twice. Null when none holds
 * it, and two taps are asked; so too when the API does not answer.
 *
 * Nothing is asked, and nothing shown: for padel, with a poor GPS (part
 * J's measures), signed out, without fixes, and while the court matches
 * are off (`COURT_MATCHES_ON`, courtOn.ts): the point of a match goes to
 * the server only once they are on.
 */
export function useCourt<T extends CourtKept>(
  sport: string,
  match: T,
  update: (change: (match: T) => T) => void,
  fixes: readonly TrackFix[],
  periods: readonly TimedPeriod[],
  fetchFn?: typeof fetch,
  on: boolean = COURT_MATCHES_ON,
): CourtShown {
  const [unavailable, setUnavailable] = useState(false);
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const halves = useMemo(() => halvesOf(periods), [periods]);
  const able = on && hasCourtHeat(sport) && fixes.length > 1 && goodEnoughGps(fixes);
  const asked = match.court !== undefined;
  const middle = !able || asked ? null : middleOf(fixes, halves);
  const lat = middle?.[0] ?? null;
  const lon = middle?.[1] ?? null;

  useEffect(() => {
    if (
      !hasCourtHeat(sport) ||
      asked ||
      apiUrl === null ||
      token === null ||
      lat === null ||
      lon === null
    ) {
      return;
    }
    let live = true;
    void fetchCourts(apiUrl, token, [lat, lon], sport, { fetchFn }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind !== "ok") {
        setUnavailable(true);
        return;
      }
      update((before) =>
        before.court !== undefined
          ? before
          : withCourt(before, courtOfMatch(sport, outcome.value.courts, fixes, halves)),
      );
    });
    return () => {
      live = false;
    };
    // The fixes are those of a recording that stopped: the middle says
    // when they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sport, asked, apiUrl, token, lat, lon, update, fetchFn]);

  // The heat map kept with the match, as drawn: worked out again when the
  // court or the periods change.
  const court = able ? match.court : undefined;
  useEffect(() => {
    if (!court || !hasCourtHeat(sport)) {
      return;
    }
    const heat = courtHeatSeconds(sport, court, fixes, halves);
    update((before) => withCourtHeat(before, heat));
  }, [sport, court, fixes, halves, update]);

  if (!able) {
    return null;
  }
  if (match.court) {
    return "heat";
  }
  return match.court === null || unavailable ? "taps" : null;
}

import { useEffect, useState } from "react";

import { fetchPitches } from "../api/pitches";
import type { TrackFix } from "../navigation/trackRecorder";
import { useFollowsDoor } from "../social/followsDoor";
import { MATCHES_ON } from "./matchesOn";
import { type MatchUnderWay, withPitch } from "./matchState";
import { middleOf, pitchOfMatch } from "./pitchMap";

/**
 * At the end of a match (TASK-552 part B5b, ADR-0436), the pitch it was
 * played on: the pitches of OpenStreetMap near the middle of its fixes
 * (GET /pitches), the one that holds most of its time. Kept in the match
 * under way, so «Save» sends it and an app opened again does not ask
 * twice: null when none holds it (two taps, part B5c). Signed out, without
 * fixes, or with OpenStreetMap not answering, nothing is kept and nothing
 * is drawn. Off (`MATCHES_ON` false, matchesOn.ts), /pitches is never asked:
 * the point of a match goes to the server only once the mode is on.
 *
 * `unavailable` when the API was asked and did not answer with the
 * pitches: the corners are tapped then (part B5c).
 */
export function usePitch(
  match: MatchUnderWay,
  update: (change: (match: MatchUnderWay) => MatchUnderWay) => void,
  fixes: readonly TrackFix[],
  fetchFn?: typeof fetch,
  on: boolean = MATCHES_ON,
): { unavailable: boolean } {
  const [unavailable, setUnavailable] = useState(false);
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const asked = match.pitch !== undefined;
  const middle = asked ? null : middleOf(fixes, match.halves);
  const lat = middle?.[0] ?? null;
  const lon = middle?.[1] ?? null;

  useEffect(() => {
    if (
      !on ||
      asked ||
      apiUrl === null ||
      token === null ||
      lat === null ||
      lon === null
    ) {
      return;
    }
    let live = true;
    void fetchPitches(apiUrl, token, [lat, lon], { fetchFn }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind !== "ok") {
        setUnavailable(true);
        return;
      }
      update((before) =>
        before.pitch !== undefined
          ? before
          : withPitch(
              before,
              pitchOfMatch(outcome.value.pitches, fixes, before.halves),
            ),
      );
    });
    return () => {
      live = false;
    };
    // The fixes are those of a recording that stopped: the middle says
    // when they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, asked, apiUrl, token, lat, lon, update, fetchFn]);
  return { unavailable };
}

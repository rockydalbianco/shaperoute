import type { CourtMatchPost } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { fetchCourtMatchPost } from "../api/courtMatchPosts";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The match of a post of basketball, tennis or padel (TASK-552 part L), asked
 * once per post while the app runs, as a swim's pool and lengths
 * (pool/usePoolFigures.ts): the tile in the Feed and the post's page read
 * the same answer. An answer that did not come is asked again the next
 * time.
 */
const known = new Map<string, CourtMatchPost>();
const asking = new Map<string, Promise<CourtMatchPost | null>>();

/** For the tests: what was asked is forgotten. */
export function forgetCourtMatchPosts(): void {
  known.clear();
  asking.clear();
}

/** The match of the post `drawingId`; null while it comes, when the API
 * does not give it or with nobody signed in. Off: nothing is asked. */
export function useCourtMatchPost(
  drawingId: string,
  { on = true, fetchFn }: { on?: boolean; fetchFn?: typeof fetch } = {},
): CourtMatchPost | null {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [shown, setShown] = useState<{ id: string; match: CourtMatchPost } | null>(
    null,
  );
  const cached = on ? known.get(drawingId) : undefined;
  useEffect(() => {
    if (!on || apiUrl === null || token === null || known.has(drawingId)) {
      return;
    }
    let live = true;
    let pending = asking.get(drawingId);
    if (pending === undefined) {
      pending = fetchCourtMatchPost(apiUrl, token, drawingId, { fetchFn }).then(
        (outcome) => {
          asking.delete(drawingId);
          if (outcome.kind !== "ok") {
            return null;
          }
          known.set(drawingId, outcome.value);
          return outcome.value;
        },
      );
      asking.set(drawingId, pending);
    }
    void pending.then((match) => {
      if (live && match !== null) {
        setShown({ id: drawingId, match });
      }
    });
    return () => {
      live = false;
    };
  }, [on, apiUrl, token, drawingId, fetchFn]);
  if (cached !== undefined) {
    return cached;
  }
  return shown === null || shown.id !== drawingId ? null : shown.match;
}

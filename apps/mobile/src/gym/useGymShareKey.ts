import { useEffect, useState } from "react";

import { fetchMyDrawings } from "../api/drawings";
import type { PostRun } from "../share/postRun";
import { useFollowsDoor } from "../social/followsDoor";

/**
 * The key of the workout a share page shows its card of (TASK-669 part A2b,
 * ADR-0487). The page opened from «My activities», or as a workout ends, has
 * it: `run.key`. The one opened with «Share» on one's own post in the Feed
 * does not (`postOfDrawing` in `feed/PostActions.tsx`): there the card had
 * the time alone, and the Story no photo of the post. Then the key is found
 * among the account's own posts by the post's id, as `feed/PostSettings.tsx`
 * finds it: GET /me/drawings, which answers them all at once.
 *
 * Asked once for a page, and only when `card` says the page shows the card
 * of one's own workout (`SharePost`: the switch on, the gym, nobody else's
 * post, an account), the page has no key and it has the post's id. Only
 * one's own posts are in that answer: the key of another member's is never
 * asked nor found. Nothing waits for it: until it comes, and when it does
 * not (no account, no network, an error, a post that is not there), the key
 * is null and the page is as it was.
 */
export function useGymShareKey(
  run: Pick<PostRun, "key" | "drawingId">,
  card: boolean,
): string | null {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  // The post to look for; null when there is nothing to ask.
  const id = card && run.key === null ? (run.drawingId ?? null) : null;
  // The key found, with the post it is of: another post starts without one.
  const [found, setFound] = useState<{ id: string; key: string } | null>(null);
  useEffect(() => {
    if (id === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchMyDrawings(apiUrl, token).then(
      (outcome) => {
        if (!live || outcome.kind !== "ok") {
          return;
        }
        const key = outcome.value.find((drawing) => drawing.id === id)?.key;
        if (key !== undefined) {
          setFound({ id, key });
        }
      },
      // No answer at all: the page as it was.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [id, apiUrl, token]);
  if (run.key !== null) {
    return run.key;
  }
  return found !== null && found.id === id ? found.key : null;
}

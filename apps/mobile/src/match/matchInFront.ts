import { currentOwner } from "../account/currentOwner";

/**
 * A match shown in front of the one in its file (TASK-552 part F6). The
 * phone keeps one match under way of each sport. A run of the phone not
 * saved yet stays in its file, for its own end, while a workout of the
 * watch is opened (watch/watchRunEnd.ts): its match stays with it, and the
 * one of the workout is held here, in memory. It is read and written as the
 * one in the file would be, until it is saved, discarded, or a new match
 * begins. With the app closed it is made again from the workout, which
 * waits until it is saved or discarded (TASK-702).
 */
export type MatchInFront<M> = {
  /** The one in front, of the account signed in; null with none. */
  load: () => M | null;
  /** Puts `match` in front, whatever was there. */
  put: (match: M) => void;
  /**
   * What a store is asked to keep, when it is about the one in front: a
   * change of it, or null, done with it. False for the file to keep it; a
   * match with another start leaves nothing in front.
   */
  takes: (match: M | null) => boolean;
  /** The account `owner` leaves the phone (account/phoneOwners.ts). */
  forgetOf: (owner: number) => void;
};

export function matchInFront<M extends { startedMs: number }>(): MatchInFront<M> {
  let held: { match: M; owner: number | null } | null = null;
  // Another account's waits, hidden, as in the files (TASK-507).
  const mine = () => (held !== null && held.owner === currentOwner() ? held : null);
  return {
    load: () => mine()?.match ?? null,
    put(match) {
      held = { match, owner: currentOwner() };
    },
    takes(match) {
      const front = mine();
      if (front === null) {
        return false;
      }
      if (match !== null && match.startedMs !== front.match.startedMs) {
        held = null;
        return false;
      }
      held = match === null ? null : { ...front, match };
      return true;
    },
    forgetOf(owner) {
      if (held?.owner === owner) {
        held = null;
      }
    },
  };
}

import { keptList } from "./keptList";

/**
 * The file of what one sport saved and the API does not have yet: the
 * workouts at the gym, the swims in a pool, the stretching sessions
 * (TASK-572, ADR-0449). Each item belongs to the account signed in at
 * «Save» and has a key of its own; written through a copy beside the file
 * (`keptList`, ADR-0446).
 *
 * An item the API will not take (422, or 409 for a key of a run) is marked
 * refused: it is not sent again, it stays on the phone, and it does not
 * count toward the most an account holds, so that refusals never keep a
 * new workout out.
 */

/** What every item of such a file has. */
export type Waiting = {
  /** The account it belongs to (User.id). */
  owner: number;
  key: string;
  /** The API will not take it: it is not sent again. */
  refused?: { code: string; message: string };
};

/** What `keep` did: kept (or there already), the account's list full, or
 * the phone would not write the file. */
export type WaitingKept = "kept" | "full" | "not_written";

export type WaitingList<T extends Waiting> = {
  /** Every item of every account, in their order. */
  load(): T[];
  /** Adds `item`, once for its key and account. */
  keep(item: T): WaitingKept;
  /** Takes the item `key` of `owner` out. */
  stop(owner: number, key: string): void;
  /** Marks the item `key` of `owner` as one the API will not take. */
  refuse(owner: number, key: string, refused: { code: string; message: string }): void;
  /** The items of `owner` still to send, the oldest first. */
  toSend(owner: number): T[];
  /** Takes every item of `owner` out: they are not of the account signed in
   * (account/phoneOwners.ts, TASK-507), or the account is deleted. Those of
   * the other accounts stay. */
  forgetOf(owner: number): void;
};

/** The waiting items in the file `name`, at most `max` to send for each
 * account; what is not an item for `isItem` is left out when reading. */
export function waitingList<T extends Waiting>(
  name: string,
  isItem: (value: unknown) => value is T,
  max: number,
): WaitingList<T> {
  const kept = keptList(name, isItem);

  const toSend = (owner: number): T[] =>
    kept.load().filter((item) => item.owner === owner && item.refused === undefined);

  return {
    load: () => kept.load(),
    keep(item) {
      const list = kept.load();
      if (list.some((each) => each.key === item.key && each.owner === item.owner)) {
        return "kept";
      }
      const waiting = list.filter(
        (each) => each.owner === item.owner && each.refused === undefined,
      );
      if (waiting.length >= max) {
        return "full";
      }
      return kept.save([...list, item]) ? "kept" : "not_written";
    },
    stop(owner, key) {
      const list = kept.load();
      const next = list.filter((item) => !(item.key === key && item.owner === owner));
      if (next.length !== list.length) {
        kept.save(next);
      }
    },
    refuse(owner, key, refused) {
      const list = kept.load();
      kept.save(
        list.map((item) =>
          item.key === key && item.owner === owner ? { ...item, refused } : item,
        ),
      );
    },
    toSend,
    forgetOf(owner) {
      const list = kept.load();
      const next = list.filter((item) => item.owner !== owner);
      if (next.length !== list.length) {
        kept.save(next);
      }
    },
  };
}

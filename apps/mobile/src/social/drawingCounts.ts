import type { FeedPost, ReactionsSummary } from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";

import type { CommentsDoor } from "./commentsDoor";
import { withMine } from "./reactionKinds";
import type { ReactionsDoor } from "./reactionsDoor";

/**
 * How many reactions and comments a drawing has, as the app knows it now, for
 * every copy of it on the screen (TASK-679): its card in «Feed», its page over
 * the list, its card on the map. Each copy kept its own answer before: a
 * «Like» left on the page was not on the card behind it, and seemed lost.
 *
 * Kept by door, which is one account at one API address: with somebody else
 * signed in nothing is known yet, and what a door knew goes with it. In memory
 * only, for the last `MOST_KEPT` drawings of each.
 *
 * Turns say what is newer, never the clock: a read takes its turn when it is
 * asked, a change when it is answered, and the later turn stays. A page of
 * «Feed» asked before a «Like» and come after it does not take the «Like»
 * away; one asked after it has the last word.
 */

/** The drawings kept for a door: many more than the cards built at a time. */
export const MOST_KEPT = 200;

/** What the API said, and its turn. */
type Said<T> = { value: T; at: number };

/** The reactions of one drawing. */
type Reacted = {
  /** Null while the change on its way is all that is known. */
  said: Said<ReactionsSummary> | null;
  /** The change on its way, with what shows meanwhile: null for one that
   * waits for the API to show, a super like. Null with none on its way. */
  change: { shown: ReactionsSummary | null } | null;
};

const reactions = new WeakMap<ReactionsDoor, Map<string, Reacted>>();
const comments = new WeakMap<CommentsDoor, Map<string, Said<number>>>();

let turns = 0;

/** The next turn, later than every one before. */
export function nextTurn(): number {
  turns += 1;
  return turns;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function changed(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}

/** `value` for the drawing `id`, as the last written of `door`. Over
 * `MOST_KEPT` the ones written the longest ago go, never a `busy` one. */
function keep<Door extends object, T>(
  all: WeakMap<Door, Map<string, T>>,
  door: Door,
  id: string,
  value: T,
  busy: (one: T) => boolean = () => false,
): void {
  const kept = all.get(door) ?? new Map<string, T>();
  all.set(door, kept);
  kept.delete(id);
  kept.set(id, value);
  for (const [oldest, one] of kept) {
    if (kept.size <= MOST_KEPT) {
      break;
    }
    if (!busy(one)) {
      kept.delete(oldest);
    }
  }
  changed();
}

function keepReacted(door: ReactionsDoor, id: string, value: Reacted): void {
  keep(reactions, door, id, value, (one) => one.change !== null);
}

/** The reactions of a drawing as every copy shows them; null while nobody
 * has asked for them, nor changed them. */
export function useReactionsNow(
  door: ReactionsDoor,
  drawingId: string,
): ReactionsSummary | null {
  return useSyncExternalStore(subscribe, () => {
    const kept = reactions.get(door)?.get(drawingId);
    return kept?.change?.shown ?? kept?.said?.value ?? null;
  });
}

/** The reactions of a drawing, from a read asked at the turn `at`. */
export function reactionsRead(
  door: ReactionsDoor,
  drawingId: string,
  value: ReactionsSummary,
  at: number,
): void {
  const was = reactions.get(door)?.get(drawingId);
  const said = was?.said ?? null;
  if (said === null || said.at < at) {
    keepReacted(door, drawingId, { said: { value, at }, change: was?.change ?? null });
  }
}

/**
 * One's own reaction changes: `shown` is what every copy shows until the API
 * answers (null: what was there). False when a change of this drawing is on
 * its way already, from any copy: the next waits for its answer.
 */
export function startChange(
  door: ReactionsDoor,
  drawingId: string,
  shown: ReactionsSummary | null,
): boolean {
  const was = reactions.get(door)?.get(drawingId);
  if (was !== undefined && was.change !== null) {
    return false;
  }
  keepReacted(door, drawingId, { said: was?.said ?? null, change: { shown } });
  return true;
}

/** The API's answer to the change: what it counts now, or null when it did
 * not keep it, and every copy goes back to what it showed. */
export function endChange(
  door: ReactionsDoor,
  drawingId: string,
  answer: ReactionsSummary | null,
): void {
  const said =
    answer !== null
      ? { value: answer, at: nextTurn() }
      : (reactions.get(door)?.get(drawingId)?.said ?? null);
  if (said !== null) {
    keepReacted(door, drawingId, { said, change: null });
  } else {
    // Only the change was known: each copy has its own start.
    reactions.get(door)?.delete(drawingId);
    changed();
  }
}

/** How many comments a drawing has, replies too; null while no copy has
 * asked for them. */
export function useCommentsNow(door: CommentsDoor, drawingId: string): number | null {
  return useSyncExternalStore(
    subscribe,
    () => comments.get(door)?.get(drawingId)?.value ?? null,
  );
}

/** How many comments a drawing has, from a read asked at the turn `at`.
 * Returns how many there are now: a later count stays. */
export function commentsRead(
  door: CommentsDoor,
  drawingId: string,
  value: number,
  at: number,
): number {
  const was = comments.get(door)?.get(drawingId);
  if (was !== undefined && was.at > at) {
    return was.value;
  }
  keep(comments, door, drawingId, { value, at });
  return value;
}

/** The API has just taken `by` comments more, or fewer below zero. */
export function commentsMoved(door: CommentsDoor, drawingId: string, by: number): void {
  const was = comments.get(door)?.get(drawingId);
  if (was !== undefined) {
    const value = Math.max(0, was.value + by);
    keep(comments, door, drawingId, { value, at: nextTurn() });
  }
}

/**
 * What a page of «Feed», asked at the turn `at`, says of its posts. Only where
 * something is kept already: every other card has the page itself, and reading
 * the Feed keeps nothing more. The page counts the reactions without their
 * kinds: those stay as they were, but one's own.
 */
export function feedRead(
  reactionsDoor: ReactionsDoor,
  commentsDoor: CommentsDoor,
  posts: readonly FeedPost[],
  at: number,
): void {
  for (const post of posts) {
    const was = reactions.get(reactionsDoor)?.get(post.id)?.said?.value;
    if (was !== undefined && post.reactions !== undefined) {
      const { total, mine } = post.reactions;
      const now =
        was.total === total && was.mine === mine
          ? was
          : { ...withMine(was, mine), total };
      reactionsRead(reactionsDoor, post.id, now, at);
    }
    if (post.comments !== undefined && comments.get(commentsDoor)?.has(post.id)) {
      commentsRead(commentsDoor, post.id, post.comments, at);
    }
  }
}

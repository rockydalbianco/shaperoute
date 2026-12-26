import type { FeedFilter, FeedPost } from "@shaperoute/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { sessionEnded } from "../account/messages";
import { fetchFeed } from "../api/feed";
import { useCommentsDoor } from "../social/commentsDoor";
import { feedRead, nextTurn } from "../social/drawingCounts";
import { publishedSince } from "../social/drawingOutbox";
import { useFollowsDoor } from "../social/followsDoor";
import { useReactionsDoor } from "../social/reactionsDoor";
import {
  forgetSavedFeed,
  reopenSavedFeed,
  saveFeedPage,
  savedFeedOf,
  type SavedPage,
} from "./savedFeed";

/** What a tab of «Feed» has of the drawings the members publish. */
export type FeedShown =
  /** The first page is on its way. */
  | { kind: "loading" }
  /** The pages read so far; `next` while there are more. */
  | {
      kind: "ready";
      posts: FeedPost[];
      next: string | null;
      /** In «Following»: whether the account follows anyone. */
      followsAnyone?: boolean;
      /** The API said the page is of this tab. False from an API before the
       * tabs, which ignores `filter` and sends the feed of before. */
      filtered?: boolean;
      /** The next page did not come: `more` asks again. */
      moreFailed?: boolean;
      /** The page kept on the phone from before (TASK-502), until the one
       * read now comes: no next page is read from it. */
      saved?: boolean;
    }
  /** The first page did not come: the page offers to ask again. */
  | { kind: "failed" }
  /** Nobody signed in, or «Feed» not on the screen yet. */
  | { kind: "off" };

export type Feed = {
  shown: FeedShown;
  /** An account is signed in and the API is known: a pull reads again. */
  signedIn: boolean;
  /** The first page is being read again, on a pull. */
  refreshing: boolean;
  /** Reads the first page again. */
  refresh: () => void;
  /**
   * Reads the first page again, unseen, when the one that shows is
   * `FEED_OLD_MS` old or more, or a drawing was published after it (TASK-679):
   * the list stays until the new one comes, and when it does not. `free` is
   * asked now and when it comes: nothing changes under who is reading further
   * down.
   */
  refreshIfOld: (free: () => boolean) => void;
  /** Reads the next page, when there is one and none is on its way. */
  more: () => void;
};

const OFF: FeedShown = { kind: "off" };
const LOADING: FeedShown = { kind: "loading" };
const FAILED: FeedShown = { kind: "failed" };

/** How old the page that shows may be, in milliseconds, before the app back
 * from the background reads it again by itself (TASK-679). */
export const FEED_OLD_MS = 15 * 60_000;

type Options = {
  fetchFn?: typeof fetch;
  key?: string | null;
  /** The clock: the tests give a fixed one. */
  now?: () => number;
};

/** What was read, with the token it was read with: another account's
 * feed is not this one's. */
type Read = {
  token: string;
  shown: FeedShown;
  /** When its first page came, and the turn it was asked at
   * (drawingCounts.ts); none for the one kept on the phone from before. */
  came?: { at: number; turn: number };
};

// The last read of each tab, kept while the app is open: «Feed» is built
// again after a drawing on the map, and shows what it had without asking again.
const kept = new Map<FeedFilter, Read>();

/** The page read is from `FEED_OLD_MS` ago or more, or a drawing was
 * published after it was asked. */
function isOld({ came }: Read, nowMs: number): boolean {
  if (came === undefined) {
    return true;
  }
  const age = nowMs - came.at;
  // Below zero the phone's clock went back: nobody knows how old it is.
  return age < 0 || age >= FEED_OLD_MS || publishedSince(came.turn);
}

/** Forgets the reads kept, and the pages on the phone: for the tests. */
export function forgetFeed(): void {
  kept.clear();
  forgetSavedFeed();
}

/** For tests: as if the app opened again, with the pages on the phone. */
export function reopenFeed(): void {
  kept.clear();
  reopenSavedFeed();
}

/** A first page kept on the phone, as the tab shows it. */
function savedShown(page: SavedPage): FeedShown {
  return {
    kind: "ready",
    posts: page.posts,
    next: null,
    followsAnyone: page.followsAnyone,
    filtered: page.filtered,
    saved: true,
  };
}

/**
 * One tab of the account's feed (TASK-118, TASK-362, ADR-0308): the drawings
 * it may see, the last published first, read a page at a time from the API
 * once the tab is on the screen (`active`). Each tab has its own read and its
 * own cursor, and a pull reads only its own. Without an account the feed is
 * off; when the first page does not come it has failed, and a pull asks again.
 * The first page of the account is kept on the phone (TASK-502): the tab
 * shows it at once, and in place of a failure, until the page read now
 * comes; the account gone, it goes. Each page read also brings up to date the
 * reactions and the comments the open posts share (TASK-679, `feedRead`).
 */
export function useFeed(
  active: boolean,
  filter: FeedFilter,
  options: Options = {},
): Feed {
  const { apiUrl, account } = useFollowsDoor();
  const { state, sessionEnded: endSession } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const owner = state.status === "signedIn" ? state.session.user.id : null;
  const { fetchFn, key, now = Date.now } = options;
  const reactionsDoor = useReactionsDoor();
  const commentsDoor = useCommentsDoor();
  const [read, setRead] = useState<Read | null>(kept.get(filter) ?? null);
  const [refreshing, setRefreshing] = useState(false);
  // The request on its way: its answer is the only one kept.
  const asking = useRef(0);
  const readingFirst = useRef(false);
  const loadingMore = useRef(false);
  // The token the first page was asked for: once per account.
  const askedFor = useRef<string | null>(kept.get(filter)?.token ?? null);
  useEffect(() => {
    if (read !== null) {
      kept.set(filter, read);
    }
  }, [filter, read]);
  // The account has left the phone: its pages go with it.
  const signedOut = state.status === "signedOut";
  useEffect(() => {
    if (signedOut) {
      forgetSavedFeed();
    }
  }, [signedOut]);
  // The page kept on the phone for this account, read once for it.
  const savedView = useMemo(() => {
    const page = owner === null ? null : savedFeedOf(owner, filter);
    return page === null ? null : savedShown(page);
  }, [owner, filter]);

  const first = useCallback(
    (
      of: string,
      url: string,
      pull: boolean,
      whose: number | null,
      // A read nobody asked for: whether its page may still take the place
      // of the list when it comes.
      unseen?: () => boolean,
    ) => {
      const request = ++asking.current;
      const turn = nextTurn();
      readingFirst.current = true;
      loadingMore.current = false;
      askedFor.current = of;
      if (pull && unseen === undefined) {
        setRefreshing(true);
      }
      void fetchFeed(url, of, { filter }, { fetchFn, key }).then((outcome) => {
        if (request !== asking.current) {
          return;
        }
        readingFirst.current = false;
        setRefreshing(false);
        if (outcome.kind === "ok") {
          if (unseen !== undefined && (!unseen() || loadingMore.current)) {
            return;
          }
          feedRead(reactionsDoor, commentsDoor, outcome.value.posts, turn);
          const followsAnyone = outcome.value.follows_anyone;
          const filtered = outcome.value.filter === filter;
          setRead({
            token: of,
            came: { at: now(), turn },
            shown: {
              kind: "ready",
              posts: outcome.value.posts,
              next: outcome.value.next,
              followsAnyone,
              filtered,
            },
          });
          if (whose !== null) {
            saveFeedPage(whose, filter, {
              posts: outcome.value.posts,
              followsAnyone,
              filtered,
            });
          }
          return;
        }
        if (sessionEnded(outcome)) {
          endSession(of);
          setRead({ token: of, shown: OFF });
          return;
        }
        // A pull that did not come leaves what was there; so does the
        // first read when the phone kept a page of this account.
        const kept = whose === null ? null : savedFeedOf(whose, filter);
        setRead((was) =>
          pull && was !== null && was.token === of
            ? was
            : { token: of, shown: kept !== null ? savedShown(kept) : FAILED },
        );
      });
    },
    [commentsDoor, endSession, fetchFn, filter, key, now, reactionsDoor],
  );

  useEffect(() => {
    if (!active || token === null || apiUrl === null) {
      return;
    }
    if (askedFor.current === token) {
      return;
    }
    first(token, apiUrl, false, owner);
  }, [active, apiUrl, first, owner, token]);

  const refresh = useCallback(() => {
    if (token !== null && apiUrl !== null) {
      first(token, apiUrl, true, owner);
    }
  }, [apiUrl, first, owner, token]);

  const refreshIfOld = useCallback(
    (free: () => boolean) => {
      if (
        token !== null &&
        apiUrl !== null &&
        read !== null &&
        read.token === token &&
        read.shown.kind === "ready" &&
        !readingFirst.current &&
        !loadingMore.current &&
        free() &&
        isOld(read, now())
      ) {
        first(token, apiUrl, true, owner, free);
      }
    },
    [apiUrl, first, now, owner, read, token],
  );

  const more = useCallback(() => {
    if (
      token === null ||
      apiUrl === null ||
      read === null ||
      read.token !== token ||
      read.shown.kind !== "ready" ||
      read.shown.next === null ||
      loadingMore.current
    ) {
      return;
    }
    const request = asking.current;
    const turn = nextTurn();
    const { next } = read.shown;
    loadingMore.current = true;
    void fetchFeed(apiUrl, token, { cursor: next, filter }, { fetchFn, key }).then(
      (outcome) => {
        if (request !== asking.current) {
          return;
        }
        loadingMore.current = false;
        if (outcome.kind === "ok") {
          const { posts, next: after } = outcome.value;
          feedRead(reactionsDoor, commentsDoor, posts, turn);
          setRead((was) =>
            was !== null && was.token === token && was.shown.kind === "ready"
              ? {
                  ...was,
                  shown: {
                    ...was.shown,
                    posts: [...was.shown.posts, ...posts],
                    next: after,
                    moreFailed: false,
                  },
                }
              : was,
          );
          return;
        }
        if (sessionEnded(outcome)) {
          endSession(token);
          return;
        }
        setRead((was) =>
          was !== null && was.token === token && was.shown.kind === "ready"
            ? { ...was, shown: { ...was.shown, moreFailed: true } }
            : was,
        );
      },
    );
  }, [
    apiUrl,
    commentsDoor,
    endSession,
    fetchFn,
    filter,
    key,
    reactionsDoor,
    read,
    token,
  ]);

  const signedIn = token !== null && apiUrl !== null;
  // Nothing read for this account yet: the first page is on its way, or
  // will be as soon as the tab is on the screen; meanwhile the page kept on
  // the phone, when there is one.
  const shown: FeedShown =
    token !== null && read !== null && read.token === token
      ? read.shown
      : signedIn && active
        ? (savedView ?? LOADING)
        : OFF;
  return useMemo(
    () => ({ shown, signedIn, refreshing, refresh, refreshIfOld, more }),
    [shown, signedIn, refreshing, refresh, refreshIfOld, more],
  );
}

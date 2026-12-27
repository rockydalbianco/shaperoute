import type { FeedFilter, FeedPost } from "@shaperoute/shared-types";
import { File, Paths } from "expo-file-system";

import { shownPosts } from "../routesOnly/routePosts";

/**
 * The first page of each tab of «Feed», kept in the app's cache for the
 * account signed in (TASK-502, the user's yes of 2026-12-01): the app opens
 * with it at once, and the page read from the API takes its place when it
 * comes. One account at a time: another account's pages are never shown,
 * and go as soon as another account reads its own. Let go when the account
 * leaves the phone (`useFeed`) and with its data (`forgetPhoneDataOf`).
 */

export const SAVED_FEED_FILE = "saved-feed.json";

/** A first page as it was read. */
export type SavedPage = {
  posts: FeedPost[];
  followsAnyone?: boolean;
  filtered?: boolean;
};

type Saved = { owner: number; pages: Partial<Record<FeedFilter, SavedPage>> };

/** What the file holds: undefined until read, null when there is nothing. */
let saved: Saved | null | undefined;

function file(): File {
  return new File(Paths.cache, SAVED_FEED_FILE);
}

function isPage(value: unknown): value is SavedPage {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { posts, followsAnyone, filtered } = value as Record<string, unknown>;
  return (
    Array.isArray(posts) &&
    posts.every(
      (post) =>
        typeof post === "object" &&
        post !== null &&
        typeof (post as { id?: unknown }).id === "string",
    ) &&
    (followsAnyone === undefined || typeof followsAnyone === "boolean") &&
    (filtered === undefined || typeof filtered === "boolean")
  );
}

function read(): Saved | null {
  if (saved !== undefined) {
    return saved;
  }
  saved = null;
  try {
    const kept = file();
    if (!kept.exists) {
      return saved;
    }
    const data: unknown = JSON.parse(kept.textSync());
    if (typeof data !== "object" || data === null) {
      return saved;
    }
    const { owner, pages } = data as { owner?: unknown; pages?: unknown };
    if (typeof owner !== "number" || typeof pages !== "object" || pages === null) {
      return saved;
    }
    const valid: Saved["pages"] = {};
    for (const filter of ["all", "following"] as const) {
      const page = (pages as Record<string, unknown>)[filter];
      if (isPage(page)) {
        valid[filter] = page;
      }
    }
    saved = { owner, pages: valid };
  } catch {
    saved = null;
  }
  return saved;
}

/** The first page of `filter` kept for the account `owner`, or null. */
export function savedFeedOf(owner: number, filter: FeedFilter): SavedPage | null {
  const kept = read();
  if (kept === null || kept.owner !== owner) {
    return null;
  }
  const page = kept.pages[filter] ?? null;
  if (page === null) {
    return null;
  }
  // A page kept by the app of before may have posts this one shows no more;
  // with none left it is no page: the Feed loads, it is not empty.
  const posts = shownPosts(page.posts);
  return posts.length === 0 && page.posts.length > 0 ? null : { ...page, posts };
}

/** Keeps `page` as the first page of `filter` for `owner`; another
 * account's pages go. A phone that will not write keeps it until the app
 * closes. */
export function saveFeedPage(owner: number, filter: FeedFilter, page: SavedPage): void {
  const kept = read();
  const pages = kept !== null && kept.owner === owner ? kept.pages : {};
  saved = { owner, pages: { ...pages, [filter]: page } };
  try {
    const out = file();
    out.create({ overwrite: true });
    out.write(JSON.stringify(saved));
  } catch {
    // The page is shown from memory while the app is open.
  }
}

/** Lets go of the pages kept, whoever's they are. */
export function forgetSavedFeed(): void {
  saved = null;
  try {
    const kept = file();
    if (kept.exists) {
      kept.delete();
    }
  } catch {
    // Nothing to let go, or the phone will not: none is shown anyway.
  }
}

/** Lets go of the pages kept for the account `owner`, if they are its. */
export function forgetSavedFeedOf(owner: number): void {
  const kept = read();
  if (kept !== null && kept.owner === owner) {
    forgetSavedFeed();
  }
}

/** For tests: as if the app opened again, with what is on the phone. */
export function reopenSavedFeed(): void {
  saved = undefined;
}

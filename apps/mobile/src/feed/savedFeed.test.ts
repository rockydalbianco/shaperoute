import page from "@shaperoute/shared-types/fixtures/feed.json";
import type { FeedPost } from "@shaperoute/shared-types";

import {
  forgetSavedFeed,
  forgetSavedFeedOf,
  reopenSavedFeed,
  SAVED_FEED_FILE,
  saveFeedPage,
  savedFeedOf,
} from "./savedFeed";

// The app's cache, in memory.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { full: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.full) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, state, Paths: { cache: { uri: "file:///cache/" } } };
});

const { files, state } = jest.requireMock<{
  files: Map<string, string>;
  state: { full: boolean };
}>("expo-file-system");
const FILE = `file:///cache/${SAVED_FEED_FILE}`;
const POSTS = page.posts as FeedPost[];
const ME = 1;
const OTHER = 2;

beforeEach(() => {
  files.clear();
  state.full = false;
  reopenSavedFeed();
});

test("a first page kept is there when the app opens again", () => {
  saveFeedPage(ME, "all", { posts: POSTS, filtered: true });
  reopenSavedFeed();
  expect(savedFeedOf(ME, "all")).toEqual({ posts: POSTS, filtered: true });
  expect(savedFeedOf(ME, "following")).toBeNull();
});

test("each tab keeps its own page", () => {
  saveFeedPage(ME, "all", { posts: POSTS });
  saveFeedPage(ME, "following", { posts: [], followsAnyone: false });
  reopenSavedFeed();
  expect(savedFeedOf(ME, "all")?.posts).toEqual(POSTS);
  expect(savedFeedOf(ME, "following")).toEqual({ posts: [], followsAnyone: false });
});

test("another account's pages are never shown, and go when it reads its own", () => {
  saveFeedPage(ME, "all", { posts: POSTS });
  expect(savedFeedOf(OTHER, "all")).toBeNull();
  saveFeedPage(OTHER, "following", { posts: [] });
  reopenSavedFeed();
  expect(savedFeedOf(ME, "all")).toBeNull();
  expect(savedFeedOf(OTHER, "all")).toBeNull();
  expect(savedFeedOf(OTHER, "following")).toEqual({ posts: [] });
});

test("letting go empties the file", () => {
  saveFeedPage(ME, "all", { posts: POSTS });
  forgetSavedFeed();
  expect(files.has(FILE)).toBe(false);
  expect(savedFeedOf(ME, "all")).toBeNull();
});

test("an account's data let go takes its pages, not another's", () => {
  saveFeedPage(ME, "all", { posts: POSTS });
  forgetSavedFeedOf(OTHER);
  expect(savedFeedOf(ME, "all")).not.toBeNull();
  forgetSavedFeedOf(ME);
  expect(files.has(FILE)).toBe(false);
});

test("a broken file shows nothing", () => {
  files.set(FILE, "{not json");
  expect(savedFeedOf(ME, "all")).toBeNull();
  reopenSavedFeed();
  files.set(FILE, JSON.stringify({ owner: ME, pages: { all: { posts: [{}] } } }));
  expect(savedFeedOf(ME, "all")).toBeNull();
});

test("a phone that will not write keeps the page while the app is open", () => {
  state.full = true;
  saveFeedPage(ME, "all", { posts: POSTS });
  expect(savedFeedOf(ME, "all")?.posts).toEqual(POSTS);
  reopenSavedFeed();
  expect(savedFeedOf(ME, "all")).toBeNull();
});

/**
 * «Feed» read again by itself (TASK-679): its page 15 minutes old, or from
 * before a drawing was published, only where nobody is reading, and with no
 * sign of it: no wheel, the list as it was until the new page comes.
 */
import page from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { answers, held } from "../account/testing";
import { tellDrawingsPublished } from "../social/drawingOutbox";
import { FollowsContext } from "../social/followsDoor";
import { FEED_OLD_MS, forgetFeed, reopenFeed, useFeed } from "./useFeed";

// The app's cache, in memory: the first page kept between openings (TASK-502).
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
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
  return { File, files, Paths: { cache: { uri: "file:///cache/" } } };
});

const API = "http://api";
const FIRST = { status: 200, body: page };
/** What was published since. */
const NEWER = {
  ...page,
  posts: page.posts.map((post) => ({ ...post, id: `${post.id}-newer` })),
};
const READ_SINCE = { status: 200, body: NEWER };
const offline = () => new TypeError("Network request failed");

let clock = 0;
const now = () => clock;
/** Whether the list is at its top. */
let top = true;
const atTop = () => top;

beforeEach(() => {
  forgetFeed();
  clock = Date.parse("2026-12-24T22:00:00Z");
  top = true;
});

/** The tab «All» on the screen, its first page read at `clock`. */
async function openFeed(fetchFn: jest.Mock) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: {
          state: { status: "signedIn", session: session as Session },
          sessionEnded: () => {},
        },
        openProfile: () => {},
      }}
    >
      {children}
    </FollowsContext.Provider>
  );
  const hook = await renderHook(
    () => useFeed(true, "all", { fetchFn, key: null, now }),
    {
      wrapper,
    },
  );
  await waitFor(() => expect(hook.result.current.shown.kind).toBe("ready"));
  return {
    feed: hook.result,
    unmount: hook.unmount,
    refreshIfOld: () => act(async () => hook.result.current.refreshIfOld(atTop)),
  };
}

/** The first page at once; the ones after it when `answer` says. */
function thenHeld() {
  const first = answers(FIRST);
  const { fetchFn: later, answer } = held();
  const fetchFn = jest.fn((url: string, init?: RequestInit) =>
    first.mock.calls.length === 0 ? first(url, init) : later(url, init),
  );
  return { fetchFn, answer };
}

test("15 minutes old, the page is read again with no sign of it; before, it is not", async () => {
  const { fetchFn, answer } = thenHeld();
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  clock += FEED_OLD_MS - 1;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(1);
  clock += 1;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(fetchFn).toHaveBeenLastCalledWith(`${API}/feed?filter=all`, expect.anything());
  expect(feed.current.refreshing).toBe(false);
  expect(feed.current.shown).toMatchObject({ kind: "ready", posts: page.posts });
  // One on its way is enough.
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
  await act(async () => answer(200, NEWER));
  expect(feed.current.shown).toMatchObject({ kind: "ready", posts: NEWER.posts });
  // Read now, it is new again.
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("one that does not come leaves everything as it was, and the next asks again", async () => {
  const fetchFn = answers(FIRST, offline(), READ_SINCE);
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  const before = feed.current.shown;
  clock += FEED_OLD_MS;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(feed.current.shown).toBe(before);
  expect(feed.current.refreshing).toBe(false);
  await refreshIfOld();
  expect(feed.current.shown).toMatchObject({ kind: "ready", posts: NEWER.posts });
});

test("further down nothing is asked, and a page come once somebody is there is let go", async () => {
  const { fetchFn, answer } = thenHeld();
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  const before = feed.current.shown;
  clock += FEED_OLD_MS;
  top = false;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(1);
  top = true;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
  top = false;
  await act(async () => answer(200, NEWER));
  expect(feed.current.shown).toBe(before);
  // Back at the top it is still old.
  top = true;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(3);
});

test("a pull on its way is not asked twice, and its wheel stays", async () => {
  const { fetchFn, answer } = thenHeld();
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  clock += FEED_OLD_MS;
  await act(async () => feed.current.refresh());
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(feed.current.refreshing).toBe(true);
  await act(async () => answer(200, NEWER));
  expect(feed.current.refreshing).toBe(false);
  expect(feed.current.shown).toMatchObject({ posts: NEWER.posts });
});

test("a pull while it reads by itself shows its wheel, and has the last word", async () => {
  const { fetchFn, answer } = thenHeld();
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  clock += FEED_OLD_MS;
  await refreshIfOld();
  await act(async () => feed.current.refresh());
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(feed.current.refreshing).toBe(true);
  // Pulled, it is for the person: wherever the list is when it comes.
  top = false;
  await act(async () => answer(200, NEWER));
  expect(feed.current.refreshing).toBe(false);
  expect(feed.current.shown).toMatchObject({ posts: NEWER.posts });
});

test("a drawing published after the page was asked makes it old, however new", async () => {
  tellDrawingsPublished();
  const fetchFn = answers(FIRST, READ_SINCE);
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(1);
  tellDrawingsPublished();
  await refreshIfOld();
  expect(feed.current.shown).toMatchObject({ posts: NEWER.posts });
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("the page kept on the phone from before is old", async () => {
  const { unmount } = await openFeed(answers(FIRST));
  await unmount();
  reopenFeed();
  const fetchFn = answers(offline(), READ_SINCE);
  const { feed, refreshIfOld } = await openFeed(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await act(async () => {});
  expect(feed.current.shown).toMatchObject({ saved: true, posts: page.posts });
  await refreshIfOld();
  expect(feed.current.shown).toMatchObject({ posts: NEWER.posts });
});

test("the phone's clock set back: nobody knows how old it is, and it is read again", async () => {
  const fetchFn = answers(FIRST, READ_SINCE);
  const { refreshIfOld } = await openFeed(fetchFn);
  clock -= 60 * 60_000;
  await refreshIfOld();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

/**
 * The key of one's own workout for the share page opened from the Feed
 * (TASK-669 part A2b, ADR-0487): found among the account's own posts by the
 * post's id, with one request, and only when the page shows the workout's
 * card and has no key of its own.
 */
import type { MyDrawing, Session } from "@shaperoute/shared-types";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import type { AccountState } from "../account/useAccount";
import type { PostRun } from "../share/postRun";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { useGymShareKey } from "./useGymShareKey";

const fetchSpy = jest.spyOn(globalThis, "fetch");

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };

/** The workout's post among the account's, and another post of it. */
const MINE = myDrawing as MyDrawing;
const OTHER: MyDrawing = {
  ...MINE,
  key: "another-key",
  id: "11111111-2222-4333-8444-555555555555",
};

type Run = Pick<PostRun, "key" | "drawingId">;

/** The page as «Share» in the Feed opens it: the post's id, no key. */
const FROM_FEED: Run = { key: null, drawingId: MINE.id ?? "" };

function door(state: AccountState, apiUrl: string | null): FollowsDoor {
  return {
    apiUrl,
    account: { state, sessionEnded: () => {} },
    openProfile: () => {},
  };
}

function keyOf(
  run: Run,
  more: { card?: boolean; state?: AccountState; apiUrl?: string | null } = {},
) {
  const value = door(
    more.state ?? SIGNED_IN,
    more.apiUrl === undefined ? "http://api" : more.apiUrl,
  );
  return renderHook(
    (props: { run: Run; card: boolean }) => useGymShareKey(props.run, props.card),
    {
      initialProps: { run, card: more.card ?? true },
      wrapper: ({ children }: { children: ReactNode }) => (
        <FollowsContext.Provider value={value}>{children}</FollowsContext.Provider>
      ),
    },
  );
}

/** The API answers the account's posts with these. */
function answer(drawings: MyDrawing[]) {
  fetchSpy.mockImplementation(async () => Response.json({ drawings }));
}

/** The requests made, as «METHOD address». */
function asked(): string[] {
  return fetchSpy.mock.calls.map(
    ([address, init]) => `${init?.method ?? "GET"} ${String(address)}`,
  );
}

beforeEach(() => {
  fetchSpy.mockReset();
  answer([OTHER, MINE]);
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("a page that has its key gives it, and asks nothing", async () => {
  const { result } = await keyOf({ key: "key12345", drawingId: MINE.id ?? "" });
  await act(async () => {});
  expect(result.current).toBe("key12345");
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("from the Feed, the key of one's own post is found by the post's id", async () => {
  let answerPosts: (response: Response) => void = () => {};
  fetchSpy.mockReturnValue(
    new Promise<Response>((resolve) => {
      answerPosts = resolve;
    }),
  );
  const { result } = await keyOf(FROM_FEED);
  // Nothing waits for it: no key until the answer comes.
  expect(result.current).toBeNull();
  await act(async () => {
    answerPosts(Response.json({ drawings: [OTHER, MINE] }));
  });
  expect(result.current).toBe(MINE.key);
  // The account's own posts, asked as the account: one request.
  expect(asked()).toEqual(["GET http://api/me/drawings"]);
  const headers = new Headers(fetchSpy.mock.calls[0]?.[1]?.headers);
  expect(headers.get("Authorization")).toBe(`Bearer ${(session as Session).token}`);
});

test("it is asked once, however many times the page is drawn again", async () => {
  const { result, rerender } = await keyOf(FROM_FEED);
  await act(async () => {});
  expect(result.current).toBe(MINE.key);
  for (let again = 0; again < 3; again += 1) {
    // The same page, its run made anew as a parent may hand it over.
    await rerender({ run: { ...FROM_FEED }, card: true });
    await act(async () => {});
  }
  expect(result.current).toBe(MINE.key);
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("without the card nothing is asked: the switch off, another sport, another member's post", async () => {
  const { result } = await keyOf(FROM_FEED, { card: false });
  await act(async () => {});
  expect(result.current).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("a workout not saved yet has no post to look for", async () => {
  const { result } = await keyOf({ key: null });
  await act(async () => {});
  expect(result.current).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("with nobody signed in, or no API, nothing is asked", async () => {
  const signedOut = await keyOf(FROM_FEED, { state: SIGNED_OUT });
  const noApi = await keyOf(FROM_FEED, { apiUrl: null });
  await act(async () => {});
  expect(signedOut.result.current).toBeNull();
  expect(noApi.result.current).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("a post that is not among the account's leaves the page without a key", async () => {
  answer([OTHER]);
  const { result } = await keyOf(FROM_FEED);
  await act(async () => {});
  expect(result.current).toBeNull();
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test.each([
  ["an error of the API", async () => Response.json({}, { status: 500 })],
  ["an answer that does not read", async () => Response.json({ drawings: "none" })],
  [
    "no network",
    async () => {
      throw new Error("offline");
    },
  ],
])("%s leaves the page without a key, and is not asked again", async (_name, reply) => {
  fetchSpy.mockImplementation(reply);
  const { result, rerender } = await keyOf(FROM_FEED);
  await act(async () => {});
  expect(result.current).toBeNull();
  await rerender({ run: { ...FROM_FEED }, card: true });
  await act(async () => {});
  expect(result.current).toBeNull();
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("an answer that comes once the page is closed changes nothing", async () => {
  let answerPosts: (response: Response) => void = () => {};
  fetchSpy.mockReturnValue(
    new Promise<Response>((resolve) => {
      answerPosts = resolve;
    }),
  );
  const { result, unmount } = await keyOf(FROM_FEED);
  await unmount();
  await act(async () => {
    answerPosts(Response.json({ drawings: [MINE] }));
  });
  expect(result.current).toBeNull();
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("the key found is one post's: another post starts without it", async () => {
  const { result, rerender } = await keyOf(FROM_FEED);
  await act(async () => {});
  expect(result.current).toBe(MINE.key);
  fetchSpy.mockImplementation(async () => Response.json({ drawings: [] }));
  await rerender({ run: { key: null, drawingId: OTHER.id ?? "" }, card: true });
  expect(result.current).toBeNull();
  await act(async () => {});
  expect(result.current).toBeNull();
});

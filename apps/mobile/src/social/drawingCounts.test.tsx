/**
 * What the copies of a drawing on the screen share (TASK-679): its card in
 * «Feed» and its page over the list. A reaction or a comment left on one is on
 * the other at once, still there when the page is opened again, and never
 * taken away by a page of the Feed asked before it.
 */
import threads from "@shaperoute/shared-types/fixtures/comment-threads.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import reactions from "@shaperoute/shared-types/fixtures/reactions.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Comment,
  CommentsPage,
  FeedPost,
  ReactionResult,
  ReactionsSummary,
} from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Text } from "react-native";

import type { Account } from "../account/useAccount";
import type { AccountOutcome } from "../api/accounts";
import { reactionNotSaved } from "../api/reactions";
import { CommentsContext, type CommentsDoor } from "./commentsDoor";
import {
  feedRead,
  MOST_KEPT,
  nextTurn,
  reactionsRead,
  startChange,
  useReactionsNow,
} from "./drawingCounts";
import { ReactionsContext, type ReactionsDoor, useReactionsOf } from "./reactionsDoor";
import { useDrawingComments } from "./useDrawingComments";
import { type KnownReactions, useDrawingReactions } from "./useDrawingReactions";

const [POST] = feed.posts as FeedPost[];
const DRAWING = POST.id;
const OFFLINE = { kind: "unreachable", url: "http://api" } as const;

function ok<T>(value: T): AccountOutcome<T> {
  return { kind: "ok", value };
}

/** What a page of the Feed, asked at the turn `at`, says of the drawing. */
async function feedSays(
  door: ReactionsDoor | CommentsDoor,
  said: Pick<FeedPost, "reactions" | "comments">,
  at: number,
) {
  // One door is enough: the other has nothing of the drawing.
  await act(async () =>
    feedRead(door as ReactionsDoor, door as CommentsDoor, [{ ...POST, ...said }], at),
  );
}

describe("the reactions", () => {
  /** fire 3, super_like 2, clap 1, wow 1; mine: fire. */
  const SUMMARY = reactions as ReactionsSummary;
  /** What the page of the Feed said before anything was left. */
  const KNOWN: KnownReactions = { total: 5, mine: null };
  /** What the API counts once a clap is left: others came meanwhile. */
  const CLAPPED: ReactionResult = {
    reactions: { ...SUMMARY, total: 9, mine: "clap" },
    comment: null,
  };

  /** A door that reads `SUMMARY`, and answers a change when it is told to. */
  function reactionsDoor() {
    let give: (outcome: AccountOutcome<ReactionResult>) => void = () => {};
    const door = {
      of: jest.fn(async () => ok(SUMMARY)),
      leave: jest.fn(
        () =>
          new Promise<AccountOutcome<ReactionResult>>((resolve) => {
            give = resolve;
          }),
      ),
      remove: jest.fn(async () => null),
    } satisfies ReactionsDoor;
    const answer = (outcome: AccountOutcome<ReactionResult>) =>
      act(async () => give(outcome));
    return { door, answer };
  }

  /** One copy of the drawing on the screen, told `known` by the Feed. */
  async function copyOf(door: ReactionsDoor, known?: KnownReactions) {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ReactionsContext.Provider value={door}>{children}</ReactionsContext.Provider>
    );
    return renderHook(() => useDrawingReactions(DRAWING, known), { wrapper });
  }
  type Copy = Awaited<ReturnType<typeof copyOf>>;

  const clap = (copy: Copy) => act(async () => copy.result.current.choose("clap"));

  test("one left on the page is on the card at once, then as the API counts it, and still there when the page opens again", async () => {
    const { door, answer } = reactionsDoor();
    const card = await copyOf(door, KNOWN);
    const page = await copyOf(door, KNOWN);
    await clap(page);
    expect(page.result.current).toMatchObject({ total: 6, mine: "clap" });
    expect(card.result.current).toMatchObject({ total: 6, mine: "clap" });
    await answer(ok(CLAPPED));
    expect(card.result.current).toMatchObject({ total: 9, mine: "clap" });
    await page.unmount();
    const again = await copyOf(door, KNOWN);
    expect(again.result.current).toMatchObject({ total: 9, mine: "clap" });
    // The page of the Feed told both: neither asked.
    expect(door.of).not.toHaveBeenCalled();
  });

  test.each([
    ["told by the Feed", KNOWN, KNOWN],
    ["read from the API", undefined, { total: SUMMARY.total, mine: SUMMARY.mine }],
  ])(
    "one refused goes back in every copy, %s; only where it was left says why",
    async (_, known, before) => {
      const { door, answer } = reactionsDoor();
      const card = await copyOf(door, known);
      const page = await copyOf(door, known);
      await waitFor(() => expect(card.result.current).toMatchObject(before));
      await clap(page);
      expect(card.result.current.mine).toBe("clap");
      await answer(OFFLINE);
      expect(page.result.current).toMatchObject({
        ...before,
        problem: reactionNotSaved(),
      });
      expect(card.result.current).toMatchObject({ ...before, problem: null });
    },
  );

  test("the page closed before the API answers: the card has the answer", async () => {
    const { door, answer } = reactionsDoor();
    const card = await copyOf(door, KNOWN);
    const page = await copyOf(door, KNOWN);
    await clap(page);
    await page.unmount();
    await answer(ok(CLAPPED));
    expect(card.result.current).toMatchObject({ total: 9, mine: "clap" });
  });

  test("one change at a time for a drawing, whichever copy asks", async () => {
    const { door, answer } = reactionsDoor();
    const card = await copyOf(door, KNOWN);
    const page = await copyOf(door, KNOWN);
    await clap(page);
    await act(async () => card.result.current.choose("fire"));
    expect(door.leave).toHaveBeenCalledTimes(1);
    await answer(ok(CLAPPED));
    await act(async () => card.result.current.choose("fire"));
    expect(door.leave).toHaveBeenCalledTimes(2);
  });

  test("a page of the Feed asked before the answer does not take it away, however late it comes; one asked after wins", async () => {
    const { door, answer } = reactionsDoor();
    const card = await copyOf(door, KNOWN);
    const before = nextTurn();
    await clap(card);
    const meanwhile = nextTurn();
    await answer(ok(CLAPPED));
    await feedSays(door, { reactions: { total: 5, mine: null } }, before);
    await feedSays(door, { reactions: { total: 5, mine: null } }, meanwhile);
    expect(card.result.current).toMatchObject({ total: 9, mine: "clap" });
    // Taken away from another phone, and read since.
    await feedSays(door, { reactions: { total: 8, mine: null } }, nextTurn());
    expect(card.result.current).toMatchObject({ total: 8, mine: null });
    expect(card.result.current.counts.clap).toBe(SUMMARY.counts.clap - 1);
    // The older page again, after the newer: nothing.
    await feedSays(door, { reactions: { total: 5, mine: "clap" } }, meanwhile);
    expect(card.result.current).toMatchObject({ total: 8, mine: null });
  });

  test("a page of the Feed come while a change is on its way waits under it, and shows if it is refused", async () => {
    const { door, answer } = reactionsDoor();
    const card = await copyOf(door);
    await waitFor(() => expect(card.result.current.total).toBe(7));
    await clap(card);
    await feedSays(door, { reactions: { total: 20, mine: "fire" } }, nextTurn());
    expect(card.result.current).toMatchObject({ total: 7, mine: "clap" });
    await answer(OFFLINE);
    expect(card.result.current).toMatchObject({ total: 20, mine: "fire" });
  });

  test("another account, or another API, knows nothing of what the one before left", async () => {
    const fetchFn = jest.fn(async () => Response.json(CLAPPED));
    const options = { fetchFn: fetchFn as unknown as typeof fetch, key: null };
    const sessionEnded = jest.fn();
    function Drawing() {
      const { total, mine, choose } = useDrawingReactions(DRAWING, KNOWN);
      return <Text onPress={() => choose("clap")}>{`${total} ${mine}`}</Text>;
    }
    function Signed({ token, url }: { token: string; url: string }) {
      const account = {
        state: { status: "signedIn", session: { ...session, token } },
        sessionEnded,
      } as unknown as Account;
      const door = useReactionsOf(url, account, options);
      return (
        <ReactionsContext.Provider value={door}>
          <Drawing />
        </ReactionsContext.Provider>
      );
    }
    const { rerender } = await render(<Signed token="ada" url="http://api" />);
    await fireEvent.press(screen.getByText("5 null"));
    expect(await screen.findByText("9 clap")).toBeOnTheScreen();
    await rerender(<Signed token="ben" url="http://api" />);
    expect(screen.getByText("5 null")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("5 null"));
    expect(await screen.findByText("9 clap")).toBeOnTheScreen();
    await rerender(<Signed token="ben" url="http://other" />);
    expect(screen.getByText("5 null")).toBeOnTheScreen();
  });

  test("only the last drawings are kept, and never without the change on its way", async () => {
    const { door } = reactionsDoor();
    const oldest = await renderHook(() => useReactionsNow(door, "oldest"));
    const changing = await renderHook(() => useReactionsNow(door, "changing"));
    const newest = await renderHook(() => useReactionsNow(door, "newest"));
    await act(async () => {
      reactionsRead(door, "oldest", SUMMARY, nextTurn());
      startChange(door, "changing", SUMMARY);
    });
    expect(oldest.result.current).toBe(SUMMARY);
    await act(async () => {
      for (let i = 0; i < MOST_KEPT; i += 1) {
        reactionsRead(door, `drawing-${i}`, SUMMARY, nextTurn());
      }
      reactionsRead(door, "newest", SUMMARY, nextTurn());
    });
    expect(oldest.result.current).toBeNull();
    expect(changing.result.current).toBe(SUMMARY);
    expect(newest.result.current).toBe(SUMMARY);
  });
});

describe("the comments", () => {
  /** A comment with three replies, two of them here: four in all. */
  const PAGE = threads as CommentsPage;
  const [TOP] = PAGE.comments;
  const MINE: Comment = {
    ...TOP,
    id: "mine",
    text: "Me too",
    created_at: "2026-10-03T10:00:00Z",
    reply_count: 0,
    replies: [],
  };

  /** A door that reads each of `pages` in turn, then has no network. */
  function commentsDoor(...pages: CommentsPage[]) {
    return {
      pageOf: jest.fn(async (): Promise<AccountOutcome<CommentsPage>> => {
        const page = pages.shift();
        return page === undefined ? OFFLINE : ok(page);
      }),
      write: jest.fn(async () => ok(MINE)),
      remove: jest.fn(async () => ok(null)),
      photoOf: jest.fn(async () => null),
    } satisfies CommentsDoor;
  }

  /** One copy of the drawing: `wait`, its card, which asks for nothing. */
  async function copyOf(door: CommentsDoor, wait = false) {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CommentsContext.Provider value={door}>{children}</CommentsContext.Provider>
    );
    return renderHook(() => useDrawingComments(DRAWING, wait), { wrapper });
  }

  test("one written on the page counts on the card, and one deleted there goes with its replies", async () => {
    const door = commentsDoor(PAGE);
    const card = await copyOf(door, true);
    expect(card.result.current.status).toBe("loading");
    const page = await copyOf(door);
    await waitFor(() => expect(page.result.current.status).toBe("ready"));
    expect(card.result.current).toMatchObject({ status: "ready", total: 4 });
    await act(async () => {
      await page.result.current.send("Me too");
    });
    expect(page.result.current.total).toBe(5);
    expect(card.result.current.total).toBe(5);
    await act(async () => page.result.current.remove(TOP.id));
    expect(page.result.current.comments).toEqual([MINE]);
    expect(page.result.current.total).toBe(1);
    expect(card.result.current.total).toBe(1);
    // The list was right all along: read once.
    expect(door.pageOf).toHaveBeenCalledTimes(1);
  });

  test("a page of the Feed asked before one was written does not take it away; one asked after wins", async () => {
    const door = commentsDoor(PAGE);
    const card = await copyOf(door, true);
    const page = await copyOf(door);
    await waitFor(() => expect(page.result.current.status).toBe("ready"));
    const before = nextTurn();
    await act(async () => {
      await page.result.current.send("Me too");
    });
    await page.unmount();
    await feedSays(door, { comments: 4 }, before);
    expect(card.result.current.total).toBe(5);
    await feedSays(door, { comments: 12 }, nextTurn());
    expect(card.result.current.total).toBe(12);
    await feedSays(door, { comments: 4 }, before);
    expect(card.result.current.total).toBe(12);
  });

  test("a list already read is read again once another copy moves the count, and stays when it does not come", async () => {
    const door = commentsDoor(PAGE, PAGE, {
      ...PAGE,
      comments: [TOP, MINE],
      total: 5,
    });
    const card = await copyOf(door);
    await waitFor(() => expect(card.result.current.status).toBe("ready"));
    const page = await copyOf(door);
    await waitFor(() => expect(page.result.current.status).toBe("ready"));
    await act(async () => {
      await page.result.current.send("Me too");
    });
    await waitFor(() => expect(card.result.current.comments).toEqual([TOP, MINE]));
    expect(card.result.current.total).toBe(5);
    expect(door.pageOf).toHaveBeenCalledTimes(3);
    // Without a network the number moves, and the list stays as it was.
    await act(async () => page.result.current.remove(MINE.id));
    expect(door.pageOf).toHaveBeenCalledTimes(4);
    expect(card.result.current).toMatchObject({
      status: "ready",
      total: 4,
      problem: null,
      sendProblem: null,
    });
    expect(card.result.current.comments).toEqual([TOP, MINE]);
  });
});

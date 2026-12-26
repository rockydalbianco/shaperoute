import threads from "@shaperoute/shared-types/fixtures/comment-threads.json";
import comments from "@shaperoute/shared-types/fixtures/comments.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Comment,
  CommentReactions,
  CommentsPage,
  Person,
  Session,
} from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Alert, type AlertButton, Platform } from "react-native";

import type { AccountState } from "../account/useAccount";
import type { AccountOutcome } from "../api/accounts";
import { blockMember, report } from "../api/moderation";
import { resetAsked } from "../ui/askChoices";
import { ChoicesHost } from "../ui/ChoicesHost";
import { forgetBlocked, markBlocked, useBlockedNow } from "./blockedNow";
import { CommentsContext, type CommentsDoor } from "./commentsDoor";
import { DrawingComments } from "./DrawingComments";
import { FollowsContext } from "./followsDoor";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../api/moderation", () => ({
  ...jest.requireActual("../api/moderation"),
  report: jest.fn(),
  blockMember: jest.fn(),
}));

const DRAWING = "3f9d2c71-8a4b-4e06-b5d1-c27e9a40f815";
const [FROM_OTHER, FROM_OWNER] = comments.comments as Comment[];
const OLDER: Comment = {
  ...FROM_OTHER,
  id: "older",
  text: "The third one, on the next page",
};

function page(
  list: Comment[],
  next: string | null = null,
): AccountOutcome<CommentsPage> {
  return { kind: "ok", value: { comments: list, next, total: list.length } };
}

/** A door whose pages are `pages`, in order, and whose writes answer `written`. */
function door(
  pages: AccountOutcome<CommentsPage>[],
  written: AccountOutcome<Comment>[] = [],
) {
  const value: CommentsDoor = {
    pageOf: jest.fn(async () => pages.shift() ?? null),
    write: jest.fn(async () => written.shift() ?? null),
    remove: jest.fn(async () => ({ kind: "ok", value: null }) as const),
    photoOf: jest.fn(async () => null),
  };
  return value;
}

async function show(value: CommentsDoor) {
  await render(
    <CommentsContext.Provider value={value}>
      <DrawingComments drawingId={DRAWING} />
    </CommentsContext.Provider>,
  );
}

async function opened(value: CommentsDoor, label: string) {
  await show(value);
  await fireEvent.press(await screen.findByRole("button", { name: label }));
}

test("nobody signed in, or an API without comments: no button", async () => {
  await show(door([]));
  await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  await show(
    door([
      {
        kind: "api_error",
        code: "http_error",
        message: "Not Found",
        suggested_distance_m: null,
        retryAfterS: null,
      },
    ]),
  );
  await waitFor(() => expect(screen.queryByText("Comments")).toBeNull());
});

test("the button says how many; the sheet shows them, the oldest first", async () => {
  const value = door([
    { kind: "ok", value: { comments: [FROM_OTHER, FROM_OWNER], next: "c", total: 3 } },
    page([OLDER]),
  ]);
  await opened(value, "3 comments");
  expect(value.pageOf).toHaveBeenCalledWith(DRAWING, null);
  expect(screen.getByText(FROM_OTHER.text)).toBeOnTheScreen();
  expect(screen.getByText(FROM_OWNER.text)).toBeOnTheScreen();
  expect(screen.getAllByText(/other_runner/).length).toBeGreaterThan(0);
  expect(value.photoOf).toHaveBeenCalledWith(FROM_OTHER.author.public_id);
  await fireEvent.press(screen.getByRole("button", { name: "Show more comments" }));
  expect(await screen.findByText(OLDER.text)).toBeOnTheScreen();
  expect(value.pageOf).toHaveBeenLastCalledWith(DRAWING, "c");
  expect(screen.queryByRole("button", { name: "Show more comments" })).toBeNull();
});

test("no comments yet: an invitation to write the first", async () => {
  await opened(door([page([])]), "Write a comment");
  expect(screen.getByText("No comments yet. Be the first.")).toBeOnTheScreen();
});

test("a comment written goes at the end, and the field empties", async () => {
  const mine: Comment = { ...FROM_OTHER, id: "mine", text: "Great score!" };
  const value = door([page([FROM_OTHER])], [{ kind: "ok", value: mine }]);
  await opened(value, "1 comment");
  const post = screen.getByRole("button", { name: "Post" });
  // Nothing written, nothing to post.
  expect(post).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText("Comment"), "  Great score!  ");
  await fireEvent.press(screen.getByRole("button", { name: "Post" }));
  expect(value.write).toHaveBeenCalledWith(DRAWING, "  Great score!  ");
  expect(await screen.findByText("Great score!")).toBeOnTheScreen();
  expect(screen.getByLabelText("Comment").props.value).toBe("");
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(screen.getByRole("button", { name: "2 comments" })).toBeOnTheScreen();
});

test("too long: the count turns, and «Post» waits", async () => {
  await opened(door([page([])]), "Write a comment");
  await fireEvent.changeText(screen.getByLabelText("Comment"), "x".repeat(460));
  expect(screen.getByText("460/500")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText("Comment"), "x".repeat(501));
  expect(screen.getByText("501/500")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Post" })).toBeDisabled();
});

test("a comment the API refuses says why, and the words stay", async () => {
  const value = door(
    [page([])],
    [
      {
        kind: "api_error",
        code: "too_many_requests",
        message: "Too many comments in a minute: wait a moment and try again.",
        suggested_distance_m: null,
        retryAfterS: 40,
      },
    ],
  );
  await opened(value, "Write a comment");
  await fireEvent.changeText(screen.getByLabelText("Comment"), "One more");
  await fireEvent.press(screen.getByRole("button", { name: "Post" }));
  expect(
    await screen.findByText(
      "Too many comments in a minute. Wait a moment and try again.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Comment").props.value).toBe("One more");
});

test("a negative comment is refused with an alert, and the words stay", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const value = door(
    [page([])],
    [
      {
        kind: "api_error",
        code: "comment_rejected",
        message: "You can't write negative comments in this app. Try another app.",
        suggested_distance_m: null,
        reason: "negative",
        retryAfterS: null,
      },
    ],
  );
  await opened(value, "Write a comment");
  await fireEvent.changeText(screen.getByLabelText("Comment"), "What an ugly route");
  await fireEvent.press(screen.getByRole("button", { name: "Post" }));
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      "You can't write negative comments in this app. Try another app.",
    ),
  );
  expect(screen.getByLabelText("Comment").props.value).toBe("What an ugly route");
  expect(screen.getByText("No comments yet. Be the first.")).toBeOnTheScreen();
  alert.mockRestore();
});

test("a comment of one's own is held to delete it; another's is not", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const value = door([page([FROM_OTHER, FROM_OWNER])]);
  await opened(value, "2 comments");
  // FROM_OWNER is not deletable for who asks.
  await fireEvent(screen.getByText(FROM_OWNER.text), "longPress");
  expect(alert).not.toHaveBeenCalled();
  await fireEvent(screen.getByText(FROM_OTHER.text), "longPress");
  expect(alert).toHaveBeenCalledWith(
    "Delete this comment?",
    undefined,
    expect.any(Array),
  );
  const buttons = alert.mock.calls[0][2] ?? [];
  buttons.find((b) => b.text === "Delete")?.onPress?.();
  expect(value.remove).toHaveBeenCalledWith(FROM_OTHER.id);
  await waitFor(() => expect(screen.queryByText(FROM_OTHER.text)).toBeNull());
  alert.mockRestore();
});

test("a comment is plain text: a link or a tag is shown as written", async () => {
  const html: Comment = {
    ...FROM_OTHER,
    text: '<a href="https://example.com">look</a> & <b>bold</b>',
  };
  await opened(door([page([html])]), "1 comment");
  expect(screen.getByText(html.text)).toBeOnTheScreen();
});

// «Report» and «Block» on another's comment (TASK-275, ADR-0228). The
// session is Ada_runs's, the author of FROM_OWNER; other_runner wrote
// FROM_OTHER, which Ada may delete (her drawing).
const URL = "http://api";
const ME = session as Session;
const signedIn: AccountState = { status: "signedIn", session: ME };
const OTHERS: Comment = { ...FROM_OTHER, id: "others", deletable: false };
const MINE: Comment = { ...FROM_OWNER, deletable: true };
const OK = { kind: "ok", value: null } as const;

async function openedSignedIn(
  value: CommentsDoor,
  label: string,
  {
    sessionEnded = jest.fn(),
    beside = null,
    openProfile = jest.fn(),
  }: {
    sessionEnded?: () => void;
    beside?: ReactNode;
    openProfile?: (person: Person) => void;
  } = {},
) {
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: URL,
        account: { state: signedIn, sessionEnded },
        openProfile,
      }}
    >
      <CommentsContext.Provider value={value}>
        <DrawingComments drawingId={DRAWING} />
        {beside}
      </CommentsContext.Provider>
    </FollowsContext.Provider>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: label }));
}

/** The alerts shown, and a way to tap a button of the last one titled so. */
function alerts() {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const titled = (title: string) =>
    alert.mock.calls.filter(([shown]) => shown === title).at(-1);
  return {
    alert,
    buttons: (title: string) =>
      ((titled(title)?.[2] ?? []) as AlertButton[]).map((button) => button.text),
    tap: async (title: string, text: string) => {
      const button = ((titled(title)?.[2] ?? []) as AlertButton[]).find(
        (shown) => shown.text === text,
      );
      await act(async () => button?.onPress?.());
    },
  };
}

beforeEach(() => {
  forgetBlocked();
  jest.mocked(report).mockReset();
  jest.mocked(blockMember).mockReset();
});

test("another's comment is held to report it: the reasons, then thanks", async () => {
  const { alert, buttons, tap } = alerts();
  jest.mocked(report).mockResolvedValue(OK);
  await openedSignedIn(door([page([OTHERS])]), "1 comment");
  await fireEvent(screen.getByText(OTHERS.text), "longPress");
  expect(buttons("Report or block")).toEqual([
    "Report",
    "Block other_runner",
    "Cancel",
  ]);
  await tap("Report or block", "Report");
  expect(buttons("Why are you reporting this?")).toEqual([
    "Spam",
    "Offensive or hateful",
    "Harassment or bullying",
    "Nudity or sexual content",
    "Something else",
    "Cancel",
  ]);
  await tap("Why are you reporting this?", "Offensive or hateful");
  expect(report).toHaveBeenCalledWith(URL, ME.token, "comment", OTHERS.id, "offensive");
  // Said in the island over the sheet, not in an alert (TASK-388).
  expect(
    await screen.findByText("Thanks for telling us. We will look at it."),
  ).toBeOnTheScreen();
  expect(alert).not.toHaveBeenCalledWith("Thanks for telling us. We will look at it.");
  // Reported, the comment stays: whoever runs the app looks at it.
  expect(screen.getByText(OTHERS.text)).toBeOnTheScreen();
  alert.mockRestore();
});

test("another's comment is held to block its author: asked first, then gone", async () => {
  const { alert, buttons, tap } = alerts();
  jest.mocked(blockMember).mockResolvedValue(OK);
  const value = door([page([OTHERS, MINE]), page([MINE])]);
  let blocked = false;
  function Watch() {
    blocked = useBlockedNow(OTHERS.author.public_id);
    return null;
  }
  await openedSignedIn(value, "2 comments", { beside: <Watch /> });
  await fireEvent(screen.getByText(OTHERS.text), "longPress");
  await tap("Report or block", "Block other_runner");
  expect(buttons("Block other_runner?")).toEqual(["Cancel", "Block"]);
  expect(alert).toHaveBeenCalledWith(
    "Block other_runner?",
    "You will not see each other's drawings, comments, messages or profile, any follow between you ends, the tags between you are removed and your conversation is deleted. They are not told.",
    expect.any(Array),
  );
  expect(blockMember).not.toHaveBeenCalled();
  await tap("Block other_runner?", "Block");
  expect(blockMember).toHaveBeenCalledWith(URL, ME.token, OTHERS.author.public_id);
  // The page is asked again, without them, and «Feed» drops their cards.
  await waitFor(() => expect(screen.queryByText(OTHERS.text)).toBeNull());
  expect(value.pageOf).toHaveBeenCalledTimes(2);
  expect(screen.getByText(MINE.text)).toBeOnTheScreen();
  expect(blocked).toBe(true);
  alert.mockRestore();
});

test("under one's own drawing «Delete» is there too; one's own comment is only deleted", async () => {
  const { alert, buttons, tap } = alerts();
  const value = door([page([FROM_OTHER, MINE])]);
  await openedSignedIn(value, "2 comments");
  await fireEvent(screen.getByText(FROM_OTHER.text), "longPress");
  expect(buttons("Report or block")).toEqual([
    "Report",
    "Block other_runner",
    "Delete",
    "Cancel",
  ]);
  await tap("Report or block", "Delete");
  await tap("Delete this comment?", "Delete");
  expect(value.remove).toHaveBeenCalledWith(FROM_OTHER.id);
  await waitFor(() => expect(screen.queryByText(FROM_OTHER.text)).toBeNull());
  alert.mockClear();
  await fireEvent(screen.getByText(MINE.text), "longPress");
  expect(alert).toHaveBeenCalledTimes(1);
  expect(buttons("Delete this comment?")).toEqual(["Cancel", "Delete"]);
  expect(report).not.toHaveBeenCalled();
  alert.mockRestore();
});

test("VoiceOver offers the same choices as actions", async () => {
  const { alert, buttons } = alerts();
  await openedSignedIn(door([page([OTHERS, MINE])]), "2 comments");
  const others = screen.getByLabelText(/^other_runner, /);
  expect(others.props.accessibilityHint).toBe("Report or block");
  expect(
    others.props.accessibilityActions.map((a: { name: string }) => a.name),
  ).toEqual(["report", "block", "profile"]);
  await fireEvent(others, "accessibilityAction", {
    nativeEvent: { actionName: "report" },
  });
  expect(buttons("Why are you reporting this?")).toHaveLength(6);
  const mine = screen.getByLabelText(/^Ada_runs, /);
  expect(mine.props.accessibilityHint).toBe("Touch and hold to delete.");
  expect(mine.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual([
    "delete",
    "profile",
  ]);
  alert.mockRestore();
});

// The picture of who wrote a comment (TASK-338).
test("the picture of who wrote it opens their profile, and the sheet goes", async () => {
  const openProfile = jest.fn();
  await openedSignedIn(door([page([OTHERS, MINE])]), "2 comments", { openProfile });
  await fireEvent.press(screen.getByRole("button", { name: "other_runner's profile" }));
  expect(openProfile).toHaveBeenCalledWith({
    public_id: OTHERS.author.public_id,
    username: "other_runner",
    photo: null,
  });
  await waitFor(() => expect(screen.queryByText(OTHERS.text)).toBeNull());
  expect(screen.getByRole("button", { name: "2 comments" })).toBeOnTheScreen();
});

test("one's own picture opens one's own profile, as a tagged name does", async () => {
  const openProfile = jest.fn();
  await openedSignedIn(door([page([MINE])]), "1 comment", { openProfile });
  await fireEvent.press(screen.getByRole("button", { name: "Ada_runs's profile" }));
  expect(openProfile).toHaveBeenCalledWith(
    expect.objectContaining({ public_id: MINE.author.public_id }),
  );
});

test("VoiceOver opens the profile with an action of the row", async () => {
  const openProfile = jest.fn();
  await openedSignedIn(door([page([OTHERS])]), "1 comment", { openProfile });
  const others = screen.getByLabelText(/^other_runner, /);
  expect(others.props.accessibilityActions.at(-1)).toEqual({
    name: "profile",
    label: "other_runner's profile",
  });
  await fireEvent(others, "accessibilityAction", {
    nativeEvent: { actionName: "profile" },
  });
  expect(openProfile).toHaveBeenCalledWith(
    expect.objectContaining({ public_id: OTHERS.author.public_id }),
  );
});

test("a blocked author's picture opens nothing, as their card in «Feed»", async () => {
  const openProfile = jest.fn();
  await openedSignedIn(door([page([OTHERS])]), "1 comment", { openProfile });
  expect(
    screen.getByRole("button", { name: "other_runner's profile" }),
  ).toBeOnTheScreen();
  // Blocked elsewhere while the sheet is open: the page still has them.
  await act(async () => markBlocked(OTHERS.author.public_id));
  expect(screen.getByText(OTHERS.text)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "other_runner's profile" })).toBeNull();
  const others = screen.getByLabelText(/^other_runner, /);
  expect(
    others.props.accessibilityActions.map((a: { name: string }) => a.name),
  ).toEqual(["report", "block"]);
  await fireEvent(others, "accessibilityAction", {
    nativeEvent: { actionName: "profile" },
  });
  expect(openProfile).not.toHaveBeenCalled();
});

test("held, the picture still offers the comment's choices", async () => {
  const { alert, buttons } = alerts();
  const openProfile = jest.fn();
  await openedSignedIn(door([page([OTHERS])]), "1 comment", { openProfile });
  await fireEvent(
    screen.getByRole("button", { name: "other_runner's profile" }),
    "longPress",
  );
  expect(buttons("Report or block")).toEqual([
    "Report",
    "Block other_runner",
    "Cancel",
  ]);
  expect(openProfile).not.toHaveBeenCalled();
  alert.mockRestore();
});

test("a report or a block that fails says why, and an ended session ends", async () => {
  const { alert, tap } = alerts();
  const sessionEnded = jest.fn();
  jest.mocked(report).mockResolvedValue({
    kind: "api_error",
    code: "session_expired",
    message: "Your session has ended. Log in again.",
    suggested_distance_m: null,
    retryAfterS: null,
  });
  jest.mocked(blockMember).mockResolvedValue({ kind: "unreachable", url: URL });
  await openedSignedIn(door([page([OTHERS])]), "1 comment", { sessionEnded });
  await fireEvent(screen.getByText(OTHERS.text), "longPress");
  await tap("Report or block", "Report");
  await tap("Why are you reporting this?", "Spam");
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(ME.token));
  expect(screen.queryByText("Thanks for telling us. We will look at it.")).toBeNull();
  await fireEvent(screen.getByText(OTHERS.text), "longPress");
  await tap("Report or block", "Block other_runner");
  await tap("Block other_runner?", "Block");
  await waitFor(() =>
    expect(alert).toHaveBeenLastCalledWith(
      expect.stringContaining("No connection. Check the network and try again."),
    ),
  );
  expect(screen.getByText(OTHERS.text)).toBeOnTheScreen();
  alert.mockRestore();
});

test("comments that did not come can be asked again", async () => {
  const value = door([{ kind: "unreachable", url: "http://api" }, page([FROM_OTHER])]);
  await opened(value, "Comments");
  expect(
    screen.getByText("No connection. Try again when you are online."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(FROM_OTHER.text)).toBeOnTheScreen();
});

// TASK-454 part C (ADR-0377, the user's choices of 2026-11-11): replies one
// level deep under their comment, and the five reactions to each.
describe("replies and reactions to a comment", () => {
  const PAGE = threads as CommentsPage;
  /** By other_runner, three replies, two of them here; fire 3, wow 1, mine: fire. */
  const [TOP] = PAGE.comments;
  /** By Ada_runs; then by third_runner, who answers Ada_runs. */
  const [FIRST, SECOND] = TOP.replies ?? [];
  const THIRD: Comment = {
    ...FIRST,
    id: "third",
    text: "See you at the bridge",
    created_at: "2026-10-03T09:30:00Z",
  };

  type Answers = {
    written?: AccountOutcome<Comment>[];
    replies?: AccountOutcome<CommentsPage>[];
    reacted?: AccountOutcome<CommentReactions>[];
  };

  /** A door with the replies: one page of comments, then `answers`. */
  function threadsDoor({ written = [], replies = [], reacted = [] }: Answers = {}) {
    const more = {
      repliesOf: jest.fn(async () => replies.shift() ?? null),
      react: jest.fn(async () => reacted.shift() ?? null),
    };
    return { ...door([{ kind: "ok", value: PAGE }], written), threads: more };
  }

  const actionOf = (comment: Comment, what: "reply" | "react") =>
    screen.getByTestId(`comment-actions-${comment.id}-${what}`);

  test("the replies stand under their comment, and say who they answer", async () => {
    await opened(threadsDoor(), "4 comments");
    expect(screen.getByText(TOP.text)).toBeOnTheScreen();
    const under = screen.getByTestId(`comment-replies-${TOP.id}`);
    expect(under).toContainElement(screen.getByText(FIRST.text));
    expect(under).not.toContainElement(screen.getByText(TOP.text));
    // A reply to a reply: «@name» before its words, from the API's field.
    expect(under).toContainElement(screen.getByText("@Ada_runs "));
    expect(
      screen.getByLabelText(
        /^third_runner, .*: @Ada_runs Ten minutes\? I walked it\.$/,
      ),
    ).toBeOnTheScreen();
    // Two of the three came with the comment.
    expect(screen.getByRole("button", { name: "View 1 more reply" })).toBeOnTheScreen();
  });

  // TASK-497: the comment says where the picture of who wrote it is read.
  test("a comment that says where its picture is asks no profile", async () => {
    const pictureAt = jest.fn((path: string) => ({
      uri: `http://api${path}`,
      headers: { Authorization: "Bearer t" },
    }));
    const value = { ...threadsDoor(), pictureAt };
    await opened(value, "4 comments");
    expect(screen.getByText(FIRST.text)).toBeOnTheScreen();
    // An address: the picture from there. Null: the letter. Neither asks.
    expect(TOP.author.photo).toBeNull();
    const addresses = [FIRST, SECOND].map((reply) => reply.author.photo);
    expect(new Set(pictureAt.mock.calls.map(([path]) => path))).toEqual(
      new Set(addresses),
    );
    expect(
      screen.getAllByTestId("comment-author-photo").map((p) => p.props.source.uri),
    ).toEqual(addresses.map((address) => `http://api${address}`));
    expect(value.photoOf).not.toHaveBeenCalled();
  });

  test("«View more replies» brings the others, and goes", async () => {
    const value = threadsDoor({
      replies: [
        {
          kind: "ok",
          value: { comments: [FIRST, SECOND, THIRD], next: null, total: 3 },
        },
      ],
    });
    await opened(value, "4 comments");
    await fireEvent.press(screen.getByRole("button", { name: "View 1 more reply" }));
    expect(await screen.findByText(THIRD.text)).toBeOnTheScreen();
    expect(value.threads.repliesOf).toHaveBeenCalledWith(TOP.id, null);
    expect(screen.queryByRole("button", { name: /more repl/ })).toBeNull();
    expect(screen.getAllByText(FIRST.text)).toHaveLength(1);
  });

  test("«Reply» says who is answered over the field, and the words go under", async () => {
    const mine: Comment = {
      ...SECOND,
      id: "mine",
      text: "I ran it twice",
      created_at: "2026-10-03T10:00:00Z",
      mention: SECOND.author,
    };
    const value = threadsDoor({ written: [{ kind: "ok", value: mine }] });
    await opened(value, "4 comments");
    expect(screen.queryByTestId("comment-replying")).toBeNull();
    await fireEvent.press(actionOf(SECOND, "reply"));
    expect(screen.getByText("Replying to third_runner")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Comment"), "I ran it twice");
    await fireEvent.press(screen.getByRole("button", { name: "Post" }));
    expect(value.write).toHaveBeenCalledWith(DRAWING, "I ran it twice", SECOND.id);
    // One text with its «@name»: who is answered, then the words.
    const words = await screen.findByText("@third_runner I ran it twice");
    expect(screen.getByTestId(`comment-replies-${TOP.id}`)).toContainElement(words);
    expect(screen.getByText("@third_runner ")).toBeOnTheScreen();
    // The field is the drawing's again.
    expect(screen.queryByTestId("comment-replying")).toBeNull();
    expect(screen.getByLabelText("Comment").props.value).toBe("");
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "5 comments" })).toBeOnTheScreen();
  });

  test("the cross over the field gives the words back to the drawing", async () => {
    const mine: Comment = {
      ...TOP,
      id: "mine",
      text: "A new one",
      reply_count: 0,
      replies: [],
    };
    const value = threadsDoor({ written: [{ kind: "ok", value: mine }] });
    await opened(value, "4 comments");
    await fireEvent.press(actionOf(TOP, "reply"));
    expect(screen.getByText("Replying to other_runner")).toBeOnTheScreen();
    await fireEvent.press(
      within(screen.getByTestId("comment-replying")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(screen.queryByTestId("comment-replying")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Comment"), "A new one");
    await fireEvent.press(screen.getByRole("button", { name: "Post" }));
    expect(value.write).toHaveBeenCalledWith(DRAWING, "A new one");
  });

  test("a screen reader answers a comment from its actions", async () => {
    await opened(threadsDoor(), "4 comments");
    const row = screen.getByLabelText(/^Ada_runs, .*: About ten minutes/);
    expect(row.props.accessibilityActions).toContainEqual({
      name: "reply",
      label: "Reply",
    });
    await fireEvent(row, "accessibilityAction", {
      nativeEvent: { actionName: "reply" },
    });
    expect(screen.getByText("Replying to Ada_runs")).toBeOnTheScreen();
  });

  test("a reaction to a reply: one of the five, shown at once", async () => {
    const laughed: CommentReactions = {
      counts: { fire: 0, clap: 0, strong: 0, laugh: 3, wow: 0 },
      total: 3,
      mine: "laugh",
    };
    const value = threadsDoor({ reacted: [{ kind: "ok", value: laughed }] });
    await opened(value, "4 comments");
    // One's own on the comment and on the first reply; none on the second.
    expect(actionOf(TOP, "react")).toHaveProp(
      "accessibilityLabel",
      "Your reaction: Fire",
    );
    expect(actionOf(FIRST, "react")).toHaveProp(
      "accessibilityLabel",
      "Your reaction: Clap",
    );
    expect(actionOf(SECOND, "react")).toHaveProp("accessibilityLabel", "React");

    await fireEvent.press(actionOf(SECOND, "react"));
    expect(screen.queryByRole("button", { name: "MuW heart, super like" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Laugh" }));
    expect(value.threads.react).toHaveBeenCalledWith(SECOND.id, "laugh");
    await waitFor(() =>
      expect(actionOf(SECOND, "react")).toHaveProp(
        "accessibilityLabel",
        "Your reaction: Laugh",
      ),
    );
    expect(screen.getByTestId(`comment-actions-${SECOND.id}-summary`)).toHaveProp(
      "accessibilityLabel",
      "3 reactions",
    );
  });

  test("deleting the comment one is answering leaves the field to the drawing", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const value = threadsDoor();
    await opened(value, "4 comments");
    await fireEvent.press(actionOf(FIRST, "reply"));
    expect(screen.getByText("Replying to Ada_runs")).toBeOnTheScreen();
    // The comment above is one's own to delete: its replies go with it.
    await fireEvent(screen.getByLabelText(/^other_runner, /), "longPress");
    const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[];
    await act(async () => buttons.find((one) => one.text === "Delete")?.onPress?.());
    expect(value.remove).toHaveBeenCalledWith(TOP.id);
    await waitFor(() => expect(screen.queryByText(FIRST.text)).toBeNull());
    expect(screen.queryByTestId("comment-replying")).toBeNull();
    alert.mockRestore();
  });

  test("without the replies in the app's door, or in the API, the comments as before", async () => {
    // The app does not reach them (a door of before).
    await opened(door([{ kind: "ok", value: PAGE }]), "4 comments");
    expect(screen.getByText(TOP.text)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
    expect(screen.queryByRole("button", { name: /React|Your reaction/ })).toBeNull();
    expect(screen.queryByText(FIRST.text)).toBeNull();
  });

  test("an API from before the replies: no «Reply», no reactions", async () => {
    const value = { ...threadsDoor(), pageOf: jest.fn(async () => page([FROM_OTHER])) };
    await opened(value, "1 comment");
    expect(screen.getByText(FROM_OTHER.text)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
    expect(screen.queryByRole("button", { name: "React" })).toBeNull();
    expect(
      screen.getByLabelText(/^other_runner, /).props.accessibilityActions,
    ).not.toContainEqual({ name: "reply", label: "Reply" });
  });
});

// --- On Android the system's alert shows three buttons: the longer
// questions are the app's own window, with every choice (TASK-720) ---

describe("on Android", () => {
  const realOS = Platform.OS;
  const REASONS = [
    ["Spam", "spam"],
    ["Offensive or hateful", "offensive"],
    ["Harassment or bullying", "harassment"],
    ["Nudity or sexual content", "sexual"],
    ["Something else", "other"],
  ] as const;

  beforeEach(() => {
    Platform.OS = "android";
  });

  afterEach(async () => {
    await act(async () => resetAsked());
    Platform.OS = realOS;
    jest.restoreAllMocks();
  });

  async function held(comment: Comment, list: Comment[]) {
    await openedSignedIn(
      door([page(list)]),
      `${list.length} comment${list.length === 1 ? "" : "s"}`,
      {
        beside: <ChoicesHost />,
      },
    );
    await fireEvent(screen.getByText(comment.text), "longPress");
  }

  test("the reasons are all there, and the system's alert is not asked for them", async () => {
    const { alert, tap } = alerts();
    await held(OTHERS, [OTHERS]);
    // Three choices: still the system's alert.
    await tap("Report or block", "Report");
    expect(alert.mock.calls.map(([title]) => title)).toEqual(["Report or block"]);
    expect(
      screen.getByRole("header", { name: "Why are you reporting this?" }),
    ).toBeOnTheScreen();
    for (const [label] of REASONS) {
      expect(screen.getByRole("button", { name: label })).toBeOnTheScreen();
    }
    expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
  });

  test.each(REASONS)(
    "«%s» reports the comment for that reason",
    async (label, reason) => {
      const { tap } = alerts();
      jest.mocked(report).mockResolvedValue(OK);
      await held(OTHERS, [OTHERS]);
      await tap("Report or block", "Report");
      await fireEvent.press(screen.getByRole("button", { name: label }));
      expect(report).toHaveBeenCalledTimes(1);
      expect(report).toHaveBeenCalledWith(URL, ME.token, "comment", OTHERS.id, reason);
      expect(
        screen.queryByRole("header", { name: "Why are you reporting this?" }),
      ).toBeNull();
    },
  );

  test("«Cancel» among the reasons sends nothing", async () => {
    const { tap } = alerts();
    await held(OTHERS, [OTHERS]);
    await tap("Report or block", "Report");
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(report).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("header", { name: "Why are you reporting this?" }),
    ).toBeNull();
  });

  test("under one's own drawing the four choices are all there; «Delete» deletes", async () => {
    const { alert, tap } = alerts();
    const value = door([page([FROM_OTHER, MINE])]);
    await openedSignedIn(value, "2 comments", { beside: <ChoicesHost /> });
    await fireEvent(screen.getByText(FROM_OTHER.text), "longPress");
    expect(alert).not.toHaveBeenCalled();
    expect(screen.getByRole("header", { name: "Report or block" })).toBeOnTheScreen();
    for (const label of ["Report", "Block other_runner", "Delete", "Cancel"]) {
      expect(screen.getByRole("button", { name: label })).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    await tap("Delete this comment?", "Delete");
    expect(value.remove).toHaveBeenCalledWith(FROM_OTHER.id);
  });

  test("«Cancel» among the four does nothing", async () => {
    alerts();
    const value = door([page([FROM_OTHER, MINE])]);
    await openedSignedIn(value, "2 comments", { beside: <ChoicesHost /> });
    await fireEvent(screen.getByText(FROM_OTHER.text), "longPress");
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(value.remove).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
    expect(blockMember).not.toHaveBeenCalled();
    expect(screen.queryByRole("header", { name: "Report or block" })).toBeNull();
  });
});

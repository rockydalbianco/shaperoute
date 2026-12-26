/**
 * The same post twice on the screen, its card in «Feed» and its page over the
 * list (TASK-679): a reaction and a comment left on the page are on the card
 * behind it, and still on the page when it is opened again.
 */
import comments from "@shaperoute/shared-types/fixtures/comments.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import reactions from "@shaperoute/shared-types/fixtures/reactions.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Comment,
  CommentsPage,
  FeedPost,
  ReactionsSummary,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { CommentsContext, type CommentsDoor } from "../social/commentsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { ReactionsContext, type ReactionsDoor } from "../social/reactionsDoor";
import { shownPost } from "./feedPosts";
import { PostActions } from "./PostActions";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));

const [FIRST] = feed.posts as FeedPost[];
/** As the page of the Feed said it, before anything was left. */
const POST = shownPost({
  ...FIRST,
  reactions: { total: 5, mine: null },
  comments: 3,
});
const MINE: Comment = {
  ...(comments.comments as Comment[])[0],
  id: "mine",
  text: "Great score!",
};

const FOLLOWS = {
  apiUrl: "http://api.test",
  account: { state: { status: "signedIn", session }, sessionEnded: () => {} },
  openProfile: () => {},
} as unknown as FollowsDoor;

function reactionsDoor() {
  const after = { ...(reactions as ReactionsSummary), total: 6, mine: "wow" as const };
  return {
    of: jest.fn(async () => null),
    leave: jest.fn(async () => ({
      kind: "ok" as const,
      value: { reactions: after, comment: null },
    })),
    remove: jest.fn(async () => null),
  } satisfies ReactionsDoor;
}

function commentsDoor() {
  return {
    pageOf: jest.fn(async () => ({
      kind: "ok" as const,
      value: { ...(comments as CommentsPage), next: null, total: 3 },
    })),
    write: jest.fn(async () => ({ kind: "ok" as const, value: MINE })),
    remove: jest.fn(async () => null),
    photoOf: jest.fn(async () => null),
  } satisfies CommentsDoor;
}

/** The card in the list, and with `opened` the page over it. */
function Post({
  opened,
  left,
  written,
}: {
  opened: boolean;
  left: ReactionsDoor;
  written: CommentsDoor;
}) {
  return (
    <FollowsContext.Provider value={FOLLOWS}>
      <ReactionsContext.Provider value={left}>
        <CommentsContext.Provider value={written}>
          <PostActions post={POST} mine={false} />
          {opened && <PostActions post={POST} mine={false} />}
        </CommentsContext.Provider>
      </ReactionsContext.Provider>
    </FollowsContext.Provider>
  );
}

test("a reaction left on the page is on the card, and on the page opened again", async () => {
  const doors = { left: reactionsDoor(), written: commentsDoor() };
  const { rerender } = await render(<Post opened {...doors} />);
  expect(screen.getAllByText("Like · 5")).toHaveLength(2);
  const [, onPage] = screen.getAllByTestId("post-like");
  await fireEvent.press(onPage);
  await fireEvent.press(screen.getByRole("button", { name: "Wow" }));
  expect(await screen.findAllByText("Like · 6")).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: "Your reaction: Wow" })).toHaveLength(2);
  await rerender(<Post opened={false} {...doors} />);
  expect(screen.getAllByText("Like · 6")).toHaveLength(1);
  await rerender(<Post opened {...doors} />);
  expect(screen.getAllByText("Like · 6")).toHaveLength(2);
  expect(doors.left.of).not.toHaveBeenCalled();
});

test("a comment written on the page counts on the card, which asks nothing for it", async () => {
  const doors = { left: reactionsDoor(), written: commentsDoor() };
  await render(<Post opened {...doors} />);
  expect(screen.getAllByText("Comment · 3")).toHaveLength(2);
  const [, onPage] = screen.getAllByTestId("post-comment");
  await fireEvent.press(onPage);
  await fireEvent.changeText(await screen.findByLabelText("Comment"), MINE.text);
  await fireEvent.press(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByText(MINE.text)).toBeOnTheScreen();
  expect(await screen.findAllByText("Comment · 4")).toHaveLength(2);
  expect(doors.written.pageOf).toHaveBeenCalledTimes(1);
});

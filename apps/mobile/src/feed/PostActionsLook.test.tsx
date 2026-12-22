/**
 * The actions of a post in the black-and-yellow look (TASK-666 part C1,
 * ADR-0485): the icon with its number beside it, and «Edit & run» as the
 * look's outlined pill at the row's end. Off, the row is as it was
 * (`PostActions.test.tsx` and its neighbours).
 */
import type { FeedPost as ApiFeedPost } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";

import { CommentsContext, type CommentsDoor } from "../social/commentsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { ReactionsContext, type ReactionsDoor } from "../social/reactionsDoor";
import {
  color,
  font,
  fontWeight,
  MIN_TAP_SIZE,
  paletteIn,
  space,
  tone,
} from "../theme/tokens";
import { pillColours } from "../ui/PillButton";
import { shownPost } from "./feedPosts";
import { PostActions } from "./PostActions";
import { LookAction } from "./PostActionsLook";

// The look on, for this file: the tokens, and the pieces that ask the switch.
jest.mock("../theme/blackYellow", () => ({ BLACK_YELLOW_ON: true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));

const ICON = { uri: "icon.png" };

const look = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

test("an action is its icon with the number beside it, and no word", async () => {
  await render(
    <LookAction
      icon={ICON}
      label="Comment · 3"
      count={3}
      onPress={jest.fn()}
      testID="post-comment"
    />,
  );
  expect(look("post-comment")).toMatchObject({
    flexDirection: "row",
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE + space.md,
  });
  expect(screen.getByTestId("post-comment-count")).toHaveTextContent("3");
  expect(screen.getByTestId("post-comment-count")).toHaveStyle({
    fontSize: font.small.fontSize,
    fontWeight: fontWeight.semibold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  });
  // The word is for a screen reader only.
  expect(screen.queryByText("Comment · 3")).toBeNull();
  expect(screen.getByRole("button", { name: "Comment · 3" })).toBeOnTheScreen();
});

test("with nothing to count there is the icon alone", async () => {
  await render(
    <>
      <LookAction icon={ICON} label="Share" onPress={jest.fn()} testID="post-share" />
      <LookAction
        icon={ICON}
        label="Like"
        count={0}
        onPress={jest.fn()}
        testID="post-like"
      />
    </>,
  );
  expect(screen.queryByTestId("post-share-count")).toBeNull();
  expect(screen.queryByTestId("post-like-count")).toBeNull();
  expect(
    screen.getByTestId("post-share-icon", { includeHiddenElements: true }),
  ).toHaveStyle({ tintColor: color.text });
});

test("the heart keeps its red, and a press reaches the post", async () => {
  const onPress = jest.fn();
  await render(
    <LookAction
      icon={ICON}
      iconColour={color.hue.red}
      label="Like · 5"
      spoken="Like"
      spokenValue="5 reactions"
      count={5}
      onPress={onPress}
      expanded={false}
      testID="post-like"
    />,
  );
  expect(
    screen.getByTestId("post-like-icon", { includeHiddenElements: true }),
  ).toHaveStyle({ tintColor: color.hue.red });
  // The look turns the sections yellow, never the heart.
  expect(color.hue.red).not.toBe(color.section.feed);
  const like = screen.getByRole("button", { name: "Like" });
  expect(like.props.accessibilityValue).toEqual({ text: "5 reactions" });
  expect(like.props.accessibilityState).toMatchObject({ expanded: false });
  fireEvent.press(like);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("one's own reaction comes in the icon's place, its number in bold", async () => {
  await render(
    <LookAction
      icon={ICON}
      mark={<View testID="my-reaction" />}
      label="Like · 2"
      spoken="Your reaction: Fire"
      count={2}
      bold
      onPress={jest.fn()}
      testID="post-like"
    />,
  );
  expect(
    screen.getByTestId("my-reaction", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(
    screen.queryByTestId("post-like-icon", { includeHiddenElements: true }),
  ).toBeNull();
  expect(screen.getByTestId("post-like-count")).toHaveStyle({
    fontWeight: fontWeight.bold,
  });
  expect(screen.getByRole("button", { name: "Your reaction: Fire" })).toBeOnTheScreen();
});

test("what the post leads to is the look's outlined pill, at the row's end", async () => {
  const onPress = jest.fn();
  await render(
    <LookAction
      icon={ICON}
      label="Edit & run"
      onPress={onPress}
      strong
      testID="post-edit-run"
    />,
  );
  const colours = pillColours("secondary", paletteIn(tone, true));
  expect(look("post-edit-run")).toMatchObject({ borderColor: colours.edge });
  expect(look("post-edit-run").backgroundColor).toBeUndefined();
  expect(screen.getByText("Edit & run")).toHaveStyle({ color: colours.ink });
  expect(screen.getByTestId("post-edit-run-frame")).toHaveStyle({
    marginLeft: "auto",
    alignSelf: "center",
  });
  fireEvent.press(screen.getByRole("button", { name: "Edit & run" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

// The card's own row, with the look on.

const COUNTED = {
  id: "d1",
  title: "Morning",
  started_at: "2026-10-30T08:00:00Z",
  published_at: "2026-10-30T10:00:00Z",
  place: "Caldonazzo",
  shape: "moon",
  word: null,
  style: null,
  route_title: null,
  distance_m: 5000,
  duration_s: 1800,
  score: null,
  fidelity: null,
  rotation_deg: null,
  activity: "running",
  track_preview: [
    [46.0, 11.2],
    [46.01, 11.21],
  ],
  author: { public_id: "ada", username: "ada_runs", photo: null },
  reactions: { total: 5, mine: null },
  comments: 3,
} as ApiFeedPost;

const DOOR = {
  apiUrl: "http://api.test",
  account: {
    state: {
      status: "signedIn",
      session: { token: "t", user: { id: "u", public_id: "me" } },
    },
    sessionEnded: () => {},
  },
} as unknown as FollowsDoor;

// Told its counts by the page (TASK-355 part B), the card asks nothing.
const REACTIONS: ReactionsDoor = {
  of: jest.fn(async () => null),
  leave: jest.fn(async () => null),
  remove: jest.fn(async () => null),
};

const COMMENTS: CommentsDoor = {
  pageOf: jest.fn(async () => null),
  write: async () => null,
  remove: async () => null,
  photoOf: async () => null,
};

async function card(onEditRun?: () => void) {
  await render(
    <FollowsContext.Provider value={DOOR}>
      <ReactionsContext.Provider value={REACTIONS}>
        <CommentsContext.Provider value={COMMENTS}>
          <PostActions post={shownPost(COUNTED)} mine={false} onEditRun={onEditRun} />
        </CommentsContext.Provider>
      </ReactionsContext.Provider>
    </FollowsContext.Provider>,
  );
}

test("on a card the counts are beside the icons, the words gone", async () => {
  await card();
  expect(screen.getByTestId("post-like-count")).toHaveTextContent("5");
  expect(screen.getByTestId("post-comment-count")).toHaveTextContent("3");
  expect(screen.queryByText("Like · 5")).toBeNull();
  expect(screen.queryByText("Comment · 3")).toBeNull();
  // What a screen reader hears has not changed.
  expect(screen.getByRole("button", { name: "Like" }).props.accessibilityValue).toEqual(
    { text: "5 reactions" },
  );
  expect(screen.getByRole("button", { name: "Comment · 3" })).toBeOnTheScreen();
  expect(REACTIONS.of).not.toHaveBeenCalled();
  expect(COMMENTS.pageOf).not.toHaveBeenCalled();
});

test("on a card «Edit & run» is the pill, and still opens the editor", async () => {
  const onEditRun = jest.fn();
  await card(onEditRun);
  const colours = pillColours("secondary", paletteIn(tone, true));
  expect(look("post-edit-run")).toMatchObject({ borderColor: colours.edge });
  fireEvent.press(screen.getByRole("button", { name: "Edit & run" }));
  expect(onEditRun).toHaveBeenCalledTimes(1);
});

test("a card that leads nowhere has no pill", async () => {
  await card();
  expect(screen.queryByTestId("post-edit-run")).toBeNull();
});

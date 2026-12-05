import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes,
  FeedPage,
  FeedPost,
  Session,
} from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { shownPost } from "./feedPosts";
import { PostActions } from "./PostActions";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// Under a member's recipe posted (TASK-564 part C2, the user's choice of
// 2026-12-05): «Like» and «Comment», as under any post (PostActions.test.tsx
// has them), and no «Share» until a recipe can be sent in a chat (part D).
// A recipe has no line for a poster, and sent to a friend today it would
// not open.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const RUN: FeedPost = { ...(feed as FeedPage).posts[0], visibility: "everyone" };
const [RISOTTO] = (list as CommunityRecipes).recipes;
const RECIPE = {
  ...RUN,
  id: RISOTTO.id,
  author: RISOTTO.author,
  title: null,
  distance_m: 0,
  duration_s: 0,
  activity: undefined,
  photos: RISOTTO.photos,
  track_preview: [],
  source: "recipe",
  recipe: RISOTTO.recipe,
} as unknown as FeedPost;

/** The messages are on: «Share» is offered on every post that has it. */
const door: MessagesDoor = {
  apiUrl: "http://api",
  account: { state: signedIn, sessionEnded: jest.fn() },
  screen: null,
  openList: jest.fn(),
  openConversation: jest.fn(),
  back: jest.fn(),
  close: jest.fn(),
  unread: { unread: 0, requests: 0 },
  recount: jest.fn(),
};

function row(post: FeedPost, mine: boolean) {
  return render(
    <MessagesContext.Provider value={door}>
      <PostActions post={shownPost(post)} mine={mine} />
    </MessagesContext.Provider>,
  );
}

test("a run has «Share», here as before", async () => {
  await row(RUN, false);
  expect(screen.getByTestId("post-share")).toBeOnTheScreen();
});

test("somebody else's recipe has «Like», and no «Share»", async () => {
  await row(RECIPE, false);
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  expect(screen.queryByTestId("post-share")).toBeNull();
  expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
});

test("one's own recipe has no «Share» either: no poster of a run", async () => {
  await row(RECIPE, true);
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  expect(screen.queryByTestId("post-share")).toBeNull();
});

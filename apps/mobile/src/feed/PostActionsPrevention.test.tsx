import feed from "@shaperoute/shared-types/fixtures/feed.json";
import myPost from "@shaperoute/shared-types/fixtures/my-prevention-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPage, FeedPost, Session } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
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

// Under a «Prevention» routine done (TASK-634 part D): «Like» and
// «Comment», as under any post, and no «Share». It has no line for a
// poster, a link or a photo, and in a chat it would arrive as an empty
// tile: the messages do not carry what was done.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const RUN: FeedPost = { ...(feed as FeedPage).posts[0], visibility: "everyone" };
/** As GET /feed gives it; `linkable` and `track_photo` as a run may have
 * them, to see that it offers nothing whatever the API says. */
const PREVENTION = {
  ...RUN,
  id: myPost.id,
  title: null,
  distance_m: 0,
  duration_s: 0,
  activity: undefined,
  track_preview: [],
  source: "prevention",
  prevention: myPost.prevention,
  linkable: true,
  track_photo: true,
} as unknown as FeedPost;

// The messages are there: without them a post of somebody else may have no
// «Share» for that alone.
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

test.each([
  ["one's own", true],
  ["somebody else's", false],
])("%s «Prevention» post has «Like» and no «Share»", async (_, mine) => {
  await row(PREVENTION, mine);
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  expect(screen.queryByTestId("post-share")).toBeNull();
});

test("nor has one whose content this version cannot read", async () => {
  await row({ ...PREVENTION, prevention: null } as unknown as FeedPost, false);
  expect(screen.queryByTestId("post-share")).toBeNull();
});

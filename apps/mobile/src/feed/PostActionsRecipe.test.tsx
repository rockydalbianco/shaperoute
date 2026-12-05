import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes,
  FeedPage,
  FeedPost,
  Session,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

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
// What «Send to a friend» opens is tested where it lives.
jest.mock("../messages/SendToFriend", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    SendToFriend: ({ post }: { post: { id: string; everyone: boolean } }) => (
      <Text>{`send post ${post.id} ${post.everyone ? "everyone" : "followers"}`}</Text>
    ),
  };
});

// Under a member's recipe posted (TASK-564 part C2, the user's choice 4):
// «Like» and «Comment», as under any post (PostActions.test.tsx has them),
// and «Share» that only sends it to a friend, as a pointer. A recipe has no
// line: no «Poster and video», no «Share link», no «Photo with track», on
// one's own post too; and without the messages, no «Share» at all.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const RUN: FeedPost = { ...(feed as FeedPage).posts[0], visibility: "everyone" };
const [RISOTTO] = (list as CommunityRecipes).recipes;
/** As GET /feed gives it; `linkable` and `track_photo` as a run may have
 * them, to see that a recipe offers neither whatever the API says. */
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
  linkable: true,
  track_photo: true,
} as unknown as FeedPost;

function door(over: Partial<MessagesDoor> = {}): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state: signedIn, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
    ...over,
  };
}

function row(post: FeedPost, mine: boolean, value: MessagesDoor = door()) {
  return render(
    <MessagesContext.Provider value={value}>
      <PostActions post={shownPost(post)} mine={mine} />
    </MessagesContext.Provider>,
  );
}

/** The choices of the sheet «Share» opened, but «Cancel». */
function choices(): string[] {
  return [
    "Send to a friend",
    "Share link",
    "Poster and video",
    "Photo with track",
  ].filter((name) => screen.queryByRole("button", { name }) !== null);
}

test("one's own run has more than a friend under «Share», here as before", async () => {
  await row(RUN, true);
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toContain("Send to a friend");
  expect(choices()).toContain("Poster and video");
});

test("somebody else's recipe: «Share» only sends it to a friend", async () => {
  await row(RECIPE, false);
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toEqual(["Send to a friend"]);
  await fireEvent.press(screen.getByRole("button", { name: "Send to a friend" }));
  // A recipe is always for everyone.
  expect(screen.getByText(`send post ${RISOTTO.id} everyone`)).toBeOnTheScreen();
});

test("one's own recipe the same: no poster of a run, no link, no photo", async () => {
  await row(RECIPE, true);
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toEqual(["Send to a friend"]);
});

test("without the messages a recipe has no «Share», on one's own too", async () => {
  // An API before the messages: nothing to send it with.
  await row(RECIPE, true, door({ unread: null }));
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  expect(screen.queryByTestId("post-share")).toBeNull();
});

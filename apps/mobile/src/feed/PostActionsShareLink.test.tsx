import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPage, FeedPost, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { shownPost } from "./feedPosts";
import { PostActions } from "./PostActions";
import { sleepFeedPost } from "./sleepPost.testing";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));

// «Share link» on every post one sees (TASK-482 part E3, ADR-0391, the
// user's choice of 2026-12-17): a friend's post for followers, one's own
// «Only me» post (the user's «No, mostralo»), a night of sleep — whenever
// the API says the owner leaves «Links to my posts» on (`post_links_on`).
// Its owner's switch off, none; an API before it, as before (`linkable`).

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const RUN = (feed as FeedPage).posts[0];

function post(changes: Record<string, unknown>): FeedPost {
  return { ...RUN, ...changes } as unknown as FeedPost;
}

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

async function row(shown: FeedPost, mine: boolean, value: MessagesDoor = door()) {
  await render(
    <MessagesContext.Provider value={value}>
      <PostActions post={shownPost(shown)} mine={mine} />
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

test("a friend's post for followers has its link when its owner leaves them on", async () => {
  await row(
    post({ visibility: "followers", linkable: false, post_links_on: true }),
    false,
  );
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toContain("Share link");
});

test("a friend's post whose owner turned the links off has none", async () => {
  await row(
    post({ visibility: "followers", linkable: false, post_links_on: false }),
    false,
  );
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).not.toContain("Share link");
  expect(choices()).toContain("Send to a friend");
});

test("an API before TASK-482 E: a post for followers has no link, as before", async () => {
  await row(post({ visibility: "followers", linkable: false }), false);
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).not.toContain("Share link");
});

test("one's own «Only me» post has its link too", async () => {
  await row(
    post({ visibility: "only_me", linkable: false, post_links_on: true }),
    true,
  );
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toContain("Share link");
  expect(choices()).toContain("Poster and video");
});

test("a night of sleep is shared by its link alone", async () => {
  await row(sleepFeedPost({ post_links_on: true }), false);
  await fireEvent.press(screen.getByTestId("post-share"));
  expect(choices()).toEqual(["Share link"]);
});

test("a night of sleep without a link has no «Share», as before", async () => {
  await row(sleepFeedPost({ post_links_on: false }), true);
  expect(screen.getByTestId("post-like")).toBeOnTheScreen();
  expect(screen.queryByTestId("post-share")).toBeNull();
});

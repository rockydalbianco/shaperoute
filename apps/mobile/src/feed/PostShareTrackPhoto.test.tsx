import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPage, FeedPost, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { shownPost } from "./feedPosts";
import { PostActions, trackPhotoOf } from "./PostActions";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));
// What the row opens is tested where it lives: here, that it opens, for
// whom. The share editor on «Photo» since TASK-529 part B4.
jest.mock("../share/SharePost", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    SharePost: ({
      owner,
      first,
      run,
    }: {
      owner?: string;
      first?: string;
      run: { drawingId?: string };
    }) => <Text>{`${first} of ${run.drawingId} by ${owner ?? "me"}`}</Text>,
  };
});

// «Photo with track» under a post (TASK-525 part C, ADR-0422): one's own
// post with a line always; another's, «Everyone» or «Followers», only while
// its owner leaves «Photos of my activities» on, with the owner's name.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const POST: FeedPost = (feed as FeedPage).posts[0];
const OWNER = POST.author.username;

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

test("another's post, its owner leaving the photos on, opens the photo with the owner's name", async () => {
  await row({ ...POST, visibility: "followers", track_photo: true }, false);
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await fireEvent.press(screen.getByRole("button", { name: "Photo with track" }));
  expect(screen.getByText(`photo of ${POST.id} by ${OWNER}`)).toBeOnTheScreen();
});

test.each([false, undefined])(
  "another's post with track_photo %s (off, or an API before it) has no row",
  async (track_photo) => {
    await row({ ...POST, track_photo }, false);
    await fireEvent.press(screen.getByRole("button", { name: "Share" }));
    expect(screen.queryByRole("button", { name: "Photo with track" })).toBeNull();
  },
);

test("one's own post with a line always has it, whatever its switch says", async () => {
  await row({ ...POST, track_photo: false }, true);
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await fireEvent.press(screen.getByRole("button", { name: "Photo with track" }));
  // One's own: the whole editor, on «Photo», with one's own name.
  expect(screen.getByText(`photo of ${POST.id} by me`)).toBeOnTheScreen();
});

test("without the messages, another's post still has «Share» for the photo", async () => {
  await row({ ...POST, track_photo: true }, false, door({ unread: null }));
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  expect(screen.queryByRole("button", { name: "Send to a friend" })).toBeNull();
  expect(screen.getByRole("button", { name: "Photo with track" })).toBeOnTheScreen();
});

test("a post without a line, or a workout, offers no photo", () => {
  const one = shownPost({ ...POST, track_photo: true, track_preview: [] });
  expect(trackPhotoOf(one, true)).toBeNull();
  expect(trackPhotoOf(one, false)).toBeNull();
  const gym = shownPost({ ...POST, track_photo: true, activity: "gym" });
  expect(trackPhotoOf(gym, true)).toBeNull();
});

test("the run is made only when the row is touched", () => {
  const made = trackPhotoOf(shownPost({ ...POST, track_photo: true }), false);
  expect(made?.username).toBe(OWNER);
  expect(made?.run().drawingId).toBe(POST.id);
});

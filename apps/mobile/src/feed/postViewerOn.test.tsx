import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost as Post, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { forgetBlocked } from "../social/blockedNow";
import { FollowsContext } from "../social/followsDoor";
import { FeedPost } from "./FeedPost";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import { POST_VIEWER_ON, postViewerOn } from "./postViewerOn";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The channel this copy of the app takes its updates from.
let mockChannel: string | null = "production";
jest.mock("expo-updates", () => ({
  get channel() {
    return mockChannel;
  },
}));

// The viewer of a post (TASK-671), on for everyone: on the stores' build,
// in the testers' preview and where no update comes at all, a tap on the
// drawing or on a photo of a post in «Feed» opens it.

const WIDTH = 358;
// The fixture's first post has one photo: the drawing, then the photo.
const WITH_PHOTO = feed.posts[0] as Post;

async function show(onOpen: () => void) {
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: {
          state: { status: "signedIn", session: session as Session },
          sessionEnded: jest.fn(),
        },
        openProfile: jest.fn(),
      }}
    >
      <FeedPost post={shownPost(WITH_PHOTO)} width={WIDTH} onOpen={onOpen} />
    </FollowsContext.Provider>,
  );
}

const pages = () =>
  within(screen.getByTestId("feed-pages")).getAllByTestId("feed-page-tap");
const at = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });

async function tapPage(i: number) {
  await fireEvent(pages()[i], "pressIn", at(200, 300));
  await fireEvent.press(pages()[i], at(204, 302));
}

async function toThePhoto() {
  await act(() =>
    fireEvent(screen.getByTestId("feed-pages"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: WIDTH, y: 0 } },
    }),
  );
}

beforeEach(() => {
  forgetFeedMaps();
  forgetBlocked();
  mockChannel = "production";
});

test("the switch itself is on", () => {
  expect(POST_VIEWER_ON).toBe(true);
});

const CHANNELS = ["preview", "production", null];

test.each(CHANNELS)("on the channel %s the viewer is on", (channel) => {
  mockChannel = channel;
  expect(postViewerOn()).toBe(true);
});

test.each(CHANNELS)(
  "on the channel %s the drawing and the photo open the viewer",
  async (channel) => {
    mockChannel = channel;
    const onOpen = jest.fn();
    await show(onOpen);
    await tapPage(0);
    const viewer = await screen.findByTestId("post-viewer");
    expect(within(viewer).getByText("1/2")).toBeOnTheScreen();
    await fireEvent.press(within(viewer).getByTestId("post-viewer-close"));
    await toThePhoto();
    await tapPage(1);
    expect(
      within(await screen.findByTestId("post-viewer")).getByText("2/2"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("feed-photo-viewer")).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  },
);

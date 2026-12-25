import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost as Post, Session } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";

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

// The viewer of a post (TASK-671) before its switch-on: on in the testers'
// preview, where the user tries it on a phone; on the stores' build, and
// where no update comes at all, «Feed» opens a post as it does today.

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

test("the switch itself is off", () => {
  expect(POST_VIEWER_ON).toBe(false);
});

test.each([
  ["preview", true],
  ["production", false],
  [null, false],
])("on the channel %s the viewer is on: %s", (channel, on) => {
  mockChannel = channel;
  expect(postViewerOn()).toBe(on);
});

test.each(["production", null])(
  "on the channel %s a post opens as today",
  async (channel) => {
    mockChannel = channel;
    const onOpen = jest.fn();
    await show(onOpen);
    // The drawing opens the post's page.
    await tapPage(0);
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("post-viewer")).toBeNull();
    // A photo opens alone on the whole screen.
    await toThePhoto();
    await tapPage(1);
    expect(await screen.findByTestId("feed-photo-viewer")).toBeOnTheScreen();
    expect(screen.queryByTestId("post-viewer")).toBeNull();
    expect(onOpen).toHaveBeenCalledTimes(1);
  },
);

test("in the testers' preview the drawing and the photo open the viewer", async () => {
  mockChannel = "preview";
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
});

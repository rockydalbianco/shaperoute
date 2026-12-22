import drawingDetails from "@shaperoute/shared-types/fixtures/drawing-details.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import reactions from "@shaperoute/shared-types/fixtures/reactions.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  FeedPost as Post,
  ReactionsSummary,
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

import type { AccountState } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { withMine } from "../social/reactionKinds";
import { ReactionsContext, type ReactionsDoor } from "../social/reactionsDoor";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import { PostPage } from "./PostPage";
import { DOUBLE_TAP_MS } from "./useDoubleTap";

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The switch, on unless a test turns it off: off, the page is as before.
let mockOn = true;
jest.mock("./postViewerOn", () => ({
  get POST_VIEWER_ON() {
    return mockOn;
  },
}));

// The page of a post with photos (TASK-671 part D): at its top the pages
// «Feed» shows, to swipe there; a tap on a photo opens the post on the
// whole screen on that photo, a tap on the map on the map's page; from
// there a tap on the map opens the route.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const signedOut: AccountState = { status: "signedOut" } as AccountState;
// The fixture's first post has one photo; its second has none.
const WITH_PHOTO = feed.posts[0] as Post;
const WITHOUT = { ...(feed.posts[1] as Post), photos: [] } as Post;
const SUMMARY = reactions as ReactionsSummary;
const hidden = { includeHiddenElements: true };

function door(): ReactionsDoor {
  return {
    of: jest.fn(async () => ({ kind: "ok" as const, value: withMine(SUMMARY, null) })),
    leave: jest.fn(async () => null),
    remove: jest.fn(async () => null),
  };
}

async function show(post: Post, onMap?: () => void, state: AccountState = signedIn) {
  const value = door();
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: { state, sessionEnded: jest.fn() },
        openProfile: jest.fn(),
      }}
    >
      <ReactionsContext.Provider value={value}>
        <PostPage post={shownPost(post)} onClose={jest.fn()} onMap={onMap} />
      </ReactionsContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  mockOn = true;
  forgetFeedMaps();
  fetchSpy = jest
    .spyOn(global, "fetch")
    .mockImplementation(async () => Response.json({ ...drawingDetails, stats: null }));
});

afterEach(() => {
  fetchSpy.mockRestore();
});

const afterTheWait = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50)));

/** A swipe of the page's own pages that ended on page `to`. */
async function swipeTo(to: number) {
  const pager = screen.getByTestId("post-pages");
  const { width } = pager.props.style;
  await fireEvent(pager, "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: to * width, y: 0 } },
  });
}

test("a post with photos has its pages at the top: the map, then the photo", async () => {
  await show(WITH_PHOTO, jest.fn());
  const pager = screen.getByTestId("post-pages");
  expect(pager.props.horizontal).toBe(true);
  expect(pager.props.pagingEnabled).toBe(true);
  // It bounces at its ends, so the finger stays its own.
  expect(pager.props.bounces).toBeUndefined();
  expect(within(pager).getByTestId("post-map")).toBeOnTheScreen();
  expect(within(pager).getByTestId("post-pages-photo")).toBeOnTheScreen();
  // One map, not a second under the pages.
  expect(screen.getAllByTestId("post-map")).toHaveLength(1);
  expect(
    within(screen.getByTestId("post-pages-counter", hidden)).getByText("1/2", hidden),
  ).toBeTruthy();
  expect(screen.getAllByTestId("post-pages-dot")).toHaveLength(1);
});

test("a swipe moves the counter and the dots", async () => {
  await show(WITH_PHOTO, jest.fn());
  await swipeTo(1);
  expect(
    within(screen.getByTestId("post-pages-counter", hidden)).getByText("2/2", hidden),
  ).toBeTruthy();
  const dots = screen.getByTestId("post-pages-dots").children;
  expect(dots.indexOf(screen.getByTestId("post-pages-dot-on"))).toBe(1);
});

test("a tap on a photo opens the post on the whole screen, on that photo", async () => {
  const onMap = jest.fn();
  await show(WITH_PHOTO, onMap);
  await swipeTo(1);
  await fireEvent.press(screen.getByRole("button", { name: "Photo 1" }));
  // The tap waits to know it is alone.
  const viewer = await screen.findByTestId("post-viewer");
  expect(within(viewer).getByText("2/2")).toBeOnTheScreen();
  expect(within(viewer).getByTestId("post-viewer-photo").props.source).toEqual(
    screen.getByTestId("post-pages-photo").props.source,
  );
  expect(within(viewer).getByTestId("post-viewer-save")).toBeOnTheScreen();
  expect(onMap).not.toHaveBeenCalled();
  await fireEvent.press(within(viewer).getByTestId("post-viewer-close"));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("a tap on the map opens the post on the whole screen, on the map", async () => {
  const onMap = jest.fn();
  await show(WITH_PHOTO, onMap);
  await fireEvent.press(screen.getByTestId("post-map"));
  const viewer = await screen.findByTestId("post-viewer");
  expect(within(viewer).getByText("1/2")).toBeOnTheScreen();
  expect(within(viewer).getByTestId("post-viewer-activity")).toBeOnTheScreen();
  expect(within(viewer).queryByTestId("post-viewer-save")).toBeNull();
  // Not the route: that is one tap further.
  expect(onMap).not.toHaveBeenCalled();
});

test("in the viewer a tap on the map closes it and opens the route", async () => {
  const onMap = jest.fn();
  await show(WITH_PHOTO, onMap);
  await fireEvent.press(screen.getByTestId("post-map"));
  const viewer = await screen.findByTestId("post-viewer");
  const map = within(viewer).getByRole("button", {
    name: shownPost(WITH_PHOTO).title,
  });
  expect(map.props.accessibilityHint).toBe("Opens the route on the map");
  await fireEvent.press(map);
  await waitFor(() => expect(onMap).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("where the map opens no route, the viewer's map is not a button", async () => {
  await show(WITH_PHOTO);
  await fireEvent.press(screen.getByTestId("post-map"));
  const viewer = await screen.findByTestId("post-viewer");
  expect(within(viewer).queryByTestId("post-map")).toBeNull();
  expect(within(viewer).getByTestId("post-map-taps", hidden)).toBeTruthy();
});

test("two taps on a photo are the super like, and open nothing", async () => {
  await show(WITH_PHOTO, jest.fn());
  const photo = screen.getByTestId("post-pages-photo-tap");
  await fireEvent.press(photo);
  await fireEvent.press(photo);
  expect(await screen.findByRole("header", { name: "Super like" })).toBeOnTheScreen();
  await afterTheWait();
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("a post without photos has its map alone, as before", async () => {
  await show(WITHOUT, jest.fn());
  expect(screen.queryByTestId("post-pages")).toBeNull();
  expect(screen.getByTestId("post-map")).toBeOnTheScreen();
});

test("signed out there are no photos to read: the map alone", async () => {
  await show(WITH_PHOTO, jest.fn(), signedOut);
  expect(screen.queryByTestId("post-pages")).toBeNull();
  expect(screen.queryByTestId("post-pages-photo")).toBeNull();
  expect(screen.getByTestId("post-map")).toBeOnTheScreen();
});

test("with the switch off the page is as before, photos or not", async () => {
  mockOn = false;
  const onMap = jest.fn();
  await show(WITH_PHOTO, onMap);
  expect(screen.queryByTestId("post-pages")).toBeNull();
  expect(screen.queryByTestId("post-pages-photo")).toBeNull();
  expect(screen.queryByTestId("post-pages-dots")).toBeNull();
  await fireEvent.press(screen.getByTestId("post-map"));
  await waitFor(() => expect(onMap).toHaveBeenCalledTimes(1));
});

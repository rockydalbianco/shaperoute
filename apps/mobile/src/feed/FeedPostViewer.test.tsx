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

import { GYM_EXERCISES } from "../gym/catalog";
import { forgetOpenExercises } from "../gym/openExercises";
import { forgetGymExercises } from "../gym/useGymExercises";
import { forgetBlocked } from "../social/blockedNow";
import { FollowsContext } from "../social/followsDoor";
import { FeedPost } from "./FeedPost";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The switch on, as it will be once the user has seen the viewer: off,
// «Feed» is as before (`FeedPostPhotoTap.test.tsx`).
jest.mock("./postViewerOn", () => ({ postViewerOn: () => true }));
// A card asks for its exercises once it is in the window.
jest.mock("../ui/useInWindow", () => ({ useInWindow: jest.fn(() => true) }));

// With the switch on (TASK-671 part B) a tap on a photo or on the activity
// of a post with photos opens the post on the whole screen, its pages in a
// row, on the page that was tapped; a post without photos opens its route
// as before.

const WIDTH = 358;
// The fixture's first post has one photo: the drawing, then the photo.
const WITH_PHOTO = feed.posts[0] as Post;
// Its second has none.
const WITHOUT = { ...(feed.posts[1] as Post), photos: [] } as Post;

async function show(post: Post, onOpen?: () => void) {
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
      <FeedPost post={shownPost(post)} width={WIDTH} onOpen={onOpen} />
    </FollowsContext.Provider>,
  );
}

beforeEach(() => {
  forgetFeedMaps();
  forgetBlocked();
});

const pages = () =>
  within(screen.getByTestId("feed-pages")).getAllByTestId("feed-page-tap");
const at = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });

async function tapPage(i: number) {
  await fireEvent(pages()[i], "pressIn", at(200, 300));
  await fireEvent.press(pages()[i], at(204, 302));
}

test("a tap on a photo opens the post on the whole screen, on that photo", async () => {
  const onOpen = jest.fn();
  await show(WITH_PHOTO, onOpen);
  await act(() =>
    fireEvent(screen.getByTestId("feed-pages"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: WIDTH, y: 0 } },
    }),
  );
  await tapPage(1);
  // The tap waits to know it is alone (TASK-454 part B).
  const viewer = await screen.findByTestId("post-viewer");
  expect(within(viewer).getByText("2/2")).toBeOnTheScreen();
  expect(within(viewer).getByTestId("post-viewer-photo").props.source).toEqual(
    screen.getByTestId("feed-photo").props.source,
  );
  expect(within(viewer).getByTestId("post-viewer-save")).toBeOnTheScreen();
  // The old viewer of one photo is not the one opened, nor the route.
  expect(screen.queryByTestId("feed-photo-viewer")).toBeNull();
  expect(onOpen).not.toHaveBeenCalled();
  await fireEvent.press(within(viewer).getByTestId("post-viewer-close"));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("a tap on the activity of a post with photos opens it on its own page", async () => {
  const onOpen = jest.fn();
  await show(WITH_PHOTO, onOpen);
  await tapPage(0);
  const viewer = await screen.findByTestId("post-viewer");
  expect(within(viewer).getByText("1/2")).toBeOnTheScreen();
  // The activity as the card draws it, and no «Save» on it.
  const activity = within(viewer).getByTestId("post-viewer-activity");
  expect(within(activity).getByTestId("feed-drawing")).toBeOnTheScreen();
  expect(within(viewer).queryByTestId("post-viewer-save")).toBeNull();
  expect(onOpen).not.toHaveBeenCalled();
  // A swipe inside it reaches the photo.
  await fireEvent(
    within(viewer).getByTestId("post-viewer-pages"),
    "momentumScrollEnd",
    {
      nativeEvent: {
        contentOffset: { x: 390, y: 0 },
        layoutMeasurement: { width: 390, height: 800 },
      },
    },
  );
  expect(within(viewer).getByText("2/2")).toBeOnTheScreen();
  expect(within(viewer).getByTestId("post-viewer-save")).toBeOnTheScreen();
  await fireEvent.press(within(viewer).getByTestId("post-viewer-close"));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("the viewer has the post's title", async () => {
  await show(WITH_PHOTO, jest.fn());
  await tapPage(0);
  const viewer = await screen.findByTestId("post-viewer");
  expect(
    within(within(viewer).getByTestId("post-viewer-title")).getByText(
      shownPost(WITH_PHOTO).title,
    ),
  ).toBeOnTheScreen();
});

test("a post without photos opens its route, as before", async () => {
  const onOpen = jest.fn();
  await show(WITHOUT, onOpen);
  expect(screen.queryByTestId("feed-pages")).toBeNull();
  await fireEvent(screen.getByTestId("feed-post"), "pressIn", at(200, 300));
  await fireEvent.press(screen.getByTestId("feed-post"), at(204, 302));
  await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("a finger that moved across a page opens nothing", async () => {
  const onOpen = jest.fn();
  await show(WITH_PHOTO, onOpen);
  await fireEvent(pages()[0], "pressIn", at(80, 300));
  await fireEvent.press(pages()[0], at(340, 300));
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 400)));
  expect(screen.queryByTestId("post-viewer")).toBeNull();
  expect(onOpen).not.toHaveBeenCalled();
});

// The way to the post's page (TASK-671, the user's choice 8): among photos
// the card's tap opens the viewer, so inside it a tap on the activity closes
// the viewer and opens the page.

async function openOnActivity(onOpen: () => void) {
  await show(WITH_PHOTO, onOpen);
  await tapPage(0);
  const viewer = await screen.findByTestId("post-viewer");
  return within(viewer).getByTestId("post-viewer-activity-tap");
}

test("in the viewer a tap on the activity closes it, then opens the post", async () => {
  const onOpen = jest.fn();
  const activity = await openOnActivity(onOpen);
  expect(onOpen).not.toHaveBeenCalled();
  await fireEvent(activity, "pressIn", at(200, 400));
  await fireEvent.press(activity, at(203, 402));
  expect(onOpen).toHaveBeenCalledTimes(1);
  // Never two layers: the viewer is gone in the same pass.
  expect(screen.queryByTestId("post-viewer")).toBeNull();
  // Closed for good: the card is as it was, and opens the viewer again.
  await tapPage(0);
  expect(await screen.findByTestId("post-viewer")).toBeOnTheScreen();
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test("a swipe across the activity is not that tap", async () => {
  const onOpen = jest.fn();
  const activity = await openOnActivity(onOpen);
  await fireEvent(activity, "pressIn", at(320, 400));
  await fireEvent.press(activity, at(60, 404));
  expect(onOpen).not.toHaveBeenCalled();
  expect(screen.getByTestId("post-viewer")).toBeOnTheScreen();
});

test("the activity is still read piece by piece", async () => {
  const activity = await openOnActivity(jest.fn());
  expect(activity.props.accessible).toBe(false);
  expect(activity.props.accessibilityRole).toBeUndefined();
  expect(within(activity).getByText(shownPost(WITH_PHOTO).title)).toBeOnTheScreen();
  // Its one button is the words, the way to the page for a screen reader.
  expect(within(activity).getAllByRole("button")).toEqual([
    within(activity).getByTestId("post-viewer-open-post"),
  ]);
});

test("a screen reader opens the post from the words, by the card's own name", async () => {
  const onOpen = jest.fn();
  const activity = await openOnActivity(onOpen);
  const words = within(activity).getByTestId("post-viewer-open-post");
  const card = screen.getByTestId("feed-post");
  expect(words.props.accessibilityLabel).toBe(card.props.accessibilityLabel);
  expect(words.props.accessibilityHint).toBe(card.props.accessibilityHint);
  expect(words.props.accessibilityActions).toEqual([{ name: "activate" }]);
  await fireEvent(words, "accessibilityAction", {
    nativeEvent: { actionName: "activate" },
  });
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("post-viewer")).toBeNull();
});

test("a workout's «+ N more» stays the card's action beside it", async () => {
  // Seven exercises, two past the card's five (TASK-620 part D), and a photo.
  const sets = GYM_EXERCISES.slice(0, 7).map(({ key }, i) => ({
    exercise: key,
    kind: "load",
    reps: 5,
    load_kg: 60,
    at_s: i * 60,
    live: true,
  }));
  const fetchSpy = jest
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url) =>
      String(url).endsWith("/exercises")
        ? Response.json({ rests: 0, rest_s: 0, sets }, { status: 200 })
        : Response.json({ detail: "not_found" }, { status: 404 }),
    );
  forgetGymExercises();
  forgetOpenExercises();
  const gym = {
    ...WITH_PHOTO,
    id: "gym-with-photo",
    title: "Push day",
    activity: "gym",
    distance_m: 0,
    track_preview: [],
  } as Post;
  const onOpen = jest.fn();
  await show(gym, onOpen);
  await act(async () => {});
  const card = () => screen.getByTestId("feed-post");
  const more = [{ name: "exercises", label: "+ 2 more" }];
  // A workout's photo comes first: the action is on the page of the exercises.
  expect(card().props.accessibilityActions).toBeUndefined();
  await act(() =>
    fireEvent(screen.getByTestId("feed-pages"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: WIDTH, y: 0 } },
    }),
  );
  expect(card().props.accessibilityActions).toEqual(more);

  await tapPage(1);
  const viewer = await screen.findByTestId("post-viewer");
  // The card keeps its action while the viewer is over it.
  expect(card().props.accessibilityActions).toEqual(more);
  const words = within(viewer).getByTestId("post-viewer-open-post");
  expect(words.props.accessibilityActions).toEqual([{ name: "activate" }]);
  await fireEvent(words, "accessibilityAction", {
    nativeEvent: { actionName: "activate" },
  });
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("post-viewer")).toBeNull();

  // And the card's still opens the others.
  await fireEvent(card(), "accessibilityAction", {
    nativeEvent: { actionName: "exercises" },
  });
  expect(card().props.accessibilityActions).toEqual([
    { name: "exercises", label: "Close" },
  ]);
  fetchSpy.mockRestore();
});

test("a tap on a photo in the viewer opens no post", async () => {
  const onOpen = jest.fn();
  await show(WITH_PHOTO, onOpen);
  await tapPage(0);
  const viewer = await screen.findByTestId("post-viewer");
  await fireEvent(
    within(viewer).getByTestId("post-viewer-pages"),
    "momentumScrollEnd",
    {
      nativeEvent: {
        contentOffset: { x: 390, y: 0 },
        layoutMeasurement: { width: 390, height: 800 },
      },
    },
  );
  await fireEvent.press(within(viewer).getByTestId("post-viewer-photo-taps"));
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 400)));
  expect(onOpen).not.toHaveBeenCalled();
  expect(screen.getByTestId("post-viewer")).toBeOnTheScreen();
});

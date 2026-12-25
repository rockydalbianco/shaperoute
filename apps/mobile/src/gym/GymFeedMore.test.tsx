/**
 * «+ N more» on a workout's post in the Feed (TASK-620 part D, the user's
 * «quando clicco su + 2 more non me li fa vedere», 2026-12-23): the others
 * open in the card and close again; the page of the post has them all.
 */
import type { FeedPost as ApiFeedPost, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { apiError } from "../account/testing";
import { FeedPost } from "../feed/FeedPost";
import { shownPost } from "../feed/feedPosts";
import { PostPage } from "../feed/PostPage";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { MIN_TAP_SIZE } from "../theme/tokens";
import { useInWindow } from "../ui/useInWindow";
import { GYM_EXERCISES } from "./catalog";
import { SUMMARY_EXERCISES } from "./GymFeedSummary";
import { forgetOpenExercises } from "./openExercises";
import { forgetGymExercises } from "./useGymExercises";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system");
jest.mock("../gear/PostGear", () => ({
  ...jest.requireActual("../gear/PostGear"),
  PostGear: () => null,
}));
jest.mock("../ui/useInWindow", () => ({ useInWindow: jest.fn(() => true) }));

const inWindow = useInWindow as jest.Mock;
const fetchSpy = jest.spyOn(globalThis, "fetch");
const HIDDEN = { includeHiddenElements: true } as const;

function post(id: string, photos = false): ApiFeedPost {
  return {
    id,
    title: "Push day",
    started_at: "2026-11-05T17:00:00Z",
    published_at: "2026-11-05T18:10:00Z",
    place: null,
    shape: null,
    word: null,
    style: null,
    route_title: null,
    distance_m: 0,
    duration_s: 3_600,
    score: null,
    fidelity: null,
    activity: "gym",
    track_preview: [],
    author: { public_id: "ada", username: "ada_lifts" },
    ...(photos
      ? {
          photos: [
            { n: 1, url: "/drawings/p/photos/1?v=1", width: 1600, height: 1200 },
          ],
        }
      : {}),
  } as ApiFeedPost;
}

/** A workout of `count` exercises of the catalog, a set each. */
function workout(count: number) {
  const sets = GYM_EXERCISES.slice(0, count).map(({ key }, i) => ({
    exercise: key,
    kind: "load",
    reps: 5,
    load_kg: 60,
    at_s: i * 60,
    live: true,
  }));
  expect(sets).toHaveLength(count);
  answer({ status: 200, body: { rests: 0, rest_s: 0, sets } });
}

/** The exercises get `given`; all else the page asks for is not there. */
function answer(given: { status: number; body: unknown }) {
  fetchSpy.mockImplementation(async (url) => {
    const { status, body } = String(url).endsWith("/exercises")
      ? given
      : { status: 404, body: apiError("not_found") };
    return Response.json(body, { status });
  });
}

const door = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedIn", session: session as Session },
    sessionEnded: () => {},
  },
  openProfile: () => {},
} as unknown as FollowsDoor;

async function show(element: ReactElement) {
  const shown = await render(
    <FollowsContext.Provider value={door}>{element}</FollowsContext.Provider>,
  );
  await act(async () => {});
  return shown;
}

const card = (one: ApiFeedPost, onOpen = jest.fn()) => (
  <FeedPost post={shownPost(one)} width={320} onOpen={onOpen} />
);
const rows = () => screen.queryAllByTestId("gym-feed-exercise", HIDDEN);
const button = () => screen.getByTestId("gym-feed-more-button", HIDDEN);

beforeEach(() => {
  forgetGymExercises();
  forgetOpenExercises();
  fetchSpy.mockReset();
  inWindow.mockReturnValue(true);
});
afterAll(() => fetchSpy.mockRestore());

test.each([
  [6, "+ 1 more"],
  [20, "+ 15 more"],
])("%i exercises: «%s» shows them all and closes them", async (count, words) => {
  workout(count);
  const onOpen = jest.fn();
  await show(card(post("m1"), onOpen));
  expect(rows()).toHaveLength(SUMMARY_EXERCISES);
  expect(button()).toHaveProp("accessibilityRole", "button");
  expect(button()).toHaveProp("accessibilityLabel", words);
  expect(button()).toHaveStyle({ minHeight: MIN_TAP_SIZE, minWidth: MIN_TAP_SIZE });
  await fireEvent.press(button());
  expect(rows()).toHaveLength(count);
  expect(screen.getAllByTestId("gym-figure-moving", HIDDEN)).toHaveLength(count);
  expect(button()).toHaveProp("accessibilityLabel", "Close");
  await fireEvent.press(button());
  expect(rows()).toHaveLength(SUMMARY_EXERCISES);
  expect(onOpen).not.toHaveBeenCalled();
});

test("five exercises: nothing to open", async () => {
  workout(5);
  await show(card(post("m2")));
  expect(rows()).toHaveLength(5);
  expect(screen.queryByTestId("gym-feed-more-button", HIDDEN)).toBeNull();
  expect(screen.getByTestId("feed-post").props.accessibilityActions).toBeUndefined();
});

test("a workout brought from elsewhere, without exercises: nothing to open", async () => {
  answer({ status: 200, body: { rests: 0, rest_s: 0, sets: [] } });
  await show(card(post("m3")));
  expect(rows()).toHaveLength(0);
  expect(screen.queryByTestId("gym-feed-more-button", HIDDEN)).toBeNull();
});

test("the others stand still while they are off the screen", async () => {
  workout(8);
  inWindow.mockReturnValue(false);
  await show(card(post("m4")));
  await fireEvent.press(button());
  expect(screen.getAllByTestId("gym-figure-still", HIDDEN)).toHaveLength(3);
  expect(screen.getAllByTestId("gym-figure-moving", HIDDEN)).toHaveLength(5);
});

test("a card built again after a long scroll is as it was left", async () => {
  workout(7);
  const first = await show(card(post("m5")));
  await fireEvent.press(button());
  await first.unmount();
  await show(card(post("m5")));
  expect(rows()).toHaveLength(7);
});

test("a screen reader opens them from the card, which then says them", async () => {
  workout(7);
  await show(card(post("m6")));
  const whole = () => screen.getByTestId("feed-post");
  expect(whole().props.accessibilityActions).toEqual([
    { name: "exercises", label: "+ 2 more" },
  ]);
  const before = String(whole().props.accessibilityLabel);
  await fireEvent(whole(), "accessibilityAction", {
    nativeEvent: { actionName: "exercises" },
  });
  expect(rows()).toHaveLength(7);
  expect(String(whole().props.accessibilityLabel).length).toBeGreaterThan(
    before.length,
  );
  expect(whole().props.accessibilityActions[0].label).toBe("Close");
});

test("with photos the page opened grows, the photo's stays its own", async () => {
  workout(20);
  await show(card(post("m7", true)));
  const pages = () => screen.getByTestId("feed-pages");
  const swipe = (x: number) =>
    fireEvent(pages(), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x, y: 0 } },
    });
  // On the photo there is nothing to open for a screen reader.
  expect(screen.getByTestId("feed-post").props.accessibilityActions).toBeUndefined();
  await swipe(320);
  await fireEvent.press(button());
  expect(rows()).toHaveLength(20);
  expect(pages().props.style.height).toBeUndefined();
  await swipe(0);
  expect(pages()).toHaveStyle({ height: 240 });
});

test("the page of the post has every exercise with its figure", async () => {
  workout(7);
  await show(<PostPage post={shownPost(post("m8"))} onClose={jest.fn()} />);
  const list = within(screen.getByTestId("post-exercises"));
  expect(list.getByText("7 exercises · 7 sets")).toBeOnTheScreen();
  expect(list.getAllByTestId("gym-figure-moving", HIDDEN)).toHaveLength(7);
});

test("hidden by their owner, the page of the post has no card for them", async () => {
  answer({ status: 404, body: apiError("not_found") });
  await show(<PostPage post={shownPost(post("m9"))} onClose={jest.fn()} />);
  expect(screen.queryByTestId("post-exercises")).toBeNull();
});

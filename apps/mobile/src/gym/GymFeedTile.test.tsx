/**
 * A workout at the gym in the Feed (TASK-620, ADR-0474, before the tile of
 * TASK-385 part D): the summary with every exercise, its figure and its
 * sets, five then «+ N more», asked once of the API; its numbers alone when
 * its owner hides them. Its photos whole, on a 4:5 page.
 */
import type { FeedPost as ApiFeedPost, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers as answering, apiError } from "../account/testing";
import { FeedPost } from "../feed/FeedPost";
import { shownPost } from "../feed/feedPosts";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { space } from "../theme/tokens";
import { gymPageHeight, gymPhotoHeight } from "./GymFeedSummary";
import { forgetGymExercises } from "./useGymExercises";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system");

const fetchSpy = jest.spyOn(globalThis, "fetch");
/** The fake answers, as the global fetch takes them. */
const answers = (...list: Parameters<typeof answering>) =>
  answering(...list) as unknown as typeof fetch;

function post(id = "g1"): ApiFeedPost {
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
  } as ApiFeedPost;
}

const set = (exercise: string, at_s: number, load_kg = 60) => ({
  exercise,
  kind: "load",
  reps: 5,
  load_kg,
  at_s,
  live: true,
});
const HIDDEN = { includeHiddenElements: true } as const;

function follows(): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

async function show(shown: ApiFeedPost) {
  await render(
    <FollowsContext.Provider value={follows()}>
      <FeedPost post={shownPost(shown)} width={320} onOpen={jest.fn()} />
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  forgetGymExercises();
  fetchSpy.mockReset();
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("the summary shows every exercise with its sets, the best marked", async () => {
  fetchSpy.mockImplementation(
    answers({
      status: 200,
      body: {
        rests: 0,
        rest_s: 0,
        sets: [set("bench_press", 0), set("deadlift", 60), set("deadlift", 120, 80)],
      },
    }),
  );
  await show(post());
  const rows = screen.getAllByTestId("gym-feed-exercise", HIDDEN);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent(/Bench press/);
  expect(rows[1]).toHaveTextContent(/Deadlift/);
  // The heavier of the deadlift's two sets; one set alone is not marked.
  expect(screen.getByTestId("gym-feed-best-set", HIDDEN)).toHaveTextContent(
    "80 kg × 5",
  );
  expect(screen.getAllByTestId("gym-feed-best-set", HIDDEN)).toHaveLength(1);
  // 60×5 + 60×5 + 80×5 kg.
  expect(screen.getByTestId("gym-feed-lifted", HIDDEN)).toHaveTextContent(/1000 kg/);
  expect(screen.getByTestId("gym-feed-muscles", HIDDEN)).toBeTruthy();
  expect(screen.queryByTestId("gym-feed-more", HIDDEN)).toBeNull();
  expect(String(fetchSpy.mock.calls[0][0])).toBe("http://api/drawings/g1/exercises");
});

test("more than five exercises: five, then «+ N more»", async () => {
  const keys = [
    "bench_press",
    "deadlift",
    "back_squat",
    "pull_up",
    "dips",
    "lateral_raise",
    "plank",
  ];
  fetchSpy.mockImplementation(
    answers({
      status: 200,
      body: { rests: 0, rest_s: 0, sets: keys.map((key, i) => set(key, i * 60)) },
    }),
  );
  await show(post("g5"));
  expect(screen.getAllByTestId("gym-feed-exercise", HIDDEN)).toHaveLength(5);
  expect(screen.getByTestId("gym-feed-more", HIDDEN)).toHaveTextContent("+ 2 more");
});

test("a long name goes to a new line, never cut", async () => {
  const name = "Single-arm landmine press with a pause at the top";
  fetchSpy.mockImplementation(
    answers({
      status: 200,
      body: {
        rests: 0,
        rest_s: 0,
        sets: [{ name, kind: "bodyweight", reps: 10, at_s: 0, live: true }],
      },
    }),
  );
  await show(post("g6"));
  const shown = screen.getByText(name, HIDDEN);
  expect(shown.props.numberOfLines).toBeUndefined();
});

test("hidden by its owner, the summary has its time alone", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await show(post("g2"));
  expect(screen.getByTestId("gym-feed-time", HIDDEN)).toHaveTextContent(/1 h 00 min/);
  expect(screen.queryAllByTestId("gym-feed-exercise", HIDDEN)).toHaveLength(0);
  expect(screen.queryByTestId("gym-feed-muscles", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-feed-lifted", HIDDEN)).toBeNull();
});

test("its photos are whole, on a page as tall as 4:5", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await show({
    ...post("g7"),
    photos: [{ n: 1, url: "/drawings/g7/photos/1?v=1", width: 1080, height: 1920 }],
  } as ApiFeedPost);
  expect(screen.getByTestId("feed-photo")).toHaveProp("resizeMode", "contain");
  expect(screen.getByTestId("gym-feed-summary", HIDDEN)).toHaveStyle({
    minHeight: gymPageHeight(320),
  });
  expect(gymPageHeight(320)).toBe(400);
  // Room at the top for the page counter, which would cover «Gym».
  expect(screen.getByTestId("gym-feed-summary", HIDDEN)).toHaveStyle({
    paddingTop: space.xxl + space.md,
  });
});

test("a run's card asks for no exercises", async () => {
  await show({ ...post("r1"), activity: "running", distance_m: 5_000 });
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("a photo's page is as tall as its photo, at most 4:5", async () => {
  // Lying down, square, standing up, taller than 4:5, with no size.
  expect(gymPhotoHeight(320, 1600, 1200)).toBe(240);
  expect(gymPhotoHeight(320, 1000, 1000)).toBe(320);
  expect(gymPhotoHeight(320, 1080, 1350)).toBe(400);
  expect(gymPhotoHeight(320, 1080, 1920)).toBe(400);
  expect(gymPhotoHeight(320, 3000, 1000)).toBe(240);
  expect(gymPhotoHeight(320, 0, 0)).toBe(400);
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await show({
    ...post("g8"),
    photos: [{ n: 1, url: "/drawings/g8/photos/1?v=1", width: 1600, height: 1200 }],
  } as ApiFeedPost);
  // The photo is the first page: the pages are as tall as it, not as the
  // list of exercises beside it.
  expect(screen.getByTestId("feed-pages")).toHaveStyle({ height: 240 });
});

test("on the page of the exercises the pages are as tall as their list", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await show({
    ...post("g9"),
    photos: [{ n: 1, url: "/drawings/g9/photos/1?v=1", width: 1600, height: 1200 }],
  } as ApiFeedPost);
  await fireEvent(screen.getByTestId("feed-pages"), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: 320, y: 0 } },
  });
  expect(screen.getByTestId("feed-pages").props.style.height).toBeUndefined();
});

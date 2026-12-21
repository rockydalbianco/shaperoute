/**
 * The levels a workout at the gym reached first are not on its post, in
 * the Feed or in the card (TASK-620 part C, the user's choice of
 * 2026-12-22; TASK-385 part E showed them): the API may still send them.
 */
import type { FeedPost as ApiFeedPost, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";

import { answers as answering } from "../account/testing";
import { FeedPost } from "../feed/FeedPost";
import { shownPost } from "../feed/feedPosts";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GymDetail } from "./GymDetail";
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

const EXERCISES = {
  rests: 0,
  rest_s: 0,
  sets: [
    {
      exercise: "bench_press",
      kind: "load",
      reps: 1,
      load_kg: 100,
      at_s: 0,
      live: true,
    },
  ],
  new_levels: [{ exercise: "bench_press", level: 5, value: 100, measure: "load_kg" }],
};
const LINE = "New level: 🐻 Bear · Bench press 100 kg";
const HIDDEN = { includeHiddenElements: true };

function post(id: string): ApiFeedPost {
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

async function show(element: React.ReactElement) {
  await render(
    <FollowsContext.Provider value={follows()}>{element}</FollowsContext.Provider>,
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

test("the Feed's summary does not name the new level", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: EXERCISES }));
  await show(<FeedPost post={shownPost(post("g1"))} width={320} onOpen={jest.fn()} />);
  expect(screen.getAllByTestId("gym-feed-exercise", HIDDEN)).toHaveLength(1);
  expect(screen.queryByText(LINE, HIDDEN)).toBeNull();
  expect(screen.queryByText(/New level/, HIDDEN)).toBeNull();
});

test("the card has its exercises without the new level", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: EXERCISES }));
  await show(<GymDetail drawingId="g2" />);
  expect(screen.getByTestId("gym-exercises")).toBeOnTheScreen();
  expect(screen.queryByText(/New level/)).toBeNull();
});

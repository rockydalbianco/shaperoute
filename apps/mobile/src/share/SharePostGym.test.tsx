/**
 * «Share» on one's own workout at the gym with its card (TASK-669 part A1,
 * ADR-0487, the user's «come da post di MuW, non un poster giallo e basta»,
 * 2026-12-22): «Post» and «Story» at the top, the Feed's card under them, a
 * PNG of each format's own pixels. With the switch off, as the app ships
 * it, the share is the one of before: the yellow tile alone.
 */
import type { GymSession, Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Sharing from "expo-sharing";
import type { ReactNode } from "react";
import { Dimensions, PixelRatio } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

import type { AccountState } from "../account/useAccount";
import { answers as answering } from "../account/testing";
import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import { GYM_CARD_WIDTH, GYM_SHARE_PIXELS, gymCardHeight } from "../gym/gymShareModel";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { space } from "../theme/tokens";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";
import { NIGHT } from "./videoStyle";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
// The switch: off in the app until the user's yes (part A3), on here.
let mockOn = true;
jest.mock("../gym/gymShareOn", () => ({
  get GYM_SHARE_CARD_ON() {
    return mockOn;
  },
}));

const share = jest.mocked(Sharing.shareAsync);
const capture = jest.mocked(captureRef);
const fetchSpy = jest.spyOn(globalThis, "fetch");
/** The fake answers, as the global fetch takes them. */
const answers = (...list: Parameters<typeof answering>) =>
  answering(...list) as unknown as typeof fetch;

const HIDDEN = { includeHiddenElements: true };

const WORKOUT: PostRun = {
  key: "key12345",
  title: "Push day",
  startedAt: "2026-12-22T17:00:00",
  track: [],
  distanceM: 0,
  durationMs: 3_480_000,
  activity: "gym",
};

const SESSION: GymSession = {
  id: "key12345",
  started_at: "2026-12-22T17:00:00Z",
  duration_s: 3_480,
  rests: 0,
  rest_s: 0,
  show_exercises: true,
  heart_avg_bpm: 128,
  heart_max_bpm: 164,
  heart_shown: true,
  sets: [
    {
      exercise: "bench_press",
      kind: "load",
      reps: 8,
      load_kg: 70,
      at_s: 0,
      live: true,
    },
    {
      exercise: "bench_press",
      kind: "load",
      reps: 5,
      load_kg: 80,
      at_s: 90,
      live: true,
    },
    {
      exercise: "lat_pulldown",
      kind: "load",
      reps: 12,
      load_kg: 45,
      at_s: 180,
      live: true,
    },
    { exercise: "plank", kind: "timed", duration_s: 90, at_s: 270, live: true },
    {
      exercise: "back_squat",
      kind: "load",
      reps: 5,
      load_kg: 100,
      at_s: 360,
      live: true,
    },
    {
      exercise: "deadlift",
      kind: "load",
      reps: 5,
      load_kg: 120,
      at_s: 450,
      live: true,
    },
    { exercise: "pull_up", kind: "bodyweight", reps: 8, at_s: 540, live: true },
  ],
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };

const keepPost = jest.fn();

function follows(state: AccountState): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: { state, sessionEnded: () => {} },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

function messages(state: AccountState): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: null,
    recount: jest.fn(),
  };
}

function WithDoor({ children }: { children: ReactNode }) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, keepPost }}>
      {children}
    </ActivitiesContext.Provider>
  );
}

async function show(
  run: PostRun = WORKOUT,
  more: { state?: AccountState; owner?: string } = {},
) {
  const state = more.state ?? SIGNED_IN;
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MessagesContext.Provider value={messages(state)}>
        <FollowsContext.Provider value={follows(state)}>
          <WithDoor>
            <SharePost
              run={run}
              onClose={jest.fn()}
              {...(more.owner === undefined ? {} : { owner: more.owner })}
            />
          </WithDoor>
        </FollowsContext.Provider>
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
}

/** The size in points of a picture of these pixels on this phone: a
 * picture is taken at the screen's pixels a point. */
function pointsOf(pixels: { width: number; height: number }) {
  return {
    width: pixels.width / PixelRatio.get(),
    height: pixels.height / PixelRatio.get(),
  };
}

function answer(body: GymSession) {
  fetchSpy.mockImplementation(answers({ status: 200, body }));
}

beforeEach(() => {
  mockOn = true;
  share.mockClear();
  capture.mockClear();
  keepPost.mockClear();
  fetchSpy.mockReset();
  answer(SESSION);
});

afterAll(() => {
  fetchSpy.mockRestore();
});

describe("with the switch off, as the app ships it", () => {
  beforeEach(() => {
    mockOn = false;
  });

  test("the share is the one of before: the yellow tile, no formats", async () => {
    await show();
    expect(screen.getByTestId("gym-share-picture")).toBeTruthy();
    expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-tile-exercises", HIDDEN)).toHaveTextContent(
      /Bench press/,
    );
    expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
    expect(screen.queryByTestId("share-formats")).toBeNull();
    expect(screen.queryByText("Story")).toBeNull();
    // «Post» is not there either, as a format or as «Post to Feed».
    expect(screen.queryByText("Post")).toBeNull();
  });

  test("«Share» sends the tile at the phone's own pixels, as before", async () => {
    await show();
    await fireEvent.press(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0]?.[1]).toEqual({ format: "png", result: "tmpfile" });
  });
});

test("«Post» and «Story» at the top, and the card in place of the tile", async () => {
  await show();
  expect(screen.getByTestId("share-format-post")).toHaveTextContent("Post");
  expect(screen.getByTestId("share-format-story")).toHaveTextContent("Story");
  expect(screen.getByTestId("share-format-post")).toBeSelected();
  for (const format of ["poster", "photo", "sticker", "video"]) {
    expect(screen.queryByTestId(`share-format-${format}`)).toBeNull();
  }
  expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
    backgroundColor: NIGHT.background,
  });
  expect(screen.queryByTestId("gym-tile", HIDDEN)).toBeNull();
  expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
    "http://api/me/gym-sessions/key12345",
  );
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("the card says who, when and what, with the Feed's numbers and exercises", async () => {
  await show();
  expect(screen.getByTestId("gym-share-name", HIDDEN)).toHaveTextContent("Runner_42");
  expect(screen.getByTestId("gym-share-day", HIDDEN)).toHaveTextContent(
    "Gym · Tue 22 Dec 2026",
  );
  expect(screen.getByTestId("gym-share-title", HIDDEN)).toHaveTextContent("Push day");
  expect(screen.getByTestId("gym-share-time", HIDDEN)).toHaveTextContent("Time58 min");
  expect(screen.getByTestId("gym-share-energy", HIDDEN)).toHaveTextContent(/kcal/);
  expect(screen.getByTestId("gym-share-lifted", HIDDEN)).toHaveTextContent(
    "Lifted2600 kg",
  );
  expect(screen.getByTestId("gym-share-heart", HIDDEN)).toHaveTextContent(
    "Avg heart rate128 bpm",
  );
  expect(screen.getByTestId("gym-share-muscles", HIDDEN)).toBeTruthy();
  // Three exercises on a post, the best set of the bench marked.
  expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(3);
  expect(screen.getByTestId("gym-share-best-set", HIDDEN)).toHaveTextContent(
    "80 kg × 5",
  );
  expect(screen.getByTestId("gym-share-more", HIDDEN)).toHaveTextContent("+ 3 more");
  expect(screen.getByTestId("gym-share-site", HIDDEN)).toHaveTextContent("getmuw.app");
});

/** How wide the page shows a card of `format`: 46 % of the screen's height
 * at the format's shape, never wider than the page. */
function roomFor(format: "post" | "story"): number {
  const window = Dimensions.get("window");
  return Math.min(
    window.width - 2 * space.lg,
    (window.height * 0.46 * GYM_CARD_WIDTH) / gymCardHeight(format),
  );
}

test("the card is shown as large as the page has room for, whole", async () => {
  await show();
  const post = roomFor("post");
  expect(screen.getByTestId("gym-share-card-frame")).toHaveStyle({
    width: post,
    height: (post * gymCardHeight("post")) / GYM_CARD_WIDTH,
  });
  // The picture is taken of the card at its own size, not the page's.
  expect(screen.getByTestId("gym-share-picture")).toHaveStyle(
    pointsOf(GYM_SHARE_PIXELS.post),
  );
  expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("post"),
  });
  await fireEvent.press(screen.getByTestId("share-format-story"));
  const story = roomFor("story");
  expect(story).toBeLessThan(post);
  expect(screen.getByTestId("gym-share-card-frame")).toHaveStyle({
    width: story,
    height: (story * gymCardHeight("story")) / GYM_CARD_WIDTH,
  });
  expect(screen.getByTestId("gym-share-picture")).toHaveStyle(
    pointsOf(GYM_SHARE_PIXELS.story),
  );
  expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
    width: GYM_CARD_WIDTH,
    height: gymCardHeight("story"),
  });
  // A Story has room for five exercises; the workout is not asked again.
  expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(5);
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("«Share» sends a PNG of 1080 × 1350 from «Post» and 1080 × 1920 from «Story»", async () => {
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  // The picture is taken as every other, at the phone's pixels a point:
  // the View it is taken of is laid out at 1080 × 1350 of them.
  expect(capture.mock.calls[0]?.[1]).toEqual({ format: "png", result: "tmpfile" });
  expect(GYM_SHARE_PIXELS.post).toEqual({ width: 1080, height: 1350 });
  expect(screen.getByTestId("gym-share-picture")).toHaveStyle({
    width: 1080 / PixelRatio.get(),
    height: 1350 / PixelRatio.get(),
  });
  expect(share).toHaveBeenLastCalledWith(
    "file:///cache/post.png",
    expect.objectContaining({ mimeType: "image/png" }),
  );

  await fireEvent.press(screen.getByTestId("share-format-story"));
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
  expect(capture.mock.calls[1]?.[1]).toEqual({ format: "png", result: "tmpfile" });
  expect(GYM_SHARE_PIXELS.story).toEqual({ width: 1080, height: 1920 });
  expect(screen.getByTestId("gym-share-picture")).toHaveStyle({
    width: 1080 / PixelRatio.get(),
    height: 1920 / PixelRatio.get(),
  });
  // Nothing of a run's post is kept, and nothing goes to the server.
  expect(keepPost).not.toHaveBeenCalled();
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("none of a run's: tools, video, Strava, «Post to Feed»", async () => {
  await show();
  for (const words of ["Poster", "Video", "Colour", "Numbers", "Emoji", "Music"]) {
    expect(screen.queryByText(words)).toBeNull();
  }
  expect(screen.queryByText(/Strava/)).toBeNull();
  expect(screen.queryByText("Post to Feed")).toBeNull();
  expect(screen.getAllByRole("button", { name: "Share" })).toHaveLength(1);
});

test("with «Show exercises» off the card has the time and the heart rate alone", async () => {
  answer({ ...SESSION, show_exercises: false });
  await show();
  expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-dumbbell", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-time", HIDDEN)).toHaveTextContent("Time58 min");
  expect(screen.getByTestId("gym-share-heart", HIDDEN)).toHaveTextContent(
    "Avg heart rate128 bpm",
  );
  for (const gone of [
    "gym-share-energy",
    "gym-share-lifted",
    "gym-share-muscles",
    "gym-share-exercise",
  ]) {
    expect(screen.queryByTestId(gone, HIDDEN)).toBeNull();
  }
  expect(screen.queryByText(/Bench press|kcal|kg/, HIDDEN)).toBeNull();
});

test("a heart rate hidden on the post is not on the card", async () => {
  answer({ ...SESSION, heart_shown: false });
  await show();
  expect(screen.getByTestId("gym-share-time", HIDDEN)).toBeTruthy();
  expect(screen.queryByTestId("gym-share-heart", HIDDEN)).toBeNull();
  expect(screen.queryByText(/bpm/, HIDDEN)).toBeNull();
});

test("until the API says what the post shows, the card has the time alone", async () => {
  fetchSpy.mockImplementation(answers(new Error("offline")));
  await show();
  expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("gym-share-time", HIDDEN)).toBeTruthy();
  expect(screen.queryByTestId("gym-share-heart", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("gym-share-exercise", HIDDEN)).toBeNull();
});

test("another sport without a track shares as before", async () => {
  await show({ ...WORKOUT, activity: "yoga" });
  expect(screen.queryByTestId("share-formats")).toBeNull();
  expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
  expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
});

test("a swim in a pool shares its tile, with no formats", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: {} }));
  await show({ ...WORKOUT, activity: "swimming", distanceM: 1_000 });
  expect(screen.queryByTestId("share-formats")).toBeNull();
  expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
  expect(screen.getByTestId("pool-share-picture")).toBeTruthy();
});

test("another member's workout has no card", async () => {
  await show(WORKOUT, { owner: "Anna" });
  expect(screen.queryByTestId("share-formats")).toBeNull();
  expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
  expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
});

test("with nobody signed in there is no name to write: the tile", async () => {
  await show(WORKOUT, { state: SIGNED_OUT });
  expect(screen.queryByTestId("share-formats")).toBeNull();
  expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
  expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
  expect(fetchSpy).not.toHaveBeenCalled();
});

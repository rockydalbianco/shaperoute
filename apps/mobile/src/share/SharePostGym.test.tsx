/**
 * «Share» on one's own workout at the gym with its card (TASK-669 part A1,
 * ADR-0487, the user's «come da post di MuW, non un poster giallo e basta»,
 * 2026-12-22): «Post» and «Story» at the top, the Feed's card under them, a
 * PNG of each format's own pixels. With the switch off, as the app ships
 * it, the share is the one of before: the yellow tile alone. The Story has
 * the first photo of the workout's post at its top (part A2), or one chosen
 * from the phone, which stays in the page; the photo as the mock-up has it,
 * and from the Feed the key of one's own post found for the card (part A2b).
 */
import type {
  DrawingPhoto,
  GymSession,
  MyDrawing,
  Session,
} from "@shaperoute/shared-types";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import * as Sharing from "expo-sharing";
import type { ReactNode } from "react";
import { Dimensions, PixelRatio } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

import type { AccountState } from "../account/useAccount";
import { answers as answering } from "../account/testing";
import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import {
  GYM_CARD_WIDTH,
  GYM_SHARE_PHOTO_ROWS,
  GYM_SHARE_PIXELS,
  GYM_SHARE_ROWS,
  gymCardHeight,
} from "../gym/gymShareModel";
import { GYM_PHOTO_WAIT_MS, GYM_STORY_PHOTO_HEIGHT } from "../gym/gymSharePhoto";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import {
  type ChoiceShown,
  DrawingsContext,
  type DrawingsDoor,
  type PhotoShown,
  useDrawingsDoor,
} from "../social/drawingsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { pickDrawingPhoto, type PickedDrawingPhoto } from "../social/pickDrawingPhoto";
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
jest.mock("../social/pickDrawingPhoto", () => ({
  ...jest.requireActual("../social/pickDrawingPhoto"),
  pickDrawingPhoto: jest.fn(),
}));
// The switch: off in the app until the user's yes (part A3), on here.
let mockOn = true;
jest.mock("../gym/gymShareOn", () => ({
  get GYM_SHARE_CARD_ON() {
    return mockOn;
  },
}));

const share = jest.mocked(Sharing.shareAsync);
const pick = jest.mocked(pickDrawingPhoto);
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

// The posts' door (part A2): the photos of the workout's post, this phone's
// and the API's, and its order. None, until a test says otherwise.
const choiceOf = jest.fn<Promise<ChoiceShown | null>, [string]>();
const photosOf = jest.fn<PhotoShown[], [string, readonly DrawingPhoto[]]>();
const orderOf = jest.fn<readonly string[] | null, [string, readonly string[] | null]>();
const keepPhotoOf = jest.fn<boolean, [string, number, string]>();
const keepOrderOf = jest.fn<boolean, [string, readonly string[]]>();
const removePhotoOf = jest.fn<void, [string, number, boolean]>();
const choose = jest.fn<ReturnType<DrawingsDoor["choose"]>, [string, unknown]>();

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
  const noDrawings = useDrawingsDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, keepPost }}>
      <DrawingsContext.Provider
        value={{
          ...noDrawings,
          choiceOf,
          photosOf,
          orderOf,
          keepPhotoOf,
          keepOrderOf,
          removePhotoOf,
          choose,
        }}
      >
        {children}
      </DrawingsContext.Provider>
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

/** A photo of the post kept on this phone, and one only the API has. */
const ON_PHONE = { uri: "data:image/jpeg;base64,PHONE" };
const FROM_API = {
  uri: "http://api/me/activities/key12345/drawing/photos/2?v=1",
  headers: { Authorization: "Bearer token" },
};
const API_PHOTO: DrawingPhoto = {
  n: 2,
  url: "/me/activities/key12345/drawing/photos/2?v=1",
  width: 1080,
  height: 810,
};

/** What the API says of the workout's post: its photos and their order. */
function known(photos: DrawingPhoto[], order: string[] | null = null): ChoiceShown {
  return {
    kind: "known",
    choice: {
      title: "Push day",
      description: null,
      activity: "gym",
      tags: [],
      visibility: "followers",
    },
    waiting: false,
    photos,
    order,
  };
}

/** A photo chosen from the phone, as the picker hands it over. */
function picked(base64: string): PickedDrawingPhoto {
  return { kind: "picked", base64, width: 810, height: 1080 };
}

const photoOf = (base64: string) => `data:image/jpeg;base64,${base64}`;

async function openStory() {
  await fireEvent.press(screen.getByTestId("share-format-story"));
  await act(async () => {});
}

/** The photo the Story shows; null when it has none. */
function storyPhoto() {
  return screen.queryByTestId("gym-share-photo", HIDDEN);
}

/** The photo on the card has come, as the phone says when it is drawn. */
async function drawPhoto() {
  await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "load", {
    nativeEvent: { source: { width: 1080, height: 810 } },
  });
}

function shareButton() {
  return screen.getByRole("button", { name: "Share" });
}

beforeEach(() => {
  mockOn = true;
  share.mockClear();
  capture.mockClear();
  keepPost.mockClear();
  fetchSpy.mockReset();
  answer(SESSION);
  pick.mockReset();
  choiceOf.mockReset().mockResolvedValue(null);
  photosOf.mockReset().mockReturnValue([]);
  orderOf.mockReset().mockImplementation((_key, fromApi) => fromApi);
  keepPhotoOf.mockReset().mockReturnValue(false);
  keepOrderOf.mockReset().mockReturnValue(false);
  removePhotoOf.mockReset();
  choose.mockReset().mockResolvedValue(null);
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

  test("nothing of the Story's photo: no tool, no photo, and nothing more asked", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    choiceOf.mockResolvedValue(known([API_PHOTO]));
    await show();
    expect(screen.queryByTestId("share-tools")).toBeNull();
    expect(screen.queryByText("Change photo")).toBeNull();
    expect(screen.queryByText("Add photo")).toBeNull();
    expect(screen.queryByTestId("gym-share-photo", HIDDEN)).toBeNull();
    // The post is not asked for its photos, here or on the API: the one
    // request is the workout's, as before.
    expect(choiceOf).not.toHaveBeenCalled();
    expect(photosOf).not.toHaveBeenCalled();
    expect(orderOf).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      "http://api/me/gym-sessions/key12345",
    );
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

// ── The photo at the top of the Story (part A2) ──────────────────────────

describe("the Story's photo", () => {
  test("the first photo of the post, from this phone, at the top of the Story", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    await show();
    // «Post» has no photo, and the post is not asked for one yet.
    expect(storyPhoto()).toBeNull();
    expect(choiceOf).not.toHaveBeenCalled();
    expect(screen.queryByTestId("share-tools")).toBeNull();

    await openStory();
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    // As the mock-up: the top 290 of the Story's 640 points, not a band.
    expect(screen.getByTestId("gym-share-photo-room", HIDDEN)).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: GYM_STORY_PHOTO_HEIGHT,
    });
    expect(GYM_STORY_PHOTO_HEIGHT).toBe(290);
    // In the View the picture is taken of, at the Story's own pixels, with
    // its fades: they are in the picture that is shared.
    const picture = screen.getByTestId("gym-share-picture");
    expect(picture).toHaveStyle(pointsOf(GYM_SHARE_PIXELS.story));
    expect(within(picture).getByTestId("gym-share-photo", HIDDEN)).toBeTruthy();
    expect(within(picture).getByTestId("gym-share-fade", HIDDEN)).toBeTruthy();
    expect(within(picture).getByTestId("gym-share-fade-top", HIDDEN)).toBeTruthy();
    expect(within(picture).getByTestId("gym-share-story", HIDDEN)).toHaveStyle({
      width: GYM_CARD_WIDTH,
      height: gymCardHeight("story"),
    });
    // The card is laid over the photo, the Story's own size, without the
    // halo; under the title four exercises, not a Story's five.
    expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
      height: gymCardHeight("story"),
    });
    expect(screen.queryByTestId("gym-share-halo", HIDDEN)).toBeNull();
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(
      GYM_SHARE_PHOTO_ROWS,
    );
    expect(GYM_SHARE_PHOTO_ROWS).toBe(4);
    expect(screen.getByTestId("gym-share-more", HIDDEN)).toHaveTextContent("+ 2 more");
    // Asked by the workout's own key, once.
    expect(choiceOf).toHaveBeenCalledTimes(1);
    expect(choiceOf).toHaveBeenCalledWith("key12345");
    expect(photosOf).toHaveBeenCalledWith("key12345", []);

    // Back on «Post» the photo is gone, and the post is not asked again.
    await fireEvent.press(screen.getByTestId("share-format-post"));
    expect(storyPhoto()).toBeNull();
    expect(screen.getByTestId("gym-share-halo", HIDDEN)).toBeTruthy();
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(
      GYM_SHARE_ROWS.post,
    );
    expect(GYM_SHARE_ROWS).toEqual({ post: 3, story: 5 });
    await openStory();
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    expect(choiceOf).toHaveBeenCalledTimes(1);
  });

  test("a photo only the API has comes when it answers, the first in the post's order", async () => {
    photosOf.mockImplementation((_key, fromApi) => [
      { n: 1, source: ON_PHONE, onPhone: true },
      ...fromApi.map((photo) => ({ n: photo.n, source: FROM_API, onPhone: false })),
    ]);
    let answerPost: (choice: ChoiceShown) => void = () => {};
    choiceOf.mockReturnValue(
      new Promise((resolve) => {
        answerPost = resolve;
      }),
    );
    await show();
    await openStory();
    // This phone's photo at once, with no network.
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);

    await act(async () => {
      answerPost(known([API_PHOTO], ["photo:2", "drawing", "photo:1"]));
    });
    // The post begins with the photo in place 2: that one.
    expect(photosOf).toHaveBeenLastCalledWith("key12345", [API_PHOTO]);
    expect(orderOf).toHaveBeenLastCalledWith("key12345", [
      "photo:2",
      "drawing",
      "photo:1",
    ]);
    expect(storyPhoto()?.props.source).toEqual(FROM_API);
    // Read from the API, never written: one request to it, the workout's.
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(keepPhotoOf).not.toHaveBeenCalled();
  });

  test("with «Show exercises» off the Story with a photo has the time and the heart rate alone", async () => {
    answer({ ...SESSION, show_exercises: false });
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    await show();
    await openStory();
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    // Never more than the post shows, with a photo as without.
    const under = screen.getByTestId("gym-share-under", HIDDEN);
    expect(within(under).getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
    expect(within(under).getByTestId("gym-share-time", HIDDEN)).toHaveTextContent(
      "Time58 min",
    );
    expect(within(under).getByTestId("gym-share-heart", HIDDEN)).toHaveTextContent(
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

  test("without a network the Story has this phone's photo, or none", async () => {
    choiceOf.mockResolvedValue({ kind: "failed", problem: "No network." });
    await show();
    await openStory();
    expect(storyPhoto()).toBeNull();
    // The card alone, whole: a Story's five exercises. No problem is said.
    expect(screen.getByTestId("gym-share-card", HIDDEN)).toHaveStyle({
      height: gymCardHeight("story"),
    });
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(5);
    expect(screen.queryByRole("alert")).toBeNull();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });

  test("a post that cannot be asked at all leaves the Story as it is", async () => {
    choiceOf.mockRejectedValue(new Error("offline"));
    await show();
    await openStory();
    expect(storyPhoto()).toBeNull();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });

  test("«Share» waits for the photo to be drawn: the picture has it, not an empty band", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    await show();
    await openStory();
    expect(shareButton()).toBeDisabled();
    await fireEvent.press(shareButton());
    expect(capture).not.toHaveBeenCalled();

    await drawPhoto();
    expect(shareButton()).toBeEnabled();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0]?.[1]).toEqual({ format: "png", result: "tmpfile" });
    // The photo was in the picture when it was taken.
    expect(
      within(screen.getByTestId("gym-share-picture")).getByTestId(
        "gym-share-photo",
        HIDDEN,
      ),
    ).toBeTruthy();

    // Coming back to the Story, the photo is drawn again before «Share».
    await fireEvent.press(screen.getByTestId("share-format-post"));
    expect(shareButton()).toBeEnabled();
    await openStory();
    expect(shareButton()).toBeDisabled();
    await drawPhoto();
    expect(shareButton()).toBeEnabled();
  });

  describe("a photo that does not come", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test("is given up after six seconds: the Story without it, «Share» free", async () => {
      photosOf.mockImplementation((_key, fromApi) =>
        fromApi.map((photo) => ({ n: photo.n, source: FROM_API, onPhone: false })),
      );
      choiceOf.mockResolvedValue(known([API_PHOTO]));
      await show();
      await openStory();
      expect(storyPhoto()?.props.source).toEqual(FROM_API);
      expect(shareButton()).toBeDisabled();

      await act(async () => {
        jest.advanceTimersByTime(GYM_PHOTO_WAIT_MS - 1);
      });
      expect(storyPhoto()).not.toBeNull();
      expect(shareButton()).toBeDisabled();

      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      // The Story of a post without photos: the card alone, five exercises.
      expect(storyPhoto()).toBeNull();
      expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(5);
      expect(shareButton()).toBeEnabled();
      // The runner chose nothing: nothing is said, and a photo can be added.
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByRole("button", { name: "Add photo" })).toBeTruthy();
    });

    test("the API's photo given up leaves its place to this phone's", async () => {
      photosOf.mockImplementation((_key, fromApi) => [
        ...fromApi.map((photo) => ({ n: photo.n, source: FROM_API, onPhone: false })),
        { n: 3, source: ON_PHONE, onPhone: true },
      ]);
      choiceOf.mockResolvedValue(known([API_PHOTO]));
      await show();
      await openStory();
      expect(storyPhoto()?.props.source).toEqual(FROM_API);
      await act(async () => {
        jest.advanceTimersByTime(GYM_PHOTO_WAIT_MS);
      });
      expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    });

    test("a photo drawn in time is kept", async () => {
      photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
      await show();
      await openStory();
      await drawPhoto();
      await act(async () => {
        jest.advanceTimersByTime(GYM_PHOTO_WAIT_MS * 2);
      });
      expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
      expect(shareButton()).toBeEnabled();
    });
  });

  test("the post's photo that does not open leaves the Story without it", async () => {
    photosOf.mockImplementation((_key, fromApi) =>
      fromApi.map((photo) => ({ n: photo.n, source: FROM_API, onPhone: false })),
    );
    choiceOf.mockResolvedValue(known([API_PHOTO]));
    await show();
    await openStory();
    await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "error");
    expect(storyPhoto()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(shareButton()).toBeEnabled();
  });

  test("another member's workout is never asked for its post's photos", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    choiceOf.mockResolvedValue(known([API_PHOTO]));
    // No card, so no Story: its post is not read, here or on the API.
    await show(WORKOUT, { owner: "Anna" });
    expect(screen.queryByTestId("share-formats")).toBeNull();
    expect(choiceOf).not.toHaveBeenCalled();
    expect(photosOf).not.toHaveBeenCalled();
    expect(storyPhoto()).toBeNull();
  });

  test("a workout not saved yet has no post to ask: the card alone", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    await show({ ...WORKOUT, key: null });
    await openStory();
    expect(choiceOf).not.toHaveBeenCalled();
    expect(photosOf).not.toHaveBeenCalled();
    expect(storyPhoto()).toBeNull();
    expect(screen.getByRole("button", { name: "Add photo" })).toBeTruthy();
  });
});

// ── From «Share» on one's own post in the Feed (part A2b) ───────────────

/** The workout as the Feed hands it to the page: its post's id, no key. */
const POST_ID = "9b1e2c3d-4f5a-4b6c-8d7e-0f1a2b3c4d5e";
const FROM_FEED: PostRun = { ...WORKOUT, key: null, drawingId: POST_ID };

/** The workout's post among the account's own, and another post of it. */
const MY_POST: MyDrawing = {
  ...(myDrawing as MyDrawing),
  key: "key12345",
  id: POST_ID,
};
const OTHER_POST = myDrawing as MyDrawing;

/** The API as the page asks it: the account's posts, and the workout. */
function answerFeed(posts: MyDrawing[] | Error | Promise<Response>) {
  fetchSpy.mockImplementation(async (address) => {
    if (!String(address).endsWith("/me/drawings")) {
      return Response.json(SESSION);
    }
    if (posts instanceof Error) {
      throw posts;
    }
    return Array.isArray(posts) ? Response.json({ drawings: posts }) : posts;
  });
}

/** The addresses asked of the API, in order. */
function asked(): string[] {
  return fetchSpy.mock.calls.map(([address]) => String(address));
}

describe("from «Share» on one's own post in the Feed", () => {
  test("the key of the post is found among the account's, and the card comes whole", async () => {
    answerFeed([OTHER_POST, MY_POST]);
    await show(FROM_FEED);
    // The account's own posts, then the workout by the key found there.
    expect(asked()).toEqual([
      "http://api/me/drawings",
      "http://api/me/gym-sessions/key12345",
    ]);
    expect(screen.getByTestId("gym-share-energy", HIDDEN)).toHaveTextContent(/kcal/);
    expect(screen.getByTestId("gym-share-lifted", HIDDEN)).toHaveTextContent(
      "Lifted2600 kg",
    );
    expect(screen.getByTestId("gym-share-muscles", HIDDEN)).toBeTruthy();
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(3);
    expect(screen.queryByTestId("gym-share-short", HIDDEN)).toBeNull();
  });

  test("the Story has the photo of the post, asked by the key found", async () => {
    answerFeed([MY_POST]);
    photosOf.mockImplementation((key) =>
      key === "key12345" ? [{ n: 1, source: ON_PHONE, onPhone: true }] : [],
    );
    await show(FROM_FEED);
    expect(choiceOf).not.toHaveBeenCalled();
    await openStory();
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    expect(choiceOf).toHaveBeenCalledTimes(1);
    expect(choiceOf).toHaveBeenCalledWith("key12345");
    expect(photosOf).toHaveBeenCalledWith("key12345", []);
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(
      GYM_SHARE_PHOTO_ROWS,
    );
  });

  test("«Share» does not wait for the key: the card as it was until it comes", async () => {
    let answerPosts: (response: Response) => void = () => {};
    answerFeed(
      new Promise<Response>((resolve) => {
        answerPosts = resolve;
      }),
    );
    await show(FROM_FEED);
    // No key yet: the time alone, as the Feed's page always was.
    expect(asked()).toEqual(["http://api/me/drawings"]);
    expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-time", HIDDEN)).toBeTruthy();
    expect(shareButton()).toBeEnabled();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(capture).toHaveBeenCalledTimes(1);

    // The key comes: the card is whole from then on.
    await act(async () => {
      answerPosts(Response.json({ drawings: [MY_POST] }));
    });
    await act(async () => {});
    expect(asked()).toEqual([
      "http://api/me/drawings",
      "http://api/me/gym-sessions/key12345",
    ]);
    expect(screen.getAllByTestId("gym-share-exercise", HIDDEN)).toHaveLength(3);
  });

  test("the account's posts are asked once, however many times the format changes", async () => {
    answerFeed([MY_POST]);
    await show(FROM_FEED);
    for (let again = 0; again < 3; again += 1) {
      await openStory();
      await fireEvent.press(screen.getByTestId("share-format-post"));
      await act(async () => {});
    }
    expect(asked()).toEqual([
      "http://api/me/drawings",
      "http://api/me/gym-sessions/key12345",
    ]);
    expect(choiceOf).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["a post that is not among the account's", [OTHER_POST]],
    ["no network", new Error("offline")],
    ["an error of the API", Promise.resolve(Response.json({}, { status: 500 }))],
  ])("%s: the page is as it was, with the time alone", async (_name, posts) => {
    answerFeed(posts);
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    await show(FROM_FEED);
    // Asked once, and nothing else: no key, no workout to read.
    expect(asked()).toEqual(["http://api/me/drawings"]);
    expect(screen.getByTestId("gym-share-short", HIDDEN)).toBeTruthy();
    expect(screen.getByTestId("gym-share-time", HIDDEN)).toHaveTextContent(
      "Time58 min",
    );
    expect(screen.queryByTestId("gym-share-exercise", HIDDEN)).toBeNull();
    // The Story has no photo of the post, and one can be added.
    await openStory();
    expect(storyPhoto()).toBeNull();
    expect(choiceOf).not.toHaveBeenCalled();
    expect(photosOf).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Add photo" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(asked()).toEqual(["http://api/me/drawings"]);
  });

  test("a page that has its key asks nothing of the account's posts", async () => {
    answerFeed([MY_POST]);
    // From «My activities», or as the workout ends: the key, and the id too.
    await show({ ...WORKOUT, drawingId: POST_ID });
    await openStory();
    expect(asked()).toEqual(["http://api/me/gym-sessions/key12345"]);
  });

  test("another member's post is never asked for its key", async () => {
    answerFeed([MY_POST]);
    await show(FROM_FEED, { owner: "Anna" });
    expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
    expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(choiceOf).not.toHaveBeenCalled();
  });

  test("with nobody signed in nothing is asked", async () => {
    answerFeed([MY_POST]);
    await show(FROM_FEED, { state: SIGNED_OUT });
    expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("another sport's post is not looked for", async () => {
    answerFeed([MY_POST]);
    await show({ ...FROM_FEED, activity: "yoga" });
    expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("with the switch off nothing is asked: the tile, as the Feed's page was", async () => {
    mockOn = false;
    answerFeed([MY_POST]);
    await show(FROM_FEED);
    expect(screen.getByTestId("gym-tile", HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId("gym-share-card", HIDDEN)).toBeNull();
    expect(screen.queryByTestId("share-formats")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(choiceOf).not.toHaveBeenCalled();
    expect(photosOf).not.toHaveBeenCalled();
  });
});

describe("«Change photo» and «Add photo»", () => {
  test("a Story without a photo has «Add photo»; «Post» has no tool", async () => {
    await show();
    expect(screen.queryByTestId("share-tools")).toBeNull();
    await openStory();
    // Written, and read out by a screen reader, by the same name.
    const tool = screen.getByRole("button", { name: "Add photo" });
    expect(tool).toHaveTextContent("Add photo");
    expect(tool.props.accessibilityLabel).toBe("Add photo");
    expect(tool.props.accessibilityState).toEqual({ expanded: false });
    expect(screen.queryByText("Change photo")).toBeNull();
    expect(
      within(screen.getByTestId("share-tools")).getAllByRole("button"),
    ).toHaveLength(1);

    await fireEvent.press(tool);
    expect(
      screen.getByRole("button", { name: "Add photo" }).props.accessibilityState,
    ).toEqual({ expanded: true });
    // From the phone, as «Photo»'s of a run.
    expect(screen.getByRole("button", { name: "Choose a photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Take a photo" })).toBeTruthy();

    // The panel does not follow to «Post».
    await fireEvent.press(screen.getByTestId("share-format-post"));
    expect(screen.queryByTestId("share-tools")).toBeNull();
    expect(screen.queryByText("Choose a photo")).toBeNull();
  });

  test("a photo added from the phone goes to the top of the Story and stays in the page", async () => {
    pick.mockResolvedValue(picked("MINE"));
    await show();
    await openStory();
    await fireEvent.press(screen.getByRole("button", { name: "Add photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    expect(pick).toHaveBeenCalledWith("library");
    await waitFor(() =>
      expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("MINE") }),
    );
    // The panel closes, and the tool changes the photo now.
    expect(screen.queryByText("Choose a photo")).toBeNull();
    const tool = screen.getByRole("button", { name: "Change photo" });
    expect(tool.props.accessibilityLabel).toBe("Change photo");
    expect(screen.queryByText("Add photo")).toBeNull();

    await drawPhoto();
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    // It is not a photo of the post, and nothing of it goes to the server:
    // the one request is still the workout's.
    expect(keepPhotoOf).not.toHaveBeenCalled();
    expect(keepOrderOf).not.toHaveBeenCalled();
    expect(removePhotoOf).not.toHaveBeenCalled();
    expect(choose).not.toHaveBeenCalled();
    expect(keepPost).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      "http://api/me/gym-sessions/key12345",
    );
    // «Post» stays without a photo.
    await fireEvent.press(screen.getByTestId("share-format-post"));
    expect(storyPhoto()).toBeNull();
  });

  test("«Change photo» puts the phone's photo in place of the post's, from the camera too", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    pick.mockResolvedValue(picked("TAKEN"));
    await show();
    await openStory();
    await drawPhoto();
    await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Take a photo" }));
    expect(pick).toHaveBeenCalledWith("camera");
    await waitFor(() =>
      expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("TAKEN") }),
    );
    // The new photo is not drawn yet: «Share» waits for it, not the old one.
    expect(shareButton()).toBeDisabled();
    await drawPhoto();
    expect(shareButton()).toBeEnabled();
    // The post keeps its own photo.
    expect(keepPhotoOf).not.toHaveBeenCalled();
    expect(removePhotoOf).not.toHaveBeenCalled();
  });

  test("two photos changed in a hurry: the last one chosen stays", async () => {
    const waiting: ((photo: PickedDrawingPhoto) => void)[] = [];
    pick.mockImplementation(
      () =>
        new Promise((resolve) => {
          waiting.push(resolve);
        }),
    );
    await show();
    await openStory();
    await fireEvent.press(screen.getByRole("button", { name: "Add photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Take a photo" }));
    expect(waiting).toHaveLength(2);
    // The second choice comes first, the first one late: the second stays.
    await act(async () => {
      waiting[1]?.(picked("SECOND"));
    });
    expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("SECOND") });
    await act(async () => {
      waiting[0]?.(picked("FIRST"));
    });
    expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("SECOND") });
  });

  test("the photo drawn must be the one on the card, not the one before it", async () => {
    pick.mockResolvedValueOnce(picked("ONE")).mockResolvedValueOnce(picked("TWO"));
    await show();
    await openStory();
    await fireEvent.press(screen.getByRole("button", { name: "Add photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    await waitFor(() =>
      expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("ONE") }),
    );
    await drawPhoto();
    expect(shareButton()).toBeEnabled();
    await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    await waitFor(() =>
      expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("TWO") }),
    );
    expect(shareButton()).toBeDisabled();
    await drawPhoto();
    expect(shareButton()).toBeEnabled();
  });

  test("a choice given up changes nothing; a refused camera says why", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    pick
      .mockResolvedValueOnce({ kind: "cancelled" })
      .mockResolvedValueOnce({ kind: "denied" });
    await show();
    await openStory();
    await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    await act(async () => {});
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
    expect(screen.queryByRole("alert")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Take a photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/camera is off/);
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
  });

  test("a chosen photo that does not open says so, and the post's comes back", async () => {
    photosOf.mockReturnValue([{ n: 1, source: ON_PHONE, onPhone: true }]);
    pick.mockResolvedValue(picked("BROKEN"));
    await show();
    await openStory();
    await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    await waitFor(() =>
      expect(storyPhoto()?.props.source).toEqual({ uri: photoOf("BROKEN") }),
    );
    await fireEvent(screen.getByTestId("gym-share-photo", HIDDEN), "error");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not open the picture. Try again.",
    );
    expect(storyPhoto()?.props.source).toEqual(ON_PHONE);
  });
});

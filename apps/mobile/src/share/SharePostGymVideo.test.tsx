/// <reference types="node" />

/**
 * «Video» on one's own workout at the gym (TASK-669 part B2, ADR-0487): the
 * third format of its card, with the switch `GYM_SHARE_VIDEO_ON`. Off, as
 * the app ships it, the page is the one of before: «Post» and «Story». On,
 * the video plays small in the page, has «Music» as its only tool, and
 * «Share» makes an MP4 of the gym's own name from what the post shows, once
 * the API has said what that is. The pictures are `gymVideo.test.ts`'s:
 * here the scene is a stand-in of two pictures, but for the last test.
 */
import type { GymSession, Session } from "@shaperoute/shared-types";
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
import { readFileSync } from "fs";
import { join } from "path";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import {
  GYM_VIDEO_COLORS,
  GYM_VIDEO_FILE,
  type GymVideo,
  gymVideoScene,
} from "../gym/gymVideo";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { audioTrackOf } from "./m4a";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";
import { useTogether } from "./useTogether";
import { VIDEO_FILE } from "./videoFile";
import { musicTrack } from "./videoMusic";
import { makeCall, playCall, type VideoPageMessage } from "./videoPage";
import { PREVIEW_DELAY_MS } from "./VideoPreview";
import type { VideoOp, VideoScene } from "./videoScene";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("react-native-webview");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("./videoMusic", () => ({
  ...jest.requireActual<typeof import("./videoMusic")>("./videoMusic"),
  musicTrack: jest.fn(),
}));
const mockPlayer = {
  play: jest.fn(),
  pause: jest.fn(),
  replace: jest.fn(),
  remove: jest.fn(),
  seekTo: jest.fn(() => Promise.resolve()),
};
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(() => mockPlayer) }));
jest.mock("./useTogether", () => ({
  useTogether: jest.fn(() => ({ state: { kind: "none" }, page: null })),
}));
jest.mock("../gym/gymVideo", () => ({
  ...jest.requireActual<typeof import("../gym/gymVideo")>("../gym/gymVideo"),
  gymVideoScene: jest.fn(),
}));
// The switches: the card on, the video as each test says.
let mockVideoOn = true;
jest.mock("../gym/gymShareOn", () => ({
  GYM_SHARE_CARD_ON: true,
  get GYM_SHARE_VIDEO_ON() {
    return mockVideoOn;
  },
}));

const { written } =
  jest.requireMock<typeof import("../../__mocks__/expo-file-system")>(
    "expo-file-system",
  );
const { injectJavaScript: inject } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );
const realScene =
  jest.requireActual<typeof import("../gym/gymVideo")>("../gym/gymVideo").gymVideoScene;
const share = jest.mocked(Sharing.shareAsync);
const available = jest.mocked(Sharing.isAvailableAsync);
const track = jest.mocked(musicTrack);
const make = jest.mocked(gymVideoScene);
const together = jest.mocked(useTogether);
const fetchSpy = jest.spyOn(globalThis, "fetch");
/** The app's «Energy», as the phone reads it. */
const ENERGY = audioTrackOf(
  new Uint8Array(readFileSync(join(__dirname, "../../assets/music/energy.m4a"))),
);

const HIDDEN = { includeHiddenElements: true };

const WORKOUT: PostRun = {
  key: "key12345",
  title: "Push day",
  startedAt: "2026-12-22T17:00:00",
  track: [],
  distanceM: 0,
  durationMs: 3_480_000,
  activity: "gym",
  drawingId: "drawing-1",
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
      exercise: "lat_pulldown",
      kind: "load",
      reps: 12,
      load_kg: 45,
      at_s: 180,
      live: true,
    },
  ],
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };
const NAME = (session as Session).user.username;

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

async function show(more: { state?: AccountState; owner?: string } = {}) {
  const state = more.state ?? SIGNED_IN;
  const shown = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MessagesContext.Provider value={messages(state)}>
        <FollowsContext.Provider value={follows(state)}>
          <WithDoor>
            <SharePost
              run={WORKOUT}
              onClose={jest.fn()}
              {...(more.owner === undefined ? {} : { owner: more.owner })}
            />
          </WithDoor>
        </FollowsContext.Provider>
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
  return shown;
}

/** The page on «Video»; with `answered`, once the API has said what the
 * post shows, which is when «Share» is free. */
async function onVideo(answered = true) {
  await show();
  await fireEvent.press(screen.getByTestId("share-format-video"));
  await act(async () => {});
  if (answered) {
    await waitFor(() => expect(shareButton()).toBeEnabled());
  }
}

/** The API answers every request with this workout. */
function answer(body: GymSession) {
  fetchSpy.mockImplementation(async () => Response.json(body));
}

/** The requests made, as «METHOD address». */
function asked(): string[] {
  return fetchSpy.mock.calls.map(
    ([address, init]) => `${init?.method ?? "GET"} ${String(address)}`,
  );
}

/** The formats and the tools on the page, by their test names. */
function named(prefix: string): string[] {
  return screen
    .queryAllByTestId(new RegExp(`^${prefix}`))
    .map((one) => String(one.props.testID));
}

/** The yellow «Share» at the foot of the page. */
function shareButton() {
  return within(screen.getByTestId("post-actions")).getByRole("button");
}

function base64(bytes: number[]): string {
  return Buffer.from(bytes).toString("base64");
}

/** What the hidden page that makes the video would say. */
async function page(message: VideoPageMessage) {
  await fireEvent(screen.getByTestId("run-video", HIDDEN), "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
}

/** The page is ready, makes two pictures and is done: a workout's video
 * has no map to wait for. */
async function twoPictures() {
  await page({ type: "ready", codec: "avc1.42e028" });
  await page({ type: "config", avcC: base64([1, 0x42, 0xe0, 0x28]) });
  await page({
    type: "chunks",
    list: [
      { key: true, time: 0, data: base64([0, 0, 0, 2, 0x65, 0x88]) },
      { key: false, time: 33_333, data: base64([0, 0, 0, 1, 0x41]) },
    ],
  });
  await page({ type: "done", frames: 2, ms: {} });
}

/** What was told to the pages, the preview's and the maker's. */
function told(): string[] {
  return inject.mock.calls.map(([call]) => call);
}

/** Whether the file has a track of sound. */
function hasSound(file: Uint8Array): boolean {
  return Buffer.from(file).includes("soun");
}

function file(name: string): Uint8Array | undefined {
  return written.get(`file:///cache/${name}`) as unknown as Uint8Array | undefined;
}

/** A scene of two pictures that says what it was made from. */
function standIn(video: GymVideo): VideoScene {
  const word = (text: string): VideoOp => ({
    k: "text",
    text,
    x: 540,
    y: 960,
    size: 60,
    weight: 700,
    tracking: 0,
    color: "ink",
    align: "center",
    maxWidth: 900,
    lines: 1,
    alpha: 1,
  });
  return {
    width: 1080,
    height: 1920,
    fps: 30,
    look: "2d",
    colors: GYM_VIDEO_COLORS,
    map: null,
    paths: [],
    character: null,
    frames: [
      [word(video.name)],
      [word(video.card.exercises ? "with the exercises" : "the time alone")],
    ],
  };
}

/** What the last scene was made from, and the scene. */
function lastVideo(): GymVideo {
  const calls = make.mock.calls;
  if (calls.length === 0) {
    throw new Error("No scene was made");
  }
  return calls[calls.length - 1][0];
}

function lastScene(): VideoScene {
  return make.mock.results[make.mock.results.length - 1].value as VideoScene;
}

beforeEach(() => {
  mockVideoOn = true;
  share.mockClear();
  available.mockClear();
  inject.mockClear();
  keepPost.mockClear();
  together.mockClear();
  written.clear();
  track.mockReset();
  track.mockResolvedValue(ENERGY);
  make.mockReset();
  make.mockImplementation(standIn);
  Object.values(mockPlayer).forEach((call) => call.mockClear());
  fetchSpy.mockReset();
  answer(SESSION);
});

afterAll(() => {
  fetchSpy.mockRestore();
});

describe("with the video's switch off, as the app ships it", () => {
  it("the page is the one of before: «Post» and «Story», no «Video», no scene", async () => {
    mockVideoOn = false;
    await show();
    expect(named("share-format-")).toEqual(["share-format-post", "share-format-story"]);
    expect(make).not.toHaveBeenCalled();
    expect(screen.queryByTestId("video-preview")).toBeNull();
    // The card's own request, and no other.
    expect(asked()).toEqual(["GET http://api/me/gym-sessions/key12345"]);
  });
});

describe("«Video» of one's own workout at the gym", () => {
  it("is the third format, and nothing is made until it is opened", async () => {
    await show();
    expect(named("share-format-")).toEqual([
      "share-format-post",
      "share-format-story",
      "share-format-video",
    ]);
    // The page opens on «Post», as before: the card, and its one request.
    expect(screen.queryByTestId("video-preview")).toBeNull();
    expect(make).not.toHaveBeenCalled();
    expect(asked()).toEqual(["GET http://api/me/gym-sessions/key12345"]);
  });

  it("plays small in the page, with «Music» as its only tool", async () => {
    await onVideo();
    expect(screen.getByTestId("video-preview")).toBeOnTheScreen();
    expect(named("share-tool-")).toEqual(["share-tool-music"]);
    expect(screen.getByRole("button", { name: "Music" })).toBeOnTheScreen();
    // The preview's page plays the workout's scene: at once, with no map to
    // wait for, and what the API said a moment later, as a run's edits.
    await fireEvent(screen.getByTestId("video-preview-page"), "message", {
      nativeEvent: { data: JSON.stringify({ type: "ready" }) },
    });
    expect(told()[0].startsWith("window.muwVideo.play(")).toBe(true);
    await act(async () => {
      await new Promise((done) => setTimeout(done, PREVIEW_DELAY_MS + 100));
    });
    expect(told()[told().length - 1]).toBe(playCall(JSON.stringify(lastScene())));
    expect(told()[told().length - 1]).toContain("with the exercises");
  });

  it("is asked of nobody but the workout: no «Together»", async () => {
    await onVideo();
    // The workout has a post in the Feed, and still nobody is looked for.
    expect(together).toHaveBeenCalled();
    expect(together.mock.calls.every(([drawingId]) => drawingId === null)).toBe(true);
    // The card's request and the video's, of the same workout.
    expect(asked()).toEqual([
      "GET http://api/me/gym-sessions/key12345",
      "GET http://api/me/gym-sessions/key12345",
    ]);
  });

  it("«Share» waits until the API has said what the post shows", async () => {
    const waiting: ((response: Response) => void)[] = [];
    fetchSpy.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          waiting.push(resolve);
        }),
    );
    await onVideo(false);
    expect(shareButton()).toBeDisabled();
    // Meanwhile the video is the time alone, as the card is.
    expect(lastVideo().card.exercises).toBe(false);
    await fireEvent.press(shareButton());
    expect(available).not.toHaveBeenCalled();
    expect(screen.queryByTestId("run-video", HIDDEN)).toBeNull();
    await act(async () => {
      waiting.forEach((give) => give(Response.json(SESSION)));
    });
    expect(shareButton()).toBeEnabled();
    expect(lastVideo().card.exercises).toBe(true);
  });

  it("is made from what the card has, into a file of the gym's own name, without sound", async () => {
    await onVideo();
    expect(lastVideo().name).toBe(NAME);
    expect(lastVideo().day).toBe(dayLabel("2026-12-22T17:00:00"));
    expect(lastVideo().title).toBe("Push day");
    expect(lastVideo().durationS).toBe(3_480);
    expect(lastVideo().card.exercises).toBe(true);
    expect(lastVideo().card.rows.length).toBeGreaterThan(0);

    await fireEvent.press(shareButton());
    expect(screen.getByText("Making the video… 0%")).toBeOnTheScreen();
    expect(shareButton()).toBeDisabled();
    await page({ type: "ready", codec: "avc1.42e028" });
    // No map to wait for: the pictures are asked at once, the scene's own.
    expect(told()).toContain(makeCall(JSON.stringify(lastScene())));
    await page({ type: "progress", frames: 1 });
    expect(screen.getByText("Making the video… 50%")).toBeOnTheScreen();
    await page({ type: "config", avcC: base64([1, 0x42, 0xe0, 0x28]) });
    await page({
      type: "chunks",
      list: [
        { key: true, time: 0, data: base64([0, 0, 0, 2, 0x65, 0x88]) },
        { key: false, time: 33_333, data: base64([0, 0, 0, 1, 0x41]) },
      ],
    });
    await page({ type: "done", frames: 2, ms: {} });

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(
      `file:///cache/${GYM_VIDEO_FILE}`,
      expect.objectContaining({ mimeType: "video/mp4", UTI: "public.mpeg-4" }),
    );
    const made = file(GYM_VIDEO_FILE);
    expect(made).toBeDefined();
    expect(String.fromCharCode(...(made ?? new Uint8Array()).subarray(4, 8))).toBe(
      "ftyp",
    );
    expect(hasSound(made ?? new Uint8Array())).toBe(false);
    expect(track).not.toHaveBeenCalled();
    // Not a run's file, and nothing of a run's post to keep.
    expect(file(VIDEO_FILE)).toBeUndefined();
    expect(keepPost).not.toHaveBeenCalled();
    expect(screen.queryByTestId("run-video", HIDDEN)).toBeNull();
    expect(shareButton()).toBeEnabled();
    expect(
      within(screen.getByTestId("post-actions")).getByText("Share"),
    ).toBeOnTheScreen();
  });

  it("takes the track chosen in «Music»", async () => {
    await onVideo();
    await fireEvent.press(screen.getByTestId("share-tool-music"));
    // «None» and the ten tracks, as for a run's video.
    expect(screen.getAllByRole("radio")).toHaveLength(11);
    expect(screen.getByRole("radio", { name: "None" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Fiesta" }));
    expect(screen.getByRole("radio", { name: "Fiesta" })).toBeChecked();
    await fireEvent.press(shareButton());
    // The track stops while the video is made.
    expect(mockPlayer.pause).toHaveBeenCalled();
    await twoPictures();
    expect(track).toHaveBeenCalledWith("fiesta");
    expect(share).toHaveBeenCalledTimes(1);
    expect(hasSound(file(GYM_VIDEO_FILE) ?? new Uint8Array())).toBe(true);
  });

  it("has no exercise when the post hides them", async () => {
    answer({ ...SESSION, show_exercises: false });
    await onVideo();
    expect(shareButton()).toBeEnabled();
    expect(lastVideo().card.exercises).toBe(false);
    expect(lastVideo().card.rows).toEqual([]);
    await fireEvent.press(shareButton());
    await page({ type: "ready", codec: "avc1.42e028" });
    const call = told().find((one) => one.startsWith("window.muwVideo.make("));
    expect(call).toContain("the time alone");
    expect(call).not.toContain("with the exercises");
  });

  it("is not there on another member's workout, nor without an account", async () => {
    const other = await show({ owner: "Anna" });
    expect(named("share-format-")).toEqual([]);
    await other.unmount();
    await show({ state: SIGNED_OUT });
    expect(named("share-format-")).toEqual([]);
    expect(make).not.toHaveBeenCalled();
  });

  it("goes the same way with the real pictures: twelve seconds, 1080 × 1920", async () => {
    make.mockImplementation(realScene);
    await onVideo();
    const scene = lastScene();
    expect([scene.width, scene.height, scene.frames.length / scene.fps]).toEqual([
      1080, 1920, 12,
    ]);
    await fireEvent.press(shareButton());
    await page({ type: "ready", codec: "avc1.42e028" });
    const expected = makeCall(JSON.stringify(scene));
    expect(told().some((call) => call === expected)).toBe(true);
    await page({ type: "config", avcC: base64([1, 0x42, 0xe0, 0x28]) });
    await page({
      type: "chunks",
      list: [
        { key: true, time: 0, data: base64([0, 0, 0, 2, 0x65, 0x88]) },
        { key: false, time: 33_333, data: base64([0, 0, 0, 1, 0x41]) },
      ],
    });
    await page({ type: "done", frames: 360, ms: {} });
    expect(share).toHaveBeenCalledWith(
      `file:///cache/${GYM_VIDEO_FILE}`,
      expect.anything(),
    );
  });
});

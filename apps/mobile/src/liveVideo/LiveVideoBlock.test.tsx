/**
 * The video at the top of a live's page (TASK-667 part B, the user's
 * choices 6 and 7): YouTube plays here, at a touch and not before; Twitch
 * is only a button that opens it outside MuW; under the player the button,
 * the line about the delay and, for who watches, «Report video».
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import {
  LiveVideoBlock,
  LiveVideoUnder,
  PLAYER_MOST_OF_HEIGHT,
  playerWidth,
} from "./LiveVideoBlock";
import type { LiveVideo } from "./liveVideoLink";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const YOUTUBE: LiveVideo = { platform: "youtube", videoId: "dQw4w9WgXcQ" };
const OTHER: LiveVideo = { platform: "youtube", videoId: "aaaaaaaaaaa" };
const TWITCH: LiveVideo = { platform: "twitch", channel: "muw_live" };

afterEach(() => {
  jest.restoreAllMocks();
});

async function under(video: LiveVideo, mine = false) {
  const openOutside = jest.fn();
  await render(
    <LiveVideoUnder
      video={video}
      mine={mine}
      shareId="share"
      apiUrl="http://api"
      token="t"
      openOutside={openOutside}
    />,
  );
  return openOutside;
}

test("opening a live asks YouTube for nothing: a box of MuW with its name", async () => {
  await render(<LiveVideoBlock video={YOUTUBE} />);
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.queryByTestId("live-video-player")).toBeNull();
  expect(screen.getByRole("button", { name: "YouTube" })).toBeOnTheScreen();
});

test("the player comes at a touch on the box, in its place", async () => {
  await render(<LiveVideoBlock video={YOUTUBE} />);
  await fireEvent.press(screen.getByRole("button", { name: "YouTube" }));
  expect(screen.getByTestId("live-video-webview")).toBeOnTheScreen();
  expect(screen.queryByTestId("live-video-start")).toBeNull();
});

test("another video is another box: the player of the one before is gone", async () => {
  const shown = await render(<LiveVideoBlock video={YOUTUBE} />);
  await fireEvent.press(screen.getByRole("button", { name: "YouTube" }));
  await shown.rerender(<LiveVideoBlock video={OTHER} />);
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.getByRole("button", { name: "YouTube" })).toBeOnTheScreen();
});

function appStates() {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (state: AppStateStatus) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  return (state: AppStateStatus) =>
    act(async () => listeners.forEach((one) => one(state)));
}

test("on Android a player left behind goes back to the box: no sound goes on", async () => {
  const becomes = appStates();
  await render(<LiveVideoBlock video={YOUTUBE} os="android" />);
  await fireEvent.press(screen.getByRole("button", { name: "YouTube" }));
  expect(screen.getByTestId("live-video-webview")).toBeOnTheScreen();
  await becomes("background");
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  await becomes("active");
  // Back in front: it starts again only at a touch.
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.getByRole("button", { name: "YouTube" })).toBeOnTheScreen();
});

test("on iPhone the player stays: the system stops what plays in a page", async () => {
  const becomes = appStates();
  await render(<LiveVideoBlock video={YOUTUBE} os="ios" />);
  await fireEvent.press(screen.getByRole("button", { name: "YouTube" }));
  await becomes("background");
  expect(screen.getByTestId("live-video-webview")).toBeOnTheScreen();
});

test("a video of Twitch has no player in MuW, and no box", async () => {
  await render(<LiveVideoBlock video={TWITCH} />);
  expect(screen.queryByTestId("live-video-block")).toBeNull();
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
});

test("an id that is not one shows nothing", async () => {
  const bad: LiveVideo = { platform: "youtube", videoId: 'x"><script>' };
  await render(<LiveVideoBlock video={bad} />);
  expect(screen.queryByTestId("live-video-block")).toBeNull();
  await under(bad);
  expect(screen.queryByTestId("live-video-under")).toBeNull();
});

test("the player takes the width, but never most of a low screen", () => {
  // A phone upright: the whole width.
  expect(playerWidth(393, 852)).toBe(393);
  // A tablet on its side: 16:9 within the share of the height.
  const wide = playerWidth(1280, 800);
  expect(wide).toBeLessThan(1280);
  expect((wide * 9) / 16).toBeLessThanOrEqual(800 * PLAYER_MOST_OF_HEIGHT + 1);
  // A phone on its side: YouTube's least height still.
  expect((playerWidth(852, 393) * 9) / 16).toBeGreaterThanOrEqual(199);
});

test("under a video of YouTube: the button, the line, the report", async () => {
  const openOutside = await under(YOUTUBE);
  expect(
    screen.getByText("The video can be a little behind the numbers."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Report video" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("link", { name: "Watch on YouTube" }));
  expect(openOutside).toHaveBeenCalledWith(
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  );
});

test("under a video of Twitch: the button that opens it outside", async () => {
  const openOutside = await under(TWITCH);
  await fireEvent.press(screen.getByRole("link", { name: "Watch on Twitch" }));
  expect(openOutside).toHaveBeenCalledWith("https://www.twitch.tv/muw_live");
});

test("who shares has nothing to report", async () => {
  await under(YOUTUBE, true);
  expect(screen.getByRole("link", { name: "Watch on YouTube" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Report video" })).toBeNull();
});

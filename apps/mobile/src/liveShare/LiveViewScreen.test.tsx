import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { LiveViewScreen } from "./LiveViewScreen";
import { EMPTY_VIEW, type LiveViewState } from "./useLiveView";

// «Cheer» under the numbers of a live (TASK-592 part E1): only when the
// opener says whose it is, and only while it goes on.

let mockView: LiveViewState = EMPTY_VIEW;
jest.mock("./useLiveView", () => ({
  ...jest.requireActual("./useLiveView"),
  useLiveView: () => mockView,
}));
jest.mock("../map/MapView", () => ({ MapView: () => null }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const ADA = "7d1c2a9e-1111-4c2b-9f00-2a3b4c5d6e7f";

async function show(status: LiveViewState["status"], cheerTo?: string) {
  mockView = {
    ...EMPTY_VIEW,
    status,
    stats: { distance_m: 1500, duration_s: 570 } as LiveViewState["stats"],
    updatedAt: new Date(0).toISOString(),
  };
  await render(
    <LiveViewScreen
      shareId="share"
      apiUrl="http://api"
      token="t"
      name="Ada_runs"
      cheerTo={cheerTo}
      onClose={() => {}}
      now={() => 5_000}
    />,
  );
}

test("a live going on, opened knowing whose: «Cheer»", async () => {
  await show("live", ADA);
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
});

test("paused is still going on", async () => {
  await show("paused", ADA);
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
});

test("opened without knowing whose, or over: no «Cheer»", async () => {
  await show("live");
  expect(screen.queryByRole("button", { name: "Cheer" })).toBeNull();
  for (const over of ["finished", "stopped", "expired", "gone", null] as const) {
    await show(over, ADA);
    expect(screen.queryByRole("button", { name: "Cheer" })).toBeNull();
  }
});

// TASK-667 part B: the live video at the top, only with the video on in
// the app; the data under it, as it is.
async function showVideo(
  video: LiveViewState["video"],
  videoOn: boolean | undefined,
  videoMine = false,
) {
  mockView = {
    ...EMPTY_VIEW,
    status: "live",
    stats: { distance_m: 1500, duration_s: 570 } as LiveViewState["stats"],
    updatedAt: new Date(0).toISOString(),
    video,
    videoMine,
  };
  await render(
    <LiveViewScreen
      shareId="share"
      apiUrl="http://api"
      token="t"
      name="Ada_runs"
      onClose={() => {}}
      now={() => 5_000}
      videoOn={videoOn}
    />,
  );
}

const YOUTUBE = { platform: "youtube" as const, videoId: "dQw4w9WgXcQ" };

test("off in the app: a live with a video shows none", async () => {
  await showVideo(YOUTUBE, undefined);
  expect(screen.queryByTestId("live-video-block")).toBeNull();
  expect(screen.queryByTestId("live-video-under")).toBeNull();
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.queryByTestId("live-view-under-video")).toBeNull();
  expect(screen.getByTestId("live-view-numbers")).toBeOnTheScreen();
});

test("on: the video's box under the title row, the numbers still there, no tabs", async () => {
  await showVideo(YOUTUBE, true);
  // YouTube is asked for nothing until the box is touched.
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.getByRole("button", { name: "YouTube" })).toBeOnTheScreen();
  expect(screen.getByRole("link", { name: "Watch on YouTube" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Report video" })).toBeOnTheScreen();
  expect(screen.getByTestId("live-view-numbers")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  expect(screen.queryByText("Data")).toBeNull();
  expect(screen.queryByText("Chat")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "YouTube" }));
  expect(screen.getByTestId("live-video-webview")).toBeOnTheScreen();
});

test("on: what is under the player scrolls, the player does not", async () => {
  await showVideo(YOUTUBE, true);
  const scrolled = screen.getByTestId("live-view-under-video");
  expect(within(scrolled).getByTestId("live-view-numbers")).toBeOnTheScreen();
  expect(within(scrolled).getByTestId("live-video-under")).toBeOnTheScreen();
  expect(within(scrolled).queryByTestId("live-video-block")).toBeNull();
  expect(screen.getByTestId("live-video-block")).toBeOnTheScreen();
});

test("on, a live without a video: no player, nothing of a video", async () => {
  await showVideo(null, true);
  expect(screen.queryByTestId("live-video-block")).toBeNull();
  expect(screen.queryByTestId("live-video-under")).toBeNull();
  expect(screen.getByTestId("live-view-numbers")).toBeOnTheScreen();
  // The data are where they are with a video: the map is not made again
  // when one comes or goes.
  expect(
    within(screen.getByTestId("live-view-under-video")).getByTestId(
      "live-view-numbers",
    ),
  ).toBeOnTheScreen();
});

test("VoiceOver's scrub closes the page, as «Close»", async () => {
  await showVideo(null, undefined);
  let top = screen.getByTestId("live-view-numbers").parent;
  while (top !== null && top.props.onAccessibilityEscape === undefined) {
    top = top.parent;
  }
  expect(top?.props.onAccessibilityEscape).toEqual(expect.any(Function));
});

test("on, a video of Twitch: the button, no player and no box", async () => {
  await showVideo({ platform: "twitch", channel: "muw_live" }, true);
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.queryByTestId("live-video-start")).toBeNull();
  expect(screen.getByRole("link", { name: "Watch on Twitch" })).toBeOnTheScreen();
});

test("on, one's own live: no «Report video»", async () => {
  await showVideo(YOUTUBE, true, true);
  expect(screen.getByRole("button", { name: "YouTube" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Report video" })).toBeNull();
});

/**
 * The way into the trial of a live video (TASK-667 part A): a row on the
 * testers' build, and nothing at all in the tree of the stores' build,
 * alone or under «Help».
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { AboutScreen } from "../about/AboutScreen";
import { isPreview } from "../updates/channel";
import { LiveVideoTrialEntry } from "./LiveVideoTrialEntry";
import { LIVE_VIDEO_ON } from "./liveVideoOn";

// The channel this copy of the app takes its updates from, as `expo-updates`
// says it: the stores' unless a test says the testers'.
jest.mock("expo-updates", () => ({
  ...jest.requireActual("expo-updates"),
  __esModule: true,
  channel: "production",
}));
const updates = jest.requireMock<{ channel: string | null }>("expo-updates");

afterEach(() => {
  updates.channel = "production";
});

// The page's edges as the tests of the other pages take them: in a test the
// phone gives none, and a page opened in a Modal would stay empty.
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

test("the video of a live is off in the app", () => {
  expect(LIVE_VIDEO_ON).toBe(false);
});

test.each(["production", null])(
  "on the channel «%s» the row is not in the tree",
  async (channel) => {
    await render(<LiveVideoTrialEntry shown={isPreview(channel)} />);
    expect(screen.toJSON()).toBeNull();
    expect(screen.queryByTestId("live-video-trial-row")).toBeNull();
    expect(screen.queryByText("Live video (trial)")).toBeNull();
  },
);

test("on the stores' build, by its own channel, nothing is drawn", async () => {
  expect(updates.channel).toBe("production");
  expect(isPreview()).toBe(false);
  await render(<LiveVideoTrialEntry />);
  expect(screen.toJSON()).toBeNull();
});

test("a copy with no channel at all (Expo Go, a development build) draws nothing", async () => {
  updates.channel = null;
  await render(<LiveVideoTrialEntry />);
  expect(screen.toJSON()).toBeNull();
});

test("on the testers' build, by its own channel, the row is drawn", async () => {
  updates.channel = "preview";
  expect(isPreview()).toBe(true);
  await render(<LiveVideoTrialEntry />);
  expect(screen.getByTestId("live-video-trial-row")).toBeOnTheScreen();
  expect(screen.getByText("Live video (trial)")).toBeOnTheScreen();
});

test("on the testers' build the row opens the trial, and «back» closes it", async () => {
  await render(<LiveVideoTrialEntry shown={isPreview("preview")} />);
  expect(screen.queryByTestId("live-video-trial")).toBeNull();
  await fireEvent.press(screen.getByTestId("live-video-trial-row"));
  expect(screen.getByTestId("live-video-trial")).toBeOnTheScreen();
  expect(screen.getByTestId("live-video-trial-link")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("live-video-trial-back"));
  expect(screen.queryByTestId("live-video-trial")).toBeNull();
  expect(screen.getByTestId("live-video-trial-row")).toBeOnTheScreen();
});

test("under «Help» on the stores' build there is no row and no trial", async () => {
  await render(<AboutScreen id="help" onBack={jest.fn()} />);
  expect(screen.getByRole("header", { name: "Help" })).toBeOnTheScreen();
  expect(screen.queryByTestId("live-video-trial-row")).toBeNull();
  expect(screen.queryByText("Live video (trial)")).toBeNull();
  expect(screen.queryByTestId("live-video-trial")).toBeNull();
});

test("under «Help» on the testers' build the row is there, and only under «Help»", async () => {
  updates.channel = "preview";
  const shown = await render(<AboutScreen id="help" onBack={jest.fn()} />);
  expect(screen.getByTestId("live-video-trial-row")).toBeOnTheScreen();
  await shown.rerender(<AboutScreen id="privacy" onBack={jest.fn()} />);
  expect(screen.queryByTestId("live-video-trial-row")).toBeNull();
});

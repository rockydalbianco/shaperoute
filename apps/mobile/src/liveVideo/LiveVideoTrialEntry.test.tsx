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

test("as the tests run it, a copy that is not the testers', nothing is drawn", async () => {
  await render(<LiveVideoTrialEntry />);
  expect(screen.toJSON()).toBeNull();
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

/**
 * The video at the top of a live's page (TASK-667 part B, the user's
 * choices 6 and 7): YouTube plays here, Twitch is only a button that opens
 * it outside MuW; under the player the button, the line about the delay
 * and, for who watches, «Report video».
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { LiveVideoBlock } from "./LiveVideoBlock";
import type { LiveVideo } from "./liveVideoLink";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const YOUTUBE: LiveVideo = { platform: "youtube", videoId: "dQw4w9WgXcQ" };
const TWITCH: LiveVideo = { platform: "twitch", channel: "muw_live" };

async function show(video: LiveVideo, mine = false) {
  const openOutside = jest.fn();
  await render(
    <LiveVideoBlock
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

test("a video of YouTube: the player, then the button, the line, the report", async () => {
  const openOutside = await show(YOUTUBE);
  expect(screen.getByTestId("live-video-player")).toBeOnTheScreen();
  expect(
    screen.getByText("The video can be a little behind the numbers."),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Report video" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("link", { name: "Watch on YouTube" }));
  expect(openOutside).toHaveBeenCalledWith(
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  );
});

test("the player comes first: nothing of the block is drawn before it", async () => {
  await show(YOUTUBE);
  const block = screen.getByTestId("live-video-block");
  const first = block.children[0];
  expect(typeof first === "string" ? null : first.props.testID).toBe(
    "live-video-player",
  );
});

test("a video of Twitch has no player in MuW: only the button that opens it", async () => {
  const openOutside = await show(TWITCH);
  expect(screen.queryByTestId("live-video-player")).toBeNull();
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  await fireEvent.press(screen.getByRole("link", { name: "Watch on Twitch" }));
  expect(openOutside).toHaveBeenCalledWith("https://www.twitch.tv/muw_live");
});

test("who shares has nothing to report", async () => {
  await show(YOUTUBE, true);
  expect(screen.getByTestId("live-video-player")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Report video" })).toBeNull();
});

test("an id that is not one shows nothing", async () => {
  await show({ platform: "youtube", videoId: 'x"><script>' });
  expect(screen.queryByTestId("live-video-block")).toBeNull();
});

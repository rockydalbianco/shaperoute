/**
 * The trial page of a live video (TASK-667 part A): a pasted link shows the
 * platform's player, what the trial says sits under the player and never
 * over it, a link of anything else is refused, and the way out of MuW is
 * built from the id.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LiveVideoTrial } from "./LiveVideoTrial";

const ID = "dQw4w9WgXcQ";
const METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

const NOW = () => new Date(2026, 11, 22, 9, 5, 7);

async function open(os: "ios" | "android" = "ios") {
  const taps = { close: jest.fn(), outside: jest.fn() };
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <LiveVideoTrial
        onClose={taps.close}
        os={os}
        openOutside={taps.outside}
        now={NOW}
        width={METRICS.frame.width}
      />
    </SafeAreaProvider>,
  );
  return taps;
}

async function paste(link: string) {
  await fireEvent.changeText(screen.getByTestId("live-video-trial-link"), link);
  await fireEvent.press(screen.getByTestId("live-video-trial-show"));
}

type Drawn = { props: Record<string, unknown>; children: (Drawn | string)[] };

/** The test ids in `node`, in the order they are drawn. */
function idsIn(node: Drawn): string[] {
  const own = typeof node.props.testID === "string" ? [node.props.testID] : [];
  return [
    ...own,
    ...node.children.flatMap((child) =>
      typeof child === "string" ? [] : idsIn(child),
    ),
  ];
}

/** The test ids of the page, in the order they are drawn. */
function drawn(): string[] {
  return idsIn(screen.getByTestId("live-video-trial") as unknown as Drawn);
}

test("before a link: no player, the clock, and the way back", async () => {
  const taps = await open();
  expect(screen.getByRole("header", { name: "Live video (trial)" })).toBeOnTheScreen();
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.getByTestId("live-video-trial-empty")).toBeOnTheScreen();
  expect(screen.getByText("Now: 09:05:07")).toBeOnTheScreen();
  expect(screen.queryByTestId("live-video-trial-outside")).toBeNull();
  await fireEvent.press(screen.getByTestId("live-video-trial-back"));
  expect(taps.close).toHaveBeenCalledTimes(1);
});

test("a YouTube link shows YouTube's player, built from the id alone", async () => {
  await open();
  await paste(`https://youtu.be/${ID}?si=TrackingText123`);
  const source = screen.getByTestId("live-video-webview").props.source;
  expect(source.baseUrl).toBe("https://com.lppl1316.sgrava");
  expect(source.html).toContain(
    `https://www.youtube-nocookie.com/embed/${ID}?playsinline=1`,
  );
  // Nothing of the pasted link but the id.
  expect(source.html).not.toContain("TrackingText123");
  expect(source.html).not.toContain("youtu.be");
  expect(screen.getByText("Platform: YouTube")).toBeOnTheScreen();
  expect(screen.getByText(`Video: ${ID}`)).toBeOnTheScreen();
  expect(
    screen.getByText("Page address: https://com.lppl1316.sgrava"),
  ).toBeOnTheScreen();
  expect(screen.getByText("Size: 393 × 221 pt")).toBeOnTheScreen();
  expect(screen.getByText("Smallest allowed: 200 × 200, met")).toBeOnTheScreen();
});

test("what the trial says is under the player, never over it", async () => {
  await open();
  await paste(`https://www.youtube.com/watch?v=${ID}`);
  const order = drawn();
  const player = order.indexOf("live-video-player");
  expect(player).toBeGreaterThan(-1);
  for (const under of [
    "live-video-trial-under",
    "live-video-trial-outside",
    "live-video-trial-link",
    "live-video-trial-facts",
  ]) {
    expect(order.indexOf(under)).toBeGreaterThan(player);
  }
  // The player is in the page's flow, and so is what follows: nothing is
  // laid over it.
  const box = screen.getByTestId("live-video-player");
  expect(StyleSheet.flatten(box.props.style).position).toBeUndefined();
  expect(
    StyleSheet.flatten(screen.getByTestId("live-video-trial-under").props.style)
      ?.position,
  ).toBeUndefined();
  // Inside the player's box there is the WebView and nothing else.
  expect(idsIn(box as unknown as Drawn)).toEqual([
    "live-video-player",
    "live-video-webview",
  ]);
});

test("a Twitch link shows Twitch's player, and says the screen is under 400", async () => {
  await open();
  await paste("https://www.twitch.tv/MuW_Live");
  const source = screen.getByTestId("live-video-webview").props.source;
  expect(source.baseUrl).toBe("https://getmuw.app");
  expect(source.html).toContain("channel=muw_live&amp;parent=getmuw.app");
  expect(screen.getByText("Channel: muw_live")).toBeOnTheScreen();
  expect(screen.getByText("Size: 393 × 295 pt")).toBeOnTheScreen();
  expect(
    screen.getByText("Smallest allowed: 400 × 300, not met on this screen"),
  ).toBeOnTheScreen();
});

test.each([
  "https://vimeo.com/123456789",
  "https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
  "javascript:alert(1)",
  "https://www.youtube.com/@muw/live",
  "",
])("refused, and no WebView is made: «%s»", async (link) => {
  await open();
  await paste(link);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Not a link to a YouTube video or a Twitch channel.",
  );
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
  expect(screen.queryByTestId("live-video-trial-outside")).toBeNull();
});

test("a link refused after a good one takes the player away", async () => {
  await open();
  await paste(`https://youtu.be/${ID}`);
  expect(screen.getByTestId("live-video-webview")).toBeOnTheScreen();
  await paste("https://evil.example/");
  expect(screen.queryByTestId("live-video-webview")).toBeNull();
});

test("«Open in …» opens the platform's page of the id, not the pasted link", async () => {
  const taps = await open();
  await paste(`https://youtu.be/${ID}?si=TrackingText123`);
  await fireEvent.press(screen.getByText("Open in YouTube"));
  expect(taps.outside).toHaveBeenCalledWith(`https://www.youtube.com/watch?v=${ID}`);
  await paste("twitch.tv/muw_live?sr=a");
  await fireEvent.press(screen.getByText("Open in Twitch"));
  expect(taps.outside).toHaveBeenLastCalledWith("https://www.twitch.tv/muw_live");
});

test("the trial turns who the page says it is, and YouTube's player", async () => {
  await open("android");
  await paste(`https://youtu.be/${ID}`);
  expect(screen.getByTestId("live-video-webview").props.source.baseUrl).toBe(
    "https://app.getmuw.android",
  );
  expect(screen.getByRole("radio", { name: "App ID" })).toBeChecked();

  await fireEvent.press(screen.getByRole("radio", { name: "getmuw.app" }));
  expect(screen.getByTestId("live-video-webview").props.source.baseUrl).toBe(
    "https://getmuw.app",
  );
  expect(screen.getByRole("radio", { name: "getmuw.app" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "App ID" })).not.toBeChecked();

  await fireEvent.press(screen.getByRole("radio", { name: "Nobody" }));
  expect(screen.getByTestId("live-video-webview").props.source).not.toHaveProperty(
    "baseUrl",
  );
  expect(screen.getByText("Page address: none (no Referer)")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("radio", { name: "Standard" }));
  expect(screen.getByTestId("live-video-webview").props.source.html).toContain(
    `https://www.youtube.com/embed/${ID}?playsinline=1`,
  );
});

test("the trial turns the frame: sandboxed as the app has it, or open", async () => {
  await open();
  await paste(`https://youtu.be/${ID}`);
  expect(screen.getByRole("radio", { name: "Sandboxed" })).toBeChecked();
  expect(screen.getByTestId("live-video-webview").props.source.html).toContain(
    ' sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"',
  );
  expect(screen.getByText("Frame: sandboxed")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("radio", { name: "Open" }));
  expect(screen.getByRole("radio", { name: "Open" })).toBeChecked();
  expect(screen.getByTestId("live-video-webview").props.source.html).not.toContain(
    "sandbox",
  );
  expect(screen.getByText("Frame: open")).toBeOnTheScreen();
});

test("on iPhone the trial turns where the player's cookies and data go", async () => {
  await open("ios");
  await paste(`https://youtu.be/${ID}`);
  expect(screen.getByRole("radio", { name: "Private" })).toBeChecked();
  expect(screen.getByTestId("live-video-webview").props.incognito).toBe(true);
  expect(
    screen.getByText("Cookies and data: private, gone with the page"),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("radio", { name: "Kept" }));
  expect(screen.getByRole("radio", { name: "Kept" })).toBeChecked();
  expect(screen.getByTestId("live-video-webview").props.incognito).toBe(false);
  expect(screen.getByText("Cookies and data: kept on the phone")).toBeOnTheScreen();
});

test("on Android that choice is not there, and the data are kept", async () => {
  await open("android");
  await paste(`https://youtu.be/${ID}`);
  expect(screen.queryByRole("radio", { name: "Private" })).toBeNull();
  expect(screen.queryByRole("radio", { name: "Kept" })).toBeNull();
  expect(screen.getByTestId("live-video-webview").props.incognito).toBe(false);
  expect(screen.getByText("Cookies and data: kept on the phone")).toBeOnTheScreen();
  // The frame's choice is on both systems.
  expect(screen.getByRole("radio", { name: "Sandboxed" })).toBeChecked();
});

test("the trial turns Twitch's page: 400 wide and fitted, or the screen's width", async () => {
  await open();
  await paste("https://www.twitch.tv/muw_live");
  expect(screen.getByTestId("live-video-webview").props.source.html).toContain(
    'content="width=400"',
  );
  await fireEvent.press(screen.getByRole("radio", { name: "Screen width" }));
  expect(screen.getByTestId("live-video-webview").props.source.html).toContain(
    'content="width=device-width, initial-scale=1"',
  );
  expect(screen.getByText("Size: 393 × 300 pt")).toBeOnTheScreen();
});

import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";
import { useTogether } from "./useTogether";

// «Together» asked only once the video is opened (TASK-538, O17): a poster
// or a photo never needs it.

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("react-native-webview");
jest.mock("../updates/channel");
jest.mock("./useTogether", () => ({
  useTogether: jest.fn(() => ({ state: { kind: "none" }, page: null })),
}));

const asked = jest.mocked(useTogether);

/** A straight line north, a point every 50 m. */
function north(metres: number): LatLon[] {
  return Array.from({ length: metres / 50 + 1 }, (_, i): LatLon => [
    46.07 + (i * 50) / 111_195,
    11.12,
  ]);
}

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: north(5200),
  distanceM: 5200,
  durationMs: (28 * 60 + 10) * 1000,
  drawingId: "drawing-1",
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function shown() {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <SharePost run={RUN} onClose={() => {}} />
    </SafeAreaProvider>,
  );
}

const lastAsked = () => asked.mock.calls[asked.mock.calls.length - 1][0];

beforeEach(() => asked.mockClear());

test("a poster does not ask for «Together»", async () => {
  await shown();
  expect(asked).toHaveBeenCalled();
  expect(asked.mock.calls.every((call) => call[0] === null)).toBe(true);
});

test("the video asks for it, and it stays asked back on the poster", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-video"));
  expect(lastAsked()).toBe("drawing-1");
  await fireEvent.press(screen.getByTestId("share-format-poster"));
  expect(lastAsked()).toBe("drawing-1");
});

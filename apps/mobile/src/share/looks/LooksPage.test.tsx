/**
 * «Share» on the ready looks (TASK-699 part A2, ADR-0508): the night map at
 * once, another look or format in a tap, today's editor under «Edit».
 */
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Sharing from "expo-sharing";
import { PixelRatio } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { pickDrawingPhoto } from "../../social/pickDrawingPhoto";
import type { PostRun } from "../postRun";
import { LOOK_MAP_WAIT_MS } from "./LookMapShooter";
import { LOOK_PIXELS, LooksPage } from "./LooksPage";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("react-native-webview");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("../../social/pickDrawingPhoto", () => ({
  ...jest.requireActual("../../social/pickDrawingPhoto"),
  pickDrawingPhoto: jest.fn(),
}));

const { injectJavaScript } =
  jest.requireMock<typeof import("../../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );
const pick = jest.mocked(pickDrawingPhoto);
const share = jest.mocked(Sharing.shareAsync);

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const RUN: PostRun = {
  key: "run-1",
  title: "A heart over Trento",
  track: Array.from({ length: 21 }, (_, i): LatLon => [
    46.06 + (i * 50) / 111_195,
    11.12,
  ]),
  distanceM: 1000,
  durationMs: 330_000,
};
const PICTURE = "data:image/jpeg;base64,AAAA";
const hidden = { includeHiddenElements: true };
const onEdit = jest.fn();
const onClose = jest.fn();

function shown() {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <LooksPage run={RUN} onClose={onClose} onEdit={onEdit} />
    </SafeAreaProvider>,
  );
}

function says(message: object) {
  return fireEvent(screen.getByTestId("look-map-page", hidden), "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
}

/** The key of the map the page was asked last. */
function askedKey(): string {
  const script = injectJavaScript.mock.calls.at(-1)?.[0] ?? "";
  return /"key":"([^"]+)"/.exec(script)?.[1] ?? "";
}

async function mapComes() {
  await says({ type: "ready" });
  await says({ type: "shot", key: askedKey(), image: PICTURE });
}

function shareButton() {
  return screen.getByRole("button", { name: "Share" });
}

beforeEach(() => {
  jest.clearAllMocks();
  pick.mockResolvedValue({ kind: "picked", base64: "BBBB", width: 1080, height: 1920 });
});

test("opens on the night map, shared once the map is there", async () => {
  await shown();
  expect(screen.getByTestId("look-choice-night")).toBeSelected();
  expect(shareButton()).toBeDisabled();
  expect(screen.getByTestId("look-waiting")).toBeTruthy();
  await mapComes();
  expect(screen.queryByTestId("look-map-page", hidden)).toBeNull();
  expect(screen.getByTestId("look-map", hidden)).toHaveProp("source", {
    uri: PICTURE,
  });
  await fireEvent.press(shareButton());
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
});

test("the picture is Instagram's 1080 pixels wide on any phone", async () => {
  await shown();
  const [large] = screen.getAllByTestId("look-picture", hidden);
  expect(large).toHaveStyle({ width: LOOK_PIXELS / PixelRatio.get() });
});

test("without the map it is shared on its plain ground", async () => {
  jest.useFakeTimers();
  try {
    await shown();
    await act(() => jest.advanceTimersByTime(LOOK_MAP_WAIT_MS));
    expect(shareButton()).toBeEnabled();
    expect(screen.queryByTestId("look-map", hidden)).toBeNull();
    // Tapped again, its map is asked again.
    await fireEvent.press(screen.getByTestId("look-choice-night"));
    expect(shareButton()).toBeDisabled();
  } finally {
    jest.useRealTimers();
  }
});

test("a map taken is not taken twice", async () => {
  await shown();
  await mapComes();
  await fireEvent.press(screen.getByTestId("look-choice-yellow"));
  expect(shareButton()).toBeEnabled();
  await fireEvent.press(screen.getByTestId("look-choice-night"));
  expect(shareButton()).toBeEnabled();
  expect(screen.queryByTestId("look-map-page", hidden)).toBeNull();
  // The post is another picture.
  await fireEvent.press(screen.getByTestId("share-format-post"));
  expect(shareButton()).toBeDisabled();
});

test("«Photo» asks for a photo, and shares it once it is drawn", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("look-choice-photo"));
  expect(screen.getByTestId("look-no-photo")).toBeTruthy();
  expect(shareButton()).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
  const [large] = await screen.findAllByTestId("look-photo", hidden);
  expect(shareButton()).toBeDisabled();
  await fireEvent(large, "load");
  expect(shareButton()).toBeEnabled();
  // Its look tapped again, or the same photo chosen again: nothing to redraw.
  await fireEvent.press(screen.getByTestId("look-choice-photo"));
  expect(shareButton()).toBeEnabled();
  await fireEvent.press(screen.getByRole("button", { name: "Change photo" }));
  await waitFor(() => expect(pick).toHaveBeenCalledTimes(2));
  expect(shareButton()).toBeEnabled();
});

test("a camera that is off is said", async () => {
  pick.mockResolvedValue({ kind: "denied" });
  await shown();
  await fireEvent.press(screen.getByTestId("look-choice-photo"));
  await fireEvent.press(screen.getByRole("button", { name: "Take a photo" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/The camera is off/);
});

test("«Edit» opens the editor and the close sign closes", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("looks-edit"));
  expect(onEdit).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId("share-close"));
  expect(onClose).toHaveBeenCalledTimes(1);
});

/**
 * «Photo with track» (TASK-525, ADR-0422): choose or take a photo, see the
 * line on it, share it with the phone's sheet. Nothing reaches the server.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { PickedDrawingPhoto } from "../social/pickDrawingPhoto";
import type { PostRun } from "./postRun";
import type { PictureOutcome } from "./sharePicture";
import { TrackPhotoSheet } from "./TrackPhotoSheet";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: Array.from({ length: 21 }, (_, i): LatLon => [
    46.06 + (i * 50) / 111_195,
    11.12,
  ]),
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};

const PICKED: PickedDrawingPhoto = {
  kind: "picked",
  base64: "AAAA",
  width: 1080,
  height: 1920,
};

const fetchSpy = jest.fn();

beforeEach(() => {
  fetchSpy.mockReset();
  global.fetch = fetchSpy as unknown as typeof fetch;
});

function shown(
  pick: (source: string) => Promise<PickedDrawingPhoto>,
  share: () => Promise<PictureOutcome> = async () => "shared",
  onClose = jest.fn(),
) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TrackPhotoSheet
        run={RUN}
        username="cleo"
        onClose={onClose}
        pick={pick}
        share={share}
      />
    </SafeAreaProvider>,
  );
}

test("it asks for a photo first, from the library or the camera", async () => {
  const pick = jest.fn(async () => PICKED);
  await shown(pick);
  expect(screen.getByRole("header")).toHaveTextContent("Photo with track");
  expect(screen.queryByTestId("track-photo")).toBeNull();
  await fireEvent.press(screen.getByText("Take a photo"));
  await waitFor(() => expect(pick).toHaveBeenCalledWith("camera"));
  expect(await screen.findByTestId("track-photo")).toBeTruthy();
  expect(screen.getByTestId("track-photo-name")).toHaveTextContent("@cleo");
});

test("once the photo is drawn, «Share» hands the picture to the phone, and nothing reaches the server", async () => {
  const share = jest.fn(async (): Promise<PictureOutcome> => "shared");
  await shown(async () => PICKED, share);
  await fireEvent.press(screen.getByText("Choose a photo"));
  await fireEvent(await screen.findByTestId("track-photo-image"), "load");
  await fireEvent.press(screen.getByText("Share"));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("«Share» waits for the photo to be drawn", async () => {
  const share = jest.fn(async (): Promise<PictureOutcome> => "shared");
  await shown(async () => PICKED, share);
  await fireEvent.press(screen.getByText("Choose a photo"));
  await screen.findByTestId("track-photo");
  await fireEvent.press(screen.getByText("Share"));
  expect(share).not.toHaveBeenCalled();
});

test("a photo can be changed for another", async () => {
  const pick = jest.fn(async () => PICKED);
  await shown(pick);
  await fireEvent.press(screen.getByText("Choose a photo"));
  await screen.findByTestId("track-photo");
  await fireEvent.press(screen.getByText("Change photo"));
  await waitFor(() => expect(pick).toHaveBeenCalledTimes(2));
  expect(pick).toHaveBeenLastCalledWith("library");
});

test.each([
  [
    "denied",
    "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
  ],
  ["too_large", "This picture is too large. Choose a smaller one."],
  ["pick_failed", "Could not open the picture. Try again."],
] as const)("a photo %s says why", async (kind, words) => {
  await shown(async () => ({ kind }));
  await fireEvent.press(screen.getByText("Choose a photo"));
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  expect(screen.queryByTestId("track-photo")).toBeNull();
});

test("a photo left unchosen says nothing", async () => {
  await shown(async () => ({ kind: "cancelled" }));
  await fireEvent.press(screen.getByText("Choose a photo"));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
});

test("a picture that did not go says why", async () => {
  await shown(
    async () => PICKED,
    async () => "no_sharing",
  );
  await fireEvent.press(screen.getByText("Choose a photo"));
  await fireEvent(await screen.findByTestId("track-photo-image"), "load");
  await fireEvent.press(screen.getByText("Share"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This phone cannot open the share sheet.",
  );
});

test("«Close» closes it", async () => {
  const onClose = jest.fn();
  await shown(async () => PICKED, undefined, onClose);
  await fireEvent.press(screen.getByText("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the sticker needs no photo: it is shared at once, and nothing reaches the server", async () => {
  const pick = jest.fn(async () => PICKED);
  const share = jest.fn(async (): Promise<PictureOutcome> => "shared");
  await shown(pick, share);
  await fireEvent.press(screen.getByRole("tab", { name: "Sticker" }));
  expect(screen.getByRole("tab", { name: "Sticker" })).toBeSelected();
  expect(screen.getByTestId("track-sticker")).toBeTruthy();
  expect(
    screen.getByText("Tap Copy, then paste it on your photo in an Instagram Story."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Share"));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(pick).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("back on «Photo» it asks for a photo again", async () => {
  await shown(async () => PICKED);
  await fireEvent.press(screen.getByRole("tab", { name: "Sticker" }));
  await fireEvent.press(screen.getByRole("tab", { name: "Photo" }));
  expect(screen.getByText("Choose a photo")).toBeTruthy();
  expect(screen.queryByTestId("track-sticker")).toBeNull();
});

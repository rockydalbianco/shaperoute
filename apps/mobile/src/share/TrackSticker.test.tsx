/**
 * The sticker (TASK-525, the user's choice of 2026-12-02): the line alone,
 * with the owner's «@name» and the numbers, on a clear ground.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { fitLines } from "../activities/fitLines";
import type { PostRun } from "./postRun";
import { stickerFrame } from "./trackPhotoFrame";
import { TrackSticker } from "./TrackSticker";

jest.mock("expo-file-system");

const TRACK: LatLon[] = Array.from({ length: 21 }, (_, i): LatLon => [
  46.06 + (i * 50) / 111_195,
  11.12,
]);
const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: TRACK,
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};

test("the sticker draws the whole track with the owner's name and the numbers", async () => {
  await render(<TrackSticker run={RUN} username="cleo" width={300} />);
  const { drawing, pad } = stickerFrame(300);
  const [whole] = fitLines([TRACK], drawing.width, drawing.height, pad);
  expect(screen.getAllByTestId("track-sticker-line")).toHaveLength(whole?.length ?? -1);
  expect(screen.getByTestId("track-sticker-name")).toHaveTextContent("@cleo");
  expect(screen.getByTestId("track-sticker-numbers")).toHaveTextContent(
    "1.00 km · 5:30",
  );
  expect(screen.getByRole("image")).toHaveProp(
    "accessibilityLabel",
    "@cleo, 1.00 km · 5:30",
  );
});

test("its ground is clear, so it lies on a photo as a layer", async () => {
  await render(<TrackSticker run={RUN} username="cleo" width={300} />);
  const sticker = screen.getByTestId("track-sticker");
  expect(StyleSheet.flatten(sticker.props.style).backgroundColor).toBeUndefined();
  expect(sticker).toHaveStyle({ width: 300, height: stickerFrame(300).height });
});

/**
 * The photo with the yellow line (TASK-525, ADR-0422): the whole track of
 * the run, the owner's «@name», the distance and the time.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { fitLines } from "../activities/fitLines";
import type { PostRun } from "./postRun";
import { TrackPhoto } from "./TrackPhoto";
import { trackPhotoFrame } from "./trackPhotoFrame";

jest.mock("expo-file-system");

// A straight kilometre north from Trento, a fix every 50 m.
const TRACK: LatLon[] = Array.from({ length: 21 }, (_, i): LatLon => [
  46.06 + (i * 50) / 111_195,
  11.12,
]);
const SOURCE = { uri: "data:image/jpeg;base64,AAAA" };
const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: TRACK,
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};

test("the photo draws the whole track, with the owner's name and the numbers", async () => {
  await render(<TrackPhoto source={SOURCE} run={RUN} username="cleo" width={300} />);
  const { drawing, pad } = trackPhotoFrame(300);
  const [whole] = fitLines([TRACK], drawing.width, drawing.height, pad);
  expect(screen.getAllByTestId("track-photo-line")).toHaveLength(whole?.length ?? -1);
  expect(screen.getByTestId("track-photo-image")).toBeTruthy();
  expect(screen.getByTestId("track-photo-name")).toHaveTextContent("@cleo");
  expect(screen.getByTestId("track-photo-numbers")).toHaveTextContent("1.00 km · 5:30");
  expect(screen.getByText("MuW")).toBeTruthy();
  // A screen reader hears whose run it is.
  expect(screen.getByRole("image")).toHaveProp(
    "accessibilityLabel",
    "@cleo, 1.00 km · 5:30",
  );
});

test("the picture is 9:16", async () => {
  await render(<TrackPhoto source={SOURCE} run={RUN} username="cleo" width={300} />);
  expect(screen.getByTestId("track-photo")).toHaveStyle({
    width: 300,
    height: trackPhotoFrame(300).height,
  });
  expect(trackPhotoFrame(300).height / 300).toBeCloseTo(16 / 9);
});

test("without numbers the name is there alone", async () => {
  await render(
    <TrackPhoto
      source={SOURCE}
      run={{ ...RUN, distanceM: 0, durationMs: 0, activity: "gym" }}
      username="cleo"
      width={300}
    />,
  );
  expect(screen.getByTestId("track-photo-name")).toHaveTextContent("@cleo");
  expect(screen.queryByTestId("track-photo-numbers")).toBeNull();
  // A workout without a track has no line to draw.
  expect(screen.queryAllByTestId("track-photo-line")).toHaveLength(0);
});

import type { LatLon } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { PostRun } from "../postRun";
import { FIRST_PLACE, type TrackPlace } from "../trackPhotoFrame";
import { PlacedTrackPhoto } from "./PlacedTrackPhoto";
import { TrackPlacement } from "./TrackPlacement";

// The line dragged on the photo moves here alone; the editor hears where
// it ends once (TASK-538, O17).

jest.mock("./TrackPlacement", () => ({ TrackPlacement: jest.fn(() => null) }));

const placement = jest.mocked(TrackPlacement);
/** What the photo last gave the fingers. */
const latest = () => placement.mock.calls[placement.mock.calls.length - 1][0];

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
};

const drawing = () =>
  StyleSheet.flatten(screen.getByTestId("track-photo-drawing").props.style);

test("the photo follows the fingers, and the editor hears where they let go", async () => {
  const onPlace = jest.fn();
  await render(
    <PlacedTrackPhoto
      photo="AAAA"
      run={RUN}
      username="ann"
      width={300}
      line="yellow"
      thickness="medium"
      results={[]}
      place={FIRST_PLACE}
      onPlace={onPlace}
      onLoad={() => {}}
      onError={() => {}}
    />,
  );
  const first = drawing();
  const source = screen.getByTestId("track-photo-image").props.source;
  const moved: TrackPlace = { ...FIRST_PLACE, dx: FIRST_PLACE.dx + 0.1 };

  await act(async () => latest().onDrag?.(moved));
  expect(drawing().left).toBeGreaterThan(first.left);
  expect(latest().place).toEqual(moved);
  expect(onPlace).not.toHaveBeenCalled();
  // The same photo: the same source, not a new string at each move.
  expect(screen.getByTestId("track-photo-image").props.source).toBe(source);

  await act(async () => latest().onPlace(moved));
  expect(onPlace).toHaveBeenCalledTimes(1);
  expect(onPlace).toHaveBeenCalledWith(moved);
});

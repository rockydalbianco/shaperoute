import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import type { DrawingPhoto } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { SkiDayPhotos } from "./SkiDayPhotos";

// The photos of a day opened from «Days» (TASK-549 part D, ADR-0433): large,
// in the post's order, each as tall as its shape.

const PHOTOS = skiSeasonDays.days[0]?.post?.photos as DrawingPhoto[];

function WithPhotos({ children }: { children: ReactNode }) {
  const door = useDrawingsDoor();
  return (
    <DrawingsContext.Provider
      value={{ ...door, photoSource: (photo: DrawingPhoto) => ({ uri: photo.url }) }}
    >
      {children}
    </DrawingsContext.Provider>
  );
}

test("each photo large, in the post's order, as tall as its shape", async () => {
  await render(
    <WithPhotos>
      <SkiDayPhotos photos={PHOTOS} />
    </WithPhotos>,
  );
  expect(screen.getByRole("header", { name: "Photos" })).toBeOnTheScreen();
  const first = screen.getByTestId("ski-day-photo-2");
  expect(first.props.accessibilityLabel).toBe("Photo 1 of 3");
  expect(StyleSheet.flatten(first.props.style)).toMatchObject({
    width: "100%",
    aspectRatio: 1080 / 1350,
  });
  expect(screen.getByTestId("ski-day-photo-3").props.accessibilityLabel).toBe(
    "Photo 3 of 3",
  );
});

test("no photo to show: the line that says why", async () => {
  await render(<SkiDayPhotos photos={[]} />);
  expect(screen.getByTestId("ski-day-no-photos")).toHaveTextContent(
    "No photos: a day keeps them only with a post others can see.",
  );
});

test("photos the phone cannot show count as none", async () => {
  // The door of the tests shows no photo.
  await render(<SkiDayPhotos photos={PHOTOS} />);
  expect(screen.getByTestId("ski-day-no-photos")).toBeOnTheScreen();
});

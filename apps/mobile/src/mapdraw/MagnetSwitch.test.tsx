import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { saveLanguageChoice } from "../i18n/language";
import { DrawOnMap } from "./DrawOnMap";
import type { AnchoringWithMagnet } from "./magnet";

/** «Magnet: Faithful | Normal | Roads» under the map of «Draw on the map»
 * (TASK-347 part E1): there only while the figure is asked anchored. */

function show(anchoring?: AnchoringWithMagnet) {
  const props: ComponentProps<typeof DrawOnMap> = {
    mode: "draw",
    onMode: jest.fn(),
    placed: null,
    onPick: jest.fn(),
    onSample: jest.fn(),
    photo: { status: "none" },
    onPhoto: jest.fn(),
    onUndo: jest.fn(),
    canUndo: false,
    onRedo: jest.fn(),
    canRedo: false,
    onClear: jest.fn(),
    distanceM: 5_000,
    problem: null,
    onDraw: jest.fn(),
    anchoring,
  };
  return render(<DrawOnMap {...props} />);
}

afterEach(async () => {
  await act(async () => saveLanguageChoice("phone"));
});

test("no switch without the magnet: a free figure, or no anchoring", async () => {
  await show();
  expect(screen.queryByTestId("map-magnet")).toBeNull();
  await show({ snapping: false, score: 70, offRoads: false });
  expect(screen.queryByTestId("map-magnet")).toBeNull();
});

test("the three positions, and a tap chooses one", async () => {
  const setMagnet = jest.fn();
  await show({
    snapping: false,
    score: 70,
    offRoads: false,
    magnet: { magnet: "roads", setMagnet },
  });
  expect(screen.getByTestId("map-magnet")).toHaveTextContent(/Magnet/);
  expect(screen.getByText("Faithful")).toBeTruthy();
  expect(screen.getByText("Normal")).toBeTruthy();
  expect(screen.getByText("Roads")).toBeTruthy();
  // The score stays under it.
  expect(screen.getByTestId("map-score")).toHaveTextContent(
    "Roads follow your drawing: 70%",
  );
  await act(async () => fireEvent.press(screen.getByText("Faithful")));
  expect(setMagnet).toHaveBeenCalledWith("faithful");
});

test("in Italian: Magnete, Fedele, Normale, Strade", async () => {
  await act(async () => saveLanguageChoice("it"));
  await show({
    snapping: false,
    score: null,
    offRoads: false,
    magnet: { magnet: "normal", setMagnet: jest.fn() },
  });
  expect(screen.getByText("Magnete")).toBeTruthy();
  expect(screen.getByText("Fedele")).toBeTruthy();
  expect(screen.getByText("Normale")).toBeTruthy();
  expect(screen.getByText("Strade")).toBeTruthy();
});

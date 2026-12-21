import type { LatLon } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { saveLanguageChoice } from "../i18n/language";
import { startRing } from "./drawing";
import { DrawOnMap } from "./DrawOnMap";
import type { Placed } from "./figure";
import type { P } from "./geometry";
import { tapped } from "./tapped";

/** With «Move» on a drawing with a line tapped point by point, the note
 * says its corners move too (TASK-347 part E2). */

const TRENTO: LatLon = [46.0671, 11.1214];
const LINE: P[] = [
  [-1, 1],
  [1, 1],
  [-1, -1],
];

function placedWith(line: P[]): Placed {
  return {
    figure: {
      kind: "drawing",
      outline: startRing(line[0], line[1], 2),
      details: [line],
      linked: [false],
    },
    centre: TRENTO,
    unitM: 500,
  };
}

function show(placed: Placed) {
  const props: ComponentProps<typeof DrawOnMap> = {
    mode: "move",
    onMode: jest.fn(),
    placed,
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
  };
  return render(<DrawOnMap {...props} />);
}

afterEach(async () => {
  await act(async () => saveLanguageChoice("phone"));
});

test("a finger's drawing: hold a line to bend it, as before", async () => {
  await show(placedWith([...LINE]));
  expect(
    screen.getByText(
      "Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize and turn it.",
    ),
  ).toBeTruthy();
});

test("a tapped line: hold a line or a corner", async () => {
  await show(placedWith(tapped([...LINE])));
  expect(
    screen.getByText(
      "Drag the figure or the map. Hold a line or a corner still, then drag it. Two fingers resize and turn it.",
    ),
  ).toBeTruthy();
});

test("in Italian", async () => {
  await act(async () => saveLanguageChoice("it"));
  await show(placedWith(tapped([...LINE])));
  expect(
    screen.getByText(
      "Trascina la figura o la mappa. Tieni fermo il dito su una linea o su un angolo, poi trascina. Con due dita la ridimensioni e la ruoti.",
    ),
  ).toBeTruthy();
});

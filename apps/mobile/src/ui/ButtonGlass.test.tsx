import { render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import { HoldButton, ROUND_BUTTON } from "../screens/HoldButton";
import { RunNoRouteButton } from "../screens/RunNoRouteButton";
import { color, glass, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { buttonGlass } from "./buttonGlass";
import { glassRaise } from "./glassRaise";
import { useGlassMode } from "./useGlassMode";

// The faces of the buttons in the glass look (TASK-561, ADR-0441, the
// user's direction B): veiled glass on every button, the yellow command
// keeping its yellow, and nothing added when the phone asks for less
// transparency or more contrast.

jest.mock("./useGlassMode", () => ({
  ...jest.requireActual("./useGlassMode"),
  useGlassMode: jest.fn(),
}));

beforeEach(() => jest.mocked(useGlassMode).mockReturnValue("glass"));

const shadows = (face: ViewStyle) =>
  Array.isArray(face.boxShadow) ? face.boxShadow : [];

test("a plain button is laid glass with its rim, raised, edged in borderStrong", () => {
  const face = buttonGlass("glass", "plain");
  expect(face).toMatchObject({
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  });
  // It keeps its own corners: a pill stays a pill, a box a box.
  expect(face.borderRadius).toBeUndefined();
  // The rim, the light on top, and the short shadow out of the page.
  expect(shadows(face)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ inset: true, color: glass.rimTop }),
      expect.objectContaining({ offsetY: 2, color: glass.shadow }),
    ]),
  );
});

test("a round button is the same glass, as a circle", () => {
  expect(buttonGlass("glass", "round")).toMatchObject({
    backgroundColor: glass.fill,
    borderColor: color.borderStrong,
    borderRadius: radius.pill,
  });
});

test("the yellow command keeps its yellow and only takes the light and shadow", () => {
  const face = buttonGlass("glass", "primary");
  expect(face).toEqual(glassRaise("glass"));
  expect(face.backgroundColor).toBeUndefined();
});

test("with «Reduce Transparency» or «Increase Contrast» nothing is added", () => {
  for (const mode of ["solid", "contrast"] as const) {
    for (const kind of ["plain", "round", "primary"] as const) {
      expect(buttonGlass(mode, kind)).toEqual({});
    }
  }
});

function stopFace(): ViewStyle {
  return StyleSheet.flatten(screen.getByTestId("stop-button").props.style);
}

test("«Stop» is a circle of veiled glass on the glass, its size and fill kept", async () => {
  await render(<HoldButton onHeld={() => {}} />);
  expect(stopFace()).toMatchObject({
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    borderRadius: radius.pill,
    backgroundColor: glass.fill,
    borderColor: color.borderStrong,
  });
  // What ends a run still fills in the warning colour while held.
  expect(StyleSheet.flatten(screen.getByTestId("stop-fill").props.style)).toMatchObject(
    {
      backgroundColor: color.warning,
    },
  );
});

test("«Stop» stays as before with «Reduce Transparency»", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await render(<HoldButton onHeld={() => {}} />);
  expect(stopFace()).toMatchObject({ backgroundColor: color.surfaceRaised });
  expect(stopFace().boxShadow).toBeUndefined();
});

function runFace(): ViewStyle {
  return StyleSheet.flatten(screen.getByTestId("run-no-route").props.style);
}

test("«Run without a route» is a pill of veiled glass on the glass", async () => {
  await render(<RunNoRouteButton label="Run without a route" onPress={() => {}} />);
  expect(runFace()).toMatchObject({
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    backgroundColor: glass.fill,
    borderColor: color.borderStrong,
  });
});

test("«Run without a route» stays outlined with «Increase Contrast»", async () => {
  jest.mocked(useGlassMode).mockReturnValue("contrast");
  await render(<RunNoRouteButton label="Run without a route" onPress={() => {}} />);
  expect(runFace()).toMatchObject({
    backgroundColor: "transparent",
    borderColor: color.borderStrong,
  });
  expect(runFace().boxShadow).toBeUndefined();
});

import jobDone from "@shaperoute/shared-types/fixtures/route-job-done.json";
import type { RouteRequest, RouteResult } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import { color, glass, radius } from "../theme/tokens";
import { useGlassMode } from "../ui/useGlassMode";
import { DrawButton, RouteOutcome } from "./RoutePanel";

// The yellow command in the glass look (TASK-561 slice 2, ADR-0441, the
// user's direction B): «Draw» and «Start» keep their yellow, the line of
// light on top is drawn inside the button, the short shadow on a frame
// around it — the button clips its edge for the sheen. Nothing is added
// when the button is off, nor with «Reduce Transparency» or «Increase
// Contrast».

jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));

beforeEach(() => jest.mocked(useGlassMode).mockReturnValue("glass"));

const styleOf = (testID: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

const shadows = (style: ViewStyle) =>
  Array.isArray(style.boxShadow) ? style.boxShadow : [];

test("«Draw» stays yellow, its light inside and its shadow on the frame", async () => {
  await render(<DrawButton enabled onDraw={jest.fn()} testID="draw-route" />);
  const face = styleOf("draw-route");
  expect(face).toMatchObject({
    backgroundColor: color.accent,
    borderRadius: radius.lg,
    overflow: "hidden",
  });
  expect(shadows(face)).toEqual([
    expect.objectContaining({ inset: true, color: glass.rimTop }),
  ]);
  const frame = styleOf("draw-glass");
  expect(frame.borderRadius).toBe(radius.lg);
  expect(shadows(frame)).toEqual([
    expect.objectContaining({ offsetY: 2, color: glass.shadow }),
  ]);
  expect(frame.backgroundColor).toBeUndefined();
});

test("«Draw» still draws when touched", async () => {
  const onDraw = jest.fn();
  await render(<DrawButton enabled onDraw={onDraw} testID="draw-route" />);
  await fireEvent.press(screen.getByTestId("draw-route"));
  expect(onDraw).toHaveBeenCalledTimes(1);
});

test("«Draw» off does not stand out: faded, no light, no shadow", async () => {
  await render(<DrawButton enabled={false} onDraw={jest.fn()} testID="draw-route" />);
  expect(styleOf("draw-route")).toMatchObject({ opacity: 0.4 });
  expect(styleOf("draw-route").boxShadow).toBeUndefined();
  expect(styleOf("draw-glass").boxShadow).toBeUndefined();
});

test.each(["solid", "contrast"] as const)(
  "in the %s look «Draw» stays flat",
  async (mode) => {
    jest.mocked(useGlassMode).mockReturnValue(mode);
    await render(<DrawButton enabled onDraw={jest.fn()} testID="draw-route" />);
    expect(styleOf("draw-route")).toMatchObject({ backgroundColor: color.accent });
    expect(styleOf("draw-route").boxShadow).toBeUndefined();
    expect(styleOf("draw-glass").boxShadow).toBeUndefined();
  },
);

const request: RouteRequest = {
  start: [46.0671, 11.1214],
  shape: "heart",
  distance_m: 5000,
  activity: "running",
};

async function outcome(onStart = jest.fn()) {
  await render(
    <RouteOutcome
      view={{
        status: "done",
        request,
        result: jobDone.result as unknown as RouteResult,
      }}
      onCancel={jest.fn()}
      exporting={{ status: "idle" }}
      onExport={jest.fn()}
      onTryDistance={jest.fn()}
      onPickShape={jest.fn()}
      onStart={onStart}
      onSignal={jest.fn()}
    />,
  );
}

test("«Start» is the same yellow glass, and still starts", async () => {
  const onStart = jest.fn();
  await outcome(onStart);
  expect(shadows(styleOf("start-glass"))).toEqual([
    expect.objectContaining({ offsetY: 2, color: glass.shadow }),
  ]);
  const start = screen.getByRole("button", { name: "Start" });
  expect(StyleSheet.flatten(start.props.style)).toMatchObject({
    backgroundColor: color.accent,
  });
  await fireEvent.press(start);
  expect(onStart).toHaveBeenCalledTimes(1);
});

test("«Start» stays flat with «Increase Contrast»", async () => {
  jest.mocked(useGlassMode).mockReturnValue("contrast");
  await outcome();
  expect(styleOf("start-glass").boxShadow).toBeUndefined();
  const start = screen.getByRole("button", { name: "Start" });
  expect(StyleSheet.flatten(start.props.style).boxShadow).toBeUndefined();
});

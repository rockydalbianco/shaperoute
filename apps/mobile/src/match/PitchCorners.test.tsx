/**
 * «Tap two opposite corners of the pitch» (TASK-552 part B5c): the map of
 * the track, two taps, the pitch they make given to the match; taps that
 * make none stay until «Start again»; a third tap is not taken.
 */
import type { LatLon, MatchPitch } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { fromPlane } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import { MAX_TRACK_POINTS, PitchCorners, thinned } from "./PitchCorners";

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const ORIGIN: LatLon = [46.0671, 11.1214];
const T0 = Date.UTC(2026, 11, 5, 18);

function at(x: number, y: number): LatLon {
  return fromPlane(ORIGIN, [x, y]);
}

/** Up and down a pitch 90 m east to west, 50 m north to south. */
const FIXES: TrackFix[] = Array.from({ length: 200 }, (_, i) => ({
  point: at(5 + ((i * 7) % 80), 5 + ((i * 3) % 40)),
  timeMs: T0 + i * 5000,
  accuracyM: 5,
}));

beforeEach(() => {
  injectJavaScript.mockClear();
});

async function show(onPitch = jest.fn<void, [MatchPitch]>()) {
  await render(<PitchCorners fixes={FIXES} halves={[]} onPitch={onPitch} />);
  await tell({ type: "ready" });
  return onPitch;
}

async function tell(message: unknown) {
  await fireEvent(
    screen.getByTestId("pitch-corners-map").children[0] as never,
    "message",
    {
      nativeEvent: { data: JSON.stringify(message) },
    },
  );
}

async function tap([lat, lon]: LatLon) {
  await tell({ type: "tap", lat, lon });
}

function sent(call: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes(call));
}

test("it asks for the two corners, over the map of the track", async () => {
  await show();
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  expect(screen.getByText("Tap two opposite corners of the pitch")).toBeOnTheScreen();
  // No «Start again» before a tap.
  expect(screen.queryByTestId("pitch-corners-again")).toBeNull();
});

test("two opposite corners give the match its pitch", async () => {
  const onPitch = await show();
  await tap(at(0, 0));
  expect(onPitch).not.toHaveBeenCalled();
  expect(sent("window.corners.setTaps(").length).toBeGreaterThan(0);
  await tap(at(90, 50));
  expect(onPitch).toHaveBeenCalledTimes(1);
  const pitch = onPitch.mock.calls[0][0];
  expect(pitch.source).toBe("taps");
  expect(pitch.corners).toHaveLength(4);
  expect(sent("window.corners.setPitch(").length).toBe(1);
});

test("taps that make no pitch stay until «Start again»; a third is not taken", async () => {
  const onPitch = await show();
  await tap(at(0, 0));
  await tap(at(5, 3));
  expect(onPitch).not.toHaveBeenCalled();
  await tap(at(90, 50));
  expect(onPitch).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("pitch-corners-again"));
  expect(screen.queryByTestId("pitch-corners-again")).toBeNull();
  await tap(at(0, 0));
  await tap(at(90, 50));
  expect(onPitch).toHaveBeenCalledTimes(1);
});

test("a long match gives the page a thinned track", () => {
  const long = Array.from(
    { length: MAX_TRACK_POINTS * 3 + 1 },
    (_, i) => FIXES[i % 200],
  );
  expect(thinned(long).length).toBeLessThanOrEqual(MAX_TRACK_POINTS + 1);
  expect(thinned(FIXES)).toHaveLength(200);
});

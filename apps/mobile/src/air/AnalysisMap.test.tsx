/**
 * The map of «Flight analysis» (TASK-479 part F3c): once the page is ready
 * it is told the flight and the pilot at the cursor; «Replay» moves the
 * cursor at the speed chosen until the landing, «Pause» stops it.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

import { AnalysisMap } from "./AnalysisMap";
import { REPLAY_TICK_MS } from "./analysisMapPage";
import { type FlightFix } from "./flightArchive";
import { T0 } from "./syntheticFlight";

jest.mock("react-native-webview");

const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

// Two minutes north, a fix a second.
const FIXES: FlightFix[] = Array.from({ length: 121 }, (_, i) => ({
  timeMs: T0 + i * 1000,
  point: [45 + i * 0.0001, 10] as [number, number],
  altM: 1500 + i,
}));

function calls(name: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes(`window.analysis.${name}(`));
}

/** The map with the page's cursor, as «Flight analysis» holds it. */
function Page({ seen }: { seen: (atMs: number) => void }) {
  const [cursorMs, setCursorMs] = useState<number | null>(null);
  return (
    <AnalysisMap
      fixes={FIXES}
      thermals={[]}
      xc={null}
      varioUnit="mps"
      cursorMs={cursorMs}
      onCursor={(atMs) => {
        seen(atMs);
        setCursorMs(atMs);
      }}
    />
  );
}

async function ready() {
  await fireEvent(screen.getByTestId("analysis-map-page"), "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
}

beforeEach(() => {
  injectJavaScript.mockClear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

it("tells the page the flight and the pilot at the take-off once ready", async () => {
  await render(<Page seen={jest.fn()} />);
  expect(calls("setFlight")).toHaveLength(0);
  await ready();
  expect(calls("setFlight")).toHaveLength(1);
  expect(calls("setFlight")[0]).toContain('"bounds"');
  expect(calls("setPilot")[0]).toContain("window.analysis.setPilot(45, 10, 0");
  // «Map» over it until the page has drawn.
  expect(screen.getByText("Map")).toBeOnTheScreen();
});

it("«Replay» moves the cursor at the speed chosen, «Pause» stops it", async () => {
  const seen = jest.fn();
  await render(<Page seen={seen} />);
  await ready();
  await fireEvent.press(screen.getByTestId("analysis-speed-60"));
  await fireEvent.press(screen.getByText("Replay"));
  expect(seen).toHaveBeenLastCalledWith(T0);
  expect(screen.getByText("Pause")).toBeOnTheScreen();
  await act(async () => {
    jest.advanceTimersByTime(REPLAY_TICK_MS * 3);
  });
  expect(seen).toHaveBeenLastCalledWith(T0 + REPLAY_TICK_MS * 60 * 3);
  // The pilot goes with it, between the fixes.
  expect(calls("setPilot").at(-1)).toContain("window.analysis.setPilot(45.0018");
  await fireEvent.press(screen.getByText("Pause"));
  const count = seen.mock.calls.length;
  await act(async () => {
    jest.advanceTimersByTime(REPLAY_TICK_MS * 5);
  });
  expect(seen).toHaveBeenCalledTimes(count);
  expect(screen.getByText("Replay")).toBeOnTheScreen();
});

it("stops at the landing, and starts again from the take-off", async () => {
  const seen = jest.fn();
  await render(<Page seen={seen} />);
  await ready();
  await fireEvent.press(screen.getByTestId("analysis-speed-60"));
  await fireEvent.press(screen.getByText("Replay"));
  await act(async () => {
    jest.advanceTimersByTime(REPLAY_TICK_MS * 30);
  });
  expect(seen).toHaveBeenLastCalledWith(T0 + 120_000);
  expect(screen.getByText("Replay")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Replay"));
  expect(seen).toHaveBeenLastCalledWith(T0);
});

it("×10 at first; the speed is chosen once", async () => {
  await render(<Page seen={jest.fn()} />);
  expect(screen.getByTestId("analysis-speed-10").props.accessibilityState).toEqual({
    checked: true,
  });
  await fireEvent.press(screen.getByTestId("analysis-speed-1"));
  expect(screen.getByTestId("analysis-speed-1").props.accessibilityState).toEqual({
    checked: true,
  });
  expect(screen.getByTestId("analysis-speed-10").props.accessibilityState).toEqual({
    checked: false,
  });
});

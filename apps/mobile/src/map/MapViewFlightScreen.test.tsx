import type { LatLon } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";

import { setMapCovered, useMapCovered } from "../navigation/mapCovered";
import { MapView } from "./MapView";

// Under the flight screen nobody sees the run's map (TASK-534 part B): as
// under pocket mode's black screen, the page is told nothing of the run
// until the flight screen closes, and then once how things are.

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

/** Fixes 11 m apart along a meridian. */
const FIXES: LatLon[] = Array.from({ length: 40 }, (_, i) => [46 + i * 0.0001, 11]);

type Told = { type: string; [key: string]: unknown };

function told(): Told[] {
  return injectJavaScript.mock.calls.map(([script]) => {
    const text = script as string;
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Told;
  });
}

const onError = jest.fn();

/** The map of a free run (a flight) after `fixes` fixes. */
function flying(fixes: number) {
  return (
    <MapView
      start={FIXES[0]}
      route={null}
      track={FIXES.slice(0, fixes)}
      following={FIXES[fixes - 1]}
      heading={0}
      onError={onError}
    />
  );
}

beforeEach(() => {
  injectJavaScript.mockClear();
});

afterEach(async () => {
  await act(async () => setMapCovered(false));
});

test("covered by the flight screen, the page is told nothing of the run", async () => {
  const { rerender } = await render(flying(5));
  await fireEvent(screen.getByTestId("map"), "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
  await act(async () => setMapCovered(true));
  injectJavaScript.mockClear();
  for (let fixes = 6; fixes <= 30; fixes += 1) {
    await rerender(flying(fixes));
  }
  expect(told()).toEqual([]);

  await act(async () => setMapCovered(false));
  // The fixes under the flight screen, at once; and where the pilot is now.
  expect(told().filter((message) => message.type.includes("Track")).length).toBe(1);
  const follow = told().filter((message) => message.type === "follow");
  expect(follow).toHaveLength(1);
  expect(JSON.stringify(follow[0])).toContain(String(FIXES[29][0]));
});

test("it says whether the run's map is covered", async () => {
  const { result } = await renderHook(() => useMapCovered());
  expect(result.current).toBe(false);
  await act(async () => setMapCovered(true));
  expect(result.current).toBe(true);
  await act(async () => setMapCovered(false));
  expect(result.current).toBe(false);
});

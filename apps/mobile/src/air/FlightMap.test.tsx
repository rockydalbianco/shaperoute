/**
 * The «Map» widget (TASK-479 part A1): once the page is ready it is told the
 * view, the take-off, the pilot and the track; then the pilot at most once
 * a second and the track once every 5 s; the two buttons change the view
 * for every map and are kept; a small widget has no buttons.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { Track } from "../navigation/trackRecorder";
import { color } from "../theme/tokens";
import { FlightMap, flightMapFps } from "./FlightMap";
import { loadFlightMapPrefs, resetFlightMapPrefs } from "./flightMapPrefs";
import { refreshWinds, resetWinds } from "./windStore";
import {
  manualWaypointsNow,
  removeManualWaypoints,
  resetManualWaypoints,
} from "./manualWaypoints";
import { flightOf, T0 } from "./syntheticFlight";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

jest.mock("react-native-webview");

const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const FULL = flightOf([
  { kind: "glide", seconds: 60, airspeedMps: 10, headingDeg: 90, varioMps: -1 },
]);
const upTo = (seconds: number): Track => ({
  fixes: FULL.fixes.slice(0, seconds + 1),
  distanceM: 0,
});

function calls(name: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes(`window.flight.${name}(`));
}

function show(track: Track, height = 400) {
  return render(
    <FlightMap
      track={track}
      takeoffMs={T0}
      takeoff={FULL.fixes[0].point}
      headingDeg={90}
      circling={false}
      palette={color}
      height={height}
    />,
  );
}

beforeEach(() => {
  injectJavaScript.mockClear();
  resetFlightMapPrefs();
});

it("tells the page everything once it is ready, then the pilot at most once a second", async () => {
  const view = await show(upTo(20));
  expect(calls("setPilot")).toHaveLength(0);
  await fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
  expect(calls("setView")).toEqual([
    "if (window.flight) { window.flight.setView(true, true); } true;",
  ]);
  expect(calls("setTakeoff")).toHaveLength(1);
  expect(calls("setPilot")).toHaveLength(1);
  expect(calls("setTrack")).toHaveLength(1);
  // The airspaces go with the track (part E2): none without a file.
  expect(calls("setAirspace")).toEqual([
    'if (window.flight) { window.flight.setAirspace({"type":"FeatureCollection","features":[]}); } true;',
  ]);
  // The next fix, a second later: the pilot; the track waits 5 s.
  await view.rerender(
    <FlightMap
      track={upTo(21)}
      takeoffMs={T0}
      takeoff={FULL.fixes[0].point}
      headingDeg={90}
      circling={false}
      palette={color}
      height={400}
    />,
  );
  expect(calls("setPilot")).toHaveLength(2);
  expect(calls("setTrack")).toHaveLength(1);
  await view.rerender(
    <FlightMap
      track={upTo(25)}
      takeoffMs={T0}
      takeoff={FULL.fixes[0].point}
      headingDeg={90}
      circling={false}
      palette={color}
      height={400}
    />,
  );
  expect(calls("setTrack")).toHaveLength(2);
});

it("keeps the frames a second the page tells", async () => {
  await show(upTo(5));
  await fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
    nativeEvent: { data: '{"type":"fps","fps":38}' },
  });
  expect(flightMapFps()).toBe(38);
});

it("turns 2D and north up with its buttons, and keeps it", async () => {
  await show(upTo(5));
  await fireEvent.press(screen.getByTestId("flight-map-kind"));
  await fireEvent.press(screen.getByTestId("flight-map-turn"));
  expect(loadFlightMapPrefs()).toEqual({ threeD: false, headingUp: false });
  expect(screen.getByText("2D")).toBeTruthy();
  // The button says where it takes, in words VoiceOver can read.
  expect(screen.getByTestId("flight-map-kind").props.accessibilityLabel).toBe(
    "Show the map in 3D",
  );
  expect(screen.getByText("N")).toBeTruthy();
  await act(async () => {});
});

it("has no buttons when small", async () => {
  await show(upTo(5), 120);
  expect(screen.queryByTestId("flight-map-kind")).toBeNull();
});

describe("the pilot's own waypoints (D5)", () => {
  beforeEach(() => {
    resetManualWaypoints();
    removeManualWaypoints();
  });

  const message = (data: string) =>
    fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
      nativeEvent: { data },
    });

  it("adds a waypoint or a landing where the map is pressed long, and draws it", async () => {
    await show(upTo(5));
    await message('{"type":"ready"}');
    await message('{"type":"press","lat":46.1,"lon":11.2}');
    await fireEvent.press(screen.getByTestId("map-point-waypoint"));
    await message('{"type":"press","lat":46.2,"lon":11.3}');
    await fireEvent.press(screen.getByTestId("map-point-landing"));
    expect(manualWaypointsNow().map((one) => [one.name, one.landing])).toEqual([
      ["W01", false],
      ["L01", true],
    ]);
    const last = calls("setWaypoints").pop()!;
    expect(last).toContain('"name":"W01"');
    expect(last).toContain('"name":"L01","landing":true,"manual":true');
  });

  it("adds nothing when the pilot cancels", async () => {
    await show(upTo(5));
    await message('{"type":"press","lat":46.1,"lon":11.2}');
    await fireEvent.press(screen.getByTestId("map-point-cancel"));
    expect(manualWaypointsNow()).toEqual([]);
    expect(screen.queryByTestId("map-point-sheet")).toBeNull();
  });
});

it("keeps its touches, so a long press does not also open the screen's editor (D5)", async () => {
  await show(upTo(5));
  expect(screen.getByTestId("flight-map").props.onStartShouldSetResponder()).toBe(true);
});

describe("the wind aloft (H)", () => {
  beforeEach(() => resetWinds());

  it("sends the wind of the hour at the pilot's level, numbers only", async () => {
    const track = upTo(5);
    const at = new Date(track.fixes[5].timeMs);
    at.setUTCMinutes(0, 0, 0);
    await act(async () => {
      await refreshWinds([45.74, 10.84], Date.now(), () =>
        Promise.resolve({
          kind: "ok",
          value: {
            source: "icon-d2",
            run: at.toISOString(),
            attribution: "DWD ICON-D2, CC BY 4.0",
            lat: 45.74,
            lon: 10.84,
            levels: [850, 700, 600, 500],
            hours: [
              {
                time: at.toISOString(),
                winds: [
                  { hpa: 850, speed_ms: 4, from_deg: 200 },
                  { hpa: 700, speed_ms: 5, from_deg: 217 },
                  { hpa: 600, speed_ms: 8, from_deg: 230 },
                  { hpa: 500, speed_ms: 12, from_deg: 250 },
                ],
              },
            ],
          },
        }),
      );
    });
    await show(track);
    await fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
      nativeEvent: { data: '{"type":"ready"}' },
    });
    const last = calls("setWind").pop()!;
    expect(last).toContain('"from":');
    expect(last).toMatch(/"label":"\d{3} hPa · \d+ km\/h"/);
  });
});

it("tells the page nothing while unseen, and how things are once seen again (TASK-534 B)", async () => {
  const at = (seconds: number, seen: boolean) => (
    <FlightMap
      track={upTo(seconds)}
      takeoffMs={T0}
      takeoff={FULL.fixes[0].point}
      headingDeg={90}
      circling={false}
      palette={color}
      height={400}
      seen={seen}
    />
  );
  const view = await render(at(10, true));
  await fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
  injectJavaScript.mockClear();
  for (let seconds = 11; seconds <= 20; seconds += 1) {
    await view.rerender(at(seconds, false));
  }
  for (const name of ["setPilot", "setTrack", "setAirspace", "setTask"]) {
    expect(calls(name)).toHaveLength(0);
  }
  await view.rerender(at(20, true));
  expect(calls("setPilot")).toHaveLength(1);
  expect(calls("setTrack")).toHaveLength(1);
  expect(calls("setPilot")[0]).toContain(
    `setPilot(${FULL.fixes[20].point[0]}, ${FULL.fixes[20].point[1]},`,
  );
});

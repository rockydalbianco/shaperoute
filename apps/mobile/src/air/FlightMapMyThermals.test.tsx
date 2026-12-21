/**
 * «My thermals» on the flight map (TASK-625 part B): the third button only
 * with the switch on and kept flights; it turns the layer on and off and
 * the choice is kept; the dots go to the page when they change, not at
 * every fix; a touched dot shows its line for a few seconds. The hook works
 * the kept flights out only while the layer is on, and the dots again only
 * when the pilot has moved MOVED_M.
 */
import type { LatLon } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";

import type { Track } from "../navigation/trackRecorder";
import type { KeptList } from "../storage/keptList";
import { color } from "../theme/tokens";
import { DOT_LINE_MS, FlightMap } from "./FlightMap";
import type { FlightUnits } from "./flightUnits";
import { buildFlightMapPage, parseFlightMapMessage } from "./flightMapPage";
import {
  isFlightMapPrefs,
  loadFlightMapPrefs,
  resetFlightMapPrefs,
} from "./flightMapPrefs";
import type { FlightThermals, MyThermalsShelf, ThermalDot } from "./myThermals";
import { flightOf, ORIGIN, T0 } from "./syntheticFlight";
import { destination } from "./taskRoute";
import { MOVED_M, thermalDotLine, useMyThermals } from "./useMyThermals";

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
  return {
    File,
    Directory: class {},
    Paths: { document: { uri: "file:///documents/" } },
  };
});

jest.mock("react-native-webview");

// The map's own hook is replaced: the widget is tested with dots it is
// given; the hook is tested on its own below.
const mockNow: { value: { flights: number; dots: ThermalDot[] } | null } = {
  value: null,
};
jest.mock("./useMyThermals", () => {
  const actual =
    jest.requireActual<typeof import("./useMyThermals")>("./useMyThermals");
  return {
    ...actual,
    useMyThermals: (at: unknown, shown: boolean, options?: unknown) =>
      options === undefined
        ? mockNow.value === null
          ? null
          : { flights: mockNow.value.flights, dots: shown ? mockNow.value.dots : [] }
        : actual.useMyThermals(at as never, shown, options as never),
  };
});

const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const DAY = 86_400_000;
const NOON_2026 = Date.UTC(2026, 7, 14, 12);
const METRIC: FlightUnits = { altitude: "m", vario: "mps", speed: "kmh" };

const DOTS: ThermalDot[] = [
  { centre: ORIGIN, climbMps: 2.1, exitAltM: 2150, times: 3, lastMs: NOON_2026 },
  {
    centre: destination(ORIGIN, 90, 2_000),
    climbMps: 0.8,
    exitAltM: 1900,
    times: 1,
    lastMs: NOON_2026 - 30 * DAY,
  },
];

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

function map(track: Track) {
  return (
    <FlightMap
      track={track}
      takeoffMs={T0}
      takeoff={FULL.fixes[0].point}
      headingDeg={90}
      circling={false}
      palette={color}
      height={400}
    />
  );
}

async function ready() {
  await fireEvent(screen.getByTestId("flight-map").children[0] as never, "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
}

beforeEach(() => {
  injectJavaScript.mockClear();
  resetFlightMapPrefs();
  mockNow.value = null;
});

describe("the flight map with «My thermals»", () => {
  it("has no button and sends no dots while the switch is off", async () => {
    await render(map(upTo(10)));
    await ready();
    expect(screen.queryByTestId("flight-map-thermals")).toBeNull();
    expect(calls("setThermals")).toEqual([]);
  });

  it("has no button without kept flights", async () => {
    mockNow.value = { flights: 0, dots: [] };
    await render(map(upTo(10)));
    await ready();
    expect(screen.queryByTestId("flight-map-thermals")).toBeNull();
  });

  it("starts off, turns on and off, keeps the choice, sends the dots when they change", async () => {
    mockNow.value = { flights: 2, dots: DOTS };
    const view = await render(map(upTo(10)));
    await ready();
    const button = screen.getByTestId("flight-map-thermals");
    expect(button.props.accessibilityLabel).toBe("Show my thermals");
    expect(calls("setThermals")).toEqual([
      'if (window.flight) { window.flight.setThermals({"type":"FeatureCollection","features":[]}); } true;',
    ]);

    await fireEvent.press(button);
    expect(loadFlightMapPrefs().myThermals).toBe(true);
    expect(screen.getByTestId("flight-map-thermals").props.accessibilityLabel).toBe(
      "Hide my thermals",
    );
    const sent = calls("setThermals");
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('"properties":{"v":2.1,"i":0}');
    expect(sent[1]).toContain(`"coordinates":[${ORIGIN[1]},${ORIGIN[0]}]`);

    // The next fixes: the same dots, not sent again.
    await view.rerender(map(upTo(11)));
    await view.rerender(map(upTo(12)));
    expect(calls("setThermals")).toHaveLength(2);

    await fireEvent.press(screen.getByTestId("flight-map-thermals"));
    expect(loadFlightMapPrefs().myThermals).toBe(false);
    expect(calls("setThermals")).toHaveLength(3);
  });

  it("shows a touched dot's line for a few seconds", async () => {
    jest.useFakeTimers();
    try {
      mockNow.value = { flights: 2, dots: DOTS };
      await render(map(upTo(10)));
      await ready();
      await fireEvent.press(screen.getByTestId("flight-map-thermals"));
      await fireEvent(
        screen.getByTestId("flight-map").children[0] as never,
        "message",
        {
          nativeEvent: { data: '{"type":"thermal","index":1}' },
        },
      );
      expect(screen.getByTestId("flight-map-thermal-line")).toBeTruthy();
      expect(screen.getByText(/^\+0\.8 m\/s · up to 1900 m · /)).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(DOT_LINE_MS);
      });
      expect(screen.queryByTestId("flight-map-thermal-line")).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("the map's page and its choice", () => {
  it("draws the dots and tells which one is touched", () => {
    const page = buildFlightMapPage(color, "en");
    expect(page).toContain('"flight-thermal-dot"');
    expect(page).toContain("setThermals: setThermals");
    expect(parseFlightMapMessage('{"type":"thermal","index":4}')).toEqual({
      type: "thermal",
      index: 4,
    });
    expect(parseFlightMapMessage('{"type":"thermal","index":-1}')).toBeNull();
    expect(parseFlightMapMessage('{"type":"thermal","index":1.5}')).toBeNull();
  });

  it("reads a choice saved before «My thermals» as off", () => {
    expect(isFlightMapPrefs({ threeD: true, headingUp: false })).toBe(true);
    expect(isFlightMapPrefs({ threeD: true, headingUp: false, myThermals: true })).toBe(
      true,
    );
    expect(
      isFlightMapPrefs({ threeD: true, headingUp: false, myThermals: "yes" }),
    ).toBe(false);
  });
});

describe("a dot's line", () => {
  it("writes climb, height, times and the last day", () => {
    expect(thermalDotLine(DOTS[0], METRIC, "en", NOON_2026)).toBe(
      "+2.1 m/s · up to 2150 m · 3 times · last Aug 14",
    );
  });

  it("writes only the day for one thermal, with the year when not this year's", () => {
    expect(thermalDotLine(DOTS[1], METRIC, "en", NOON_2026)).toBe(
      "+0.8 m/s · up to 1900 m · Jul 15",
    );
    expect(thermalDotLine(DOTS[1], METRIC, "en", NOON_2026 + 365 * DAY)).toBe(
      "+0.8 m/s · up to 1900 m · Jul 15, 2026",
    );
  });

  it("follows the flight screen's units", () => {
    expect(
      thermalDotLine(
        DOTS[0],
        { altitude: "ft", vario: "fpm", speed: "kt" },
        "en",
        NOON_2026,
      ),
    ).toBe("+410 ft/min · up to 7054 ft · 3 times · last Aug 14");
  });
});

describe("useMyThermals", () => {
  function memoryList(): KeptList<FlightThermals> {
    let kept: FlightThermals[] = [];
    return {
      load: () => kept,
      save: (list) => {
        kept = list;
        return true;
      },
    };
  }

  function shelfOf(count: number) {
    const reads: string[] = [];
    const keys = Array.from({ length: count }, (_, i) => `${i}`.padStart(16, "0"));
    const shelf: MyThermalsShelf = {
      flights: () =>
        keys.map((key, i) => ({
          key,
          source: "muw",
          startMs: T0 + i * DAY,
          takeoff: ORIGIN,
        })),
      read: (key) => {
        reads.push(key);
        return null;
      },
      list: memoryList(),
    };
    // Each flight already worked out: one thermal at the origin.
    shelf.list.save(
      keys.map((key, i) => ({
        key,
        thermals: [
          {
            centre: ORIGIN,
            climbMps: 1 + i,
            seconds: 60,
            exitAltM: 2000,
            atMs: T0 + i * DAY,
          },
        ],
      })),
    );
    return { shelf, reads };
  }

  it("is null with the switch off and reads nothing", async () => {
    const { shelf } = shelfOf(2);
    const flights = jest.spyOn(shelf, "flights");
    const { result } = await renderHook(() =>
      useMyThermals(ORIGIN, true, { on: false, shelf }),
    );
    expect(result.current).toBeNull();
    expect(flights).not.toHaveBeenCalled();
  });

  it("counts the flights but works nothing out while the layer is off", async () => {
    jest.useFakeTimers();
    try {
      const { shelf } = shelfOf(2);
      const load = jest.spyOn(shelf.list, "load");
      const { result } = await renderHook(() =>
        useMyThermals(ORIGIN, false, { on: true, shelf }),
      );
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
      expect(result.current).toEqual({ flights: 2, dots: [] });
      expect(load).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("gives the dots near the pilot, worked out again only past MOVED_M", async () => {
    jest.useFakeTimers();
    try {
      const { shelf } = shelfOf(2);
      const { result, rerender } = await renderHook(
        ({ at }: { at: LatLon }) => useMyThermals(at, true, { on: true, shelf }),
        { initialProps: { at: ORIGIN } },
      );
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
      const first = result.current?.dots ?? [];
      expect(first).toHaveLength(1);
      expect(first[0].times).toBe(2);

      await rerender({ at: destination(ORIGIN, 0, MOVED_M - 100) });
      expect(result.current?.dots).toBe(first);

      await rerender({ at: destination(ORIGIN, 0, MOVED_M + 100) });
      expect(result.current?.dots).not.toBe(first);
      expect(result.current?.dots).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });
});

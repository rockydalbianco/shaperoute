import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setPocketOn } from "../navigation/pocketOn";
import type { Track } from "../navigation/trackRecorder";
import * as airspaceProfile from "./airspaceProfile";
import { resetAirspace, setAirspace } from "./airspaceStore";
import { defaultFlightPrefs, profileName, saveFlightPrefs } from "./flightLayout";
import { FlightLive } from "./FlightLive";
import { resetFlightNotice } from "./flightNotice";
import * as instrument from "./instrument";
import type { Airspace } from "./openair";
import { flightOf, pointAt } from "./syntheticFlight";
import * as screenData from "./useFlightScreenData";
import { DEFAULT_VARIO_PREFS, resetVarioPrefs, setVarioPrefs } from "./varioPrefs";
import { playTone } from "./varioSound";

/**
 * One clock for the flight (TASK-534 part C): with the fixes coming once a
 * second the flight screen is drawn once a fix, and nobody seeing it
 * (pocket mode) nothing of it is worked out, while the vario still sounds.
 */

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native-webview");
jest.mock("./varioSound", () => ({ playTone: jest.fn(), stopTones: jest.fn() }));
jest.mock("./siteLandings", () => ({
  ...jest.requireActual("./siteLandings"),
  refreshSiteLandings: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.7)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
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

/** Two minutes climbing in circles, one fix a second from T0. */
const FLIGHT: Track = flightOf([
  {
    kind: "circle",
    seconds: 120,
    airspeedMps: 10,
    turnSeconds: 20,
    direction: 1,
    varioMps: 2.4,
  },
]);
/** The first fixes already flown. */
const FIRST = 60;

function upTo(count: number): Track {
  return { ...FLIGHT, fixes: FLIGHT.fixes.slice(0, count) };
}

const AROUND: Airspace = {
  class: "R",
  name: "AROUND",
  floor: { kind: "ground" },
  ceiling: { kind: "aboveSea", metres: 4000 },
  points: [
    pointAt(-5000, -5000),
    pointAt(5000, -5000),
    pointAt(5000, 5000),
    pointAt(-5000, 5000),
  ],
};

/** «XC», with the altitude chart and its airspace bands. */
function chooseXc(): void {
  const prefs = defaultFlightPrefs("km");
  const current = prefs.profiles.findIndex((profile) => profileName(profile) === "XC");
  saveFlightPrefs({ ...prefs, current });
}

/** The recording at its fix FIRST, in the air, with the flight screen open
 * and laid out. */
async function flying() {
  const view = await render(<FlightLive track={upTo(FIRST)} live />);
  await fireEvent.press(screen.getByTestId("flight-screen-open"));
  await fireEvent(screen.getByTestId("flight-pages"), "layout", {
    nativeEvent: { layout: { width: 390, height: 640 } },
  });
  return view;
}

/** The next `count` fixes, one a second. */
async function fixesCome(
  rerender: (ui: React.ReactElement) => Promise<void> | void,
  count: number,
) {
  for (let i = 1; i <= count; i += 1) {
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await rerender(<FlightLive track={upTo(FIRST + i)} live />);
  }
}

beforeEach(() => {
  jest.useFakeTimers({ now: FLIGHT.fixes[FIRST - 1].timeMs });
  resetFlightNotice();
  resetVarioPrefs();
  setVarioPrefs(DEFAULT_VARIO_PREFS);
  chooseXc();
  setAirspace({ fileName: "t.txt", loadedAtMs: 0, airspaces: [AROUND], unread: 0 });
  jest.mocked(playTone).mockClear();
});

afterEach(async () => {
  await act(async () => setPocketOn(false));
  resetAirspace();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("draws the flight screen once a fix, not twice a second (criterion 16)", async () => {
  const drawn = jest.spyOn(screenData, "useFlightScreenData");
  const { rerender } = await flying();
  expect(screen.getByTestId("flight-screen")).toBeTruthy();
  drawn.mockClear();
  await fixesCome(rerender, 10);
  expect(drawn.mock.calls.length).toBeGreaterThanOrEqual(10);
  expect(drawn.mock.calls.length).toBeLessThanOrEqual(11);
});

it("once the fixes stop, the clock ticks: the numbers age", async () => {
  const drawn = jest.spyOn(screenData, "useFlightScreenData");
  await flying();
  drawn.mockClear();
  for (let second = 1; second <= 25; second += 1) {
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
  }
  // A tick a second once a fix is late.
  expect(drawn.mock.calls.length).toBeGreaterThanOrEqual(20);
  const last = drawn.mock.calls[drawn.mock.calls.length - 1];
  expect(last[1]).toBeGreaterThan(FLIGHT.fixes[FIRST - 1].timeMs + 20_000);
});

it("unseen, ten fixes work nothing of the screen out, and the vario sounds (criterion 18)", async () => {
  const numbers = jest.spyOn(instrument, "instrumentNow");
  const bands = jest.spyOn(airspaceProfile, "profileBands");
  const { rerender } = await flying();
  // Seen, the screen works them out: on the page of the chart too.
  expect(numbers).toHaveBeenCalled();
  await fireEvent(screen.getByTestId("flight-pages-scroll"), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: 390, y: 0 } },
  });
  expect(bands).toHaveBeenCalled();
  await act(async () => setPocketOn(true));
  numbers.mockClear();
  bands.mockClear();
  jest.mocked(playTone).mockClear();
  await fixesCome(rerender, 10);
  expect(numbers).not.toHaveBeenCalled();
  expect(bands).not.toHaveBeenCalled();
  const tones = jest.mocked(playTone).mock.calls.map(([tone]) => tone);
  expect(tones.length).toBeGreaterThanOrEqual(10);
  expect(tones.every((tone) => tone !== null && tone.kind === "climb")).toBe(true);
  // Seen again: at once, as things are.
  await act(async () => setPocketOn(false));
  expect(numbers).toHaveBeenCalled();
});

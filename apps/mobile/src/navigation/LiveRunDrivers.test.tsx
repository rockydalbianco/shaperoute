import { act, render } from "@testing-library/react-native";
import * as Location from "expo-location";
import type { ReactNode } from "react";

import { FreeRunDriver, MapTurnDriver, NavigationDriver } from "./LiveRunDrivers";
import { liveRun, NO_LIVE_RUN, publishLiveRun, useLiveRun } from "./liveRun";
import { useMapTurnOfMap } from "./LiveRunViews";
import { setPocketOn } from "./pocketOn";
import { FIRST_PAGE, setRunPage } from "./runPage";
import { addFix, emptyTrack, type Track } from "./trackRecorder";
import type { FreeRunState } from "./useFreeRun";
import type { NavigationState } from "./useNavigation";

/*
 * TASK-504: a GPS fix, or a reading of the compass, draws again what reads
 * the run, never the component that holds the drivers (the app's root).
 * The run's hooks are stood in for by ones whose state the test sets, as a
 * fix would; the map's turn is the real one, with the compass faked.
 */

let mockSetFree: ((state: FreeRunState) => void) | null = null;
let mockSetNavigation: ((state: NavigationState) => void) | null = null;

jest.mock("./useFreeRun", () => {
  const { useState } = jest.requireActual("react");
  const none = { fixes: [], distanceM: 0 };
  return {
    useFreeRun: () => {
      const [state, setState] = useState({ status: "starting" });
      mockSetFree = setState;
      return state;
    },
    trackOf: (state: FreeRunState) => (state.status === "running" ? state.track : none),
  };
});

jest.mock("./useNavigation", () => {
  const { useState } = jest.requireActual("react");
  const none = { fixes: [], distanceM: 0 };
  return {
    useNavigation: () => {
      const [state, setState] = useState({ status: "starting" });
      mockSetNavigation = setState;
      return state;
    },
    trackOfNavigation: (state: NavigationState) =>
      state.status === "following" ? state.track : none,
  };
});

jest.mock("expo-location", () => ({
  watchHeadingAsync: jest.fn(),
}));

type Heading = Parameters<Parameters<typeof Location.watchHeadingAsync>[0]>[0];

const NOW = 1_700_000_000_000;
let needle: ((heading: Heading) => void) | null = null;

beforeEach(() => {
  needle = null;
  jest.mocked(Location.watchHeadingAsync).mockImplementation(async (callback) => {
    needle = callback;
    return { remove: jest.fn() };
  });
  jest.useFakeTimers({ now: NOW });
  setRunPage(FIRST_PAGE);
  setPocketOn(false);
});

afterEach(() => {
  jest.useRealTimers();
  setRunPage(FIRST_PAGE);
  setPocketOn(false);
  publishLiveRun(NO_LIVE_RUN);
});

/** A track of `n` fixes going north, the last one a second ago. */
function trackOfLength(n: number): Track {
  let track = emptyTrack();
  for (let i = 0; i < n; i += 1) {
    track = addFix(track, {
      point: [46 + i * 0.0001, 11],
      timeMs: NOW - (n - i) * 1000,
      accuracyM: 5,
    });
  }
  return track;
}

/** Each draw of the components below, by name. */
const drew = jest.fn<void, [string]>();
const draws = (name: string) =>
  drew.mock.calls.filter(([drawn]) => drawn === name).length;

/** The app's root: the drivers, and what reads the run. */
function Root({ children }: { children: ReactNode }) {
  drew("root");
  return <>{children}</>;
}

function FreeReader() {
  drew("free");
  useLiveRun((run) => run.free);
  return null;
}

function NavigationReader() {
  drew("navigation");
  useLiveRun((run) => run.navigation);
  return null;
}

function TurnReader() {
  drew("turn");
  useLiveRun((run) => run.mapTurn);
  return null;
}

/** Reads the map's turn as the map does. */
function MapReader() {
  drew("map");
  useMapTurnOfMap();
  return null;
}

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  drew.mockClear();
});

test("a fix of the run without a route draws its readers, not the root", async () => {
  await render(
    <Root>
      <FreeRunDriver active />
      <FreeReader />
      <NavigationReader />
    </Root>,
  );
  const root = draws("root");
  const free = draws("free");
  const navigation = draws("navigation");
  for (let n = 1; n <= 3; n += 1) {
    const state: FreeRunState = {
      status: "running",
      track: trackOfLength(n),
      position: [46 + n * 0.0001, 11],
    };
    await act(async () => {
      mockSetFree?.(state);
    });
    expect(liveRun().free).toBe(state);
  }
  expect(draws("root")).toBe(root);
  expect(draws("free")).toBe(free + 3);
  // What reads the other run is not drawn either.
  expect(draws("navigation")).toBe(navigation);
});

test("a fix of the run along a route draws its readers, not the root", async () => {
  await render(
    <Root>
      <NavigationDriver points={[[46, 11]]} directions={[]} active />
      <NavigationReader />
    </Root>,
  );
  const root = draws("root");
  const navigation = draws("navigation");
  const state = {
    status: "following",
    navigation: {},
    position: [46, 11],
    track: trackOfLength(2),
  } as unknown as NavigationState;
  await act(async () => {
    mockSetNavigation?.(state);
  });
  expect(liveRun().navigation).toBe(state);
  expect(draws("root")).toBe(root);
  expect(draws("navigation")).toBe(navigation + 1);
});

test("the compass turns the map without drawing the root", async () => {
  setRunPage("compass");
  await render(
    <Root>
      <FreeRunDriver active />
      <MapTurnDriver rotationDeg={null} on navigating={false} />
      <TurnReader />
    </Root>,
  );
  await settle();
  expect(liveRun().mapTurn.compass).toBe(true);
  const root = draws("root");
  await act(async () => {
    needle?.({ trueHeading: 90, magHeading: 90, accuracy: 3 });
  });
  expect(liveRun().mapTurn.facing).toBe(90);
  expect(liveRun().mapTurn.turn).toEqual({ bearing: 90 });
  expect(draws("root")).toBe(root);
});

test("a fix that changes nothing of the map's turn does not draw its readers", async () => {
  await render(
    <Root>
      <FreeRunDriver active />
      <MapTurnDriver rotationDeg={30} on={false} navigating={false} />
      <TurnReader />
    </Root>,
  );
  await settle();
  const told = liveRun().mapTurn;
  expect(told.arrow).toBe(true);
  const turn = draws("turn");
  await act(async () => {
    mockSetFree?.({ status: "running", track: trackOfLength(1), position: [46, 11] });
  });
  expect(liveRun().mapTurn).toBe(told);
  expect(draws("turn")).toBe(turn);
});

test("gone with the app, the run is no run again", async () => {
  const screen = await render(
    <Root>
      <FreeRunDriver active />
      <NavigationDriver points={null} directions={[]} active={false} />
      <MapTurnDriver rotationDeg={30} on={false} navigating={false} />
    </Root>,
  );
  await settle();
  await act(async () => {
    mockSetFree?.({ status: "running", track: trackOfLength(1), position: [46, 11] });
  });
  expect(liveRun().free.status).toBe("running");
  await screen.unmount();
  expect(liveRun()).toEqual(NO_LIVE_RUN);
});

test("the page telling each turn of the map draws the arrow, not the map", async () => {
  await render(
    <Root>
      <MapTurnDriver rotationDeg={30} on={false} navigating={false} />
      <TurnReader />
      <MapReader />
    </Root>,
  );
  await settle();
  const turn = draws("turn");
  const map = draws("map");
  for (const bearing of [10, 20, 25]) {
    await act(async () => {
      liveRun().mapTurn.onTurned(bearing);
    });
  }
  expect(liveRun().mapTurn.shown).toBe(25);
  expect(draws("turn")).toBe(turn + 3);
  expect(draws("map")).toBe(map);
});

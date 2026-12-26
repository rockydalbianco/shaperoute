import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Alert, type AlertButton, AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { type FreeStop, stopFreeRun } from "../match/endWithoutGps";
import { endFreeRun, type FreeRun } from "../navigation/freeRun";
import { FreeRunDriver } from "../navigation/LiveRunDrivers";
import { liveRun, useLiveRun } from "../navigation/liveRun";
import { pauseRun, runControl, skipCountdown } from "../navigation/runControl";
import { clearRun, interruptedRun, loadRun } from "../navigation/trackStore";
import { trackOf } from "../navigation/useFreeRun";
import { type Sport, saveSport } from "../settings/sport";
import { GolfLive } from "./GolfLive";
import { keepGolfRoundOfRun, loadGolfOutbox } from "./golfOut";
import { golfStroke, newGolfRound, setGolfPar } from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { askGolfWithoutGps } from "./golfWithoutGps";

// TASK-552 part C10 with the real recorder, controls and round: only the
// phone's GPS, its files and its alert are made up.

jest.mock("./golfOn", () => ({ GOLF_ON: true }));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("expo-location", () => ({
  Accuracy: { BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const OWNER = 7;
const noCourses = jest.fn(() => new Promise<Response>(() => {}));

let nowMs = T0;
let listening: ((position: Location.LocationObject) => void) | null = null;
let changes: ((next: AppStateStatus) => void)[] = [];
let alert: jest.SpyInstance;

function allowed(granted: boolean, services = true) {
  const answer = { granted } as Location.LocationPermissionResponse;
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(answer);
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(answer);
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(services);
}

function Golf({ active }: { active: boolean }) {
  const track = useLiveRun((run) => trackOf(run.free));
  return (
    <>
      <FreeRunDriver active={active} />
      {active && <GolfLive track={track} fetchFn={noCourses} />}
    </>
  );
}

/** The phone hears the GPS `northM` metres on, `minutes` later. */
function hear(minutes: number, northM: number, accuracy = 5) {
  return act(async () => {
    nowMs += minutes * MIN;
    listening?.({
      coords: { latitude: 46.0122 + northM / 111_195, longitude: 11.2986, accuracy },
      timestamp: nowMs,
    } as Location.LocationObject);
  });
}

/** The app comes back in front, from Settings. */
function back() {
  return act(async () => {
    for (const change of [...changes]) {
      change("active");
    }
  });
}

/** «Stop», as App.tsx has it. */
let shown: FreeStop<FreeRun>["kind"] | null = null;
async function stop() {
  const show = (next: FreeStop<FreeRun>): void => {
    shown = next.kind;
    if (next.kind === "ask") {
      const { discard } = next;
      askGolfWithoutGps(() => show(discard()));
    }
  };
  await act(async () => show(stopFreeRun(endFreeRun, clearRun)));
}

function touch(text: string) {
  const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[];
  return act(async () => buttons.find((one) => one.text === text)?.onPress?.());
}

/** Golf recorded, a round started with two strokes on a par 4. */
async function playing() {
  const view = await render(<Golf active />);
  await act(async () => skipCountdown());
  await act(async () => fireEvent.press(screen.getByText("Done")));
  await act(async () => fireEvent.press(screen.getByText("Par 4")));
  await act(async () => fireEvent.press(screen.getByTestId("golf-stroke")));
  await act(async () => fireEvent.press(screen.getByTestId("golf-stroke")));
  expect(loadGolfRound()?.holes[0]).toMatchObject({ par: 4, strokes: 2 });
  return view;
}

/** «Save» at the end of the run in the file. */
function save(): boolean {
  const fixes = loadRun()?.track.fixes ?? [];
  return keepGolfRoundOfRun(
    OWNER,
    "run-1",
    "golf",
    fixes.map(({ timeMs }) => ({ time_ms: timeMs })),
    nowMs,
  );
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(OWNER);
  saveSport("golf" as Sport);
  nowMs = T0;
  listening = null;
  changes = [];
  shown = null;
  allowed(true);
  jest.mocked(Location.watchPositionAsync).mockImplementation(async (_, callback) => {
    listening = callback;
    return {
      remove: () => {
        listening = null;
      },
    };
  });
  jest.spyOn(Date, "now").mockImplementation(() => nowMs);
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    changes.push(listener);
    return {
      remove: () => {
        changes = changes.filter((one) => one !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  setCurrentOwner(null);
});

test("paused, «Stop», «Resume»: the fixes are kept, and the round is saved with its line", async () => {
  await playing();
  await act(async () => pauseRun());
  await stop();
  expect(shown).toBe("ask");
  // Behind the question the recording is still paused: no fix is kept.
  await hear(1, 0);
  expect(trackOf(liveRun().free).fixes).toHaveLength(0);

  await touch("Resume");
  expect(runControl().phase).toBe("running");
  await hear(1, 30);
  await hear(1, 90);
  expect(trackOf(liveRun().free).fixes).toHaveLength(2);
  await act(async () => pauseRun());
  await stop();
  expect(shown).toBe("end");
  expect(save()).toBe(true);
  expect(loadGolfOutbox()[0].request.holes).toEqual([
    expect.objectContaining({ number: 1, par: 4, strokes: 2 }),
  ]);
});

test("«Resume» twice in a row goes on each time", async () => {
  await playing();
  for (let time = 0; time < 2; time += 1) {
    await act(async () => pauseRun());
    await stop();
    expect(shown).toBe("ask");
    await touch("Resume");
    expect(runControl().phase).toBe("running");
  }
  expect(loadGolfRound()?.holes[0].strokes).toBe(2);
});

test("«Discard»: the round and the recording are gone", async () => {
  await playing();
  await act(async () => pauseRun());
  await stop();
  await touch("Discard");
  expect(shown).toBe("choose");
  expect(loadGolfRound()).toBeNull();
  expect(loadRun()).toBeNull();
});

test("the position refused, then allowed in Settings: the recording begins and the round is saved", async () => {
  allowed(false);
  await playing();
  expect(liveRun().free.status).toBe("denied");
  await stop();
  await touch("Resume");
  // Back without having allowed it, then with the services still off.
  await back();
  allowed(true, false);
  await back();
  expect(liveRun().free.status).toBe("denied");
  nowMs += 40 * MIN;
  allowed(true);
  await back();
  expect(liveRun().free.status).toBe("running");
  await act(async () => skipCountdown());
  await hear(1, 0);
  await hear(1, 60);
  expect(loadGolfRound()?.holes[0].strokes).toBe(2);
  await act(async () => pauseRun());
  await stop();
  expect(shown).toBe("end");
  expect(save()).toBe(true);
});

test("a run refused the position waits for no Settings: golf alone begins again", async () => {
  allowed(false);
  saveSport("running");
  await render(<FreeRunDriver active />);
  expect(liveRun().free.status).toBe("denied");
  allowed(true);
  await back();
  expect(liveRun().free.status).toBe("denied");
});

test.each([0, 1].flatMap((fixes) => [1, 10, 1440].map((minutes) => [fixes, minutes])))(
  "closed with the question open and %i fixes, opened after %i minutes: the round comes back and is saved",
  async (fixes, minutes) => {
    const view = await playing();
    // An hour on the course, then at most one fix.
    nowMs += 60 * MIN;
    if (fixes === 1) {
      await hear(0, 0);
    }
    await act(async () => pauseRun());
    await stop();
    expect(shown).toBe("ask");
    await view.unmount();

    nowMs += minutes * MIN;
    expect(interruptedRun(loadRun(), nowMs)).toBeNull();
    await render(<Golf active />);
    await act(async () => skipCountdown());
    expect(alert).toHaveBeenCalledTimes(2);
    await touch("Resume");
    expect(screen.getByLabelText("Stroke: 2")).toBeTruthy();
    await hear(1, 200);
    await hear(1, 260);
    await stop();
    expect(shown).toBe("end");
    expect(save()).toBe(true);
    expect(loadGolfOutbox()[0].request.holes[0].strokes).toBe(2);
  },
);

test("a new round never takes the place of the one left without the question", async () => {
  saveGolfRound(golfStroke(setGolfPar(newGolfRound(T0 - 1440 * MIN, 9), 1, 3)));
  await render(<Golf active />);
  expect(alert).toHaveBeenCalledTimes(1);
  await touch("Discard");
  await act(async () => fireEvent.press(screen.getByText("Done")));
  expect(loadGolfRound()).toMatchObject({ startedMs: T0, holesCount: 18 });
});

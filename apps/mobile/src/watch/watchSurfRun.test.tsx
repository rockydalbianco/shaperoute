/**
 * A surf session recorded on the Apple Watch, without the phone (TASK-533
 * part F, ADR-0428): when its file reaches the phone and is opened, its end
 * is a surf session's, with its waves counted from the watch's track, even
 * with «Settings» on another sport. The card takes the sport the workout
 * came with; a run of the phone keeps the one of «Settings».
 */
import { render, screen } from "@testing-library/react-native";

import { FreeFinishBanner, FreeFinishCard } from "../screens/FreeRunScreen";
import type { Sport } from "../settings/sport";
import { saveUnitsChoice } from "../units/units";
import { trackOf } from "../water/fakeTrack";
import { WAVES_ESTIMATE } from "../water/WaterEnd";
import { watchRunOf } from "./watchRun";
import type { WatchTrack } from "./watchTrack";

let mockSport: Sport = "run";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));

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
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

afterEach(() => {
  mockSport = "run";
  saveUnitsChoice("km");
});

/** Two rides, of 40 and 120 metres, between paddling and waiting: the
 * session of the water cards' tests, as the watch sends it. */
function surfFromTheWatch(): WatchTrack {
  const { fixes } = trackOf([
    { mps: 1.2, seconds: 90 },
    { mps: 0.2, seconds: 120 },
    { mps: 5, seconds: 8 },
    { mps: 1.2, seconds: 60 },
    { mps: 6, seconds: 20 },
    { mps: 0.2, seconds: 60 },
  ]);
  return {
    activity: "surfing",
    startedAtMs: fixes[0].timeMs,
    endedAtMs: fixes[fixes.length - 1].timeMs,
    status: "stopped",
    route: null,
    fixes: fixes.map((fix) => ({
      point: fix.point,
      timeMs: fix.timeMs,
      accuracyM: fix.accuracyM,
      altitudeM: null,
    })),
    pauses: [],
    distanceM: 0,
    movingMs: 0,
    kcal: null,
    heartAvgBpm: null,
  };
}

test("a surf session from the watch ends with its waves, «Settings» on running", async () => {
  const watch = watchRunOf(surfFromTheWatch());
  expect(watch.kind).toBe("free");
  await render(<FreeFinishCard run={watch.run} sport="surfing" onDone={jest.fn()} />);
  expect(screen.getByLabelText("Waves: 2")).toBeOnTheScreen();
  // 114 m, not the 120 of the made-up line: the phone's own recorder makes
  // the line again (watchRun.ts `trackOf`), leaving out the fixes it leaves
  // out of its own recordings, as it would on a phone in a waterproof case.
  expect(screen.getByLabelText("Longest wave: 114 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top speed: 21.6 km/h")).toBeOnTheScreen();
  expect(screen.getByText(WAVES_ESTIMATE)).toBeOnTheScreen();
  // Not a run's end: no pace.
  expect(screen.queryByText("Avg pace")).toBeNull();
});

test("its banner says an outing, not a run", async () => {
  await render(<FreeFinishBanner sport="surfing" />);
  expect(screen.getByText("Your outing")).toBeOnTheScreen();
  expect(screen.queryByText("Your run")).toBeNull();
});

test("a run of the phone keeps the sport of «Settings»", async () => {
  const { run } = watchRunOf(surfFromTheWatch());
  // Without the watch's sport the card is the one of «Settings».
  await render(<FreeFinishCard run={run} onDone={jest.fn()} />);
  expect(screen.queryByLabelText("Waves: 2")).toBeNull();
  expect(screen.getByText("Avg pace")).toBeOnTheScreen();
  mockSport = "surf";
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Your outing")).toBeOnTheScreen();
});

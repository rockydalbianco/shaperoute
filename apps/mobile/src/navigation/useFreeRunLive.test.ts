import { renderHook } from "@testing-library/react-native";
import * as Location from "expo-location";

import { courtPlayOn } from "../match/play/courtPlayOn";
import { saveSport, type Sport } from "../settings/sport";
import { endLeftLiveActivity, startFreeLiveActivity } from "./liveActivity";
import { clearRun } from "./trackStore";
import { useFreeRun } from "./useFreeRun";

jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("expo-location", () => ({
  Accuracy: { BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));
// The phone's documents folder, in memory.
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
// The lock screen, as the run asks for it.
jest.mock("./liveActivity", () => ({
  ...jest.requireActual<typeof import("./liveActivity")>("./liveActivity"),
  startFreeLiveActivity: jest.fn(),
  endLeftLiveActivity: jest.fn(),
}));
// The switch of the matches' playing screens (TASK-552 part N).
jest.mock("../match/play/courtPlayOn", () => ({ courtPlayOn: jest.fn() }));

const end = jest.fn();

beforeEach(() => {
  end.mockClear();
  jest.mocked(startFreeLiveActivity).mockReset().mockReturnValue({ end });
  jest.mocked(endLeftLiveActivity).mockReset();
  jest.mocked(courtPlayOn).mockReset().mockReturnValue(false);
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockResolvedValue({ granted: true } as Location.LocationPermissionResponse);
  jest
    .mocked(Location.watchPositionAsync)
    .mockImplementation(async () => ({ remove: jest.fn() }));
  clearRun();
});

afterEach(() => {
  saveSport("running");
});

/** A free outing of `sport`, begun and stopped. */
async function outing(sport: Sport): Promise<void> {
  saveSport(sport);
  const { unmount } = await renderHook(() => useFreeRun(true));
  await unmount();
}

test("a run without a route has its tiles on the lock screen, gone at the stop", async () => {
  await outing("running");
  expect(startFreeLiveActivity).toHaveBeenCalledTimes(1);
  expect(endLeftLiveActivity).not.toHaveBeenCalled();
  expect(end).toHaveBeenCalledTimes(1);
});

test.each<Sport>(["tennis", "padel", "football", "futsal", "basketball"])(
  "a match of %s on its own screen starts none: no run's card gives the tiles there",
  async (sport) => {
    jest.mocked(courtPlayOn).mockReturnValue(true);
    await outing(sport);
    expect(startFreeLiveActivity).not.toHaveBeenCalled();
    // What a run before left on the lock screen is closed.
    expect(endLeftLiveActivity).toHaveBeenCalledTimes(1);
    expect(end).not.toHaveBeenCalled();
  },
);

test.each<Sport>(["tennis", "padel", "football", "futsal", "basketball"])(
  "with the playing screens off, a match of %s keeps the run's card and its tiles",
  async (sport) => {
    await outing(sport);
    expect(startFreeLiveActivity).toHaveBeenCalledTimes(1);
    expect(endLeftLiveActivity).not.toHaveBeenCalled();
    expect(end).toHaveBeenCalledTimes(1);
  },
);

test("a swim starts none either, and closes what a run before left", async () => {
  await outing("swim");
  expect(startFreeLiveActivity).not.toHaveBeenCalled();
  expect(endLeftLiveActivity).toHaveBeenCalledTimes(1);
});

test("a run on a build without the tiles goes on with no activity", async () => {
  jest.mocked(startFreeLiveActivity).mockReturnValue(null);
  await outing("running");
  expect(startFreeLiveActivity).toHaveBeenCalledTimes(1);
  expect(end).not.toHaveBeenCalled();
});

/**
 * «Save» on a workout of the Apple Watch (TASK-533 part F1b): the phone
 * writes nothing to its health data, since the watch saved the workout
 * there itself; and a run of the phone left in its file, not saved yet, is
 * neither written nor touched. A run of the phone is saved as before.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { HEALTH_CHOICE_FILE } from "../health/healthChoice";
import type { HealthPhone } from "../health/healthPhone";
import type { SavedRun } from "../navigation/trackStore";
import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "./activitiesDoor";
import { RunEnd } from "./RunEnd";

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
    files,
    Paths: {
      document: { uri: "file:///documents/" },
      cache: { uri: "file:///cache/" },
    },
  };
});
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));
jest.mock("../air/flightArchive", () => ({
  ...jest.requireActual("../air/flightArchive"),
  keepFlight: jest.fn(() => true),
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const { keepFlight } = jest.requireMock<{ keepFlight: jest.Mock }>(
  "../air/flightArchive",
);

const RUN_FILE = "file:///documents/current-run.json";
const START = Date.UTC(2026, 11, 5, 7, 0, 0);

/** A run of the phone, left in its file and not saved yet. */
const PHONE_RUN: SavedRun = {
  version: 1,
  route: [],
  track: {
    fixes: [
      { point: [46.0679, 11.1211], timeMs: START, accuracyM: 5 },
      { point: [46.0701, 11.1243], timeMs: START + 300_000, accuracyM: 8 },
    ],
    distanceM: 1200,
  },
  status: "stopped",
};

/** A surf session from the watch, an hour later, somewhere else. */
const WATCH_RUN: SavedRun = {
  version: 1,
  route: [],
  // As watchRunOf writes it: the watch's activity, whatever the type says.
  activity: "surfing" as SavedRun["activity"],
  track: {
    fixes: [
      { point: [45.8805, 10.8402], timeMs: START + 3_600_000, accuracyM: 4 },
      { point: [45.8815, 10.8402], timeMs: START + 3_700_000, accuracyM: 4 },
    ],
    distanceM: 111,
  },
  status: "stopped",
};

function fakePhone() {
  const phone = {
    store: "apple" as const,
    available: jest.fn(async () => true),
    permission: jest.fn(async () => "allowed" as const),
    ask: jest.fn(async () => {}),
    write: jest.fn(async () => true),
  };
  return phone satisfies HealthPhone;
}

function End({
  door,
  health,
  watchRun,
}: {
  door: Partial<ActivitiesDoor>;
  health: HealthPhone;
  watchRun?: SavedRun;
}) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, signedIn: true, ...door }}>
      <RunEnd
        onSave={() => true}
        onDiscard={jest.fn()}
        health={health}
        sleep={null}
        sport={watchRun === undefined ? undefined : "surfing"}
        watchRun={watchRun}
      />
    </ActivitiesContext.Provider>
  );
}

async function save() {
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
}

beforeEach(() => {
  files.clear();
  files.set(RUN_FILE, JSON.stringify(PHONE_RUN));
  files.set(`file:///documents/${HEALTH_CHOICE_FILE}`, '{"on":true}');
  keepFlight.mockClear();
});

test("a workout of the watch: nothing to Health, the phone's run left as it was", async () => {
  const phone = fakePhone();
  const door = { toDrawing: jest.fn() };
  await render(<End door={door} health={phone} watchRun={WATCH_RUN} />);
  await save();
  expect(door.toDrawing).toHaveBeenCalledWith(
    expect.objectContaining({ activity: "surfing" }),
  );
  // Long enough for a write to have gone (the phone's run below takes
  // this long): none went.
  for (let tick = 0; tick < 5; tick += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(phone.write).not.toHaveBeenCalled();
  expect(files.get(RUN_FILE)).toBe(JSON.stringify(PHONE_RUN));
  expect(keepFlight).not.toHaveBeenCalled();
});

test("a run of the phone goes to Health as before", async () => {
  const phone = fakePhone();
  await render(<End door={{ toDrawing: jest.fn() }} health={phone} />);
  await save();
  await waitFor(() => expect(phone.write).toHaveBeenCalledTimes(1));
  const [workout] = phone.write.mock.calls[0] as unknown as [{ startMs?: number }];
  expect(workout).toBeTruthy();
});

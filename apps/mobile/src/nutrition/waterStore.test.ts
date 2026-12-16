import type { MemoryDisk } from "./photo/memoryDisk";
import { NO_WATER } from "./water";
import {
  addGlass,
  forgetWater,
  removeGlass,
  saveWaterChoice,
  WATER_FILE,
} from "./waterStore";

// The water of the diary (TASK-611) is kept on the phone, in a file of its
// own written through a copy beside it, and read back after a restart.

jest.mock("expo-file-system", () =>
  jest.requireActual("./photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const DAY = "2026-12-16";
const FILE = `file:///documents/${WATER_FILE}`;

afterEach(() => {
  forgetWater();
  disk.files.clear();
  disk.state.failing = false;
});

function kept(): unknown {
  return JSON.parse(disk.files.get(FILE) ?? "null");
}

test("«+ 1 glass» keeps a glass of the size picked", () => {
  expect(addGlass(DAY, "km")).toBe(true);
  expect(addGlass(DAY, "km")).toBe(true);
  expect(kept()).toEqual({ glass: 2, target: null, days: { [DAY]: [250, 250] } });
  // Written through the copy beside it, as the diary.
  expect(disk.files.has(`${FILE}.copy`)).toBe(true);
});

test("the glass and the target picked stay after a restart", () => {
  expect(saveWaterChoice(4, 2000)).toBe(true);
  addGlass(DAY, "km");
  forgetWater();
  addGlass(DAY, "km");
  expect(kept()).toEqual({ glass: 4, target: 2000, days: { [DAY]: [500, 500] } });
});

test("«−» takes the day's last glass away", () => {
  saveWaterChoice(0, null);
  addGlass(DAY, "km");
  saveWaterChoice(4, null);
  addGlass(DAY, "km");
  removeGlass(DAY);
  expect(kept()).toEqual({ glass: 4, target: null, days: { [DAY]: [150] } });
  removeGlass(DAY);
  removeGlass(DAY);
  expect(kept()).toEqual({ ...NO_WATER, glass: 4 });
});

test("a target that does not read is no target, a glass that is none keeps the one before", () => {
  saveWaterChoice(1, 2000);
  saveWaterChoice(12, -3);
  expect(kept()).toEqual({ glass: 1, target: null, days: {} });
});

test("with miles a glass is its fluid ounces, kept in millilitres", () => {
  addGlass(DAY, "mi");
  const { days } = kept() as { days: Record<string, number[]> };
  expect(days[DAY][0]).toBeCloseTo(236.59, 2);
});

test("a phone that refuses to write says so", () => {
  disk.state.failing = true;
  expect(addGlass(DAY, "km")).toBe(false);
});

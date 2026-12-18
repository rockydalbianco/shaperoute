import { setCurrentOwner } from "../account/currentOwner";
import {
  appMeasurements,
  BODY_MEASUREMENTS_FILE,
  forgetMeasurements,
  isMeasure,
  latestMeasure,
  loadMeasurements,
  MEASURE_CM,
  measureCmOf,
  MEASURES,
  measureStats,
  measurementsFrom,
  measureValueIn,
  NO_MEASUREMENTS,
  noMeasurements,
  saveMeasurements,
  withMeasures,
  withoutMeasure,
} from "./measurements";
import { MEASUREMENTS_ON } from "./measurementsOn";
import { removeMeasure, writeMeasures } from "./useMeasurements";

// The body measurements (TASK-624, ADR-0397 precisazione 12).

// The phone's documents folder, in memory, as in weighInsOwner.test.ts.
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
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetMeasurements();
});

test("the switch is off until the privacy page names them and the user says yes", () => {
  expect(MEASUREMENTS_ON).toBe(false);
});

test("five measurements, in the order of the form", () => {
  expect(MEASURES).toEqual(["waist", "hips", "chest", "arm", "thigh"]);
  expect(isMeasure("arm")).toBe(true);
  expect(isMeasure("neck")).toBe(false);
  for (const measure of MEASURES) {
    expect(MEASURE_CM[measure].min).toBeLessThan(MEASURE_CM[measure].max);
  }
});

test("a measurement out of its range, or not a number, is not one", () => {
  expect(measureCmOf("waist", 82.5)).toBe(82.5);
  expect(measureCmOf("waist", 40)).toBe(40);
  expect(measureCmOf("waist", 39.9)).toBeNull();
  expect(measureCmOf("arm", 82.5)).toBeNull();
  expect(measureCmOf("thigh", Number.NaN)).toBeNull();
  expect(measureCmOf("chest", "90")).toBeNull();
});

test("what does not read is as new, and what reads is kept sorted, one a day", () => {
  expect(measurementsFrom(null)).toEqual(NO_MEASUREMENTS);
  expect(measurementsFrom("x")).toEqual(NO_MEASUREMENTS);
  const read = measurementsFrom({
    waist: [
      { day: "2026-12-10", cm: 84 },
      { day: "2026-12-01", cm: 86 },
      { day: "2026-12-10", cm: 83.5 },
      { day: "nope", cm: 80 },
      { day: "2026-12-11", cm: 5 },
      null,
    ],
    arm: "not a list",
    neck: [{ day: "2026-12-01", cm: 38 }],
  });
  expect(read.waist).toEqual([
    { day: "2026-12-01", cm: 86 },
    { day: "2026-12-10", cm: 83.5 },
  ]);
  expect(read.arm).toEqual([]);
  expect(Object.keys(read).sort()).toEqual([...MEASURES].sort());
});

test("the form writes only the boxes given; a second one the same day replaces it", () => {
  let m = withMeasures(NO_MEASUREMENTS, "2026-12-18", { waist: 84, arm: 33 });
  expect(m.waist).toEqual([{ day: "2026-12-18", cm: 84 }]);
  expect(m.arm).toEqual([{ day: "2026-12-18", cm: 33 }]);
  expect(m.hips).toEqual([]);
  m = withMeasures(m, "2026-12-18", { waist: 83.5 });
  expect(m.waist).toEqual([{ day: "2026-12-18", cm: 83.5 }]);
  expect(m.arm).toEqual([{ day: "2026-12-18", cm: 33 }]);
});

test("a box out of range is left out, the others are kept", () => {
  const m = withMeasures(NO_MEASUREMENTS, "2026-12-18", { waist: 840, hips: 98 });
  expect(m.waist).toEqual([]);
  expect(m.hips).toEqual([{ day: "2026-12-18", cm: 98 }]);
  expect(withMeasures(NO_MEASUREMENTS, "18/12", { hips: 98 })).toBe(NO_MEASUREMENTS);
});

test("taking one away leaves the others of the same day", () => {
  const m = withMeasures(NO_MEASUREMENTS, "2026-12-18", { waist: 84, arm: 33 });
  const less = withoutMeasure(m, "waist", "2026-12-18");
  expect(less.waist).toEqual([]);
  expect(less.arm).toEqual([{ day: "2026-12-18", cm: 33 }]);
});

test("the row and page numbers: latest, change from the first, days", () => {
  expect(measureStats(NO_MEASUREMENTS, "waist")).toBeNull();
  expect(latestMeasure(NO_MEASUREMENTS, "waist")).toBeNull();
  expect(noMeasurements(NO_MEASUREMENTS)).toBe(true);
  let m = withMeasures(NO_MEASUREMENTS, "2026-11-18", { waist: 86 });
  m = withMeasures(m, "2026-12-02", { waist: 85 });
  m = withMeasures(m, "2026-12-16", { waist: 83 });
  expect(noMeasurements(m)).toBe(false);
  expect(latestMeasure(m, "waist")).toEqual({ day: "2026-12-16", cm: 83 });
  expect(measureStats(m, "waist")).toEqual({
    start: { day: "2026-11-18", cm: 86 },
    latest: { day: "2026-12-16", cm: 83 },
    changeCm: -3,
    days: 28,
    count: 3,
  });
});

test("the chart reads the length or the change from the first", () => {
  expect(measureValueIn("length", 83, 86)).toBe(83);
  expect(measureValueIn("change", 83, 86)).toBe(-3);
});

test("kept on the phone for the account, in a file of their own", () => {
  setCurrentOwner(7);
  writeMeasures("2026-12-18", { waist: 84, thigh: 58 });
  expect([...files.keys()].some((uri) => uri.includes(BODY_MEASUREMENTS_FILE))).toBe(
    true,
  );
  expect([...files.keys()].some((uri) => uri.includes("weigh-ins"))).toBe(false);
  forgetMeasurements();
  expect(loadMeasurements().thigh).toEqual([{ day: "2026-12-18", cm: 58 }]);
  removeMeasure("thigh", "2026-12-18");
  forgetMeasurements();
  expect(appMeasurements().thigh).toEqual([]);
  expect(appMeasurements().waist).toEqual([{ day: "2026-12-18", cm: 84 }]);
});

test("another account on the same phone does not see them", () => {
  setCurrentOwner(7);
  saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-12-18", { chest: 101 }));
  setCurrentOwner(8);
  expect(appMeasurements()).toEqual(NO_MEASUREMENTS);
  setCurrentOwner(7);
  expect(appMeasurements().chest).toEqual([{ day: "2026-12-18", cm: 101 }]);
});

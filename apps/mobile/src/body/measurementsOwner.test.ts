import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import {
  forgetMeasurements,
  loadMeasurements,
  NO_MEASUREMENTS,
  saveMeasurements,
  withMeasures,
} from "./measurements";

// The body measurements belong to an account (TASK-624, as the weigh-ins):
// an account deleted takes its own and nobody else's, copies included.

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

test("an account let go takes its measurements, not another's", () => {
  setCurrentOwner(11);
  saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-12-18", { waist: 90 }));
  setCurrentOwner(22);
  saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-12-18", { waist: 70 }));
  forgetPhoneDataOf(11);
  expect(loadMeasurements().waist).toEqual([{ day: "2026-12-18", cm: 70 }]);
  setCurrentOwner(11);
  expect(loadMeasurements()).toEqual(NO_MEASUREMENTS);
});

test("an account let go takes the copy of its measurements too (TASK-566)", () => {
  setCurrentOwner(11);
  saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-12-18", { arm: 33 }));
  expect(
    [...files.keys()].filter(
      (uri) => uri.includes("body-measurements") && uri.endsWith(".11.copy"),
    ),
  ).toHaveLength(1);
  setCurrentOwner(null);
  forgetPhoneDataOf(11);
  expect([...files.keys()].filter((uri) => uri.includes(".11."))).toEqual([]);
});

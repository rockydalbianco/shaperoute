import { setCurrentOwner } from "../account/currentOwner";
import { MAX_PADDLE_MARKS, type NewMark, PADDLE_MARKS } from "./marks";
import {
  addMark,
  changeMark,
  forgetMarksRead,
  MARKS_FILE,
  marksNow,
  removeMark,
} from "./marksStore";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { File, files } =
  jest.requireMock<typeof import("../match/memoryFiles.testing")>("expo-file-system");

const ME = 12;
const OTHER = 34;
const PLACE: NewMark = {
  sport: PADDLE_MARKS,
  point: [46.0098, 11.2817],
  accuracyM: 6,
  atMs: 1_766_500_000_000,
};

/** Marks PLACE and gives its id; fails when it was not marked. */
function marked(place: NewMark = PLACE): string {
  const result = addMark(place, MAX_PADDLE_MARKS);
  if (result.kind !== "marked") {
    throw new Error(`not marked: ${result.kind}`);
  }
  return result.mark.id;
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(ME);
  forgetMarksRead();
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(() => {
  setCurrentOwner(null);
});

it("still has the marks after the app is closed", () => {
  const id = marked();
  forgetMarksRead();
  expect(marksNow(PADDLE_MARKS)).toEqual([{ ...PLACE, id }]);
});

it("keeps them in the account's own file", () => {
  marked();
  expect(MARKS_FILE).toBe("map-marks.json");
  expect([...files.keys()]).toContain("file:///documents/map-marks.12.json");
});

it("never shows one account's marks to another", () => {
  const id = marked();
  setCurrentOwner(OTHER);
  expect(marksNow(PADDLE_MARKS)).toEqual([]);
  marked();
  setCurrentOwner(ME);
  expect(marksNow(PADDLE_MARKS).map((mark) => mark.id)).toEqual([id]);
});

it("shows each sport only its own marks", () => {
  marked();
  marked({ ...PLACE, sport: "fishing" });
  expect(marksNow(PADDLE_MARKS)).toHaveLength(1);
  expect(marksNow("fishing")).toHaveLength(1);
});

it("keeps a change and a deletion", () => {
  const id = marked();
  const other = marked();
  expect(changeMark(id, { kind: "beach", note: "Gravel" })).toBe(true);
  expect(removeMark(other)).toBe(true);
  forgetMarksRead();
  expect(marksNow(PADDLE_MARKS)).toEqual([
    { ...PLACE, id, kind: "beach", note: "Gravel" },
  ]);
});

it("leaves no file once the last mark is deleted", () => {
  removeMark(marked());
  expect([...files.keys()]).toEqual([]);
});

it("says when the sport has all its marks, and marks nothing", () => {
  addMark(PLACE, 1);
  expect(addMark(PLACE, 1)).toEqual({ kind: "full" });
  expect(marksNow(PADDLE_MARKS)).toHaveLength(1);
});

it("says when the phone refuses, and the list stays as it was", () => {
  const id = marked();
  jest.spyOn(File.prototype, "write").mockImplementation(() => {
    throw new Error("full");
  });
  expect(addMark(PLACE, MAX_PADDLE_MARKS)).toEqual({ kind: "refused" });
  expect(changeMark(id, { kind: "swim" })).toBe(false);
  expect(marksNow(PADDLE_MARKS)).toEqual([{ ...PLACE, id }]);
});

it("reads a broken file as no marks", () => {
  files.set("file:///documents/map-marks.12.json", "[{");
  expect(marksNow(PADDLE_MARKS)).toEqual([]);
});

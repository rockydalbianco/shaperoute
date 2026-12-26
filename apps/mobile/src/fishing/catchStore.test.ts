import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import { MAX_PADDLE_MARKS, PADDLE_MARKS } from "../watermarks/marks";
import {
  addMark,
  forgetMarksRead,
  marksNow,
  removeMark,
} from "../watermarks/marksStore";
import {
  addCatch,
  CATCHES_FILE,
  catchesNow,
  changeCatch,
  forgetCatchesRead,
  removeCatch,
} from "./catchStore";
import { type Catch, type CatchPlace, FISHING_MARKS, markOf } from "./catches";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { File, files } =
  jest.requireMock<typeof import("../match/memoryFiles.testing")>("expo-file-system");

const ME = 12;
const OTHER = 34;
const AT = 1_766_500_000_000;
const PLACE: CatchPlace = { point: [46.0098, 11.2817], accuracyM: 6 };
const CATCHES_OF_ME = "file:///documents/fishing-catches.12.json";

/** Catches one and gives it; fails when it was not kept. */
function caught(place: CatchPlace | null = PLACE, atMs: number = AT): Catch {
  const result = addCatch(atMs, place);
  if (result.kind !== "caught") {
    throw new Error(`not caught: ${result.kind}`);
  }
  return result.caught;
}

/** The mark of a catch, among those of fishing. */
const placeOf = (one: Catch) => markOf(one, marksNow(FISHING_MARKS));

/** The app closed and opened again: all is read from the phone. */
function reopen(): void {
  forgetCatchesRead();
  forgetMarksRead();
}

/** The phone refuses to write the files whose name has `part`; with `after`,
 * only once that many of those writes went well. */
function refuse(part: string, after = 0): void {
  const write = File.prototype.write;
  let left = after;
  jest.spyOn(File.prototype, "write").mockImplementation(function (
    this: InstanceType<typeof File>,
    text: string,
  ) {
    if (this.uri.includes(part)) {
      if (left === 0) {
        throw new Error("full");
      }
      left -= 1;
    }
    write.call(this, text);
  });
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(ME);
  reopen();
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(() => {
  setCurrentOwner(null);
});

describe("keeping", () => {
  it("still has the catches and their places after the app is closed", () => {
    const one = caught();
    const other = caught(null, AT + 1000);
    expect(changeCatch(one.id, { fish: "pike", lengthM: 0.72 })).toBe(true);
    reopen();
    expect(catchesNow()).toEqual([{ ...one, fish: "pike", lengthM: 0.72 }, other]);
    expect(placeOf(one)).toEqual({
      ...PLACE,
      id: one.markId,
      sport: FISHING_MARKS,
      atMs: AT,
    });
  });

  it("keeps a catch without a position, and marks nothing", () => {
    expect(caught(null).markId).toBeNull();
    expect(marksNow(FISHING_MARKS)).toEqual([]);
  });

  it("writes the point in the marks only", () => {
    caught();
    expect(CATCHES_FILE).toBe("fishing-catches.json");
    const text = files.get(CATCHES_OF_ME) ?? "";
    expect(Object.keys((JSON.parse(text) as object[])[0]).sort()).toEqual([
      "atMs",
      "id",
      "markId",
    ]);
    const withPoint = [...files].filter(([, written]) => /46\.0098/.test(written));
    expect(withPoint.map(([uri]) => uri).sort()).toEqual([
      "file:///documents/map-marks.12.json",
      "file:///documents/map-marks.json.12.copy",
    ]);
  });

  it("keeps the good catches of a broken list", () => {
    const one = caught();
    files.set(CATCHES_OF_ME, JSON.stringify([{ id: 4 }, one, "c"]));
    reopen();
    expect(catchesNow()).toEqual([one]);
  });

  it("reads a file that is not a list as no catches", () => {
    files.set(CATCHES_OF_ME, "[{");
    reopen();
    expect(catchesNow()).toEqual([]);
  });
});

describe("deleting", () => {
  it("takes the catch and its mark, and no other", () => {
    const one = caught();
    const other = caught();
    expect(removeCatch(one.id)).toEqual({ kind: "removed" });
    reopen();
    expect(catchesNow()).toEqual([other]);
    expect(marksNow(FISHING_MARKS).map((mark) => mark.id)).toEqual([other.markId]);
  });

  it("leaves no file once the last catch is deleted", () => {
    removeCatch(caught().id);
    expect([...files.keys()]).toEqual([]);
  });

  it("has nothing to do for a catch that is not there", () => {
    const one = caught();
    expect(removeCatch("gone")).toEqual({ kind: "removed" });
    expect(catchesNow()).toEqual([one]);
  });

  it("keeps a catch whose mark is gone, without a place", () => {
    const one = caught();
    expect(removeMark(one.markId ?? "")).toBe(true);
    reopen();
    expect(catchesNow()).toEqual([one]);
    expect(placeOf(one)).toBeNull();
    expect(removeCatch(one.id)).toEqual({ kind: "removed" });
  });
});

describe("the marks of canoe and paddle", () => {
  const paddle = {
    ...PLACE,
    sport: PADDLE_MARKS,
    atMs: AT,
    kind: "beach",
  };

  it("are untouched by fishing", () => {
    addMark(paddle, MAX_PADDLE_MARKS);
    const before = marksNow(PADDLE_MARKS);
    const one = caught();
    changeCatch(one.id, { fish: "carp" });
    removeCatch(one.id);
    reopen();
    expect(before).toHaveLength(1);
    expect(marksNow(PADDLE_MARKS)).toEqual(before);
  });

  it("stay even with the id of a catch's mark that is gone", () => {
    const one = caught();
    removeMark(one.markId ?? "");
    addMark(paddle, MAX_PADDLE_MARKS);
    expect(marksNow(PADDLE_MARKS)[0].id).toBe(one.markId);
    expect(removeCatch(one.id)).toEqual({ kind: "removed" });
    expect(marksNow(PADDLE_MARKS)).toHaveLength(1);
  });
});

describe("the limit", () => {
  /** 1000 catches on the phone, none with a place. */
  function fill(): void {
    const catches = Array.from({ length: 1000 }, (_, n) => ({
      id: `c${n}`,
      atMs: AT + n,
      markId: null,
    }));
    files.set(CATCHES_OF_ME, JSON.stringify(catches));
    reopen();
  }

  it("is 1000 catches: past it nothing is written and none goes", () => {
    fill();
    const before = new Map(files);
    expect(addCatch(AT, PLACE)).toEqual({ kind: "full" });
    expect(addCatch(AT, null)).toEqual({ kind: "full" });
    expect(files).toEqual(before);
    expect(catchesNow()).toHaveLength(1000);
    expect(marksNow(FISHING_MARKS)).toEqual([]);
  });

  it("has room again once one is deleted", () => {
    fill();
    removeCatch("c0");
    expect(addCatch(AT, PLACE).kind).toBe("caught");
    expect(addCatch(AT, PLACE)).toEqual({ kind: "full" });
  });
});

describe("a phone that refuses", () => {
  it("keeps no catch when the mark is refused", () => {
    refuse("map-marks");
    expect(addCatch(AT, PLACE)).toEqual({ kind: "refused", strayMarkId: null });
    expect(catchesNow()).toEqual([]);
    expect(marksNow(FISHING_MARKS)).toEqual([]);
  });

  it("takes the mark back when the catch is refused", () => {
    const one = caught();
    refuse("fishing-catches");
    expect(addCatch(AT, PLACE)).toEqual({ kind: "refused", strayMarkId: null });
    expect(addCatch(AT, null)).toEqual({ kind: "refused", strayMarkId: null });
    expect(changeCatch(one.id, { fish: "carp" })).toBe(false);
    reopen();
    expect(catchesNow()).toEqual([one]);
    expect(marksNow(FISHING_MARKS).map((mark) => mark.id)).toEqual([one.markId]);
  });

  it("says which mark it could not take back", () => {
    const one = caught();
    // The mark is written, in its copy and its file; then nothing is.
    refuse("", 2);
    const result = addCatch(AT, PLACE);
    expect(result).toEqual({ kind: "refused", strayMarkId: `m${AT}-2` });
    expect(catchesNow()).toEqual([one]);
    jest.restoreAllMocks();
    expect(removeMark(`m${AT}-2`)).toBe(true);
    expect(marksNow(FISHING_MARKS).map((mark) => mark.id)).toEqual([one.markId]);
  });

  it("deletes nothing when the mark is refused", () => {
    const one = caught();
    const other = caught();
    refuse("map-marks");
    expect(removeCatch(one.id)).toEqual({ kind: "refused", placeGone: false });
    expect(catchesNow()).toEqual([one, other]);
    expect(placeOf(one)).not.toBeNull();
  });

  it("says when only the place was deleted, and the catch stays", () => {
    const one = caught();
    const other = caught();
    refuse("fishing-catches");
    expect(removeCatch(one.id)).toEqual({ kind: "refused", placeGone: true });
    // The place is gone already: nothing more is lost by trying again.
    expect(removeCatch(one.id)).toEqual({ kind: "refused", placeGone: false });
    reopen();
    expect(catchesNow()).toEqual([one, other]);
    expect(placeOf(one)).toBeNull();
    expect(placeOf(other)).not.toBeNull();
    jest.restoreAllMocks();
    expect(removeCatch(one.id)).toEqual({ kind: "removed" });
  });
});

describe("the accounts of the phone", () => {
  it("never shows one's catches to another, and gives them back", () => {
    const one = caught();
    setCurrentOwner(null);
    expect(catchesNow()).toEqual([]);
    expect(marksNow(FISHING_MARKS)).toEqual([]);
    setCurrentOwner(OTHER);
    expect(catchesNow()).toEqual([]);
    expect(marksNow(FISHING_MARKS)).toEqual([]);
    caught(null, AT + 1);
    setCurrentOwner(null);
    setCurrentOwner(ME);
    expect(catchesNow()).toEqual([one]);
    expect(placeOf(one)?.point).toEqual(PLACE.point);
  });

  it("deletes the catches and the marks of a deleted account only", () => {
    setCurrentOwner(OTHER);
    const others = caught();
    setCurrentOwner(ME);
    caught();
    const ofMe = () =>
      [...files.keys()].filter(
        (uri) => /fishing-catches|map-marks/.test(uri) && uri.includes(`.${ME}.`),
      );
    // Each file with its copy.
    expect(ofMe()).toHaveLength(4);
    forgetPhoneDataOf(ME);
    expect(ofMe()).toEqual([]);
    setCurrentOwner(null);
    setCurrentOwner(ME);
    expect(catchesNow()).toEqual([]);
    expect(marksNow(FISHING_MARKS)).toEqual([]);
    setCurrentOwner(OTHER);
    expect(catchesNow()).toEqual([others]);
    expect(placeOf(others)?.point).toEqual(PLACE.point);
  });
});

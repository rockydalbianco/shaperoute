/**
 * «My takeoffs» (TASK-639 part A, the user's choices of 2026-12-22): only on
 * this phone for the account signed in, at most 10, in the order they were
 * added, each with its id, name and point.
 */
import { setCurrentOwner } from "../account/currentOwner";
import {
  forgetMyTakeoffs,
  MY_TAKEOFFS_FILE,
  MY_TAKEOFFS_MAX,
  type MyTakeoff,
  myTakeoffs,
  myTakeoffsFrom,
  pressStar,
  refreshed,
  refreshMyTakeoff,
  starred,
} from "./myTakeoffs";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const PATH = `file:///documents/${MY_TAKEOFFS_FILE}`;

const PANAROTTA: MyTakeoff = { id: 11, name: "Panarotta", lat: 46.04, lon: 11.31 };
const BONDONE: MyTakeoff = { id: 12, name: "Bondone", lat: 46.02, lon: 11.04 };
const site = (id: number): MyTakeoff => ({ id, name: `Site ${id}`, lat: 46, lon: 11 });

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetMyTakeoffs();
});

afterAll(() => {
  setCurrentOwner(null);
});

describe("a kept file as read", () => {
  test("the takeoffs that read, each once, in their order", () => {
    expect(
      myTakeoffsFrom([
        BONDONE,
        { id: 13, name: null, lat: 45.9, lon: 11.2 },
        { ...BONDONE, name: "Twice" },
        { id: 1.5, name: "x", lat: 0, lon: 0 },
        { id: 14, name: 3, lat: 0, lon: 0 },
        { id: 15, name: "x", lat: 91, lon: 0 },
        { id: 16, name: "x", lat: 0, lon: Number.NaN },
        "Panarotta",
        null,
      ]),
    ).toEqual([BONDONE, { id: 13, name: null, lat: 45.9, lon: 11.2 }]);
  });

  test("nothing that reads as a list is none", () => {
    expect(myTakeoffsFrom(null)).toEqual([]);
    expect(myTakeoffsFrom({ 11: PANAROTTA })).toEqual([]);
  });

  test("never more than the most kept", () => {
    const many = Array.from({ length: 14 }, (_, i) => site(i + 1));
    expect(myTakeoffsFrom(many)).toEqual(many.slice(0, MY_TAKEOFFS_MAX));
  });

  test("only the four fields are kept", () => {
    expect(myTakeoffsFrom([{ ...PANAROTTA, kind: "takeoff", ele_m: 1500 }])).toEqual([
      PANAROTTA,
    ]);
  });
});

describe("the star", () => {
  test("adds at the end, so the first added stays first (choice 3)", () => {
    const one = starred([], PANAROTTA);
    expect(one).toEqual({ list: [PANAROTTA], outcome: "added" });
    expect(starred(one.list, BONDONE).list).toEqual([PANAROTTA, BONDONE]);
  });

  test("on a kept takeoff takes it out; put back, it goes last", () => {
    const out = starred([PANAROTTA, BONDONE], PANAROTTA);
    expect(out).toEqual({ list: [BONDONE], outcome: "removed" });
    expect(starred(out.list, PANAROTTA).list).toEqual([BONDONE, PANAROTTA]);
  });

  test("at the most kept, a new one is not added (choice 2: 10)", () => {
    expect(MY_TAKEOFFS_MAX).toBe(10);
    const ten = Array.from({ length: 10 }, (_, i) => site(i + 1));
    expect(starred(ten, PANAROTTA)).toEqual({ list: ten, outcome: "full" });
    // A kept one still comes out.
    expect(starred(ten, ten[3]).outcome).toBe("removed");
  });
});

describe("a name or a point that changed on OpenStreetMap", () => {
  test("is taken in its place", () => {
    const moved = { ...PANAROTTA, name: "Panarotta 2002", lat: 46.05 };
    expect(refreshed([PANAROTTA, BONDONE], moved)).toEqual([moved, BONDONE]);
  });

  test("leaves the list as it is when nothing changed or it is not kept", () => {
    const list = [PANAROTTA];
    expect(refreshed(list, { ...PANAROTTA })).toBe(list);
    expect(refreshed(list, BONDONE)).toBe(list);
  });
});

describe("on the phone, for the account signed in", () => {
  test("the star writes the file; the last one out removes it", () => {
    setCurrentOwner(null);
    expect(pressStar(PANAROTTA)).toBe("added");
    expect(JSON.parse(files.get(PATH)!)).toEqual([PANAROTTA]);
    forgetMyTakeoffs();
    expect(myTakeoffs()).toEqual([PANAROTTA]);
    expect(pressStar(PANAROTTA)).toBe("removed");
    expect(files.has(PATH)).toBe(false);
    expect(myTakeoffs()).toEqual([]);
  });

  test("full, nothing is written", () => {
    const ten = Array.from({ length: 10 }, (_, i) => site(i + 1));
    for (const one of ten) {
      pressStar(one);
    }
    const before = files.get(PATH);
    expect(pressStar(PANAROTTA)).toBe("full");
    expect(files.get(PATH)).toBe(before);
    expect(myTakeoffs()).toHaveLength(10);
  });

  test("a card's fresh name is written only for a kept takeoff", () => {
    pressStar(PANAROTTA);
    refreshMyTakeoff({ ...PANAROTTA, name: "Panarotta 2002" });
    refreshMyTakeoff(BONDONE);
    expect(JSON.parse(files.get(PATH)!)).toEqual([
      { ...PANAROTTA, name: "Panarotta 2002" },
    ]);
  });

  test("each account reads its own", () => {
    setCurrentOwner(1);
    pressStar(PANAROTTA);
    setCurrentOwner(2);
    expect(myTakeoffs()).toEqual([]);
    pressStar(BONDONE);
    setCurrentOwner(1);
    expect(myTakeoffs()).toEqual([PANAROTTA]);
  });
});

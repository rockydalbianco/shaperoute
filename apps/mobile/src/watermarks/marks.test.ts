import { POOR_FIX_M } from "../navigation/navigator";
import {
  MARK_NOTE_MAX,
  MAX_PADDLE_MARKS,
  type Mark,
  type NewMark,
  PADDLE_KINDS,
  PADDLE_MARKS,
  cleanNote,
  isApproximate,
  marksFrom,
  marksOf,
  paddleKindOf,
  withChange,
  withMark,
  withoutMark,
} from "./marks";

const AT = 1_766_500_000_000;
const PLACE: NewMark = {
  sport: PADDLE_MARKS,
  point: [46.0098, 11.2817],
  accuracyM: 6,
  atMs: AT,
};
const MARK: Mark = { ...PLACE, id: "m1" };
const CATCH: Mark = { ...PLACE, id: "m2", sport: "fishing" };

/** `count` marks of `sport`, a second apart. */
function many(count: number, sport: string): Mark[] {
  return Array.from({ length: count }, (_, n) => ({
    ...PLACE,
    sport,
    id: `${sport}-${n}`,
    atMs: AT + n * 1000,
  }));
}

describe("withMark", () => {
  it("marks the place at the end of the list, with an id of its own", () => {
    const next = withMark([MARK], PLACE, MAX_PADDLE_MARKS);
    expect(next?.marks).toEqual([MARK, next?.mark]);
    expect(next?.mark).toEqual({ ...PLACE, id: `m${AT}` });
  });

  it("gives two marks of the same instant two ids, whatever the sport", () => {
    let marks: Mark[] = [];
    for (const sport of [PADDLE_MARKS, "fishing", PADDLE_MARKS]) {
      marks = withMark(marks, { ...PLACE, sport }, MAX_PADDLE_MARKS)?.marks ?? [];
    }
    expect(marks.map((mark) => mark.id)).toEqual([`m${AT}`, `m${AT}-2`, `m${AT}-3`]);
  });

  it("takes 200 marks on the water and no more, and none goes by itself", () => {
    expect(MAX_PADDLE_MARKS).toBe(200);
    const almost = many(199, PADDLE_MARKS);
    const full = withMark(almost, PLACE, MAX_PADDLE_MARKS)?.marks ?? [];
    expect(full).toHaveLength(200);
    expect(full.slice(0, 199)).toEqual(almost);
    expect(withMark(full, PLACE, MAX_PADDLE_MARKS)).toBeNull();
  });

  it("counts only the marks of the same sport", () => {
    const catches = many(300, "fishing");
    expect(withMark(catches, PLACE, MAX_PADDLE_MARKS)?.marks).toHaveLength(301);
  });
});

describe("marksOf", () => {
  it("gives each sport only its own", () => {
    expect(marksOf([MARK, CATCH], PADDLE_MARKS)).toEqual([MARK]);
    expect(marksOf([MARK, CATCH], "fishing")).toEqual([CATCH]);
    expect(marksOf([MARK, CATCH], "running")).toEqual([]);
  });
});

describe("withChange", () => {
  it("changes the kind and the note of that mark only", () => {
    const [mark, other] = withChange([MARK, CATCH], "m1", {
      kind: "beach",
      note: "  Gravel,\n easy to land ",
    });
    expect(mark).toEqual({ ...MARK, kind: "beach", note: "Gravel, easy to land" });
    expect(other).toBe(CATCH);
  });

  it("leaves what it is not told about", () => {
    const marks = [{ ...MARK, kind: "beach", note: "Gravel" }];
    expect(withChange(marks, "m1", { kind: "swim" })[0].note).toBe("Gravel");
    expect(withChange(marks, "m1", { note: "Sand" })[0].kind).toBe("beach");
  });

  it("takes the note away when it is emptied", () => {
    const [mark] = withChange([{ ...MARK, note: "Gravel" }], "m1", { note: "  " });
    expect(mark).toEqual(MARK);
    expect("note" in mark).toBe(false);
  });

  it("changes nothing for an id that is not there", () => {
    expect(withChange([MARK], "gone", { kind: "swim" })).toEqual([MARK]);
  });
});

test("withoutMark deletes that mark only", () => {
  expect(withoutMark([MARK, CATCH], "m1")).toEqual([CATCH]);
  expect(withoutMark([MARK], "gone")).toEqual([MARK]);
});

test("a note is one line of at most MARK_NOTE_MAX characters", () => {
  expect(cleanNote("a".repeat(MARK_NOTE_MAX + 50))).toHaveLength(MARK_NOTE_MAX);
  expect(cleanNote(" \n ")).toBe("");
});

test("a mark on the water without a kind, or with one unknown, is «other»", () => {
  expect(paddleKindOf(MARK)).toBe("other");
  expect(paddleKindOf({ ...MARK, kind: "volcano" })).toBe("other");
  for (const kind of PADDLE_KINDS) {
    expect(paddleKindOf({ ...MARK, kind })).toBe(kind);
  }
});

test("a mark is approximate only past the navigation's poor fix", () => {
  expect(isApproximate({ ...MARK, accuracyM: POOR_FIX_M })).toBe(false);
  expect(isApproximate({ ...MARK, accuracyM: POOR_FIX_M + 1 })).toBe(true);
  // Chosen on the map: where it was put.
  expect(isApproximate({ ...MARK, accuracyM: null })).toBe(false);
});

describe("marksFrom", () => {
  it("reads back what was written, of every sport", () => {
    const marks = [{ ...MARK, kind: "danger", note: "Rocks" }, CATCH];
    expect(marksFrom(JSON.parse(JSON.stringify(marks)))).toEqual(marks);
  });

  it("leaves out what is not a mark and keeps the rest", () => {
    const broken = [
      null,
      "m1",
      { ...MARK, id: "" },
      { ...MARK, sport: undefined },
      { ...MARK, point: [46.01] },
      { ...MARK, point: [146, 11] },
      { ...MARK, point: [46, 181] },
      { ...MARK, point: ["46", "11"] },
      { ...MARK, accuracyM: -1 },
      { ...MARK, accuracyM: undefined },
      { ...MARK, atMs: "today" },
      { ...MARK, note: 4 },
    ];
    expect(marksFrom([...broken, MARK])).toEqual([MARK]);
  });

  it("keeps the first of two marks with one id", () => {
    expect(marksFrom([MARK, { ...CATCH, id: "m1" }])).toEqual([MARK]);
  });

  it("reads anything but a list as none", () => {
    expect(marksFrom(null)).toEqual([]);
    expect(marksFrom({ marks: [MARK] })).toEqual([]);
  });
});

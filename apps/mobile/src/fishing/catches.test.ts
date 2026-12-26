import { MARK_NOTE_MAX, type Mark } from "../watermarks/marks";
import {
  type Catch,
  type CatchChange,
  FISHING_MARKS,
  MAX_CATCHES,
  catchesFrom,
  fishOf,
  isFull,
  markOf,
  withCatch,
  withCatchChange,
  withoutCatch,
} from "./catches";
import { FISH } from "./fish";

const AT = 1_766_500_000_000;
const ONE: Catch = { id: "c1", atMs: AT, markId: "m1" };
const NO_PLACE: Catch = { id: "c2", atMs: AT + 1000, markId: null };
const FILLED: Catch = {
  ...ONE,
  fish: "pike",
  lengthM: 0.72,
  weightKg: 3.4,
  bait: "Spoon",
  released: true,
  lake: "Lago di Levico",
};
const MARK: Mark = {
  id: "m1",
  sport: FISHING_MARKS,
  point: [46.0098, 11.2817],
  accuracyM: 6,
  atMs: AT,
};

/** `count` catches a second apart, every other one without a place. */
function many(count: number): Catch[] {
  return Array.from({ length: count }, (_, n) => ({
    id: `c${n}`,
    atMs: AT + n * 1000,
    markId: n % 2 === 0 ? `m${n}` : null,
  }));
}

describe("withCatch", () => {
  it("puts the catch at the end of the list, with an id of its own", () => {
    const next = withCatch([ONE], AT, "m2");
    expect(next?.caught).toEqual({ id: `c${AT}`, atMs: AT, markId: "m2" });
    expect(next?.catches).toEqual([ONE, next?.caught]);
  });

  it("gives catches of the same instant ids of their own", () => {
    let catches: Catch[] = [];
    for (let n = 0; n < 3; n += 1) {
      catches = withCatch(catches, AT, null)?.catches ?? [];
    }
    expect(catches.map((one) => one.id)).toEqual([`c${AT}`, `c${AT}-2`, `c${AT}-3`]);
  });

  it("takes 1000 catches and no more, those without a place included", () => {
    expect(MAX_CATCHES).toBe(1000);
    const almost = many(999);
    expect(isFull(almost)).toBe(false);
    const full = withCatch(almost, AT, null)?.catches ?? [];
    expect(full).toHaveLength(1000);
    expect(full.slice(0, 999)).toEqual(almost);
    expect(isFull(full)).toBe(true);
    expect(withCatch(full, AT, null)).toBeNull();
  });

  it("never gives a new place to an older catch whose mark is gone", () => {
    const next = withCatch([ONE, NO_PLACE], AT, "m1");
    expect(next?.catches.map((one) => one.markId)).toEqual([null, null, "m1"]);
  });
});

describe("withCatchChange", () => {
  const changed = (one: Catch, change: CatchChange): Catch =>
    withCatchChange([one], one.id, change)[0];

  it("fills in that catch only", () => {
    const [one, other] = withCatchChange([ONE, NO_PLACE], "c1", {
      fish: "pike",
      lengthM: 0.72,
      weightKg: 3.4,
      bait: "  Spoon\n",
      released: true,
      lake: "Lago di  Levico",
    });
    expect(one).toEqual(FILLED);
    expect(other).toBe(NO_PLACE);
  });

  it("leaves what it is not told about", () => {
    expect(changed(FILLED, {})).toEqual(FILLED);
    expect(changed(FILLED, { released: false })).toEqual({
      ...FILLED,
      released: false,
    });
  });

  it("takes each thing away", () => {
    const bare = changed(FILLED, {
      fish: null,
      lengthM: null,
      weightKg: null,
      bait: " ",
      released: null,
      lake: "",
    });
    expect(Object.keys(bare).sort()).toEqual(["atMs", "id", "markId"]);
    const named = changed(ONE, { otherFish: "Asp" });
    expect("otherFish" in changed(named, { otherFish: "" })).toBe(false);
  });

  it("has a fish of the list or one written by hand, never both", () => {
    const named = changed(FILLED, { otherFish: " Asp " });
    expect(named.otherFish).toBe("Asp");
    expect("fish" in named).toBe(false);
    const listed = changed(named, { fish: "carp" });
    expect(listed.fish).toBe("carp");
    expect("otherFish" in listed).toBe(false);
    // An empty name is no fish: the one chosen stays.
    expect(changed(listed, { otherFish: "" }).fish).toBe("carp");
  });

  it("does not take a length or a weight that is none", () => {
    for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(changed(FILLED, { lengthM: value, weightKg: value })).toEqual(FILLED);
    }
  });

  it("keeps a text on one line, of at most MARK_NOTE_MAX characters", () => {
    const long = changed(ONE, { bait: "a".repeat(MARK_NOTE_MAX + 50) });
    expect(long.bait).toHaveLength(MARK_NOTE_MAX);
  });

  it("changes nothing for an id that is not there", () => {
    expect(withCatchChange([ONE], "gone", { fish: "carp" })).toEqual([ONE]);
  });
});

test("withoutCatch deletes that catch only", () => {
  expect(withoutCatch([ONE, NO_PLACE], "c1")).toEqual([NO_PLACE]);
  expect(withoutCatch([ONE], "gone")).toEqual([ONE]);
});

test("a fish not chosen, written by hand or unknown is none of the list", () => {
  expect(fishOf(ONE)).toBeNull();
  expect(fishOf({ ...ONE, otherFish: "Asp" })).toBeNull();
  expect(fishOf({ ...ONE, fish: "coelacanth" })).toBeNull();
  for (const fish of FISH) {
    expect(fishOf({ ...ONE, fish })).toBe(fish);
  }
});

test("the place of a catch is its mark's, of fishing only", () => {
  expect(markOf(ONE, [MARK])).toBe(MARK);
  expect(markOf(NO_PLACE, [MARK])).toBeNull();
  expect(markOf(ONE, [])).toBeNull();
  expect(markOf(ONE, [{ ...MARK, sport: "paddling" }])).toBeNull();
});

describe("catchesFrom", () => {
  it("reads back what was written", () => {
    const catches = [FILLED, NO_PLACE, { ...NO_PLACE, id: "c3", otherFish: "Asp" }];
    expect(catchesFrom(JSON.parse(JSON.stringify(catches)))).toEqual(catches);
  });

  it("keeps a catch with a fish of a later version", () => {
    const later = { ...ONE, fish: "coelacanth" };
    expect(catchesFrom([later])).toEqual([later]);
  });

  it("leaves out what is not a catch and keeps the rest", () => {
    const broken = [
      null,
      "c1",
      [],
      { ...ONE, id: "" },
      { ...ONE, id: 1 },
      { ...ONE, atMs: "today" },
      { ...ONE, atMs: null },
      { ...ONE, markId: "" },
      { ...ONE, markId: undefined },
      { ...ONE, fish: 4 },
      { ...ONE, otherFish: null },
      { ...ONE, lengthM: 0 },
      { ...ONE, lengthM: "0.72" },
      { ...ONE, weightKg: -1 },
      { ...ONE, bait: {} },
      { ...ONE, released: "yes" },
      { ...ONE, lake: 4 },
    ];
    for (const entry of broken) {
      expect(catchesFrom([entry])).toEqual([]);
    }
    expect(catchesFrom([...broken, FILLED, ...broken, NO_PLACE])).toEqual([
      FILLED,
      NO_PLACE,
    ]);
  });

  it("keeps the first of two with one id", () => {
    expect(catchesFrom([ONE, { ...NO_PLACE, id: "c1" }])).toEqual([ONE]);
  });

  it("reads anything else as no catches", () => {
    for (const data of [null, undefined, {}, "[]", 4]) {
      expect(catchesFrom(data)).toEqual([]);
    }
  });
});

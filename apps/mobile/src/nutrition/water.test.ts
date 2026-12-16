import {
  amountIn,
  amountText,
  dayMl,
  FIRST_GLASS,
  glassesOn,
  glassMl,
  glassText,
  ML_PER_FL_OZ,
  NO_WATER,
  shareOfTarget,
  targetMlOf,
  waterFrom,
  waterUnit,
  withGlass,
  withoutGlass,
} from "./water";

// Water in the diary (TASK-611): glasses of the size picked, the day's
// total, a target only when the user writes one.

const DAY = "2026-12-16";

test("the first glass is 250 ml, or 8 fl oz with miles", () => {
  expect(FIRST_GLASS).toBe(2);
  expect(glassMl(FIRST_GLASS, "km")).toBe(250);
  expect(glassText(FIRST_GLASS, "km")).toBe("250 ml");
  expect(glassText(FIRST_GLASS, "mi")).toBe("8 fl oz");
  expect(glassMl(FIRST_GLASS, "mi")).toBeCloseTo(236.6, 1);
});

test("the five glasses, smallest first, in both units", () => {
  expect([0, 1, 2, 3, 4].map((place) => glassText(place, "km"))).toEqual([
    "150 ml",
    "200 ml",
    "250 ml",
    "330 ml",
    "500 ml",
  ]);
  expect([0, 1, 2, 3, 4].map((place) => glassText(place, "mi"))).toEqual([
    "5 fl oz",
    "6 fl oz",
    "8 fl oz",
    "12 fl oz",
    "16 fl oz",
  ]);
});

test("a place that is no glass is the first glass", () => {
  expect(glassMl(7, "km")).toBe(250);
  expect(glassMl(-1, "km")).toBe(250);
  expect(glassMl(1.5, "km")).toBe(250);
});

test("glasses add up on their day only", () => {
  let water = withGlass(NO_WATER, DAY, 250);
  water = withGlass(water, DAY, 500);
  water = withGlass(water, "2026-12-15", 200);
  expect(dayMl(water, DAY)).toBe(750);
  expect(glassesOn(water, DAY)).toBe(2);
  expect(dayMl(water, "2026-12-15")).toBe(200);
  expect(dayMl(water, "2026-12-14")).toBe(0);
  expect(glassesOn(water, "2026-12-14")).toBe(0);
});

test("«−» takes the last glass away, and an empty day leaves the file", () => {
  let water = withGlass(withGlass(NO_WATER, DAY, 250), DAY, 500);
  water = withoutGlass(water, DAY);
  expect(water.days[DAY]).toEqual([250]);
  water = withoutGlass(water, DAY);
  expect(water.days).toEqual({});
  expect(withoutGlass(water, DAY)).toBe(water);
});

test("no glass on a day that is no day, nor of nothing", () => {
  expect(withGlass(NO_WATER, "yesterday", 250)).toBe(NO_WATER);
  expect(withGlass(NO_WATER, DAY, 0)).toBe(NO_WATER);
  expect(withGlass(NO_WATER, DAY, Number.NaN)).toBe(NO_WATER);
});

test("two glasses of 8 fl oz show 16 fl oz", () => {
  const ml = 2 * glassMl(FIRST_GLASS, "mi");
  expect(amountIn(ml, "mi")).toBe(16);
  expect(amountText(ml, "mi")).toBe("16 fl oz");
  expect(amountText(1250, "km")).toBe("1250 ml");
  expect(waterUnit("km")).toBe("ml");
  expect(waterUnit("mi")).toBe("fl oz");
});

test("a target is what the user typed, in their units, within 10 litres", () => {
  expect(targetMlOf(2000, "km")).toBe(2000);
  expect(targetMlOf(64, "mi")).toBeCloseTo(64 * ML_PER_FL_OZ, 6);
  expect(targetMlOf(0, "km")).toBeNull();
  expect(targetMlOf(10001, "km")).toBeNull();
  expect(targetMlOf(400, "mi")).toBeNull();
  expect(targetMlOf(null, "km")).toBeNull();
});

test("the bar is full at the target, and there is none without one", () => {
  expect(shareOfTarget(1000, null)).toBeNull();
  expect(shareOfTarget(500, 2000)).toBe(0.25);
  expect(shareOfTarget(3000, 2000)).toBe(1);
  expect(shareOfTarget(0, 2000)).toBe(0);
});

test("what does not read is left out of the file", () => {
  expect(waterFrom(null)).toEqual(NO_WATER);
  expect(waterFrom("water")).toEqual(NO_WATER);
  expect(
    waterFrom({
      glass: 4,
      target: 2000,
      days: {
        [DAY]: [250, "a glass", -5, 0, 500, 20000],
        "not a day": [250],
        "2026-12-15": "250",
        "2026-12-14": [],
      },
    }),
  ).toEqual({ glass: 4, target: 2000, days: { [DAY]: [250, 500] } });
  expect(waterFrom({ glass: 9, target: 0 })).toEqual(NO_WATER);
  expect(waterFrom({ glass: 1, target: 20000 })).toEqual({
    glass: 1,
    target: null,
    days: {},
  });
});

import {
  measureOf,
  OUTING_SPORTS,
  outingActivityOf,
  outingSeasonOf,
} from "./sportMode";

// The sports of the «Outings» mode (TASK-526 part A, ADR-0421): which, what
// they count first, and their season.

test("cross-country skiing, ski touring and mountaineering have «Outings»", () => {
  expect(outingActivityOf("xc_ski")).toBe("xc_skiing");
  expect(outingActivityOf("skimo")).toBe("ski_touring");
  expect(outingActivityOf("alpinism")).toBe("alpinism");
  expect(outingActivityOf("stretch")).toBeNull();
  expect(outingActivityOf("ski")).toBeNull();
  expect(Object.keys(OUTING_SPORTS)).toHaveLength(7);
});

test("the four on the water have outings too (TASK-533 part C)", () => {
  expect(outingActivityOf("sail")).toBe("sailing");
  expect(outingActivityOf("windsurf")).toBe("windsurfing");
  expect(outingActivityOf("kitesurf")).toBe("kitesurfing");
  expect(outingActivityOf("surf")).toBe("surfing");
  expect(outingActivityOf("paddle")).toBeNull();
  expect(outingActivityOf("swim")).toBeNull();
});

test("kilometres on cross-country skis, the climb up a mountain", () => {
  expect(measureOf("xc_skiing")).toBe("distance");
  expect(measureOf("ski_touring")).toBe("climb");
  expect(measureOf("alpinism")).toBe("climb");
});

test("a winter on the snow, a calendar year for mountaineering", () => {
  expect(outingSeasonOf("ski_touring", new Date(2027, 1, 3))).toEqual({
    from: "2026-07-01",
    to: "2027-06-30",
    years: "2026/27",
  });
  expect(outingSeasonOf("alpinism", new Date(2027, 1, 3))).toEqual({
    from: "2027-01-01",
    to: "2027-12-31",
    years: "2027",
  });
  expect(outingSeasonOf("surfing", new Date(2027, 1, 3))).toEqual({
    from: "2027-01-01",
    to: "2027-12-31",
    years: "2027",
  });
});

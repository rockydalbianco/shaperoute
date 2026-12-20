import { indoorMatchFacts, isIndoorMatchRun } from "../activities/activityText";
import { matchDistanceText } from "./indoorRows";

// How a match indoors is written in «My activities», «Today» and «Matches»
// (TASK-552 part B6b): its metres «(estimate)», or its time alone.

test("a match of football or five-a-side without a line is indoors", () => {
  expect(
    isIndoorMatchRun({ activity: "futsal", route_preview: null, track_preview: [] }),
  ).toBe(true);
  expect(
    isIndoorMatchRun({ activity: "football", route_preview: null, track_preview: [] }),
  ).toBe(true);
  expect(
    isIndoorMatchRun({
      activity: "football",
      route_preview: null,
      track_preview: [[46, 11]],
    }),
  ).toBe(false);
  expect(
    isIndoorMatchRun({ activity: "swimming", route_preview: null, track_preview: [] }),
  ).toBe(false);
});

test("in «My activities»: the estimate and the time, or the time alone", () => {
  expect(indoorMatchFacts({ distance_m: 4210, duration_s: 3900 })).toBe(
    "4.21 km (estimate) · 1:05:00",
  );
  expect(indoorMatchFacts({ distance_m: 0, duration_s: 3900 })).toBe("1:05:00");
});

test("in «Today» and «Matches»: indoors the estimate or the time, outdoors as before", () => {
  expect(
    matchDistanceText({ distance_m: 4210, duration_s: 3900, indoor: true }, "km"),
  ).toBe("4.21 km (estimate)");
  expect(
    matchDistanceText({ distance_m: 0, duration_s: 3900, indoor: true }, "km"),
  ).not.toMatch(/km/);
  expect(matchDistanceText({ distance_m: 7020, duration_s: 5400 }, "km")).toBe(
    "7.02 km",
  );
  expect(
    matchDistanceText({ distance_m: 7020, duration_s: 5400, indoor: false }, "mi"),
  ).toBe("4.36 mi");
});

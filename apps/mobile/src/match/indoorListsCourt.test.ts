import { indoorMatchFacts, isIndoorMatchRun } from "../activities/activityText";

// A match of basketball, tennis or padel indoors in «My activities» and the
// Feed as football's (TASK-552 part D1b-A): «Indoors», its time and its
// metres «(estimate)», no map. With a track it stays a match recorded.

test("basketball, tennis and padel without a track are matches indoors", () => {
  for (const activity of ["basketball", "tennis", "padel"]) {
    expect(isIndoorMatchRun({ activity, route_preview: null, track_preview: [] })).toBe(
      true,
    );
    expect(
      isIndoorMatchRun({
        activity,
        route_preview: null,
        track_preview: [[46.01, 11.3]],
      }),
    ).toBe(false);
  }
});

test("a sport without matches indoors is never one", () => {
  for (const activity of ["golf", "running", "swimming"]) {
    expect(isIndoorMatchRun({ activity, route_preview: null, track_preview: [] })).toBe(
      false,
    );
  }
  expect(isIndoorMatchRun({ route_preview: null, track_preview: [] })).toBe(false);
});

test("its facts: the metres «(estimate)» and the time, as football's", () => {
  expect(indoorMatchFacts({ distance_m: 3100, duration_s: 3600 })).toBe(
    "3.10 km (estimate) · 1:00:00",
  );
});

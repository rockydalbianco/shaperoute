import { ADD_TO_FEED_ICONS, addToFeedEntries } from "./addToFeedEntries";

// The entries of the Feed's «+» (TASK-481, ADR-0390): the ready ones, in
// the user's order, without «Soon».

test("all ready: «Record now», «Already recorded», «Photos only», «From a file», «Gym workout», «Workout plan», «Stretching routine», in this order", () => {
  const entries = addToFeedEntries({ record: true, filePicker: true });
  expect(entries.map((entry) => entry.id)).toEqual([
    "record",
    "done",
    "photos",
    "file",
    "gym",
    "plan",
    "routine",
  ]);
  expect(entries.map((entry) => entry.title)).toEqual([
    "Record now",
    "Already recorded",
    "Photos only",
    "From a file",
    "Gym workout",
    "Workout plan",
    "Stretching routine",
  ]);
  expect(entries[0].detail).toBe("Start an activity now");
  expect(entries[1].detail).toBe("Post an activity from My activities");
  expect(entries[2].detail).toBe("Up to 10 photos, also from Instagram");
  expect(entries[3].detail).toBe("GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…");
  expect(entries[4].detail).toBe("A workout you already did, written by hand");
  expect(entries[5].detail).toBe("Share one of your gym plans");
  expect(entries[6].detail).toBe("Share one of your routines");
});

test("without the file picker in the app there is no «From a file»", () => {
  const entries = addToFeedEntries({ record: true, filePicker: false });
  expect(entries.map((entry) => entry.id)).toEqual([
    "record",
    "done",
    "photos",
    "gym",
    "plan",
    "routine",
  ]);
});

test("without a way to record there is no «Record now»", () => {
  const entries = addToFeedEntries({ record: false, filePicker: true });
  expect(entries.map((entry) => entry.id)).toEqual([
    "done",
    "photos",
    "file",
    "gym",
    "plan",
    "routine",
  ]);
});

test("«Already recorded», «Photos only», «Gym workout», «Workout plan» and «Stretching routine» are always there", () => {
  const entries = addToFeedEntries({ record: false, filePicker: false });
  expect(entries.map((entry) => entry.id)).toEqual([
    "done",
    "photos",
    "gym",
    "plan",
    "routine",
  ]);
});

test("«Sleep» comes after «From a file» when it is ready", () => {
  const entries = addToFeedEntries({ record: true, filePicker: true, sleep: true });
  expect(entries.map((entry) => entry.id)).toEqual([
    "record",
    "done",
    "photos",
    "file",
    "sleep",
    "gym",
    "plan",
    "routine",
  ]);
});

// TASK-509: no row of words alone. Every entry the sheet can list has its
// own sign: a new entry without one fails here (and does not compile).
test("every entry has its own icon, «From Apple Health», «Sleep» and «Recipe» too", () => {
  const entries = addToFeedEntries({
    record: true,
    filePicker: true,
    health: true,
    sleep: true,
    recipe: true,
  });
  expect(entries.map((entry) => entry.id)).toEqual([
    "record",
    "done",
    "photos",
    "file",
    "health",
    "sleep",
    "gym",
    "plan",
    "routine",
    "recipe",
  ]);
  for (const entry of entries) {
    expect(ADD_TO_FEED_ICONS[entry.id]).toBeDefined();
  }
  const files = Object.values(ADD_TO_FEED_ICONS).map((icon) => JSON.stringify(icon));
  expect(new Set(files).size).toBe(entries.length);
  expect(Object.keys(ADD_TO_FEED_ICONS).sort()).toEqual(
    entries.map((entry) => entry.id).sort(),
  );
});

test("with a reader of Apple Health «From Apple Health» comes after «From a file» (TASK-598 A)", () => {
  const entries = addToFeedEntries({ record: true, filePicker: true, health: true });
  expect(entries.map((entry) => entry.id)).toEqual([
    "record",
    "done",
    "photos",
    "file",
    "health",
    "gym",
    "plan",
    "routine",
  ]);
  expect(entries[4].title).toBe("From Apple Health");
  expect(entries[4].detail).toBe(
    "Workouts with a route from your watch and other apps",
  );
  expect(ADD_TO_FEED_ICONS.health).toBeTruthy();
});

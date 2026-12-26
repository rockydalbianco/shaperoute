import { HEALTH_TRACKLESS_ON, tracklessKey, tracklessSport } from "./tracklessWorkouts";

// The workouts of Apple Health with no route that MuW adds (TASK-672).

function switchOn(channel: string | null): boolean {
  let on: boolean | undefined;
  jest.isolateModules(() => {
    jest.doMock("expo-updates", () => ({ channel }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    on = (require("./tracklessWorkouts") as typeof import("./tracklessWorkouts"))
      .HEALTH_TRACKLESS_ON;
  });
  jest.dontMock("expo-updates");
  return on === true;
}

test("the switch is off for everybody until the privacy sentence is out", () => {
  expect(HEALTH_TRACKLESS_ON).toBe(false);
  expect(switchOn("production")).toBe(false);
  expect(switchOn(null)).toBe(false);
});

test("the switch is on in the testers' preview alone (part A2)", () => {
  expect(switchOn("preview")).toBe(true);
});

test.each([
  [50, "gym"],
  [20, "gym"],
  [59, "gym"],
  [63, "gym"],
  [57, "yoga"],
  [62, "stretching"],
  [80, "stretching"],
  [46, "swimming"],
])("Apple's workout type %i is added as %s", (activityType, sport) => {
  expect(tracklessSport(activityType)).toBe(sport);
});

test.each([
  // Dance, pilates, tennis, and a type Apple has not given yet.
  [14],
  [66],
  [48],
  [9999],
])("Apple's workout type %i stays grey", (activityType) => {
  expect(tracklessSport(activityType)).toBeNull();
});

test("the key is Health's UUID, lower case, without dashes", () => {
  expect(tracklessKey("1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED")).toBe(
    "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed",
  );
});

test("the same workout always makes the same key", () => {
  const id = "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED";
  expect(tracklessKey(id)).toBe(tracklessKey(id.toLowerCase()));
});

test.each([[""], ["abc"], ["not a uuid, with spaces and more"], ["é".repeat(12)]])(
  "an id that makes no key (%j) gives none",
  (id) => {
    expect(tracklessKey(id)).toBeNull();
  },
);

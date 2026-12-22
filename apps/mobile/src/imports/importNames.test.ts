import { gymExercise } from "../gym/catalog";
import { catalogKeyOf, IMPORT_NAMES, NAMES_BY_KEY, nameKey } from "./importNames";

describe("IMPORT_NAMES", () => {
  it("maps every name to an exercise of the catalog", () => {
    const unknown = [...IMPORT_NAMES.values()].filter(
      (key) => gymExercise(key) === undefined,
    );
    expect(unknown).toEqual([]);
  });

  it("holds each name once, already as nameKey writes it", () => {
    for (const name of IMPORT_NAMES.keys()) {
      expect(nameKey(name)).toBe(name);
    }
    // A name listed twice, under one key or two, would be lost in the map.
    const listed = Object.values(NAMES_BY_KEY).flat();
    expect(IMPORT_NAMES.size).toBe(listed.length);
  });
});

describe("catalogKeyOf", () => {
  it.each([
    ["Bench Press (Barbell)", "bench_press"],
    ["  squat   (barbell) ", "back_squat"],
    ["Lat Pulldown (Cable)", "lat_pulldown"],
    ["Bicep Curl (Dumbbell)", "dumbbell_curl"],
    ["Pull Up", "pull_up"],
    ["Plank", "plank"],
    ["Running (Treadmill)", "treadmill"],
    ["Rowing (Machine)", "rowing_machine"],
  ])("maps %p to %p", (name, key) => {
    expect(catalogKeyOf(name)).toBe(key);
  });

  it("is null for a name MuW lacks", () => {
    expect(catalogKeyOf("Zercher Squat (Barbell)")).toBeNull();
  });
});

import type { KeptValue } from "../storage/keptValue";
import { dayKey, feelingOf, feelingStore } from "./feelingStore";

const TODAY = new Date(2026, 11, 9, 7, 30);
const YESTERDAY = new Date(2026, 11, 8, 7, 30);

function memory(): KeptValue & { value: unknown } {
  const box = {
    value: null as unknown,
    load: () => box.value,
    save: (value: unknown) => {
      box.value = value;
      return true;
    },
  };
  return box;
}

describe("feelingOf", () => {
  it("reads only today's face", () => {
    expect(feelingOf({ day: "2026-12-09", feeling: 2 }, TODAY)).toBe(2);
    expect(feelingOf({ day: "2026-12-08", feeling: 2 }, TODAY)).toBeNull();
  });

  it("reads nothing that is not a face", () => {
    expect(feelingOf(null, TODAY)).toBeNull();
    expect(feelingOf({ day: "2026-12-09", feeling: 7 }, TODAY)).toBeNull();
    expect(feelingOf("2", TODAY)).toBeNull();
  });
});

describe("feelingStore", () => {
  it("keeps today's face with its day, and takes it back", () => {
    const file = memory();
    const store = feelingStore(() => file);
    expect(store.keep(TODAY, 4)).toBe(true);
    expect(file.value).toEqual({ day: dayKey(TODAY), feeling: 4 });
    expect(store.load(TODAY)).toBe(4);
    store.keep(TODAY, null);
    expect(file.value).toBeNull();
    expect(store.load(TODAY)).toBeNull();
  });

  it("forgets yesterday's face the next morning", () => {
    const file = memory();
    const store = feelingStore(() => file);
    store.keep(YESTERDAY, 1);
    expect(store.load(TODAY)).toBeNull();
  });

  it("writes the day on the phone's calendar", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

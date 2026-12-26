/**
 * The warning before the first video (TASK-667 part B, the user's choice
 * 9): once on a phone, kept from «Got it» on.
 */
import type { KeptValue } from "../storage/keptValue";
import { readVideoWarning, VIDEO_WARNING, videoWarningRead } from "./videoWarning";

function memory(writes = true): KeptValue & { value: unknown } {
  const store = {
    value: null as unknown,
    load: () => store.value,
    save: (value: unknown) => {
      if (writes) {
        store.value = value;
      }
      return writes;
    },
  };
  return store;
}

test("not read until «Got it», read from then on", () => {
  const store = memory();
  expect(videoWarningRead(store)).toBe(false);
  readVideoWarning(store);
  expect(videoWarningRead(store)).toBe(true);
});

test("a phone that cannot write shows it again", () => {
  const store = memory(false);
  readVideoWarning(store);
  expect(videoWarningRead(store)).toBe(false);
});

test("anything but its own mark is not «read»", () => {
  const store = memory();
  for (const value of [1, "true", {}, [], false]) {
    store.value = value;
    expect(videoWarningRead(store)).toBe(false);
  }
});

test("the text is the approved one", () => {
  expect(VIDEO_WARNING).toBe(
    "Your video shows where you are, right now. Ask the people you film first.",
  );
});

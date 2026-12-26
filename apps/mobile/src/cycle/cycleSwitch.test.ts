import { CYCLE_ON } from "./cycleOn";
import { FERTILE_DAYS_ON } from "./cycleSwitch";

// «My cycle» has two switches (TASK-673 part A, ADR-0491). The section is on
// only in the testers' preview, for the user's trial on the phone
// (`updates/previewOnly.test.ts` loads it on every channel); for everybody
// it goes on in a pull request of its own, on the native build that keeps
// its files out of the backup. The band of the fertile days is off
// everywhere, the preview too, until the adviser's answer on the rule of
// medical devices and the user's yes.

/** The band's switch, loaded anew on a channel. */
function bandOn(channel: string | null): boolean | null {
  let loaded: boolean | null = null;
  jest.isolateModules(() => {
    jest.doMock("expo-updates", () => ({ channel }));
    loaded =
      jest.requireActual<typeof import("./cycleSwitch")>(
        "./cycleSwitch",
      ).FERTILE_DAYS_ON;
  });
  jest.dontMock("expo-updates");
  return loaded;
}

test("the section is off where no update comes, as in these tests", () => {
  expect(CYCLE_ON).toBe(false);
});

test("the band of the fertile days is off, apart from the section", () => {
  expect(FERTILE_DAYS_ON).toBe(false);
});

test.each(["preview", "production", null])(
  "the band is off on the channel %s too",
  (channel) => {
    expect(bandOn(channel)).toBe(false);
  },
);

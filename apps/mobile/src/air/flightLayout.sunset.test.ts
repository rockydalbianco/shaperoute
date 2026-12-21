import {
  defaultFlightPrefs,
  type FlightPrefs,
  isFlightPrefs,
  upgradeFlightPrefs,
  WIDGETS,
} from "./flightLayout";

// The «off» cases stay pinned to the switch off, whatever it is in the app
// (TASK-622 C turned it on).
const mockSwitch = { on: false };
jest.mock("./sunsetSwitch", () => ({
  get SUNSET_ON() {
    // Read while the imports run, before the line above has: off.
    return mockSwitch?.on === true;
  },
}));

/**
 * TASK-622 part B: a profile kept with «To sunset» in it, loaded by an app
 * whose sunset switch is off (a switch-on taken back): the cell is dropped,
 * the rest of the profile stays, nothing breaks.
 */

function keptWithSunset(): FlightPrefs {
  const prefs = defaultFlightPrefs("km");
  const first = prefs.profiles[0];
  return {
    ...prefs,
    profiles: [
      {
        ...first,
        pages: [
          [
            { widget: "clock", col: 0, row: 0, w: 2, h: 1 },
            { widget: "toSunset", col: 2, row: 0, w: 2, h: 1 },
          ],
          ...first.pages.slice(1),
        ],
      } as unknown as FlightPrefs["profiles"][number],
      ...prefs.profiles.slice(1),
    ],
  };
}

describe("with the switch off", () => {
  it("keeps «To sunset» out of the catalog", () => {
    expect(WIDGETS).not.toContain("toSunset");
  });

  it("drops the «To sunset» cell and keeps the rest of the profile", () => {
    const kept = keptWithSunset();
    // As an app that does not know the widget sees it: not valid as it is.
    expect(isFlightPrefs(kept)).toBe(false);
    const loaded = upgradeFlightPrefs(JSON.parse(JSON.stringify(kept)));
    expect(loaded).not.toBeNull();
    const prefs = loaded as FlightPrefs;
    expect(prefs.profiles).toHaveLength(kept.profiles.length);
    expect(prefs.profiles[0].pages[0]).toEqual([
      { widget: "clock", col: 0, row: 0, w: 2, h: 1 },
    ]);
    expect(prefs.profiles[0].pages.slice(1)).toEqual(kept.profiles[0].pages.slice(1));
  });

  it("does not throw on anything kept", () => {
    for (const junk of [
      null,
      3,
      "x",
      [],
      { profiles: 1 },
      { profiles: [null, { pages: 2 }] },
    ]) {
      expect(() => upgradeFlightPrefs(junk)).not.toThrow();
      expect(upgradeFlightPrefs(junk)).toBeNull();
    }
  });
});

describe("with the switch on", () => {
  it("offers «To sunset» and keeps its cell", () => {
    mockSwitch.on = true;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const layout = require("./flightLayout") as typeof import("./flightLayout");
      expect(layout.WIDGETS).toContain("toSunset");
      const loaded = layout.upgradeFlightPrefs(keptWithSunset()) as FlightPrefs;
      expect(loaded.profiles[0].pages[0]).toHaveLength(2);
    });
    mockSwitch.on = false;
  });
});

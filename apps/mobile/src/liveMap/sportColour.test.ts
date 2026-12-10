import { RUN_ACTIVITIES } from "@shaperoute/shared-types";

import {
  LIVE_MAP_TONES,
  type LiveMapColours,
  sportColour,
  toneOf,
  TONES,
} from "./sportColour";

// One colour per kind of sport on the Live map (TASK-592 part D): every
// activity the app records has its kind, and the colour comes from who
// draws, never from here.

const COLOURS: LiveMapColours = {
  foot: "foot-colour",
  wheels: "wheels-colour",
  water: "water-colour",
  field: "field-colour",
  snow: "snow-colour",
  air: "air-colour",
  other: "other-colour",
};

test("every activity has a kind, one of the seven", () => {
  for (const activity of RUN_ACTIVITIES) {
    expect(LIVE_MAP_TONES).toContain(toneOf(activity));
    expect(TONES[activity]).toBe(toneOf(activity));
  }
  expect(Object.keys(TONES)).toHaveLength(new Set(RUN_ACTIVITIES).size);
});

test("the kinds are the families of the sport menu, the air apart", () => {
  expect(toneOf("running")).toBe("foot");
  expect(toneOf("walking")).toBe("foot");
  expect(toneOf("hiking")).toBe("foot");
  expect(toneOf("cycling")).toBe("wheels");
  expect(toneOf("mountain_biking")).toBe("wheels");
  expect(toneOf("paddling")).toBe("water");
  expect(toneOf("swimming")).toBe("water");
  expect(toneOf("kitesurfing")).toBe("water");
  expect(toneOf("football")).toBe("field");
  expect(toneOf("golf")).toBe("field");
  expect(toneOf("skiing")).toBe("snow");
  expect(toneOf("ski_touring")).toBe("snow");
  expect(toneOf("paragliding")).toBe("air");
  expect(toneOf("gym")).toBe("other");
  expect(toneOf("yoga")).toBe("other");
});

test("every kind has a sport", () => {
  const used = new Set(RUN_ACTIVITIES.map((activity) => toneOf(activity)));
  expect([...used].sort()).toEqual([...LIVE_MAP_TONES].sort());
});

test("the colour is the one given for the kind", () => {
  expect(sportColour(COLOURS, "running")).toBe("foot-colour");
  expect(sportColour(COLOURS, "paragliding")).toBe("air-colour");
  expect(sportColour(COLOURS, "stretching")).toBe("other-colour");
});

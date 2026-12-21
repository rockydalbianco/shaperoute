import type { KeptList } from "../storage/keptList";
import {
  chooseTile,
  defaultWaterLayout,
  isWaterLayout,
  loadWaterLayout,
  moveCard,
  resetWaterLayouts,
  setWaterLayout,
  showCard,
  shownCards,
  tidyWaterLayout,
  tileChoices,
  WATER_CARDS,
  type WaterLayout,
  waterLayoutNow,
} from "./waterTodayLayout";

// What «Today» on the water shows (TASK-533 part C3): the cards in the
// runner's order, shown or hidden, and the four numbers of «Last outing».

function memory(items: unknown[] = []): KeptList<WaterLayout> & { items: unknown[] } {
  const list = {
    items,
    load: () => list.items.filter(isWaterLayout),
    save: (next: WaterLayout[]) => {
      list.items = next;
      return true;
    },
  };
  return list;
}

beforeEach(() => resetWaterLayouts());

test("every card shown; the surf's waves first, the wind's speed and distance", () => {
  const surf = defaultWaterLayout("surfing");
  expect(shownCards(surf)).toEqual([...WATER_CARDS]);
  expect(surf.tiles).toEqual(["waves", "longestWave", "topSpeed", "time"]);
  expect(defaultWaterLayout("sailing").tiles).toEqual([
    "topSpeed",
    "distance",
    "time",
    "avgSpeed",
  ]);
});

test("waves are a choice only on a surfboard", () => {
  expect(tileChoices("surfing")).toContain("waves");
  expect(tileChoices("kitesurfing")).toEqual([
    "topSpeed",
    "distance",
    "time",
    "avgSpeed",
  ]);
});

test("a card moves up and down, and stays at an end", () => {
  const layout = defaultWaterLayout("windsurfing");
  const up = moveCard(layout, "bests", -1);
  expect(shownCards(up)).toEqual([
    "wind",
    "season",
    "last",
    "months",
    "bests",
    "perOuting",
  ]);
  expect(moveCard(layout, "wind", -1)).toBe(layout);
  expect(moveCard(layout, "bests", 1)).toBe(layout);
});

test("a hidden card is left out, in the order kept", () => {
  const layout = showCard(defaultWaterLayout("surfing"), "months", false);
  expect(shownCards(layout)).toEqual(["wind", "season", "last", "perOuting", "bests"]);
  expect(shownCards(showCard(layout, "months", true))).toEqual([...WATER_CARDS]);
});

test("a tile chosen twice swaps places: no number shows twice", () => {
  const layout = defaultWaterLayout("surfing");
  const chosen = chooseTile(layout, 0, "distance");
  expect(chosen.tiles).toEqual(["distance", "longestWave", "topSpeed", "time"]);
  const swapped = chooseTile(layout, 0, "time");
  expect(swapped.tiles).toEqual(["time", "longestWave", "topSpeed", "waves"]);
  // Not a choice of the sport, or no such tile: as it was.
  expect(chooseTile(defaultWaterLayout("sailing"), 0, "waves").tiles[0]).toBe(
    "topSpeed",
  );
  expect(chooseTile(layout, 9, "time")).toBe(layout);
});

test("a kept layout is tidied: unknown cards out, later ones in, bad tiles back", () => {
  const tidy = tidyWaterLayout({
    sport: "sailing",
    cards: [
      { card: "bests", shown: false },
      { card: "weather", shown: true },
      { card: "bests", shown: true },
      { card: "season", shown: true },
    ] as WaterLayout["cards"],
    tiles: ["waves", "time"] as WaterLayout["tiles"],
  });
  expect(tidy.cards).toEqual([
    { card: "bests", shown: false },
    { card: "season", shown: true },
    { card: "wind", shown: true },
    { card: "last", shown: true },
    { card: "months", shown: true },
    { card: "perOuting", shown: true },
  ]);
  expect(tidy.tiles).toEqual(["topSpeed", "time", "distance", "avgSpeed"]);
});

test("a layout kept before the wind card gets it at the end, shown (part D2)", () => {
  const before = tidyWaterLayout({
    sport: "kitesurfing",
    cards: ["season", "last", "months", "perOuting", "bests"].map((card) => ({
      card,
      shown: true,
    })) as WaterLayout["cards"],
    tiles: ["topSpeed", "distance", "time", "avgSpeed"],
  });
  expect(shownCards(before)).toEqual([
    "season",
    "last",
    "months",
    "perOuting",
    "bests",
    "wind",
  ]);
  expect(shownCards(defaultWaterLayout("kitesurfing"))[0]).toBe("wind");
});

test("one layout for each sport, kept beside the others", () => {
  const list = memory([{ sport: "surfing", cards: [], tiles: [] }, { nonsense: true }]);
  expect(loadWaterLayout("windsurfing", list)).toEqual(
    defaultWaterLayout("windsurfing"),
  );
  expect(loadWaterLayout("surfing", list).tiles).toEqual(
    defaultWaterLayout("surfing").tiles,
  );
  const sailing = showCard(defaultWaterLayout("sailing"), "season", false);
  setWaterLayout(sailing, list);
  expect(list.items.map((one) => (one as WaterLayout).sport)).toEqual([
    "surfing",
    "sailing",
  ]);
  expect(waterLayoutNow("sailing")).toBe(sailing);
  expect(loadWaterLayout("sailing", list)).toEqual(sailing);
});

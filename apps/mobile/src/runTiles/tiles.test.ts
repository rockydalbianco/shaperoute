import {
  addTile,
  defaultLayout,
  kindsFor,
  layoutFrom,
  missingKinds,
  moveTile,
  nextSize,
  recolorTile,
  removeTile,
  resizeTile,
  setTheme,
  swatchAt,
  type TileSport,
} from "./tiles";

// The tiles of «Data» (TASK-528, ADR-0424): untouched, the numbers of
// before in their order; then whatever the runner sets, per sport.

const RUN: TileSport = { paddle: false, swim: false, energy: true };
const PADDLE: TileSport = { paddle: true, swim: false, energy: true };
const SWIM: TileSport = { paddle: false, swim: true, energy: true };
const GYM: TileSport = { paddle: false, swim: false, energy: false };

const kinds = (sport: TileSport) => defaultLayout(sport).tiles.map((tile) => tile.kind);

test("untouched, a run shows the numbers of before in the same order", () => {
  expect(kinds(RUN)).toEqual([
    "distance",
    "route",
    "paceNow",
    "paceAvg",
    "time",
    "lastSplit",
    "climb",
    "calories",
    "heart",
  ]);
  const layout = defaultLayout(RUN);
  expect(layout.theme).toBe("aurora");
  expect(layout.tiles[0]).toEqual({ kind: "distance", size: "large" });
  expect(layout.tiles.find((tile) => tile.kind === "paceNow")?.size).toBe("small");
  expect(layout.tiles.find((tile) => tile.kind === "heart")?.size).toBe("medium");
});

test("on the water and in the pool, the paddler's and the swimmer's paces", () => {
  expect(kinds(PADDLE)).toEqual([
    "distance",
    "route",
    "paceNow",
    "paceAvg",
    "time",
    "pace500",
    "lastSplit",
    "calories",
    "heart",
  ]);
  expect(kinds(SWIM)).toContain("pace100");
  expect(kinds(SWIM)).not.toContain("climb");
});

test("a sport that counts no calories has no calories tile to add", () => {
  expect(kindsFor(GYM)).not.toContain("calories");
});

test("each tile has its theme's colour, moved or not; calories stay red; one's own wins", () => {
  const layout = defaultLayout(RUN);
  expect(swatchAt(layout, 0)).toBe("violet");
  expect(swatchAt(layout, 1)).toBe("teal");
  // The climb is not the distance's violet.
  expect(swatchAt(layout, 6)).toBe("teal");
  // Moved first, the time keeps its lime and the distance its violet.
  const moved = moveTile(layout, 4, 0);
  expect(swatchAt(moved, 0)).toBe("lime");
  expect(swatchAt(moved, 1)).toBe("violet");
  const calories = layout.tiles.findIndex((tile) => tile.kind === "calories");
  expect(swatchAt(layout, calories)).toBe("red");
  expect(swatchAt(recolorTile(layout, 0, "mint"), 0)).toBe("mint");
  const ocean = setTheme(recolorTile(layout, 0, "mint"), "ocean");
  // A theme chosen colours every tile again.
  expect(swatchAt(ocean, 0)).toBe("sky");
});

test("moving, resizing, removing and adding", () => {
  const layout = defaultLayout(RUN);
  const moved = moveTile(layout, 4, 0);
  expect(moved.tiles[0].kind).toBe("time");
  expect(moved.tiles[1].kind).toBe("distance");
  // Past the ends, to the end.
  expect(moveTile(layout, 0, 99).tiles.at(-1)?.kind).toBe("distance");
  expect(moveTile(layout, 0, -3)).toBe(layout);

  expect(resizeTile(layout, 2, "large").tiles[2].size).toBe("large");
  expect(nextSize("small")).toBe("medium");
  expect(nextSize("large")).toBe("small");

  const fewer = removeTile(layout, 0);
  expect(fewer.tiles.map((tile) => tile.kind)).not.toContain("distance");
  expect(missingKinds(fewer, RUN)).toEqual(["distance"]);
  const back = addTile(fewer, "distance");
  expect(back.tiles.at(-1)).toEqual({ kind: "distance", size: "large" });
  // Once only.
  expect(addTile(back, "distance")).toBe(back);
});

test("a layout read from the phone is made fit for the sport", () => {
  const read = layoutFrom(
    {
      theme: "nope",
      tiles: [
        { kind: "time", size: "large", swatch: "pink" },
        { kind: "time", size: "small" },
        { kind: "climb", size: "small" },
        { kind: "pace500", size: "huge" },
        { kind: "calories", size: "small", swatch: "gold" },
        "junk",
      ],
    },
    PADDLE,
  );
  expect(read).toEqual({
    theme: "aurora",
    tiles: [
      { kind: "time", size: "large", swatch: "pink" },
      { kind: "calories", size: "small" },
    ],
  });
  expect(layoutFrom(null, RUN)).toBeNull();
  expect(layoutFrom({ theme: "ocean" }, RUN)).toBeNull();
});

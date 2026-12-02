import {
  contrastOf,
  runTileFaceOf,
  type RunTileSwatch,
  runTileSwatch,
  runTileThemes,
} from "./tokens";

// The tiles of the run's «Data» (TASK-528, ADR-0424) are read at arm's
// length in the sun: the number and the name keep 4.5:1 on every colour.

const SWATCHES = Object.keys(runTileSwatch) as RunTileSwatch[];

test.each(SWATCHES)("on %s, the number and the name read at 4.5:1", (swatch) => {
  const face = runTileFaceOf(swatch);
  expect(contrastOf(face.value, face.fill)).toBeGreaterThanOrEqual(4.5);
  expect(contrastOf(face.label, face.fill)).toBeGreaterThanOrEqual(4.5);
});

test("no tile is the brand yellow, which is the route's", () => {
  for (const hex of Object.values(runTileSwatch)) {
    expect(hex.toUpperCase()).not.toBe("#FFD02B");
  }
});

test("every theme has colours, each a swatch", () => {
  for (const colours of Object.values(runTileThemes)) {
    expect(colours.length).toBeGreaterThan(1);
    for (const swatch of colours) {
      expect(SWATCHES).toContain(swatch);
    }
  }
});

import { tLater } from "../i18n";
import { keptList } from "../storage/keptList";

/**
 * The guide of the tiles (TASK-528 part C, ADR-0424, the user's choice of
 * 2026-12-01): three short steps the first time «Data» is opened, over the
 * tiles; skipped or seen to its end, it does not come back. The phone
 * keeps that here; «How MuW works» says the same at any time.
 */

export const TILE_GUIDE_FILE = "run-tiles-guide.json";

export type TileGuideStep = { title: string; text: string };

/** The steps, in English: shown with `t`. */
export const TILE_GUIDE_STEPS: readonly TileGuideStep[] = [
  {
    title: tLater("Your page, your numbers"),
    text: tLater("Hold any tile to edit the page: add, remove and resize the tiles."),
  },
  {
    title: tLater("Move and color"),
    text: tLater(
      "While editing, drag a tile to move it. Tap it to change its size and color.",
    ),
  },
  {
    title: tLater("Themes"),
    text: tLater(
      "Pick a theme to color every tile at once. Each sport keeps its own page.",
    ),
  },
];

const kept = keptList(TILE_GUIDE_FILE, (value): value is true => value === true);
// Kept in this run of the app too: a phone that cannot write the file does
// not show the guide twice before it closes.
let seenNow = false;

export function tileGuideSeen(): boolean {
  if (!seenNow) {
    seenNow = kept.load().length > 0;
  }
  return seenNow;
}

export function markTileGuideSeen(): void {
  seenNow = true;
  kept.save([true]);
}

/** For the tests: read the file again. */
export function forgetTileGuideSeen(): void {
  seenNow = false;
}

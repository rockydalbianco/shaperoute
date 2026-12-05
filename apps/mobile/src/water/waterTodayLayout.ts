import { useSyncExternalStore } from "react";

import { type KeptList, keptList } from "../storage/keptList";
import { countsWaves, WATER_SPORTS, type WaterSport } from "./waterSport";

/**
 * What «Today» on the water shows, and in what order (TASK-533 part C3; the
 * user's «Sì, così» of 2026-12-05, «personalizzabile come la sezione
 * volo»): its cards, each shown or hidden, in the runner's order, and the
 * four numbers of «Last outing», each one changed with a long press as a
 * widget of the flight screen. One layout for each sport, kept on the
 * phone; nothing goes to the server.
 */

/** The cards of the page, under «Record your outing»: the wind first
 * (part D2), shown also before the first outing. */
export const WATER_CARDS = [
  "wind",
  "season",
  "last",
  "months",
  "perOuting",
  "bests",
] as const;
export type WaterCard = (typeof WATER_CARDS)[number];

/** The numbers a tile of «Last outing» can show. */
export const WATER_TILES = [
  "waves",
  "longestWave",
  "topSpeed",
  "distance",
  "time",
  "avgSpeed",
] as const;
export type WaterTile = (typeof WATER_TILES)[number];

/** How many tiles «Last outing» has: two rows of two. */
export const TILE_COUNT = 4;

export type WaterLayout = {
  sport: WaterSport;
  cards: { card: WaterCard; shown: boolean }[];
  tiles: WaterTile[];
};

/** The tiles a sport can choose from: the waves only on a surfboard. */
export function tileChoices(sport: WaterSport): WaterTile[] {
  return countsWaves(sport)
    ? [...WATER_TILES]
    : WATER_TILES.filter((tile) => tile !== "waves" && tile !== "longestWave");
}

/** As in the approved sketch: every card shown; on a surfboard the waves
 * first, under sail the speed and the distance. */
export function defaultWaterLayout(sport: WaterSport): WaterLayout {
  return {
    sport,
    cards: WATER_CARDS.map((card) => ({ card, shown: true })),
    tiles: countsWaves(sport)
      ? ["waves", "longestWave", "topSpeed", "time"]
      : ["topSpeed", "distance", "time", "avgSpeed"],
  };
}

function isOne<T extends string>(list: readonly T[], value: unknown): value is T {
  return (list as readonly unknown[]).includes(value);
}

/** Whether `value` reads as a layout kept by this app or an earlier one. */
export function isWaterLayout(value: unknown): value is WaterLayout {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    isOne(WATER_SPORTS, one.sport) &&
    Array.isArray(one.cards) &&
    Array.isArray(one.tiles) &&
    one.tiles.every((tile) => typeof tile === "string")
  );
}

/**
 * The layout as this app draws it: a card it does not know left out, one
 * written twice kept once, one it has and the file not (a later card) added
 * at the end, shown; a tile that is not a choice of the sport given back
 * as the default's tile in its place. Never an error for the runner.
 */
export function tidyWaterLayout(layout: WaterLayout): WaterLayout {
  const base = defaultWaterLayout(layout.sport);
  const seen = new Set<WaterCard>();
  const cards: WaterLayout["cards"] = [];
  for (const entry of layout.cards as unknown[]) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }
    const { card, shown } = entry as Record<string, unknown>;
    if (isOne(WATER_CARDS, card) && !seen.has(card)) {
      seen.add(card);
      cards.push({ card, shown: shown !== false });
    }
  }
  for (const card of WATER_CARDS) {
    if (!seen.has(card)) {
      cards.push({ card, shown: true });
    }
  }
  const choices = tileChoices(layout.sport);
  const placed: (WaterTile | null)[] = base.tiles.map(() => null);
  const used = new Set<WaterTile>();
  placed.forEach((_, i) => {
    const tile = layout.tiles[i];
    if (isOne(choices, tile) && !used.has(tile)) {
      placed[i] = tile;
      used.add(tile);
    }
  });
  // A place left empty takes the first of the default's, then of the
  // choices, that is not on the card yet.
  const spare = [...base.tiles, ...choices].filter((tile) => !used.has(tile));
  const tiles = placed.map((tile) => {
    if (tile !== null) {
      return tile;
    }
    const next = spare.find((one) => !used.has(one)) as WaterTile;
    used.add(next);
    return next;
  });
  return { sport: layout.sport, cards, tiles };
}

/** `card` moved one place up (-1) or down (+1); at an end, as it was. */
export function moveCard(
  layout: WaterLayout,
  card: WaterCard,
  by: -1 | 1,
): WaterLayout {
  const at = layout.cards.findIndex((entry) => entry.card === card);
  const to = at + by;
  if (at < 0 || to < 0 || to >= layout.cards.length) {
    return layout;
  }
  const cards = [...layout.cards];
  [cards[at], cards[to]] = [cards[to], cards[at]];
  return { ...layout, cards };
}

/** `card` shown or hidden. */
export function showCard(
  layout: WaterLayout,
  card: WaterCard,
  shown: boolean,
): WaterLayout {
  return {
    ...layout,
    cards: layout.cards.map((entry) => (entry.card === card ? { card, shown } : entry)),
  };
}

/** The tile at `index` turned into `tile`; a tile that was already on the
 * card takes the old one's place, so no number is shown twice. */
export function chooseTile(
  layout: WaterLayout,
  index: number,
  tile: WaterTile,
): WaterLayout {
  if (
    index < 0 ||
    index >= layout.tiles.length ||
    !tileChoices(layout.sport).includes(tile)
  ) {
    return layout;
  }
  const tiles = [...layout.tiles];
  const before = tiles.indexOf(tile);
  if (before >= 0) {
    tiles[before] = tiles[index];
  }
  tiles[index] = tile;
  return { ...layout, tiles };
}

/** The cards to draw, in their order. */
export function shownCards(layout: WaterLayout): WaterCard[] {
  return layout.cards.filter((entry) => entry.shown).map((entry) => entry.card);
}

/** The file of the layouts, one for each sport that has been changed. */
export const WATER_LAYOUT_FILE = "water-today.json";

const kept: KeptList<WaterLayout> = keptList(WATER_LAYOUT_FILE, isWaterLayout);

/** The sport's layout on this phone; the default when none was kept. */
export function loadWaterLayout(
  sport: WaterSport,
  list: KeptList<WaterLayout> = kept,
): WaterLayout {
  const found = list.load().find((layout) => layout.sport === sport);
  return found === undefined ? defaultWaterLayout(sport) : tidyWaterLayout(found);
}

let current: Partial<Record<WaterSport, WaterLayout>> = {};
const listeners = new Set<() => void>();

export function waterLayoutNow(sport: WaterSport): WaterLayout {
  const layout = current[sport] ?? loadWaterLayout(sport);
  current[sport] = layout;
  return layout;
}

/** Keeps `layout` for its sport, beside the other sports' ones; while the
 * app is open it holds even when the phone refuses to write. */
export function setWaterLayout(
  layout: WaterLayout,
  list: KeptList<WaterLayout> = kept,
): void {
  current = { ...current, [layout.sport]: layout };
  const others = list.load().filter((one) => one.sport !== layout.sport);
  list.save([...others, layout]);
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The sport's layout, drawn again at each change. */
export function useWaterLayout(sport: WaterSport): WaterLayout {
  return useSyncExternalStore(subscribe, () => waterLayoutNow(sport));
}

/** For tests: as when the app starts. */
export function resetWaterLayouts(): void {
  current = {};
  listeners.clear();
}

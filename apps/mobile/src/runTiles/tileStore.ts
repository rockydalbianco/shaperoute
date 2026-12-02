import { useCallback, useState } from "react";

import type { Sport } from "../settings/sport";
import { keptList } from "../storage/keptList";
import { defaultLayout, layoutFrom, type TileLayout, type TileSport } from "./tiles";

/**
 * The tiles of «Data» as the runner set them, one layout per sport
 * (TASK-528, ADR-0424): in a file of the app on the phone, never on the
 * server. Read once, then kept in memory; a sport never set has its page
 * untouched.
 */

export const RUN_TILES_FILE = "run-tiles.json";

type Kept = { sport: string; layout: unknown };

function isKept(value: unknown): value is Kept {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { sport?: unknown }).sport === "string" &&
    "layout" in value
  );
}

const kept = keptList(RUN_TILES_FILE, isKept);
let loaded: Kept[] | null = null;

function all(): Kept[] {
  if (loaded === null) {
    loaded = kept.load();
  }
  return loaded;
}

/** `sport`'s layout, fit for what it has; untouched when never set. */
export function loadTileLayout(sport: Sport, has: TileSport): TileLayout {
  const found = all().find((item) => item.sport === sport);
  return (found && layoutFrom(found.layout, has)) ?? defaultLayout(has);
}

/** Keeps `layout` for `sport`; false when the phone refuses (it is still
 * used until the app closes). */
export function saveTileLayout(sport: Sport, layout: TileLayout): boolean {
  loaded = [...all().filter((item) => item.sport !== sport), { sport, layout }];
  return kept.save(loaded);
}

/** For the tests: read the file again at the next load. */
export function forgetTileLayouts(): void {
  loaded = null;
}

/** `sport`'s layout and the way to change it, kept as it changes. */
export function useTileLayout(
  sport: Sport,
  has: TileSport,
): [TileLayout, (layout: TileLayout) => void] {
  const key = `${sport}:${has.paddle}:${has.swim}:${has.energy}`;
  const [state, setState] = useState(() => ({
    key,
    layout: loadTileLayout(sport, has),
  }));
  // Another sport, or the same one with other numbers: its own layout.
  const layout = state.key === key ? state.layout : loadTileLayout(sport, has);
  if (state.key !== key) {
    setState({ key, layout });
  }
  const change = useCallback(
    (next: TileLayout) => {
      saveTileLayout(sport, next);
      setState({ key, layout: next });
    },
    [sport, key],
  );
  return [layout, change];
}

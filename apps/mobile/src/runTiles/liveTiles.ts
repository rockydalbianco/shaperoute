import { useEffect } from "react";

import type { RouteProgress, RunNumbers } from "../screens/RunPanel";
import { runTileFaceOf } from "../theme/tokens";
import { swatchAt, type TileLayout } from "./tiles";
import { tileValue } from "./tileValues";

/**
 * The tiles the Live Activity shows (TASK-528 part B, ADR-0424, the user's
 * «I primi riquadri di Dati»): the first tiles of «Data» that have a number,
 * in their colours, as the runner set the page. The lock screen shows
 * three, the closed island the first two. The route's tile is left out:
 * the directions already have the route's bar. The run's card publishes
 * them here; the Live Activity reads them at each update.
 */

export type LiveTile = {
  label: string;
  value: string;
  /** "", or "km", "/km", "bpm"… */
  unit: string;
  /** The name and the unit: the tile's colour, as `#RRGGBB`. */
  color: string;
  /** Under the tile: its face, as `#RRGGBB`. */
  fill: string;
};

export const LIVE_TILES_MAX = 3;

/** The first tiles with a number, at most `LIVE_TILES_MAX`. */
export function liveTilesOf(
  layout: TileLayout,
  numbers: RunNumbers,
  bpm: number | null,
  route: RouteProgress | undefined,
): LiveTile[] {
  const tiles: LiveTile[] = [];
  layout.tiles.forEach((tile, index) => {
    if (tiles.length >= LIVE_TILES_MAX || tile.kind === "route") {
      return;
    }
    const value = tileValue(tile.kind, numbers, bpm, route);
    if (value === null) {
      return;
    }
    const face = runTileFaceOf(swatchAt(layout, index));
    tiles.push({
      label: value.label,
      value: value.value,
      unit: value.unit ?? "",
      color: face.label,
      fill: face.fill,
    });
  });
  return tiles;
}

let current: LiveTile[] = [];
let currentJson = "[]";
const listeners = new Set<() => void>();

/** The tiles now, as the card last published them. */
export function liveTilesNow(): LiveTile[] {
  return current;
}

/** The card's tiles; the same ones again tell nobody. */
export function publishLiveTiles(tiles: LiveTile[]): void {
  const json = JSON.stringify(tiles);
  if (json === currentJson) {
    return;
  }
  current = tiles;
  currentJson = json;
  listeners.forEach((listener) => listener());
}

/** Told when the tiles change; the function returned stops it. */
export function subscribeLiveTiles(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The run's card, publishing its first tiles as its numbers change. */
export function useLiveTiles(
  layout: TileLayout,
  numbers: RunNumbers,
  bpm: number | null,
  route: RouteProgress | undefined,
): void {
  const json = JSON.stringify(liveTilesOf(layout, numbers, bpm, route));
  useEffect(() => {
    publishLiveTiles(JSON.parse(json) as LiveTile[]);
  }, [json]);
  // The run's card gone, no tiles are left for the next run to show.
  useEffect(() => () => publishLiveTiles([]), []);
}

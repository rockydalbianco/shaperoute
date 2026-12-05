import {
  type RunTileSwatch,
  runTileSwatch,
  type RunTileTheme,
  runTileThemes,
} from "../theme/tokens";

/**
 * The tiles of the run's «Data» page (TASK-528, ADR-0424): which numbers,
 * in which order, how large and in which colour, as the runner set them
 * for a sport. Untouched, a sport's page shows the numbers it showed
 * before the tiles, in the same order: the kilometres large, then the
 * route, the paces, the time, the last kilometre, the climb or the
 * paddler's and swimmer's paces, the calories and the heart rate.
 */

/** A number of the run a tile can show. */
export type TileKind =
  | "distance"
  | "route"
  | "paceNow"
  | "paceAvg"
  | "time"
  | "lastSplit"
  | "pace500"
  | "pace100"
  | "climb"
  | "calories"
  | "heart";

/** Half a row, a whole row, or a whole row and tall. */
export const TILE_SIZES = ["small", "medium", "large"] as const;
export type TileSize = (typeof TILE_SIZES)[number];

export type TileSpec = {
  kind: TileKind;
  size: TileSize;
  /** A colour of its own; none: the theme's for its place. */
  swatch?: RunTileSwatch;
};

export type TileLayout = {
  theme: RunTileTheme;
  tiles: TileSpec[];
};

/** What the sport recorded has, as `RunNumbers` says it. */
export type TileSport = {
  paddle: boolean;
  swim: boolean;
  /** Calories are counted: not at the gym. */
  energy: boolean;
  /** One of the four water sports (TASK-533 part B2b): no climb, which
   * the sea does not have. Absent: not on the water. */
  water?: boolean;
};

export const DEFAULT_THEME: RunTileTheme = "aurora";

export const THEME_NAMES: readonly RunTileTheme[] = Object.keys(
  runTileThemes,
) as RunTileTheme[];

export const SWATCH_NAMES: readonly RunTileSwatch[] = Object.keys(
  runTileSwatch,
) as RunTileSwatch[];

/** The tiles a sport can have, in the order «Add» lists them. */
export function kindsFor(sport: TileSport): TileKind[] {
  const water: TileKind[] = sport.paddle
    ? ["pace500", "lastSplit"]
    : sport.swim
      ? ["pace100", "lastSplit"]
      : sport.water === true
        ? ["lastSplit"]
        : ["lastSplit", "climb"];
  return [
    "distance",
    "route",
    "paceNow",
    "paceAvg",
    "time",
    ...water,
    ...(sport.energy ? (["calories"] as TileKind[]) : []),
    "heart",
  ];
}

/** The size a tile has when it is added, and on the page untouched. */
export function sizeOf(kind: TileKind): TileSize {
  if (kind === "distance") {
    return "large";
  }
  return kind === "route" || kind === "heart" ? "medium" : "small";
}

/** A sport's page untouched: its numbers as before the tiles. */
export function defaultLayout(sport: TileSport): TileLayout {
  return {
    theme: DEFAULT_THEME,
    tiles: kindsFor(sport).map((kind) => ({ kind, size: sizeOf(kind) })),
  };
}

/**
 * Where each tile takes its theme's colour from: its own place in the
 * theme, not its place on the page, so a tile moved keeps its colour and
 * the others keep theirs. Tiles never on the same page share a place (the
 * climb and the paddler's and swimmer's paces).
 */
const THEME_PLACE: Record<TileKind, number> = {
  distance: 0,
  route: 1,
  paceNow: 2,
  paceAvg: 3,
  time: 4,
  lastSplit: 5,
  heart: 6,
  climb: 7,
  pace500: 7,
  pace100: 7,
  calories: 8,
};

/** The colour of the tile at `index`: its own, or the calories' red, or
 * its colour in the theme. */
export function swatchAt(layout: TileLayout, index: number): RunTileSwatch {
  const tile = layout.tiles[index];
  if (tile?.swatch !== undefined) {
    return tile.swatch;
  }
  if (tile === undefined || tile.kind === "calories") {
    return "red";
  }
  const colours: readonly RunTileSwatch[] = runTileThemes[layout.theme];
  return colours[THEME_PLACE[tile.kind] % colours.length];
}

/** `from` taken out and put back at `to`. */
export function moveTile(layout: TileLayout, from: number, to: number): TileLayout {
  const last = layout.tiles.length - 1;
  const target = Math.max(0, Math.min(last, to));
  if (from === target || from < 0 || from > last) {
    return layout;
  }
  const tiles = [...layout.tiles];
  const [moved] = tiles.splice(from, 1);
  tiles.splice(target, 0, moved);
  return { ...layout, tiles };
}

/** The next size, after the largest the smallest again. */
export function nextSize(size: TileSize): TileSize {
  return TILE_SIZES[(TILE_SIZES.indexOf(size) + 1) % TILE_SIZES.length];
}

export function resizeTile(
  layout: TileLayout,
  index: number,
  size: TileSize,
): TileLayout {
  return {
    ...layout,
    tiles: layout.tiles.map((tile, at) => (at === index ? { ...tile, size } : tile)),
  };
}

export function recolorTile(
  layout: TileLayout,
  index: number,
  swatch: RunTileSwatch,
): TileLayout {
  return {
    ...layout,
    tiles: layout.tiles.map((tile, at) => (at === index ? { ...tile, swatch } : tile)),
  };
}

export function removeTile(layout: TileLayout, index: number): TileLayout {
  return { ...layout, tiles: layout.tiles.filter((_tile, at) => at !== index) };
}

/** `kind` added at the end, at its usual size; once only. */
export function addTile(layout: TileLayout, kind: TileKind): TileLayout {
  if (layout.tiles.some((tile) => tile.kind === kind)) {
    return layout;
  }
  return { ...layout, tiles: [...layout.tiles, { kind, size: sizeOf(kind) }] };
}

/** A theme chosen: every tile takes its colour, the ones of their own too. */
export function setTheme(layout: TileLayout, theme: RunTileTheme): TileLayout {
  return {
    theme,
    tiles: layout.tiles.map(({ kind, size }) => ({ kind, size })),
  };
}

/** The tiles not on the page that the sport can have. */
export function missingKinds(layout: TileLayout, sport: TileSport): TileKind[] {
  const shown = new Set(layout.tiles.map((tile) => tile.kind));
  return kindsFor(sport).filter((kind) => !shown.has(kind));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * A layout read from the phone, made fit for `sport`: what is not a tile,
 * a tile the sport cannot have and a tile twice are left out; an unknown
 * theme is the first. Null when nothing of a layout is there.
 */
export function layoutFrom(value: unknown, sport: TileSport): TileLayout | null {
  if (!isRecord(value) || !Array.isArray(value.tiles)) {
    return null;
  }
  const can = new Set(kindsFor(sport));
  const seen = new Set<TileKind>();
  const tiles: TileSpec[] = [];
  for (const item of value.tiles) {
    if (!isRecord(item)) {
      continue;
    }
    const kind = item.kind as TileKind;
    const size = item.size as TileSize;
    if (!can.has(kind) || seen.has(kind) || !TILE_SIZES.includes(size)) {
      continue;
    }
    seen.add(kind);
    const swatch = item.swatch as RunTileSwatch | undefined;
    tiles.push(
      swatch !== undefined && SWATCH_NAMES.includes(swatch)
        ? { kind, size, swatch }
        : { kind, size },
    );
  }
  const theme = THEME_NAMES.includes(value.theme as RunTileTheme)
    ? (value.theme as RunTileTheme)
    : DEFAULT_THEME;
  return { theme, tiles };
}

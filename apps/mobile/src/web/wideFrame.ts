/**
 * The app on a wide window (TASK-594, ADR-0460 point 8): where things go on
 * a computer's screen. The user chose the whole window, not a phone-wide
 * column in its middle: the tabs stand in a rail at the left, and a page
 * takes one of three shapes.
 *
 * - `list` (Feed, messages, activities, groups): a column to read, and a
 *   panel beside it when something is open (a post, a chat).
 * - `map` («Draw», Explore, a route): the map over all the window, the
 *   controls in a panel at its side instead of a sheet from below.
 * - `card` (profile, settings, plans, recipes): content in the middle, as
 *   wide as is good to read, in columns where the phone has one.
 *
 * Below `WIDE_FROM` nothing of this holds: a narrow window, and a phone's
 * browser, see the app as the phone shows it. So there are two looks to
 * keep, not three.
 *
 * Only numbers here, in points, from a window's width: the frame that
 * draws them comes with the part that compiles the app for the web. The
 * numbers move to `theme/tokens.ts` then.
 */

/** From this width on, the window is wide. */
export const WIDE_FROM = 900;

/** From this width on, the rail shows the tabs' words beside their icons. */
export const RAIL_WORDS_FROM = 1200;

/** The rail with icons only, and with words. */
export const RAIL_NARROW = 72;
export const RAIL_WIDE = 240;

/** The widest a column of text is good to read. */
export const READING_WIDTH = 680;

/** The panel beside a list or a map: at least, and at most. */
export const SIDE_MIN = 360;
export const SIDE_MAX = 480;

/** The widest a `card` page's content gets. */
export const CARD_WIDTH = 1080;

/** A column of cards is at least this wide. */
export const CARD_COLUMN_MIN = 320;

export type PageShape = "list" | "map" | "card";

export type WideLayout = {
  /** False: show the app as the phone does, and read nothing else here. */
  wide: boolean;
  /** The rail of tabs at the left; 0 when not wide. */
  rail: number;
  /** True when the rail has room for the tabs' words. */
  railWords: boolean;
  /** The page's main part: where it starts from the window's left, and how
   * wide it is. A map's is all that the rail and the panel leave. */
  main: { left: number; width: number };
  /** The panel at the right, or null when the page shows none. */
  side: { left: number; width: number } | null;
  /** How many columns of cards the main part holds; 1 unless `card`. */
  columns: number;
};

export function isWide(width: number): boolean {
  return Number.isFinite(width) && width >= WIDE_FROM;
}

function narrow(width: number): WideLayout {
  const room = Number.isFinite(width) && width > 0 ? width : 0;
  return {
    wide: false,
    rail: 0,
    railWords: false,
    main: { left: 0, width: room },
    side: null,
    columns: 1,
  };
}

/** How many columns of cards fit in `width`, three at most. */
export function cardColumns(width: number): number {
  if (!Number.isFinite(width)) {
    return 1;
  }
  return Math.min(3, Math.max(1, Math.floor(width / CARD_COLUMN_MIN)));
}

/**
 * Where a page's parts go in a window `width` wide. `sideOpen` says whether
 * the page has something for the panel: a list without an open post has
 * none, and its column stands in the middle; a map always has its controls.
 */
export function wideLayout(
  shape: PageShape,
  width: number,
  sideOpen: boolean = false,
): WideLayout {
  if (!isWide(width)) {
    return narrow(width);
  }
  const railWords = width >= RAIL_WORDS_FROM;
  const rail = railWords ? RAIL_WIDE : RAIL_NARROW;
  const room = width - rail;
  const frame = { wide: true, rail, railWords };

  if (shape === "map") {
    // A third of the room, within its limits; the map has the rest.
    const side = Math.min(SIDE_MAX, Math.max(SIDE_MIN, Math.round(room / 3)));
    return {
      ...frame,
      main: { left: rail, width: room - side },
      side: { left: width - side, width: side },
      columns: 1,
    };
  }

  if (shape === "card") {
    const content = Math.min(CARD_WIDTH, room);
    return {
      ...frame,
      main: { left: rail + Math.round((room - content) / 2), width: content },
      side: null,
      columns: cardColumns(content),
    };
  }

  if (!sideOpen) {
    const column = Math.min(READING_WIDTH, room);
    return {
      ...frame,
      main: { left: rail + Math.round((room - column) / 2), width: column },
      side: null,
      columns: 1,
    };
  }
  // The column and the panel side by side, together in the middle. The
  // panel takes what the column leaves, within its limits; on the narrowest
  // wide window the column gives way, never below the panel's own least.
  const side = Math.min(SIDE_MAX, Math.max(SIDE_MIN, room - READING_WIDTH));
  const column = Math.min(READING_WIDTH, room - side);
  const left = rail + Math.round((room - column - side) / 2);
  return {
    ...frame,
    main: { left, width: column },
    side: { left: left + column, width: side },
    columns: 1,
  };
}

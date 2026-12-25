import type { MatchSport } from "@shaperoute/shared-types";

import { FORMATIONS, ON_PITCH, type Spot, spotsOf } from "./formations";

/**
 * A lineup: the formation, who stands where and the squad's nicknames
 * (TASK-579 part A1). Plain values, each change a new one.
 */

/** The shirts of the squad, on the pitch and on the bench. */
export const SQUAD_SIZE = 16;
/** The longest nickname: it fits under a player, five in a line, on the
 * narrowest phone. */
export const MAX_NICKNAME = 12;

export type Lineup = {
  formation: string;
  /** The squad by shirt, from 0: first who is on the pitch, by spot, the
   * goalkeeper at 0; then the bench. */
  order: readonly number[];
  /** Where each on the pitch stands, in the order of `order`. */
  spots: readonly Spot[];
  /** The nickname of each shirt; empty when none is written. */
  names: readonly string[];
};

/** How near the edges a player may stand: its circle and its name stay on
 * the pitch. */
const MIN: Spot = { x: 0.07, y: 0.05 };
const MAX: Spot = { x: 0.93, y: 0.9 };
/** A step of the screen reader's «Move left» and the others. */
export const STEP = 0.05;

export function firstLineup(sport: MatchSport): Lineup {
  const formation = FORMATIONS[sport][0];
  return {
    formation,
    order: Array.from({ length: SQUAD_SIZE }, (_, i) => i),
    spots: spotsOf(sport, formation),
    names: Array.from({ length: SQUAD_SIZE }, () => ""),
  };
}

export function withFormation(
  lineup: Lineup,
  sport: MatchSport,
  formation: string,
): Lineup {
  return { ...lineup, formation, spots: spotsOf(sport, formation) };
}

function within(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `spot` on the pitch, off its edges. */
export function keptSpot(spot: Spot): Spot {
  return { x: within(spot.x, MIN.x, MAX.x), y: within(spot.y, MIN.y, MAX.y) };
}

/** The player of the place `at` moved to `spot`. */
export function moved(lineup: Lineup, at: number, spot: Spot): Lineup {
  return {
    ...lineup,
    spots: lineup.spots.map((one, i) => (i === at ? keptSpot(spot) : one)),
  };
}

/** The players of two places of `order` change places: two on the pitch
 * swap, one on it and one on the bench are a substitution. */
export function exchanged(lineup: Lineup, a: number, b: number): Lineup {
  const order = [...lineup.order];
  [order[a], order[b]] = [order[b], order[a]];
  return { ...lineup, order };
}

// One character as the user sees it, as in air/flightNotes: a flag, or a
// letter or an emoji with all that joins it (Hermes has no Intl.Segmenter).
const JOINED =
  "[\\p{M}\\u{FE0E}\\u{FE0F}\\u{1F3FB}-\\u{1F3FF}\\u{E0020}-\\u{E007F}\\u{20E3}]";
const FLAG_LETTER = "[\\u{1F1E6}-\\u{1F1FF}]";
const CHARACTER = new RegExp(
  `${FLAG_LETTER}${FLAG_LETTER}|[\\s\\S]${JOINED}*(?:\\u{200D}[\\s\\S]${JOINED}*)*`,
  "gu",
);

/** `name` up to the longest, never cutting an emoji in two. */
function shortName(name: string): string {
  if (name.length <= MAX_NICKNAME) {
    return name;
  }
  let short = "";
  for (const character of name.match(CHARACTER) ?? []) {
    if (short.length + character.length > MAX_NICKNAME) {
      break;
    }
    short += character;
  }
  return short;
}

export function withName(lineup: Lineup, shirt: number, name: string): Lineup {
  return {
    ...lineup,
    names: lineup.names.map((one, i) => (i === shirt ? shortName(name) : one)),
  };
}

/** The place on the pitch, other than `at`, within `reach` points of
 * `spot`: the nearest, or null. */
export function placeNear(
  lineup: Lineup,
  at: number,
  spot: Spot,
  size: { width: number; height: number },
  reach: number,
): number | null {
  let near: number | null = null;
  let least = reach;
  lineup.spots.forEach((one, i) => {
    const far = Math.hypot(
      (one.x - spot.x) * size.width,
      (one.y - spot.y) * size.height,
    );
    if (i !== at && far <= least) {
      near = i;
      least = far;
    }
  });
  return near;
}

function isSpot(value: unknown): value is Spot {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { x, y } = value as Record<string, unknown>;
  return [x, y].every((one) => typeof one === "number" && one >= 0 && one <= 1);
}

/** Whether what a file holds is a whole lineup of `sport`: every shirt
 * once, a spot for each on the pitch, a formation the app has. */
export function isLineup(value: unknown, sport: MatchSport): value is Lineup {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { formation, order, spots, names } = value as Record<string, unknown>;
  return (
    typeof formation === "string" &&
    FORMATIONS[sport].includes(formation) &&
    Array.isArray(order) &&
    order.length === SQUAD_SIZE &&
    Array.from({ length: SQUAD_SIZE }, (_, i) => i).every((i) => order.includes(i)) &&
    Array.isArray(spots) &&
    spots.length === ON_PITCH[sport] &&
    spots.every(isSpot) &&
    Array.isArray(names) &&
    names.length === SQUAD_SIZE &&
    names.every((name) => typeof name === "string" && name.length <= MAX_NICKNAME)
  );
}

import type { MatchSport } from "@shaperoute/shared-types";

/**
 * The formations of the lineup and where each puts its players (TASK-579
 * part A1). Written as they are said, from the defence up, without the
 * goalkeeper: «4-4-2». The user chose them on 2026-12-23.
 */

/** A spot on the pitch seen from above, its goal at the bottom: shares of
 * the width from the left and of the length from the top. */
export type Spot = { x: number; y: number };

export const FORMATIONS: Readonly<Record<MatchSport, readonly string[]>> = {
  football: ["4-4-2", "3-5-2", "4-3-3", "4-2-3-1", "3-4-3", "5-3-2"],
  futsal: ["1-2-1", "2-2", "3-1", "2-1-1"],
};

/** How many are on the pitch, the goalkeeper among them. */
export const ON_PITCH: Readonly<Record<MatchSport, number>> = {
  football: 11,
  futsal: 5,
};

const KEEPER: Spot = { x: 0.5, y: 0.88 };
/** The defence and the attack: the lines between are spread evenly. */
const BACK = 0.72;
const FRONT = 0.18;
/** Of a line of three or more, how far its ends are from the sides. */
const EDGE = 0.12;
/** A pair in the middle of the pitch, and one on its two wings. */
const PAIR = 0.32;
const WINGS = 0.16;
/** The ends of a line of four or five, a little ahead of it. */
const AHEAD = 0.03;

function acrossOf(count: number, i: number, wide: boolean): number {
  if (count === 1) {
    return 0.5;
  }
  if (count === 2) {
    const edge = wide ? WINGS : PAIR;
    return i === 0 ? edge : 1 - edge;
  }
  return EDGE + ((1 - 2 * EDGE) * i) / (count - 1);
}

/** The spots of `formation`, the goalkeeper first, then line by line from
 * the defence, each from the left. */
export function spotsOf(sport: MatchSport, formation: string): Spot[] {
  const lines = formation.split("-").map(Number);
  const spots: Spot[] = [KEEPER];
  lines.forEach((count, line) => {
    const y = BACK - ((BACK - FRONT) * line) / Math.max(1, lines.length - 1);
    // Five-a-side's diamond has its two players on the wings.
    const wide = sport === "futsal" && line > 0 && line < lines.length - 1;
    for (let i = 0; i < count; i += 1) {
      const end = count > 3 && (i === 0 || i === count - 1);
      spots.push({ x: acrossOf(count, i, wide), y: end ? y - AHEAD : y });
    }
  });
  return spots;
}

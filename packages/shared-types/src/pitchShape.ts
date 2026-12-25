/**
 * POST /pitch-shape (TASK-552 part I, ADR-0436, docs/API.md «Pitch
 * shape»): a small drawing run on the grass of a pitch. The app sends the
 * pitch of a match and one thing to draw; the engine places it as large as
 * fits 2 m inside the lines and answers the route. Nothing is kept: the
 * run is saved as any run. Signed in only, PITCH_DRAWS_PER_MINUTE an
 * account (429); 422 `shape_not_drawable` for what the pitch cannot hold;
 * 503 `engine_error` when the engine takes too long.
 */

import type { MatchPitch, PitchCorner } from "./match.ts";

/** The shapes drawn on a pitch, only on a big one (short side from
 * PITCH_SHAPE_BIG_SIDE_M). */
export const PITCH_SHAPES = ["heart", "star", "ball", "trophy", "medal"] as const;
export type PitchShapeName = (typeof PITCH_SHAPES)[number];

/** A number from PITCH_NUMBER_MIN to PITCH_NUMBER_MAX, on any pitch. */
export const PITCH_NUMBER_MIN = 1;
export const PITCH_NUMBER_MAX = 99;

/** A word of block letters A–Z: up to PITCH_WORD_SMALL letters on a small
 * pitch, PITCH_WORD_BIG on a big one; more is 422. */
export const PITCH_WORD_SMALL = 4;
export const PITCH_WORD_BIG = 8;
export const PITCH_WORD_PATTERN = /^[A-Za-z]+$/;

/** A pitch whose short side is this long or more takes the shapes and the
 * longer words. */
export const PITCH_SHAPE_BIG_SIDE_M = 40;

export const PITCH_DRAWS_PER_MINUTE = 10;

/** The request: fixtures/pitch-shape-request.json. One of `shape`,
 * `number` and `word`. */
export interface PitchShapeRequest {
  pitch: MatchPitch;
  shape?: PitchShapeName;
  number?: number;
  word?: string;
  /** Where the asker stands: a number or a word is upright for them. */
  near?: PitchCorner;
}

/** The answer: fixtures/pitch-shape.json. */
export interface PitchShape {
  /** The route to run, closed, (lat, lon). */
  points: PitchCorner[];
  distance_m: number;
  centre: PitchCorner;
  /** Counterclockwise from upright, in (-180, 180]. */
  rotation_deg: number;
  shape: PitchShapeName | null;
  number: number | null;
  /** In capitals, as drawn. */
  word: string | null;
}

/**
 * A flight's numbers in its post (TASK-479 part F4a, ADR-0388 addition F;
 * the user's choice 3 of part F): the pilot's phone works out the XC score
 * (src/air/xcScore.ts), the highest point, the best thermal's climb and the
 * vario along the line (src/air/flightAnalysis.ts), and sends them with the
 * post (PUT /me/activities/{key}/post, `flight_numbers`). The API keeps
 * them as sent, only for a flight, and gives them back in every list of
 * posts (`Drawing.flight_numbers`), so the Feed shows them under the line
 * and colours the line by the vario on the phone of whoever looks. Mirrors
 * services/api/shaperoute_api/activities.py.
 *
 * A post without them is kept and answered as before (the key left out),
 * and an app before F4a never reads them. A server before F4a refuses
 * `flight_numbers` (422): the server goes first, the app after.
 */

/** At most this many vario values along the line. */
export const POST_VARIO_MAX = 120;
/** Each vario value within ± this, in m/s. */
export const POST_VARIO_MAX_MPS = 20;
/** A thermal's average climb at most this, in m/s. */
export const POST_CLIMB_MAX_MPS = 20;
export const POST_XC_POINTS_MAX = 10_000;

export type PostXcKind = "free" | "flat" | "fai";

/** The flight's XC score as the pilot's phone worked it out: never an
 * official one. */
export interface PostXc {
  /** Kept to 0.01. */
  points: number;
  kind: PostXcKind;
  /** A triangle closed within 5 %; always false for free distance. */
  closed: boolean;
}

/** Each null when the pilot's phone has none. */
export interface PostFlightNumbers {
  xc: PostXc | null;
  /** The highest point from the GPS, in metres; kept to the metre. */
  max_alt_m: number | null;
  /** The best thermal's average climb, in m/s; kept to 0.1. */
  best_climb_mps: number | null;
  /**
   * The vario in m/s at even steps of distance, from the line's first point
   * to its last (at most POST_VARIO_MAX, each kept to 0.1); null without
   * heights.
   */
  vario: number[] | null;
}

const XC_KINDS: readonly string[] = ["free", "flat", "fai"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

export function isPostXc(value: unknown): value is PostXc {
  return (
    isRecord(value) &&
    typeof value.points === "number" &&
    Number.isFinite(value.points) &&
    value.points >= 0 &&
    typeof value.kind === "string" &&
    XC_KINDS.includes(value.kind) &&
    typeof value.closed === "boolean" &&
    !(value.kind === "free" && value.closed)
  );
}

/** What the API answers, or nothing a phone should draw from. */
export function isPostFlightNumbers(value: unknown): value is PostFlightNumbers {
  return (
    isRecord(value) &&
    (value.xc === null || isPostXc(value.xc)) &&
    isNumberOrNull(value.max_alt_m) &&
    isNumberOrNull(value.best_climb_mps) &&
    (value.vario === null ||
      (Array.isArray(value.vario) &&
        value.vario.length <= POST_VARIO_MAX &&
        value.vario.every(
          (v) => typeof v === "number" && Math.abs(v) <= POST_VARIO_MAX_MPS,
        )))
  );
}

/**
 * The score of a match counted while it goes (TASK-552 part N2), for the
 * sports whose player's own taps are apart from the team's: football,
 * five-a-side and basketball. «Us» and «Them» go up with a touch; a goal of
 * the player's is one for «Us» too, once; «Undo» takes back the last thing
 * done, whichever it was, and with a goal of the player's the one it gave
 * to «Us».
 *
 * Kept on the phone only: the API gets the final score and the player's
 * taps, as before. Everything here may be absent, as in a match kept by an
 * app without the playing screen.
 *
 * Pure: matchState.ts and basketState.ts own the shape, their files keep it.
 */

export type Side = "us" | "them";

/** Points of a team touched on the playing screen. */
export type TeamPoint = {
  side: Side;
  value: number;
  /** How many taps of the player's there were: the order of «Undo». */
  after: number;
};

export type LiveScore = {
  scoreUs: number;
  scoreThem: number;
  raisedUs?: number;
  teamPoints?: TeamPoint[];
  /** The score at the start of each half or quarter after the first. */
  marks?: { us: number; them: number }[];
};

/** A tap of the player's: what it raised «Us» by, on the playing screen. */
type Raising = { raised?: number };

type Scored<E extends Raising> = LiveScore & { events: E[] };

/** `value` more to `side`; the same match past `max`. */
export function addTeamPoint<E extends Raising, M extends Scored<E>>(
  match: M,
  side: Side,
  value: number,
  max: number,
): M {
  const next = (side === "us" ? match.scoreUs : match.scoreThem) + value;
  if (next > max) {
    return match;
  }
  return {
    ...match,
    ...(side === "us" ? { scoreUs: next } : { scoreThem: next }),
    teamPoints: [
      ...(match.teamPoints ?? []),
      { side, value, after: match.events.length },
    ],
  };
}

/**
 * `next`, which is `match` with one tap of the player's more, worth `value`
 * to the team: «Us» goes up by all of it, also when the team had scored
 * already, and the tap remembers by how much.
 */
export function withOwnPoints<E extends Raising, M extends Scored<E>>(
  match: M,
  next: M,
  value: number,
  max: number,
): M {
  if (next.events.length === match.events.length) {
    return match;
  }
  const scoreUs = Math.max(next.scoreUs, Math.min(match.scoreUs + value, max));
  const raised = scoreUs - match.scoreUs;
  const last = next.events.length - 1;
  return {
    ...next,
    scoreUs,
    raisedUs: (match.raisedUs ?? 0) + raised,
    events: next.events.map((event, i) => (i === last ? { ...event, raised } : event)),
  };
}

/** Whether there is something «Undo» takes back. */
export function canUndo(match: Scored<Raising>): boolean {
  return match.events.length > 0 || (match.teamPoints ?? []).length > 0;
}

/**
 * The last thing done taken back. `leastOf` is the least «Us» can be, the
 * player's own points; `undoTap` takes back a tap which does not say what
 * it raised (kept by the card, or from the watch).
 */
export function undoScore<E extends Raising, M extends Scored<E>>(
  match: M,
  leastOf: (match: M) => number,
  undoTap: (match: M) => M,
): M {
  const points = match.teamPoints ?? [];
  const point = points[points.length - 1];
  if (point !== undefined && point.after >= match.events.length) {
    const rest = { ...match, teamPoints: points.slice(0, -1) };
    return withMarks(
      point.side === "us"
        ? { ...rest, scoreUs: Math.max(match.scoreUs - point.value, leastOf(match)) }
        : { ...rest, scoreThem: Math.max(match.scoreThem - point.value, 0) },
    );
  }
  const last = match.events[match.events.length - 1];
  if (last === undefined) {
    return match;
  }
  if (last.raised === undefined) {
    return withMarks(undoTap(match));
  }
  const rest = { ...match, events: match.events.slice(0, -1) };
  // A score written by hand at the end is no tap's to take back.
  const down = Math.max(
    0,
    Math.min(last.raised, match.raisedUs ?? 0, match.scoreUs - leastOf(rest)),
  );
  return withMarks({
    ...rest,
    scoreUs: match.scoreUs - down,
    raisedUs: (match.raisedUs ?? 0) - down,
  });
}

/** No half began with more than there is now. */
function withMarks<M extends LiveScore>(match: M): M {
  return match.marks === undefined
    ? match
    : {
        ...match,
        marks: match.marks.map(({ us, them }) => ({
          us: Math.min(us, match.scoreUs),
          them: Math.min(them, match.scoreThem),
        })),
      };
}

/** The score where a half or a quarter after the first begins. */
export function markScore<M extends LiveScore>(match: M): M {
  return {
    ...match,
    marks: [...(match.marks ?? []), { us: match.scoreUs, them: match.scoreThem }],
  };
}

/** What each half or quarter closed so far was, «18–14»; none for a match
 * that did not keep it from its start (`closed` of them there are). */
export function periodScores(match: LiveScore, closed: number): string[] {
  const marks = match.marks ?? [];
  if (marks.length !== closed) {
    return [];
  }
  return marks.map(
    ({ us, them }, i) =>
      `${us - (marks[i - 1]?.us ?? 0)}–${them - (marks[i - 1]?.them ?? 0)}`,
  );
}

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isListOrAbsent<T>(value: unknown, isItem: (item: T | null) => boolean) {
  return value === undefined || (Array.isArray(value) && value.every((v) => isItem(v)));
}

/** What a file keeps of all this: absent in a match kept before. */
export function isLiveScore(value: { teamPoints?: unknown; marks?: unknown }): boolean {
  return (
    isListOrAbsent(
      value.teamPoints,
      (point: { [K in keyof TeamPoint]: unknown } | null) =>
        (point?.side === "us" || point?.side === "them") &&
        isCount(point.value) &&
        isCount(point.after),
    ) &&
    isListOrAbsent(
      value.marks,
      (mark: { us: unknown; them: unknown } | null) =>
        isCount(mark?.us) && isCount(mark?.them),
    )
  );
}

/** What a tap kept in a file raised: absent in one kept before. */
export function isRaisedOrAbsent(value: unknown): boolean {
  return value === undefined || isCount(value);
}

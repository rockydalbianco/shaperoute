/**
 * The score of a match counted while it goes (TASK-552 part N2), for the
 * sports whose player's own taps are apart from the team's: football,
 * five-a-side and basketball. «Us» and «Them» go up with a touch; a goal of
 * the player's is one for «Us» too, once; «Undo» takes back the last thing
 * done, whichever it was, with a goal of the player's the one it gave to
 * «Us», and the whistles too.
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

export type Mark = {
  us: number;
  them: number;
  /** How many taps and team's points there were: the order of «Undo». */
  taps: number;
};

export type LiveScore = {
  scoreUs: number;
  scoreThem: number;
  raisedUs?: number;
  teamPoints?: TeamPoint[];
  /** The score at the start of each half or quarter after the first. */
  marks?: Mark[];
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

function tapsOf(match: Scored<Raising>): number {
  return match.events.length + (match.teamPoints ?? []).length;
}

type Period = { fromMs: number; toMs: number | null };

/** Whether there is something «Undo» takes back: a touch or a whistle. */
export function canUndo(match: Scored<Raising>, periods: readonly Period[]): boolean {
  return tapsOf(match) > 0 || periods.length > 0;
}

/**
 * The whistle taken back, when it was the last thing done: a half or a
 * quarter closed goes on, the time since counted in it; one just begun, with
 * nothing touched in it, never began. Null when a touch came after.
 */
export function undoWhistle<P extends Period>(
  match: Scored<Raising>,
  periods: readonly P[],
): { periods: P[]; marks: Mark[] } | null {
  const marks = match.marks ?? [];
  const last = periods[periods.length - 1];
  if (last === undefined) {
    return null;
  }
  const before = periods.slice(0, -1);
  if (last.toMs !== null) {
    return { periods: [...before, { ...last, toMs: null }], marks };
  }
  // A match kept before does not say what came before its later halves.
  const known = marks.length === before.length;
  const taps = before.length === 0 ? 0 : (marks[before.length - 1]?.taps ?? 0);
  return known && tapsOf(match) <= taps
    ? { periods: before, marks: marks.slice(0, -1) }
    : null;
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
    return point.side === "us"
      ? { ...rest, scoreUs: Math.max(match.scoreUs - point.value, leastOf(match)) }
      : { ...rest, scoreThem: Math.max(match.scoreThem - point.value, 0) };
  }
  const last = match.events[match.events.length - 1];
  if (last === undefined) {
    return match;
  }
  if (last.raised === undefined) {
    return undoTap(match);
  }
  const rest = { ...match, events: match.events.slice(0, -1) };
  // A score written by hand at the end is no tap's to take back.
  const down = Math.max(
    0,
    Math.min(last.raised, match.raisedUs ?? 0, match.scoreUs - leastOf(rest)),
  );
  return {
    ...rest,
    scoreUs: match.scoreUs - down,
    raisedUs: (match.raisedUs ?? 0) - down,
  };
}

/** The score where a half or a quarter after the first begins. */
export function markScore<M extends Scored<Raising>>(match: M): M {
  return {
    ...match,
    marks: [
      ...(match.marks ?? []),
      { us: match.scoreUs, them: match.scoreThem, taps: tapsOf(match) },
    ],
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
      (mark: { [K in keyof Mark]: unknown } | null) =>
        isCount(mark?.us) && isCount(mark?.them) && isCount(mark?.taps),
    )
  );
}

/** What a tap kept in a file raised: absent in one kept before. */
export function isRaisedOrAbsent(value: unknown): boolean {
  return value === undefined || isCount(value);
}

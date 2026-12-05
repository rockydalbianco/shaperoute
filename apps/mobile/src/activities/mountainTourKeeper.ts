import { metresBetween } from "../map/coordinates";
import { CLIMB_STEP_M } from "../navigation/runMetrics";
import {
  type Pause,
  stepAt,
  type Track,
  type TrackFix,
} from "../navigation/trackRecorder";
import {
  CHANGE_MAX_MPS,
  CHANGE_MIN_MS,
  CHANGE_NEAR_M,
  type Changeover,
  MARK_NEAR_MS,
  type MountainPhase,
  type MountainTour,
  MOVING_MIN_MPS,
  type PhaseKind,
  TOUR_TURN_M,
} from "./mountainPhases";
import type { SkinChange } from "./skinChanges";
import {
  DESCENT_MIN_DROP_M,
  droppedM,
  isLift,
  type Leg,
  LIFT_MIN_MS,
  LIFT_MIN_RISE_MPS,
} from "./snowDay";

/**
 * A ski tour read as it goes, a fix at a time (TASK-557 part E): the very
 * tour `mountainTour` gives (mountainPhases.ts, TASK-415, ADR-0344), worked
 * out from the fixes added since the last call, not from the whole track
 * again. What a fix can no longer change is kept: the stretches between two
 * turns, what each one is, and the sums along a phase, carried on from the
 * last fix they read. A track that did not just grow at its end (a new
 * tour, a fix taken away) is read again from the start; the changeovers
 * marked by hand are applied each time, as they come.
 *
 * Each sum adds the same steps in the same order as `mountainTour` does, so
 * the numbers are the same to the last digit; `mountainTourKeeper.test.ts`
 * checks it fix by fix.
 */

/** As mountainPhases.ts: a climb shorter than this on the move gives no
 * VAM. */
const VAM_MIN_MS = 60_000;

function heightOf(track: Track, index: number): number | null {
  const height = track.fixes[index]?.altitudeM;
  return height === undefined || height === null || !Number.isFinite(height)
    ? null
    : height;
}

function perHour(metres: number, ms: number): number {
  return (metres / ms) * 3_600_000;
}

/** A step's metres a second on the phone's clock, pauses in. */
function wallSpeed(track: Track, index: number): number {
  const from = track.fixes[index - 1];
  const to = track.fixes[index];
  const ms = to.timeMs - from.timeMs;
  const metres = to.gap ? 0 : metresBetween(from.point, to.point);
  return ms > 0 ? metres / (ms / 1000) : Infinity;
}

/** A sum along a stretch from a fix, as far as it has read. */
type Sweep<S> = { last: number; state: S };

/**
 * The sum `step` makes along the fixes `first`…`to` of the stretch that
 * starts at `from`, carried on from where the last call for that stretch
 * stopped: the same additions, in the same order, as a loop from `first`.
 */
function sweep<S>(
  cache: Map<number, Sweep<S>>,
  from: number,
  first: number,
  to: number,
  fresh: () => S,
  step: (state: S, index: number) => void,
): S {
  let entry = cache.get(from);
  if (entry === undefined || entry.last > to) {
    entry = { last: first - 1, state: fresh() };
    cache.set(from, entry);
  }
  for (let index = entry.last + 1; index <= to; index += 1) {
    step(entry.state, index);
  }
  entry.last = Math.max(entry.last, to);
  return entry.state;
}

/** The pauses that began before `ms`, the only ones the steps up to a fix
 * at `ms` can hold. */
function pausesBefore(pauses: readonly Pause[] | undefined, ms: number): Pause[] {
  return (pauses ?? []).filter((pause) => pause.fromMs < ms);
}

/** What the keeper has read of a track: enough to tell the same track
 * grown at its end from any other. */
type Read = { first: TrackFix; last: TrackFix; length: number; pauses: Pause[] };

function grownFrom(read: Read | null, track: Track): boolean {
  if (read === null || track.fixes.length < read.length) {
    return false;
  }
  if (track.fixes[0] !== read.first || track.fixes[read.length - 1] !== read.last) {
    return false;
  }
  const pauses = pausesBefore(track.pauses, read.last.timeMs);
  return (
    pauses.length === read.pauses.length &&
    pauses.every(
      (pause, at) =>
        pause.fromMs === read.pauses[at].fromMs && pause.toMs === read.pauses[at].toMs,
    )
  );
}

type Stretch = { kind: PhaseKind | null; leg: Leg };

/** As `markedKind` in mountainPhases.ts: off or on, by the turn nearest. */
function markedKind(
  phases: readonly MountainPhase[],
  fromMs: number,
  toMs: number,
): "off" | "on" {
  let turn: number | null = null;
  let nearest = MARK_NEAR_MS;
  phases.forEach((phase, at) => {
    const gap =
      phase.startMs < fromMs
        ? fromMs - phase.startMs
        : phase.startMs > toMs
          ? phase.startMs - toMs
          : 0;
    if (at > 0 && gap <= nearest) {
      nearest = gap;
      turn = at;
    }
  });
  if (turn === null) {
    const last = phases[phases.length - 1];
    return last === undefined || last.kind === "climb" ? "off" : "on";
  }
  const before = phases[turn - 1];
  const after = phases[turn];
  return before.kind === "climb" ? "off" : after.kind === "climb" ? "on" : "off";
}

export type MountainTourKeeper = (
  track: Track,
  byHand?: readonly SkinChange[],
) => MountainTour | null;

export function mountainTourKeeper(): MountainTourKeeper {
  let read: Read | null = null;
  // The turns found so far, as `legs` finds them with TOUR_TURN_M.
  let next = 0;
  let start = -1;
  let extreme = -1;
  let up: boolean | null = null;
  let done: Stretch[] = [];
  let topM: number | null = null;
  // The sums along each stretch, by the fix it starts from.
  let moved = new Map<number, Sweep<{ metres: number; ms: number }>>();
  let rose = new Map<number, Sweep<{ from: number | null; total: number }>>();
  let fell = new Map<number, Sweep<{ from: number | null; total: number }>>();
  let timed = new Map<number, Sweep<{ ms: number }>>();
  let dropped = new Map<number, Sweep<{ from: number | null; dropped: number }>>();
  // The changeovers found at a turn that no fix to come can change.
  let changed = new Map<string, Changeover | null>();

  const reset = () => {
    next = 0;
    start = -1;
    extreme = -1;
    up = null;
    done = [];
    topM = null;
    moved = new Map();
    rose = new Map();
    fell = new Map();
    timed = new Map();
    dropped = new Map();
    changed = new Map();
  };

  /** What a stretch between two turns is, as `phaseLegs` reads it. */
  const kindOf = (track: Track, leg: Leg, goesUp: boolean): PhaseKind | null =>
    goesUp
      ? isLift(track, leg)
        ? "lift"
        : "climb"
      : droppedM(track, leg, TOUR_TURN_M) >= DESCENT_MIN_DROP_M
        ? "descent"
        : null;

  /** The same for the stretch still open, carried on along it: a lift's
   * first test from the time of its steps, the drop from where it was. */
  const openKindOf = (track: Track, leg: Leg, goesUp: boolean): PhaseKind | null => {
    if (goesUp) {
      const { ms } = sweep(
        timed,
        leg.from,
        leg.from + 1,
        leg.to,
        () => ({ ms: 0 }),
        (state, index) => {
          state.ms += stepAt(track, index).ms;
        },
      );
      const rise = (heightOf(track, leg.to) ?? 0) - (heightOf(track, leg.from) ?? 0);
      if (ms < LIFT_MIN_MS || rise / (ms / 1000) < LIFT_MIN_RISE_MPS) {
        return "climb";
      }
      return isLift(track, leg) ? "lift" : "climb";
    }
    const drop = sweep(
      dropped,
      leg.from,
      leg.from,
      leg.to,
      () => ({ from: null as number | null, dropped: 0 }),
      (state, index) => {
        const height = heightOf(track, index);
        if (height === null) {
          return;
        }
        if (state.from === null || height > state.from) {
          state.from = height;
        } else if (state.from - height >= TOUR_TURN_M) {
          state.dropped += state.from - height;
          state.from = height;
        }
      },
    );
    return drop.dropped >= DESCENT_MIN_DROP_M ? "descent" : null;
  };

  /** The turns of the fixes not read yet, as `legs` finds them. */
  const readTurns = (track: Track) => {
    for (; next < track.fixes.length; next += 1) {
      const index = next;
      const height = heightOf(track, index);
      if (height === null) {
        continue;
      }
      if (topM === null || height > topM) {
        topM = height;
      }
      if (start === -1) {
        start = index;
        extreme = index;
        continue;
      }
      const top = heightOf(track, extreme) as number;
      if (up === null) {
        if (Math.abs(height - top) >= TOUR_TURN_M) {
          up = height > top;
          extreme = index;
        }
        continue;
      }
      if (up ? height >= top : height <= top) {
        extreme = index;
      } else if (Math.abs(height - top) >= TOUR_TURN_M) {
        const leg = { from: start, to: extreme };
        done.push({ leg, kind: kindOf(track, leg, up) });
        start = extreme;
        extreme = index;
        up = !up;
      }
    }
  };

  const moving = (track: Track, leg: Leg) =>
    sweep(
      moved,
      leg.from,
      leg.from + 1,
      leg.to,
      () => ({ metres: 0, ms: 0 }),
      (state, index) => {
        const step = stepAt(track, index);
        state.metres += step.metres;
        if (step.ms > 0 && step.metres / (step.ms / 1000) >= MOVING_MIN_MPS) {
          state.ms += step.ms;
        }
      },
    );

  const steppedM = (track: Track, leg: Leg, goesUp: boolean): number =>
    sweep(
      goesUp ? rose : fell,
      leg.from,
      leg.from,
      leg.to,
      () => ({ from: null as number | null, total: 0 }),
      (state, index) => {
        const height = heightOf(track, index);
        if (height === null) {
          return;
        }
        if (state.from === null) {
          state.from = height;
          return;
        }
        const rise = height - state.from;
        if (Math.abs(rise) >= CLIMB_STEP_M) {
          if (goesUp ? rise > 0 : rise < 0) {
            state.total += Math.abs(rise);
          }
          state.from = height;
        }
      },
    ).total;

  /** As `changeAt` in mountainPhases.ts; kept once a moving fix closes it. */
  const changeAt = (
    track: Track,
    at: number,
    kind: "off" | "on",
  ): Changeover | null => {
    const key = `${at}:${kind}`;
    if (changed.has(key)) {
      return changed.get(key) as Changeover | null;
    }
    const turn = heightOf(track, at);
    const near = (index: number): boolean => {
      const height = heightOf(track, index);
      return (
        turn === null || height === null || Math.abs(height - turn) <= CHANGE_NEAR_M
      );
    };
    let first = at;
    while (first > 0 && wallSpeed(track, first) < CHANGE_MAX_MPS && near(first - 1)) {
      first -= 1;
    }
    let last = at;
    while (
      last + 1 < track.fixes.length &&
      wallSpeed(track, last + 1) < CHANGE_MAX_MPS &&
      near(last + 1)
    ) {
      last += 1;
    }
    const ms = track.fixes[last].timeMs - track.fixes[first].timeMs;
    const change =
      ms >= CHANGE_MIN_MS ? { kind, atMs: track.fixes[first].timeMs, ms } : null;
    // Stopped by a fix that is there: no fix to come moves it.
    if (last + 1 < track.fixes.length) {
      changed.set(key, change);
    }
    return change;
  };

  return (track, byHand = []) => {
    if (!grownFrom(read, track)) {
      reset();
    }
    readTurns(track);
    const first = track.fixes[0];
    const lastFix = track.fixes[track.fixes.length - 1];
    read =
      first === undefined || lastFix === undefined
        ? null
        : {
            first,
            last: lastFix,
            length: track.fixes.length,
            pauses: pausesBefore(track.pauses, lastFix.timeMs),
          };
    if (topM === null) {
      return null;
    }
    // The stretches, the one still open last, as `phaseLegs` reads them.
    const stretches: Stretch[] =
      start === -1
        ? done
        : [
            ...done,
            {
              leg: { from: start, to: extreme },
              kind: openKindOf(track, { from: start, to: extreme }, up ?? false),
            },
          ];
    const found: { kind: PhaseKind; leg: Leg }[] = [];
    let opening: number | null = null;
    for (const { kind, leg } of stretches) {
      const last = found[found.length - 1];
      if (kind === null) {
        if (last !== undefined) {
          last.leg = { from: last.leg.from, to: leg.to };
        } else {
          opening = opening ?? leg.from;
        }
      } else if (last !== undefined && last.kind === kind) {
        last.leg = { from: last.leg.from, to: leg.to };
      } else {
        found.push({ kind, leg: { from: opening ?? leg.from, to: leg.to } });
        opening = null;
      }
    }
    const counts: Record<PhaseKind, number> = { climb: 0, descent: 0, lift: 0 };
    const phases: MountainPhase[] = found.map(({ kind, leg }) => {
      counts[kind] += 1;
      const { metres, ms } = moving(track, leg);
      const heightM =
        kind === "descent"
          ? steppedM(track, leg, false)
          : kind === "climb"
            ? steppedM(track, leg, true)
            : Math.max(
                0,
                (heightOf(track, leg.to) ?? 0) - (heightOf(track, leg.from) ?? 0),
              );
      return {
        kind,
        n: counts[kind],
        leg,
        startMs: track.fixes[leg.from].timeMs,
        endMs: track.fixes[leg.to].timeMs,
        ms,
        metres,
        heightM,
        vamMph: kind === "climb" && ms >= VAM_MIN_MS ? perHour(heightM, ms) : null,
      };
    });
    const turns: Changeover[] = [];
    phases.slice(1).forEach((phase, at) => {
      const before = phases[at];
      const kind =
        before.kind === "climb" ? "off" : phase.kind === "climb" ? "on" : null;
      const change = kind === null ? null : changeAt(track, phase.leg.from, kind);
      if (change !== null) {
        turns.push(change);
      }
    });
    const lastMs = (lastFix as TrackFix).timeMs;
    const marked: Changeover[] = byHand.map(({ fromMs, toMs }) => {
      const endMs = Math.max(fromMs, toMs ?? lastMs);
      return {
        kind: markedKind(phases, fromMs, endMs),
        atMs: fromMs,
        ms: endMs - fromMs,
      };
    });
    const changes = [
      ...turns.filter(
        (change) =>
          !byHand.some(
            ({ fromMs, toMs }) =>
              change.atMs <= (toMs ?? Infinity) && fromMs <= change.atMs + change.ms,
          ),
      ),
      ...marked,
    ].sort((a, b) => a.atMs - b.atMs);
    const climbs = phases.filter((phase) => phase.kind === "climb");
    const descents = phases.filter((phase) => phase.kind === "descent");
    const sum = (list: MountainPhase[], of: (phase: MountainPhase) => number) =>
      list.reduce((total, phase) => total + of(phase), 0);
    const climbM = sum(climbs, (phase) => phase.heightM);
    const climbMs = sum(climbs, (phase) => phase.ms);
    return {
      phases,
      changes,
      climbM,
      lossM: sum(descents, (phase) => phase.heightM),
      climbMs,
      descentMs: sum(descents, (phase) => phase.ms),
      vamMph: climbMs >= VAM_MIN_MS ? perHour(climbM, climbMs) : null,
      topM,
    };
  };
}

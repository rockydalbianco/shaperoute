import {
  maxSetsOf,
  setIsOver,
  type TennisSide,
  type TennisSport,
} from "../match/tennisState";

/**
 * The film of a match of tennis or padel (TASK-663 part A1, ADR-0488): no
 * camera and no player here, only what is kept beside the video file.
 *
 * The score is never written into the video. Each game is a **mark**: the
 * moment of the video it was won at, and who won it. The score shown over
 * the video is counted from the marks, in their order, with the rules of
 * the live match (`setIsOver`, the sets the sport has), so a game marked
 * afterwards, watching the video again, counts exactly as one tapped live
 * from the wrist.
 */

/** A game on the film: `atMs` from the start of the video; `after` for one
 * marked watching it again, not tapped while playing. */
export type FilmMark = { atMs: number; side: TennisSide; after: boolean };

/** The games of a set, as they stand at a moment of the film. */
export type FilmSet = { us: number; them: number };

export type MatchFilm = {
  sport: TennisSport;
  /** `startedMs` of the match it belongs to (tennisState.ts). */
  matchStartedMs: number;
  /** When the camera started, on the phone's clock. */
  startedMs: number;
  /** When it stopped; null while it records. */
  endedMs: number | null;
  /** The video's name in the app's documents; null until the camera has
   * written it. */
  file: string | null;
  withSound: boolean;
  /** In the order of the video. */
  marks: FilmMark[];
};

export function newFilm(
  sport: TennisSport,
  matchStartedMs: number,
  nowMs: number,
  withSound: boolean,
): MatchFilm {
  return {
    sport,
    matchStartedMs,
    startedMs: nowMs,
    endedMs: null,
    file: null,
    withSound,
    marks: [],
  };
}

export function filmIsRecording(film: MatchFilm): boolean {
  return film.endedMs === null;
}

/** The camera stopped; a film already ended stays as it was. */
export function endFilm(film: MatchFilm, nowMs: number): MatchFilm {
  return film.endedMs === null
    ? { ...film, endedMs: Math.max(nowMs, film.startedMs) }
    : film;
}

/** The camera wrote the video as `file`. */
export function withFilmFile(film: MatchFilm, file: string): MatchFilm {
  return { ...film, file };
}

/** How long the film is, up to `nowMs` while it records. */
export function filmLengthMs(film: MatchFilm, nowMs: number): number {
  return Math.max(0, (film.endedMs ?? nowMs) - film.startedMs);
}

function sorted(marks: readonly FilmMark[]): FilmMark[] {
  // Array.prototype.sort is stable: two marks of the same moment keep the
  // order they were given in.
  return [...marks].sort((a, b) => a.atMs - b.atMs);
}

/** A game tapped while the camera records, at `nowMs` of the phone's
 * clock. Nothing once the film has ended, or before it began. */
export function markLive(film: MatchFilm, side: TennisSide, nowMs: number): MatchFilm {
  if (!filmIsRecording(film) || nowMs < film.startedMs) {
    return film;
  }
  const mark: FilmMark = { atMs: nowMs - film.startedMs, side, after: false };
  return { ...film, marks: sorted([...film.marks, mark]) };
}

/** «Undo» on the live match took its last game back: the last live mark
 * goes with it. */
export function unmarkLastLive(film: MatchFilm): MatchFilm {
  let last = -1;
  film.marks.forEach((mark, index) => {
    if (!mark.after) {
      last = index;
    }
  });
  return last === -1
    ? film
    : { ...film, marks: film.marks.filter((_, index) => index !== last) };
}

/** A game marked watching the video again, at `atMs` of the video. Nothing
 * while the film still records, or outside the video. */
export function markAfter(film: MatchFilm, side: TennisSide, atMs: number): MatchFilm {
  if (film.endedMs === null || atMs < 0 || atMs > film.endedMs - film.startedMs) {
    return film;
  }
  return { ...film, marks: sorted([...film.marks, { atMs, side, after: true }]) };
}

/** Takes the mark at `index` away: one by mistake, live or after. */
export function removeMark(film: MatchFilm, index: number): MatchFilm {
  return index >= 0 && index < film.marks.length
    ? { ...film, marks: film.marks.filter((_, i) => i !== index) }
    : film;
}

/** Gives the game at `index` to the other side. */
export function flipMark(film: MatchFilm, index: number): MatchFilm {
  return {
    ...film,
    marks: film.marks.map((mark, i) =>
      i === index ? { ...mark, side: mark.side === "us" ? "them" : "us" } : mark,
    ),
  };
}

/**
 * The sets as they stand after the first `count` marks: a set closes on
 * its own when it is over and the next begins, up to the sets the sport
 * has; a game after the last set changes nothing, as in the live match.
 * Sets with no game yet are left out.
 */
export function filmSetsAfter(film: MatchFilm, count: number): FilmSet[] {
  const most = maxSetsOf(film.sport);
  const sets: FilmSet[] = [{ us: 0, them: 0 }];
  let over = false;
  for (const mark of film.marks.slice(0, Math.max(0, count))) {
    if (over) {
      break;
    }
    const current = sets[sets.length - 1];
    current.us += mark.side === "us" ? 1 : 0;
    current.them += mark.side === "them" ? 1 : 0;
    if (setIsOver(current.us, current.them)) {
      if (sets.length < most) {
        sets.push({ us: 0, them: 0 });
      } else {
        over = true;
      }
    }
  }
  return sets.filter((one) => one.us + one.them > 0);
}

/** How many marks are at or before `atMs` of the video. */
export function marksUpTo(film: MatchFilm, atMs: number): number {
  return film.marks.filter((mark) => mark.atMs <= atMs).length;
}

/** The score to show over the video at `atMs`. */
export function filmSetsAt(film: MatchFilm, atMs: number): FilmSet[] {
  return filmSetsAfter(film, marksUpTo(film, atMs));
}

/** How long before a mark its bookmark starts the video, to see the game's
 * last point and not only its end. */
export const BOOKMARK_LEAD_MS = 15_000;

/** A place to jump to: where the video starts from, and the score once the
 * game is won. */
export type FilmBookmark = { fromMs: number; atMs: number; sets: FilmSet[] };

export function filmBookmarks(film: MatchFilm): FilmBookmark[] {
  return film.marks.map((mark, index) => ({
    fromMs: Math.max(0, mark.atMs - BOOKMARK_LEAD_MS),
    atMs: mark.atMs,
    sets: filmSetsAfter(film, index + 1),
  }));
}

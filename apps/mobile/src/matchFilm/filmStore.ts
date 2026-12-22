import { File, Paths } from "expo-file-system";

import { currentOwner } from "../account/currentOwner";
import { isFiniteNumber } from "../api/guards";
import { isTennisSport } from "../match/tennisState";
import { keptList } from "../storage/keptList";
import type { MatchFilm } from "./filmState";

/**
 * The films of the matches, on the phone only (TASK-663 part A1,
 * ADR-0488): a list in a file of the app's documents, beside the videos it
 * names. Nothing of it goes to the server. Each film belongs to the account
 * that made it (TASK-507), and to its match by the match's `startedMs`.
 * Forgetting a film deletes its video.
 */

export const MATCH_FILMS_FILE = "match-films.json";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMark(value: unknown): boolean {
  return (
    isObject(value) &&
    isFiniteNumber(value.atMs) &&
    value.atMs >= 0 &&
    (value.side === "us" || value.side === "them") &&
    typeof value.after === "boolean"
  );
}

/** A video's name: a plain file name, never a path out of the documents. */
function isFileName(value: unknown): boolean {
  return typeof value === "string" && value !== "" && !/[/\\]|^\.\.?$/.test(value);
}

export function isMatchFilm(value: unknown): value is MatchFilm {
  return (
    isObject(value) &&
    isTennisSport(value.sport) &&
    isFiniteNumber(value.matchStartedMs) &&
    isFiniteNumber(value.startedMs) &&
    (value.endedMs === null || isFiniteNumber(value.endedMs)) &&
    (value.file === null || isFileName(value.file)) &&
    typeof value.withSound === "boolean" &&
    Array.isArray(value.marks) &&
    value.marks.every(isMark)
  );
}

type Kept = MatchFilm & { owner?: number };

function isKept(value: unknown): value is Kept {
  const owner = (value as { owner?: unknown } | null)?.owner;
  return isMatchFilm(value) && (owner === undefined || typeof owner === "number");
}

const kept = keptList(MATCH_FILMS_FILE, isKept);

function isMine(item: Kept): boolean {
  return item.owner === undefined || item.owner === currentOwner();
}

function withoutOwner(item: Kept): MatchFilm {
  const { owner, ...film } = item;
  void owner;
  return film;
}

function deleteVideo(film: MatchFilm): void {
  if (film.file === null) {
    return;
  }
  try {
    const video = new File(Paths.document, film.file);
    if (video.exists) {
      video.delete();
    }
  } catch {
    // A video the phone will not delete now is left: the list no longer
    // names it.
  }
}

/** The films of the account signed in, the oldest first. */
export function loadFilms(): MatchFilm[] {
  return kept.load().filter(isMine).map(withoutOwner);
}

/** The film of the match that started at `matchStartedMs`; null when none. */
export function loadFilmOf(matchStartedMs: number): MatchFilm | null {
  return loadFilms().find((one) => one.matchStartedMs === matchStartedMs) ?? null;
}

/** Keeps `film` as the film of its match, in place of the one it had;
 * false when the phone refuses. */
export function saveFilm(film: MatchFilm): boolean {
  const owner = currentOwner();
  const others = kept
    .load()
    .filter((one) => !isMine(one) || one.matchStartedMs !== film.matchStartedMs);
  return kept.save([...others, owner === null ? film : { ...film, owner }]);
}

/** Forgets the film of the match that started at `matchStartedMs` and
 * deletes its video: the match was deleted, or only its film. */
export function forgetFilmOf(matchStartedMs: number): void {
  const list = kept.load();
  const gone = list.filter(
    (one) => isMine(one) && one.matchStartedMs === matchStartedMs,
  );
  if (gone.length === 0) {
    return;
  }
  gone.forEach(deleteVideo);
  kept.save(list.filter((one) => !gone.includes(one)));
}

/** Deletes the films and the videos of `owner` left on the phone: the
 * account is deleted, or its number is now somebody else's. */
export function forgetFilmsOf(owner: number): void {
  const list = kept.load();
  const gone = list.filter((one) => one.owner === owner);
  if (gone.length === 0) {
    return;
  }
  gone.forEach(deleteVideo);
  kept.save(list.filter((one) => one.owner !== owner));
}

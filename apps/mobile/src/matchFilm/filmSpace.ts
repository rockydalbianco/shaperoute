/**
 * The room a film of a match needs on the phone (TASK-663 part A1,
 * ADR-0488). An hour of video is gigabytes: before filming the app says how
 * much, and does not start a film the phone has no room for. No call to the
 * phone here: the free bytes are given by who asks.
 *
 * The megabytes a minute are estimates for the phone's own video encoder,
 * on the generous side; the real size depends on the phone and on what
 * moves in the picture. They are checked against real one-hour films on
 * iPhone and Android before the switch-on (part A4).
 */

export type FilmQuality = "hd" | "fullHd";

export const FILM_QUALITIES: readonly FilmQuality[] = ["hd", "fullHd"];

const BYTES_PER_MB = 1_000_000;

/** 720p at about 6 Mbit/s, 1080p at about 12 Mbit/s, sound included. */
const MB_PER_MINUTE: Readonly<Record<FilmQuality, number>> = { hd: 45, fullHd: 90 };

/** Room left free beyond the film, so the phone still works while it
 * records and the match itself can be saved. */
export const SPARE_BYTES = 1_000 * BYTES_PER_MB;

/** The shortest film worth starting. */
export const SHORTEST_FILM_MINUTES = 10;

/** The bytes a film of `minutes` takes at `quality`; 0 for no time. */
export function filmBytes(minutes: number, quality: FilmQuality): number {
  return Number.isFinite(minutes) && minutes > 0
    ? Math.ceil(minutes * MB_PER_MINUTE[quality] * BYTES_PER_MB)
    : 0;
}

/** The whole minutes of film that fit in `freeBytes` at `quality`, the
 * spare room kept. */
export function filmMinutesIn(freeBytes: number, quality: FilmQuality): number {
  if (!Number.isFinite(freeBytes)) {
    return 0;
  }
  const room = freeBytes - SPARE_BYTES;
  return room <= 0 ? 0 : Math.floor(room / (MB_PER_MINUTE[quality] * BYTES_PER_MB));
}

export type FilmRoom =
  /** The film of the minutes asked fits. */
  | { kind: "enough"; minutes: number }
  /** Only a shorter film fits: `minutes` of it. */
  | { kind: "short"; minutes: number }
  /** Not even the shortest film fits. */
  | { kind: "none" };

/** Whether a film of `minutes` at `quality` fits in `freeBytes`. */
export function filmRoom(
  minutes: number,
  quality: FilmQuality,
  freeBytes: number,
): FilmRoom {
  const fits = filmMinutesIn(freeBytes, quality);
  if (fits < SHORTEST_FILM_MINUTES) {
    return { kind: "none" };
  }
  return fits >= minutes
    ? { kind: "enough", minutes: fits }
    : { kind: "short", minutes: fits };
}

/** The best quality at which a film of `minutes` fits; null when none
 * does. */
export function bestQualityFor(minutes: number, freeBytes: number): FilmQuality | null {
  if (filmMinutesIn(freeBytes, "fullHd") >= minutes) {
    return "fullHd";
  }
  return filmMinutesIn(freeBytes, "hd") >= minutes ? "hd" : null;
}

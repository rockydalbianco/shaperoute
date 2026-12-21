import { ownedKept } from "../storage/ownedKept";
import type { Sums } from "./logbook";
import { hoursMinutes } from "./logbookCsv";

/**
 * The flights before MuW (TASK-645, ADR-0388 precisazione TASK-645, the
 * user's answers of 2026-12-22): how many flights and hours the pilot had
 * flown before MuW, from a paper logbook or another app, written once by
 * the pilot. One total: no distance, no wing, no date (answer 1). It counts
 * only in the logbook's «In total», always said with «incl. … before MuW»,
 * and in one line at the top of the CSV (answer 2). Written by the pilot,
 * never «certified»; kept in the account's own file on this phone, never
 * sent to the server.
 */

/** What the pilot wrote: whole flights and seconds, never both zero. */
export type BeforeMuw = { flights: number; durationS: number };

/** The file of the account signed in (`ownedKept`, ADR-0446). */
export const LOGBOOK_BEFORE_FILE = "logbook-before.json";

/** The most flights, and the most hours, the form takes. */
export const MAX_BEFORE_FLIGHTS = 99_999;
export const MAX_BEFORE_HOURS = 99_999;

const MAX_DURATION_S = (MAX_BEFORE_HOURS * 60 + 59) * 60;

function wholeIn(value: unknown, max: number): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max
  );
}

/** A value read from the file: whole numbers within the form's bounds, the
 * time in whole minutes, not both zero. */
export function isBeforeMuw(value: unknown): value is BeforeMuw {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const { flights, durationS } = value as Record<string, unknown>;
  return (
    wholeIn(flights, MAX_BEFORE_FLIGHTS) &&
    wholeIn(durationS, MAX_DURATION_S) &&
    durationS % 60 === 0 &&
    (flights > 0 || durationS > 0)
  );
}

/** What the form's three fields give. */
export type BeforeForm =
  /** Nothing, or only zeros: no flights before MuW. */
  | { kind: "none" }
  | { kind: "some"; before: BeforeMuw }
  /** A field that is not a whole number, or past its bound: not saved. */
  | { kind: "invalid" };

/** A field: empty is 0; only the digits 0–9, spaces around allowed. */
function fieldNumber(text: string, max: number): number | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return 0;
  }
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number(trimmed);
  return value <= max ? value : null;
}

/** The form's flights, hours and minutes (answer 3). */
export function beforeFromFields(
  flights: string,
  hours: string,
  minutes: string,
): BeforeForm {
  const count = fieldNumber(flights, MAX_BEFORE_FLIGHTS);
  const h = fieldNumber(hours, MAX_BEFORE_HOURS);
  const m = fieldNumber(minutes, 59);
  if (count === null || h === null || m === null) {
    return { kind: "invalid" };
  }
  const durationS = (h * 60 + m) * 60;
  return count === 0 && durationS === 0
    ? { kind: "none" }
    : { kind: "some", before: { flights: count, durationS } };
}

/** The form filled with what was written: empty fields when nothing was. */
export function fieldsOf(before: BeforeMuw | null): {
  flights: string;
  hours: string;
  minutes: string;
} {
  if (before === null) {
    return { flights: "", hours: "", minutes: "" };
  }
  const minutes = Math.round(before.durationS / 60);
  return {
    flights: String(before.flights),
    hours: String(Math.floor(minutes / 60)),
    minutes: String(minutes % 60),
  };
}

/** The logbook's «In total» with the flights before MuW: flights and time
 * only, the distance stays MuW's own (answer 2). */
export function totalWithBefore(total: Sums, before: BeforeMuw | null): Sums {
  return before === null
    ? total
    : {
        flights: total.flights + before.flights,
        durationS: total.durationS + before.durationS,
        distanceM: total.distanceM,
      };
}

/** The CSV's first line after the headings, the seven columns of
 * `logbookCsv` (answer 2): the date column says «Before MuW», the duration
 * column has the hours, the takeoff column the flights; the rest empty.
 * The words come in the app's language. */
export function beforeCsvFields(
  before: BeforeMuw,
  words: { beforeMuw: string; flights: string },
): string[] {
  return [
    words.beforeMuw,
    "",
    hoursMinutes(before.durationS),
    "",
    words.flights,
    "",
    "",
  ];
}

/** The phone's file, or a test's. */
export type BeforeShelf = {
  /** What was written; null with nothing, or nothing that reads as one. */
  load(): BeforeMuw | null;
  /** Writes it; null removes the file. False when the phone refuses. */
  save(before: BeforeMuw | null): boolean;
};

const owned = ownedKept(LOGBOOK_BEFORE_FILE);

/** The file of the account signed in: another account never reads it. */
export const phoneBeforeShelf: BeforeShelf = {
  load: () => {
    const value = owned.load();
    return isBeforeMuw(value) ? value : null;
  },
  save: (before) => owned.save(before),
};

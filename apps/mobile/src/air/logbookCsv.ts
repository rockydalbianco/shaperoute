import type { Language } from "../i18n/languages";
import { decimalIn } from "../i18n/translate";
import { METRES_PER_MILE } from "../units/format";
import type { Units } from "../units/units";
import type { LogbookFlight } from "./logbook";

/**
 * The logbook as a CSV file, made on the phone (TASK-617, the user's answer
 * 5 of 2026-12-17): one flight a line, the oldest first, seven columns —
 * date, takeoff time, duration, distance, takeoff, place, wing — with the
 * headings in the app's language. UTF-8 with a BOM, so Excel reads the
 * accents; where numbers are written with a decimal comma the fields are
 * parted by «;», as Excel there expects, else by «,». Quotes as RFC 4180.
 *
 * With the flight note on (TASK-659, the user's answer 4 of 2026-12-23), an
 * eighth column at the end, the pilot's note on one line; it goes through
 * the same quotes and formula guard as every other cell.
 */

/** A flight of the file, with the names found for it. */
export type CsvFlight = {
  flight: LogbookFlight;
  /** The name of its takeoff, as the logbook shows it; null without one. */
  takeoff: string | null;
  /** Its wing's name; null when no wing is linked to it. */
  wing: string | null;
  /** The pilot's note on one line (TASK-659); empty or absent without. */
  note?: string;
};

/** The seven headings, already in the app's language. */
export type CsvHeadings = {
  date: string;
  takeoffTime: string;
  duration: string;
  distance: string;
  takeoff: string;
  place: string;
  wing: string;
  /** The eighth column's heading (TASK-659): absent, no such column. */
  note?: string;
};

export type CsvOptions = {
  headings: CsvHeadings;
  units: Units;
  /** The app's language: its decimals, and so the separator. */
  language: Language;
  /** The day and the time of a moment on the phone's clock. */
  clock?: Clock;
  /** A line before the flights, its seven fields: the flights before MuW
   * (TASK-645, the user's answer 2 of 2026-12-22). */
  leadRow?: readonly string[];
};

export type Clock = { date: (ms: number) => string; time: (ms: number) => string };

const two = (value: number): string => String(value).padStart(2, "0");

/** «2026-07-14» and «10:05» on the phone's clock. */
export const phoneClock: Clock = {
  date: (ms) => {
    const at = new Date(ms);
    return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  },
  time: (ms) => {
    const at = new Date(ms);
    return `${two(at.getHours())}:${two(at.getMinutes())}`;
  },
};

const BOM = "\uFEFF";
const LINE = "\r\n";

/** The character between two fields: «;» where the language writes 1,5. */
export function separatorOf(language: Language): ";" | "," {
  return decimalIn(language, 0.5).includes(",") ? ";" : ",";
}

/** A field as RFC 4180 wants it: in quotes when it holds the separator, a
 * quote or a line break, its quotes doubled. A field that a spreadsheet
 * would run as a formula (= + - @ first) gets a «'» before it. */
export function csvField(value: string, separator: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return safe.includes(separator) || /["\r\n]/.test(safe)
    ? `"${safe.replace(/"/g, '""')}"`
    : safe;
}

/** «1:05»: hours and minutes, the hours as many as they are. */
export function hoursMinutes(seconds: number): string {
  const minutes = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds / 60)) : 0;
  return `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
}

/** The distance in the app's unit with one decimal: «12.3» or «12,3». */
export function distanceField(
  metres: number,
  units: Units,
  language: Language,
): string {
  const value = metres / (units === "mi" ? METRES_PER_MILE : 1000);
  return decimalIn(language, Number.isFinite(value) ? Math.max(0, value) : 0);
}

/** The whole file, BOM and all, ending with a line break. */
export function logbookCsv(flights: readonly CsvFlight[], options: CsvOptions): string {
  const { headings, units, language, clock = phoneClock, leadRow } = options;
  const separator = separatorOf(language);
  const line = (fields: string[]) =>
    fields.map((field) => csvField(field, separator)).join(separator);
  // The notes' column (TASK-659): only with its heading.
  const notes = headings.note !== undefined;
  const head = line([
    headings.date,
    headings.takeoffTime,
    headings.duration,
    `${headings.distance} (${units})`,
    headings.takeoff,
    headings.place,
    headings.wing,
    ...(headings.note === undefined ? [] : [headings.note]),
  ]);
  const rows = [...flights]
    .sort((a, b) => a.flight.startMs - b.flight.startMs)
    .map(({ flight, takeoff, wing, note }) =>
      line([
        clock.date(flight.startMs),
        clock.time(flight.startMs),
        hoursMinutes(flight.durationS),
        distanceField(flight.distanceM, units, language),
        takeoff ?? "",
        flight.place ?? "",
        wing ?? "",
        ...(notes ? [note ?? ""] : []),
      ]),
    );
  // The line before the flights has seven fields: its note is empty.
  const lead =
    leadRow === undefined ? [] : [line([...leadRow, ...(notes ? [""] : [])])];
  return `${BOM}${[head, ...lead, ...rows].join(LINE)}${LINE}`;
}

/** «MuW-logbook-2026-12-17.csv», the day on the phone's clock (the user's
 * answer 5). */
export function logbookFileName(nowMs: number, clock: Clock = phoneClock): string {
  return `MuW-logbook-${clock.date(nowMs)}.csv`;
}

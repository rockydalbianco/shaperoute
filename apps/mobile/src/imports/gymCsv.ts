/**
 * The CSV a gym app exports (TASK-643 part A): its bytes as text, its rows
 * and its cells, and the shape both readers give (strongCsv.ts,
 * hevyCsv.ts). Read on the phone only; the file never leaves it. Of a file
 * only the workouts' times, their exercises' names and the numbers of their
 * sets are read: notes, RPE, supersets and the rest timer are not (the
 * user's choices of 2026-12-22, docs/tasks/TASK-643.md).
 */

/** The app a file comes from. */
export type GymApp = "strong" | "hevy";

/** The unit of a weight as the file wrote it: null where it does not say
 * (Strong's older exports), for the preview's «kg · lb» to choose. */
export type FileWeightUnit = "kg" | "lb" | null;

/** One set as the file has it, warm-ups already left out: the weight in
 * the unit its file gives; the distance in metres, or in `distance` as
 * written when the file does not say its unit (kilometres or miles, by the
 * same choice as the weight). */
export type FileSet = {
  /** The exercise's name as written in the file, its spaces tidied. */
  exercise: string;
  reps?: number;
  weight?: number;
  seconds?: number;
  meters?: number;
  distance?: number;
};

/** One workout of the file. */
export type FileWorkout = {
  /** Its title in the file: only for its key (importedWorkouts.ts), never
   * kept or sent. */
  title: string;
  /** When it began, on the phone's clock (no file says its time zone). */
  startMs: number;
  /** How long it lasted; null where the file does not say. */
  durationS: number | null;
  sets: FileSet[];
};

/** What a reader made of a file. */
export type GymFile = {
  app: GymApp;
  weightUnit: FileWeightUnit;
  workouts: FileWorkout[];
};

/** UTF-8 bytes as text, a byte order mark left out; a byte that is no
 * UTF-8 is read as the character of its value (Latin-1), so a file saved
 * by an older spreadsheet still reads. */
export function utf8Text(bytes: Uint8Array): string {
  const codes: number[] = [];
  let at =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
      ? 3
      : 0;
  while (at < bytes.length) {
    const first = bytes[at] ?? 0;
    const length =
      first < 0x80 ? 1 : first >= 0xf0 ? 4 : first >= 0xe0 ? 3 : first >= 0xc0 ? 2 : 0;
    let code =
      length === 1
        ? first
        : length === 2
          ? first & 0x1f
          : length === 3
            ? first & 0x0f
            : first & 0x07;
    let whole = length > 0 && at + length <= bytes.length;
    for (let i = 1; whole && i < length; i += 1) {
      const next = bytes[at + i] ?? 0;
      if ((next & 0xc0) !== 0x80) {
        whole = false;
      } else {
        code = (code << 6) | (next & 0x3f);
      }
    }
    if (whole) {
      codes.push(code);
      at += length;
    } else {
      codes.push(first);
      at += 1;
    }
  }
  const parts: string[] = [];
  const CHUNK = 0x2000;
  for (let from = 0; from < codes.length; from += CHUNK) {
    parts.push(String.fromCodePoint(...codes.slice(from, from + CHUNK)));
  }
  return parts.join("");
}

/** The separator of a file: «;» when its first line has more of them than
 * of «,» outside quotes (Strong's older exports), else «,». */
export function separatorOf(text: string): "," | ";" {
  let commas = 0;
  let semicolons = 0;
  let quoted = false;
  for (const char of text) {
    if (char === '"') {
      quoted = !quoted;
    } else if (!quoted && (char === "\n" || char === "\r")) {
      break;
    } else if (!quoted && char === ",") {
      commas += 1;
    } else if (!quoted && char === ";") {
      semicolons += 1;
    }
  }
  return semicolons > commas ? ";" : ",";
}

/** The rows of a CSV, each its cells: quotes around a cell, «""» for a
 * quote inside one, line breaks inside quotes kept; empty lines left
 * out. */
export function csvRows(
  text: string,
  separator: "," | ";" = separatorOf(text),
): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let at = 0;
  const end = (): void => {
    row.push(cell);
    cell = "";
    if (row.some((value) => value !== "")) {
      rows.push(row);
    }
    row = [];
  };
  while (at < text.length) {
    const char = text[at];
    if (quoted) {
      if (char === '"' && text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      end();
    } else if (char !== "\r") {
      cell += char;
    }
    at += 1;
  }
  if (cell !== "" || row.length > 0) {
    end();
  }
  return rows;
}

/** A CSV as its header and rows of cells by column, the header's names
 * trimmed and in lower case; null for a file without rows. */
export function csvTable(
  text: string,
): { columns: string[]; rows: Map<string, string>[] } | null {
  const [header, ...rest] = csvRows(text.replace(/^﻿/, ""));
  if (header === undefined) {
    return null;
  }
  const columns = header.map((name) => name.trim().toLowerCase());
  const rows = rest.map((cells) => {
    const row = new Map<string, string>();
    columns.forEach((name, i) => row.set(name, (cells[i] ?? "").trim()));
    return row;
  });
  return { columns, rows };
}

/** A number of a cell: «62.5», or «62,5» as a file with «;» writes it;
 * null for an empty cell or one that is no number. */
export function cellNumber(text: string | undefined): number | null {
  const trimmed = (text ?? "").trim();
  if (trimmed === "") {
    return null;
  }
  const dotted =
    trimmed.includes(",") && !trimmed.includes(".")
      ? trimmed.replace(",", ".")
      : trimmed;
  if (!/^-?\d+(\.\d+)?$/.test(dotted)) {
    return null;
  }
  return Number(dotted);
}

/** A name as both apps write it, its spaces tidied. */
export function tidyName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** A set of a row's numbers: those above zero, none of them when the row
 * has no number at all (a row of the rest timer). */
export function setOfNumbers(
  exercise: string,
  numbers: {
    reps: number | null;
    weight: number | null;
    seconds: number | null;
    meters: number | null;
    distance?: number | null;
  },
): FileSet | null {
  const set: FileSet = { exercise };
  if (numbers.reps !== null && numbers.reps > 0) {
    set.reps = numbers.reps;
  }
  if (numbers.weight !== null && numbers.weight > 0) {
    set.weight = numbers.weight;
  }
  if (numbers.seconds !== null && numbers.seconds > 0) {
    set.seconds = numbers.seconds;
  }
  if (numbers.meters !== null && numbers.meters > 0) {
    set.meters = numbers.meters;
  }
  if (numbers.distance != null && numbers.distance > 0) {
    set.distance = numbers.distance;
  }
  const values = [set.reps, set.weight, set.seconds, set.meters, set.distance];
  return exercise === "" || values.every((value) => value === undefined) ? null : set;
}

/** The time of «2023-01-15 18:30[:05]» or «2023-01-15T18:30[:05]» on
 * the phone's clock; null for another text. */
export function isoLocalMs(text: string): number | null {
  const found = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(
    text.trim(),
  );
  if (found === null) {
    return null;
  }
  return localMs(
    Number(found[1]),
    Number(found[2]),
    Number(found[3]),
    Number(found[4]),
    Number(found[5]),
    Number(found[6] ?? 0),
  );
}

/** The time of a day and an hour on the phone's clock; null for a date
 * that is not on the calendar. */
export function localMs(
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
): number | null {
  if (hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  const date = new Date(year, month - 1, day, hours, minutes, seconds);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

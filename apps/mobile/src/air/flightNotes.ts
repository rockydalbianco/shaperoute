import { ownedKept } from "../storage/ownedKept";

/**
 * The flight note (TASK-659, ADR-0388 precisazione TASK-659, the user's
 * answers of 2026-12-23): a short note the pilot writes on a flight — the
 * conditions, the exercises, an incident — as in a paper logbook's «notes»
 * column. At most 280 characters on several lines (answer 1); written at
 * the flight's end, even before «Save», and edited later in «My
 * activities» (answer 2); never in the post (answer 3); the eighth column
 * of the logbook's CSV (answer 4).
 *
 * The note hangs on the flight's key (`activityKey`, the same before and
 * after «Save»), in the account's own file on this phone: another account
 * never reads it, and it never goes to the server. Nothing here sends
 * anything anywhere.
 */

/** A note: its text, and when it was last written. */
export type FlightNote = { text: string; atMs: number };

/** The notes of the account, by flight key. */
export type FlightNotes = Readonly<Record<string, FlightNote>>;

/** No notes. */
export const NO_NOTES: FlightNotes = Object.freeze({});

/** The file of the account signed in (`ownedKept`, ADR-0446). */
export const FLIGHT_NOTES_FILE = "flight-notes.json";

/** The most characters of a note, counted as the user sees them. */
export const MAX_NOTE_CHARS = 280;

/** The counter shows once this many characters or fewer are left. */
export const COUNTER_FROM = 30;

/** The most notes kept: past it, the one written first goes. */
export const MAX_NOTES = 5000;

/** A note without a flight (one discarded at its end) goes after this. */
export const ORPHAN_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/** A flight's key: 16 hex digits (`activityKey`). */
const KEY = /^[0-9a-f]{16}$/;

// What joins a character to the one before it: marks, the emoji and text
// variation selectors, the skin tones, the tags of a flag like Scotland's,
// the keycap.
const EXTEND =
  "[\\p{M}\\u{FE0E}\\u{FE0F}\\u{1F3FB}-\\u{1F3FF}\\u{E0020}-\\u{E007F}\\u{20E3}]";
const FLAG_LETTER = "[\\u{1F1E6}-\\u{1F1FF}]";

/** One character as the user sees it: a line break as one; a flag (two
 * regional letters); or a code point with what joins it, emoji glued by a
 * zero-width joiner included (a family is one). The same on every phone:
 * no Intl.Segmenter, which Hermes lacks. */
const CHARACTER = new RegExp(
  `\\r\\n|${FLAG_LETTER}${FLAG_LETTER}|[\\s\\S]${EXTEND}*(?:\\u{200D}[\\s\\S]${EXTEND}*)*`,
  "gu",
);

/** How many characters the user sees in `text` (the Coordinatore's
 * condition 3): «🪂» is one, «👨‍👩‍👧» is one, «🇮🇹» is one, not their UTF-16
 * units. */
export function noteLength(text: string): number {
  return text.match(CHARACTER)?.length ?? 0;
}

/** The characters left of the 280. Below zero when past them. */
export function charactersLeft(text: string): number {
  return MAX_NOTE_CHARS - noteLength(text.trim());
}

/** Whether the counter shows: only in the last 30 (answer 1). */
export function counterShown(text: string): boolean {
  return charactersLeft(text) <= COUNTER_FROM;
}

/** What the field gives. */
export type NoteField =
  /** Empty, or only spaces: no note. */
  | { kind: "none" }
  | { kind: "some"; text: string }
  /** Past 280 characters: not saved. */
  | { kind: "tooLong" };

/** The field's text, trimmed of spaces and empty lines around it. */
export function noteFromField(text: string): NoteField {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { kind: "none" };
  }
  return noteLength(trimmed) > MAX_NOTE_CHARS
    ? { kind: "tooLong" }
    : { kind: "some", text: trimmed };
}

function isNote(value: unknown): value is FlightNote {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const { text, atMs } = value as Record<string, unknown>;
  return (
    typeof text === "string" &&
    noteFromField(text).kind === "some" &&
    text === text.trim() &&
    typeof atMs === "number" &&
    Number.isFinite(atMs)
  );
}

/** The notes in a value read from the file: the ones that read as a note
 * under a flight's key; anything else is left out. */
export function notesOf(value: unknown): FlightNotes {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return NO_NOTES;
  }
  const notes: Record<string, FlightNote> = {};
  for (const [key, note] of Object.entries(value)) {
    if (KEY.test(key) && isNote(note)) {
      notes[key] = { text: note.text, atMs: note.atMs };
    }
  }
  return notes;
}

/** At most `MAX_NOTES`: the ones written last stay. */
function capped(notes: Record<string, FlightNote>): FlightNotes {
  const keys = Object.keys(notes);
  if (keys.length <= MAX_NOTES) {
    return notes;
  }
  const kept: Record<string, FlightNote> = {};
  for (const key of keys
    .sort((a, b) => notes[b].atMs - notes[a].atMs || (a < b ? -1 : 1))
    .slice(0, MAX_NOTES)) {
    kept[key] = notes[key];
  }
  return kept;
}

/** The notes with the field's text on the flight `key`: an empty field
 * takes the note away; past 280 characters, or a key that is not one,
 * nothing changes. */
export function withNote(
  notes: FlightNotes,
  key: string,
  text: string,
  nowMs: number,
): FlightNotes {
  const field = noteFromField(text);
  if (!KEY.test(key) || field.kind === "tooLong") {
    return notes;
  }
  if (field.kind === "none") {
    return withoutNote(notes, key);
  }
  return capped({ ...notes, [key]: { text: field.text, atMs: nowMs } });
}

/** The notes without the flight `key`'s: «Remove», or the flight deleted
 * (the Coordinatore's condition 1: the note follows the activity). */
export function withoutNote(notes: FlightNotes, key: string): FlightNotes {
  if (!(key in notes)) {
    return notes;
  }
  const rest: Record<string, FlightNote> = {};
  for (const [other, note] of Object.entries(notes)) {
    if (other !== key) {
      rest[other] = note;
    }
  }
  return rest;
}

/** The notes without those of flights the account no longer has, written
 * more than 7 days ago: a flight discarded at its end, or deleted on
 * another phone. Only with the logbook's whole list of flights, never a
 * partial one. */
export function withoutOrphans(
  notes: FlightNotes,
  flightKeys: ReadonlySet<string>,
  nowMs: number,
): FlightNotes {
  let changed = false;
  const kept: Record<string, FlightNote> = {};
  for (const [key, note] of Object.entries(notes)) {
    if (flightKeys.has(key) || nowMs - note.atMs <= ORPHAN_AFTER_MS) {
      kept[key] = note;
    } else {
      changed = true;
    }
  }
  return changed ? kept : notes;
}

/** The note as one cell of the CSV (answer 4): its line breaks become
 * spaces, so each flight stays one row. The quotes and the guard against
 * formulas are `csvField`'s, as for every other cell (the Coordinatore's
 * condition 2). */
export function noteCsvText(note: FlightNote | undefined): string {
  return note === undefined
    ? ""
    : note.text.replace(/\s*[\r\n\u2028\u2029]+\s*/g, " ").trim();
}

/** The phone's file, or a test's. */
export type NotesShelf = {
  /** The notes; none with no file, or nothing that reads as notes. */
  load(): FlightNotes;
  /** Writes them; no notes removes the file. False when the phone refuses. */
  save(notes: FlightNotes): boolean;
};

const owned = ownedKept(FLIGHT_NOTES_FILE);

/** The file of the account signed in: another account never reads it. */
export const phoneNotesShelf: NotesShelf = {
  load: () => notesOf(owned.load()),
  save: (notes) => owned.save(Object.keys(notes).length === 0 ? null : notes),
};
